"""Lê espectros 1D de 1H e 13C: JCAMP-DX, pasta Bruker (1r ou FID) e .zip.

Roda no Python comum e no Pyodide; não conhece o navegador.
"""

import io
import os
import re
import tempfile
import warnings
import zipfile
from dataclasses import dataclass, replace
from itertools import product
from math import comb, isclose, prod

import nmrglue as ng
import numpy as np
from scipy.signal import find_peaks

LIMITE_DO_ZIP = 200 * 1024 * 1024  # por arquivo extraído
ALARGAMENTO = {"1H": 0.3, "13C": 1.0}  # Hz, multiplicação exponencial do FID
# Sinais: um pico passa de RUIDOS vezes o ruído e de uma fração do ponto mais alto.
RUIDOS = 20
ALTURA_MINIMA = 0.003
PROEMINENCIA_MINIMA = 0.002
BLOCOS = 32  # o ruído é o menor desvio padrão entre eles
DISTANCIA_DE_GRUPO = 20  # Hz; acima disso começa outro sinal
MARGEM = 12  # Hz integrados além dos picos das pontas
# Ondulação do corte do FID: a d Hz de um pico de altura H, não passa de LOBULO * H / d, mais o
# ruído do ponto onde está.
LOBULO = 0.3
RUIDOS_NO_LOBULO = 3
AREA_MINIMA = 0.015  # 1H: fração da maior área; abaixo disso ficam os satélites de 13C
# 13C: o solvente pode ser muito maior que os carbonos, então só o ruído corta.
RUIDOS_13C = 8
MARGEM_13C = 3  # Hz
MHZ_PADRAO = 400  # quando o arquivo não informa a frequência
# Multiplicidade: nome: linhas de cada acoplamento, do maior J para o menor.
PADROES = {"s": (), "d": (2,), "t": (3,), "q": (4,), "quint": (5,), "sext": (6,), "sept": (7,),
           "dd": (2, 2), "dt": (2, 3), "td": (3, 2), "ddd": (2, 2, 2)}
MAXIMO_DE_PICOS = 12  # acima disso é "m"
PICO_MINIMO = 0.04  # fração do pico mais alto; abaixo disso não conta
FAIXA_DE_J = (1, 20)  # Hz
LINHAS_JUNTAS = 1.0  # Hz; linhas do padrão mais próximas que isso viram um pico só
ERRO_DE_POSICAO = 0.45  # Hz
# Diferença de altura, com o maior pico do sinal e o do padrão valendo 1.
ERRO_DE_INTENSIDADE = 0.35
ERRO_DE_FRACO = 0.20
PESO_DO_J = 0.6  # na nota, cada J a mais custa isto
# Fulmer et al., Organometallics 2010, 29, 2176.
# nome: (outros nomes aceitos, 1H residual, água no 1H, 13C como (ppm, linhas, J(CD) em Hz))
TABELA_DE_SOLVENTES = {
    "CDCl3": ((), 7.26, 1.56, ((77.16, 3, 32),)),
    "DMSO-d6": (("DMSO",), 2.50, 3.33, ((39.52, 7, 21),)),
    "CD3OD": (("MeOD", "MeOD-d4"), 3.31, 4.87, ((49.00, 7, 21.4),)),
    "D2O": (("H2O+D2O",), 4.79, None, ()),
    "Acetona-d6": (("Acetone", "acetona", "acetone-d6"), 2.05, 2.84,
                   ((29.84, 7, 19.4), (206.26, 1, 0))),
    "C6D6": (("benzeno-d6",), 7.16, 0.40, ((128.06, 3, 24.3),)),
    "CD3CN": (("acetonitrila-d3",), 1.94, 2.13, ((1.32, 7, 20.7), (118.26, 1, 0))),
    "CD2Cl2": ((), 5.32, 1.52, ((53.84, 5, 27.2),)),
}
SOLVENTES = list(TABELA_DE_SOLVENTES)
# Estes só contam pelo nome, para reconhecer um experimento 2D.
MARCAS_DE_2D = ("acqu2s", "ser", "pdata/1/2rr")
# Nomes que identificam a pasta de um experimento Bruker; o resto é ignorado.
DO_EXPERIMENTO = ("acqus", "fid", "pdata/1/procs", "pdata/1/1r", *MARCAS_DE_2D)


class ErroDeLeitura(Exception):
    """motivo: "formato", "corrompido", "sem-dados", "nucleo", "2d" ou "sem-escala"."""

    def __init__(self, motivo):
        super().__init__(motivo)
        self.motivo = motivo


@dataclass
class Espectro:
    ppm: np.ndarray  # decrescente
    y: np.ndarray
    mhz: float | None
    solvente: str | None
    origem: str
    tipo: str  # "dx", "1r" ou "fid"
    complexo: np.ndarray | None
    fase: tuple[float, float] | None
    nucleo: str | None = None  # "1H", "13C" ou None (não declarado, analisado como 1H)


def listar(arquivos):
    """Um item por espectro encontrado; "motivo" é None quando dá para abrir."""
    itens = [_examinar(*candidato, processar=False)[0] for candidato in _candidatos(arquivos)]
    if not itens:
        raise ErroDeLeitura("formato")
    return itens


def carregar(arquivos, id):
    for candidato in _candidatos(arquivos):
        if candidato[0] == id:
            item, espectro = _examinar(*candidato, processar=True)
            if item["motivo"]:
                raise ErroDeLeitura(item["motivo"])
            return espectro
    raise ErroDeLeitura("sem-dados")


def ajustar_fase(e, p0, p1):
    """Refaz y a partir de e.complexo, sem fase aplicada; p0 e p1 em graus."""
    return replace(e, y=ng.proc_base.ps(e.complexo, p0, p1).real, fase=(float(p0), float(p1)))


def reconhecer_solvente(nome):
    """O nome como aparece em SOLVENTES, ou None."""
    def chave(texto):
        return re.sub(r"[\s()\-]", "", texto).lower()

    for solvente, (outros, *_) in TABELA_DE_SOLVENTES.items():
        if nome and chave(nome) in map(chave, (solvente, *outros)):
            return solvente
    return None


def valores_do_solvente(nome, nucleo):
    """δ do residual (1H) ou dos carbonos (13C); [] se o solvente não é reconhecido."""
    solvente = TABELA_DE_SOLVENTES.get(reconhecer_solvente(nome))
    if not solvente:
        return []
    return [centro for centro, *_ in solvente[3]] if nucleo == "13C" else [solvente[1]]


def calibrar(e, desvio):
    """O mesmo espectro com o eixo deslocado: ppm - desvio."""
    return replace(e, ppm=e.ppm - desvio)


def multiplicidade(picos, mhz):
    """{"mult", "j", "fraco"} dos picos [{"ppm", "altura"}] de um sinal.

    "mult" é um nome de PADROES, "m" quando nenhum serve, ou None sem picos ou sem mhz; "j" vem
    em Hz, do maior para o menor; "fraco" avisa que as alturas concordam mal com o padrão.
    """
    if not picos or not mhz:
        return {"mult": None, "j": [], "fraco": False}
    hz = np.array([p["ppm"] for p in picos]) * mhz
    alturas = np.abs([p["altura"] for p in picos])
    ordem = np.argsort(-hz)
    hz, alturas = hz[ordem], alturas[ordem]
    contam = alturas >= PICO_MINIMO * alturas.max()
    hz, alturas = hz[contam], alturas[contam] / alturas.max()
    melhor = None  # (nota, nome, js, erro de intensidade)
    if len(hz) <= MAXIMO_DE_PICOS:
        distancias = np.unique(np.round((hz[:, None] - hz)[np.triu_indices(len(hz), 1)], 2))
        for nome, linhas in PADROES.items():
            if len(hz) > prod(linhas):  # o padrão não tem tantas linhas
                continue
            for js in _acoplamentos(linhas, hz[0] - hz[-1], distancias):
                posicoes, intensidades = _linhas_do_padrao(linhas, js)
                if len(posicoes) != len(hz):
                    continue
                meio = (hz[0] + hz[-1]) / 2
                erro_p = np.abs(posicoes + meio - hz).max()
                erro_i = np.abs(intensidades - alturas).max()
                if erro_p > ERRO_DE_POSICAO or erro_i > ERRO_DE_INTENSIDADE:
                    continue
                nota = (erro_p / ERRO_DE_POSICAO + erro_i / ERRO_DE_INTENSIDADE
                        + PESO_DO_J * len(js))
                if melhor is None or nota < melhor[0]:
                    melhor = nota, nome, js, erro_i
    if melhor is None:
        return {"mult": "m", "j": [], "fraco": False}
    _, nome, js, erro_i = melhor
    return {"mult": nome, "j": [round(float(j), 1) for j in js],
            "fraco": bool(erro_i > ERRO_DE_FRACO)}


def _acoplamentos(linhas, largura, distancias):
    """Os conjuntos de J a testar, em ordem decrescente.

    Os primeiros saem das distâncias entre picos; o último é o que falta para as linhas das
    pontas ficarem a "largura" Hz uma da outra.
    """
    if not linhas:
        yield ()
        return
    menor, maior = FAIXA_DE_J
    for js in product(distancias, repeat=len(linhas) - 1):
        resto = largura - sum((n - 1) * j for n, j in zip(linhas, js))
        js = (*js, resto / (linhas[-1] - 1))
        if all(menor <= j <= maior for j in js) and all(a >= b - 0.01 for a, b in zip(js, js[1:])):
            yield js


def _linhas_do_padrao(linhas, js):
    """(posições em Hz em torno do centro, decrescentes; alturas, com a maior igual a 1)."""
    todas = [(0.0, 1)]
    for n, j in zip(linhas, js):
        todas = [(hz + (k - (n - 1) / 2) * j, area * comb(n - 1, k))
                 for hz, area in todas for k in range(n)]
    juntas = []
    for hz, area in sorted(todas, reverse=True):
        if juntas and juntas[-1][0] - hz < LINHAS_JUNTAS:
            antes, soma = juntas[-1]
            juntas[-1] = ((antes * soma + hz * area) / (soma + area), soma + area)
        else:
            juntas.append((hz, area))
    posicoes, areas = np.array(juntas).T
    return posicoes, areas / areas.max()


def achar_sinais(e):
    """Sinais do maior para o menor ppm, cada um no formato de medir, mais "rotulo":
    "solvente", "água", "TMS" ou None. Sinal com rótulo não tem multiplicidade.
    """
    sinais = [sinal for _, sinal in _sinais(e, *_picos(e))]
    if e.nucleo != "13C" and sinais:
        minima = AREA_MINIMA * max(abs(s["area"]) for s in sinais)
        sinais = [s for s in sinais if abs(s["area"]) >= minima]
    return sinais


def sinal_em(e, ppm, alcance):
    """O sinal do ponto de maior |y| a até "alcance" ppm do clique, mesmo abaixo do corte da
    listagem; None se ali nada passa de 5 vezes o ruído.
    """
    perto = np.flatnonzero(np.abs(e.ppm - ppm) <= alcance)
    if not len(perto):
        return None
    altura = np.abs(e.y) if e.nucleo == "13C" else e.y
    i = perto[altura[perto].argmax()]
    if not altura[i] > 5 * _ruido(e.y):
        return None
    # Se o alcance pegou só a encosta de um pico, sobe até o topo dele.
    sinal = np.sign(e.y[i]) if e.nucleo == "13C" else 1
    while True:
        vizinhos = [v for v in (i - 1, i + 1) if 0 <= v < len(e.y)]
        maior = max(vizinhos, key=lambda v: sinal * e.y[v])
        if sinal * e.y[maior] <= sinal * e.y[i]:
            break
        i = maior
    posicoes, alturas = _picos(e)
    passo = abs(e.ppm[0] - e.ppm[-1]) / max(len(e.ppm) - 1, 1)
    achados = np.flatnonzero(np.abs(posicoes - e.ppm[i]) <= passo)
    if len(achados):
        alvo = posicoes[achados[0]]
    else:  # fraco demais para a listagem: entra só aqui
        alvo = e.ppm[i]
        onde = np.searchsorted(-posicoes, -alvo)
        posicoes, alturas = np.insert(posicoes, onde, alvo), np.insert(alturas, onde, e.y[i])
    return next(s for membros, s in _sinais(e, posicoes, alturas) if alvo in membros)


def medir(e, de, ate):
    """{"de", "ate", "delta", "area", "picos": [{"ppm", "altura"}], "mult", "j", "fraco",
    "rotulo": None} da região, com de >= ate.

    A área é a integral em ppm; delta é o centro dos picos, ponderado por |altura|, ou o meio
    da região quando ela não tem picos. "mult", "j" e "fraco" são os de multiplicidade; no 13C,
    None, [] e False.
    """
    return _medir(e, *_picos(e), de, ate)


def _medir(e, ppm, alturas, de, ate):
    ate, de = sorted((float(de), float(ate)))
    pontos = e.y[(e.ppm >= ate) & (e.ppm <= de)]
    dentro = (ppm >= ate) & (ppm <= de)
    ppm, alturas = ppm[dentro], alturas[dentro]
    de, ate = (float(np.clip(v, e.ppm[-1], e.ppm[0])) for v in (de, ate))
    passo = (e.ppm[0] - e.ppm[-1]) / max(len(e.ppm) - 1, 1)
    delta = np.average(ppm, weights=np.abs(alturas)) if len(ppm) else (de + ate) / 2
    picos = [{"ppm": float(p), "altura": float(a)} for p, a in zip(ppm, alturas)]
    return {"de": de, "ate": ate, "delta": float(delta), "area": float(pontos.sum() * passo),
            "picos": picos, **multiplicidade(picos, None if e.nucleo == "13C" else e.mhz),
            "rotulo": None}


def _sinais(e, ppm, alturas):
    """[(posições dos picos, sinal)] de todos os picos, sem o corte por área."""
    if not len(ppm):
        return []
    mhz = e.mhz or MHZ_PADRAO
    solvente = TABELA_DE_SOLVENTES.get(reconhecer_solvente(e.solvente))
    rotulos = {}  # índice do primeiro pico do grupo: (rótulo, centro)
    if e.nucleo == "13C":
        # Cada pico é um sinal, menos os multipletos do solvente.
        margem, grupos = MARGEM_13C / mhz, {i: [i] for i in range(len(ppm))}
        for centro, linhas, j in solvente[3] if solvente else ():
            achado = _multipleto(ppm, alturas, centro, linhas, j / mhz)
            if achado:
                membros, meio = achado
                for i in membros:
                    grupos.pop(i, None)
                grupos[membros[0]] = membros
                rotulos[membros[0]] = ("solvente", meio)
        tms = _mais_perto(ppm, alturas, 0.0, 0.6)
        if tms is not None and tms in grupos:
            rotulos[tms] = ("TMS", None)
        grupos = [grupos[i] for i in sorted(grupos)]
    else:
        margem = MARGEM / mhz
        cortes = np.flatnonzero((ppm[:-1] - ppm[1:]) * mhz > DISTANCIA_DE_GRUPO)
        grupos = np.split(np.arange(len(ppm)), cortes + 1)

    primeiros = np.array([ppm[g[0]] for g in grupos])
    ultimos = np.array([ppm[g[-1]] for g in grupos])
    de = primeiros + margem
    ate = ultimos - margem
    # Vizinhos não dividem área: o limite é, no máximo, o meio do caminho entre eles.
    meios = (ultimos[:-1] + primeiros[1:]) / 2
    # O limite nunca deixa de fora um pico do próprio sinal (um pico da amostra pode cair
    # entre as linhas do solvente).
    ate[:-1] = np.maximum(ate[:-1], np.minimum(meios, ultimos[:-1]))
    de[1:] = np.minimum(de[1:], np.maximum(meios, primeiros[1:]))

    sinais = []
    for g, a, b in zip(grupos, de, ate):
        sinal = _medir(e, ppm[g], alturas[g], a, b)
        if e.nucleo == "13C":
            rotulo, meio = rotulos.get(g[0], (None, None))
            sinal["rotulo"] = rotulo
            if meio is not None:
                sinal["delta"] = float(meio)
        else:
            sinal["rotulo"] = _rotulo_1h(sinal, solvente)
            if sinal["rotulo"]:
                sinal.update(multiplicidade([], None))
        sinais.append((ppm[g], sinal))
    return sinais


def _rotulo_1h(sinal, solvente):
    picos = sinal["picos"]
    if not picos or picos[0]["ppm"] - picos[-1]["ppm"] > 0.05:
        return None
    residual, agua = solvente[1:3] if solvente else (None, None)
    for rotulo, valor, folga in (("TMS", 0.0, 0.05), ("solvente", residual, 0.05),
                                 ("água", agua, 0.10)):
        if valor is not None and abs(sinal["delta"] - valor) <= folga:
            return rotulo
    return None


def _mais_perto(ppm, alturas, valor, folga):
    """Índice do pico positivo mais perto de "valor", a até "folga" ppm, ou None."""
    perto = np.flatnonzero((np.abs(ppm - valor) <= folga) & (alturas > 0))
    return int(perto[np.abs(ppm[perto] - valor).argmin()]) if len(perto) else None


def _multipleto(ppm, alturas, valor, linhas, j):
    """(índices dos picos, centro) do multipleto do solvente, ou None. j em ppm.

    O centro fica a até 0,7 ppm de "valor" (0,3 se for linha única). As linhas das pontas
    podem faltar, desde que sobrem 3 simétricas.
    """
    if linhas == 1:
        i = _mais_perto(ppm, alturas, valor, 0.3)
        return None if i is None else ([i], ppm[i])

    def linha(posicao):
        return _mais_perto(ppm, alturas, posicao, 0.15 * j)

    melhor = None
    for meio in np.flatnonzero((np.abs(ppm - valor) <= 0.7) & (alturas > 0)):
        membros, pares = {int(meio)}, 0
        for k in range(1, linhas // 2 + 1):
            par = [linha(ppm[meio] + k * j), linha(ppm[meio] - k * j)]
            membros.update(i for i in par if i is not None)  # uma ponta pode vir sozinha
            if None in par:
                break
            pares = k
        chave = (pares, len(membros), -abs(ppm[meio] - valor))
        if pares and (melhor is None or chave > melhor[0]):
            melhor = chave, sorted(membros), ppm[meio]
    return melhor and melhor[1:]


def _ruido(y):
    tamanho = len(y) // BLOCOS
    if tamanho < 2:
        return 0.0
    return float(y[:tamanho * BLOCOS].reshape(BLOCOS, tamanho).std(axis=1).min())


def _picos(e):
    """(ppm, alturas) dos picos do espectro inteiro, do maior para o menor ppm.

    No 13C entram também os picos para baixo (DEPT, APT), com altura negativa.
    """
    if e.nucleo == "13C":
        piso = RUIDOS_13C * _ruido(e.y)
        corte = proeminencia = piso
        sentidos = (1, -1)
    else:
        maximo = max(float(e.y.max()), 0.0)
        piso = RUIDOS * _ruido(e.y)
        corte = max(piso, ALTURA_MINIMA * maximo)
        proeminencia = max(piso, PROEMINENCIA_MINIMA * maximo)
        sentidos = (1,)
    # Altura zero não é pico, mesmo sem ruído.
    corte = max(corte, np.finfo(float).tiny)
    indices = np.sort(np.concatenate(
        [find_peaks(s * e.y, height=corte, prominence=proeminencia)[0] for s in sentidos]))
    antes, topo, depois = e.y[indices - 1], e.y[indices], e.y[indices + 1]
    # Vértice da parábola pelos três pontos, em fração do passo; no topo chato fica o do meio.
    curva = antes - 2 * topo + depois
    desvio = np.divide(antes - depois, 2 * curva, out=np.zeros_like(topo), where=curva != 0)
    ppm = np.interp(indices + desvio, np.arange(len(e.ppm)), e.ppm)
    # Descarta as ondulações do corte do FID em volta de um pico forte.
    tamanho = np.abs(topo)
    distancia = np.abs(ppm[:, None] - ppm) * (e.mhz or MHZ_PADRAO)
    sem_ruido = tamanho - RUIDOS_NO_LOBULO * _ruido(e.y)
    lobulo = ((tamanho > tamanho[:, None]) & (tamanho > distancia * sem_ruido[:, None] / LOBULO)).any(axis=1)
    return ppm[~lobulo], topo[~lobulo]


def _candidatos(arquivos):
    """Gera (id, nome, tipo, ler); ler(item, processar) preenche o núcleo e devolve o Espectro.

    Sem processar, um FID só é conferido e o resultado é None.
    """
    soltos = {}
    for caminho, conteudo in arquivos.items():
        minusculo = caminho.lower()
        if minusculo.endswith((".dx", ".jdx")):
            yield (caminho, caminho.rsplit("/", 1)[-1], "dx",
                   lambda item, processar, c=conteudo: _ler_dx(c, item))
        elif minusculo.endswith(".zip"):
            yield from _experimentos(_abrir_zip(conteudo), caminho)
        else:
            soltos[caminho] = lambda c=conteudo: c
    yield from _experimentos(soltos, "")


def _abrir_zip(conteudo):
    """{caminho: função que extrai o conteúdo}, sem extrair nada ainda."""
    try:
        pacote = zipfile.ZipFile(io.BytesIO(conteudo))
    except zipfile.BadZipFile:
        raise ErroDeLeitura("corrompido" if conteudo.startswith(b"PK") else "formato") from None

    def extrair(info):
        if info.file_size > LIMITE_DO_ZIP:
            raise ErroDeLeitura("corrompido")
        return pacote.read(info)

    return {info.filename: lambda info=info: extrair(info)
            for info in pacote.infolist()
            if not info.is_dir() and ".." not in info.filename.split("/")}


def _experimentos(caminhos, pacote):
    pastas = {}
    for caminho, obter in caminhos.items():
        for nome in DO_EXPERIMENTO:
            if caminho == nome or caminho.endswith("/" + nome):
                pasta = caminho.removesuffix(nome).rstrip("/")
                pastas.setdefault(pasta, {})[nome] = obter
    for pasta, partes in sorted(pastas.items()):
        id = "/".join(p for p in (pacote, pasta) if p) or "pasta"
        tipo = "1r" if "pdata/1/1r" in partes else "fid" if "fid" in partes else None
        yield (id, id.rsplit("/", 1)[-1], tipo,
               lambda item, processar, partes=partes, id=id:
                   _ler_bruker(partes, id, item, processar))


def _examinar(id, nome, tipo, ler, processar):
    item = {"id": id, "nome": nome, "tipo": tipo, "nucleo": None, "motivo": None}
    espectro = None
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            espectro = ler(item, processar)
    except ErroDeLeitura as erro:
        item["motivo"] = erro.motivo
    except Exception:  # o nmrglue falha de muitas formas com arquivo estragado
        item["motivo"] = "corrompido"
    return item, espectro


def _exigir_nucleo(nucleo, item):
    """Sem núcleo declarado, o arquivo é aceito."""
    item["nucleo"] = str(nucleo or "").strip("<>^ ") or None
    if item["nucleo"] not in (None, *ALARGAMENTO):
        raise ErroDeLeitura("nucleo")


def _ler_dx(conteudo, item):
    if b"##TITLE" not in conteudo:
        raise ErroDeLeitura("formato")
    if re.search(rb"(?im)^##\s*(NUM ?DIM\s*=\s*[2-9]|DATA ?TYPE\s*=\s*ND )", conteudo):
        raise ErroDeLeitura("2d")
    with tempfile.TemporaryDirectory() as pasta:
        caminho = os.path.join(pasta, "espectro.dx")
        with open(caminho, "wb") as arquivo:
            arquivo.write(conteudo)
        dic, dados = ng.jcampdx.read(caminho)

    def campo(nome):
        return dic[nome][0] if nome in dic else None

    def numero(nome):
        return float(dic[nome][0]) if nome in dic else None

    if "FID" in (campo("DATATYPE") or "").upper():
        raise ErroDeLeitura("sem-dados")
    _exigir_nucleo(campo(".OBSERVENUCLEUS") or campo("$NUC1"), item)
    if dados is None:
        raise ErroDeLeitura("corrompido")
    y = np.asarray(dados[0] if isinstance(dados, list) else dados, float)  # NTUPLES: [real, imag]
    declarados = campo("NPOINTS") or campo("VARDIM")
    n = len(y)
    if n == 0 or (declarados and int(float(declarados.split(",")[0])) != n):
        raise ErroDeLeitura("corrompido")

    mhz = numero(".OBSERVEFREQUENCY") or numero("$SFO1")
    deslocamento, sw, sf = numero("$OFFSET"), numero("$SWP"), numero("$SF")
    if deslocamento is not None and sw and sf:
        # Uma região exportada mantém o $OFFSET e o $SWP do espectro inteiro.
        if (campo("XUNITS") or "").upper() == "HZ":
            primeiro, ultimo = numero("FIRSTX"), numero("LASTX")
            if (primeiro is None or ultimo is None or n < 2
                    or not isclose(sw, abs(primeiro - ultimo) * n / (n - 1), rel_tol=1e-3)):
                raise ErroDeLeitura("sem-escala")
        ppm = deslocamento - np.arange(n) * sw / n / sf
    elif (campo("XUNITS") or "").upper() == "PPM":
        ppm = np.linspace(numero("FIRSTX"), numero("LASTX"), n)
        if ppm[0] < ppm[-1]:
            ppm, y = ppm[::-1], y[::-1]
    else:
        raise ErroDeLeitura("sem-escala")
    solvente = (campo(".SOLVENTNAME") or campo("$SOLVENT") or "").strip("<> ") or None
    return Espectro(ppm, y, mhz, solvente, item["id"], "dx", None, None, item["nucleo"])


def _ler_bruker(partes, origem, item, processar):
    with tempfile.TemporaryDirectory() as raiz:
        def gravar(nome):
            destino = os.path.join(raiz, *nome.split("/"))
            os.makedirs(os.path.dirname(destino), exist_ok=True)
            with open(destino, "wb") as arquivo:
                arquivo.write(partes[nome]())
            return destino

        def parametros(nome):
            return ng.bruker.read_jcamp(gravar(nome)) if nome in partes else {}

        acqus, procs = parametros("acqus"), parametros("pdata/1/procs")
        if any(marca in partes for marca in MARCAS_DE_2D) or acqus.get("PARMODE", 0) > 0:
            raise ErroDeLeitura("2d")
        _exigir_nucleo(acqus.get("NUC1") or procs.get("AXNUC"), item)
        if item["tipo"] is None:
            raise ErroDeLeitura("sem-dados")
        if item["tipo"] == "fid":
            # Canal único (0) ou sequencial (2): o FID não é complexo simultâneo.
            if acqus.get("AQ_mod") in (0, 2):
                raise ErroDeLeitura("formato")
            sf = procs.get("SF") or acqus.get("BF1")
            if not (sf and acqus.get("SFO1") and acqus.get("SW_h")):
                raise ErroDeLeitura("sem-escala")
            bytes_por_ponto = 8 if acqus.get("DTYPA") == 2 else 4
            tamanho = os.path.getsize(gravar("fid"))
            # TD conta as partes real e imaginária; a Bruker pode completar o arquivo com zeros.
            minimo = acqus.get("TD", 0) * bytes_por_ponto
            if not minimo or tamanho < minimo or tamanho % bytes_por_ponto:
                raise ErroDeLeitura("corrompido")
            if not processar:
                return None
            return _processar_fid(raiz, sf, origem, procs, item["nucleo"])
        if not (procs.get("SF") and procs.get("SW_p") and "OFFSET" in procs):
            raise ErroDeLeitura("sem-escala")
        binario = gravar("pdata/1/1r")
        # read_pdata aplica NC_proc e BYTORDP.
        _, y = ng.bruker.read_pdata(os.path.dirname(binario), read_acqus=False)

    n = len(y)
    if y.ndim != 1 or n != procs["SI"]:
        raise ErroDeLeitura("corrompido")
    ppm = procs["OFFSET"] - np.arange(n) * procs["SW_p"] / n / procs["SF"]
    solvente = acqus.get("SOLVENT") or procs.get("SOLVENT") or None
    return Espectro(ppm, np.asarray(y, float), float(acqus.get("SFO1") or procs["SF"]), solvente,
                    origem, "1r", None, None, item["nucleo"])


def _autofase(complexo, p0, p1):
    """(p0, p1) em graus, a partir do chute dado; determinístico e sem imprimir nada."""
    return ng.proc_autophase.autops(complexo, "acme", p0, p1, return_phases=True, disp=False)[1]


def _processar_fid(pasta, sf, origem, procs, nucleo):
    """FID para espectro, no eixo do TopSpin: ppm decrescente, referenciado por SF (MHz)."""
    # TD conta real e imaginário: o sinal é complexo, mesmo se faltar AQ_mod.
    dic, fid = ng.bruker.read(pasta, shape=(-1,), cplex=True, read_procs=False,
                              read_pulseprogram=False)
    acqus = dic["acqus"]
    fid = fid[:acqus["TD"] // 2]
    if not np.isfinite(fid).all():
        raise ErroDeLeitura("corrompido")
    fid = ng.bruker.remove_digital_filter(dic, fid)
    sw = acqus["SW_h"]
    fid = ng.proc_base.em(fid, lb=ALARGAMENTO[nucleo or "1H"] / sw)
    n = 1 << (2 * len(fid) - 1).bit_length()
    espectro = ng.proc_base.fft(ng.proc_base.zf_size(fid, n))
    # A FFT sai em frequência crescente. Invertida e girada de um ponto, o índice 0 fica na
    # borda de cima (portadora + SW_h / 2), como o OFFSET do TopSpin.
    complexo = np.roll(espectro[::-1], 1)
    ppm = ((acqus["SFO1"] - sf) * 1e6 + sw / 2 - np.arange(n) * sw / n) / sf
    fase = (0.0, 0.0)
    if complexo.any():  # o autops divide pelo máximo
        achada = _autofase(complexo, 0.0, 0.0)
        faseado = ng.proc_base.ps(complexo, *achada).real
        # O "acme" pode parar no espectro de cabeça para baixo: recomeça a 180 graus dali.
        if -faseado.min() > faseado.max():
            achada = _autofase(complexo, achada[0] + 180, achada[1])
        if np.isfinite(achada).all():
            fase = achada
    solvente = acqus.get("SOLVENT") or procs.get("SOLVENT") or None
    e = Espectro(ppm, complexo.real, float(acqus["SFO1"]), solvente, origem, "fid", complexo, None, nucleo)
    return ajustar_fase(e, *fase)

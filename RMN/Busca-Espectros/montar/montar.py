"""Junta tudo e grava os arquivos de dados/.

    python montar/montar.py [--so-medir]

Lê saida/lidos.pkl (ler.py) e saida/previstos.npz (prever.py). Com --so-medir, só mostra como o corte dos
espectros trocados separa os certos dos errados. Precisa de numpy e numba.
"""
import base64
import json
import pickle
import re
import sys
import zlib
from pathlib import Path

import numpy as np
from numba import njit

AQUI = Path(__file__).parent
DADOS = AQUI.parent / "dados"
SAIDA = AQUI / "saida"
POR_BLOCO = 4096  # o mesmo de js/base.js
POR_ARQUIVO = 12_000_000  # caracteres de base64
TOPO = {"c": 3000, "h": 4000}  # maior δ possível, na escala da base
ESCALA = {"c": 10, "h": 100}
CORTE = 0.32  # nota acima da qual o ¹³C não combina com a estrutura (tira 1,9% dos medidos e 44% dos trocados)
SEM_PAR = 60  # 6 ppm: a previsão erra mais do que uma medida
MAXIMO = 250  # espectros de uma molécula em um núcleo

# Nome no NMRexp, nome na página, δ do ¹³C do solvente e distância em que ele é reconhecido.
SOLVENTES = [("", "", None, 0), ("CDCl3", "CDCl₃", 77.16, 0.5), ("DMSO-d6", "DMSO-d₆", 39.52, 0.7), ("CD3COCD3", "Acetona-d₆", 29.84, 0.7),
             ("CD3OD", "CD₃OD", 49.0, 0.7), ("CD2Cl2", "CD₂Cl₂", 53.84, 0.6), ("C6D6", "C₆D₆", 128.06, 0.4), ("CD3CN", "CD₃CN", 1.32, 0.6),
             ("D2O", "D₂O", None, 0), ("THF-d8", "THF-d₈", 67.21, 0.5), ("DMF-d7", "DMF-d₇", None, 0), ("mixed", "mistura de solventes", None, 0), ("outro", "outro solvente", None, 0)]
CODIGO = {nome: k for k, (nome, *_) in enumerate(SOLVENTES)} | {"not_known": 0}


@njit(cache=True)
def notas(sig, ini, prev, pini, dona):
    """A mesma conta de js/comparacao.js, entre cada espectro e o previsto para a molécula `dona`."""
    saida = np.empty(len(dona))
    for e in range(len(dona)):
        a, b = sig[ini[e]:ini[e + 1]], prev[pini[dona[e]]:pini[dona[e] + 1]]
        n, m = len(a), len(b)
        t = np.arange(m + 1) * float(SEM_PAR)
        for i in range(n):
            novo = np.empty(m + 1)
            novo[0] = t[0] + SEM_PAR
            for j in range(m):
                novo[j + 1] = min(t[j] + abs(float(a[i]) - float(b[j])), t[j + 1] + SEM_PAR, novo[j] + SEM_PAR)
            t = novo
        saida[e] = t[m] / (SEM_PAR * (n + m)) if n + m else 1.0
    return saida


def conferir(lidos):
    """Nota do ¹³C medido contra o previsto, para cada espectro de ¹³C; e contra o de outra molécula do artigo."""
    z = np.load(SAIDA / "previstos.npz")
    posto = {s: k for k, s in enumerate((SAIDA / "smiles.txt").read_text(encoding="utf-8").split("\n"))}
    quais = [k for k, x in enumerate(lidos) if x[6] == "c"]
    listas = [sorted({round(d * 10) for d, _ in lidos[k][7]}, reverse=True) for k in quais]
    ini = np.cumsum([0] + [len(s) for s in listas])
    sig = np.fromiter((v for s in listas for v in s), dtype=np.int32, count=int(ini[-1]))
    dona = np.array([posto[lidos[k][1]] for k in quais])
    certa = notas(sig, ini, z["deltas"], z["inicios"], dona)
    # A vizinha na lista costuma ser do mesmo artigo: é o erro que a extração cometeria.
    trocada = notas(sig, ini, z["deltas"], z["inicios"], np.roll(dona, 1))
    diferente = np.roll(dona, 1) != dona
    return np.array(quais), certa, trocada[diferente]


def limpar_solvente(sinais, solvente, diferentes):
    """Tira o sinal do solvente que veio junto na lista: só quando há mais sinais que carbonos diferentes."""
    _, _, delta, perto = SOLVENTES[CODIGO.get(solvente, 0)]
    if delta is None or len(sinais) <= diferentes:
        return sinais
    return [s for s in sinais if abs(s[0] - delta) > perto] or sinais


def varints(valores):
    """7 bits por byte, os de baixo primeiro; o bit de cima diz que há mais. Valores menores que 2^21."""
    v = np.asarray(valores, dtype=np.int64)
    assert len(v) == 0 or (v.min() >= 0 and v.max() < 1 << 21)
    n = 1 + (v >= 1 << 7) + (v >= 1 << 14)
    fim = np.cumsum(n)
    saida = np.zeros(int(fim[-1]) if len(v) else 0, dtype=np.uint8)
    for k in range(3):
        tem = n > k
        saida[(fim - n + k)[tem]] = ((v[tem] >> (7 * k)) & 127) | np.where(n[tem] > k + 1, 128, 0)
    return saida.tobytes()


def comprimir(dados):
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    return c.compress(dados) + c.flush()


def resumo(formula):
    """FNV-1a dobrado em 16 bits, como em js/formula.js."""
    h = 0x811C9DC5
    for c in formula.encode():
        h = ((h ^ c) * 0x01000193) & 0xFFFFFFFF
    return (h ^ (h >> 16)) & 0xFFFF


def gravar_pacote(pacote, fluxos, **mais):
    """Um arquivo atrás do outro com o base64 dos fluxos, e onde cada fluxo começa."""
    tudo, onde = bytearray(), {}
    for nome, dados in fluxos.items():
        c = comprimir(dados)
        onde[nome] = [len(tudo), len(c)]
        tudo += c
    passo = POR_ARQUIVO // 4 * 3
    pedacos = [tudo[i:i + passo] for i in range(0, len(tudo), passo)]
    for k, p in enumerate(pedacos):
        (DADOS / f"{pacote}-{k + 1}.js").write_text(
            f'Base.parte("{pacote}",{k},"{base64.b64encode(p).decode()}");\n', encoding="ascii")
    print(f"{pacote}: {len(tudo) * 4 / 3e6:.1f} MB em {len(pedacos)} arquivos")
    return {"arquivos": len(pedacos), "mb": round(len(tudo) * 4 / 3e6, 1), "fluxos": onde, **mais}


def gravar_colecao(colecao, espectros):
    """`espectros`: listas (smiles, formula, nucleo, sinais, solvente, artigo), na ordem dos artigos."""
    moleculas, artigos = {}, {}
    grupos = {"c": [], "h": []}
    for smiles, formula, nucleo, sinais, solvente, artigo in espectros:
        m = moleculas.setdefault(smiles, len(moleculas))
        if m == len(grupos["c"]):
            grupos["c"].append([])
            grupos["h"].append([])
        a = artigos.setdefault(artigo, len(artigos))
        grupo = grupos[nucleo][m]
        # A mesma lista repetida no mesmo artigo conta uma vez.
        if len(grupo) < MAXIMO and (sinais, a) not in ((s, b) for s, b, _ in grupo):
            grupo.append((sinais, a, CODIGO.get(solvente, CODIGO["outro"])))
    formulas = dict.fromkeys(moleculas)
    for smiles, formula, *_ in espectros:
        formulas[smiles] = re.sub(r"[+-]\d*$", "", formula)  # sem a carga, como em js/formula.js
    nomes = list(moleculas)
    pacotes = {}
    for nucleo in "ch":
        lista = [x for grupo in grupos[nucleo] for x in grupo]
        deltas, hs = [], []
        for sinais, _, _ in lista:
            antes = TOPO[nucleo]
            for v, n in sinais:
                deltas.append(antes - v)
                antes = v
                hs.append(n)
        a = np.array([a for _, a, _ in lista], dtype=np.int64)
        d = np.diff(a, prepend=0)
        fluxos = {
            "contagem": bytes(len(g) for g in grupos[nucleo]),
            "tamanhos": bytes(len(s) for s, _, _ in lista),
            "deltas": varints(deltas),
            "artigos": varints(np.where(d < 0, -2 * d - 1, 2 * d)),
            "solventes": bytes(s for _, _, s in lista),
        }
        if nucleo == "h":
            fluxos["hs"] = bytes(hs)
        pacotes[f"{colecao}-{nucleo}"] = gravar_pacote(
            f"{colecao}-{nucleo}", fluxos, espectros=len(lista), sinais=len(deltas), topo=TOPO[nucleo],
            moleculas=sum(1 for g in grupos[nucleo] if g))
    blocos = {f"smiles{b}": "\n".join(nomes[k:k + POR_BLOCO]).encode() for b, k in enumerate(range(0, len(nomes), POR_BLOCO))}
    pacotes[f"{colecao}-m"] = gravar_pacote(f"{colecao}-m", {
        "formulas": np.array([resumo(formulas[s]) for s in nomes], dtype="<u2").tobytes(),
        "artigos": "\n".join(artigos).encode(), **blocos})
    return pacotes, {"moleculas": len(nomes), "artigos": len(artigos)}


def lista_final(x):
    """Os sinais na escala da base, do maior δ para o menor, sem repetir; None se a lista não serve."""
    _, _, _, n_c, diferentes, n_h, nucleo, sinais, solvente, artigo = x
    da_base = artigo.startswith("nmrshiftdb2:")
    if nucleo == "c":
        if not da_base:
            sinais = limpar_solvente(sinais, solvente, diferentes)
            if not 0.6 * diferentes <= len(sinais) <= n_c + 4:
                return None
        return tuple((v, 0) for v in sorted({round(d * 10) for d, _ in sinais}, reverse=True))
    soma = sum(n or 1 for _, n in sinais)
    if not 0.6 * n_h <= soma <= 1.15 * n_h + 1:
        return None
    juntos = {}
    for d, n in sinais:
        v = round(d * 100)
        juntos[v] = min(255, juntos.get(v, 0) + (n or 1))
    return tuple(sorted(juntos.items(), reverse=True))


def main():
    with open(SAIDA / "lidos.pkl", "rb") as f:
        lidos = pickle.load(f)
    quais, certa, trocada = conferir(lidos)
    print("corte  medidos que saem  trocados que passam")
    for corte in (0.24, 0.28, 0.32, 0.36, 0.40, 0.45, 0.50):
        print(f"{corte:.2f}   {np.mean(certa > corte):.2%}   {np.mean(trocada <= corte):.2%}")
    if "--so-medir" in sys.argv:
        np.savez(SAIDA / "notas.npz", quais=quais, certa=certa)
        return
    fora = {int(k) for k, nota in zip(quais, certa) if nota > CORTE and not lidos[k][9].startswith("nmrshiftdb2:")}
    # O ¹H que veio com um ¹³C trocado também sai.
    trocados = {(lidos[k][0], lidos[k][9]) for k in fora}
    colecoes = {"nmrexp": [], "nmrshiftdb2": []}
    for k, x in enumerate(lidos):
        if k in fora or (x[6] == "h" and (x[0], x[9]) in trocados):
            continue
        sinais = lista_final(x)
        if sinais and len(sinais) < 256:
            colecoes["nmrshiftdb2" if x[9].startswith("nmrshiftdb2:") else "nmrexp"].append((x[0], x[2], x[6], sinais, x[8], x[9]))
    print(f"{len(fora)} espectros de ¹³C não combinam com a estrutura")
    for velho in DADOS.glob("nmr*.js"):
        velho.unlink()
    indice = {"solventes": [nome for _, nome, _, _ in SOLVENTES], "colecoes": {}, "pacotes": {}}
    for colecao, espectros in colecoes.items():
        pacotes, conta = gravar_colecao(colecao, espectros)
        indice["pacotes"].update(pacotes)
        indice["colecoes"][colecao] = conta
    (DADOS / "indice.js").write_text(
        "// Gerado por montar/montar.py. Não editar à mão.\n"
        f"const INDICE = {json.dumps(indice, ensure_ascii=False, separators=(',', ':'))};\n", encoding="utf-8")
    print({c: v for c, v in indice["colecoes"].items()})


if __name__ == "__main__":
    main()

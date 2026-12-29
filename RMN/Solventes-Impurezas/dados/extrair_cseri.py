"""Lê as tabelas 1 a 3 de Cseri e col. (2023) e grava um CSV.

Uso: python3 dados/extrair_cseri.py CAMINHO_DO_PDF
O PDF não faz parte do repositório.

No PDF, o texto das tabelas é desenho, não texto. Cada letra tem sempre o mesmo contorno, então o
programa separa os contornos, junta os iguais (170 formas em 44.952 letras) e troca cada forma pela
letra dada em LETRAS, preenchida à mão olhando as formas. Não há reconhecimento aproximado.
"""
import csv, ctypes, functools, os, re, sys
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import pypdfium2 as pdfium
import pypdfium2.raw as raw

PAGINAS = range(4, 26)
FORMAS = 170
SOLVENTES = {
    1: ["acetona", "cd3cn", "cdcl3", "dmso"],
    2: ["cd3od", "thf", "tolueno", "d2o"],
    3: ["acetona", "cd3cn", "cdcl3", "dmso", "cd3od", "thf", "tolueno", "d2o"],
}
tabela_da_pagina = lambda p: 1 if p <= 10 else 2 if p <= 18 else 3

# Número da forma, na ordem em que aparece no PDF, e a letra. "^" marca as notas de rodapé.
LETRAS = {}
def put(formas, letras):
    LETRAS.update(zip(formas, letras))
put(range(0,28),['D','C','3','O',')','(','N','l','M','d','S','-','6','m','e','a','o','P','n','t','r','∫','δ','m','p',']','[','M'])
put(range(28,42),['H','u','z','t','J',',','.','i','l','b','1','A','N','/'])
put(range(42,56),['^a','9','5','2','s','–','0','8','3','7','6','4','o','B'])
put(range(56,70),['e','d','n','a','c','q','x','O','^c','^b','h','y','-','r'])
put(range(70,78),['G','T','v','(',')','C','L','^d'])
put([88,89,90,91,92,93,94,97],['D','R','S','j','I','N','g','^a'])
put([98,99,100,101,103,104,105,106,107,108,109,110,111],['f','S','R','E','P','₃','^d','α','₂','=','a','n','s'])
put([112,113,116,117,118,119,120,121,123,124,125],['r','t','^f','c','i','','e',',','p','V','γ'])
put([128,129,130,131,132,133,134],['H','T','F','8','5','2','^e'])
put([149,150,151,156,160,161,162,163,164,165,166,167,168,169],['^f','^h','^g','d','U','k','^i','b','^f',';','^,','>','^g','^b'])


@functools.lru_cache
def abrir(caminho, _processo):
    return pdfium.PdfDocument(caminho)


def desenhos(caminho, pagina):
    x, y = ctypes.c_float(), ctypes.c_float()
    for objeto in abrir(caminho, os.getpid())[pagina].get_objects(max_depth=3):
        if objeto.type != raw.FPDF_PAGEOBJ_PATH:
            continue
        pontos = []
        for i in range(raw.FPDFPath_CountSegments(objeto)):
            s = raw.FPDFPath_GetPathSegment(objeto, i)
            raw.FPDFPathSegment_GetPoint(s, x, y)
            pontos.append((raw.FPDFPathSegment_GetType(s), x.value, y.value))
        yield pontos


def ler_pagina(caminho, pagina):
    """Devolve as letras [(objeto, x0, y0, x1, y1, tipo, pontos)], os fios e as bordas das faixas verdes [y]."""
    letras, fios, bordas = [], [], set()
    for n, pontos in enumerate(desenhos(caminho, pagina)):
        partes, atual = [], []
        for p in pontos:
            if p[0] == raw.FPDF_SEGMENT_MOVETO and atual:
                partes.append(atual)
                atual = []
            atual.append(p)
        partes.append(atual)
        caixas = []
        for parte in partes:
            a = np.array([[x, y] for _, x, y in parte])
            caixas.append((*a.min(0), *a.max(0), "".join(str(t) for t, _, _ in parte), a))
        if len(pontos) <= 6 and caixas[0][2] - caixas[0][0] > 4:  # fundo de célula ou fio
            if caixas[0][3] - caixas[0][1] < 1.5 and caixas[0][2] - caixas[0][0] > 300 and caixas[0][3] < 700:
                fios.append(float(caixas[0][3]))
            elif caixas[0][3] - caixas[0][1] > 5:
                bordas.update((float(caixas[0][1]), float(caixas[0][3])))
            continue
        usadas = set()
        for i in sorted(range(len(caixas)), key=lambda i: caixas[i][0] - caixas[i][2]):
            if i in usadas:
                continue
            grupo = [i]
            for j in range(len(caixas)):
                if j in usadas or j == i:
                    continue
                a, b = caixas[i], caixas[j]
                comum = min(a[2], b[2]) - max(a[0], b[0])
                if comum > 0.7 * min(a[2] - a[0], b[2] - b[0]) and max(a[1], b[1]) - min(a[3], b[3]) < 2.2:
                    grupo.append(j)
            usadas.update(grupo)
            g = [caixas[k] for k in sorted(grupo, key=lambda k: (caixas[k][4], caixas[k][0]))]
            x0, y0 = min(c[0] for c in g), min(c[1] for c in g)
            letras.append((n, x0, y0, max(c[2] for c in g), max(c[3] for c in g), tuple(c[4] for c in g),
                           np.concatenate([c[5] - [x0, y0] for c in g])))
    return letras, sorted(fios, reverse=True), sorted(bordas, reverse=True)


def textos(letras, formas, conhecidas):
    """Troca as formas por letras e devolve [(x0, x1, y do meio, texto)]."""
    por_objeto = defaultdict(list)
    for n, x0, y0, x1, y1, tipo, pontos in letras:
        for k in conhecidas[tipo]:
            if np.abs(formas[k] - pontos).max() < 0.12:
                break
        else:
            k = len(formas)
            formas.append(pontos)
            conhecidas[tipo].append(k)
        if k in LETRAS:
            por_objeto[n].append((x0, x1, y0, y1, LETRAS[k]))
    saida = []
    for g in por_objeto.values():
        g.sort()
        texto = g[0][4]
        for a, b in zip(g, g[1:]):
            texto += (" " if b[0] - a[1] > 1.35 else "") + b[4]
        saida.append((min(c[0] for c in g), max(c[1] for c in g), (min(c[2] for c in g) + max(c[3] for c in g)) / 2, texto))
    return saida


def junto(ts):
    """Junta os textos de uma célula, linha por linha; as notas (^a) vão para o fim."""
    linhas = []
    for t in sorted((t for t in ts if t[3][0] != "^"), key=lambda t: -t[2]):
        if linhas and linhas[-1][0][2] - t[2] < 4:
            linhas[-1].append(t)
        else:
            linhas.append([t])
    texto = " ".join(t[3] for l in linhas for t in sorted(l, key=lambda t: t[0]))
    return " ".join([texto, *sorted(t[3] for t in ts if t[3][0] == "^")]).strip()


def montar_pagina(pagina, ts, fios, bordas):
    """Devolve [(composto, grupo, integral, solvente, δ, multiplicidade)] como estão no artigo."""
    tabela = tabela_da_pagina(pagina)
    solventes = SOLVENTES[tabela]
    deltas = sorted((t for t in ts if t[3] == "δ"), key=lambda t: t[0])
    rotulo = next(t for t in ts if t[3] in ("Proton", "Carbon"))
    if len(deltas) != len(solventes):
        raise ValueError(f"página {pagina}: {len(deltas)} colunas de δ")
    centro = (rotulo[0] + rotulo[1]) / 2
    colunas = [t[0] - (16 if tabela < 3 else 12) for t in deltas]
    # As linhas de dados ficam abaixo da última linha do cabeçalho.
    fundo = min(t[2] for t in ts if t[3] in ("[ppm]", "(ppm)"))
    fios = [f for f in fios if f < fundo]
    if tabela < 3:
        meio = next((t[0] + t[1]) / 2 for t in ts if t[3] == "∫")
    saida = []
    for cima, baixo in zip(fios, fios[1:]):
        dentro = [t for t in ts if baixo < t[2] < cima]
        nomes = [t for t in dentro if t[0] < centro - 17 and t[1] < centro + 4]
        nome = " ".join(t[3] for t in sorted(nomes, key=lambda t: (-round(t[2] / 5), t[0])))
        resto = [t for t in dentro if t not in nomes]
        # Uma linha da tabela sim, outra não, tem fundo verde: as bordas do verde separam as linhas.
        cortes = [cima]
        for y in [b for b in bordas if baixo + 3 < b < cima - 3] + [baixo]:
            if cortes[-1] - y > 3:
                cortes.append(y)
        linhas = [defaultdict(list) for _ in cortes[1:]]
        for t in resto:
            n = next(k for k, y in enumerate(cortes[1:]) if t[2] > y)
            x = (t[0] + t[1]) / 2
            linhas[n][sum(x > c for c in colunas) - 1].append(t)
        for linha in linhas:
            esquerda = linha[-1]
            integral = [t for t in esquerda if tabela < 3 and abs((t[0] + t[1]) / 2 - meio) < 12]
            grupo = re.sub(r"(?<=[HC]) (?=\d)", "", junto([t for t in esquerda if t not in integral]))
            for k, solvente in enumerate(solventes):
                itens = linha[k]
                if tabela < 3:
                    corte = colunas[k] + 32
                    d = junto([t for t in itens if t[0] < corte])
                    m = junto([t for t in itens if t[0] >= corte])
                else:
                    d, m = junto(itens), ""
                saida.append((nome, grupo, junto(integral), solvente, d, m))
    return saida


def tudo(caminho):
    with ProcessPoolExecutor(4) as grupo:
        paginas = list(grupo.map(functools.partial(ler_pagina, caminho), PAGINAS))
    formas, conhecidas = [], defaultdict(list)
    lidas = [(p, textos(letras, formas, conhecidas), fios, bordas) for p, (letras, fios, bordas) in zip(PAGINAS, paginas)]
    if len(formas) != FORMAS:
        raise ValueError(f"{len(formas)} formas; LETRAS vale para {FORMAS}")
    return lidas


# Cada composto: trecho do nome no artigo, chave no Hub e o que é cada átomo da numeração do artigo.
# "!" marca carbono sem H e "~" marca H lábil. O mesmo número serve para H e C; "H5" ou "C5" vale só para um.
ATOMOS = [
    ("Benzoic acid", "benzoic acid", {"1b": "~COOH", "2": "CH orto", "4": "CH para", "3": "CH meta", "1a": "!COOH", "1": "!C ipso"}),
    ("bmim", "bmim OAc", {"2": "CH (2) do imidazólio", "4": "CH (4) do imidazólio", "5": "CH (5) do imidazólio", "1a": "NCH₂ do butil",
        "3a": "NCH₃", "7": "CH₃ do acetato", "6": "!CO₂⁻", "1b": "CH₂ (2) do butil", "1c": "CH₂ (3) do butil", "1d": "CH₃ do butil"}),
    ("1-Butyl-2-", "1-butyl-2-pyrrolidone", {"2": "!C=O", "5": "NCH₂ do anel", "1a": "NCH₂ do butil", "3": "CH₂C=O", "4": "CH₂ (4) do anel",
        "1b": "CH₂ (2) do butil", "1c": "CH₂ (3) do butil", "1d": "CH₃ do butil"}),
    ("Collidine", "2,4,6-collidine", {"3": "CH (3,5)", "2a": "CH₃ (2,6)", "4a": "CH₃ (4)", "2": "!C (2,6)", "4": "!C (4)"}),
    ("Choline", "choline L-lactate", {"6": "CH do lactato", "3": "CH₂OH", "2": "NCH₂", "1": "N(CH₃)₃", "7": "CH₃ do lactato", "5": "!CO₂⁻"}),
    ("Citric", "citric acid", {"1a": "~COOH dos CH₂", "4a": "~COOH central", "2": "CH₂", "4": "!COOH central", "1": "!COOH dos CH₂", "3": "!C–OH"}),
    ("dimethyl ketal", "cyclohexanone dimethyl ketal", {"2": "CH₂ (2,6)", "3": "CH₂ (3,5)", "4": "CH₂ (4)"}),
    ("Cyclohexanone", "cyclohexanone", {"1": "!C=O", "2": "CH₂ (2,6)", "3": "CH₂ (3,5)", "4": "CH₂ (4)"}),
    ("hemiketal", "cyrene methyl hemiketal", {"5": "CH (5), O–CH–O", "1": "CH (1), OCH", "7": "OCH₂", "4a": "~OH", "3,2": "CH₂ (2 e 3)",
        "3": "CH₂ (3)", "2": "CH₂ (2)", "4": "!C (4)"}),
    ("Cyrene", "cyrene", {"5": "CH (5), O–CH–O", "1": "CH (1), OCH", "7": "OCH₂", "3": "CH₂C=O", "2": "CH₂ (2)", "4": "!C=O"}),
    ("nonene", "DBN", {}), ("DBN$", "DBN", {"9": "!C=N", "6": "NCH₂ (6)", "2": "NCH₂ (2)", "4": "NCH₂ (4)", "8": "CH₂C=N", "3": "CH₂ (3)", "7": "CH₂ (7)"}),
    ("undecene", "DBU", {}), ("DBU$", "DBU", {"11": "!C=N", "6": "NCH₂ (6)", "4": "NCH₂ (4)", "2": "NCH₂ (2)", "10": "CH₂C=N",
        "8": "CH₂ (8)", "7": "CH₂ (7)", "9": "CH₂ (9)", "3": "CH₂ (3)"}),
    ("Diisopropyl", "DIPEA", {"2": "CH do isopropil", "3": "CH₂ do etil", "4": "CH₃ do etil", "1": "CH₃ do isopropil"}),
    ("isosorbide", "dimethyl isosorbide", {"4": "CH (4)", "3": "CH (3)", "5": "CH (5)", "2": "CH (2)", "6": "OCH₂ (6)", "1": "OCH₂ (1)",
        "5a": "OCH₃ (5)", "2a": "OCH₃ (2)"}),
    # O nome no artigo é "2-methylpentanoate", mas os dados e a marca IRIS são do 2-metilglutarato.
    ("IRIS major", "dimethyl 2-methylglutarate", {"1": "!C=O (1)", "5": "!C=O (5)", "H5": "CH₂ (3)", "1a": "OCH₃ (1)", "5a": "OCH₃ (5)",
        "1a/C5a": "OCH₃", "2": "CH", "4": "CH₂C=O", "3": "CH₂ (3)", "2a": "CH₃ (2)"}),
    ("imidazolidinone", "DMI", {"3": "NCH₂", "1a": "NCH₃", "2": "!C=O"}),
    ("lactamide", "N,N-dimethyllactamide", {"2a": "~OH", "2": "CH", "1b": "NCH₃ (b)", "1a": "NCH₃ (a)", "3": "CH₃ do lactato", "1": "!C=O"}),
    ("propyeleneurea", "DMPU", {"3": "NCH₂", "1a": "NCH₃", "4": "CH₂", "2": "!C=O"}),
    ("tetrahydrofura", "2,5-dimethyltetrahydrofuran", {"5": "CH (5)", "2": "CH (2)", "3": "CH₂ (3)", "6": "CH₂ (6)", "3,6": "CH₂ (3 e 6)",
        "5a": "CH₃ (5)", "2a": "CH₃ (2)", "2a/C5a": "CH₃"}),
    ("emim", "emim OAc", {"2": "CH (2) do imidazólio", "4/5": "CH (4 ou 5) do imidazólio", "4": "CH (4) do imidazólio", "5": "CH (5) do imidazólio",
        "1a": "NCH₂ do etil", "3a": "NCH₃", "7": "CH₃ do acetato", "1b": "CH₃ do etil", "6": "!CO₂⁻"}),
    ("Eucalyptol", "eucalyptol", {"5": "CH₂ (5)", "6": "CH₂ (6)", "4": "CH", "3a": "C(CH₃)₂", "1a": "CH₃ (1)", "3": "!C–O (3)", "1": "!C–O (1)"}),
    ("Glycerol carbonate", "glycerol carbonate", {"2": "CH", "1": "CH₂ do anel", "3": "CH₂OH", "3a": "~OH", "4": "!C=O"}),
    ("Glycerol", "glycerol", {"2a": "~OH do CH", "1a": "~OH do CH₂", "2": "CH", "1": "CH₂"}),
    ("L-Lactic", "L-lactic acid", {"1a": "~COOH", "2a": "~OH", "2": "CH", "3": "CH₃", "1": "!COOH"}),
    ("Limonene", "limonene", {"2": "=CH do anel", "4a": "=CH₂", "4,3": "CH (4) e CH₂ (3)", "4": "CH (4)", "3": "CH₂ (3)", "6": "CH₂ (6)", "5": "CH₂ (5)",
        "4c": "CH₃ do isopropenil", "1a": "CH₃ do anel", "4b": "!C= do isopropenil", "1": "!C= do anel"}),
    ("PolarClean major", "PolarClean", {"1a": "OCH₃", "5a": "NCH₃ (a)", "5b": "NCH₃ (b)", "2": "CH", "4": "CH₂C=O", "3": "CH₂ (3)", "2a": "CH₃ (2)",
        "1": "!C=O do éster", "5": "!C=O da amida"}),
    ("soyate", "methyl soyate", {"8": "CH=CH", "1": "OCH₃", "9": "CH₂ entre duas C=C", "3": "CH₂C=O", "7": "CH₂ ao lado de C=C", "4": "CH₂ (3) do éster",
        "5": "CH₂ da cadeia", "10": "CH₃ do linolenato", "6": "CH₃", "2": "!C=O", "7b": "CH₂ ao lado de C=C",
        **{f"8{x}": "CH=CH" for x in "abcdefghijkl"}, **{f"5{x}": "CH₂ da cadeia" for x in "abcd"},
        **{f"9{x}": "CH₂ entre duas C=C" for x in "ab"}, **{f"6{x}": "CH₃" for x in "ab"}}),
    ("MTEOA", "MTEOA MeOSO3", {"4": "~OH", "3": "CH₂OH", "2": "NCH₂", "5": "CH₃OSO₃⁻", "1": "NCH₃"}),
    ("morpholine", "N-methylmorpholine", {"2": "OCH₂", "3": "NCH₂", "4a": "NCH₃"}),
    ("Pinacolone", "pinacolone", {"1": "CH₃C=O", "4": "C(CH₃)₃", "2": "!C=O", "3": "!C(CH₃)₃"}),
    ("Pinene", "alpha-pinene", {"3": "=CH", "7": "CH₂ (7)", "4": "CH₂ (4)", "5": "CH (5)", "1": "CH (1)", "2a": "CH₃ (2)", "6a": "CH₃ (6, a)",
        "6b": "CH₃ (6, b)", "2": "!C=", "6": "!C (6)"}),
    ("PEG 400", "PEG 400", {"1a": "~OH", "3": "OCH₂ da cadeia", "1": "CH₂OH", "2": "CH₂CH₂OH"}),
    ("Priamine", "Priamine 1071", {"1": "CH₂N", "2": "CH₂ (2)", "3": "CH₂ (3)", "4": "CH₂ (4)", "5": "CH₂ (5)", "6": "CH₂ (6)", "2,4": "CH₂ (2 e 4)",
        "3,4,5,6": "CH₂ (3 a 6)", "7": "CH₃", "imina": "!C=N, imina formada com a acetona", "CD3": "!CD₃ da imina formada com a acetona"}),
    ("Propane-1,2-", "propane-1,2-diol", {"1a": "~OH do CH₂", "2a": "~OH do CH", "2": "CH", "1": "CH₂", "3": "CH₃"}),
    ("Propionic", "propionic acid", {"1a": "~COOH", "2": "CH₂", "3": "CH₃", "1": "!COOH"}),
    ("(?i)Propylene carbonate", "propylene carbonate", {"4": "CH", "5": "CH₂", "4a": "CH₃", "2": "!C=O"}),
    ("trans", "trans-1,2-propylene sulfite", {"4": "CH", "5": "CH₂", "4a": "CH₃"}),
    ("cis", "cis-1,2-propylene sulfite", {"4": "CH", "5": "CH₂", "4a": "CH₃"}),
    ("1,3-Propylene", "1,3-propylene sulfite", {"1": "OCH₂", "2": "CH₂ (2)"}),
    ("Reline", "reline", {"4": "~OH", "5": "~NH₂ da ureia", "3": "CH₂OH", "2": "NCH₂", "1": "N(CH₃)₃", "6": "!C=O da ureia"}),
    ("Amyl", "tert-amyl alcohol", {"2a": "~OH", "3": "CH₂", "1": "C(CH₃)₂", "4": "CH₃ do etil", "2": "!C–OH"}),
    ("guanidine", "TMG", {"3": "~NH", "1": "N(CH₃)₂", "2": "!C=N"}),
    ("TPGS", "TPGS-750", {"5": "CH₂OC=O", "4": "CH₂CH₂OC=O", "3": "OCH₂ da cadeia", "2": "CH₂OCH₃", "1": "OCH₃", "8": "CH₂C=O (8)", "7": "CH₂C=O (7)",
        "16": "CH₂ ligado ao anel aromático", "14a": "CH₃ aromático", "15a": "CH₃ aromático", "11a": "CH₃ aromático", "17": "CH₂ do cromano",
        "18a": "CH₃ do cromano", "26": "CH₃ do isopropil", "22a": "CH₃ da cadeia", "6": "!C=O (6)", "9": "!C=O (9)", "18": "!C–O do cromano",
        **{n: "!C aromático" for n in ("10", "11", "12", "13", "14", "15")},
        **{n: "CH ou CH₂ da cadeia" for n in ("19", "20", "21", "22", "23", "24", "25", "19,25", "20,22", "21,23")}}),
    ("(?i)sulfonic", "p-toluenesulfonic acid", {"2": "CH (2,6)", "3": "CH (3,5)", "4a": "CH₃", "1": "!C–S", "4": "!C (4)"}),
    ("Triacetin", "triacetin", {"2": "CH", "1": "CH₂", "2b": "CH₃C=O do CH", "1b": "CH₃C=O dos CH₂", "1a": "!C=O (1)", "2a": "!C=O (2)"}),
    ("Valerolactone", "gamma-valerolactone", {"5": "CH", "3": "CH₂C=O", "4": "CH₂ (4)", "5a": "CH₃", "2": "!C=O"}),
    ("PPG 400", "PPG 400", {"1": "~OH", "2": "CHOH", "5": "CH da cadeia", "3,6": "OCH₂", "4,7": "CH₃", "5,6": "OCH e OCH₂ da cadeia",
        "3": "OCH₂ da ponta", "7": "CH₃ da ponta", "4": "CH₃ da cadeia"}),
    ("(IRIS minor|^$)", "dimethyl 2-ethylsuccinate", {"1a": "OCH₃ (1)", "4a": "OCH₃ (4)", "2": "CH", "3": "CH₂C=O", "2a": "CH₂ do etil", "2b": "CH₃ do etil",
        "1": "!C=O (1)", "4": "!C=O (4)"}),
    ("PolarClean minor", "PolarClean minor", {"1a": "OCH₃", "4b": "NCH₃ (b)", "4a": "NCH₃ (a)", "2": "CH", "3": "CH₂C=O", "2a": "CH₂ do etil",
        "2b": "CH₃ do etil", "1": "!C=O do éster", "4": "!C=O da amida"}),
    ("azepanone", "1-(3-aminopropyl)azepan-2-one", {"7": "NCH₂ do anel", "1a": "NCH₂ da cadeia", "1c": "CH₂N da ponta", "3": "CH₂C=O", "5": "CH₂ (5) do anel",
        "6": "CH₂ (6) do anel", "4": "CH₂ (4) do anel", "1b": "CH₂ do meio da cadeia", "2": "!C=O"}),
    ("aminopropyl.*pyrrolidone", "1-(3-aminopropyl)pyrrolidin-2-one", {"5": "NCH₂ do anel", "1a": "NCH₂ da cadeia", "1c": "CH₂N da ponta", "3": "CH₂C=O",
        "4": "CH₂ (4) do anel", "1b": "CH₂ do meio da cadeia", "2": "!C=O"}),
]
# Erros de impressão evidentes: (composto, átomo, solvente, texto no artigo) → None deixa o valor de fora.
CORRIGIR = {
    ("TPGS-750", "H2", "cdcl3", "3.59– 351"): "3.59– 3.51",   # falta o ponto decimal
    ("TPGS-750", "H3", "acetona", "3.63– 6.54"): None,        # faixa impossível; nos outros solventes, 3,5 a 3,7
    ("TPGS-750", "H11a", "dmso", "0.19"): None,               # nos outros solventes, 1,94 a 2,05
    # Na tabela 1, a linha de H2a (OCH₃) repete os valores de H4.
    **{("dimethyl isosorbide", "H2a", s, d): None for s, d in (("acetona", "4.60"), ("cd3cn", "4.56"), ("cdcl3", "4.66"), ("dmso", "4.55"))},
}


def atomo(grupo, nucleo):
    """'H5 (pro- S )' → '5'; 'C5, C6' → '5,6'; 'C2a/C5a' → '2a/C5a'."""
    if "C=N" in grupo or "C=" in grupo:
        return "CD3" if "CD" in grupo else "imina"
    limpo = re.sub(r"\(pro.*", "", grupo).replace(" ", "").strip(",")
    limpo = limpo.replace("H4/H5", "H4/5")
    return re.sub(r"[HC](?=\d)", "", limpo) if "/C" not in limpo else limpo[1:]


def composto_e_grupo(nome, grupo, nucleo):
    nome = re.sub(r" \^\w", "", nome).strip()
    for padrao, chave, atomos in ATOMOS:
        if re.search(padrao, nome):
            atomos = atomos or next(a for p, c, a in ATOMOS if c == chave and a)
            a = atomo(grupo, nucleo)
            return chave, nucleo.upper() + a, atomos.get(nucleo.upper() + a) or atomos[a]
    raise ValueError(f"composto desconhecido: {nome}")


def faixas(texto):
    """'2.38– 2.29' → ['2.38-2.29']; 'N/A' e 'n.d.' → []."""
    texto = re.sub(r"\^\S*|\(.*?\)", "", texto).strip()
    if not texto or re.match(r"N/A|n\.d\.|DD", texto):
        return []
    saida = []
    for parte in texto.split(","):
        parte = re.sub(r"(\d) (\d\d) \.", r"\1.\2", parte)
        n = re.findall(r"\d+\.\d+", parte)
        if re.search(r"[–-]", parte) and len(n) == 2:
            saida.append("-".join(n))
        elif "/" in parte or len(n) == 1:
            saida += n[:1]  # "52.12/52.09" é o par com e sem deutério no C2; fica um só
        else:
            raise ValueError(f"δ não entendido: {texto}")
    return saida


def multiplicidade(texto):
    if not texto or texto.startswith("N/A"):
        return ""
    texto = texto.replace("dqunt", "dquint").replace("quint.t", "quintt").replace("quint.d", "quintd").replace("ddd , ", "ddd ")
    tipo = re.search(r"[a-z]+", texto)[0]
    tipo = {"brs": "s largo", "h": "sext", "p": "quint"}.get(tipo, tipo)
    return ",".join([tipo, *re.findall(r"\d+(?:\.\d+)?", texto)])


def extrair(caminho):
    linhas = []
    for pagina, *resto in tudo(caminho):
        tabela = tabela_da_pagina(pagina)
        nucleo = "h" if tabela < 3 else "c"
        for nome, grupo, _, solvente, delta, mult in montar_pagina(pagina, *resto):
            chave, num, texto = composto_e_grupo(nome, grupo, nucleo)
            invadiu = nucleo == "h" and re.search(r" (d?quint\.t?)$", delta)
            if invadiu:  # nome largo da multiplicidade, que começa dentro da coluna do δ
                delta, mult = delta[: invadiu.start()], invadiu[1] + " " + mult
            delta = CORRIGIR.get((chave, num, solvente, delta), delta)
            mult = multiplicidade(mult)
            if chave == "bmim OAc" and num in ("H7", "H1b"):
                # No artigo, os rótulos destas duas linhas aparecem trocados: o singleto é o CH₃ do acetato.
                texto = "CH₃ do acetato" if mult == "s" else "CH₂ (2) do butil"
            marca = {"!": "semH", "~": "labil"}.get(texto[0], "")
            for d in faixas(delta or ""):
                linhas.append([tabela, nucleo, solvente, d, chave, texto.lstrip("!~"), mult, marca, num])
    return linhas


if __name__ == "__main__":
    linhas = extrair(sys.argv[1])
    destino = Path(__file__).parent / "extracoes/cseri2023.csv"
    with open(destino, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow("tabela,nucleo,solvente,delta,composto,grupo,mult,marca,atomo".split(","))
        w.writerows(linhas)
    print(len(linhas), "sinais,", len({l[4] for l in linhas}), "compostos em", destino.name)

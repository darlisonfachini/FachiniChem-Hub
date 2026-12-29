"""Lê os valores das tabelas 1 e 2 de Fulmer e col. (2010) e grava um CSV.

Uso: python3 dados/extrair_fulmer.py CAMINHO_DO_PDF
O PDF não faz parte do repositório. Do artigo saem só os números; os nomes dos grupos são do Hub.
"""
import csv, sys
from pathlib import Path

import pdfplumber

SOLVENTES = ["thf", "cd2cl2", "cdcl3", "tolueno", "c6d6", "c6d5cl", "acetona", "dmso", "cd3cn", "tfe", "cd3od", "d2o"]
# As linhas de cada tabela, na ordem do artigo: composto e grupo ("~" lábil, "!" carbono sem H); em 1H, a multiplicidade.
H = """acetic acid|CH₃|s
acetone|CH₃|s
acetonitrile|CH₃|s
benzene|CH|s
tert-butanol|CH₃|s
tert-butanol|~OH|s
chloroform|CH|s
18-crown-6|CH₂|s
cyclohexane|CH₂|s
1,2-dichloroethane|CH₂|s
dichloromethane|CH₂|s
diethyl ether|CH₃|t,7
diethyl ether|CH₂|q,7
diglyme|CH₂|m
diglyme|CH₂|m
diglyme|OCH₃|s
DMF|CH|s
DMF|CH₃|s
DMF|CH₃|s
1,4-dioxane|CH₂|s
DME|CH₃|s
DME|CH₂|s
ethane|CH₃|s
ethanol|CH₃|t,7
ethanol|CH₂|q,7
ethanol|~OH|s
ethylene|CH₂|s
H grease|CH₃|m
H grease|CH₂|s largo
hexamethylbenzene|CH₃|s
n-hexane|CH₃|t,7
n-hexane|CH₂|m
HMDSO|CH₃|s
HMPA|CH₃|d,9.5
hydrogen|H₂|s
imidazole|CH (2)|s
imidazole|CH (4,5)|s
methane|CH₄|s
methanol|CH₃|s
methanol|~OH|s
nitromethane|CH₃|s
n-pentane|CH₃|t,7
n-pentane|CH₂|m
propane|CH₃|t,7.3
propane|CH₂|sept,7.3
iso-propanol|CH₃|d,6
iso-propanol|CH|sept,6
propylene|CH₃|dt,6.4,1.5
propylene|CH₂ (1)|dm,10
propylene|CH₂ (2)|dm,17
propylene|CH|m
pyridine|CH (2,6)|m
pyridine|CH (3,5)|m
pyridine|CH (4)|m
pyrrole|~NH|t largo
pyrrole|CH (2,5)|m
pyrrole|CH (3,4)|m
pyrrolidine|CH₂ (2,5)|m
pyrrolidine|CH₂ (3,4)|m
silicone grease|CH₃|s
tetrahydrofuran|CH₂ (2,5)|m
tetrahydrofuran|CH₂ (3,4)|m
toluene|CH₃|s
toluene|CH (2,4,6)|m
toluene|CH (3,5)|m
triethylamine|CH₃|t,7
triethylamine|CH₂|q,7""".splitlines()
ACETATO = ["ethyl acetate|CH₃CO|s", "ethyl acetate|CH₂ de CH₂CH₃|q,7", "ethyl acetate|CH₃ de CH₂CH₃|t,7"]
i = H.index("ethylene|CH₂|s")
H = H[:i] + ACETATO + [H[i], "ethylene glycol|CH₂|s"] + H[i + 1 :]
C = """acetic acid|!CO
acetic acid|CH₃
acetone|!CO
acetone|CH₃
acetonitrile|!CN
acetonitrile|CH₃
benzene|CH
tert-butanol|!C–OH
tert-butanol|CH₃
carbon dioxide|!CO₂
carbon disulfide|!CS₂
carbon tetrachloride|!CCl₄
chloroform|CH
18-crown-6|CH₂
cyclohexane|CH₂
1,2-dichloroethane|CH₂
dichloromethane|CH₂
diethyl ether|CH₃
diethyl ether|CH₂
diglyme|CH₃
diglyme|CH₂
diglyme|CH₂
DMF|CH
DMF|CH₃
DMF|CH₃
1,4-dioxane|CH₂
DME|CH₃
DME|CH₂
ethane|CH₃
ethanol|CH₃
ethanol|CH₂
ethyl acetate|CH₃CO
ethyl acetate|!CO
ethyl acetate|CH₂
ethyl acetate|CH₃
ethylene|CH₂
ethylene glycol|CH₂
H grease|CH₂
hexamethylbenzene|!C
hexamethylbenzene|CH₃
n-hexane|CH₃
n-hexane|CH₂ (2,5)
n-hexane|CH₂ (3,4)
HMDSO|CH₃
HMPA|CH₃
imidazole|CH (2)
imidazole|CH (4,5)
methane|CH₄
methanol|CH₃
nitromethane|CH₃
n-pentane|CH₃
n-pentane|CH₂ (2,4)
n-pentane|CH₂ (3)
propane|CH₃
propane|CH₂
iso-propanol|CH₃
iso-propanol|CH
propylene|CH₃
propylene|CH₂
propylene|CH
pyridine|CH (2,6)
pyridine|CH (3,5)
pyridine|CH (4)
pyrrole|CH (2,5)
pyrrole|CH (3,4)
pyrrolidine|CH₂ (2,5)
pyrrolidine|CH₂ (3,4)
silicone grease|CH₃
tetrahydrofuran|CH₂ (2,5)
tetrahydrofuran|CH₂ (3,4)
toluene|CH₃
toluene|!C (1)
toluene|CH (2,6)
toluene|CH (3,5)
toluene|CH (4)
triethylamine|CH₃
triethylamine|CH₂""".splitlines()


# No artigo, os valores de CO e CH₃ da acetona em TFE-d₃ estão trocados.
TROCADOS = {("acetone", "tfe", "32.35"): "CH₃", ("acetone", "tfe", "214.98"): "!CO"}


def ler_linhas(pagina):
    """[(y, {solvente: δ})] de cada linha com números nas 12 colunas."""
    corpo = [c for c in pagina.chars if c["size"] > 6.5 and c["text"] in "0123456789.-−–"]
    linhas = {}
    for c in corpo:
        y = next((y for y in linhas if abs(y - c["bottom"]) < 2.5), c["bottom"])
        linhas.setdefault(y, []).append(c)
    saida = []
    for y, cs in sorted(linhas.items()):
        numeros = []
        for c in sorted(cs, key=lambda c: c["x0"]):
            if numeros and c["x0"] - numeros[-1][-1]["x1"] < 1.2:
                numeros[-1].append(c)
            else:
                numeros.append([c])
        numeros = [("".join(c["text"] for c in n).replace("−", "-").replace("–", "-"), n[0]["x0"], n[-1]["x1"]) for n in numeros]
        saida.append((y, [n for n in numeros if "." in n[0]]))
    return [l for l in saida if l[1]]


def colunas(linhas):
    """O centro de cada coluna vem de uma linha com os 12 valores."""
    cheia = next(ns for _, ns in linhas if len(ns) == 12)
    return [(a + b) / 2 for _, a, b in cheia]


def extrair(caminho):
    saida = []
    with pdfplumber.open(caminho) as pdf:
        for pagina, nucleo, nomes, primeira in ((1, "h", H, "1.89"), (2, "c", C, "171.69")):
            linhas = ler_linhas(pdf.pages[pagina])
            centros = colunas(linhas)
            limite = centros[0] - 10
            linhas = [[n for n in ns if n[2] > limite] for _, ns in linhas]
            inicio = next(k for k, ns in enumerate(linhas) if ns and ns[0][0] == primeira)
            linhas = [ns for ns in linhas[inicio:] if ns][: len(nomes)]
            if len(linhas) != len(nomes):
                raise ValueError(f"{len(linhas)} linhas, {len(nomes)} nomes")
            for nome, ns in zip(nomes, linhas):
                composto, grupo, *mult = nome.split("|")
                usados = set()
                for valor, a, b in ns:
                    k = min(range(12), key=lambda k: abs(centros[k] - (a + b) / 2))
                    if k in usados or abs(centros[k] - (a + b) / 2) > 14:
                        raise ValueError(f"coluna em dúvida: {nome} {valor}")
                    usados.add(k)
                    este = TROCADOS.get((composto, SOLVENTES[k], valor), grupo)
                    marca = {"~": "labil", "!": "semH"}.get(este[0], "")
                    saida.append([pagina, nucleo, SOLVENTES[k], valor, composto, este.lstrip("~!"), *(mult or [""]), marca])
    return saida


if __name__ == "__main__":
    linhas = extrair(sys.argv[1])
    destino = Path(__file__).parent / "extracoes/fulmer2010.csv"
    with open(destino, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow("tabela,nucleo,solvente,delta,composto,grupo,mult,marca".split(","))
        w.writerows(linhas)
    print(len(linhas), "sinais,", len({l[4] for l in linhas}), "compostos em", destino.name)

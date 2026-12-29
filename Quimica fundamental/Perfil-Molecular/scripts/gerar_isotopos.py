"""Gera js/isotopos.js com as massas e abundâncias isotópicas que o RDKit traz.

Rodar (só ao trocar a versão do RDKit): py -3.14 scripts/gerar_isotopos.py
"""
import json
from pathlib import Path

from rdkit import Chem

# Isótopos sem abundância natural que aparecem marcados em moléculas.
MARCADORES = {"H": [3], "C": [11, 14], "N": [13], "O": [15], "F": [18], "P": [32, 33], "S": [35],
              "Cu": [64], "Ga": [68], "Tc": [99], "I": [123, 124, 125, 131]}


def main():
    tabela = Chem.GetPeriodicTable()
    elementos = {}
    for z in range(1, 119):
        simbolo = tabela.GetElementSymbol(z)
        isotopos = []
        for a in range(z, 3 * z + 3):
            abundancia = tabela.GetAbundanceForIsotope(z, a)
            if abundancia > 0 or a in MARCADORES.get(simbolo, []):
                isotopos.append([a, tabela.GetMassForIsotope(z, a), abundancia])
        elementos[simbolo] = {"z": z, "massa": tabela.GetAtomicWeight(z), "isotopos": isotopos}
    linhas = ",\n".join(f"  {s}: {json.dumps(e)}" for s, e in elementos.items())
    destino = Path(__file__).resolve().parent.parent / "js" / "isotopos.js"
    destino.write_text("// Gerado por scripts/gerar_isotopos.py, com os dados do RDKit. Não editar à mão.\n"
                       "// massa: massa atômica média. isotopos: [número de massa, massa em u, abundância em %].\n"
                       f"window.ELEMENTOS = {{\n{linhas}\n}};\n", encoding="utf-8", newline="\n")
    print(sum(len(e["isotopos"]) for e in elementos.values()), "isótopos")


if __name__ == "__main__":
    main()

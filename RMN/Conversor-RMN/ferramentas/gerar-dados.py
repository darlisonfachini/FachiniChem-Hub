"""Gera js/dados-nucleos.js a partir dos dados conferidos da Tabela Periódica e das referências da IUPAC.

Uso: python ferramentas/gerar-dados.py ../../Tabela-Periodica/js/dados-nucleos.js
"""
import json
import re
import sys
from pathlib import Path

# Composto de referência de cada núcleo: Harris e colaboradores, Pure Appl. Chem. 2001, 73, 1795, tabelas 1 a 3.
REFERENCIAS = {
    "Me₄Si em CDCl₃ (1% em volume)": "1H 13C 29Si",
    "(CD₃)₄Si puro": "2H",
    "Me₄Si com trítio": "3H",
    "He gasoso": "3He",
    "LiCl em D₂O": "6Li 7Li",
    "BeSO₄ em D₂O": "9Be",
    "BF₃·Et₂O em CDCl₃": "10B 11B",
    "CH₃NO₂": "14N 15N",
    "D₂O puro": "17O",
    "CCl₃F": "19F",
    "Ne gasoso": "21Ne",
    "NaCl em D₂O": "23Na 35Cl 37Cl",
    "MgCl₂ em D₂O": "25Mg",
    "Al(NO₃)₃ em D₂O": "27Al",
    "H₃PO₄ 85%, externo": "31P",
    "(NH₄)₂SO₄ em D₂O": "33S",
    "KCl em D₂O": "39K 40K 41K",
    "CaCl₂ em D₂O": "43Ca",
    "Sc(NO₃)₃ em D₂O": "45Sc",
    "TiCl₄": "47Ti 49Ti",
    "VOCl₃": "50V 51V",
    "K₂CrO₄ em D₂O": "53Cr",
    "KMnO₄ em D₂O": "55Mn",
    "Fe(CO)₅": "57Fe",
    "K₃[Co(CN)₆] em D₂O": "59Co",
    "Ni(CO)₄": "61Ni",
    "[Cu(CH₃CN)₄][ClO₄] em CH₃CN": "63Cu 65Cu",
    "Zn(NO₃)₂ em D₂O": "67Zn",
    "Ga(NO₃)₃ em D₂O": "69Ga 71Ga",
    "Me₄Ge puro": "73Ge",
    "NaAsF₆ em CD₃CN": "75As",
    "Me₂Se": "77Se",
    "NaBr em D₂O": "79Br 81Br",
    "Kr gasoso": "83Kr",
    "RbCl em D₂O": "85Rb 87Rb",
    "SrCl₂ em D₂O": "87Sr",
    "Y(NO₃)₃ em H₂O/D₂O": "89Y",
    "Zr(C₅H₅)₂Cl₂ em CH₂Cl₂": "91Zr",
    "K[NbCl₆] em CH₃CN": "93Nb",
    "Na₂MoO₄ em D₂O": "95Mo 97Mo",
    "NH₄TcO₄ em H₂O/D₂O": "99Tc",
    "K₄[Ru(CN)₆] em D₂O": "99Ru 101Ru",
    "Rh(acac)₃ em CDCl₃": "103Rh",
    "K₂PdCl₆ em D₂O": "105Pd",
    "AgNO₃ em D₂O": "107Ag 109Ag",
    "Me₂Cd puro": "111Cd 113Cd",
    "In(NO₃)₃ em D₂O": "113In 115In",
    "Me₄Sn": "115Sn 117Sn 119Sn",
    "KSbCl₆ em CH₃CN": "121Sb 123Sb",
    "Me₂Te": "123Te 125Te",
    "KI em D₂O": "127I",
    "XeOF₄ puro": "129Xe 131Xe",
    "CsNO₃ em D₂O": "133Cs",
    "BaCl₂ em D₂O": "135Ba 137Ba",
    "LaCl₃ em D₂O": "138La 139La",
    "Yb(C₅Me₅)₂(THF)₂ em THF": "171Yb",
    "KTaCl₆ em CH₃CN": "181Ta",
    "Na₂WO₄ em D₂O": "183W",
    "KReO₄ em D₂O": "185Re 187Re",
    "OsO₄ em CCl₄": "187Os 189Os",
    "Na₂PtCl₆ em D₂O": "195Pt",
    "Me₂Hg": "199Hg 201Hg",
    "Tl(NO₃)₃": "203Tl 205Tl",
    "Me₄Pb": "207Pb",
    "Bi(NO₃)₃ em HNO₃/D₂O": "209Bi",
    "UF₆": "235U",
}


def ler_nucleos(caminho):
    texto = Path(caminho).read_text(encoding="utf-8")
    return json.loads(re.search(r"\[.*\]", texto, re.S).group())


def main():
    referencia = {nucleo: nome for nome, lista in REFERENCIAS.items() for nucleo in lista.split()}
    linhas = []
    for item in ler_nucleos(sys.argv[1]):
        nome = f"{item['A']}{item['simbolo']}"
        novo = {chave: item[chave] for chave in ("Z", "A", "simbolo", "spin", "abundancia", "xi", "xiAproximado")}
        novo["referencia"] = None if item["xiAproximado"] else referencia.get(nome)
        linhas.append(json.dumps(novo, ensure_ascii=False, separators=(",", ":")))
    destino = Path(__file__).parent.parent / "js" / "dados-nucleos.js"
    destino.write_text(
        "// Arquivo gerado por ferramentas/gerar-dados.py. Não edite à mão. Fontes em docs/fontes.md.\n"
        "const DADOS_NUCLEOS = [\n" + ",\n".join(linhas) + "\n];\n", encoding="utf-8", newline="\n")
    print(len(linhas), "núcleos")


main()

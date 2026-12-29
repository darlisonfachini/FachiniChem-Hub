"""Gera testes/referencia_rdkit.js com o RDKit em Python, para conferir o do navegador.

Rodar (só ao mudar a lista): py -3.14 scripts/gerar_referencia.py
"""
import json
from pathlib import Path

from rdkit import Chem
from rdkit.Chem import Crippen, Descriptors, rdMolDescriptors

MOLECULAS = {
    "etanol": "CCO",
    "mentol": "CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O",
    "ácido L-lático": "C[C@H](O)C(=O)O",
    "ácido lático sem estereoquímica": "CC(O)C(=O)O",
    "trans-but-2-eno": "C/C=C/C",
    "cis-but-2-eno": "C/C=C\\C",
    "(2E,4Z)-hexa-2,4-dieno": "C/C=C/C=C\\C",
    "geraniol": "CC(C)=CCC/C(C)=C/CO",
    "ácido (E)-4-hidroxipent-2-enoico, R": "C[C@@H](O)/C=C/C(=O)O",
    "cafeína": "Cn1cnc2c1c(=O)n(C)c(=O)n2C",
    "paracetamol": "CC(=O)Nc1ccc(O)cc1",
    "beta-D-glicose": "OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O",
    "cis-1,2-dimetilciclopropano": "C[C@H]1C[C@@H]1C",
    "ácido meso-tartárico": "O[C@H](C(=O)O)[C@@H](O)C(=O)O",
    "nitrobenzeno": "O=[N+]([O-])c1ccccc1",
    "cloreto de sódio": "[Na+].[Cl-]",
    "glicina zwitteriônica": "[NH3+]CC(=O)[O-]",
    "metanol-13C": "[13CH3]O",
    "sulfóxido quiral": "CC[S@](C)=O",
    "indol": "c1ccc2[nH]ccc2c1",
    "farnesol": r"C/C(=C\CO)/CC/C=C(\C)/CCC=C(C)C",
    "retinol": "CC1=C(C(CCC1)(C)C)/C=C/C(=C/C=C/C(=C/CO)/C)/C",
    "trifenilfosfina": "c1ccc(cc1)P(c1ccccc1)c1ccccc1",
    "sacarose": "OC[C@H]1O[C@@](CO)(O[C@H]2O[C@H](CO)[C@@H](O)[C@H](O)[C@H]2O)[C@@H](O)[C@@H]1O",
    "colesterol": "C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C",
}


# Doadores e aceptores pela definição de Lipinski: ligações O-H e N-H, e átomos de O e N.
def propriedades(mol):
    return {
        "massaExata": round(Descriptors.ExactMolWt(mol), 5),
        "logP": round(Crippen.MolLogP(mol), 4),
        "tpsa": round(rdMolDescriptors.CalcTPSA(mol), 4),
        "doadores": rdMolDescriptors.CalcNumLipinskiHBD(mol),
        "aceptores": rdMolDescriptors.CalcNumLipinskiHBA(mol),
        "giraveis": rdMolDescriptors.CalcNumRotatableBonds(mol),
        "aneis": rdMolDescriptors.CalcNumRings(mol),
        "estereocentros": rdMolDescriptors.CalcNumAtomStereoCenters(mol),
    }


# Número de oxidação de cada átomo pesado, em ordem crescente, e massa de cada elemento em %.
def composicao(mol):
    copia = Chem.Mol(mol)
    Chem.Kekulize(copia)
    rdMolDescriptors.CalcOxidationNumbers(copia)
    oxidacao = sorted([a.GetSymbol(), a.GetIntProp("OxidationNumber")] for a in copia.GetAtoms())
    massas = {}
    for atomo in Chem.AddHs(mol).GetAtoms():
        massas[atomo.GetSymbol()] = massas.get(atomo.GetSymbol(), 0) + atomo.GetMass()
    total = sum(massas.values())
    return {"oxidacao": oxidacao, "porcentagem": {e: round(100 * m / total, 4) for e, m in sorted(massas.items())}}


def descrever(nome, smiles):
    mol = Chem.MolFromSmiles(smiles)
    inchi = Chem.MolToInchi(mol)
    return {
        "nome": nome,
        "entrada": smiles,
        "smiles": Chem.MolToSmiles(mol),
        "inchi": inchi,
        "inchikey": Chem.InchiToInchiKey(inchi),
        "formula": rdMolDescriptors.CalcMolFormula(mol, separateIsotopes=False),
        "massa": round(Descriptors.MolWt(mol), 3),
        "propriedades": propriedades(mol),
        "composicao": composicao(mol),
    }


def main():
    lista = [descrever(*item) for item in MOLECULAS.items()]
    destino = Path(__file__).resolve().parent.parent / "testes" / "referencia_rdkit.js"
    texto = json.dumps(lista, ensure_ascii=False, indent=2)
    destino.write_text(f"// Gerado por scripts/gerar_referencia.py. Não editar à mão.\nwindow.REFERENCIA = {texto};\n",
                       encoding="utf-8", newline="\n")
    print(f"{len(lista)} moléculas")


if __name__ == "__main__":
    main()

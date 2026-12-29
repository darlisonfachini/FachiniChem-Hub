"""Gera testes/referencia_rdkit.js: o que o motor do navegador precisa reproduzir.

Rodar: py -3.14 scripts/gerar_referencia.py

Mistura geometrias com e sem as preferências de torção do ETKDG, porque só com elas
o RDKit perde alguns confôrmeros reais.
"""
import json
import math
import random
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from rdkit import Chem
from rdkit.Chem import AllChem, rdEnumerateStereoisomers, rdMolAlign, rdMolTransforms

SAIDA = Path(__file__).resolve().parent.parent / "testes" / "referencia_rdkit.js"
RT = 0.0019872 * 298
MOLECULAS = {
    "1,1,2-Tricloropropano": "C[C@H](Cl)C(Cl)Cl",
    "Etanol": "CCO",
    "Butano": "CCCC",
    "Mentol": "CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O",
    "α-Glicose": "OC[C@H]1O[C@H](O)[C@H](O)[C@@H](O)[C@@H]1O",
    "β-Glicose": "OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O",
    "1,2-Dicloroetano": "ClCCCl",
    "Pentano": "CCCCC",
    "Heptano": "CCCCCCC",
    "Pirrolidina": "C1CCNC1",
    "Metilciclo-hexano": "CC1CCCCC1",
    "cis-1,2-Dimetilciclo-hexano": "C[C@H]1CCCC[C@H]1C",
    "4-Metilpiperidina": "CC1CCNCC1",
    "N-Metilbutan-2-amina": "CC[C@H](C)NC",
    "N-Metiletanamina": "CCNC",
    "cis-Decalina": "C1CC[C@H]2CCCC[C@H]2C1",
    "Norbornano": "C1C[C@H]2CC[C@@H]1C2",
    "Metilciclopentano": "CC1CCCC1",
    "1-Propanol": "CCCO",
    "2-Butanol": "CC[C@@H](C)O",
    "3-Buten-2-ol": "C=C[C@H](C)O",
    "1-Feniletano-1,2-diol": "OC[C@H](O)c1ccccc1",
    "Acetato de 2-bromociclo-hexila": "CC(=O)O[C@H]1CCCC[C@@H]1Br",
    "Éster metílico da fenilalanina": "COC(=O)[C@@H](N)Cc1ccccc1",
}


def geometrias(mol):
    com = AllChem.ETKDGv3()
    sem = AllChem.ETKDGv3()
    sem.useExpTorsionAnglePrefs = False
    sem.useBasicKnowledge = False
    for semente, parametros in ((42, com), (43, sem)):
        parametros.randomSeed = semente
        copia = Chem.Mol(mol)
        AllChem.EmbedMultipleConfs(copia, 300, parametros)
        resultado = AllChem.MMFFOptimizeMoleculeConfs(copia, maxIters=10000)
        for (aberto, energia), conf in zip(resultado, copia.GetConformers()):
            if not aberto:
                yield energia, Chem.Conformer(conf)


def eh_minimo(mol, conformero, energia):
    """Falso num ponto de sela: um pequeno empurrão faz a energia cair.

    A otimização às vezes para num ponto assim (visto na pirrolidina, 1 em 600).
    """
    sorteio = random.Random(1)
    copia = Chem.Mol(mol)
    copia.RemoveAllConformers()
    posicoes = [[v + sorteio.gauss(0, 0.01) for v in p] for p in conformero.GetPositions().tolist()]
    empurrado = Chem.Conformer(mol.GetNumAtoms())
    for i, p in enumerate(posicoes):
        empurrado.SetAtomPosition(i, p)
    copia.AddConformer(empurrado)
    [(_, nova)] = AllChem.MMFFOptimizeMoleculeConfs(copia, maxIters=10000)
    return energia - nova < 0.02


def karplus(phi):
    return 7.76 * math.cos(phi) ** 2 - 1.10 * math.cos(phi) + 1.40


def j_medio(mol, conformero, a, b):
    """Média de J sobre todos os pares de H da ligação a-b."""
    ha, hb = (
        [v.GetIdx() for v in mol.GetAtomWithIdx(c).GetNeighbors() if v.GetAtomicNum() == 1] for c in (a, b)
    )
    valores = [karplus(rdMolTransforms.GetDihedralRad(conformero, x, a, b, y)) for x in ha for y in hb]
    return sum(valores) / len(valores)


# Segunda implementação da equação de Haasnoot-Altona, para conferir a do navegador.
CHI = {"H": 2.20, "C": 2.60, "N": 3.05, "O": 3.50, "F": 3.90, "S": 2.60, "Cl": 3.15, "Br": 2.95, "I": 2.65}
B = (13.70, -0.73, 0.56, -2.47, 16.9, 0.14)
CONJUNTOS = {3: (13.22, -0.99, 0.87, -2.46, 19.9, 0), 4: (13.24, -0.91, 0.53, -2.41, 15.5, 0.19)}


def haasnoot(mol, conformero, x, a, b, y):
    """³J de x-a-b-y. O sinal de cada substituinte sai da diferença entre dois diedros."""
    diedro = rdMolTransforms.GetDihedralDeg
    vizinhos = lambda i: list(mol.GetAtomWithIdx(i).GetNeighbors())
    grupos = [
        (s, i, diedro(conformero, h, i, k, l) - diedro(conformero, s.GetIdx(), i, k, l))
        for h, i, k, l in ((x, a, b, y), (y, b, a, x))
        for s in vizinhos(i)
        if s.GetIdx() not in (h, k)
    ]
    p1, p2, p4, p5, p6, p7 = CONJUNTOS.get(sum(s.GetAtomicNum() > 1 for s, _, _ in grupos), B)
    delta = lambda atomo: CHI[atomo.GetSymbol()] - CHI["H"]
    cos = lambda graus: math.cos(math.radians(graus))
    phi = diedro(conformero, x, a, b, y)
    total = p1 * cos(phi) ** 2 + p2 * cos(phi)
    for s, carbono, giro in grupos:
        d = delta(s) - p7 * sum(delta(v) for v in vizinhos(s.GetIdx()) if v.GetIdx() != carbono)
        sinal = 1 if giro % 360 < 180 else -1
        total += d * (p4 + p5 * cos(sinal * phi + p6 * abs(d)) ** 2)
    return total


def haasnoot_medio(mol, conformero, a, b):
    ha, hb = (
        [v.GetIdx() for v in mol.GetAtomWithIdx(c).GetNeighbors() if v.GetAtomicNum() == 1] for c in (a, b)
    )
    return sum(haasnoot(mol, conformero, x, a, b, y) for x in ha for y in hb) / (len(ha) * len(hb))


def numero_de_simetria(mol, conformero):
    """Quantas rotações do conjunto rígido levam a forma a ela mesma.

    Uma forma com número 2 existe metade das vezes de uma com número 1.
    """
    trocas = mol.GetSubstructMatches(mol, uniquify=False, maxMatches=100000)
    sozinho = Chem.Mol(mol, confId=conformero)
    return sum(
        rdMolAlign.AlignMol(Chem.Mol(sozinho), sozinho, atomMap=list(enumerate(t))) < 0.05 for t in trocas
    )


def ligacoes_sp3(mol):
    """Ligações C-C entre carbonos sp3 que têm H, agrupadas pelas equivalentes."""
    postos = list(Chem.CanonicalRankAtoms(mol, breakTies=False))
    grupos = {}
    for ligacao in mol.GetBonds():
        a, b = ligacao.GetBeginAtom(), ligacao.GetEndAtom()
        if all(
            c.GetAtomicNum() == 6 and c.GetHybridization() == Chem.HybridizationType.SP3
            and any(v.GetAtomicNum() == 1 for v in c.GetNeighbors())
            for c in (a, b)
        ):
            par = sorted((a.GetIdx(), b.GetIdx()))
            grupos.setdefault(tuple(sorted(postos[i] for i in par)), []).append(par)
    return list(grupos.values())


def montar(item):
    nome, smiles = item
    mol = Chem.AddHs(Chem.MolFromSmiles(smiles))
    unicos = Chem.Mol(mol)
    energias = []
    for energia, conf in sorted(geometrias(mol), key=lambda x: x[0]):
        if energias and energia - energias[0] > 6:
            break
        novo = unicos.AddConformer(conf, assignId=True)
        # GetBestRMS testa todas as trocas de átomos equivalentes, mas não o espelho.
        if any(
            energia - e < 0.02 and rdMolAlign.GetBestRMS(Chem.Mol(unicos), unicos, novo, i) < 0.15
            for i, e in enumerate(energias)
        ):
            unicos.RemoveConformer(novo)
            continue
        if not eh_minimo(mol, unicos.GetConformer(novo), energia):
            unicos.RemoveConformer(novo)
            continue
        unicos.GetConformer(novo).SetId(len(energias))
        energias.append(energia)
    simetrias = [numero_de_simetria(unicos, i) for i in range(len(energias))]
    pesos = [math.exp(-(e - energias[0]) / RT) / s for e, s in zip(energias, simetrias)]
    def media(funcao, ligacoes):
        soma = sum(p * funcao(mol, unicos.GetConformer(i), a, b) for i, p in enumerate(pesos) for a, b in ligacoes)
        return round(soma / sum(pesos) / len(ligacoes), 3)

    j = [
        {"ligacoes": ligacoes, "j": media(j_medio, ligacoes), "haasnoot": media(haasnoot_medio, ligacoes)}
        for ligacoes in ligacoes_sp3(mol)
    ]
    return {
        "nome": nome,
        "smiles": smiles,
        "energias": [round(e - energias[0], 3) for e in energias],
        "simetrias": simetrias,
        "j": j,
    }


# Moléculas com estereoquímica por definir, para conferir a lista de opções da página.
SEM_ESTEREO = [
    "CC(O)C(C)O", "CC1CCC(C(C)C)C(O)C1", "CCC=CC", "CCC(C)O", "OC1CCC(O)CC1", "CCC=CC=CCC",
    "CC(O)C(O)C(C)O", "OC1C(O)C(O)C(O)C(O)C1O", "OC1CC2CCC1C2", "CC1(C)C2CCC1(C)C(=O)C2",
    "C[C@@H]1CC[C@H](C(C1)O)C(C)C", "OC1CCCC2CCCCC12", "OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O",
    "OC1CN2CCC1CC2", "C1CC2OC2C1", "C1CC2CC2C1", "C1CCC2CCCC2C1", "OC1CC2CCC1CC2", "CC1C2CC3CC(C2)CC1C3",
    "CC1(C)C2CCC1(C)C(O)C2", "C1CC2CCCC2C1", "CC(O)C=CC", "CC(O)C(=O)O", "CC1CC1C", "CCO",
]


def contar_isomeros(smiles):
    """Quantas opções há, contando cada par de enantiômeros uma vez, e quantas são aquirais."""
    mol = Chem.MolFromSmiles(smiles)
    opcoes = rdEnumerateStereoisomers.StereoEnumerationOptions(tryEmbedding=True, unique=True)
    pares = set()
    for isomero in rdEnumerateStereoisomers.StereoisomerEnumerator(mol, opcoes):
        espelho = Chem.Mol(isomero)
        for atomo in espelho.GetAtoms():
            atomo.InvertChirality()
        canonico = lambda m: Chem.MolToSmiles(Chem.MolFromSmiles(Chem.MolToSmiles(m)))
        pares.add(tuple(sorted((canonico(isomero), canonico(espelho)))))
    return {"smiles": smiles, "opcoes": len(pares), "aquirais": sum(a == b for a, b in pares)}


def main():
    with ProcessPoolExecutor(max_workers=4) as grupo:
        referencia = list(grupo.map(montar, MOLECULAS.items()))
    isomeros = [contar_isomeros(smiles) for smiles in SEM_ESTEREO]
    SAIDA.write_text(
        "// Gerado por scripts/gerar_referencia.py. Não editar à mão.\n"
        f"window.REFERENCIA_RDKIT = {json.dumps(referencia, ensure_ascii=False, indent=1)};\n"
        f"window.REFERENCIA_ISOMEROS = {json.dumps(isomeros, indent=1)};\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"{len(referencia)} moléculas em {SAIDA.name}")


if __name__ == "__main__":
    main()

"""Gera dados/moleculas.js: os confôrmeros que o site mostra.

Rodar: py -3.14 scripts/gerar_dados.py

Caminho de cada molécula: SMILES -> geometrias 3D (ETKDG) -> otimização (MMFF94)
-> rótulos uniformes -> sem duplicatas -> só as energias que contam.
"""
import json
import sys
from itertools import permutations, product
from pathlib import Path

import numpy as np
from rdkit import Chem
from rdkit.Chem import AllChem, rdMolAlign

SAIDA = Path(__file__).resolve().parent.parent / "dados" / "moleculas.js"

N_GEOMETRIAS = 300
SEMENTE = 42
JANELA_ENERGIA = 6.0  # kcal/mol acima do mínimo
DUPLICATA_ENERGIA = 0.05  # kcal/mol
DUPLICATA_RMSD = 0.1  # angstrom

# Carbonos da glicose, na mesma numeração de "par", e o nome usual dos seus H.
NOMES_GLICOSE = {4: "H1", 6: "H2", 8: "H3", 10: "H4", 2: "H5", 1: "H6"}

# "par" e "grupos" usam o número do átomo pesado no SMILES, contando do zero.
# "parAnti" começa pelo par de H que está a 180° no confôrmero mais estável.
# "nomes" (opcional) dá o nome usual dos H de cada carbono.
CONFIGS = [
    {
        "id": "tricloropropano",
        "nome": "1,1,2-Tricloropropano",
        "smiles": "C[C@H](Cl)C(Cl)Cl",
        "par": (3, 1),
        "grupos": [0],
        "paresSemMedia": [],
        "referencia": {
            "valor": 3.6,
            "texto": "CDCl₃",
            "url": "https://www.chemicalbook.com/SpectrumEN_598-77-6_1HNMR.htm",
        },
        "explicacao": {
            "karplus": (
                "O modelo acompanha a mistura de confôrmeros, mas as energias são de fase gasosa e "
                "a equação ignora a eletronegatividade dos três cloros."
            ),
            "haasnoot": (
                "A equação já inclui os três cloros, e a diferença fica dentro do erro típico "
                "dela (0,5 Hz). As energias continuam sendo de fase gasosa."
            ),
        },
    },
    {
        "id": "etanol",
        "nome": "Etanol",
        "smiles": "CCO",
        "par": (1, 0),
        "grupos": [0, 1],
        "paresSemMedia": [],
        "referencia": {
            # A fonte lista as linhas em Hz, não o J. CH3: (116,63 - 102,63)/2 = 7,00;
            # CH2: (341,25 - 320,19)/3 = 7,02.
            "valor": 7.0,
            "texto": "CDCl₃, medido na separação das linhas",
            "url": "https://www.chemicalbook.com/SpectrumEN_64-17-5_MS.htm",
        },
        "explicacao": {
            "karplus": (
                "A metila gira entre três posições equivalentes, e a média quase não depende das "
                "energias nem da temperatura. A diferença vem dos coeficientes da equação, que dão "
                "uma média baixa para esse giro."
            ),
            "haasnoot": (
                "O par do etanol tem um só substituinte, e a equação foi ajustada com dois a "
                "quatro. Os autores relatam o mesmo no etano: valor calculado abaixo do medido."
            ),
        },
    },
    {
        "id": "butano",
        "nome": "Butano",
        "smiles": "CCCC",
        "par": (1, 2),
        "parAnti": True,
        "grupos": [0, 3, 1, 2],
        "paresSemMedia": [[2, 3]],  # CH2-CH2: dois J distintos, não é de primeira ordem
        "referencia": None,
        "explicacao": None,
    },
    {
        "id": "mentol",
        "nome": "Mentol",
        "smiles": "CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O",
        "par": (9, 3),
        "grupos": [0, 2, 7],
        "paresSemMedia": [],
        "referencia": {
            "valor": 10.5,
            "texto": "CDCl₃",
            "url": "https://m.chemicalbook.com/SpectrumEN_15356-60-2_FT_IR.htm",
        },
        "explicacao": {
            "karplus": (
                "Os dois H ficam em posição axial, a cerca de 180° um do outro, em quase toda a "
                "população. A diferença é pequena para uma equação de Karplus simples."
            ),
            "haasnoot": (
                "Os dois H ficam a cerca de 180° em quase toda a população, e a diferença fica "
                "dentro do erro típico da equação (0,4 Hz)."
            ),
        },
    },
    {
        "id": "alfa-glicose",
        "nome": "α-Glicose",
        "smiles": "OC[C@H]1O[C@H](O)[C@H](O)[C@@H](O)[C@@H]1O",
        "par": (4, 6),
        "nomes": NOMES_GLICOSE,
        "grupos": [],
        "paresSemMedia": [],
        "referencia": {
            # Tabela 1 de Damager et al., Chem. Rev. 2010 (doi 10.1021/cr900227t)
            "valor": 3.5,
            "texto": "D₂O",
            "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC2854524/",
        },
        "explicacao": {
            "karplus": (
                "O modelo acerta o par gauche, a cerca de 60°. Parte do acerto pode ser "
                "coincidência, porque o efeito dos oxigênios vizinhos também foi ignorado aqui."
            ),
            "haasnoot": (
                "A equação inclui os oxigênios vizinhos, e a diferença fica dentro do erro "
                "típico dela (0,4 Hz)."
            ),
        },
    },
    {
        "id": "beta-glicose",
        "nome": "β-Glicose",
        "smiles": "OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O",
        "par": (4, 6),
        "nomes": NOMES_GLICOSE,
        "grupos": [],
        "paresSemMedia": [],
        "referencia": {
            # Tabela 1 de Damager et al., Chem. Rev. 2010 (doi 10.1021/cr900227t)
            "valor": 7.9,
            "texto": "D₂O",
            "url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC2854524/",
        },
        "explicacao": {
            "karplus": (
                "Os dois H ficam a cerca de 180° em quase toda a população, então a temperatura não "
                "explica a diferença. A causa provável são os oxigênios ligados a C1 e C2: eles "
                "reduzem o J real, e a equação não os considera."
            ),
            "haasnoot": (
                "A equação inclui os oxigênios ligados a C1 e C2, que reduzem o J. A diferença "
                "que sobra é próxima do erro típico dela (0,4 Hz)."
            ),
        },
    },
]


def hidrogenios(mol, carbono):
    """Índices dos H ligados a um átomo."""
    vizinhos = mol.GetAtomWithIdx(carbono).GetNeighbors()
    return [a.GetIdx() for a in vizinhos if a.GetAtomicNum() == 1]


def volume_sinal(c, a, b, x):
    """Orientação (+1 ou -1) dos substituintes a, b e x em volta do centro c."""
    return int(np.sign(np.dot(a - c, np.cross(b - c, x - c))))


def _ramo(mol, centro, inicio, ranks):
    """Átomos do ramo que começa em `inicio`, em ordem comparável entre ramos iguais."""
    ordem, vistos, fila = [], {centro, inicio}, [inicio]
    while fila:
        atual = fila.pop(0)
        ordem.append(atual)
        vizinhos = [a.GetIdx() for a in mol.GetAtomWithIdx(atual).GetNeighbors()]
        for v in sorted(vizinhos, key=lambda i: (ranks[i], i)):
            if v not in vistos:
                vistos.add(v)
                fila.append(v)
    return ordem


def ramos_equivalentes(mol):
    """Pares de ramos iguais no mesmo carbono sp3 (dois H, dois Cl, duas CH3).

    Devolve (centro, vizinho de referência, ramo A, ramo B).
    """
    ranks = list(Chem.CanonicalRankAtoms(mol, breakTies=False))
    achados = []
    for atomo in mol.GetAtoms():
        if atomo.GetAtomicNum() != 6 or atomo.GetDegree() != 4:
            continue
        centro = atomo.GetIdx()
        vizinhos = sorted(a.GetIdx() for a in atomo.GetNeighbors())
        for rank in sorted({ranks[v] for v in vizinhos}):
            iguais = [v for v in vizinhos if ranks[v] == rank]
            if len(iguais) != 2:
                continue
            ramo_a, ramo_b = (_ramo(mol, centro, v, ranks) for v in iguais)
            if set(ramo_a) & set(ramo_b):
                continue  # os dois lados de um anel não são ramos separados
            referencia = next(v for v in vizinhos if v not in iguais)
            achados.append((centro, referencia, ramo_a, ramo_b))
    return achados


def uniformizar_rotulos(xyz, xyz_ref, ramos):
    """Troca ramos iguais que o RDKit numerou ao contrário nesta geometria.

    Sem isto, o "H 12" poderia ser um H num confôrmero e o seu vizinho em outro,
    e a média de Boltzmann misturaria dois acoplamentos diferentes.
    """
    xyz = xyz.copy()
    for centro, ref, ramo_a, ramo_b in ramos:
        a, b = ramo_a[0], ramo_b[0]
        sinal = volume_sinal(xyz[centro], xyz[a], xyz[b], xyz[ref])
        esperado = volume_sinal(xyz_ref[centro], xyz_ref[a], xyz_ref[b], xyz_ref[ref])
        if sinal != esperado:
            xyz[ramo_a + ramo_b] = xyz[ramo_b + ramo_a]
    return xyz


def _mapas_metila(mol):
    """Correspondências de átomos que só permutam os H dentro de cada CH3."""
    metilas = [
        hs for a in mol.GetAtoms()
        if a.GetAtomicNum() == 6 and len(hs := hidrogenios(mol, a.GetIdx())) == 3
    ]
    mapas = []
    for escolha in product(*(permutations(hs) for hs in metilas)):
        destino = list(range(mol.GetNumAtoms()))
        for hs, trocados in zip(metilas, escolha):
            for h, t in zip(hs, trocados):
                destino[h] = t
        mapas.append(list(enumerate(destino)))
    return mapas


def _alinhar(mol, ids, centro):
    """Sobrepõe os confôrmeros em `centro` e seus vizinhos.

    Assim, trocar de confôrmero na tela mostra a rotação da ligação, não um salto.
    """
    vizinhos = [a.GetIdx() for a in mol.GetAtomWithIdx(centro).GetNeighbors()]
    mapa = [(i, i) for i in [centro, *vizinhos]]
    for cid in ids[1:]:
        rdMolAlign.AlignMol(mol, mol, prbCid=cid, refCid=ids[0], atomMap=mapa)


def orientar(conformeros, c1, c2, h1, h2):
    """Gira todos juntos: ligação C-C na horizontal e os dois H para cima.

    É só o ponto de vista inicial; nenhuma distância ou ângulo muda.
    """
    ref = np.array(conformeros[0][1])
    eixo_x = ref[c2] - ref[c1]
    eixo_x /= np.linalg.norm(eixo_x)

    def lateral(h, c):
        v = ref[h] - ref[c]
        v = v - np.dot(v, eixo_x) * eixo_x
        return v / np.linalg.norm(v)

    eixo_y = lateral(h1, c1) + lateral(h2, c2)
    if np.linalg.norm(eixo_y) < 0.5:  # quase anti: os dois H se cancelam
        eixo_y = lateral(h1, c1)
    eixo_y = eixo_y / np.linalg.norm(eixo_y)
    giro = np.array([eixo_x, eixo_y, np.cross(eixo_x, eixo_y)])
    return [
        (e, np.round((np.array(xyz) - ref[c1]) @ giro.T, 4).tolist())
        for e, xyz in conformeros
    ]


def gerar_conformeros(smiles, n=N_GEOMETRIAS, semente=SEMENTE, centro=0):
    """Devolve (molécula com H, [(energia relativa, coordenadas), ...]).

    `centro` é o átomo que fica parado ao comparar os confôrmeros.
    """
    mol = Chem.AddHs(Chem.MolFromSmiles(smiles))
    parametros = AllChem.ETKDGv3()
    parametros.randomSeed = semente
    ids = list(AllChem.EmbedMultipleConfs(mol, n, parametros))
    resultados = AllChem.MMFFOptimizeMoleculeConfs(mol, maxIters=5000)
    convergidos = [
        (energia, cid) for cid, (falhou, energia) in zip(ids, resultados) if falhou == 0
    ]
    if not convergidos:
        raise RuntimeError(f"Nenhuma geometria convergiu para {smiles}")
    convergidos.sort()
    minimo = convergidos[0][0]

    ramos = ramos_equivalentes(mol)
    xyz_ref = mol.GetConformer(convergidos[0][1]).GetPositions()
    mapas = _mapas_metila(mol)
    unicos = []
    for energia, cid in convergidos:
        if energia - minimo > JANELA_ENERGIA:
            break
        conf = mol.GetConformer(cid)
        conf.SetPositions(uniformizar_rotulos(conf.GetPositions(), xyz_ref, ramos))
        repetido = any(
            energia - e < DUPLICATA_ENERGIA
            and rdMolAlign.GetBestRMS(Chem.Mol(mol), Chem.Mol(mol), cid, c, map=mapas)
            < DUPLICATA_RMSD
            for e, c in unicos
        )
        if not repetido:
            unicos.append((energia, cid))

    _alinhar(mol, [cid for _, cid in unicos], centro)
    return mol, [
        (round(e - minimo, 4), np.round(mol.GetConformer(c).GetPositions(), 4).tolist())
        for e, c in unicos
    ]


def montar_molecula(config):
    """Junta a configuração e os confôrmeros no formato que o site lê."""
    c1, c2 = config["par"]
    mol, conformeros = gerar_conformeros(config["smiles"], centro=c1)
    h1, h2 = hidrogenios(mol, c1)[0], hidrogenios(mol, c2)[0]
    if config.get("parAnti"):
        xyz = np.array(conformeros[0][1])
        # Entre os H do segundo carbono, o anti é o mais distante de h1.
        h2 = max(hidrogenios(mol, c2), key=lambda h: np.linalg.norm(xyz[h] - xyz[h1]))
    conformeros = orientar(conformeros, c1, c2, h1, h2)
    return {
        "id": config["id"],
        "nome": config["nome"],
        "smiles": config["smiles"],
        "inchikey": Chem.MolToInchiKey(Chem.MolFromSmiles(config["smiles"])),
        "atomos": [a.GetSymbol() for a in mol.GetAtoms()],
        "ligacoes": [
            [b.GetBeginAtomIdx(), b.GetEndAtomIdx(), int(b.GetBondTypeAsDouble())]
            for b in mol.GetBonds()
        ],
        "conformeros": [{"energia": e, "xyz": xyz} for e, xyz in conformeros],
        "parInicial": [h1, h2],
        "grupos": [hidrogenios(mol, c) for c in config["grupos"]],
        "paresSemMedia": config["paresSemMedia"],
        "nomes": {  # chaves em texto, como o JSON exige
            str(h): nome
            for c, nome in config.get("nomes", {}).items()
            for h in hidrogenios(mol, c)
        },
        "referencia": config["referencia"],
        "explicacao": config["explicacao"],
    }


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # os nomes têm letras gregas
    moleculas = [montar_molecula(c) for c in CONFIGS]
    texto = json.dumps(moleculas, ensure_ascii=False, separators=(",", ":"))
    SAIDA.parent.mkdir(exist_ok=True)
    SAIDA.write_text(
        "// Gerado por scripts/gerar_dados.py. Não editar à mão.\n"
        f"window.MOLECULAS = {texto};\n",
        encoding="utf-8",
        newline="\n",
    )
    for m in moleculas:
        energias = [c["energia"] for c in m["conformeros"]]
        print(f"{m['nome']}: {len(energias)} confôrmeros, energias {energias[:6]} kcal/mol")


if __name__ == "__main__":
    main()

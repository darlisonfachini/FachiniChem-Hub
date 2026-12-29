"""Lê o NMRexp e o nmrshiftdb2 e grava os espectros de ¹³C e ¹H em montar/saida/lidos.pkl.

    python montar/ler.py pasta_com_os_parquet nmrshiftdb2withsignals.sd

Os parquet são os do NMRexp (ml_ready): https://huggingface.co/datasets/structure-epflai/nmrexp
Precisa de rdkit e pyarrow. Leva uns 5 minutos em 4 processadores.
"""
import ast
import pickle
import re
import sys
from multiprocessing import Pool
from pathlib import Path

import pyarrow.parquet as pq
from rdkit import Chem, RDLogger
from rdkit.Chem.rdMolDescriptors import CalcMolFormula

RDLogger.DisableLog("rdApp.*")
SAIDA = Path(__file__).parent / "saida"
LIMITES = {"c": (-60, 300), "h": (-20, 40)}


def dados_da_molecula(mol):
    """SMILES com estereoquímica, SMILES sem ela, fórmula, número de C, de C diferentes e de H."""
    postos = Chem.CanonicalRankAtoms(mol, breakTies=False)
    carbonos = [a.GetIdx() for a in mol.GetAtoms() if a.GetAtomicNum() == 6]
    n_h = sum(a.GetTotalNumHs(includeNeighbors=True) for a in mol.GetAtoms() if a.GetAtomicNum() != 1)
    return (Chem.MolToSmiles(mol), Chem.MolToSmiles(mol, isomericSmiles=False), CalcMolFormula(mol),
            len(carbonos), len({postos[i] for i in carbonos}), n_h)


def endereco(arquivo):
    """O DOI, a partir do nome do arquivo no NMRexp. Alguns são nomes de material suplementar."""
    nome = arquivo.replace("_", "/", 1)
    if nome.startswith("10."):
        return nome
    acs = re.match(r"(ol|cs|ja)(\w+)/si_\d+$", nome)
    if acs:
        revista = {"ol": "acs.orglett.", "cs": "acscatal.", "ja": "jacs."}[acs[1]]
        return f"10.1021/{revista if re.match(r'[5-9][a-z]', acs[2]) or re.match(r'[0-4][cd]', acs[2]) else acs[1]}{acs[2]}"
    wiley = re.match(r"(adsc|anie)/?(\d{9})[-_]", nome)
    if wiley:
        return f"10.1002/{wiley[1]}.{wiley[2]}"
    natcatal = re.match(r"41929/\w+", nome)  # Nature Catalysis; o DOI não dá para montar
    return f"Nature Catalysis, arquivo 41929_{nome[6:]}" if natcatal else "artigo não identificado"


def integral(texto):
    """'2H' vira 2 e '0.6H', 1. Menos de 0,3 H é de outra substância ou rotâmero: devolve None."""
    achado = re.search(r"\d+(?:\.\d+)?", str(texto))
    if not achado:
        return 0
    valor = float(achado[0])
    return None if 0 < valor < 0.3 else max(1, round(valor)) if valor else 0


def do_nmrexp(lote):
    saida, recusados, antes, dados = [], 0, None, None
    for smiles, tipo, processado, solvente, artigo in lote:
        if tipo not in ("13C NMR", "1H NMR"):
            continue
        if smiles != antes:  # ¹H e ¹³C da mesma molécula vêm seguidos
            antes = smiles
            mol = Chem.MolFromSmiles(smiles)
            dados = mol and dados_da_molecula(mol)
        try:
            picos = ast.literal_eval(processado)
            if tipo == "13C NMR":
                nucleo, sinais = "c", [(float(p[0]), None) for p in picos]
            else:
                nucleo = "h"
                sinais = [((float(p[3]) + float(p[4])) / 2, n) for p in picos if (n := integral(p[2])) is not None]
        except (ValueError, SyntaxError, IndexError, TypeError):
            sinais = []
        menor, maior = LIMITES["c" if tipo == "13C NMR" else "h"]
        if not dados or not sinais or any(not menor < d < maior for d, _ in sinais):
            recusados += 1
            continue
        saida.append((*dados, nucleo, sinais, solvente, endereco(artigo)))
    return saida, recusados


def do_nmrshiftdb(registro):
    """Uma lista de espectros medidos. O índice de cada pico é o do átomo no arquivo."""
    if "<NMRProgram>" in registro:  # espectro calculado
        return [], 0
    espectros = re.findall(r"> <Spectrum (13C|1H) \d+>\r?\n([^\r\n]*)", registro)
    if not espectros:
        return [], 0
    mol = Chem.MolFromMolBlock(registro[:registro.index("M  END") + 6], removeHs=False)
    if mol is None or not mol.GetNumAtoms():
        return [], 1
    dados = dados_da_molecula(Chem.RemoveHs(mol))
    numero = "nmrshiftdb2:" + re.search(r"<nmrshiftdb2 ID>\r?\n(\d+)", registro).group(1)
    saida = []
    for nucleo, texto in espectros:
        por_atomo = {}
        for pico in texto.split("|"):
            ppm, *_, indice = pico.split(";") if pico.count(";") >= 2 else ("", "")
            if not indice or int(indice) >= mol.GetNumAtoms():
                continue
            atomo = mol.GetAtomWithIdx(int(indice))
            if atomo.GetAtomicNum() == 1 and atomo.GetDegree():
                atomo = atomo.GetNeighbors()[0]
            por_atomo.setdefault(atomo.GetIdx(), []).append(float(ppm))
        sinais = []
        for i, deltas in por_atomo.items():
            atomo = mol.GetAtomWithIdx(i)
            if nucleo == "13C" and atomo.GetAtomicNum() == 6:
                sinais += [(d, None) for d in deltas]
            elif nucleo == "1H":
                # A base repete o δ para cada H ou o escreve uma vez só.
                n_h = atomo.GetTotalNumHs(includeNeighbors=True)
                sinais += [(d, max(1, round(n_h / len(deltas)))) for d in deltas if n_h]
        menor, maior = LIMITES["c" if nucleo == "13C" else "h"]
        # Dois átomos com o mesmo δ são um sinal só.
        somados = {}
        for d, n in sinais:
            if menor < d < maior:
                somados[d] = (somados.get(d) or 0) + (n or 0)
        if somados:
            saida.append((*dados, "c" if nucleo == "13C" else "h",
                          [(d, n or None) for d, n in somados.items()], "", numero))
    return saida, 0


def main():
    pasta, sd = map(Path, sys.argv[1:])
    SAIDA.mkdir(exist_ok=True)
    lidos, recusados = [], 0
    colunas = ["SMILES", "NMR_type", "NMR_processed", "NMR_solvent", "Filename"]
    with Pool() as pool:
        lotes = (list(zip(*b.to_pydict().values())) for arquivo in sorted(pasta.glob("*.parquet"))
                 for b in pq.ParquetFile(arquivo).iter_batches(batch_size=4000, columns=colunas))
        for saida, n in pool.imap(do_nmrexp, lotes):
            lidos += saida
            recusados += n
        print(f"NMRexp: {len(lidos)} espectros, {recusados} recusados", flush=True)
        antes = len(lidos)
        registros = re.split(r"\$\$\$\$\r?\n", sd.read_text(encoding="latin1"))
        for saida, n in pool.imap(do_nmrshiftdb, registros, chunksize=200):
            lidos += saida
        print(f"nmrshiftdb2: {len(lidos) - antes} espectros")
    with open(SAIDA / "lidos.pkl", "wb") as f:
        pickle.dump(lidos, f, -1)


if __name__ == "__main__":
    main()

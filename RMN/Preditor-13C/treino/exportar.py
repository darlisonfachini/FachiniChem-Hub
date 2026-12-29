"""Grava dados/rede.js e testes/referencia.js a partir de treino/saida/final.pt e resumo.json.

    python treino/exportar.py
"""
import base64
import json
import subprocess
from pathlib import Path

import numpy as np
import torch

from treinar import CAMADAS, LARGURA, SAIDA, Rede, juntar, tensores

RAIZ = Path(__file__).parent.parent

# Moléculas de referência: heterociclos, haletos, nitrila, ácido, amina, cargas, enxofre e silício.
SMILES = [
    "CCO",
    "CC(C)=O",
    "CCOC(=O)/C=C/c1ccccc1",
    "Cc1ccc([N+](=O)[O-])cc1",
    "c1ccncc1",
    "c1cc[nH]c1",
    "Cn1cnc2c1c(=O)n(C)c(=O)n2C",
    "c1ccc2[nH]ccc2c1",
    "C1CCOC1",
    "ClC(Cl)Cl",
    "Brc1ccc(F)cc1",
    "ICCCC",
    "N#Cc1ccccc1",
    "CC(=O)Oc1ccccc1C(=O)O",
    "NCCc1ccc(O)c(O)c1",
    "C[N+](C)(C)CCO",
    "CS(C)=O",
    "c1ccsc1",
    "C[Si](C)(C)C=C",
    "CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O",
]


def ordem_dos_pesos():
    """Nomes das matrizes na ordem de dados/rede.js, a mesma de js/rede.js."""
    nomes = [f"atomo.{k}.weight" for k in range(5)]
    for c in range(CAMADAS):
        nomes += [f"ligacao.{c}.weight", f"m.{c}.weight", f"m.{c}.bias", f"u.{c}.weight", f"u.{c}.bias",
                  f"norma.{c}.weight", f"norma.{c}.bias"]
    return nomes + ["saida.0.weight", "saida.0.bias", "saida.2.weight", "saida.2.bias"]


def quantizar(matriz):
    """int16 (menor byte primeiro), linha por linha, com escala própria."""
    escala = float(np.abs(matriz).max()) / 32767 or 1.0
    inteiros = np.round(matriz / escala).astype("<i2")
    return {"escala": escala, "dados": base64.b64encode(inteiros.tobytes()).decode()}


def main():
    final = torch.load(SAIDA / "final.pt", weights_only=True)
    resumo = json.loads((SAIDA / "resumo.json").read_text())
    if resumo["epocas"] != final["epocas"]:
        raise SystemExit(f"validação com {resumo['epocas']} épocas e rede final com {final['epocas']}")
    elementos = final["elementos"]
    pesos = final["pesos"]
    nomes = ordem_dos_pesos()
    assert sorted(nomes) == sorted(pesos), "matriz sem lugar na ordem"

    dados = {
        "elementos": elementos,
        "camadas": CAMADAS,
        "largura": LARGURA,
        "fatorFaixa": resumo["fatorFaixa"],
        "erro": {k: resumo[k] for k in ("medio", "mediano", "p90", "cobertura", "porDesvio")},
        "moleculas": json.loads((SAIDA / "contagem.json").read_text())["moleculas"],
        "pesos": [quantizar(pesos[n].numpy()) for n in nomes],
    }
    (RAIZ / "dados").mkdir(exist_ok=True)
    (RAIZ / "dados" / "rede.js").write_text(
        "// Gerado por treino/exportar.py. Não editar à mão.\n"
        "// Derivado do nmrshiftdb2 (www.nmrshiftdb.org). Licença própria: veja LICENCA.txt.\n"
        f"const REDE = {json.dumps(dados, separators=(',', ':'))};\n", encoding="utf-8")

    # O grafo vem do mesmo js/grafo.js da página.
    saida = subprocess.run(["node", str(RAIZ / "treino" / "extrair.js"), "--smiles"],
                           input=json.dumps(SMILES), capture_output=True, text=True, check=True)
    rede = Rede(len(elementos))
    rede.load_state_dict(pesos)
    rede.eval()
    indice_de = {z: i + 1 for i, z in enumerate(elementos)}
    referencia = []
    for smiles, grafo in zip(SMILES, json.loads(saida.stdout)):
        carbonos = [i for i, a in enumerate(grafo["atomos"]) if a[0] == 6]
        alvos = torch.tensor(carbonos)
        x, arestas, tipos, alvos, _ = juntar([(*tensores(grafo, indice_de), alvos, torch.zeros(len(alvos)))])
        with torch.no_grad():
            delta, ln_desvio = rede(x, arestas, tipos, alvos)
        referencia.append({"smiles": smiles, "carbonos": [
            [i, round(d, 4), round(s, 4)] for i, d, s in zip(carbonos, delta.tolist(), ln_desvio.exp().tolist())]})
    (RAIZ / "testes" / "referencia.js").write_text(
        "// Gerado por treino/exportar.py. Não editar à mão.\n"
        f"const REFERENCIA = [\n{',\n'.join(json.dumps(r) for r in referencia)},\n];\n", encoding="utf-8")
    print(f"dados/rede.js: {(RAIZ / 'dados' / 'rede.js').stat().st_size / 1e6:.2f} MB, "
          f"{len(referencia)} moléculas de referência")


if __name__ == "__main__":
    main()

"""Prevê o ¹³C de cada molécula com a rede do Preditor de ¹³C, para achar espectros trocados.

    python montar/prever.py --listar            grava saida/smiles.txt
    node montar/grafos.js 0 4 ...               (veja grafos.js)
    python montar/prever.py final.pt pasta_do_preditor

`final.pt` são os pesos de `treino/treinar.py --final`, do Preditor. Grava saida/previstos.npz: os δ
diferentes de cada molécula, em décimos de ppm, e onde começa cada uma.
"""
import json
import pickle
import re
import sys
from pathlib import Path

import numpy as np

SAIDA = Path(__file__).parent / "saida"
LOTE = 1500


def listar():
    with open(SAIDA / "lidos.pkl", "rb") as f:
        lidos = pickle.load(f)
    smiles = list(dict.fromkeys(x[1] for x in lidos if x[6] == "c"))
    (SAIDA / "smiles.txt").write_text("\n".join(smiles), encoding="utf-8")
    print(len(smiles), "moléculas")


def ler_grafos():
    for arquivo in sorted(SAIDA.glob("grafos-*.bin")):
        b = np.fromfile(arquivo, dtype=np.uint8)
        k = 0
        while k < len(b):
            n, m = map(int, b[k:k + 4].view("<u2"))
            atomos = b[k + 4:k + 4 + 5 * n].view(np.int8).reshape(-1, 5)
            k += 4 + 5 * n
            bruto = b[k:k + 5 * m].reshape(-1, 5)
            k += 5 * m
            uv = bruto[:, :4].copy().view("<u2").reshape(-1, 2)
            yield atomos, uv, bruto[:, 4]


def main():
    import torch
    pesos_pt, preditor = map(Path, sys.argv[1:])
    sys.path.insert(0, str(preditor / "treino"))
    from treinar import Rede
    texto = (preditor / "dados" / "rede.js").read_text(encoding="utf-8")
    elementos = json.loads(re.search(r'"elementos":(\[[^\]]*\])', texto).group(1))
    pesos = torch.load(pesos_pt, map_location="cpu")
    rede = Rede(len(elementos))
    rede.load_state_dict(pesos.get("pesos", pesos))
    rede.eval()
    indice = np.zeros(128, dtype=np.int64)
    for i, z in enumerate(elementos):
        indice[z] = i + 1

    deltas, inicios = [], [0]
    total = 0

    def rodar(lote):
        nonlocal total
        tamanhos = np.array([len(a) for a, _, _ in lote])
        antes = np.cumsum(tamanhos) - tamanhos
        a = np.concatenate([a for a, _, _ in lote]).astype(np.int64)
        # Os mesmos cortes de tensores(), em treinar.py.
        x = np.stack([indice[np.clip(a[:, 0], 0, 127)], np.minimum(a[:, 1], 4), np.clip(a[:, 2], -2, 2) + 2, a[:, 3], a[:, 4]], 1)
        uv = np.concatenate([uv.astype(np.int64) + o for (_, uv, _), o in zip(lote, antes)])
        tipos = np.concatenate([t for _, _, t in lote]).astype(np.int64)
        alvos = np.flatnonzero(a[:, 0] == 6)
        with torch.no_grad():
            d, _ = rede(torch.from_numpy(x), torch.from_numpy(np.concatenate([uv, uv[:, ::-1]]).T.copy()),
                        torch.from_numpy(np.concatenate([tipos, tipos])), torch.from_numpy(alvos))
        dona = np.repeat(np.arange(len(lote)), tamanhos)[alvos]
        d = np.round(d.numpy() * 10).astype(np.int64)
        # Uma linha por par (molécula, δ), do maior δ para o menor.
        pares = np.unique(np.stack([dona, -d], 1), axis=0)
        deltas.append((-pares[:, 1]).astype(np.int16))
        for n in np.bincount(pares[:, 0], minlength=len(lote)):
            total += int(n)
            inicios.append(total)

    lote = []
    for grafo in ler_grafos():
        lote.append(grafo)
        if len(lote) == LOTE:
            rodar(lote)
            lote = []
            if len(inicios) % (LOTE * 100) == 1:
                print(len(inicios) - 1, flush=True)
    if lote:
        rodar(lote)
    np.savez(SAIDA / "previstos.npz", deltas=np.concatenate(deltas), inicios=np.array(inicios))
    print(len(inicios) - 1, "moléculas previstas")


if __name__ == "__main__":
    listar() if sys.argv[1] == "--listar" else main()

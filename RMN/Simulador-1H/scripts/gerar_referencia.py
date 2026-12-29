"""Respostas de um segundo programa para testes/testes.js.

Usa a matriz completa de 2^n estados, com números complexos e sem nenhum dos atalhos de js/spins.js
(blocos, spins compostos, componentes). Rode com: python scripts/gerar_referencia.py
"""
import functools
import json
import pathlib

import numpy as np

META = {
    "ABX": ([7.30, 7.22, 5.60], [[0, 8.4, 2.1], [8.4, 0, 6.3], [2.1, 6.3, 0]], 90),
    "AA'XX'": ([7.25, 7.25, 6.90, 6.90], [[0, 2.5, 8.5, 0.4], [2.5, 0, 0.4, 8.5], [8.5, 0.4, 0, 2.6], [0.4, 8.5, 2.6, 0]], 400),
    "AA'BB'C": (
        [7.60, 7.60, 7.36, 7.36, 7.31],
        [[0, 1.8, 7.8, 0.6, 1.2], [1.8, 0, 0.6, 7.8, 1.2], [7.8, 0.6, 0, 1.5, 7.5], [0.6, 7.8, 1.5, 0, 7.5], [1.2, 1.2, 7.5, 7.5, 0]],
        400,
    ),
}


def sorteado(n, semente):
    rng = np.random.default_rng(semente)
    j = np.triu(rng.uniform(-12, 15, (n, n)).round(2), 1)
    return rng.uniform(1, 2, n).round(3).tolist(), (j + j.T).tolist(), 100


def linhas(deltas, j, campo):
    n = len(deltas)
    eixos = np.array([[0, 0.5], [0.5, 0]]), np.array([[0, -0.5j], [0.5j, 0]]), np.diag([0.5, -0.5])
    def no(s, i):
        return functools.reduce(np.kron, [s if k == i else np.eye(2) for k in range(n)])
    x, y, z = ([no(s, i) for i in range(n)] for s in eixos)
    h = sum(deltas[i] * campo * z[i] for i in range(n)) + sum(
        j[a][b] * (x[a] @ x[b] + y[a] @ y[b] + z[a] @ z[b]) for a in range(n) for b in range(a + 1, n)
    )
    energia, u = np.linalg.eigh(h)
    momento = np.abs(u.conj().T @ sum(x) @ u) ** 2 * 8 / 2**n
    achadas = sorted((energia[a] - energia[b], momento[a, b]) for a in range(2**n) for b in range(2**n) if energia[a] > energia[b])
    juntas = []
    for hz, area in achadas:
        if area < 1e-9:
            continue
        if juntas and hz - juntas[-1][0] < 0.002:
            soma = juntas[-1][1] + area
            juntas[-1] = [(juntas[-1][0] * juntas[-1][1] + hz * area) / soma, soma]
        else:
            juntas.append([hz, area])
    return [[round(float(a), 4), round(float(b), 5)] for a, b in juntas if b > 1e-4]


casos = {**META, "sorteado de 6": sorteado(6, 1), "sorteado de 7": sorteado(7, 2)}
saida = [
    {"nome": nome, "deltas": d, "J": j, "campo": campo, "linhas": linhas(d, j, campo)} for nome, (d, j, campo) in casos.items()
]
destino = pathlib.Path(__file__).parent.parent / "testes" / "referencia.js"
destino.write_text(
    "// Gerado por scripts/gerar_referencia.py. Não editar à mão.\nconst REFERENCIA = " + json.dumps(saida, ensure_ascii=False) + ";\n",
    encoding="utf-8",
)

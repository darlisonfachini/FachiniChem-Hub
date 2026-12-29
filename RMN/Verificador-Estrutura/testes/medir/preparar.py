"""Exporta para `saida/` a rede de ¹³C que não viu a parte 0 do nmrshiftdb2, no formato de dados/rede.js.

    python testes/medir/preparar.py net.pt moleculas.json saida
"""
import base64
import json
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np
import torch

RAIZ = Path(__file__).resolve().parents[2]
pesos, base, saida = torch.load(sys.argv[1], weights_only=True), json.loads(Path(sys.argv[2]).read_text()), Path(sys.argv[3])
contagem = Counter()
for m in base:
    contagem.update(a[0] for a in m["atomos"])
elementos = [z for z, n in contagem.most_common() if n >= 20][:40]
nomes = [f"em.{k}.weight" for k in range(5)]
for c in range(5):
    nomes += [f"eb.{c}.weight", f"m.{c}.weight", f"m.{c}.bias", f"u.{c}.weight", f"u.{c}.bias", f"n.{c}.weight", f"n.{c}.bias"]
nomes += ["o.0.weight", "o.0.bias", "o.2.weight", "o.2.bias"]


def quantizar(m):
    escala = float(np.abs(m).max()) / 32767 or 1.0
    return {"escala": escala, "dados": base64.b64encode(np.round(m / escala).astype("<i2").tobytes()).decode()}


final = json.loads(re.search(r"const REDE = (.*);", (RAIZ / "dados" / "rede.js").read_text(encoding="utf-8")).group(1))
final |= {"elementos": elementos, "pesos": [quantizar(pesos[n].numpy()) for n in nomes]}
(saida / "rede.js").write_text(f"const REDE = {json.dumps(final)};", encoding="utf-8")

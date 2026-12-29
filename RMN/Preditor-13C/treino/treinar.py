"""Treina a rede de ¹³C a partir de treino/saida/moleculas.json.

    python treino/treinar.py --parte 0     valida: treina sem a parte 0 e mede nela (partes de 0 a 4)
    python treino/treinar.py --resumo      junta as 5 partes: erro, faixa e cobertura
    python treino/treinar.py --final       treina com tudo e grava os pesos

As 5 partes podem rodar em paralelo, cada uma com um fio.
"""
import argparse
import json
import math
import time
from collections import Counter
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

SAIDA = Path(__file__).parent / "saida"
PARTES = 5
CAMADAS = 5
LARGURA = 128
LOTE = 64
TAXA = 3e-3
AQUECIMENTO = 0.03
SEMENTE = 0
MINIMO_ELEMENTO = 20
MAXIMO_ELEMENTOS = 40


def elementos_da_base(moleculas):
    """Números atômicos com embedding próprio. O índice 0 fica para "outro"."""
    contagem = Counter(a[0] for m in moleculas for a in m["atomos"])
    comuns = sorted((z for z, n in contagem.items() if n >= MINIMO_ELEMENTO), key=lambda z: (-contagem[z], z))
    return comuns[:MAXIMO_ELEMENTOS]


def tensores(grafo, indice_de):
    """Entrada da rede para um grafo: átomos, arestas nos dois sentidos e tipo de cada aresta.

    Os cortes de nH e carga são os mesmos de js/rede.js.
    """
    x = torch.tensor([[indice_de.get(z, 0), min(nh, 4), max(-2, min(2, carga)) + 2, aromatico, anel]
                      for z, nh, carga, aromatico, anel in grafo["atomos"]], dtype=torch.long)
    ligacoes = grafo["ligacoes"]
    arestas = torch.tensor([[a, b] for a, b, _, _ in ligacoes] + [[b, a] for a, b, _, _ in ligacoes],
                           dtype=torch.long).reshape(-1, 2).T
    tipos = torch.tensor([tipo + 5 * em_anel for _, _, tipo, em_anel in ligacoes] * 2, dtype=torch.long)
    return x, arestas, tipos


def preparar(molecula, indice_de):
    alvos = torch.tensor([i for i, _ in molecula["alvos"]], dtype=torch.long)
    deltas = torch.tensor([d for _, d in molecula["alvos"]], dtype=torch.float32)
    return (*tensores(molecula, indice_de), alvos, deltas)


def juntar(moleculas):
    """Várias moléculas viram um grafo só."""
    inicios = np.cumsum([0] + [len(m[0]) for m in moleculas[:-1]]).tolist()
    x, arestas, tipos, alvos, deltas = zip(*moleculas)
    return (torch.cat(x), torch.cat([e + o for e, o in zip(arestas, inicios)], 1), torch.cat(tipos),
            torch.cat([a + o for a, o in zip(alvos, inicios)]), torch.cat(deltas))


class Rede(nn.Module):
    def __init__(self, n_elementos):
        super().__init__()
        # z, nH, carga, aromatico, anel
        self.atomo = nn.ModuleList(nn.Embedding(n, LARGURA) for n in (n_elementos + 1, 5, 5, 2, 9))
        self.ligacao = nn.ModuleList(nn.Embedding(10, LARGURA) for _ in range(CAMADAS))
        self.m = nn.ModuleList(nn.Linear(2 * LARGURA, LARGURA) for _ in range(CAMADAS))
        self.u = nn.ModuleList(nn.Linear(2 * LARGURA, LARGURA) for _ in range(CAMADAS))
        self.norma = nn.ModuleList(nn.LayerNorm(LARGURA) for _ in range(CAMADAS))
        self.saida = nn.Sequential(nn.Linear(LARGURA, LARGURA), nn.SiLU(), nn.Linear(LARGURA, 2))

    def forward(self, x, arestas, tipos, alvos):
        """δ e ln(desvio) dos átomos em `alvos`."""
        h = sum(embedding(x[:, k]) for k, embedding in enumerate(self.atomo))
        origem, destino = arestas
        for ligacao, m, u, norma in zip(self.ligacao, self.m, self.u, self.norma):
            mensagem = F.silu(m(torch.cat([h[origem], h[destino]], 1))) * torch.sigmoid(ligacao(tipos))
            soma = torch.zeros_like(h).index_add_(0, destino, mensagem)
            h = h + F.silu(u(torch.cat([norma(h), soma], 1)))
        s = self.saida(h[alvos])
        return 50 * s[:, 0] + 100, s[:, 1].clamp(-3, 4)


def treinar(moleculas, n_elementos, epocas):
    torch.manual_seed(SEMENTE)
    sorteio = torch.Generator().manual_seed(SEMENTE)
    rede = Rede(n_elementos)
    otimizador = torch.optim.AdamW(rede.parameters(), TAXA, weight_decay=1e-4)
    passos = epocas * math.ceil(len(moleculas) / LOTE)
    passo = 0
    inicio = time.time()
    for epoca in range(1, epocas + 1):
        ordem = torch.randperm(len(moleculas), generator=sorteio).tolist()
        erro_total = carbonos = 0
        for j in range(0, len(ordem), LOTE):
            f = passo / passos
            for grupo in otimizador.param_groups:
                grupo["lr"] = TAXA * min(1, f / AQUECIMENTO + 0.02) * (0.5 * (1 + math.cos(math.pi * f)) + 0.005)
            x, arestas, tipos, alvos, deltas = juntar([moleculas[k] for k in ordem[j:j + LOTE]])
            previsto, ln_desvio = rede(x, arestas, tipos, alvos)
            erro = (previsto - deltas).abs()
            perda = (erro * torch.exp(-ln_desvio) + ln_desvio).mean() + 0.2 * erro.mean()
            otimizador.zero_grad()
            perda.backward()
            nn.utils.clip_grad_norm_(rede.parameters(), 1.0)
            otimizador.step()
            passo += 1
            erro_total += erro.sum().item()
            carbonos += len(deltas)
        print(f"época {epoca}/{epocas}: erro no treino {erro_total / carbonos:.3f} ppm, "
              f"{time.time() - inicio:.0f} s", flush=True)
    return rede.eval()


@torch.no_grad()
def medir(rede, moleculas):
    """Erro absoluto e desvio de cada carbono."""
    erros, desvios = [], []
    for j in range(0, len(moleculas), 256):
        x, arestas, tipos, alvos, deltas = juntar(moleculas[j:j + 256])
        previsto, ln_desvio = rede(x, arestas, tipos, alvos)
        erros.append((previsto - deltas).abs())
        desvios.append(ln_desvio.exp())
    return torch.cat(erros).numpy(), torch.cat(desvios).numpy()


def fator_faixa(erros, desvios):
    return float(np.quantile(erros / desvios, 0.9))


def resumir():
    partes = []
    for k in range(PARTES):
        arquivo = SAIDA / f"parte{k}.npz"
        if not arquivo.exists():
            raise SystemExit(f"falta {arquivo}: rode --parte {k}")
        partes.append(np.load(arquivo))
    epocas = sorted({int(p["epocas"]) for p in partes})
    if len(epocas) > 1:
        raise SystemExit(f"partes treinadas com números de épocas diferentes: {epocas}")
    erros = np.concatenate([p["erro"] for p in partes])
    desvios = np.concatenate([p["desvio"] for p in partes])

    # Cada parte é coberta com o fator das outras quatro, para a cobertura não se medir em si mesma.
    cobertos = 0
    for k, p in enumerate(partes):
        outras = [q for j, q in enumerate(partes) if j != k]
        fator = fator_faixa(np.concatenate([q["erro"] for q in outras]), np.concatenate([q["desvio"] for q in outras]))
        cobertos += int((p["erro"] <= fator * p["desvio"]).sum())

    decis = np.array_split(np.argsort(desvios), 10)
    resumo = {
        "epocas": epocas[0],
        "carbonos": len(erros),
        "medio": float(erros.mean()),
        "mediano": float(np.median(erros)),
        "p90": float(np.quantile(erros, 0.9)),
        "fatorFaixa": fator_faixa(erros, desvios),
        "cobertura": cobertos / len(erros),
        # [maior desvio do decil, erro médio no decil]
        "porDesvio": [[float(desvios[d].max()), float(erros[d].mean())] for d in decis],
    }
    (SAIDA / "resumo.json").write_text(json.dumps(resumo, indent=1))
    print(f"carbonos: {resumo['carbonos']}, épocas: {resumo['epocas']}")
    print(f"erro médio {resumo['medio']:.3f} ppm, mediano {resumo['mediano']:.3f} ppm, p90 {resumo['p90']:.3f} ppm")
    print(f"fatorFaixa {resumo['fatorFaixa']:.3f}, cobertura {100 * resumo['cobertura']:.1f}%")
    print("decil de desvio: desvio até, erro médio")
    for n, (desvio, erro) in enumerate(resumo["porDesvio"], 1):
        print(f"{n:5d}: {desvio:8.3f} {erro:8.3f}")


def main():
    argumentos = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    modo = argumentos.add_mutually_exclusive_group(required=True)
    modo.add_argument("--parte", type=int, choices=range(PARTES))
    modo.add_argument("--final", action="store_true")
    modo.add_argument("--resumo", action="store_true")
    argumentos.add_argument("--epocas", type=int, default=45)
    argumentos.add_argument("--fios", type=int, default=1)
    opcoes = argumentos.parse_args()
    if opcoes.resumo:
        return resumir()

    torch.set_num_threads(opcoes.fios)
    base = json.loads((SAIDA / "moleculas.json").read_text())
    elementos = elementos_da_base(base)
    indice_de = {z: i + 1 for i, z in enumerate(elementos)}
    treino = [preparar(m, indice_de) for m in base if opcoes.final or m["parte"] != opcoes.parte]
    print(f"{len(treino)} registros no treino, {len(elementos)} elementos", flush=True)
    rede = treinar(treino, len(elementos), opcoes.epocas)

    if opcoes.final:
        torch.save({"pesos": rede.state_dict(), "elementos": elementos, "epocas": opcoes.epocas}, SAIDA / "final.pt")
        print(f"pesos em {SAIDA / 'final.pt'}")
    else:
        erros, desvios = medir(rede, [preparar(m, indice_de) for m in base if m["parte"] == opcoes.parte])
        np.savez(SAIDA / f"parte{opcoes.parte}.npz", erro=erros, desvio=desvios, epocas=opcoes.epocas)
        print(f"parte {opcoes.parte}: erro médio {erros.mean():.3f} ppm, mediano {np.median(erros):.3f} ppm, "
              f"{len(erros)} carbonos")


if __name__ == "__main__":
    main()

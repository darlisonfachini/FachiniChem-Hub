"""Confere se o JCAMP-DX do simulador abre no Processador Espectral com os mesmos δ e J.

python testes/processador.py <pasta do Processador Espectral>
Precisa de Node.js, nmrglue, numpy e scipy.
"""
import pathlib
import subprocess
import sys

AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, sys.argv[1])
from leitor import achar_sinais, carregar, listar  # noqa: E402

GERAR = """
const fs = require("fs");
const juntos = ["spins", "sinais", "grafico", "saida"].map((n) => fs.readFileSync(`${process.argv[1]}/../js/${n}.js`, "utf8")).join("\\n");
const { Spins, Sinais, Grafico, Saida } = new Function(`${juntos}; return { Spins, Sinais, Grafico, Saida };`)();
const { itens, J } = Sinais.EXEMPLOS[0];
const { linhas } = Spins.linhas(itens, J, 400);
process.stdout.write(Saida.jcamp(linhas, { campo: 400, largura: 1, ...Grafico.faixaDe(linhas, 400) }));
"""
dx = subprocess.run(["node", "-e", GERAR, str(AQUI)], capture_output=True, check=True).stdout
arquivos = {"etila.dx": dx}
espectro = carregar(arquivos, listar(arquivos)[0]["id"])
sinais = achar_sinais(espectro)
for s in sinais:
    print(s)
assert espectro.mhz == 400
assert len(sinais) == 2, "a etila tem 2 sinais"
for sinal, (delta, mult) in zip(sorted(sinais, key=lambda s: -s["delta"]), [(4.12, "q"), (1.26, "t")]):
    assert abs(sinal["delta"] - delta) <= 0.01 and sinal["mult"] == mult
    assert len(sinal["j"]) == 1 and abs(sinal["j"][0] - 7.1) <= 0.2
print("ok")

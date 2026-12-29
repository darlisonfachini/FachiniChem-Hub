"""Segunda leitura de Fulmer 2010: os números extraídos do texto comparados com os lidos na imagem (tesseract).

Uso: python3 dados/conferir_fulmer.py CAMINHO_DO_PDF
"""
import io, os, re, subprocess, sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

import pypdfium2 as pdfium

from extrair_fulmer import extrair


def ler_imagem(imagem):
    dados = io.BytesIO()
    imagem.save(dados, "png")
    r = subprocess.run(["tesseract", "-", "-", "--psm", "6"], input=dados.getvalue(), capture_output=True, check=True,
                       env={**os.environ, "OMP_THREAD_LIMIT": "1"})
    return Counter(re.findall(r"\d+\.\d\d", r.stdout.decode()))


pdf = pdfium.PdfDocument(sys.argv[1])
imagens = [pdf[p].render(scale=escala).to_pil().convert("L") for p in (1, 2) for escala in (4, 5)]
with ThreadPoolExecutor(4) as grupo:
    lidas = list(grupo.map(ler_imagem, imagens))
for k, nucleo in enumerate("hc"):
    texto = Counter(d for l in extrair(sys.argv[1]) if l[1] == nucleo for d in re.findall(r"\d+\.\d+", l[3]))
    faltam = [texto - lidas[2 * k + i] for i in (0, 1)]
    print(f"{nucleo}: {sum(texto.values())} números; sem acordo em nenhuma das duas escalas: {sorted((faltam[0] & faltam[1]).elements())}")

"""Segunda leitura das tabelas de Babij: tesseract sobre a imagem das páginas, comparado com extrair_babij.py.

Uso: python3 dados/conferir_babij.py CAMINHO_DO_PDF
Imprime as linhas em que as duas leituras discordam. Precisa do tesseract instalado.
"""
import difflib, os, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pdfplumber, pypdfium2

from extrair_babij import celulas, linhas

DELTA = r"\d+\.\d+"


def ocr(imagem):
    r = subprocess.run(["tesseract", str(imagem), "-", "--psm", "6"], capture_output=True, text=True, check=True,
                       env={**os.environ, "OMP_THREAD_LIMIT": "1"})
    return [l for l in r.stdout.splitlines() if re.search(r"\d\.\d", l)]


def limpo(texto):
    return re.sub(r"[^a-z0-9.\-]", "", texto.lower())


def semelhanca(a, b):
    return difflib.SequenceMatcher(None, limpo(a), limpo(b), autojunk=False).ratio()


with tempfile.TemporaryDirectory() as pasta:
    imagens = []
    for i, pagina in enumerate(pypdfium2.PdfDocument(sys.argv[1])):
        imagens.append(Path(pasta) / f"{i}.png")
        pagina.render(scale=5).to_pil().convert("L").save(imagens[-1])
    with ThreadPoolExecutor(4) as grupo:
        lidas = list(grupo.map(ocr, imagens))

total = 0
for i, pagina in enumerate(pdfplumber.open(sys.argv[1]).pages):
    for linha in linhas(pagina):
        texto = " ".join(c for c, _ in celulas(linha)).replace("*", "")
        if not re.match(r"\d+\.\d", texto):
            continue
        total += 1
        outra = max(lidas[i], key=lambda b: semelhanca(texto, b), default="")
        if re.findall(DELTA, texto) != re.findall(DELTA, outra) or semelhanca(texto, outra) < 0.8:
            print(f"página {i + 1}\n  texto:  {texto}\n  imagem: {outra}")
print(total, "linhas comparadas")

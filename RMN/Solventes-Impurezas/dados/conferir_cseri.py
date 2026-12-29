"""Segunda leitura de Cseri 2023: compara os números decodificados com os lidos na imagem da página (tesseract).

Uso: python3 dados/conferir_cseri.py CAMINHO_DO_PDF
As duas leituras não têm nada em comum além do PDF. Mostra só o que uma leu e a outra não.
"""
import functools, io, os, re, subprocess, sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor

import pypdfium2 as pdfium
import pypdfium2.raw as raw
from PIL import Image

import extrair_cseri as cseri

NUMERO = re.compile(r"\d+\.\d+")
ESCALA = 5


def tesseract(imagem, modo):
    dados = io.BytesIO()
    imagem.save(dados, "png")
    r = subprocess.run(["tesseract", "-", "-", "--psm", modo], input=dados.getvalue(), capture_output=True, check=True,
                       env={**os.environ, "OMP_THREAD_LIMIT": "1"})
    return Counter(NUMERO.findall(r.stdout.decode()))


def conferir(caminho, item):
    """Lê a página inteira; o que não bater é lido de novo, em faixas de números empilhados."""
    pagina, textos = item
    pdf = pdfium.PdfDocument(caminho)[pagina]
    imagem = pdf.render(scale=ESCALA).to_pil().convert("L")
    # A tabela é um desenho deslocado dentro da página.
    dx, dy = next(o.get_matrix().get()[4:] for o in pdf.get_objects(max_depth=1) if o.type == raw.FPDF_PAGEOBJ_FORM)
    alto = imagem.size[1]
    pendentes = tesseract(imagem, "6")
    faltam = []
    for t in textos:
        for n in NUMERO.findall(t[3]):
            if pendentes[n]:
                pendentes[n] -= 1
            else:
                faltam.append((n, t))
    ruins = []
    for i in range(0, len(faltam), 12):
        grupo = faltam[i : i + 12]
        folha = Image.new("L", (700, 90 * len(grupo)), 255)
        for k, (_, t) in enumerate(grupo):
            x, y = (t[0] + dx) * ESCALA, alto - (t[2] + dy) * ESCALA
            recorte = imagem.crop((int(x) - 6, int(y) - 25, int(x + (t[1] - t[0]) * ESCALA) + 6, int(y) + 17))
            folha.paste(recorte.point(lambda v: 0 if v < 140 else 255), (40, 90 * k + 24))
        lidos = tesseract(folha, "6")
        for n, _ in grupo:
            if lidos[n]:
                lidos[n] -= 1
            else:
                ruins.append(n)
    return pagina, sum(len(NUMERO.findall(t[3])) for t in textos), len(faltam), ruins


if __name__ == "__main__":
    caminho = sys.argv[1]
    itens = [(p, ts) for p, ts, *_ in cseri.tudo(caminho)]
    with ProcessPoolExecutor(4) as grupo:
        for pagina, total, segunda, ruins in grupo.map(functools.partial(conferir, caminho), itens):
            print(f"página {pagina + 1}: {total} números, {segunda} relidos de perto, sem acordo: {ruins}")

"""Gera os arquivos .js com o leitor.py e o nmrglue, para a página abrir com dois cliques.

Rodar depois de mudar o leitor.py: python scripts/embutir.py
"""

import base64
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def gravar(caminho, origem, nome, valor):
    texto = f"// Gerado por scripts/embutir.py a partir de {origem}. Não edite.\nconst {nome} = {json.dumps(valor)};\n"
    (RAIZ / caminho).write_text(texto, encoding="utf-8", newline="\n")


[wheel] = (RAIZ / "js/bibliotecas/origem").glob("*.whl")
gravar("js/leitor-embutido.js", "leitor.py", "LEITOR_PY", (RAIZ / "leitor.py").read_text(encoding="utf-8"))
gravar("js/bibliotecas/nmrglue.js", wheel.name, "NMRGLUE_WHL", base64.b64encode(wheel.read_bytes()).decode())

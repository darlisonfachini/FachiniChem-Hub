"""Os arquivos embutidos precisam ser cópia fiel das origens."""

import base64
import json
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def constante(caminho, nome):
    texto = (RAIZ / caminho).read_text(encoding="utf-8")
    return json.loads(re.search(rf"^const {nome} = (.*);$", texto, re.MULTILINE).group(1))


def test_leitor_embutido_igual_ao_leitor_py():
    assert constante("js/leitor-embutido.js", "LEITOR_PY") == (RAIZ / "leitor.py").read_text(encoding="utf-8")


def test_nmrglue_embutido_igual_a_wheel():
    [wheel] = (RAIZ / "js/bibliotecas/origem").glob("*.whl")
    assert base64.b64decode(constante("js/bibliotecas/nmrglue.js", "NMRGLUE_WHL")) == wheel.read_bytes()

"""Baixa a OpenChemLib JS e a prepara para abrir sem servidor.

Rodar (só para trocar de versão): py -3.14 scripts/preparar_openchemlib.py

A biblioteca é publicada como módulo, e o navegador bloqueia módulos em páginas
abertas com dois cliques. O script a converte num arquivo comum, que cria `window.OCL`.
"""
import json
import re
import urllib.request
from pathlib import Path

VERSAO = "9.26.0"
BASE = f"https://cdn.jsdelivr.net/npm/openchemlib@{VERSAO}/"
JS = Path(__file__).resolve().parent.parent / "js"
# Só os dados da geração de confôrmeros e do MMFF94; o resto prevê toxicidade etc.
DADOS_USADOS = ("/resources/cod/", "/resources/forcefield/mmff94/")


def baixar(caminho):
    with urllib.request.urlopen(BASE + caminho, timeout=60) as resposta:
        return resposta.read().decode("utf-8")


def converter(codigo):
    """Troca `export { a as Nome }` por `window.OCL = { Nome: a }`."""
    exportacao = re.search(r"export\{([^}]*)\};?", codigo)
    pares = [item.split(" as ") for item in exportacao[1].split(",")]
    campos = ",".join(f"{nome}:{interno}" for interno, nome in pares)
    corpo = codigo[: exportacao.start()] + f"window.OCL={{{campos}}};" + codigo[exportacao.end():]
    corpo = corpo.replace("import.meta", "({url:document.baseURI})")
    return f"// OpenChemLib JS {VERSAO}, convertida por scripts/preparar_openchemlib.py.\n(()=>{{{corpo}\n}})();\n"


def main():
    dados = json.loads(baixar("dist/resources.json"))
    usados = {k: v for k, v in dados.items() if k.startswith(DADOS_USADOS)}
    arquivos = {
        "openchemlib.js": converter(baixar("dist/openchemlib.js")),
        "openchemlib-dados.js": f"window.OCL.Resources.register({json.dumps(usados, ensure_ascii=False)});\n",
        "openchemlib-LICENSE.txt": baixar("LICENSE"),
    }
    for nome, texto in arquivos.items():
        (JS / nome).write_text(texto, encoding="utf-8", newline="\n")
        print(f"js/{nome}: {len(texto) // 1024} kB")


if __name__ == "__main__":
    main()

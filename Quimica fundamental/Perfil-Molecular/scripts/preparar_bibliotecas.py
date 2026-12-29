"""Baixa as bibliotecas de química e as prepara para abrir sem servidor.

Rodar (só para trocar de versão): py -3.14 scripts/preparar_bibliotecas.py

O navegador bloqueia módulos e arquivos .wasm em páginas abertas com dois cliques.
O script converte os módulos em arquivos comuns e embute o .wasm do RDKit em texto.
"""
import base64
import hashlib
import io
import json
import re
import tarfile
import urllib.request
from pathlib import Path

REGISTRO = "https://registry.npmjs.org"
RDKIT = ("@rdkit/rdkit", "2026.9.3")
OPENCHEMLIB = ("openchemlib", "9.26.0")
INCHI = ("inchi-js", "0.2.0")
TRESDMOL = ("3dmol", "2.5.5")
# Da OpenChemLib, só os dados da geração de confôrmeros e do MMFF94; o resto prevê toxicidade etc.
DADOS_USADOS = ("/resources/cod/", "/resources/forcefield/mmff94/")
DESTINO = Path(__file__).resolve().parent.parent / "js" / "bibliotecas"


def baixar(url):
    with urllib.request.urlopen(url, timeout=120) as resposta:
        return resposta.read()


def abrir_pacote(nome, versao):
    """Baixa o pacote, confere o SHA-512 publicado e devolve uma função que lê seus arquivos."""
    dados = json.loads(baixar(f"{REGISTRO}/{nome}/{versao}"))["dist"]
    pacote = baixar(dados["tarball"])
    esperado = dados["integrity"].removeprefix("sha512-")
    if base64.b64encode(hashlib.sha512(pacote).digest()).decode() != esperado:
        raise SystemExit(f"{nome}: o arquivo baixado não confere com o publicado")
    arquivos = tarfile.open(fileobj=io.BytesIO(pacote))
    return lambda caminho: arquivos.extractfile(f"package/{caminho}").read()


def converter(codigo, variavel, titulo, script="preparar_bibliotecas.py"):
    """Troca `export { a as Nome }` por `window.variavel = { Nome: a }`."""
    exportacao = re.search(r"export\s*\{([^}]*)\};?", codigo)
    pares = [item.split(" as ") for item in exportacao[1].split(",")]
    campos = ",".join(f"{par[-1].strip()}:{par[0].strip()}" for par in pares)
    corpo = codigo[: exportacao.start()] + f"window.{variavel}={{{campos}}};" + codigo[exportacao.end():]
    corpo = corpo.replace("import.meta", "({url:document.baseURI})")
    return f"// {titulo}, convertida por scripts/{script}.\n(()=>{{{corpo}\n}})();\n"


def main():
    rdkit, ocl, inchi, tresdmol = (abrir_pacote(*p) for p in (RDKIT, OPENCHEMLIB, INCHI, TRESDMOL))
    dados = json.loads(ocl("dist/resources.json"))
    dados = {nome: texto for nome, texto in dados.items() if nome.startswith(DADOS_USADOS)}
    wasm = base64.b64encode(rdkit("dist/RDKit_minimal.wasm")).decode()
    arquivos = {
        "rdkit.js": rdkit("dist/RDKit_minimal.js").decode(),
        "rdkit-wasm.js": f'window.RDKIT_WASM="{wasm}";\n',
        "openchemlib.js": converter(ocl("dist/openchemlib.js").decode(), "OCL", f"OpenChemLib JS {OPENCHEMLIB[1]}"),
        "inchi.js": converter(inchi("lib/inchi-js.min.js").decode(), "InChI", f"inchi-js {INCHI[1]}"),
        "openchemlib-dados.js": f"window.OCL.Resources.register({json.dumps(dados, ensure_ascii=False)});\n",
        "3Dmol-min.js": tresdmol("build/3Dmol-min.js").decode(),
        "3Dmol-LICENSE.txt": tresdmol("LICENSE").decode(),
        "openchemlib-LICENSE.txt": ocl("LICENSE").decode(),
        "inchi-LICENSE.txt": inchi("LICENSE").decode(),
    }
    DESTINO.mkdir(parents=True, exist_ok=True)
    for nome, texto in arquivos.items():
        (DESTINO / nome).write_text(texto, encoding="utf-8", newline="\n")
        print(f"{nome}: {len(texto) // 1024} kB")


if __name__ == "__main__":
    main()

"""Embute os arquivos de motor/*.py em js/python-modulos.js, porque a página não pode ler arquivos locais.

Rode na pasta da ferramenta depois de mudar qualquer arquivo de motor/: py ferramentas/juntar_motor.py
"""
import json
import pathlib

pasta = pathlib.Path(__file__).resolve().parent.parent
modulos = {arquivo.name: arquivo.read_text(encoding="utf-8") for arquivo in sorted((pasta / "motor").glob("*.py"))}
aviso = "// Gerado por ferramentas/juntar_motor.py a partir de motor/. Não edite aqui.\n"
texto = aviso + "const PYTHON_MODULOS = " + json.dumps(modulos, ensure_ascii=False, indent=1) + ";\n"
(pasta / "js" / "python-modulos.js").write_text(texto, encoding="utf-8", newline="\n")
print(len(modulos), "arquivos juntados")

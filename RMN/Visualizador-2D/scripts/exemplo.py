"""Monta dados/exemplo.js: os cinco espectros de ibuprofeno do bruker-data-test (cheminfo, licença MIT).

python scripts/exemplo.py <pasta bruker-data-test/data/zipped/ibuprofen/processed>
Fica só o espectro processado, com os parâmetros que o leitor usa.
"""
import base64
import io
import pathlib
import re
import sys
import zipfile

PARAMETROS = {"NUC1", "PULPROG", "SOLVENT", "OFFSET", "SW_p", "SF", "SI", "XDIM", "AXNUC", "BYTORDP", "DTYPP"}
raiz = pathlib.Path(sys.argv[1])
saida = io.BytesIO()
with zipfile.ZipFile(saida, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as novo:
    for nome in ("proton", "carbon", "cosy", "hsqc", "hmbc"):
        with zipfile.ZipFile(raiz / f"{nome}.zip") as z:
            for caminho in sorted(z.namelist()):
                m = re.search(r"/(acqus|acqu2s|pdata/1/(?:procs|proc2s|1r|2rr))$", "/" + caminho)
                if not m:
                    continue
                dados = z.read(caminho)
                if not caminho.endswith(("1r", "2rr")):
                    linhas = re.findall(r"^##\$(\w+)= ?(.*)$", dados.decode("latin1"), re.M)
                    dados = "".join(f"##${n}= {v}\n" for n, v in linhas if n in PARAMETROS).encode("latin1")
                novo.writestr(zipfile.ZipInfo(f"{nome}/{m[1]}", (2026, 1, 1, 0, 0, 0)), dados, zipfile.ZIP_DEFLATED, 9)
texto = base64.b64encode(saida.getvalue()).decode()
destino = pathlib.Path(__file__).resolve().parent.parent / "dados" / "exemplo.js"
destino.write_text(f'// Ibuprofeno, de bruker-data-test (cheminfo, MIT). Gerado por scripts/exemplo.py.\nconst EXEMPLO = "{texto}";\n', encoding="utf-8")
print(len(texto))

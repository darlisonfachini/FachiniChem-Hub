# Uso: python preparar.py <pasta dist do pacote @peterspackman/occjs> <arquivo de saída .js>
# Junta a biblioteca, o .wasm e os dados em um só arquivo .js, comprimidos, para a página abrir com dois cliques.
import base64, gzip, re, sys
from pathlib import Path

dist, saida = Path(sys.argv[1]), Path(sys.argv[2])
codigo = (dist / "occjs.js").read_text(encoding="utf-8")
# O original é um módulo. Um worker comum não aceita `export` nem `import.meta`.
codigo, trocas = re.subn(r"export default createOccModule;.*", "", codigo, flags=re.S)
assert trocas == 1, "o fim do arquivo mudou: confira a versão da biblioteca"
assert "import.meta.url" in codigo
codigo = codigo.replace("import.meta.url", "self.location.href")

def embalar(dados):
    return base64.b64encode(gzip.compress(dados, 9, mtime=0)).decode()

partes = {
    "codigo": codigo.encode(),
    "wasm": (dist / "occjs.wasm").read_bytes(),
    "dados": (dist / "occjs.data").read_bytes(),
}
with saida.open("w", encoding="utf-8", newline="\n") as arquivo:
    arquivo.write("// OCC (@peterspackman/occjs 0.10.1), GPL-3.0-or-later OU LGPL-3.0-or-later. Gerado por preparar.py.\n")
    arquivo.write("const OccDados = {\n")
    for nome, dados in partes.items():
        arquivo.write(f'  {nome}: "{embalar(dados)}",\n')
    arquivo.write("};\n")
print(f"{saida.stat().st_size / 1e6:.1f} MB")

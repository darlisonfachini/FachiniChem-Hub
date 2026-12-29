# Processador Espectral

Página que abre espectros de RMN 1D de ¹H e ¹³C, lista os sinais e escreve o texto para artigo. O espectro não sai do seu computador.

## Como abrir

Abra `index.html` com dois cliques. Na primeira vez é preciso internet, para baixar o Python (Pyodide). Testado no Chrome e no Firefox.

Com a pasta `Hub` no lugar dela, o botão "Abrir com" leva a listagem da aba aberta para a Busca, o Verificador e os Solventes, e o núcleo, a frequência e até dois sinais selecionados para o Conversor. O H provisório não vai.

## O que aceita

- JCAMP-DX (`.dx`, `.jdx`).
- Pasta Bruker ou `.zip` com ela: usa o espectro processado (`1r`) ou, se não houver, o `fid`.
- Só ¹H e ¹³C, em 1D.

Para pastas, use o botão "Abrir pasta Bruker" ou um `.zip`: pasta solta na página não é lida.

## Listar, calibrar e copiar

1. Depois de abrir, escolha "Listar automaticamente" ou "Listar à mão".
2. Revise a tabela. Confirme a referência de H e os sinais marcados com "conferir", que ficam como m até você aceitar a sugestão.
3. Se o solvente (ou o TMS) estiver fora do valor esperado, use "Calibrar pelo solvente". "Voltar à escala do arquivo" desfaz. O δ digitado não muda.
4. Em "Listagem de sinais", escolha o idioma e use "Copiar" ou "Baixar CSV".

## Limites

- Um sinal largo por baixo de outros altera as integrais, e um sinal largo e baixo pode não ser listado.
- A fase automática pode errar no FID de ¹³C.
- Não abre 2D.
- Multiplicidade e J são sugestões: confira no gráfico.

## Testes

- Página: abra `testes/testes.html`, que deve mostrar "0 falhas".
- Python: `pip install -r requirements-testes.txt` e `python -m pytest testes`. Os testes com espectros reais usam a pasta da variável `LEITOR_ESPECTROS` e são pulados sem ela.
- Depois de mudar `leitor.py`, rode `python scripts/embutir.py`.

## `leitor.py` no ShiftLock

```python
from pathlib import Path

import leitor

arquivos = {"espectro.dx": Path("espectro.dx").read_bytes()}
for item in leitor.listar(arquivos):
    if item["motivo"]:  # este não abre
        continue
    espectro = leitor.carregar(arquivos, item["id"])
    for s in leitor.achar_sinais(espectro):
        print(f'{s["delta"]:.2f}', s["rotulo"] or s["mult"], s["j"])
```

`arquivos` é um dicionário de caminho para conteúdo, em bytes. Para uma pasta Bruker, entram os arquivos dela, com o caminho relativo.

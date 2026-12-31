# Voltametria cíclica

Simula o voltamograma de O + e⁻ ⇌ R e diz se o sistema é reversível, quase reversível ou irreversível.

## Como usar

Abra `index.html` com dois cliques e mude os campos: a curva e os valores dos picos mudam na hora. Para ler a corrente em um potencial, digite-o ou clique na curva. O quadro de baixo compara até 5 velocidades de varredura ou constantes k⁰. Os botões baixam os gráficos em SVG e a curva em CSV.

Os campos aceitam LaTeX: `1 \times 10^{-5}`, `1{,}5 \cdot 10^{-3}`, `\frac{1}{2}`, com ou sem `$`. Ao sair do campo, o número passa para a escrita comum, 1 × 10⁻⁵. As formas 1e-5 e 10⁻⁵ também são lidas, mas a página nunca mostra "e-5".

## Limites

- Um elétron, só O na solução no início, eletrodo plano, difusão semi-infinita e o mesmo coeficiente de difusão para O e R.
- Curva ideal: sem corrente capacitiva, queda ôhmica, adsorção nem reações acopladas.
- O critério usado, reversível com ψ ≥ 7 e irreversível com ψ ≤ 0,1, varia entre autores.
- A razão ipa/ipc usa a correção empírica de Nicholson e não aparece em sistema irreversível.
- Em janela maior que cerca de 4 V, o passo da conta passa de 1 mV, e a página avisa.

## Fontes e licenças

- Método: cinética de Butler-Volmer com a semi-integral da corrente e o parâmetro ψ de Nicholson. Não há dados tabelados.
- Letra IBM Plex Sans: licença em `visual/LICENCA-IBM-Plex.txt`.
- Nenhuma biblioteca de JavaScript é usada.

## Testes

Abra `testes/testes.html`. Deve aparecer "35 testes, 0 falhas". Leva alguns segundos.

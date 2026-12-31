# Diagrama de Pourbaix

Mostra, para 15 metais a 25 °C, a espécie mais estável em cada pH e potencial, e se isso significa corrosão, passivação ou imunidade.

Metais: alumínio, cádmio, chumbo, cobalto, cobre, cromo, estanho, ferro, magnésio, manganês, níquel, ouro, prata, titânio e zinco.

## Como usar

Abra `index.html` com dois cliques. Escolha o metal e a atividade das espécies dissolvidas. Depois digite pH e E ou clique no diagrama. O resultado muda na hora. Os botões baixam o diagrama em SVG e as fronteiras em CSV.

## Limites

- O diagrama é termodinâmico: diz o que pode acontecer, não a que velocidade. Passivação não garante que o filme proteja.
- Vale para 25 °C, 1 bar e água sem cloreto, amônia ou carbonato, com sólidos puros e a mesma atividade para todas as espécies dissolvidas.
- O zinco usa o Zn(OH)₂ na forma ε. O Cu(OH)₂ não entra, porque a fonte não traz o valor do sólido. O Pb(OH)₂ também não, porque o valor da NBS destoa muito dos outros.
- Não entram hidretos, espécies com dois ou mais metais em solução, como o dicromato, nem CoO₂ e NiO₂, que só têm estimativas grosseiras.
- Alguns potenciais de cromo, titânio, cobalto e ouro são estimativas da própria fonte; a página avisa nesses metais.

## Fontes e licenças

- Energias livres de formação: NBS Tables of Chemical Thermodynamic Properties, National Institute of Standards and Technology, https://doi.org/10.18434/M32124. Termos de uso: https://www.nist.gov/open/license
- FeOH⁺: log K = −9,43 ± 0,10, de P. L. Brown e C. Ekberg, Hydrolysis of Metal Ions, Wiley, 2016, lido em https://equilibriumdata.github.io/docs/COST/Fe.pdf
- Onde a NBS não traz a espécie, ou difere em mais de 0,3 em log K das compilações críticas, vale a compilação: Brown e Ekberg (2016), Baes e Mesmer (1976), Gamsjäger e outros (2005) e Feitknecht e Schindler (1963), lidos em https://equilibriumdata.github.io/hydrolysis.html, e Bratsch (1989), https://doi.org/10.1063/1.555839. A fonte de cada espécie está em `js/dados.js`.
- Letra IBM Plex Sans: licença em `visual/LICENCA-IBM-Plex.txt`.
- Nenhuma biblioteca de JavaScript é usada.

## Testes

Abra `testes/testes.html`. Deve aparecer "381 testes, 0 falhas".

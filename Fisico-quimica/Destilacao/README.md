# Misturas líquido-vapor e destilação

Mostra a que temperatura uma mistura de dois líquidos ferve, a composição do vapor, o azeótropo e o número de estágios de uma coluna de destilação, pelo método de McCabe-Thiele.

## Como usar

Abra `index.html` com dois cliques. Escolha os dois líquidos e a pressão. O botão "Inverter" troca o líquido 1 pelo 2; na coluna, o líquido 1 é o que sai no destilado. Digite um ponto ou clique nos diagramas. Na parte da coluna, informe as composições, a condição da alimentação e o refluxo. O resultado muda na hora. Os botões baixam os diagramas em SVG e a curva em CSV.

São 112 líquidos e 256 pares com dados. Quando falta algo, a página pede:

- **Par fora da lista:** o azeótropo medido (temperatura, composição e pressão) ou os parâmetros NRTL. Sem eles, dá para usar o modelo ideal, como aproximação.
- **Líquido fora da lista:** escolha "Outro líquido" e informe a massa molar e as constantes de Antoine, ou a temperatura de ebulição e a entalpia de vaporização.

O que você digita fica só na página e some quando ela é fechada.

## Limites

- Dois componentes, vapor ideal e uma fase líquida. Ácidos carboxílicos, como o acético, não entram: o vapor deles se associa em pares e foge do gás ideal.
- Pressão de 50 a 200 kPa. O modelo NRTL foi ajustado a 101,325 kPa; longe disso, é extrapolação. Cada par vai só até onde as pressões de vapor são conhecidas, e a página diz o limite. Em 27 pares, ele fica abaixo de 1 atm.
- Em 31 pares, a curva sai só do azeótropo tabelado, pela equação de van Laar. Longe dele, é uma estimativa: em 22 pares em que deu para comparar com o NRTL, a diferença chegou a 5 °C na ebulição e a 0,10 em y.
- Em alguns pares, como hexano / etanol e água / butan-1-ol, o modelo prevê duas fases líquidas em parte do diagrama. A página avisa e recusa o que ficaria ambíguo.
- A coluna supõe condensador total, vazões molares constantes e estágios ideais. O refervedor conta como um estágio.
- O azeótropo calculado difere um pouco do medido. A página mostra os dois quando há valor da literatura.

## Fontes e licenças

- Pressões de vapor: ajuste próprio, com desvio de até 0,5%, aos valores do CoolProp 8.2.0 (MIT, https://coolprop.org) e das tabelas da biblioteca "chemicals" 1.5.2 (MIT): Perry, McGarry e Poling. A fonte de cada líquido está em `js/dados.js`.
- Parâmetros NRTL: ChemSep, Copyright 2008 Harry Kooijman e Ross Taylor, Artistic License 2.0, em `js/dados-LICENCA-ChemSep.txt`.
- Azeótropos tabelados: compilações Lange e CRC, pela página "Azeotrope tables" da Wikipédia.
- Letra IBM Plex Sans: licença em `visual/LICENCA-IBM-Plex.txt`.
- Nenhuma biblioteca de JavaScript é usada.

## Testes

Abra `testes/testes.html`. Deve aparecer "72 testes, 0 falhas". Leva alguns segundos.

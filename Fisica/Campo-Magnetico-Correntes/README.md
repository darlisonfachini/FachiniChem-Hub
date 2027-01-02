# Campo Magnético de Correntes

Que campo magnético uma corrente cria: Biot-Savart, Ampère, solenoide e força entre fios. Parte do FachiniChem Hub.

## Como usar

Abra `index.html` com dois cliques. Não precisa de internet.

- **Campo em 3D** (abre com a página): até quatro condutores (fio, espira, espira quadrada, solenoide, toroide e bobinas de Helmholtz). A limalha mostra a direção de B, e a cor, a intensidade. A sonda mede, no palco ou no gráfico. "Pedacinhos" mostra a soma de Biot-Savart, e "Esticar uma espira", na ficha do solenoide, vai de uma volta a muitas.
- **Lei de Ampère:** fios que furam a tela e uma curva que se amassa como um elástico. As duas barras do medidor, a soma de B·dl e a corrente de dentro, ficam sempre iguais.
- **Força entre fios:** duas correntes paralelas, a força por metro e a antiga definição do ampere.

Os valores aceitam vírgula e prefixo: `2,5`, `300 m`, `4 k`. As teclas estão no quadro Ajuda da página.

**Arquivos:** imagem do palco em 2× e CSV de cada modo.

## Limites

- Correntes constantes, no vácuo. Corrente de −10 000 a 10 000 A; tamanhos de 1 mm a 100 m; até 400 voltas.
- Cada condutor é uma linha fina: em cima do metal, a página avisa que o modelo não vale.
- A curva que corta um fio grosso dá um valor aproximado, com 200 fios finos no lugar dele.
- A limalha, a corrente em bolinhas e a curvatura dos fios são ilustrativas.
- Sem WebGL, o palco em 3D vira um desenho em canvas, com os mesmos números.

## Testes

Abra `testes/testes.html`: deve mostrar 0 falhas.

## Fontes e licenças

- Constantes e razão giromagnética do próton: CODATA 2022.
- Definição antiga do ampere: BIPM, válida até a revisão do SI de 2019.
- Three.js 0.188.0, licença MIT, em `js/bibliotecas/`.
- Fonte IBM Plex Sans, licença SIL Open Font License 1.1, em `visual/`.

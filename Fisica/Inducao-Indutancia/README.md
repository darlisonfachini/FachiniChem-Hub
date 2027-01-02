# Indução e Indutância

Por que apareceu tensão em um fio, e para que lado vai a corrente: Faraday, Lenz, gerador, bobinas e o sinal de RMN. Parte do FachiniChem Hub.

## Como usar

Abra `index.html` com dois cliques. Não precisa de internet.

- **Ímã e bobina** (abre com a página): pegue o ímã e sacuda. O osciloscópio mostra o fluxo e a tensão na hora.
- **Barra em trilhos:** velocidade constante, puxada por uma força ou solta depois de um empurrão, com o balanço de energia.
- **Gerador:** uma espira que gira, com dois anéis ou um anel cortado, ligada a uma lâmpada.
- **Fluxo escrito:** escreva Φ(t) ou desenhe-o em papel quadriculado. A página dá a derivada e a tensão.
- **Duas bobinas:** indutância mútua e própria, energia e, com ferro no meio, um transformador ideal.
- **Sinal de RMN:** a magnetização que gira dentro da bobina, o FID e o espectro.

O cursor do osciloscópio volta no tempo, e a cena acompanha. Os valores aceitam vírgula e prefixo: `2,5`, `300 m`, `4 k`. As teclas estão no quadro Ajuda da página.

**Arquivos:** imagem do palco em 2× e CSV de cada experimento.

## Limites

- O ímã é um dipolo no eixo da bobina. Dentro do ímã, a conta é só um modelo. O freio da corrente é desprezado.
- A mútua é a de duas espiras, vezes N₁N₂. Para bobinas compridas ou próximas, a Conta mostra a diferença.
- O transformador é ideal.
- O fluxo escrito aceita `t`, `π`, `e`, `sen`, `cos`, `tan`, `exp`, `ln`, `raiz` e `abs`. A página recusa uma oscilação depressa demais para o intervalo.
- No sinal de RMN, Δν vai de −2000 a 2000 Hz, e o retorno da magnetização (T₁) não aparece.
- Sem WebGL, as cenas em 3D viram um desenho em canvas, com os mesmos números.

## Testes

Abra `testes/testes.html`: deve mostrar 0 falhas.

## Fontes e licenças

- μ₀ e razão giromagnética do próton: CODATA 2022.
- Indutância mútua de dois anéis: fórmula de Maxwell. Indutância do solenoide: folha de corrente, de Lorenz.
- Three.js 0.188.0, licença MIT, em `js/bibliotecas/`.
- Fonte IBM Plex Sans, licença SIL Open Font License 1.1, em `visual/`.

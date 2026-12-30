# FachiniChem Hub

Página inicial que reúne ferramentas de química fundamental e RMN.

Para usar, abra `index.html` com dois cliques. As ferramentas ficam ao lado da pasta `Hub`, dentro da pasta do quadro delas.

## Acrescentar uma ferramenta

A página mostra um quadro por área. Ao clicar, o quadro se abre em uma árvore com uma janela viva por ferramenta. A árvore está em `js/arvore.js`, e as animações, em `js/cenas.js`. O fundo de grafeno, que ondula devagar, está em `js/grafeno.js`. O botão "Ligar animações" / "Desligar animações" fica em `js/movimento.js`: de início vale o que o sistema da pessoa pede, e a escolha dela fica guardada. Desligadas, só a janela sob o mouse se mexe.

Em `js/ferramentas.js`, copie um bloco de `FERRAMENTAS` e troque o nome, a área, o resumo, o endereço e a figura. O bloco aparece sozinho na árvore. Em `tambem` vão outras palavras que a busca aceita. Sem o endereço, ele aparece como "Em breve". A animação da janela é uma função em `js/cenas.js`, com o mesmo nome da ferramenta; sem ela, a janela mostra a figura parada. Cabem até 10 ferramentas em volta do quadro; com mais, ou em telas pequenas, a árvore fica na vertical.

Os quadros ficam em `AREAS`, no mesmo arquivo. Um quadro com `endereco`, como a Tabela Periódica, abre a ferramenta direto, sem árvore. O desenho que segue o mouse em cada quadro fica em `js/inicio.js`; um quadro novo, sem desenho lá, mostra a `figura` dele.

Se a ferramenta receber algo de outra, preencha também `comMolecula` (molécula), `comSinais` (listagem de sinais) ou `comConversao` (núcleo e frequência): ela entra no botão "Abrir com" de todas. O que fazer na ferramenta está em `ferramentas/LEIA.md`.

## Mudar o visual

As cores ficam em `estilo/entrada.css`. Depois de mudar esse arquivo ou usar classes novas, gere o estilo de novo (precisa do Node.js):

```
npm install
npm run estilo
```

## Testes

`npm run testes` (precisa do Playwright).

## Créditos

daisyUI e Tailwind CSS (MIT). RDKit (BSD), que desenhou a vanilina e calculou a geometria 3D da cafeína. Fonte IBM Plex Sans (OFL). A lista completa, com as ferramentas, está em `creditos.html`; ao acrescentar uma ferramenta, atualize essa página. Logo do LaCiQ usada com autorização do laboratório.

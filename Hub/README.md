# FachiniChem Hub

Página inicial que reúne ferramentas de química fundamental e RMN.

Para usar, abra `index.html` com dois cliques. As ferramentas ficam ao lado da pasta `Hub`, dentro da pasta do quadro delas.

## Acrescentar uma ferramenta

A página mostra um quadro por área. Ao clicar, o quadro se abre em uma árvore com as ferramentas.

Em `js/ferramentas.js`, copie um bloco de `FERRAMENTAS` e troque o nome, a área, o resumo, o endereço e a figura. O bloco aparece sozinho na árvore. Sem o endereço, ele aparece como "Em breve". Cabem até 10 ferramentas em volta do quadro; com mais, ou em telas pequenas, a árvore fica na vertical.

Os quadros ficam em `AREAS`, no mesmo arquivo. Um quadro com `endereco`, como a Tabela Periódica, abre a ferramenta direto, sem árvore.

Se a ferramenta receber algo de outra, preencha também `comMolecula` (molécula), `comSinais` (listagem de sinais) ou `comConversao` (núcleo e frequência): ela entra no botão "Abrir com" de todas. O que fazer na ferramenta está em `ferramentas/LEIA.md`.

## Mudar o visual

As cores ficam em `estilo/entrada.css`. Depois de mudar esse arquivo ou usar classes novas, gere o estilo de novo (precisa do Node.js):

```
npm install
npm run estilo
```

## Créditos

daisyUI e Tailwind CSS (MIT). SmilesDrawer (MIT), que desenhou a cafeína. RDKit (BSD), que desenhou a vanilina. Fonte Geist (OFL). Logo do Python: marca da Python Software Foundation. Robozinho: inspirado no mascote do Claude Code, da Anthropic. A lista completa, com as ferramentas, está em `creditos.html`; ao acrescentar uma ferramenta, atualize essa página. Logo do LaCiQ usada com autorização do laboratório.

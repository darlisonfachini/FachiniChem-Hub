# Simulador de ¹H

Desenha o espectro de RMN de ¹H de uma molécula, ou de sinais com δ e J digitados. Faz parte do FachiniChem Hub.

Para usar, abra `index.html` com dois cliques. O cálculo roda no navegador, sem internet. A molécula pode ser escrita como nome, SMILES, InChI, InChIKey ou número CAS, ou vir de um arquivo MOL colado ou arrastado. Só nome, CAS e InChIKey precisam de internet: eles vão ao OPSIN e ao PubChem. Com a pasta `Hub` no lugar dela, aparece também o botão "Abrir com".

## O que o cálculo faz

- A forma dos sinais vem do cálculo quântico do sistema de spins, com acoplamento forte. O efeito telhado e os sistemas AB, ABX e AA′XX′ saem certos. Com mais de 10 núcleos acoplados entre si, o cálculo é aproximado, e a página avisa.
- O δ de cada H é a mediana dos H com a mesma vizinhança no nmrshiftdb2, até 4 ligações de distância. O erro médio é de 0,26 ppm em H ligado a carbono e de 1,3 ppm em OH, NH e SH (validação cruzada com 16.804 moléculas).
- Os J da molécula são valores típicos, com a fonte de cada um em `js/previsao.js`. Os que não têm fonte ou dependem da conformação aparecem como "incerto".

## Limites

- Os δ não dependem do solvente escolhido, porque a base mistura solventes.
- Não há acoplamento com ¹⁹F, ³¹P nem deutério.
- H axiais e equatoriais, e os dois H de um CH₂ perto de um estereocentro, saem com o mesmo δ.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `js/spins.js` | cálculo quântico |
| `js/ambiente.js`, `js/deslocamento.js` | vizinhança do átomo e busca do δ na tabela |
| `js/previsao.js` | do SMILES aos núcleos, com δ e J |
| `js/molecula.js`, `js/sinais.js` | sinais previstos e sinais digitados |
| `js/grafico.js`, `js/estrutura.js` | desenho do espectro e da molécula |
| `js/saida.js`, `js/painel-saida.js` | texto, CSV, JCAMP-DX e imagens |
| `js/tela.js`, `js/aba-molecula.js`, `js/pagina.js` | a página |
| `busca/` | pesquisa de molécula, igual em todas as ferramentas; o original fica no Hub |
| `dados/deslocamentos.js` | tabela de δ, gerada por `scripts/gerar_deslocamentos.js` |

## Testes

- `node testes/rodar.js`, ou `testes/testes.html` no navegador.
- `python testes/pagina.py chrome` ou `firefox`: usa a página como uma pessoa (precisa de selenium).
- `python testes/processador.py <pasta do Processador Espectral>`: abre lá o JCAMP-DX gerado aqui.

## Licenças de terceiros

- OpenChemLib (BSD), em `js/bibliotecas`.
- inchi-js (licença em `busca/inchi-LICENSE.txt`).
- `dados/deslocamentos.js` deriva do nmrshiftdb2 e tem licença própria: veja `dados/LICENCA.txt`.
- Fonte IBM Plex Sans (OFL), em `visual`.

# Circuitos Elétricos

Você desenha um circuito; a página reconhece, resolve e explica. Parte do FachiniChem Hub.

## Como usar

Abra `index.html` com dois cliques. Não precisa de internet.

- **Desenhar:** escolha uma caixinha e arraste de um ponto a outro da grade. Clique em uma peça para mudar o valor. Arraste pontas, nós, símbolos e terminais. Com uma caixinha escolhida, um clique em cima de outra peça troca uma pela outra. Um clique com a rodinha do mouse enquadra o circuito.
- **Sem modos:** a conta segue o desenho. Sem fonte, o equivalente entre A e B; com fonte, também as correntes, em equilíbrio, no tempo ou em corrente alternada. Quando há duas vistas, um botão embaixo do desenho troca de uma para a outra.
- **Equivalente:** o valor entre A e B, exato. Os selos mostram o que a página reconheceu: simetria, ponte equilibrada, série e paralelo, rede sem fim. "Dobrar o circuito" junta os nós iguais, e o filme mostra a redução passo a passo.
- **Rede sem fim:** desenhe duas células iguais ou mais e ponha a peça ∞ no fim. O exemplo "Malha infinita" mede entre dois nós de uma malha quadrada, triangular ou hexagonal.
- **Correntes e tensões:** correntes, tensões e potências pelas leis de Kirchhoff, com as equações dos nós e das malhas.
- **No tempo:** carga e descarga, RL e RLC, a partir da chave que muda em t = 0.
- **Corrente alternada:** impedância, fasores, potências e a varredura de frequência, com a ressonância.
- **Teclado:** a lista de atalhos está no quadro Ajuda da página.
- **Arquivos:** salvar e abrir o circuito, imagem do palco em 2× e CSV dos gráficos.

Os valores aceitam vírgula, prefixo e letra: `4,7k`, `10 µF`, `2R`, `R/3`.

## Limites

- As peças são ideais: fios sem resistência, medidores que não mudam o circuito, lâmpada de resistência fixa.
- O equivalente vale para um tipo de peça por vez: só resistores, só capacitores ou só indutores.
- A impedância e os fasores valem para uma frequência por vez. Fontes de frequências diferentes, ou contínua com alternada, aparecem só no tempo.
- A malha infinita mede até 12 passos.
- Os limites de peças e nós aparecem na página quando são alcançados.

## Testes

Abra `testes/testes.html`: deve mostrar 0 falhas.

## Fontes e licenças

- Teoria: leis de Kirchhoff, análise nodal modificada, regra do trapézio e fasores, como em um curso usual de Física 3.
- Fonte IBM Plex Sans, licença SIL Open Font License 1.1, em `visual/LICENCA-IBM-Plex.txt`.
- Nenhuma outra biblioteca.

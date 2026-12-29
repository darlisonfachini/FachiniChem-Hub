# Quanto um sinal aponta um composto só

Medido em 28/12/2026 com os 127 compostos da tabela, em CDCl₃. Cada composto foi procurado com um ou dois dos seus próprios sinais, na tolerância padrão (0,03 ppm em ¹H e 0,2 ppm em ¹³C). A tabela mostra em que parte dos casos sobra um composto só, sem contradição de multiplicidade.

| Lista | Um sinal | Dois sinais |
|---|---|---|
| ¹H, só δ | 4% | 40% |
| ¹H, com multiplicidade | 7% | 51% |
| ¹³C | 24% | 87% |

Um sinal de ¹H sozinho quase nunca decide. Por isso a página só diz "combina bem" com dois sinais ou mais, todos achados.

## Misturas simuladas

`node testes/medir/misturas.js`: 300 misturas por solvente e núcleo, cada uma com três compostos da tabela e cinco sinais de um "produto" sorteado, com erro de leitura de 0,008 ppm em ¹H e 0,05 ppm em ¹³C. Em CDCl₃, DMSO-d₆, D₂O e CD₃OD:

- dos 7.200 compostos postos nas misturas, só um ficou entre os pouco prováveis e nenhum sumiu;
- em ¹H, apareceram também de 1,2 a 1,8 compostos por mistura com "combina bem" sem estar nela; em ¹³C, 0,3 a 0,4. Em CDCl₃, são quase sempre parecidos com os verdadeiros: heptano, hexano, pentano e graxa, PEG, glimas.

"Combina bem" quer dizer que os sinais estão lá, não que o composto está.

## Espectros reais de outra fonte

`testes/medir/reais.py` e `reais.js`: 191 listas de sinais do nmrshiftdb2 (medidas por outros laboratórios, sem multiplicidade) de compostos que estão na tabela, uma lista por vez.

| Lista | Tolerância | Listas | Entre os prováveis | Em primeiro |
|---|---|---|---|---|
| ¹H | 0,03 | 129 | 112 | 101 |
| ¹H | 0,06 | 129 | 118 | 100 |
| ¹³C | 0,2 | 62 | 27 | 24 |
| ¹³C | 0,4 | 62 | 38 | 37 |

Em ¹³C, a maior parte das falhas é diferença de 0,3 a 0,6 ppm entre laboratórios ou, em D₂O, outra referência: com a opção "TSP em 0,00", 7 das 14 listas em D₂O passam a dar o composto certo em primeiro lugar. Por isso a página oferece dobrar a tolerância quando não acha candidato.

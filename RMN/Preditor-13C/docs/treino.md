# Treino da rede de ¹³C (28/12/2026)

Base: `nmrshiftdb2withsignals.sd`, do SourceForge. Foram usados 33.187 registros de 32.384 moléculas distintas, com 360.205 carbonos. Ficaram de fora 181 espectros calculados.

Validação em 5 partes, com 45 épocas. Cada molécula foi prevista por uma rede que não a conhecia; estereoisômeros contam como a mesma molécula.

| Medida | Critério | Resultado |
|---|---|---|
| Erro médio | até 1,50 ppm | 1,37 ppm |
| Erro mediano | até 0,80 ppm | 0,69 ppm |
| Carbonos dentro da faixa provável | 88% a 92% | 90,0% |

Em 9 de cada 10 carbonos o erro fica abaixo de 3,2 ppm. O erro médio de cada parte foi de 1,34 a 1,41 ppm.

A incerteza que a rede informa separa bem os casos. Do décimo de carbonos mais seguro ao menos seguro, o erro médio vai de 0,36 a 3,13 ppm.

| Décimo | Desvio até | Erro médio (ppm) |
|---|---|---|
| 1 | 0,386 | 0,36 |
| 2 | 0,535 | 0,59 |
| 3 | 0,652 | 0,75 |
| 4 | 0,768 | 0,94 |
| 5 | 0,895 | 1,12 |
| 6 | 1,034 | 1,29 |
| 7 | 1,207 | 1,53 |
| 8 | 1,454 | 1,82 |
| 9 | 1,895 | 2,20 |
| 10 | 54,598 | 3,13 |

A rede de `dados/rede.js` foi treinada depois com todas as moléculas. O erro publicado é sempre o da validação.

## Repetir

    node treino/gerar_vizinhancas.js nmrshiftdb2withsignals.sd
    node treino/extrair.js nmrshiftdb2withsignals.sd
    python treino/treinar.py --parte 0      (e também 1, 2, 3 e 4)
    python treino/treinar.py --resumo
    python treino/treinar.py --final
    python treino/exportar.py
    node testes/rodar.js

Precisa de Python 3.12 ou mais novo, com `torch` e `numpy`, e de Node.js. As 5 partes e a rede final, rodadas juntas em 4 processadores, levaram 31 minutos.

# Medidas

Feitas em 29/12/2026 com o motor da página, no Node (`testes/medir/medir.js`).

Cada pergunta é um espectro sorteado do NMRexp, de uma molécula que tem outro artigo. Durante a busca saem da base todos os espectros daquela molécula no mesmo artigo e as cópias da mesma lista em outros artigos. A resposta certa é a mesma molécula, sem contar a estereoquímica. Quando só havia cópias, não sobra resposta certa na base, e a pergunta não entra na conta.

| Pergunta | Espectros | Em 1º | Entre as 5 primeiras | Fora da conta |
|---|---|---|---|---|
| ¹³C | 552 | 89,7% (86,9 a 91,9) | 95,7% | 48 |
| ¹³C e a fórmula | 109 | 99,1% (95,0 a 99,8) | 100% | 11 |
| ¹³C do nmrshiftdb2 | 119 | 86,6% (79,3 a 91,6) | 90,8% | 1 |
| ¹H com integral | 390 | 70,0% (65,3 a 74,3) | 84,9% | 40 |
| ¹H só com os δ | 89 | 53,9% (43,6 a 63,9) | 66,3% | 11 |
| ¹³C e ¹H | 111 | 86,5% (78,9 a 91,6) | 92,8% | 9 |

Entre parênteses, o intervalo de 95%. Juntar o ¹H ao ¹³C não mostrou ganho: a diferença está dentro do acaso.

## Os níveis dos cartões

| Nível | Nota |
|---|---|
| Quase idêntico | até 0,05 |
| Parecido | até 0,20 |
| Distante | acima de 0,20 |

Com ¹³C, o 1º lugar foi "Quase idêntico" em 410 dos 552 casos, e em 395 deles (96%) era a molécula certa. Tirando a molécula certa da lista, ainda haveria um "Quase idêntico" errado em 29 dos 552 casos (5%). Com ¹H esses números são 183 de 216 (85%) e 55 de 390 (14%).

## O que as medidas não dizem

- Só entram moléculas publicadas mais de uma vez, que são mais comuns que a média.
- Os espectros vêm de artigos, já interpretados. Um espectro com impurezas ou sinais faltando acerta menos.
- Uma cópia com um δ arredondado de outro jeito não é reconhecida como cópia, e pode ajudar um pouco o resultado.

## A base

- NMRexp: 1.206.074 moléculas, 73.883 artigos. nmrshiftdb2: 38.706 moléculas.
- Saíram 22.124 espectros de ¹³C (1,9%) longe do previsto pela rede do Preditor de ¹³C para a estrutura, com o ¹H do mesmo artigo. Em um teste com estruturas trocadas de propósito pela vizinha na lista, esse corte pega 44% das trocas: a base ainda tem estruturas erradas.
- Saíram também as listas com sinais ou H de menos ou de mais para a estrutura.

## Como repetir

    node testes/medir/medir.js c 360 0 4      (e partes 1, 2 e 3)
    SEMENTE=777 node testes/medir/medir.js c 240 0 4
    node testes/medir/resumo.js

As sementes: ¹³C, 20261229 e 777; ¹H, 20261229, 777 e 5551; as outras, 20261229.

# Medidas do veredito e da classificação (28/12/2026, repetidas depois da revisão)

Espectros reais do nmrshiftdb2, de 1.529 moléculas que as previsões não conheciam: a rede de ¹³C foi treinada sem elas e a tabela de ¹H foi refeita sem elas. Cada espectro foi comparado com a estrutura certa e com todos os isômeros de posição que a página monta (11.147 no total). O motor é o da página.

| Sinais | Moléculas | Isômeros que recebem "não combina" | Isômeros que recebem "combina" | Certa em 1º | Certa em 1º ou praticamente empatada |
|---|---|---|---|---|---|
| ¹³C | 1.529 | 34% | 31% | 88,4% | 95,4% |
| ¹³C com CH₃, CH₂, CH e C marcados | 1.529 | 49% | 15% | 92,8% | 97,8% |
| ¹H sem integral | 736 | 11% | 66% | 56,7% | 91,9% |
| ¹H com integral | 736 | 13% | 48% | 57,1% | 88,7% |
| ¹³C e ¹H com integral | 736 | 35% | 23% | 90,0% | 95,3% |
| ¹³C marcado e ¹H com integral | 736 | 47% | 13% | 93,1% | 97,3% |

Os cortes deixam 80% das estruturas certas em "combina" e 95% fora de "não combina".

**O critério do plano era 90% em 1º lugar só com ¹³C, e o resultado foi 88,4%.** O estudo antes do código dava 93%, mas comparava com 8 isômeros no máximo e com sinais em duas casas. Outros 35 ajustes da conta foram testados em metade de 1.063 moléculas; o melhor deu 90,1% na outra metade, contra 88,7% do que estava em uso. A diferença está dentro do acaso, e ele puniria mais um sinal que falta ou sobra, então não foi adotado.

A primeira medida dava 88,7%. Ela contava 30 moléculas duas vezes por engano (eram 1.499 diferentes; sem a repetição, 88,6%) e usava outra lista de isômeros: a revisão tirou os que não eram de posição, como o aldeído montado a partir de um ácido, e incluiu os que saem de um N aromático. A diferença para 88,4% está dentro do acaso.

Não foram medidos: multiplicidade e J do ¹H, espectros com impureza e o efeito do solvente.

## Repetir

    python testes/medir/preparar.py net.pt moleculas.json saida
    node testes/medir/casos.js nmrshiftdb2withsignals.sd saida
    node testes/medir/medir.js saida 1530 0 4      (e também 1 4, 2 4 e 3 4, em paralelo)
    node testes/medir/medir.js saida resumo gravar

Apague os `fatia*.json` antigos de `saida` antes de medir: o resumo junta todos os que achar.

`net.pt` é a rede do estudo do Preditor de ¹³C, treinada sem a parte 0, e `moleculas.json` sai de `treino/extrair.js` do Preditor.

# Verificador de Estrutura

Diz se uma estrutura combina com os sinais de ¹H e ¹³C medidos e se um isômero de posição explicaria melhor o espectro. Abre com dois cliques em `index.html` e funciona sem internet; só a busca por nome, CAS e InChIKey usa a rede (OPSIN e PubChem).

- **Previsões:** rede de ¹³C do Preditor de ¹³C e tabela de ¹H do Simulador de ¹H, feitas com o nmrshiftdb2.
- **Conta:** cada sinal medido é ligado a um previsto pelo menor custo, e cada diferença é pesada pela incerteza daquele átomo.
- **Acerto:** só com ¹³C, a estrutura certa ficou em 1º lugar em 88% dos testes. Detalhes em `docs/medidas.md`.
- **Abrir com:** com a pasta `Hub` no lugar dela, recebe a molécula e os sinais de outra ferramenta e envia os dela.
- **Limites:** não lê estereoquímica, solvente, multiplicidade nem J. Combinar não prova a estrutura.

## Testes

    node testes/rodar.js
    python testes/pagina.py chrome|firefox

## Licença

O programa tem licença MIT (`LICENSE`). Os arquivos de `dados/`, `js/bibliotecas/`, `busca/inchi.js` e as fontes têm licenças próprias (`dados/LICENCA.txt`).

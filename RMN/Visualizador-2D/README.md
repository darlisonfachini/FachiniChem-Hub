# Visualizador de RMN 2D

Abre espectros 2D (COSY, HSQC, HMBC, NOESY e outros), mostra o mapa de contornos e monta a lista de correlações. Abre com dois cliques em `index.html` e funciona sem internet: o espectro não sai do computador.

- **Entrada:** pasta Bruker ou `.zip` dela, `.dx` e `.jdx`. Abre o espectro processado; sem ele, processa o FID (módulo, States, States-TPPI e eco-antieco) com fase automática e ajuste à mão.
- **Mapa:** vários espectros sobrepostos, cada um com o seu nível mínimo, e o 1D de ¹H e ¹³C ao redor.
- **Correlações:** automáticas acima do nível do mapa, mais as marcadas à mão. No HMBC, com o HSQC aberto junto, indica o ¹J que escapou do filtro. No HSQC editado, separa CH₂ de CH e CH₃ depois que você diz o sinal.
- **Saída:** texto em português ou inglês, CSV e imagem PNG.
- **Abrir com:** com a pasta `Hub` no lugar dela, leva os δ de ¹H e ¹³C das correlações para os Solventes, e a correlação escolhida para o Conversor.
- **Limites:** não abre FID com amostragem não uniforme (NUS), DOSY e outros pseudo-2D, nem FID que não seja da Bruker. A lista automática precisa de conferência: espectros com riscos ou ondulação trazem sinais falsos. Medidas em `docs/medidas.md`.

## Testes

    node testes/rodar.js
    python testes/pagina.py chrome|firefox

`testes/testes.html` roda os mesmos testes no navegador.

## Licença

O programa tem licença MIT (`LICENSE`). O exemplo de ibuprofeno vem do pacote bruker-data-test (cheminfo, MIT; `dados/LICENCA.txt`) e as fontes têm licença própria (`visual/LICENCA-IBM-Plex.txt`).

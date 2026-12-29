# Medidas

Feitas em 2026-12-29 com os espectros públicos dos pacotes npm `bruker-data-test` e `jcamp-data-test` (cheminfo, MIT). Eles não estão neste repositório, menos o ibuprofeno do exemplo.

## FID processado aqui e espectro do TopSpin

Correlação entre os dois mapas, ponto a ponto (1 é igual).

| Espectro | Modo | Correlação |
| --- | --- | --- |
| Ciclosporina, COSY | módulo | 0,88 |
| Ciclosporina, HMBC | módulo | 0,81 |
| Ciclosporina, HSQC | eco-antieco | 0,88 |
| Citisina, COSY | módulo | 0,88 |
| Citisina, HMBC | módulo | 0,91 |
| Citisina, HMQC | módulo | 0,96 |
| Citisina, HSQC | eco-antieco | 0,87 |
| Citisina, NOESY | States-TPPI | 0,84, com o sinal invertido |

O modo States só foi conferido com um FID calculado (`testes/testes.js`).

## Lista automática, nível mínimo de 3%

| Espectro | Resultado |
| --- | --- |
| Ibuprofeno, HSQC | 7 de 7, sem falsos |
| Ibuprofeno, COSY | 4 certas e 1 a mais |
| Indometacina, HSQC | 8 de 8, mais o DMSO |
| Citisina, HSQC | 11 plausíveis e 2 a mais |
| Rutina, HSQC | muitos falsos: o espectro tem ondulação forte |

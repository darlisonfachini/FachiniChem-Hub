# Termoquímica de reações

Abra `index.html` com dois cliques e pressione **Calcular**. Para testar outra reação, substitua o exemplo por `CH4(g) + 2 O2(g) -> CO2(g) + 2 H2O(l)`. A lista **Espécies disponíveis** traz as 63 combinações de fórmula e fase. Use a grafia do catálogo, inclusive maiúsculas. Aceita índices como H₂ e H2, setas →, -> ou =.

## Limites

Até 500 caracteres. Coeficientes positivos de 0,000001 a 1000000 com até seis casas decimais, ponto ou vírgula. A equação deve estar balanceada. Só entram gases no estado padrão ideal e fases condensadas puras. Sem íons, soluções, escolha de polimorfos ou identificação automática de isômeros. A conta roda localmente sem consultas externas.

A 298,15 K e p° = 1 bar, as somas de produtos menos reagentes usam ΔfH°, S° e ΔfG° ponderados pelos coeficientes. As variações são por mol da reação escrita. K é adimensional e usa atividades. Dobrar a equação dobra as variações e eleva K ao quadrado. O cálculo usa ln K = −1000 ΔG°/(RT) com ΔG° em kJ/mol e converte o logaritmo em mantissa e expoente para manter K legível. A precisão exibida não representa incerteza experimental.

## Origem e direitos

- [NIST, The NBS Tables of Chemical Thermodynamic Properties](https://data.nist.gov/od/id/mds2-2124), [planilha](https://data.nist.gov/od/ds/mds2-2124/NBS_Tables%20Library.xlsx), [licença de dados NIST](https://www.nist.gov/open/license). Recorte feito em 30/12/2026 com identificação da linha em `js/dados.js`. Colunas H, K e I para h, s e g. Estado cristalino cr indicado por s. Dados fornecidos sem garantia. Apenas o recorte integra a página.
- R = 8,314462618 J/(mol·K), CODATA 2022, constante física. Conversão de temperatura pelo deslocamento de 273,15 K.
- Tema do FachiniChem Hub e IBM Plex Sans sob SIL Open Font License, incluída em `visual/LICENCA-IBM-Plex.txt`.

Abra `testes/testes.html` para repetir as verificações. Resultado esperado de 95 testes, 0 falhas.

## Modo automático

Selecione **Automático**, informe os dois lados com fases e pressione **Sugerir etapas**. Exemplo — CH4(g) + O2(g) -> CO2(g) + H2O(l). Confira a proposta e pressione **Calcular**. Sem coeficientes, a proporção deve ser única e positiva. Qualquer coeficiente informado fixa a escala e os omitidos passam a valer 1. Remova repetições antes de sugerir. A página não prevê produtos nem mecanismos. Os dados de formação são somente para leitura. Edite a entrada para gerar outra proposta.

Catálogo local de 63 espécies e fases. [NBS/NIST](https://data.nist.gov/od/id/mds2-2124), [licença de dados NIST](https://www.nist.gov/open/license). Recorte ampliado em 30/12/2026 com grafite C(s), enxofre rômbico S(s) e cálcio α Ca(s), linhas 1639, 507 e 9185. Consulte a linha de origem de cada valor em js/dados.js. Balanceamento adaptado de Reacoes-Quimicas/js/balanceia.js.

## Ampliação de 31/12/2026

- Catálogo de 1871 espécies e fases da NBS e 29 compostos orgânicos de três ou mais carbonos do ATcT, estes só com ΔfH°. Procure pela fórmula ou pelo nome, em português para os mais comuns.
- **Minhas espécies**: se faltar uma, informe fórmula, fase e valores. Eles valem só na página aberta.
- As equações aceitam `\ce{}`, índices em LaTeX, frações como 1/2 e ½, as setas ->, -->, =>, ⇌, <=> e <->, e hidratos como CuSO4·5H2O. A forma cristalina vai junto da fase: C(s, diamante).
- Íons e espécies em água continuam recusados.
- Temperatura de 200 a 1000 K. A 298,15 K vale o ΔfG° da tabela. Em outra, ΔG° = ΔH° − TΔS°, com ΔH° e ΔS° de 25 °C tratados como constantes. A página avisa quando os dados da lista indicam que uma espécie já teria mudado de fase, mas não conhece todas as transições.

- 35 reações prontas. Quando falta S° ou ΔfG°, a página calcula só o ΔH°.
- K aparece com três algarismos: 0,1 kJ/mol em ΔG° muda K em 4%.

Dados novos: planilha da NBS, com a linha de cada valor em js/mais-dados.js, e [Active Thermochemical Tables (ATcT) 1.112](https://atct.anl.gov), Argonne National Laboratory, lidas na transcrição da biblioteca [chemicals](https://github.com/CalebBell/chemicals) (MIT), porque a página do ATcT não permitiu conferir cada valor. As massas molares das fórmulas foram conferidas com as da planilha. Quatro fórmulas com erro de digitação na planilha foram corrigidas. Doze linhas ficaram de fora: duas com SO₂ de fórmula duvidosa e dez em que ΔG° não fecha com ΔH° − TΔS° em 4 kJ/mol.

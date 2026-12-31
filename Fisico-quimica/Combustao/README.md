# Combustão e combustíveis

Abra index.html com dois cliques. Escolha um dos 66 combustíveis, informe a massa em g ou kg e pressione Calcular. A página usa somente arquivos locais e não transmite nem guarda entradas. Aceita ponto ou vírgula decimal e exemplos como 1e-3 e 2 × 10^3. A faixa numérica implementada vai de 10⁻¹² a 10¹² kg, inclusive.

## Interpretação

A combustão é completa, com combustível puro, seco e oxigênio suficiente. Reagentes e produtos estão a 25 °C e 1 bar. Para um mol com x átomos de carbono, y de hidrogênio e z de oxigênio, consomem-se x + y/4 − z/2 mol de O₂. Formam-se x mol de CO₂ e y/2 mol de água.

A entalpia de combustão é a diferença entre as somas das entalpias de formação de produtos e reagentes, ponderadas pelos coeficientes. Seu oposto, em kJ/mol, dividido pela massa molar em g/mol fornece o poder calorífico em MJ/kg. A água líquida corresponde ao PCS e o vapor ao PCI. Multiplicar pela massa em kg fornece a energia liberada em MJ.

A massa de CO₂ inclui o oxigênio incorporado. O gráfico divide os gramas emitidos pela energia em MJ de PCI. O hidrogênio emite zero CO₂ diretamente. Não se estimam emissões de produção e transporte, calor útil, combustão incompleta, umidade ou misturas como gasolina e GLP.

## Dados e licenças

[NIST, The NBS Tables of Chemical Thermodynamic Properties](https://data.nist.gov/od/id/mds2-2124), [planilha](https://data.nist.gov/od/ds/mds2-2124/NBS_Tables%20Library.xlsx) e [licença de dados NIST](https://www.nist.gov/open/license). Recorte de 30/12/2026. Cada entrada de js/dados.js identifica a linha das colunas F e H. As entalpias coincidem com Termoquimica-Reacoes/js/dados.js. Grafite corresponde a C(s). Dados sem garantia.

Tema do FachiniChem Hub. IBM Plex Sans sob SIL Open Font License, incluída em visual/LICENCA-IBM-Plex.txt. Sem bibliotecas externas.

Abra testes/testes.html para repetir os 61 testes.

## Ampliação de 31/12/2026

- 66 combustíveis: os nove iniciais e mais 57, de alcanos até octano a álcoois, ésteres, aminas e hidrazinas.
- **Outro**: informe a fórmula, com C, H, O e N, e o ΔfH°. A massa molar sai da fórmula.
- O nitrogênio sai como N₂. A conta não prevê óxidos de nitrogênio.
- O gráfico compara os nove principais com o escolhido.
- Os campos aceitam LaTeX, como `1{,}5 \times 10^{-3}`. Ao sair do campo, o número volta em escrita comum, sem notação com "e".

Dados em js/mais-dados.js: NBS, com a linha, e [Active Thermochemical Tables (ATcT) 1.112](https://atct.anl.gov), Argonne National Laboratory, lidas na transcrição da biblioteca [chemicals](https://github.com/CalebBell/chemicals) (MIT), porque a página do ATcT não permitiu conferir cada valor. A massa molar dos compostos do ATcT usa as massas atômicas da NBS.

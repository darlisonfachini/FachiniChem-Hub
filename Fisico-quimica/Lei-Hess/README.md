# Lei de Hess

Abra `index.html` com dois cliques. Pressione **Calcular** para experimentar a vaporização da água. A página inverte a reação A, divide A e B por dois e cancela H₂(g) e ½ O₂(g). O resultado é +44,012 kJ/mol da reação desejada.

Para outro problema, substitua o alvo e as equações conhecidas. **Adicionar reação** cria uma linha e **Remover última** descarta a última. Informe o ΔH em kJ/mol correspondente a cada equação inteira, inclusive seu sentido e coeficientes. Ao dobrar a equação, dobre seu ΔH.

## Entradas e limites

- De 1 a 10 reações conhecidas. Até 500 caracteres por equação. Use ->, → ou =. Aceita H₂ e H2, coeficientes positivos inteiros, decimais ou frações como 1/2. Para ΔH, use números sem unidade, como −571,660 ou 2 x 10^3. Ponto e vírgula são decimais. Limite de 40 caracteres por número normalizado e expoentes entre −30 e 30.
- Fórmulas com fase (s), (l), (g) ou (aq). Íons só em água. Use a mesma grafia em todas as etapas. Não misture isômeros ou formas cristalinas de fórmula e fase iguais.
- Mantenha temperatura, pressão e estados de referência iguais. A página confere átomos e consistência algébrica. Ela não verifica se a substância existe, se a reação ocorre ou se as condições experimentais coincidem.
- A conta roda no navegador, sem consulta externa ou armazenamento dos dados.

## Cálculo

Cada espécie e fase ocupa uma linha da matriz. As colunas contêm os coeficientes líquidos das reações conhecidas, negativos para reagentes e positivos para produtos. A eliminação de Gauss-Jordan encontra os multiplicadores que reproduzem o alvo. O ΔH final é a soma dos ΔH multiplicados pelos respectivos fatores.

Cada variável livre define um ciclo. Se algum ciclo tiver ΔH diferente de zero, confira os sinais, a escala e o arredondamento das entradas. Se todos forem consistentes, uma combinação é exibida. As contas usam frações exatas. A energia aparece em decimal, com "≈" quando há arredondamento. Os multiplicadores podem ser frações.

## Origem e licenças

Exemplo de água a 298,15 K e 1 bar do recorte de Termoquimica-Reacoes/js/dados.js. [NIST, NBS Tables](https://data.nist.gov/od/id/mds2-2124), linhas 15, 27, 41 e 42 da planilha, [licença de dados NIST](https://www.nist.gov/open/license). Entalpias de formação multiplicadas por dois para as duas reações em 30/12/2026. Os demais valores são fornecidos pelo usuário. Os testes também usam números fictícios para conferir a álgebra.

Símbolos dos elementos e contador de átomos do próprio Hub, em Quimica fundamental/Reacoes-Quimicas/js. Tema do Hub com IBM Plex Sans sob SIL Open Font License, incluída em visual/LICENCA-IBM-Plex.txt. Sem bibliotecas externas.

Abra `testes/testes.html` para repetir os 107 testes.

## Modo automático

Selecione **Automático**, informe os dois lados com fases e pressione **Sugerir etapas**. Exemplo — CH4(g) + O2(g) -> CO2(g) + H2O(l). Confira a proposta e pressione **Calcular**. Sem coeficientes, a proporção deve ser única e positiva. Qualquer coeficiente informado fixa a escala e os omitidos passam a valer 1. Remova repetições antes de sugerir. A página não prevê produtos nem mecanismos. Até dez formações editáveis. Alterar o alvo ou pedir nova proposta substitui as etapas automáticas. A entrada manual fica separada.

Catálogo local de 63 espécies e fases. [NBS/NIST](https://data.nist.gov/od/id/mds2-2124), [licença de dados NIST](https://www.nist.gov/open/license). Recorte ampliado em 30/12/2026 com grafite C(s), enxofre rômbico S(s) e cálcio α Ca(s), linhas 1639, 507 e 9185. Consulte a linha de origem de cada valor em js/dados.js. Balanceamento adaptado de Reacoes-Quimicas/js/balanceia.js.

## Ampliação de 31/12/2026

- Catálogo de 1871 espécies e fases da NBS e 29 compostos orgânicos de três ou mais carbonos do ATcT, estes só com ΔfH°. Procure pela fórmula ou pelo nome, em português para os mais comuns.
- **Minhas espécies**: se faltar uma, informe fórmula, fase e valores. Eles valem só na página aberta.
- As equações aceitam `\ce{}`, índices em LaTeX, frações como 1/2 e ½, as setas ->, -->, =>, ⇌, <=> e <->, e hidratos como CuSO4·5H2O. A forma cristalina vai junto da fase: C(s, diamante).
- No modo manual entram espécies em água e íons, com a carga depois de ^: Na^+(aq), SO4^2-(aq). A carga também precisa fechar. O modo automático não as usa, porque o catálogo não as tem.
- Se os valores informados não fecham exatamente, a página compara todos os caminhos com reações independentes. Até 0,5 kJ/mol de diferença, mostra o resultado com aviso e a faixa. Acima disso, recusa.

- 21 problemas prontos, com ΔH calculado do catálogo.
- O campo de ΔH aceita a unidade kJ/mol e LaTeX.

Dados novos: planilha da NBS, com a linha de cada valor em js/mais-dados.js, e [Active Thermochemical Tables (ATcT) 1.112](https://atct.anl.gov), Argonne National Laboratory, lidas na transcrição da biblioteca [chemicals](https://github.com/CalebBell/chemicals) (MIT), porque a página do ATcT não permitiu conferir cada valor. As massas molares das fórmulas foram conferidas com as da planilha. Quatro fórmulas com erro de digitação na planilha foram corrigidas. Doze linhas ficaram de fora: duas com SO₂ de fórmula duvidosa e dez em que ΔG° não fecha com ΔH° − TΔS° em 4 kJ/mol.

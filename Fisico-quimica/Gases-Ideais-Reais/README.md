# Gases ideais e reais

Abra index.html com dois cliques. A página inicia com 1 mol de CO₂ em 1 L a 320 K. Escolha uma substância para recalcular com suas constantes críticas. Para mudar a amostra, informe quantidade em mol, volume total em L e temperatura em K ou °C. A unidade selecionada interpreta o número digitado. Pressione Calcular.

Em Dados próprios, informe Tc em K e Pc em bar. As constantes automáticas aparecem arredondadas e são usadas com a precisão original no modo automático. No modo editável valem os números dos campos. Aceita vírgula ou ponto decimal, 1e-3, 2 × 10^3 e LaTeX. O limite numérico das entradas positivas é de 10⁻⁹ a 10⁹ nas unidades de cálculo, com temperaturas absolutas em K. A ferramenta não armazena nem transmite as entradas.

## Interpretação

Vₘ = V/n. A pressão ideal é RT/Vₘ. Para van der Waals, a = 27(RTc)²/(64Pc), b = RTc/(8Pc) e P = RT/(Vₘ − b) − a/Vₘ². O parâmetro b reduz o volume disponível. O termo com a reduz a pressão devido às atrações. Z = P/Pideal e o desvio percentual é 100(Z − 1). O ponto crítico do modelo ocorre em Vₘ = 3b e Z = 3/8. O volume crítico experimental pode ser diferente.

Alterne entre isotermas e fator Z. As curvas representam a mesma temperatura em uma faixa de volumes próxima da amostra. O pontilhado indica dP/dVₘ positivo na isoterma, inclusive quando o eixo mostra Z. O modelo não calcula equilíbrio líquido-vapor. Abaixo de Tc podem ocorrer coexistência ou metaestabilidade. Pressões não positivas e trechos instáveis não representam gás estável. Para Vₘ ≤ b resta apenas a previsão ideal.

Use apenas para substâncias puras. A precisão é limitada em alta densidade, na vizinhança crítica e para fluidos polares ou com efeitos quânticos. Não use para identificar a fase nem para dimensionar equipamentos.

## Dados e licença

As fichas abaixo fornecem temperatura e pressão críticas. A coluna de pressão original em Pa é dividida por 100000 para obter bar. Recorte local em js/dados.js. CoolProp, Ian H. Bell e colaboradores, licença MIT reproduzida em docs/LICENCA-CoolProp.txt.

São 70 substâncias, em seis grupos. O endereço de cada ficha é https://coolprop.org/fluid_properties/fluids/ seguido do nome em js/dados.js, como [CarbonDioxide.html](https://coolprop.org/fluid_properties/fluids/CarbonDioxide.html). Lidas na versão 8.2.0, em 01/01/2027.

R = 8,314462618 J/(mol·K), CODATA 2022 conforme o projeto. 1 L·bar = 100 J e 0 °C = 273,15 K, conversões do SI. Tema do Hub e fonte IBM Plex Sans sob SIL Open Font License, incluída em visual/LICENCA-IBM-Plex.txt. Nenhuma biblioteca externa é carregada.

Abra testes/testes.html para repetir os 40 testes.

# Calorimetria e curva de aquecimento

Abra index.html com dois cliques. O exemplo inicial usa água, com dados da lista. Substitua pelos dados do problema. Aceita vírgula, ponto decimal e notação como 1e-3 ou 2 × 10^3. A página funciona localmente, sem enviar ou gravar entradas.

## Misturas

Informe massa em g, temperatura em °C e calor específico c em J/(g·K) de cada amostra. Se o recipiente participar da troca, marque Incluir calorímetro e preencha sua capacidade em J/K e temperatura inicial. Pressione Calcular.

Para cada amostra, C = mc. A temperatura de equilíbrio é Σ(CT)/ΣC. Cada corpo troca q = CΔT. Um valor positivo indica calor recebido. A soma deve ser zero, descontados resíduos numéricos. O modelo pressupõe sistema isolado, propriedades constantes e ausência de reação, mudança de fase ou calor de mistura. Não use para gelo misturado com água quando houver fusão.

## Aquecimento e resfriamento

Informe uma fase pura inicial, seu estado térmico e Q em J. Use Q positivo para fornecer energia, negativo para retirar e zero para manter o estado. Informe as temperaturas de transição e propriedades da substância na mesma pressão. A curva percorre apenas as etapas alcançadas. O início corresponde a Q = 0. No resfriamento, leia da direita para a esquerda.

A pressão é constante, sem perdas. Em cada fase q = mcΔT com c constante. Durante a transição, a temperatura é constante e a massa transformada vale |q|/L. As propriedades devem valer em todo o percurso. A ferramenta não estima o tempo de aquecimento.

## Limites e fontes

Massas, calores específicos e latentes positivos. Capacidade do calorímetro não negativa. Temperaturas acima de −273,15 °C e fusão abaixo da ebulição. Na temperatura de transição, selecione a fase inicial pura correspondente. Entradas não nulas têm módulo entre 10⁻¹⁵ e 10¹⁵ por limite numérico. Resultados exibidos com até seis algarismos significativos.

Propriedades fornecidas pelo usuário. Exemplos e testes fictícios criados para o projeto, de uso livre. A relação entre as escalas Celsius e Kelvin segue o SI e a convenção do Hub. Sem bibliotecas externas. As tabelas estão descritas abaixo. Tema do Hub e fonte IBM Plex Sans sob SIL Open Font License, incluída em visual/LICENCA-IBM-Plex.txt.

Abra testes/testes.html para repetir os 60 testes.

## Ampliação de 31/12/2026

- **Misturas** de 2 a 6 amostras. A lista tem 41 substâncias com c a 25 °C. Editar c volta para "Outra". Se uma substância conhecida mudaria de fase na mistura, a página avisa que o resultado não vale.
- **Curva** com 25 substâncias: água, sete orgânicas e dezessete elementos. Onde não achei c do sólido em fonte aberta, o campo fica vazio e a página pede o valor só se a curva precisar dele.
- O estado final aparece em palavras. O balanço é a soma real dos calores.
- Os campos aceitam LaTeX, como `1{,}5 \times 10^{-3}`. Ao sair do campo, o número volta em escrita comum, sem notação com "e".

Fontes: c a 25 °C, Cp dividido pela massa molar, da [NBS](https://data.nist.gov/od/id/mds2-2124), com a linha na tela. Curva da água: IAPWS R10-06 e IAPWS-95, pelas bibliotecas iapws e CoolProp. Elementos: [NIST-JANAF](https://janaf.nist.gov), com o número da tabela. Orgânicas: fusão no [NIST WebBook](https://webbook.nist.gov), líquido e vapor no [CoolProp](https://coolprop.org) (MIT). Na curva, c é a média de cada fase, e o real varia com a temperatura.

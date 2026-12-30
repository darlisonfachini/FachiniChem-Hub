# Conversor de RMN

Abra [index.html](index.html) com dois cliques no Chrome ou Firefox. Funciona offline, sem instalação ou envio de dados. Abra [testes/testes.html](testes/testes.html) para executar os testes de cálculo.

## Uso

1. Informe MHz de ¹H ou tesla. Busque o núcleo por nome ou símbolo e confira a seleção. A mudança de unidade preserva o campo. Aceita vírgula, ponto e expoente decimal.
2. Em **Distância**, indique o que quer descobrir. Para deduzir o aparelho, forneça duas grandezas positivas referentes à mesma separação. Só o núcleo do quadro superior entra na conta.
3. Em **Dois sinais**, informe as posições na mesma escala. J é opcional. A separação é o módulo da diferença. Para medir J, prefira Hz. A margem de arredondamento usa a posição com menos casas decimais. Δν/J só orienta a interpretação de dois núcleos do mesmo tipo. Com J zero, a razão é indefinida.
4. Em **Posição**, use a referência real do espectro. A diferença em Hz preserva o sinal. Trocar o tipo de entrada limpa as posições para evitar reinterpretar números em outra unidade.
5. **Abrir com**, com a pasta `Hub` no lugar dela: recebe núcleo, frequência e até dois sinais de outra ferramenta, e envia as posições de ¹H ou ¹³C para os Solventes. O botão aparece em Dois sinais e em Posição.
6. Compare os aparelhos. Para deslocamento, mantenha ppm constante. Para acoplamento, mantenha Hz constante. Use Tab para navegar e as setas para trocar de aba.

## Critérios

B₀ em T corresponde à frequência de ¹H em MHz dividida por 42,577478461. Usa o próton livre, com diferença da ordem de 0,003% pela blindagem do TMS. A referência ν₀ em MHz vale ν(¹H) × Ξ/100. Δν em Hz vale Δδ em ppm × ν₀. A frequência absoluta vale ν₀ × (1 + δ/10⁶), inclusive para fator g negativo.

Faixa de 1 a 2000 MHz de ¹H. Os extremos em T são exibidos arredondados. Posições entre −20000 e 20000 ppm ou equivalentes. Distâncias e J não negativos. Para 23 núcleos de Ξ aproximado, use apenas estimativas de três algarismos, sem frequência absoluta. Sem correções de solvente, temperatura ou DSS, parâmetros de aquisição, massas ou constantes tabeladas.

## Fontes e licenças

- Ξ e referências em 0 ppm de Harris et al., IUPAC, 2001, [DOI 10.1351/pac200173111795](https://doi.org/10.1351/pac200173111795). Ver [fontes e ressalvas](docs/fontes.md), inclusive ¹⁴N e ²⁰⁹Bi.
- Spin e abundância de NUBASE2020, Kondev et al., 2021, via mendeleev 1.4.0 de Lukasz Mentel (MIT). Os dados fornecidos estão em js/dados-nucleos.js.
- Constante do próton livre de [CODATA 2022](https://physics.nist.gov/cuu/pdf/wall_2022.pdf).
- Tema e figura do FachiniChem Hub. Fonte IBM Plex Sans sob [SIL Open Font License 1.1](visual/LICENCA-IBM-Plex.txt). A página não inclui bibliotecas externas. Não foi definida licença de distribuição do código próprio.

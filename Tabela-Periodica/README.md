# Tabela Periódica · FachiniChem Hub

Abra `index.html` com dois cliques no Chrome ou Firefox. Mantenha as pastas juntas. A consulta e os cálculos funcionam sem internet. O link Wikipédia abre uma página externa quando acionado. A seta superior volta a `../Hub/index.html` se o Hub estiver na pasta vizinha.

## Consultar

Busque por nome com ou sem acento, símbolo ou número atômico. Passe o mouse ou use as setas para prévia. Clique ou pressione Enter para fixar. O endereço guarda modo, propriedade e símbolo. O botão Voltar recupera a seleção anterior. Em telas pequenas, deslize dentro da grade. O painel aparece abaixo dela, e um resumo do elemento fica no vão da tabela ou acima dela.

- **Propriedades** começa por família e mostra massa. Clique na legenda, grupo ou período para destacar um conjunto. Repita para limpar. Escolha uma grandeza para usar escala linear ou logarítmica e filtrar pelos limites inclusivos na unidade selecionada. Deixe em branco o limite que não quiser aplicar. Valores não positivos ficam fora da escala logarítmica. Listras com traço indicam ausência. Números entre colchetes são números de massa de isótopos de vida longa e ficam fora dos cálculos de massa atômica.
- **Temperatura** de 0 a 6000 K a 1 atm. S, L, G e ? significam sólido, líquido, gás e desconhecido. Na transição vale o estado de maior temperatura. A sublimação tem prioridade. Densidades perto de 25 °C, gases a 1 atm. A eletronegatividade varia com a tabela consultada. A conversão de eV para kJ/mol usa 96,48533 conforme a ficha.
- **Elétrons** expande a configuração fornecida e distribui os elétrons conforme Hund. Os desemparelhados são do átomo isolado. O gráfico marca a maior diferença absoluta entre ionizações consecutivas e, nos blocos s e p, o salto ao acabarem os elétrons de valência. Estão guardadas no máximo 30 energias por elemento.
- **Isótopos** começa pelos registros com abundância natural informada. Use Todos para consultar os demais. Na ordem por meia-vida, registros sem medida ficam depois dos medidos. Ausência de medição não determina estabilidade. As unidades as, zs e ys correspondem a 10⁻¹⁸, 10⁻²¹ e 10⁻²⁴ s.
- **Núcleos de RMN** aceita de 1 a 2000 MHz para ¹H. A frequência é ν(¹H) × Ξ/100 e refere-se ao composto de referência da IUPAC. O deslocamento da amostra altera a frequência. A receptividade divide Ξ³ × abundância × I(I+1) pelo valor para ¹³C. Sem abundância, fica sem dado. Cada casa mostra o núcleo de maior receptividade disponível, com prioridade para ¹H e ¹³C. “Cerca de” indica Ξ aproximado.
- **Tendência** segue a escala escolhida, linear ou logarítmica. Explore por mouse, setas, Home ou End. O gráfico para nas lacunas. O CSV da propriedade contém os 118 elementos. Em Família, a grandeza é massa.
- **Comparação** usa o botão no painel para adicionar de 2 a 4 elementos. Exibe as 16 propriedades com a ativa primeiro. Os arquivos CSV usam UTF-8 com BOM, ponto e vírgula, vírgula decimal e valores sem arredondamento de tela.

## Testar e conferir

Abra `testes/testes.html` e confira o resumo. A implementação usa HTML, CSS e JavaScript locais. A fonte IBM Plex Sans acompanha o tema do Hub e sua licença está em [visual/LICENCA-IBM-Plex.txt](visual/LICENCA-IBM-Plex.txt). Veja também [a revisão](docs/revisao.md) e [a documentação original dos dados](docs/fontes.md).

# Fontes dos dados

Os três arquivos `js/dados-*.js` foram gerados por `ferramentas/gerar-dados.py`, que lê o banco `elements.db` do pacote **mendeleev 1.4.0**, de Lukasz Mentel (https://github.com/lmmentel/mendeleev), distribuído sob a licença MIT. O texto da licença está no fim deste arquivo e precisa acompanhar os dados.

O pacote reúne valores publicados. Ele declara estas origens, que a página deve citar:

| Dado | Origem declarada |
|---|---|
| Massa atômica | IUPAC (Meija e colaboradores, 2016, e tabelas da comissão) |
| Fusão, ebulição | CRC Handbook of Chemistry and Physics, 2016 |
| Densidade, calor específico, crosta, mar, raio de van der Waals | CRC Handbook of Chemistry and Physics, 2014 |
| Eletronegatividade de Pauling; de Allen | CRC Handbook, 2014; Mann e colaboradores, 2000 |
| Raio covalente; raio atômico | Cordero e colaboradores, 2008; Slater, 1964 |
| Raios iônicos | Shannon, 1976 |
| Afinidade eletrônica | CRC Handbook, 2014, e Andersen, 2004, com as trocas abaixo |
| Energias de ionização; condutividade térmica; ano da descoberta | O pacote não declara a origem no banco |
| Isótopos: abundância, meia-vida, spin, decaimento | NUBASE2020 (Kondev e colaboradores, 2021) |
| Fator g; momento de quadrupolo | Stone, 2014 e 2019; Stone, 2013 e 2021 |
| Estados de oxidação comuns | Wikipédia em inglês, "Oxidation state" (CC BY-SA 4.0) |
| Frequência relativa Ξ | IUPAC (Harris e colaboradores, *Pure Appl. Chem.* 2001, 73, 1795) |
| Nomes em português | Lista própria do FachiniChem Hub |

## O que foi mudado em relação ao banco

- Afinidade eletrônica de Ga, In, La, Ce, Pr, Nd, Eu, Tb, Dy, Lu, Hf, Re, Os, Tl, At, Th e U: trocada pela medida mais nova, conferida em https://en.wikipedia.org/wiki/Electron_affinity_(data_page). Foram retirados valores negativos e só calculados (entre eles, o do Ac).
- Condutividade térmica de K (79 no banco) e Br (0,005): trocada por 102,5 e 0,122 W/(m·K), de https://en.wikipedia.org/wiki/Thermal_conductivities_of_the_elements_(data_page). A do Te (14,3 no banco) foi retirada: as outras tabelas dão de 1,97 a 3,38, conforme a direção do cristal. A do C é a do carbono amorfo, e a página avisa.
- Raio atômico de He, Ne e Ar: retirado, por não ter fonte conhecida.
- Eletronegatividade de Allen: o arquivo guarda a energia de configuração em eV. A página a converte para a escala de Allen com o fator 2,30016 por rydberg (13,605693 eV).
- Densidade do potássio: 0,862 g/cm³. O valor do banco, 0,89, não bate com a estrutura cristalina. Densidades previstas (At e Z acima de 99) foram retiradas.
- La e Ac estão no bloco f; Lu e Lr, no bloco d, mas na linha dos lantanídeos e actinídeos.
- A partir do Z 109 a família é "indefinida": a química não foi confirmada.
- Um isótopo é "estável" se ocorre na natureza e não tem meia-vida medida.
- Foram guardadas as 30 primeiras energias de ionização, no máximo, e os 4 primeiros modos de decaimento.

## Conferência feita

Massas, fusão, ebulição, densidade, eletronegatividade, afinidade, 1ª ionização e configuração foram comparadas com outras duas coleções (`periodictable` e `Periodic-Table-JSON`). As diferenças que sobraram são de edição da fonte. As principais: eletronegatividade de W (1,7 aqui; 2,36 em outras tabelas), Au (2,4; 2,54), Pt (2,2; 2,28), Pb (1,8; 1,87), Tl (1,8; 1,62), Lu (1,0; 1,27) e Tc (2,1; 1,9).

As frequências Ξ foram comparadas com o fator g: concordam em até 3%, menos ¹⁹¹Ir, ¹⁹³Ir e ²³⁵U, que diferem de 4% a 6%.

## Licença do mendeleev


The MIT License (MIT)

Copyright (c) 2015 Lukasz Mentel

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


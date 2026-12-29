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

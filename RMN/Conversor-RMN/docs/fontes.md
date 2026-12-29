# Fontes dos dados

O arquivo `js/dados-nucleos.js` tem 120 núcleos de RMN. Ele foi gerado por `ferramentas/gerar-dados.py`, a partir dos dados já revisados da Tabela Periódica do FachiniChem Hub.

| Dado | Origem |
|---|---|
| `xi`: frequência relativa Ξ, em % | IUPAC: Harris e colaboradores, *Pure Appl. Chem.* 2001, 73, 1795, DOI 10.1351/pac200173111795 |
| `referencia`: composto que marca 0 ppm | O mesmo artigo, tabelas 1 a 3 |
| `spin` e `abundancia` (%) | NUBASE2020 (Kondev e colaboradores, 2021), pelo pacote mendeleev 1.4.0, de Lukasz Mentel, licença MIT |
| Razão entre a frequência do próton e o campo: 42,577478461 MHz/T | CODATA 2022, https://physics.nist.gov/cuu/pdf/wall_2022.pdf |

## O que saber

- **`xiAproximado: true`** (23 núcleos): o artigo dá o valor entre parênteses, com poucos algarismos. A página escreve "cerca de", com 3 algarismos, e não faz com eles as contas que exigem precisão.
- **`referencia: null`**: só nos núcleos aproximados.
- **¹⁴N:** o artigo traz dois valores, 7,226317 na tabela 2 e 7,226717 na tabela 4. Usamos o primeiro: a razão com o ¹⁵N (0,71288) concorda com a razão dos fatores g (0,71288); a do segundo não (0,71292).
- **²⁰⁹Bi:** o artigo imprime "Bi(NO₃)₂". Escrevemos Bi(NO₃)₃, a fórmula do nitrato de bismuto.
- **Campo em tesla:** a constante é a do próton livre. A blindagem do TMS muda o resultado em cerca de 0,003%, menos do que os 4 algarismos mostrados.
- Os compostos foram lidos de uma cópia do artigo por leitura automática e conferidos quanto à química. O Ξ de todos os 120 núcleos foi comparado com uma segunda transcrição, sem diferença.
- O artigo não entra no repositório. Ele é citado pelo DOI.

# Calculadora de ³J por conformação

Página que mostra como a conformação de uma molécula determina o acoplamento vicinal ³J(H,H) no espectro de RMN de ¹H.

Escolha uma molécula pronta ou pesquise outra por nome, SMILES, InChI, InChIKey, CAS ou arquivo MOL, e escolha um par de H. A página mostra os confôrmeros em 3D, a posição de cada um na curva de Karplus, a média de ³J na temperatura escolhida e o multipleto que resulta dela.

## Abrir

Dê dois cliques em `index.html`. Não é preciso instalar nada. Só a busca por nome e os links das fontes precisam de internet.

## Calcular outra molécula

**Pesquisa:** na aba Pesquisar molécula, um campo só aceita nome em português ou inglês, SMILES, InChI, InChIKey, número CAS ou um arquivo MOL colado ou arrastado. O nome é traduzido para o inglês e enviado ao [OPSIN](https://www.ebi.ac.uk/opsin/) (EMBL-EBI), que interpreta nomes sistemáticos, e, se ele não reconhecer, ao [PubChem](https://pubchem.ncbi.nlm.nih.gov) (NIH). CAS e InChIKey vão só ao PubChem. SMILES, InChI e MOL não saem do computador. Quando a estrutura vem de um serviço, a página a mostra com a fórmula antes de calcular. Um nome sem as posições, como butanodiol, é recusado, porque serve para mais de uma molécula. Nomes comuns de açúcares, como glicose, viram a forma em anel.

**De outra ferramenta:** com a pasta `Hub` no lugar dela, o botão "Abrir com" traz a molécula do Perfil Molecular ou leva a da tela para ele, em uma aba nova.

Se a estrutura tiver estereoisômeros por definir, a página lista todos, até 16, e pede a escolha. Enantiômeros entram como uma opção só, porque têm o mesmo ³J.

O cálculo é feito no navegador. O tempo depende do tamanho e do número de combinações: no computador de teste, o butano levou menos de 1 s, o mentol, 19 s, a glicose, 50 s, e o colesterol, pouco mais de um minuto.

A página aceita moléculas neutras com até 30 átomos além dos H e 8 ligações giráveis. Ela explica o motivo quando recusa uma molécula.

## Como o valor é calculado

Moléculas prontas:

1. `scripts/gerar_dados.py` usa o RDKit para gerar até 300 geometrias por molécula (ETKDGv3, semente 42), otimiza com MMFF94, remove as duplicadas e guarda os confôrmeros até 6 kcal/mol acima do mais estável.
2. No navegador, `js/calculo.js` mede o diedro φ de H-C-C-H e aplica a equação escolhida.
3. A população de cada confôrmero é proporcional a exp(−ΔE/RT), e ³J = Σ pᵢ·J(φᵢ). A média é dos J, nunca dos ângulos.

Outras moléculas: no lugar do passo 1, `js/conformeros.js` gera as geometrias com a OpenChemLib. Como ela não amostra bem alguns movimentos, o código também gira os H de OH e NH₂, dobra os cantos dos anéis e inverte o N das aminas. Depois otimiza com MMFF94 e remove as duplicadas. Cada forma recebe o peso 1/σ, em que σ é o seu número de simetria. O resultado concorda com o RDKit em 24 moléculas de teste (`testes/comparacao.html`).

As duas equações vêm do mesmo artigo (Haasnoot, de Leeuw e Altona, 1980):

- **Haasnoot-Altona** (inicial): corrige a curva pela eletronegatividade e pela posição dos quatro átomos ligados aos dois carbonos. Há um conjunto de parâmetros para três substituintes além de H, outro para quatro e outro para até dois.
- **Karplus simples:** ³J(φ) = 7,76·cos²φ − 1,10·cosφ + 1,40. Também é usada quando falta a eletronegatividade de algum átomo, como P ou Si, e a página avisa.

Nenhum parâmetro foi ajustado para concordar com o experimento.

## Resultados a 298 K

| Molécula | Par | Karplus simples (Hz) | Haasnoot-Altona (Hz) | Experimental (Hz) |
|---|---|---|---|---|
| 1,1,2-Tricloropropano | CHCl₂ / CHCl | 3,9 | 3,5 | 3,6 (CDCl₃) |
| Etanol | CH₂ / CH₃ | 5,3 | 5,9 | 7,0 (CDCl₃) |
| Butano | CH₂ / CH₂, par anti | 7,6 | 9,3 | sem valor de referência |
| Mentol | H do C-OH / H vizinho, do C com isopropila | 10,2 | 10,3 | 10,5 (CDCl₃) |
| α-Glicose | H1 / H2 | 3,5 | 3,4 | 3,5 (D₂O) |
| β-Glicose | H1 / H2 | 10,1 | 7,5 | 7,9 (D₂O) |

## Limitações

- As energias MMFF94 são de fase gasosa.
- As populações ignoram a entropia vibracional.
- A equação de Karplus simples ignora a eletronegatividade dos substituintes.
- A de Haasnoot-Altona teve desvio típico de 0,4 a 0,5 Hz no ajuste dos autores. Eles não a recomendam para etanos 1,2-dissubstituídos, e ela subestima o J do etano. A página avisa quando o par está fora da faixa recomendada.
- Em anéis de cinco membros, um efeito através do espaço muda os J cis, e a equação não o inclui.
- Só a forma desenhada entra na conta: tautômeros e a forma aberta dos açúcares ficam de fora.
- Nas moléculas calculadas no navegador, a busca de confôrmeros é por amostragem e pode deixar algum de fora.
- O multipleto é de primeira ordem e mostra só o acoplamento escolhido.

## Arquivos

| Arquivo | Função |
|---|---|
| `index.html`, `estilo.css` | página e aparência |
| `js/calculo.js` | diedro, equações de ³J, Boltzmann e multipleto |
| `js/validacao.js` | o que a página recusa ou avisa numa molécula |
| `js/conformeros.js` | confôrmeros a partir do SMILES |
| `js/isomeros.js` | lista de estereoisômeros a escolher |
| `busca/` | pesquisa de molécula, igual em todas as ferramentas; o original fica no Hub |
| `js/simetria.js` | H equivalentes e número de simetria |
| `js/tela.js` | painéis e sincronização |
| `js/openchemlib.js`, `js/openchemlib-dados.js` | OpenChemLib 9.26.0, convertida por `scripts/preparar_openchemlib.py` |
| `js/3Dmol-min.js` | visualizador 3D, cópia local da versão 2.5.5 |
| `dados/moleculas.js` | gerado pelo script; não editar à mão |
| `scripts/gerar_dados.py` | lista de moléculas e geração dos confôrmeros |
| `scripts/gerar_referencia.py` | referência do RDKit para testar o cálculo do navegador |
| `testes/` | testes dos dados e do cálculo |

## Gerar os dados de novo

Só é preciso depois de mudar a lista `CONFIGS` em `scripts/gerar_dados.py`. Requer Python 3.14 com RDKit e NumPy.

```powershell
py -3.14 scripts/gerar_dados.py
```

## Rodar os testes

Dados gerados pelo RDKit:

```powershell
py -3.14 -m unittest discover -s testes
```

Cálculo no navegador: abra `testes/testes.html`.

Confôrmeros do navegador contra o RDKit: abra `testes/comparacao.html` e espere de dois a três minutos.

## Fontes

- As duas equações, os parâmetros e as eletronegatividades de C, O, Cl e Br: Haasnoot, de Leeuw e Altona, *Tetrahedron* 1980, 36, 2783.
- Eletronegatividades de N e S: Syed, Masud e Smith, *Magnetic Resonance* 2024, 5, 103, Tabela A2 ([aberto](https://mr.copernicus.org/articles/5/103/2024/)). De F e I: [calculadora da Universidade de Denver](https://kgroup.du.edu/resources/karplus.html).
- Limite dos anéis de cinco membros: de Leeuw, van Beuzekom e Altona, *Journal of Computational Chemistry* 1983, 4, 438.
- 1,1,2-Tricloropropano: [ChemicalBook](https://www.chemicalbook.com/SpectrumEN_598-77-6_1HNMR.htm).
- Etanol: [ChemicalBook](https://www.chemicalbook.com/SpectrumEN_64-17-5_MS.htm). A página lista as linhas em Hz; o J foi calculado pela separação entre elas.
- Mentol: [ChemicalBook](https://m.chemicalbook.com/SpectrumEN_15356-60-2_FT_IR.htm). O espectro é do enantiômero (+), que tem o mesmo J.
- Glicose: Damager e colaboradores, *Chemical Reviews* 2010, 110, 2049, Tabela 1 ([cópia aberta](https://pmc.ncbi.nlm.nih.gov/articles/PMC2854524/)).
- Visualizador: [3Dmol.js](https://3dmol.org), licença BSD de 3 cláusulas em `js/3Dmol-LICENSE.txt`.
- Química no navegador: [OpenChemLib JS](https://github.com/cheminfo/openchemlib-js), licença BSD de 3 cláusulas em `js/openchemlib-LICENSE.txt`.

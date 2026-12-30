# Soluções, pH e tampão

Abra **index.html** com dois cliques no Chrome ou Firefox. Mantenha as pastas js e visual ao lado do arquivo. Os cálculos, as fórmulas e os SMILES funcionam sem internet. Só a pesquisa por nome, CAS ou InChIKey envia o texto digitado ao OPSIN e ao PubChem. A seta do topo pressupõe a pasta irmã Hub.

## Uso

- **Preparar** — deixe exatamente um campo vazio em Diluir. Em Série, o volume é o preparado antes da transferência ao tubo seguinte. A tabela e a curva podem ser salvas em CSV (UTF-8 com BOM, separador ponto e vírgula e vírgula decimal). O campo Reagente aceita qualquer composto, por nome, fórmula (com complexos, ligantes abreviados e hidratos, como `[Co(en)3]Cl3` e `CuSO4·5H2O`), SMILES, InChI, InChIKey, CAS ou arquivo MOL, e a massa molar pode ser escrita à mão. Quando a estrutura é conhecida, o botão Abrir com leva a molécula para outra ferramenta do Hub, e a que vem de outra abre em Pesar sólido. Pesar sólido calcula o que ficar em branco entre massa, concentração e volume, e usa pureza em porcentagem. Medir líquido parte do teor do frasco, em % m/m (com a densidade da solução), % m/v (sem densidade) ou % v/v (com a densidade do líquido puro), e calcula o que ficar em branco entre volume a medir, concentração e volume final. A página sugere a densidade a 25 °C de 54 líquidos puros e de 7 soluções aquosas, sempre com a fonte; o rótulo do frasco vale mais. Converter distingue kg de solvente de kg de solução.
- **pH** — informe cada solução antes da mistura, com seu volume. Para substância personalizada, informe z₀, número de prótons já perdidos em relação à forma mais protonada, até quatro pKa crescentes e contraíons em mol por mol. Para NH₄Cl use 1, 0, 9,245 e `-1:1` nos respectivos campos. Para NH₃ use 1, 1, 9,245 e deixe os contraíons em branco.
- **Tampão** — selecione o sistema e a hidratação. Use as massas da forma selecionada. A receita considera reagentes puros e o titulante na concentração informada. Confira com pHmetro antes de completar o volume. β é a derivada numérica da carga fixa líquida em relação ao pH.
- **Titulação** — escolha a amostra e o titulante. Use o mouse sobre a curva ou Tab até o controle de leitura e as setas. Os círculos vazios marcam meias equivalências. Os preenchidos marcam equivalências estequiométricas. A janela de detecção de salto é ±5% do volume por próton.

Aceita ponto, vírgula e expoente decimal. Use as setas para alternar abas. Trocar de aba ou modalidade reinicia o formulário. Não há armazenamento de entradas.

## Modelo e limites

Balanço de carga por bisseção entre pH −2 e 17, pKw 14,00 a 25 °C. Davies parte de força iônica zero, inclui H⁺ e OH⁻ e itera até variação inferior a 10⁻¹⁰ mol/L. Acima de 0,5 mol/L de força iônica a correção perde validade. Nesse caso a página avisa e tira o destaque do pH estimado. Se a solução for concentrada demais para Davies ter solução, só o pH ideal aparece. O valor é estimado. Volumes são somados. Não modela solubilidade, precipitação, complexos, troca de CO₂ com o ar, indicadores, outras temperaturas nem ajuste experimental.

Limite de 20 mol/L nas contas com molaridade determinada. Em operações apenas em massa por volume, sem massa molar, esse limite não pode ser verificado. Na diluição direta use mol/L, g/L, mg/L ou % m/v. Para % m/m e mol/kg use Converter com densidade. O solvente calculado por diferença de volumes é aproximado. Complete no balão. Adicione ácido sobre água. Série limitada a 10 000 tubos.

Os resultados aparecem com quatro algarismos significativos. O CSV guarda o valor completo.

## Fontes e licenças

- Massas molares, constantes, rotas, critérios de salto, correção de temperatura do Tris e referências de teste transcritos ou derivados da ficha do FachiniChem Hub, seção 9, dezembro de 2026.
- pKa conforme a ficha, Goldberg, Kishore e Lennen, *J. Phys. Chem. Ref. Data* 31, 231 (2002), [DOI 10.1063/1.1416902](https://doi.org/10.1063/1.1416902).
- Ácidos fórmico e benzoico, [IUPAC Digitized pKa Dataset v2.4](https://github.com/IUPAC/Dissociation-Constants), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Dois valores reproduzidos conforme a ficha, sem alteração. Observar a restrição de uso não comercial.
- Comparação experimental de fosfatos citada na ficha, [NIST SRM 186g](https://tsapps.nist.gov/srmext/certificates/186g.pdf). A referência usa mol/kg e a simulação usa mol/L.
- Densidades a 25 °C, em js/densidades.js. Líquidos puros: equações do *VDI Heat Atlas* (2ª ed.) e do *Perry's Chemical Engineers' Handbook* (8ª ed.); onde há as duas, elas diferem em até 0,6%. Soluções aquosas: modelo de Laliberté, *J. Chem. Eng. Data* 54, 1725 (2009), [DOI 10.1021/je8008123](https://doi.org/10.1021/je8008123), só até o maior teor dos dados ajustados (HCl 37,6%, H₂SO₄ 78,2%, HNO₃ 70,1%). Água: Kell (1975). Coeficientes reunidos na biblioteca [chemicals 1.5.2](https://github.com/CalebBell/chemicals), licença MIT.
- Tema e ilustração do FachiniChem Hub. IBM Plex Sans sob SIL Open Font License, texto em visual/LICENCA-IBM-Plex.txt. OpenChemLib (BSD-3-Clause, licença em js/bibliotecas) e inchi-js (licença em busca/inchi-LICENSE.txt). A pasta busca é cópia de Hub/ferramentas/busca. Massas atômicas padrão abreviadas da [CIAAW/IUPAC](https://ciaaw.org/abridged-atomic-weights.htm). Licença de distribuição do código ainda não definida.

## Testes

Abra **testes/testes.html** com dois cliques. A página executa somente os cálculos e lista os casos individualmente. Para detalhes da conferência da interface, leia docs/revisao.md.

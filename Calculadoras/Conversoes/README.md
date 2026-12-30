# Calculadora de Conversões

Abra index.html com dois cliques. Mantenha as subpastas juntas. A ferramenta funciona sem rede. Os links de referência abrem páginas externas apenas ao clicar. O histórico guarda até 20 conversões no navegador. Em arquivos locais, a persistência de favoritos e histórico depende do navegador.

Selecione a grandeza e as unidades ou escreva “(250 + 150) mL para L” e pressione Enter. O espaço antes da unidade é opcional. Escritas comuns, como ml, Kg, ºC, cm3 e 2 x 10^3, são aceitas. Respeite maiúsculas quando elas mudam o sentido (Mg não é mg). O ponto vale como vírgula: 1.234 é lido como 1,234, com um aviso. Aceita expoentes como 1e-3, potências com ^, raiz √(4) e parênteses. A expressão livre tem prioridade e preenche os seletores. ⇄ inverte o último resultado sem usar o arredondamento exibido.

Em Algarismos significativos, deixe o campo vazio para arredondar por conta própria ou escolha de 1 a 15. Em branco, o resultado aparece com até 15 algarismos, sem os resíduos do cálculo no navegador (0,1 + 0,2 dá 0,3). Zeros digitados não estabelecem precisão. A escolha afeta a apresentação, a cópia e a coluna de saída do CSV. Empates decimais são arredondados para longe de zero. Um inteiro com zero final pode aparecer em notação científica para explicitar a precisão, como 2,50 × 10². O CSV usa a forma 2,50e+2, que as planilhas leem.

Em lote, use um cálculo por linha com os mesmos seletores e parâmetros. O CSV tem BOM UTF-8, separador ponto e vírgula e decimais com vírgula. Exporta números calculados e símbolos cadastrados. Uma planilha pode ocultar zeros finais ao importar como número.

## Convenções e fontes

- [BIPM, constantes do SI](https://www.bipm.org/en/measurement-units/si-defining-constants) para c, h, e, k e Nₐ. R = Nₐk em L kPa/(mol K). Prefixos decimais do SI e binários em potências de 1024.
- [NIST SP 811, apêndice B.8](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8) como referência para unidades fora do SI. Caloria termoquímica, ano juliano de 365,25 dias, hp mecânico, cv métrico, acre internacional, galão líquido americano ou imperial. Torr = atm/760. mmHg convencional usa 13 595,1 kg/m³ e 9,80665 m/s².
- [CODATA 2022, NIST](https://physics.nist.gov/cuu/Constants/Table/allascii.txt) para a energia de Hartree (Eh). Fóton no vácuo, gás ideal e temperatura absoluta. Use densidade e massa molar pertinentes à amostra. O modelo não propaga incerteza.
- Só há conversão entre símbolos de um mesmo grupo cadastrado. rad pode representar ângulo ou dose conforme o grupo. Concentrações e RMN têm ferramentas próprias.
- Tema do Hub e fonte IBM Plex Sans, licença em visual/LICENCA-IBM-Plex.txt. Sem bibliotecas externas de execução. Licença do código próprio a definir pelo autor.

Abra testes/testes.html para verificar os cálculos. Consulte docs/revisao.md antes da integração.

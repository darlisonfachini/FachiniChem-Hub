# Calculadora de Álgebra Linear

Abra **index.html** com dois cliques no Chrome ou Firefox. Não precisa instalar Python, iniciar servidor ou conectar à internet. As bibliotecas e o motor estão na pasta. A primeira operação carrega Python em segundo plano. Cancelar durante a carga descarta o pedido e deixa a carga terminar. Durante a conta, interrompe o motor e inicia outro. O limite é 30 segundos de cálculo após a carga.

## Uso

- **Operações** começa com A e B vazias. Ajuste linhas e colunas pelos botões. Enter e espaço avançam, setas movem e Backspace em célula vazia volta. Cole uma tabela em uma célula ou use Texto e aplique às células. Exemplo de entrada `{{2,1},{1,2}}`. Células internas vazias valem zero. A borda vazia final é cortada. Escreva zeros explícitos para manter linhas e colunas nulas.
- Use `1/3`, `0,5`, `1,3(56)`, `sqrt(2)`, `sen(30°)` e `i`. Em expressões, use ponto decimal dentro de parênteses ou chaves. Experimente `2A+3B`, `A^T`, `A^-1`, `A^{*}`, `(A|B)`, `A⊗B`, `qr(A)`, `A^(1/2)` e `A^n`. E e I são a identidade. A lista Funções preenche o campo. Pressione = ou Enter.
- Para equações matriciais use `A*X=B`, `X*A=B`, `A*X+C=B` ou `A*X=B, Y+A=B`. Cada igualdade deve ser linear em uma única matriz incógnita de tamanho determinado.
- **Sistemas** tem grade própria. A última coluna é b. Como alternativa, cole uma igualdade linear por linha, por exemplo `2x+y=3` e `x+2y=3`. Nesse modo as letras são incógnitas. Na grade defina as dimensões e digite os coeficientes, inclusive parâmetros.
- **Determinantes** e **Autovalores e autovetores** compartilham A com Operações. Sarrus e triângulo exigem ordem 3. Leibniz vai até ordem 4.
- A conta mais recente fica no topo do histórico. Troque de método nas abas dos passos. Decimais altera a apresentação dos resultados, de 1 a 15 casas ou algarismos significativos. Inserir recupera a representação de cálculo. A cópia aceita LaTeX, texto e MathML. Se o navegador bloquear a área de transferência, use Ctrl+C no campo exibido.
- Dados e histórico ficam na memória da página e somem ao recarregar. O endereço guarda apenas a página. Nenhuma consulta externa é feita.

## Limites

Grades de 1×1 a 10×10. Resultados maiores não podem voltar às grades. Letras reais, n e k inteiros positivos, ângulos em radianos ou graus explícitos. Potência inteira entre −200 e 200. Funções de matriz no ramo principal. SVD numérica, QR simbólico até duas colunas. Verificações numéricas com parâmetros usam pontos de teste e não provam uma identidade em todo o domínio. Observe as condições e avisos. Bases, sinais e ordem de vetores podem variar. Sem foto, desigualdades ou raízes implícitas.

## Testes e desenvolvimento

Abra **testes/testes.html** e **testes/base.html** diretamente. As duas páginas devem terminar com 0 falhas. Para testar o motor no PowerShell, dentro desta pasta, os dois primeiros comandos preparam o ambiente uma única vez. O terceiro executa os testes. O último atualiza o código embutido depois de alterações no motor.

```powershell
py -m venv .venv
.venv\Scripts\python -m pip install --no-deps sympy==1.14.0 mpmath==1.4.1
.venv\Scripts\python -m unittest discover -s testes -p "teste_*.py"
.venv\Scripts\python ferramentas\juntar_motor.py
```

O roteiro opcional ferramentas/conferir.py requer Playwright com Chrome for Testing e Firefox. Ele abre arquivos locais offline e grava as capturas em docs/capturas. Playwright não faz parte da aplicação.

## Fontes e licenças

Ficha e valores de referência fornecidos pelo projeto em 28/12/2026. A referência de disposição e exemplos é [matrixcalc.org](https://matrixcalc.org/pt/). O sistema 3×3 foi conferido por substituição. Os cálculos usam os módulos locais do projeto e os métodos indicados em cada cartão.

[Licenças das bibliotecas](js/bibliotecas/LICENCAS.txt) · Pyodide 314.0.8 (MPL-2.0, adaptação local descrita no arquivo), SymPy 1.14.0 e mpmath 1.4.1 (BSD), MathLive 0.111.4 (MIT) e fontes KaTeX (SIL OFL 1.1). Tema fornecido pelo FachiniChem Hub e [licença da IBM Plex Sans](visual/LICENCA-IBM-Plex.txt). A licença de distribuição do código próprio fica a cargo do projeto.

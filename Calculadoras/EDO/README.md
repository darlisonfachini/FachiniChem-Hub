# Calculadora de Equações Diferenciais

Abra **index.html** com dois cliques no Chrome ou no Firefox. A primeira conta carrega o Python embutido. A página usa arquivos locais, sem servidor, conta ou envio de dados. O limite de 30 segundos vale para cada pedido de cálculo após a carga.

## Uma equação

1. Digite a equação, por exemplo `y'+2y=x`. Use as teclas para inserir derivadas e diferenciais. Escolha um exemplo para preencher os campos.
2. Clique em **Condição inicial** e informe o ponto e os valores de todas as derivadas necessárias. Também é possível escrever `y'=x+y,y(0)=1` diretamente. Ao alterar a equação, confira as condições novamente.
3. Clique em **Resolver** e confira a variável e a classificação. Os botões permitem comparar métodos. Constantes arbitrárias podem ter nomes, sinais ou escalas diferentes em fórmulas equivalentes.
4. Abra os cartões para ver as contas. As integrais ficam agrupadas. Copie a solução particular quando houver, ou a geral. Uma expressão sem derivada pode ser colada como parte de outra equação. Para o texto simples, a página conserva a correspondência com o LaTeX enquanto estiver aberta.

Separe os decimais por vírgula ou ponto. Letras que são parâmetros representam números positivos. Para uma taxa negativa, escreva −k. Para desenhar um exemplo simbólico, informe os valores dos parâmetros no quadro numérico. Não são atribuídos valores padrão na curva.

## Sistemas

Em **Sistema**, escolha duas ou três equações de primeira ordem. Preencha as equações antes de abrir as condições, pois os nomes dos campos dependem delas. Para simular, informe todas as condições no mesmo instante. O retrato de fase de três funções projeta a trajetória no plano escolhido. A projeção perde uma coordenada e pode mostrar cruzamentos.

## Precisão e limites

- Até ordem 6. Não há equações parciais, atraso, contorno, degrau ou impulso. Laplace exige coeficientes constantes e condições em zero. A série ordinária é uma aproximação local em zero até grau oito.
- O motor tenta métodos com passos e pode recorrer ao SymPy sem passos. Uma falha em achar uma fórmula não demonstra que ela não existe. A substituição em pontos de teste não prova a validade global. Restrições e intervalos só aparecem quando identificados. Fórmulas implícitas podem incluir vários ramos.
- A trajetória pelo ponto usa Dormand–Prince adaptativo. O valor digitado é uma aproximação dessa integração. A tabela usa Euler, Euler melhorado ou Runge–Kutta de ordem quatro. Use h positivo, inclusive para voltar no tempo. O último passo pode ser menor para alcançar o alvo. São permitidos até 1.000 passos. O erro absoluto usa os valores antes do arredondamento.
- Perto de singularidades, confira o intervalo e reduza o passo. Um gráfico amostrado não certifica continuidade nem unicidade. Campos com várias derivadas possíveis exigem a escolha explícita de um ramo para integrar. A família de cinco curvas exige uma fórmula explícita com uma constante. Sistemas não autônomos podem não ter equilíbrios fixos identificáveis.
- A análise por autovalores não decide a estabilidade não linear em todos os casos. A classificação de equilíbrios isolados pode ficar inconclusiva. Resultados de séries e aproximações não devem ser interpretados como identidades.

## Testar e manter

Abra **testes/testes.html** para testar as regras de apresentação e **testes/base.html** para testar o leitor, o motor e o cancelamento por tempo. Espere o resumo final da segunda página.

Na pasta da ferramenta, o primeiro comando abaixo executa os testes locais de Python. O segundo atualiza a cópia do motor usada pelo navegador após alterar os arquivos Python.

```powershell
.venv\Scripts\python -m unittest discover -s testes -p "teste_*.py"
py ferramentas\juntar_motor.py
```

Para recriar o ambiente de testes em outra máquina, execute primeiro estes comandos no PowerShell.

```powershell
py -m venv .venv
.venv\Scripts\python -m pip install --no-deps sympy==1.14.0 mpmath==1.4.1
```

## Fontes e licenças

O escopo, os exemplos e as referências de teste vêm da ficha local da EDO e das conferências independentes em mpmath registradas nela. A base de leitura, classificação, passos, verificação e integração já acompanhava a ferramenta. O desenho dos gráficos parte da calculadora de cálculo do FachiniChem Hub. Nenhuma tabela externa foi importada.

A pasta [js/bibliotecas](js/bibliotecas/LICENCAS.txt) reúne os avisos e as licenças de Pyodide 314.0.8 (MPL 2.0), SymPy 1.14.0 e mpmath 1.4.1 (BSD), MathLive 0.111.4, Compute Engine 0.238.0 e JSXGraph 1.14.4 (MIT), além das fontes do KaTeX (SIL OFL). A licença da IBM Plex Sans acompanha o [tema](visual/LICENCA-IBM-Plex.txt). Preserve os avisos ao distribuir. Nenhuma licença nova foi atribuída ao código próprio.

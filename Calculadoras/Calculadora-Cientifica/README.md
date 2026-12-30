# Calculadora Científica · FachiniChem Hub

Abra `index.html` com dois cliques no Chrome ou no Firefox. Os arquivos precisam ficar juntos. O cálculo é local e funciona sem internet. O visor numérico funciona desde a abertura. O Python embutido pode levar alguns segundos para iniciar. O link para o Hub espera a página inicial na pasta vizinha `Hub`.

## Calculadora Científica

- Digite uma expressão ou use as teclas. Aceitam-se ponto e vírgula decimal. Separe argumentos com ponto e vírgula, como em `mdc(12;18)`. Use as setas para se mover nas frações e potências.
- Escolha graus, radianos ou grados. O padrão é graus. Enter ou = guarda em Ans e no histórico. Selecione uma letra para guardar ou inserir uma memória. O histórico recupera a expressão, o ângulo e a precisão das constantes e usa os valores atuais de Ans e A–Z.
- Multiplicação sem sinal vem antes da divisão: `6÷2(1+2)` dá 1. Para sair de um expoente, use a seta para a direita.
- O formato normal mostra até dez algarismos. Fixo aceita 0 a 15 casas e Científico aceita 1 a 15 algarismos. Engenharia usa expoentes múltiplos de três. Alterne entre decimal, fração, misto e graus, minutos e segundos. A conversão de decimais procura frações até denominador 10 000. A forma simbólica curta vem separadamente quando disponível.
- Digite uma barra invertida e dois algarismos, por exemplo `\01` para a constante de Avogadro. Esc cancela a escolha. Também é possível pesquisar e clicar. O campo de precisão vazio usa todos os algarismos disponíveis. De 1 a 15, só as constantes são arredondadas antes da operação. Confira em **Nesta conta**. As unidades são informativas e a compatibilidade cabe ao usuário.
- O navegador tenta guardar apenas ângulo e precisão. Recarregar limpa memórias e histórico. A página não envia dados. A cópia usa a área de transferência do computador mediante clique.

## Funções

Digite `f(x)=…`, `y=…` ou uma expressão e escolha **Analisar**. A variável é sugerida pelo motor. Ajuste os parâmetros, inicialmente 1, e analise de novo. Ângulos sempre em radianos. Nos exemplos, as letras são parâmetros ilustrativos, sem calibração experimental. Arrhenius usa A, E e R, Henderson–Hasselbalch usa p para o pKa e x para a razão base/ácido. Lennard-Jones usa a e b para energia e distância. Michaelis-Menten usa V e K.

- O domínio é extraído da expressão original. Abra cada passo para ler a transformação. O limite começa em 2 e aceita números e infinitos. É possível escolher o lado e comparar os métodos aplicáveis.
- O gráfico começa de −10 a 10. Ajuste a janela entre −10⁶ e 10⁶. Há cortes de escala perto de polos. A curva é amostrada e pode omitir detalhes estreitos. Reduza a faixa quando houver muitas repetições. Use a tabela para consultar até 200 valores com passo positivo.
- Os botões de cópia reproduzem a **expressão de entrada**. O texto linear preserva agrupamentos e pode conter comandos matemáticos. Cole na mesma aba. Os códigos das constantes no LaTeX da calculadora são macros locais. Os parâmetros e as opções ficam separados da expressão.
- Um pedido simbólico de cada vez, com limite de 30 segundos após a carga. Cancelar pode recarregar o motor. As partes já obtidas ficam disponíveis.

## Limites

Somente reais. Aritmética numérica de cerca de 15 algarismos, ordem máxima 10³⁰⁸. A busca numérica de zeros é limitada, em geral de −50 a 50, e pode perder raízes. Leia a faixa ao lado do resultado. O quadro de sinais usa os zeros e as bordas conhecidos e amostra os intervalos. Em casos periódicos mostra uma janela finita. Não interprete ausência de resposta como prova de inexistência. Não há cálculo com complexos, estatística, outras bases, matrizes, cálculo diferencial ou integral, EDO, números aleatórios, funções por partes, inversa ou composta nem conversão de unidades.

## Conferência e manutenção

Abra `testes/base.html` para a base integrada e `testes/testes.html` para os cálculos adicionais. Na pasta da ferramenta, estes comandos do PowerShell preparam o ambiente isolado e executam a suíte Python.

```powershell
py -m venv .venv
.venv\Scripts\python -m pip install --no-deps sympy==1.14.0 mpmath==1.4.1
.venv\Scripts\python -m unittest discover -s testes -p "teste_*.py"
```

Depois de editar o motor, este comando atualiza a cópia incorporada na página.

```powershell
py ferramentas\juntar_motor.py
```

## Dados e licenças

As 36 constantes vêm da tabela local `js/dados-constantes.js`, gerada com [CODATA 2022, NIST](https://physics.nist.gov/constants). Exemplos e valores de referência seguem a ficha do projeto. Os demais testes usam contas elementares e identidades matemáticas.

As licenças e versões estão em [LICENCAS.txt](js/bibliotecas/LICENCAS.txt). Pyodide 314.0.8 (MPL-2.0, adaptações locais descritas no arquivo), SymPy 1.14.0 e mpmath 1.4.1 (BSD), MathLive 0.111.4, Compute Engine 0.238.0 e JSXGraph 1.14.4 (MIT), fontes KaTeX e [IBM Plex Sans](visual/LICENCA-IBM-Plex.txt) (SIL OFL 1.1). O projeto não define aqui uma licença nova para o código próprio.

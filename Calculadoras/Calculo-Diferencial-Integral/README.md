# Calculadora de Cálculo Diferencial e Integral

Abra index.html com dois cliques no Chrome ou Firefox. Mantenha as subpastas ao lado do arquivo. A página funciona sem rede e processa tudo localmente. Enquanto o Python inicia, já é possível digitar.

## Uso

Digite a função e pressione a tecla da operação, ou escolha a tecla e preencha os espaços. A calculadora abre sem operação selecionada. As quatro derivadas e as quatro integrais ficam na última linha do teclado principal. A tecla destacada indica a operação atual. Uma expressão completa seleciona a operação correspondente na mesma tela. Confira “Entendi assim”.

Use d/dx, ∂/∂x, df ou df/dt. Edite as variáveis na expressão. O teclado completo inclui a segunda derivada e a parcial mista. Para ordens de 1 a 10, também é possível digitar a derivada inteira. Em df os coeficientes são conferidos separadamente. Em df/dt forneça x(t) e y(t) em LaTeX. Pressionar novamente a tecla de total ativa desfaz a seleção.

Para integrar, use ∫, ∫ₐᵇ, ∬ ou ∭. Preencha limites e diferenciais no próprio campo matemático. Por exemplo, em ∬, use x+y com y entre x² e x e x entre 0 e 1, na ordem dy dx. O resultado é 3/20. Os limites externos não podem depender das variáveis internas.

Clique em Calcular. Edite o ponto ou os parâmetros e calcule novamente. Abra os cartões para estudar as regras. Use Copiar LaTeX para reutilizar a expressão exata. Os gráficos são amostras e podem omitir detalhes entre pontos. Em 3D, confira os fatores de escala de cada eixo. A tripla mostra a região entre superfícies.

## Limites

- Letras reais, ângulos em radianos ou com ° explícito. log decimal, ln natural. Para raiz de índice ímpar com letra use radicando positivo. Para xˣ use x positivo.
- A conferência compara valores antes do arredondamento usando diferenças numéricas ou quadratura. Na indefinida compara f com a derivada de F. O acordo em pontos isolados não garante uma identidade em todo o domínio. Descontinuidades, parâmetros especiais e singularidades pedem atenção.
- A página sinaliza diferenças relativas acima de 10⁻⁶ e omite quadraturas com erro estimado acima de 10⁻⁶. Pode faltar uma primitiva fechada ou uma explicação verificável. Uma estimativa numérica isolada não prova convergência.
- Cada pedido tem 30 segundos depois da carga. Cancelar descarta o pedido. O carregamento inicial pode continuar e uma interrupção de cálculo reinicia o motor.
- Integrais com módulo têm resposta, mas ainda não têm passo a passo. Algumas integrais que oscilam até o infinito, como a de sen(x)/x, ficam sem resposta.
- Sem derivadas implícitas, cálculo independente de limites, séries, equações diferenciais ou polares.

## Verificação e manutenção

Abra testes/testes.html e testes/base.html. Os casos de referência vêm da ficha local e de contas elementares. Para rodar os testes no ambiente Python já preparado, use no PowerShell da pasta

```powershell
.venv\Scripts\python -m unittest discover -s testes -p "teste_*.py"
```

Depois de alterar os arquivos Python do motor, atualize a cópia embutida com

```powershell
.venv\Scripts\python ferramentas/juntar_motor.py
```

## Fontes e licenças

O projeto usa o motor fornecido com a ferramenta. As regras vêm de sympy.integrals.manualintegrate e do módulo local passos_derivada. Pyodide 314.0.8 (MPL 2.0), SymPy 1.14.0 e mpmath 1.4.1 (BSD), MathLive 0.111.4, Compute Engine 0.238.0 e JSXGraph 1.14.4 (MIT), fontes KaTeX e IBM Plex Sans (SIL OFL). Veja [licenças das bibliotecas](js/bibliotecas/LICENCAS.txt) e [licença IBM Plex Sans](visual/LICENCA-IBM-Plex.txt). O SymPy declara mpmath abaixo de 1.4. A combinação embutida foi reproduzida em ambiente isolado com a resolução automática de dependências desativada. Não há instalação para usar a página.

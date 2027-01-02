# Equilíbrio químico

Abra [index.html](index.html) localmente, sem servidor e sem internet. Para verificar o cálculo, abra [testes/testes.html](testes/testes.html).

## Uso

1. Escolha um dos 25 exemplos automáticos. A seleção repõe as condições iniciais. Edite as quantidades em mol, o volume em L e a temperatura em K e calcule.
2. Para outra reação, escolha o modo manual. Digite uma equação balanceada como H2(g) + I2(g) ⇌ 2 HI(g) e use **Ler equação**. K e ΔH° aparecem preenchidos quando a lista da NBS tem as espécies, e você pode trocá-los. Se faltar algum, informe K adimensional a 298,15 K para a reação como escrita e, para mudar a temperatura, ΔH° em kJ/mol de reação. A equação aceita LaTeX.
3. Confira as pressões parciais, a composição e a conta. Simule adição, retirada, novo volume ou nova temperatura. Cada simulação parte do equilíbrio original. Compare o estado imediato com o novo equilíbrio para separar a intervenção da transformação química.

## Modelo e limites

Uma reação entre gases ideais neutros. A pressão padrão é 1 bar. Com ν negativo nos reagentes e positivo nos produtos, nᵢ = nᵢ₀ + νᵢξ e pᵢ = nᵢRT/(100V) em bar. A bisseção procura ln Q = ln K com quantidades não negativas, usando Q = ∏(pᵢ/p°)^νᵢ. A conta parte do limite de ξ mais próximo da resposta, para não perder precisão quando uma espécie quase se esgota.

A 298,15 K, ln K = −ΔG°/(RT) com energia em J/mol. Entre 200 e 1000 K, a extrapolação de van ’t Hoff assume ΔH° constante. Longe de 298,15 K, K é uma estimativa. Pressões elevadas e condensação, especialmente de I₂, H₂O e CH₃OH, podem invalidar o modelo. Não há cálculo de fases, velocidade ou reações simultâneas.

Limites numéricos de volume de 10⁻¹² a 10¹² L, quantidades iniciais de 0 a 10¹² mol e K de 10⁻³⁰⁰ a 10³⁰⁰. Equações de até 500 caracteres, com coeficientes de 10⁻⁶ a 10⁶ e sem espécies repetidas.

## Fontes e licenças

- [NBS Tables of Chemical Thermodynamic Properties, NIST](https://data.nist.gov/od/id/mds2-2124), [licença aberta do NIST](https://www.nist.gov/open/license). Cópia das listas de Termoquimica-Reacoes, com as linhas da planilha em [dados.js](js/dados.js) e [mais-dados.js](js/mais-dados.js). Só as espécies em fase gasosa entram. Compostos com três ou mais carbonos só têm ΔfH°, do [ATcT](https://atct.anl.gov), e pedem o K. A seleção e o programa são do projeto.
- R = 8,314462618 J/(mol·K), CODATA 2022 conforme o padrão do projeto, constante de uso livre. Condições iniciais são exemplos didáticos editáveis.
- Leitor de equações e de números de Termoquimica-Reacoes. Tema local do Hub e IBM Plex Sans sob [SIL Open Font License](visual/LICENCA-IBM-Plex.txt). Sem bibliotecas externas.

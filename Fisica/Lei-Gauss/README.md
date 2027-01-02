# Lei de Gauss

Fluxo em 3D e campo de corpos simétricos. Parte do FachiniChem Hub.

## Como usar

Abra `index.html` com dois cliques. Não precisa de internet.

- **Superfície em 3D:** escolha esfera, cubo, cilindro ou massinha e arraste as cargas. O medidor compara a soma dos pedacinhos com a carga de dentro ÷ ε₀: as duas barras são sempre iguais. "Contar linhas" marca onde cada linha sai e entra.
- **Campo por simetria:** monte um corpo em até quatro camadas (volume com carga, casca, condutor, vazio), em esfera, cilindro ou plano. Arraste a superfície tracejada, no corte ou nos gráficos de E e de V. A conta aparece em cartões.
- **Fichas:** clique em uma carga, na casca, em uma face ou em uma camada para mudar os valores.
- **Teclado:** a lista está no quadro Ajuda da página.
- **Arquivos:** imagem do palco em 2× e, no modo 2, CSV de E e V.

Os valores aceitam vírgula e prefixo: `2,5`, `10 nC`, `3 µC`.

## Limites

- Modo 1: até 8 cargas, de −5 a 5 nC, a até 30 cm do centro em cada eixo.
- Modo 2: até 4 camadas, até 1 m. Cilindro, plano e placas são sem fim.
- Sem WebGL, o modo 1 fica sem o desenho em 3D, mas os números, as fichas e a conta continuam.

## Testes

Abra `testes/testes.html`: deve mostrar 0 falhas.

## Fontes e licenças

- Teoria: lei de Gauss e potencial, como em um curso usual de Física 3. Ângulo sólido do triângulo: Van Oosterom e Strackee, 1983.
- Constantes: CODATA 2022.
- Three.js 0.188.0, licença MIT, em `js/bibliotecas/`.
- Fonte IBM Plex Sans, licença SIL Open Font License 1.1, em `visual/LICENCA-IBM-Plex.txt`.

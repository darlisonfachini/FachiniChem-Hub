# Capacitores e Dielétricos

Quanto um capacitor guarda, e o que muda com um material dentro. Parte do FachiniChem Hub.

## Como usar

Abra `index.html` com dois cliques. Não precisa de internet.

A ideia da página é a carga como água: um capacitor é um tanque de largura C, com a água no nível V. A quantidade de água é Q = C·V.

- **Capacitor** (abre com a página): plano, cilíndrico ou esférico. Arraste as placas, a borda ou o material. Com a bateria ligada, V fica fixo; desligada, Q fica fixa. O cadeado mostra qual. O selo "Íons neste solvente" abre o quadro da distância de Bjerrum.
- **Associação:** escolha um capacitor ou um grupo e ponha outro em série ou em paralelo, até oito. "Próximo" junta dois por vez, até sobrar o equivalente.
- **Juntar cargas:** abra a torneira entre dois tanques. A água se conserva, mas parte da energia vira calor, e essa parte não depende da resistência do fio.

Os valores aceitam vírgula e prefixo: `2,5`, `4,7 u`, `10 kV`. As teclas estão no quadro Ajuda da página.

**Arquivos:** imagem do palco em 2× e CSV de cada modo.

## Limites

- O campo que escapa pelas bordas não entra na conta. A página avisa quando a distância passa de um décimo do lado da placa.
- Área de 1 mm² a 10 km²; distância de 10 nm a 10 km; tensão até 1 GV; capacitância digitada de 1 fF a 10 kF.
- κ não muda com o campo nem com a temperatura.
- As moléculas são ilustrativas: viram muito mais que as de verdade.
- Nos íons, κ é o do líquido em grande quantidade. A menos de 1 nm, a energia é uma estimativa.

## Testes

Abra `testes/testes.html`: deve mostrar 0 falhas.

## Fontes e licenças

- κ e rigidez dos materiais: OpenStax, *University Physics*, volume 2, tabela 8.1.
- κ dos solventes: tabela Burdick & Jackson, reproduzida pela Louisiana State University (macro.lsu.edu).
- Constantes: CODATA 2022.
- Fonte IBM Plex Sans, licença SIL Open Font License 1.1, em `visual/`.

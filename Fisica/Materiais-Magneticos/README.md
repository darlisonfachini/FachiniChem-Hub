# Materiais Magnéticos

O que acontece dentro de um material em um campo magnético: histerese, íons, Curie e os spins da RMN. Parte do FachiniChem Hub.

## Como usar

Abra `index.html` com dois cliques. Não precisa de internet.

- **Histerese** (abre com a página): arraste a caneta e veja 400 domínios virarem na lupa. Ciclo completo, desmagnetizar, laço menor e o calor de cada ciclo.
- **Amostra:** uma peça pendurada entre dois polos, ou uma gota que para no ar em cima de uma bobina. B, H e M em barras.
- **Íons:** orbitais em octaedro, elétrons sem par, momento de spin, lei de Curie, curva de Brillouin e o método de Evans.
- **Spins e RMN:** a precessão, o pulso, a frequência de sete núcleos e quão poucos deles contam.

Os valores aceitam vírgula e prefixo: `2,5`, `300 m`, `4 k`. As teclas estão no quadro Ajuda da página.

**Arquivos:** imagem do palco em 2× e CSV de cada modo.

## Limites

- Amostra: a forma da peça é desprezada, o que vale para |χ| pequeno.
- Íons: só o momento de spin, com g = 2. Evans sem a correção diamagnética.
- Histerese: a forma da curva é ilustrativa. Os materiais são ordens de grandeza.
- Spins: o cone é um modelo clássico. A diferença de população vale para spin ½.

## Testes

Abra `testes/testes.html`: deve mostrar 0 falhas.

## Fontes e licenças

- Constantes: CODATA 2022.
- Susceptibilidades (`SUSCEPTIBILIDADES`): OpenStax, *University Physics*, volume 2, seção 12.7.
- Elétrons d dos íons (`IONS`): configuração eletrônica usual.
- Razões Ξ (`NUCLEOS`): IUPAC, Harris e colaboradores, 2001 e 2008.
- Densidades (`js/amostras.js`): valores usuais arredondados.
- Fonte IBM Plex Sans, licença SIL Open Font License 1.1, em `visual/`.

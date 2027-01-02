# Orbitais moleculares

Calcula os orbitais de uma molécula, com Hartree-Fock ou B3LYP, e mostra o HOMO, o LUMO, as energias e a forma de cada orbital em 3D. A conta roda no navegador. Só a busca por nome usa a internet.

## Como usar

Abra `index.html` com dois cliques. Insira a molécula pelo nome, por SMILES, desenhando ou por coordenadas XYZ, ou escolha um exemplo pronto. Escolha o método e a base e clique em Calcular. Pare o mouse em uma opção, ou toque em "?", para ver o que ela é; "Ver mais" abre a explicação completa.

Para ver outro orbital, clique em um nível do diagrama ou use a lista. Arraste o desenho para girar, ou use os botões. A página baixa a imagem em PNG, as energias em CSV e a geometria em XYZ.

## Limites

- Moléculas neutras e íons de −2 a +2, com H, C, N, O, F, P, S, Cl, Br e I e todos os elétrons em pares. O limite é de 300 funções de base. A página recusa radicais e uma lista de moléculas pequenas com elétrons desemparelhados, como O₂. Outras, fora da lista, podem passar.
- A 6-31G e a 6-31G(d,p) não existem para o I. Com ele, use STO-3G ou def2-SVP.
- A geometria não é otimizada. Por nome, SMILES ou desenho, ela vem de um campo de força (MMFF94) e é aproximada.
- Nos ânions, os orbitais saem altos demais: nenhuma das bases tem funções difusas.
- −E(HOMO) não é o potencial de ionização exato, e a diferença HOMO-LUMO não é a energia de excitação medida.
- As 6-31G usam 6 funções d (cartesianas), a STO-3G e a def2-SVP usam 5, e B3LYP é a versão do Gaussian. Programas com outras escolhas, como o ORCA por padrão, dão energias um pouco diferentes.
- O tempo cresce depressa com o tamanho. A página mostra a estimativa antes. Em um computador comum, o benzeno com B3LYP/6-31G(d,p) levou 18 segundos; a cafeína, na mesma conta e no modo rápido, 5 minutos; uma molécula com 306 funções, 16 minutos.

## Fontes e licenças

- **OCC**, pacote `@peterspackman/occjs` 0.10.1, faz a conta. É usado sob a LGPL-3.0-or-later (`js/bibliotecas/occ-LICENSE.txt`, `occ-LGPL-3.txt` e `occ-GPL-3.txt`). Código-fonte: https://github.com/peterspackman/occ. A única mudança foi trocar o começo e o fim do módulo, para ele abrir em um worker comum. Para usar outra versão, rode `montar/preparar.py` sobre a pasta `dist` do pacote do npm: ele refaz `js/bibliotecas/occ-dados.js`.
- **3Dmol.js** desenha a molécula e as superfícies: `js/bibliotecas/3Dmol-LICENSE.txt`.
- **OpenChemLib JS** 9.26.0 lê o SMILES, monta a geometria e faz o quadro de desenho: `js/bibliotecas/openchemlib-LICENSE.txt`.
- Geometrias dos exemplos: valores experimentais da base CCCBDB, do NIST (https://cccbdb.nist.gov, DOI 10.18434/T47C7Z). A referência original de cada uma aparece na tela.
- **InChI**, na busca por InChI: `busca/inchi-LICENSE.txt`. Nomes, CAS e InChIKey são enviados ao OPSIN e ao PubChem.
- Distâncias das moléculas de dois átomos: calculadas das constantes rotacionais da CCCBDB.
- Letra IBM Plex Sans: licença em `visual/LICENCA-IBM-Plex.txt`.

## Testes

Abra `testes/testes.html`. Deve aparecer "45 testes, 0 falhas", em cerca de um minuto. O botão roda o teste demorado, do benzeno com B3LYP/6-31G(d,p).

# Preditor de ¹³C

Prevê os deslocamentos de RMN de ¹³C de uma molécula, com a faixa provável de cada sinal, e desenha o espectro com DEPT. Faz parte do FachiniChem Hub.

Para usar, abra `index.html` com dois cliques. O cálculo roda no navegador, sem internet. A molécula pode ser escrita como nome, SMILES, InChI, InChIKey ou número CAS, ou vir de um arquivo MOL colado ou arrastado. Só nome, CAS e InChIKey precisam de internet: eles vão ao OPSIN e ao PubChem. Com a pasta `Hub` no lugar dela, aparece também o botão "Abrir com".

## O que o cálculo faz

- O δ vem de uma rede neural de grafos, treinada com 360.205 carbonos de 32.384 moléculas do nmrshiftdb2. Os pesos ficam em `dados/rede.js`, e a conta é feita em JavaScript.
- Na validação, com moléculas que a rede não conhecia, o erro médio foi de 1,37 ppm e o mediano, de 0,69 ppm. A faixa provável conteve 90,0% dos valores medidos. Os números completos estão em `docs/treino.md`.
- A confiança segue o erro medido na validação para carbonos com a mesma incerteza: "boa" abaixo de 1 ppm, "média" abaixo de 2,5 ppm e "baixa" no resto.
- Ao lado de cada previsão, a página mostra os carbonos da base com a mesma vizinhança, vindos de pelo menos duas moléculas. Se eles discordam mais de 2 ppm da rede, a página avisa.

## Limites

- A estereoquímica e o solvente não entram no cálculo. Isômeros E/Z, cis/trans e diastereoisômeros recebem os mesmos δ.
- Moléculas muito pequenas, como CO₂ e formaldeído, e carbonos com dois ou mais Br ou I podem errar dezenas de ppm. Eles aparecem com confiança baixa e um aviso.
- Metais e outros elementos raros na base deixam a faixa muito larga.
- Radicais, carbenos e átomos com ligações demais são recusados.
- A conta de sinais segue a estrutura desenhada. Ressonância, tautomeria e giro lento (como em N,N-dimetilamidas) podem mudar o número de sinais no espectro real.
- O acoplamento com ¹⁹F, ³¹P e deutério não é mostrado.
- O limite é de 100 átomos, sem contar os H, e uma substância por vez.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `js/grafo.js`, `js/rede.js` | molécula vira grafo, e a rede calcula δ e incerteza |
| `js/ambiente.js`, `js/vizinhanca.js` | vizinhança do átomo e busca dos carbonos parecidos |
| `js/previsao.js` | do SMILES aos sinais, com confiança e avisos |
| `js/espectro.js`, `js/estrutura.js` | desenho do espectro, do DEPT e da molécula |
| `js/saida.js` | listagem, CSV e imagens |
| `js/tela.js`, `js/pagina.js` | a página |
| `busca/` | pesquisa de molécula, igual em todas as ferramentas; o original fica no Hub |
| `visual/` | tema do Hub |
| `dados/` | rede e tabela de vizinhanças, geradas pelos programas de `treino/` |

## Testes

- `node testes/rodar.js`, ou `testes/testes.html` no navegador.
- `python testes/pagina.py chrome` ou `firefox`: usa a página como uma pessoa (precisa de selenium).

## Licenças

- O código é livre, sob a licença MIT (`LICENSE`).
- Os arquivos de `dados/` derivam do nmrshiftdb2 e seguem a licença dele: veja `dados/LICENCA.txt`.
- OpenChemLib (BSD), em `js/bibliotecas`.
- inchi-js (licença em `busca/inchi-LICENSE.txt`).
- Fonte IBM Plex Sans (OFL), em `visual`.

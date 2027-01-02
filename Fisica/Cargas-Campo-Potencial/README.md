# Cargas, Campo e Potencial

Mostra o campo, o potencial e as forças que um conjunto de cargas elétricas cria. Parte do FachiniChem Hub.

## Como usar

Abra `index.html` com dois cliques. Não precisa de internet.

- **Colocar:** escolha Carga + ou Carga − e clique na mesa. Arraste para mover; clique em uma carga para abrir a ficha dela, com valor, posição, força e cadeado.
- **Sonda:** o mouse lê E e V em qualquer ponto. No toque, segure o dedo. Pelo teclado, use as setas ou os campos x e y do quadro Conta.
- **Mapa e Relevo:** no relevo, a altura é o potencial. Arraste o fundo para girar.
- **Selos:** o que a página reconheceu, como ponto de campo nulo, dipolo e energia. Clique para ver no palco e na conta.
- **Ver a conta:** os cinco passos da força sobre uma carga, com as setas no palco.
- **Partícula de prova:** solta uma partícula de carga +e e massa 1 u, em câmera lenta.
- **Régua:** arraste para medir a distância e a diferença de potencial.
- **Corpos:** anel, disco, fio e esfera maciça, com a soma dos pedacinhos, os gráficos e a integral.
- **Teclado:** Tab passa pelas cargas, setas movem (Shift anda mais), Enter abre a ficha, Delete apaga, Esc fecha, Ctrl+Z desfaz e Ctrl+Y refaz.
- **Baixar:** imagem do palco em 2× e, nos corpos, os dados dos gráficos em CSV.

Os valores aceitam vírgula, potência e prefixo: `2,5`, `3 x 10^-6`, `4 µC`, `2 e`.

## Limites

- Até 12 cargas pontuais, paradas, no vácuo, todas no mesmo plano. V = 0 no infinito.
- A quantidade de linhas no desenho é uma guia; a intensidade é a da sonda.
- A altura do relevo é comprimida perto das cargas (tangente hiperbólica).
- O movimento da partícula é clássico; acima de 10% da velocidade da luz, a página avisa.
- São mostrados até 6 pontos de campo nulo, só os que estão no palco.

## Testes

Abra `testes/testes.html`: deve mostrar 0 falhas.

## Fontes e licenças

- Constantes: CODATA 2022.
- Fonte IBM Plex Sans, licença SIL Open Font License 1.1, em `visual/LICENCA-IBM-Plex.txt`.
- Nenhuma outra biblioteca.

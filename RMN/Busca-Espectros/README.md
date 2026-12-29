# Busca de Espectros

Recebe os sinais de ¹³C, de ¹H ou dos dois e mostra as moléculas já publicadas com o espectro mais parecido, com o endereço do artigo. Abre com dois cliques em `index.html` e funciona sem internet; só os endereços dos artigos usam a rede.

- **Base:** NMRexp (espectros tirados do material suplementar de artigos) e nmrshiftdb2. Os números estão em `docs/medidas.md`.
- **Conta:** as duas listas de sinais são alinhadas pelo δ. Um par custa a diferença entre os δ; um sinal sem par custa 3 ppm no ¹³C e 0,20 ppm no ¹H. No ¹H com integral, cada H vale um.
- **Abrir com:** com a pasta `Hub` no lugar dela, envia a molécula escolhida e os sinais medidos para outra ferramenta, e recebe sinais.
- **Limites:** só acha o que está na base; não usa multiplicidade nem J; não separa estereoisômeros; a base pode ter erros. Espectro parecido não prova a estrutura.

## Refazer a base

    python montar/ler.py pasta_com_os_parquet nmrshiftdb2withsignals.sd
    python montar/prever.py --listar
    node montar/grafos.js 0 1
    python montar/prever.py final.pt pasta_do_preditor
    python montar/montar.py

O começo de cada arquivo diz o que ele lê e grava. `final.pt` são os pesos do Preditor de ¹³C.

## Testes

    node testes/rodar.js
    python testes/pagina.py chrome|firefox
    node testes/medir/medir.js c 100 && node testes/medir/resumo.js

## Licença

O programa tem licença MIT (`LICENSE`). Os arquivos de `dados/`, `js/bibliotecas/` e as fontes têm licenças próprias (`dados/LICENCA.txt`).

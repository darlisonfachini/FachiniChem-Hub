# Visual das ferramentas

A pasta `visual` é a mesma em todas as ferramentas. Para dar o visual do Hub a uma ferramenta:

1. Copie `visual` para a pasta da ferramenta.
2. No `index.html`, carregue `visual/tema.css` antes do `estilo.css`.
3. No `estilo.css`, apague o bloco `:root` e as cores escritas à mão, e use as variáveis do tema (`--fundo`, `--painel`, `--campo`, `--realce`, `--borda`, `--texto`, `--texto-suave`, `--destaque`, `--erro`).
4. Copie do Perfil Molecular a barra de volta (`nav.volta`), que leva ao quadro da ferramenta (`../../Hub/index.html#` e o `id` dele em `AREAS`) e tem o nome dele, e o topo (`header.topo`), com a figura da caixa da ferramenta.

5. Para a cena viva no topo, carregue no fim do `index.html`, depois dos scripts da ferramenta, `../../Hub/js/dados-cafeina.js`, `../../Hub/js/cenas.js` e `../../Hub/js/topo.js`, este com `data-cena="Nome da ferramenta"`. Ela só se mexe com o mouse em cima. Sem a pasta `Hub`, fica a figura parada.

Se mudar o tema, mude aqui e copie a pasta de novo para cada ferramenta.

# Botão "Abrir com"

O botão leva a molécula ou os sinais da tela para outra ferramenta. Cada ferramenta só aparece na lista quando aproveita o que está na tela. Ele e a lista de ferramentas ficam no Hub, então só funcionam com a pasta `Hub` no lugar dela na árvore. Sem ela, a ferramenta abre normalmente, sem o botão. Para ligar uma ferramenta:

1. No `index.html`, antes do script da tela, carregue `../../Hub/js/ferramentas.js` e `../../Hub/js/abrir-com.js`, e deixe um `<div class="titulo-com-botao">` com o título e um `<span id="abrir-com"></span>`.
2. Para enviar: `const levar = window.AbrirCom?.montar(document.getElementById("abrir-com"), "Nome da ferramenta")`. O nome é o mesmo de `js/ferramentas.js`. Chame `levar?.(smiles)` sempre que a molécula mudar, ou `levar?.(null)` quando não houver nenhuma. Para levar também sinais ou a frequência, passe um objeto; os campos estão em `js/abrir-com.js`.
3. Para receber: quando a ferramenta estiver pronta, `window.AbrirCom?.recebido()` devolve o SMILES que veio no link, ou `null`. Leia-o como se a pessoa o tivesse digitado. `recebidos()` devolve tudo o que veio: molécula, listagens e solvente, ou núcleo, frequência e posições.
4. Em `js/ferramentas.js`, preencha `comMolecula`, `comSinais` ou `comConversao`.

# Pesquisa de molécula

A pasta `busca` é a mesma em todas as ferramentas que partem de uma molécula. Um campo só aceita nome em português ou inglês, SMILES, InChI, InChIKey, número CAS ou o conteúdo de um arquivo MOL. Para usar:

1. Copie `busca` para a pasta da ferramenta. Ela precisa também da OpenChemLib (`js/bibliotecas/openchemlib.js`, no Simulador de ¹H).
2. No `index.html`, carregue `busca/busca.css` antes do `estilo.css` e, antes do script da tela, a OpenChemLib, `busca/inchi.js`, `busca/traducao.js` e `busca/busca.js`.
3. Use um campo de texto de uma linha com o exemplo "Nome, SMILES, InChI, InChIKey ou CAS" e, abaixo dele, a dica: "Também dá para colar ou arrastar até aqui um arquivo MOL. Nome, CAS e InChIKey são enviados ao OPSIN e ao PubChem; o resto fica no seu computador."
4. Quando a pessoa enviar, `await Busca.buscar(texto)` devolve `{ formato, nome, fonte, estruturas: [{ smiles, sistematico }], aviso }`. Um erro `Busca.ErroDeBusca` já traz a mensagem para a tela. Nada vai à internet antes do envio.
5. Com mais de uma estrutura, `Busca.mostrarOpcoes(lugar, estruturas, usar)` mostra os desenhos para a pessoa escolher.
6. `Busca.aceitarMol(campo, aoLer, aoFalhar)` trata o arquivo MOL colado ou arrastado.
7. Mostre sempre o que foi entendido, com o serviço que respondeu.

O Perfil Molecular tem a própria leitura, com o RDKit, e aceita os mesmos formatos. Se mudar a pesquisa, mude aqui, rode `node testes/busca.js` e copie a pasta de novo para cada ferramenta.

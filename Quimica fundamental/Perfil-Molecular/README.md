# Perfil Molecular

Página que recebe uma molécula em qualquer representação e mostra todas as outras. É a segunda ferramenta do FachiniChem Hub; a primeira é a calculadora de ³J.

## Abrir

Dê dois cliques em `index.html`. Não é preciso instalar nada, e só as buscas precisam de internet. As bibliotecas somam cerca de 13 MB e ficam na própria pasta. O leitor de imagem soma mais 47 MB, carregados só quando você abre a primeira imagem.

## Usar

- Escreva ou cole um SMILES, um InChI ou o conteúdo de um arquivo MOL. A página descobre o formato e diz como leu.
- Abra ou arraste um arquivo `.mol`, `.sdf` ou `.smi`. De um arquivo com várias moléculas, ela lê a primeira.
- Abra, arraste ou cole (Ctrl+V) a imagem de uma molécula, em PNG, JPG, WebP, GIF ou BMP, de até 20 MB. A estrutura lida vai para o editor, e a imagem fica ao lado para conferir.
- Desenhe no editor. As representações acompanham o desenho.
- Escreva um nome, em português ou inglês, ou uma InChIKey, e clique em "Buscar". Um nome vai ao [OPSIN](https://www.ebi.ac.uk/opsin/) (EMBL-EBI) e, se preciso, ao [PubChem](https://pubchem.ncbi.nlm.nih.gov) (NIH); uma InChIKey, só ao PubChem.
- Escreva um número CAS, como `50-78-2`, e clique em "Buscar". Ele vai só ao PubChem. A página avisa se o número foi copiado errado.
- Em um texto que serve como SMILES e como nome, como "CO", use "Ler como nome" para trocar.
- Clique em "Buscar nomes e CAS" para ver o nome popular, o nome IUPAC (em inglês) e o número CAS que o PubChem dá à molécula. O nome popular vem em português quando a página o conhece. Um composto pode ter vários números CAS: aparece o que mais fontes citam.
- Com a pasta `Hub` no lugar dela, use "Abrir com" para levar a molécula a outra ferramenta, em uma aba nova.
- Gire o modelo 3D e baixe o arquivo MOL com as coordenadas.
- Veja quantos sinais de ¹H e ¹³C esperar e quais átomos dão cada um.
- Veja numa tabela o que cada carbono mostra no DEPT-135 e no DEPT-90.
- Veja a composição em massa, o padrão isotópico e o estado de oxidação de cada átomo.
- Escreva as porcentagens de uma análise elementar, como `C 40,0; H 6,7; O 53,3`, e receba a fórmula empírica. Com a massa molar, a página dá também a fórmula molecular.

Tudo é calculado no navegador. A molécula não é enviada: só saem do computador o nome, o número CAS ou a InChIKey, e só quando você clica em buscar.

## Limites atuais

- **A leitura de imagem erra: confira sempre.** Um erro costuma ser uma molécula parecida, com um carbono a menos ou outra estereoquímica. Na medição, a página acertou 93% das imagens impressas, 85% dos desenhos à mão com fundo limpo e 74% das fotos de desenho à mão. O aviso de leitura duvidosa pega a maior parte dos erros, mas não todos. O acerto real pode ser menor.
- O leitor lê uma molécula por imagem e recusa grupos genéricos (R, X) e abreviações que não conhece.
- O modelo de leitura é o [MolParser-Mobile-V2](https://huggingface.co/UniParser/MolParser-Mobile-V2), com licença CC BY-NC-SA 4.0: **não pode ter uso comercial**.
- Uma InChIKey só é aceita se a estrutura do PubChem gerar de volta a mesma InChIKey.
- Um InChI só é aceito se a estrutura montada gerar de volta o mesmo InChI. Os que têm deutério são recusados; use o SMILES.
- Um SMILES com `/` e `\` contraditórios em volta de uma dupla é lido sem a definição E/Z, como faz o RDKit.

- O padrão isotópico soma as combinações de mesmo número de massa, como um espectro de baixa resolução. Ele não prevê fragmentos nem adutos, como M+H.
- Os estados de oxidação seguem a escala de Pauling. Nela, C e Se têm o mesmo valor, e a ligação entre eles conta como neutra.
- A fórmula empírica aceita até 0,4 ponto de diferença em cada porcentagem.

## Arquivos

| Arquivo | Função |
|---|---|
| `index.html`, `estilo.css` | página e aparência |
| `visual/` | cores, letra e barra de volta do FachiniChem Hub, iguais em todas as ferramentas |
| `js/bibliotecas.js` | carrega o RDKit, a OpenChemLib e a inchi-js |
| `js/leitura.js` | descobre o formato e transforma tudo em MOL |
| `js/representacoes.js` | gera SMILES, InChI, InChIKey, fórmula, massa e SVG a partir do MOL |
| `js/estereo.js` | lista os estereoisômeros de uma estrutura sem definição |
| `js/propriedades.js` | calcula massa exata, logP, TPSA e contagens |
| `js/composicao.js` | calcula composição em massa, padrão isotópico, estados de oxidação e fórmula empírica |
| `js/isotopos.js` | massas e abundâncias dos isótopos, geradas por `scripts/gerar_isotopos.py`; não editar à mão |
| `js/modelo3d.js` | monta um confôrmero 3D de energia baixa (MMFF94) |
| `js/sinais.js` | conta os sinais esperados de RMN de ¹H e ¹³C |
| `js/imagem.js` | lê a imagem de uma molécula e devolve um SMILES |
| `js/servicos.js` | busca nome, número CAS e InChIKey, e os nomes e o CAS de uma molécula, no OPSIN e no PubChem |
| `js/tela.js` | campo de texto, editor, arquivos, imagens, botões, buscas, visor 3D e sinais |
| `js/bibliotecas/` | cópias geradas por `scripts/preparar_bibliotecas.py` e, as `leitor-*`, por `scripts/preparar_leitor.py`; não editar à mão |
| `scripts/gerar_referencia.py` | respostas do RDKit em Python para os testes |
| `testes/testes.html` | testes; abra no navegador |

## Bibliotecas

[RDKit](https://www.rdkit.org) 2026.9.3 (BSD de 3 cláusulas), [OpenChemLib JS](https://github.com/cheminfo/openchemlib-js) 9.26.0 (BSD de 3 cláusulas), inchi-js 0.2.0 (MIT), que embute a biblioteca InChI da IUPAC, e [3Dmol.js](https://3dmol.org) 2.5.5 (BSD de 3 cláusulas).

O leitor de imagem usa o [onnxruntime-web](https://github.com/microsoft/onnxruntime) 1.31.1 (MIT) e o modelo MolParser-Mobile-V2, da UniParser (CC BY-NC-SA 4.0), convertido para ONNX com pesos de 16 bits. Créditos e licenças em `js/bibliotecas/leitor-LICENSE.txt`.

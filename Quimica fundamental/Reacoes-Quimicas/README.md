# Reações Químicas

Ferramenta do FachiniChem Hub. Hoje ela lê uma equação química, encontra os coeficientes e, nas oxirreduções, monta as semirreações em meio ácido ou básico. Com só os reagentes, sugere os produtos. Também escreve as equações iônicas e monta a tabela de reação. As próximas etapas estão em `docs/superpowers/plans/`.

## Como abrir

Abra `index.html` com dois cliques. Funciona sem internet, menos a pesquisa de substância por nome, CAS ou InChIKey, que consulta o OPSIN e o PubChem. Testado no Chrome e no Firefox.

## O que aceita

- Fórmulas, com parênteses, colchetes e hidratos: `K4[Fe(CN)6]`, `CuSO4.5H2O`.
- Íons e elétrons: `Fe3+`, `MnO4-`, `SO4^2-`, `SO4{2-}`, `e-`.
- Nomes comuns em português, da lista em `js/nomes.js`.
- A molécula que vem do botão "Abrir com" de outra ferramenta do Hub entra na equação.
- `=`, `->` ou `→` como seta. Coeficientes já digitados são recalculados.

## Semirreações

- O meio vem do ácido ou da base da equação. Sem eles, os botões escolhem o meio.
- Equações iônicas podem omitir H₂O, H⁺ e OH⁻: `MnO4- + I- = MnO2 + I2`.
- Fora de água, como na combustão, aparece só a mudança do número de oxidação.
- Os íons saem das regras de solubilidade em `js/ions.js`; os números de oxidação, das regras em `js/redox.js`.

## Escrita na barra

- `js/notacao.js` lê LaTeX e variações (`MnO_4^{2-}`, `MnO{_4^(-4)}`, `\ce{SO4^2-}`, `\to`) e troca índices e cargas por caracteres Unicode enquanto se digita. O campo continua sendo de texto comum.
- A escrita do teclado (`MnO4-`, `Fe3+`) também aparece formatada, e a leitura é a mesma de antes.

## Sugestões

- `js/regras.js` tem as regras e as reações de livro-texto; `js/reagentes.js`, os reagentes da lista.
- Três respostas: a reação com a condição, "não reage" com o motivo, ou "não sei prever". Na dúvida, a resposta é a última.
- `js/pares-redox.js` tem as oxirreduções que dependem do meio e da concentração, com os potenciais e as fontes. Para corrigir um produto, basta mudar a linha. Em 28/12/2026 o Claude conferiu os produtos em fontes publicadas, e cada linha traz as suas. Nenhum químico conferiu a tabela, e a tela diz isso (`CONFERENCIA`).

## Tabela de reação

- Quantidade em g (com pureza), mol, mL (com mol/L) ou em excesso. Reagente sem quantidade conta como em excesso, com aviso.
- Massas atômicas padrão abreviadas da IUPAC, em `js/massas.js`.

## Limites

- As sugestões cobrem um ou dois reagentes, além da água.
- Quando há duas oxidações ou duas reduções independentes, como NO e NO₂ do mesmo ácido, a proporção não é única: mostra cada reação.
- Ao trocar o meio, não troca as substâncias: Fe²⁺ continua Fe²⁺ em meio básico.
- Não conhece abreviações como Ph, Et e Me.

## Testes

Abra `testes/testes.html`, que deve mostrar "0 falhas". Com Node.js e Playwright: `node testes/pagina.js`.

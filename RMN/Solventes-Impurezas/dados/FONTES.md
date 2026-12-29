# Fontes dos dados

Só os valores publicados estão aqui, em organização própria e com a fonte ao lado. Nenhum texto, tabela ou PDF dos artigos faz parte do repositório.

| Fonte | O que entra | Licença |
|---|---|---|
| Babij, N. R. e col. *Org. Process Res. Dev.* **2016**, *20*, 661-667. [10.1021/acs.oprd.5b00417](https://doi.org/10.1021/acs.oprd.5b00417) | 48 compostos em 6 solventes, das tabelas S1 a S12 do material suplementar | ACS AuthorChoice, uso não comercial |
| Fulmer, G. R. e col. *Organometallics* **2010**, *29*, 2176-2179. [10.1021/om100106e](https://doi.org/10.1021/om100106e) | 44 compostos em 12 solventes (tabelas 1 e 2), os sinais residuais dos solventes e a água | © American Chemical Society; só os valores, com citação. Antes de o site ficar público, pedir autorização à ACS |
| Cseri, L. e col. *ACS Sustainable Chem. Eng.* **2023**, *11*, 5696-5725. [10.1021/acssuschemeng.3c00244](https://doi.org/10.1021/acssuschemeng.3c00244) | 51 compostos em 8 solventes (tabelas 1 a 3) | CC BY 4.0 |

Parte dos valores de Babij vem de Gottlieb, H. E. e col. *J. Org. Chem.* **1997**, *62*, 7512-7515, com as correções descritas no material suplementar.

Para tirar uma fonte: `python3 dados/montar.py --sem fulmer2010`. Sem Fulmer saem também os sinais residuais dos solventes e a água, e a página deixa de reconhecê-los (os testes que dependem deles falham). Eles precisariam vir de outra fonte.

A multiplicidade dos sinais residuais não está nas tabelas de Fulmer: vem do número de H e D vizinhos.

## Conferência de Babij (28/12/2026)

- Duas leituras: texto do PDF (`extrair_babij.py`) e reconhecimento da imagem das páginas (`conferir_babij.py`). Em 720 linhas, discordaram em 2, por erro do reconhecimento de imagem (`7A1` por `7.11` e `7.A7` por `7.47`).
- 1.707 sinais lidos. Grupos do mesmo composto publicados na mesma faixa contam como um sinal.
- O grupo do *p*-xileno em 129,85 ppm (CD₃CN) está quebrado em três linhas no original e foi remontado.
- As faixas da ciclo-hexanona estão escritas ao contrário no original (1.84-1.86) e foram ordenadas.

Valores que destoam, mantidos como publicados:

- Butanona, CH₂ em D₂O: 3,18 ppm; nos outros solventes fica perto de 2,46. O CH₃ vizinho também destoa: 1,26, contra 0,91 a 1,06. Os dois levam uma nota na página.
- C=O em D₂O: vários compostos aparecem 4 a 9 ppm acima dos outros solventes. É coerente com ligação de hidrogênio com a água.

CAS e fórmulas foram comparados com a biblioteca `chemicals` (PyPI). O L-lactato de etila usa o CAS do isômero L, 687-47-8.

## Ordem das fontes

Quando o mesmo composto, solvente e núcleo está em mais de um artigo, vale Cseri, depois Babij, depois Fulmer. Exceção: ¹³C em D₂O, em que Babij e Fulmer valem antes de Cseri (veja abaixo). `montar.py` lista as diferenças acima de 0,03 ppm (¹H) e 0,3 ppm (¹³C).

## Conferência de Cseri (28/12/2026)

- No PDF, as tabelas são desenhos. `extrair_cseri.py` troca cada contorno pela letra correspondente (170 formas) e `conferir_cseri.py` lê os números de novo na imagem da página, com o tesseract. Dos 6.426 números, 16 não foram confirmados pela segunda leitura; nenhum indica troca de algarismo na primeira.
- 4.207 sinais lidos. Os números entre parênteses nos grupos, como CH₂ (3), são a numeração do artigo. O que é cada átomo foi atribuído pelo Hub, pela estrutura, pelo δ, pela multiplicidade e pela integral, porque as estruturas numeradas estão só no material suplementar.
- Em D₂O, o ¹³C usa outra referência (TSP). Nos dois compostos também medidos por Babij, os sete sinais comuns ficam 2,20 a 2,31 ppm acima. Os valores estão como publicados e levam o campo `escala`.

Erros do artigo, tratados em `CORRIGIR` e `extrair`:

- Dimetil isossorbida, tabela 1: a linha de H2a (OCH₃) repete os valores de H4. Os quatro valores ficaram de fora.
- TPGS-750-M: "3.63–6.54" em acetona e "0.19" em DMSO ficaram de fora; "351" em CDCl₃ foi lido como 3.51.
- bmim OAc, ¹H: os rótulos de H7 (acetato) e H1b (butil) estão trocados; a multiplicidade decide.
- bmim OAc, C5 em D₂O, "125.04/152.00": ficou 125.04. Nos outros pares com e sem deutério, diferentes em 0,01 a 0,03 ppm, ficou o primeiro valor.
- O componente principal do IRIS aparece como "2-methylpentanoate"; os sinais e o produto são do 2-metilglutarato de dimetila.

Mantidos como publicados, com nota: CH₃ do anel do limoneno em tolueno-d₈ (19,86) e CH para do ácido benzoico em tolueno-d₈ (137,48).

## Conferência de Fulmer (28/12/2026)

- 1.701 sinais lidos do texto do PDF e de novo na imagem (`conferir_fulmer.py`). De 1.719 números, só um 7,17 não foi confirmado pelo tesseract; está certo no original.
- Acetona em TFE-d₃: os valores de CO e CH₃ estão trocados no artigo (32,35 e 214,98) e foram destrocados, com nota.
- Éter dietílico, CH₂ em DMSO: 62,05; nos outros solventes fica perto de 66. Mantido, com nota.
- terc-Butanol e 2-propanol em CD₃OD (1,40 e 1,50) e piridina em CD₃CN (127,76): vale o valor de Babij.

Compostos sem CAS na tabela são misturas, produtos formados no tubo ou casos em que o número não foi confirmado.

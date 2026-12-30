# Solventes e impurezas

Mostra de que solvente ou impureza podem vir os sinais de um espectro de RMN de ¹H ou ¹³C, e consulta os deslocamentos publicados de 127 compostos em 12 solventes. Faz parte do FachiniChem Hub.

Para usar, abra `index.html` com dois cliques. Tudo roda no navegador, sem internet, e nada do que você escreve sai do computador.

## Uso

- **Identificar sinais:** escolha o solvente e o núcleo e escreva ou cole os δ, com ou sem a multiplicidade. A listagem do Processador Espectral é aceita, e o núcleo e o solvente escritos nela são reconhecidos.
- **Consultar tabela:** busque por nome, sigla ou CAS, ou deixe a busca vazia e escolha um solvente para ver todas as impurezas por δ. A tabela sai em CSV.
- **Abrir com:** com a pasta `Hub` no lugar dela, recebe os sinais de outra ferramenta e envia os que estão na tela para a Busca e o Verificador.

## Como os compostos são classificados

- **Combina bem:** o composto tem dois sinais ou mais, todos foram achados e nenhuma multiplicidade contradiz a tabela.
- **Possível:** falta um sinal, mas pelo menos dois foram achados; ou o composto só tem um.
- **Pouco provável:** faltam mais sinais ou a multiplicidade não bate. A lista mostra o motivo.

OH e NH não contam contra um composto, e carbono sem H pode faltar. A tolerância padrão é de 0,03 ppm em ¹H e 0,2 ppm em ¹³C.

## Limites

- "Combina bem" quer dizer que os sinais estão lá, não que o composto está. Em ¹H, compostos parecidos (alcanos, éteres de glicol) se confundem. Confirme com outro núcleo, com 2D ou com o composto puro. Os testes estão em `docs/medidas.md`.
- O δ muda com a concentração, a temperatura e o pH. Entre laboratórios, o ¹³C costuma variar mais que 0,2 ppm.
- Em D₂O, o ¹³C tem duas referências em uso, a cerca de 2,2 ppm uma da outra. A página pergunta qual é a sua.
- A integral não é usada, e a quantidade de impureza não é calculada.
- Um composto só é comparado nos solventes em que foi medido. Nada é estimado.

## Fontes

| Fonte | Compostos | Licença |
| --- | --- | --- |
| Cseri e col., 2023, [10.1021/acssuschemeng.3c00244](https://doi.org/10.1021/acssuschemeng.3c00244) | 51 | CC BY 4.0 |
| Babij e col., 2016, [10.1021/acs.oprd.5b00417](https://doi.org/10.1021/acs.oprd.5b00417) | 48 | ACS AuthorChoice, uso não comercial |
| Fulmer e col., 2010, [10.1021/om100106e](https://doi.org/10.1021/om100106e) | 44 | © American Chemical Society; só os valores, com citação |

A conferência, as correções e os erros achados nos artigos estão em `dados/FONTES.md`. `python dados/montar.py --sem fulmer2010` gera a tabela sem uma das fontes.

## Arquivos

| Arquivo | O que faz |
| --- | --- |
| `js/leitura.js` | lê os sinais digitados ou colados |
| `js/identificar.js` | compara com a tabela e classifica |
| `js/consulta.js` | busca, lista e CSV |
| `js/grafico.js` | desenho das linhas |
| `js/pagina.js`, `js/tela.js`, `js/tela-consulta.js` | a página |
| `dados/` | tabela, valores extraídos e os programas que os geram |
| `visual/` | tema do Hub |

## Testes

- `node testes/rodar.js`, ou `testes/testes.html` no navegador.
- `python testes/pagina.py chrome` ou `firefox`: usa a página como uma pessoa (precisa de selenium).
- `testes/medir/`: misturas simuladas e espectros reais do nmrshiftdb2.

## Licenças

- O código é livre, sob a licença MIT (`LICENSE`). Ela não cobre os valores de `dados/`, que seguem as fontes acima. O uso não comercial vale para a ferramenta enquanto ela tiver os valores de Babij.
- Fonte IBM Plex Sans (OFL), em `visual`.

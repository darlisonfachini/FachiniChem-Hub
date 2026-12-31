# Ciclo de Born-Haber

Abra index.html com dois cliques. Em **Exemplos NBS**, escolha um dos 187 sais completos e uma incógnita. A página preenche as demais etapas, calcula o valor e traça o ciclo automaticamente. Comece com NaCl e compare CaF₂ e AlF₃ para ver o efeito das ionizações sucessivas.

O catálogo inicial inclui fluoretos, cloretos, brometos, iodetos e hidretos de Li, Na, Cs, Mg, Ca, Sr e Ba, quatro haletos de Ag e AlF₃. O SrCl₂ é a forma α. O tratamento com íons gasosos é um caminho termoquímico formal e não determina o caráter da ligação no sólido.

## Dados próprios

O primeiro acesso copia o exemplo atual para edição. Ao mudar o símbolo ou a carga de um íon, a página preenche com a NBS o que ela traz e diz o que falta. Os modos mantêm entradas separadas durante a sessão. Digite símbolos com maiúsculas e minúsculas corretas e selecione cargas de módulo 1 a 3. O programa deduz a menor proporção neutra. Escolha a incógnita, informe os outros valores e pressione **Calcular**.

Use entalpias em kJ/mol a 298,15 K e 1 bar. A atomização é por mol de átomos gasosos a partir do estado padrão. Para Cl₂(g) é metade da dissociação. Para Br₂(l) e I₂(s), inclui a mudança de fase. Cada captura é a entalpia da etapa com sinal, negativa quando libera calor. Uma afinidade dada como energia liberada positiva deve ter o sinal convertido. Não misture valores de ionização espectroscópicos com entalpias de outra convenção para o elétron.

A soma das atomizações, ionizações, capturas e formação da rede, ponderadas pelos coeficientes, dá a entalpia padrão de formação do sólido. A formação da rede parte dos íons gasosos. A dissociação corresponde à reação inversa. As duas são entalpias, não energias internas.

Aceita ponto, vírgula e notação científica. Limite numérico de módulo 10⁹ kJ/mol nas entradas. O modelo não verifica existência do composto, estabilidade ou estrutura. Exclui hidratos e íons poliatômicos. Não há consultas externas ou gravação dos dados.

## Origem e licença

[NIST, NBS Tables](https://data.nist.gov/od/id/mds2-2124), [planilha](https://data.nist.gov/od/ds/mds2-2124/NBS_Tables%20Library.xlsx), [licença de dados NIST](https://www.nist.gov/open/license). Recorte da coluna H em 30/12/2026. Cada par de js/dados.js contém a linha original e a entalpia de formação. As diferenças entre íons sucessivos seguem a convenção da própria tabela. A entalpia de rede dos exemplos deriva da formação do sólido menos a soma das formações dos íons gasosos. As incógnitas dos exemplos são reconstruções dos mesmos dados. Valores em comum com Termoquimica-Reacoes usam a mesma base.

Símbolos e nomes de elementos do Hub via Lei-Hess/js/elementos.js. Tema do Hub e fonte IBM Plex Sans sob SIL Open Font License, incluída em visual/LICENCA-IBM-Plex.txt. Sem bibliotecas externas.

Abra testes/testes.html para repetir os 84 testes.

## Ampliação de 31/12/2026

- 187 sais completos: os 40 iniciais e mais 147 haletos e hidretos, de K, Rb, Be, metais de transição, Pb, Sn, Tl e lantanídeos, entre outros.
- 83 óxidos e sulfetos. A NBS não traz a segunda captura do O e do S, porque O²⁻ e S²⁻ não existem isolados. A página abre os dados próprios com o resto preenchido e pede só esse valor.
- Os íons podem ser escritos como Mg^{2+}. Os campos aceitam LaTeX, como `1{,}5 \times 10^{-3}`. Ao sair do campo, o número volta em escrita comum, sem notação com "e".
- Sólidos de forte caráter covalente, como AlCl₃ e HgI₂, trazem um aviso.
- Quando há mais de uma forma cristalina, vale a de menor ΔfH°.
- A 1ª ionização do Na é 502,0 kJ/mol aqui e cerca de 496 nos livros. As duas estão certas: cada etapa a 298,15 K difere da energia a 0 K em cerca de 5/2 RT, 6,2 kJ/mol. Na rede, essa parte se cancela.

Tudo da mesma planilha da NBS, com a linha de cada valor em js/mais-dados.js.

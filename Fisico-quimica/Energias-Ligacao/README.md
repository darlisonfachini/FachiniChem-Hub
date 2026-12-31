# ΔH por energias de ligação

Abra index.html com dois cliques. A formação de HCl já aparece resolvida. Escolha entre 65 reações gasosas e use **Inverter reação** para trocar os lados. As barras mostram os totais positivos de energia absorvida e liberada na mesma escala.

**Dados próprios** copia o exemplo selecionado no sentido atual. Adicione ou remova linhas e escolha uma das 74 ligações ou **Outra ligação** para digitar o nome. Confira quantidade e D antes de calcular. Voltar aos exemplos substitui a edição manual. Nada é enviado a serviços externos ou salvo pela ferramenta.

## Modelo

ΔH ≈ Σ nD das ligações quebradas − Σ nD das formadas, em kJ/mol da reação escrita. Positivo indica absorção e negativo indica liberação. Quantidades iguais com mesmo nome e D se anulam na diferença. As barras conservam os totais de cada lado. Cada ligação dupla ou tripla conta uma vez. Use valores positivos entre 10⁻⁹ e 10⁹, inclusive. Aceita vírgula, ponto decimal, frações como 1/2 e notação científica.

A 298,15 K e 1 bar, D é a entalpia de dissociação da molécula diatômica ou a média de atomização por ligação equivalente em H₂O, NH₃, CH₄ e CO₂. Transferir médias para outro ambiente químico introduz incerteza. Os treze primeiros exemplos usam as próprias moléculas de referência, por isso reproduzem a soma das entalpias de formação. Br₂, I₂ e H₂O estão na fase gasosa. Não há correção para outras fases, previsão de produtos, mecanismo, energia de ativação ou verificação de estruturas no modo manual. Confira a contagem e o balanceamento.

## Fontes e licenças

[NIST, The NBS Tables of Chemical Thermodynamic Properties](https://data.nist.gov/od/id/mds2-2124), [planilha](https://data.nist.gov/od/ds/mds2-2124/NBS_Tables%20Library.xlsx), [licença de dados NIST](https://www.nist.gov/open/license). Recorte de 30/12/2026 da coluna H. Linhas indicadas em js/dados.js. Para cada molécula, subtrai-se sua entalpia de formação da soma das entalpias de formação dos átomos gasosos e divide-se pelo número de ligações equivalentes. Dados moleculares comuns a Termoquimica-Reacoes. Valores próprios fornecidos pelo usuário.

Tema do Hub e fonte IBM Plex Sans sob SIL Open Font License, incluída em visual/LICENCA-IBM-Plex.txt. Sem bibliotecas externas. Abra testes/testes.html para repetir os 43 testes.

## Ampliação de 31/12/2026

- 74 ligações e 65 reações. Para uma ligação que divide a molécula com outras, como C–C no etano, descontam-se as outras com o valor de referência delas.
- Cada reação pronta mostra também o ΔH° pelas entalpias de formação. A diferença é o erro do método: ela chega a 205 kJ/mol na hidrogenação do benzeno, por causa da ressonância, e a 188 na síntese do ácido acético, com o sinal trocado. A página avisa.
- Energias com uma casa decimal. A conta usa os valores completos.
- Os campos aceitam LaTeX, como `1{,}5 \times 10^{-3}`. Ao sair do campo, o número volta em escrita comum, sem notação com "e". O nome da ligação também: `C \equiv N`.

Dados em js/mais-dados.js: NBS, com a linha, e, para seis hidrocarbonetos, [Active Thermochemical Tables (ATcT) 1.112](https://atct.anl.gov), Argonne National Laboratory, lidas na transcrição da biblioteca [chemicals](https://github.com/CalebBell/chemicals) (MIT), porque a página do ATcT não permitiu conferir cada valor.

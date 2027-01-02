// Os cartões do circuito no tempo: o que o capacitor ou o indutor vê, a constante τ, a exponencial, e o RLC em série.
const ContaTempo = (() => {
  const { linha, cartao, fracao, raiz } = Formula;
  const u = (valor, unidade) => Unidades.formatar(valor, unidade, 4);
  const LETRA = { C: ["<i>v</i>", "V", "tensão"], L: ["<i>i</i>", "A", "corrente"] };
  const sup = texto => `<sup>${texto}</sup>`;

  function primeira(caixa, conta) {
    const { alvo, R, tau, inicial, final } = conta;
    const [x, unidade, nome] = LETRA[alvo.tipo];
    const peca = Pecas.nomeDe(alvo.peca);
    const capacitor = alvo.tipo === "C";
    const quem = capacitor ? "o capacitor" : "o indutor";
    caixa.append(cartao(1, `O circuito visto por ${peca}`, `<p>Tire ${quem}, desligue as fontes (bateria vira fio, fonte de corrente abre) e olhe para dentro do circuito pelos dois pontos dele. A resistência que aparece é</p>${linha(`<i>R</i> = <b>${u(R, "Ω")}</b>`)}`, true));
    caixa.append(cartao(2, "A constante de tempo", `${linha(capacitor ? `τ = <i>R</i>·<i>C</i> = ${u(R, "Ω")} · ${u(alvo.valor, "F")} = <b>${u(tau, "s")}</b>` : `τ = ${fracao("<i>L</i>", "<i>R</i>")} = ${fracao(u(alvo.valor, "H"), u(R, "Ω"))} = <b>${u(tau, "s")}</b>`)}<p>A cada τ, a distância até o valor final cai para 37% da que era. Depois de 5τ, falta menos de 1%.</p>`, true));
    caixa.append(cartao(3, "De onde sai e aonde chega", `<p>A ${nome} ${capacitor ? "do capacitor" : "do indutor"} não salta: em <i>t</i> = 0 ela ainda é a de antes. No fim, ${capacitor ? "o capacitor é um circuito aberto" : "o indutor é um fio"}.</p>${linha(`${x}(0) = <b>${u(inicial, unidade)}</b>&emsp; ${x}(∞) = <b>${u(final, unidade)}</b>`)}`));
    const parte = inicial - final;
    const resto = `${parte < 0 ? "−" : final === 0 ? "" : "+"} ${u(Math.abs(parte), unidade)} · e${sup(`−<i>t</i>/${u(tau, "s")}`)}`;
    const zero = Math.abs(final) < 1e-9 * Math.abs(parte);
    caixa.append(cartao(4, "A exponencial com números", parte === 0
      ? `<p>O valor inicial já é o final: nada muda.</p>${linha(`${x}(<i>t</i>) = <b>${u(final, unidade)}</b>`)}`
      : `${linha(`${x}(<i>t</i>) = ${x}(∞) + [${x}(0) − ${x}(∞)]·e${sup("−<i>t</i>/τ")}`)}${linha(`${x}(<i>t</i>) = <b>${zero ? "" : u(final, unidade)} ${zero ? resto.replace("+ ", "") : resto}</b>`)}${linha(`Em <i>t</i> = τ: ${x} = ${u(final + parte / Math.E, unidade)}`)}`, true));
  }

  function segunda(caixa, conta) {
    const { R, L, C, alfa, w0, tipo, wd, final, envoltoria } = conta;
    const r = valor => `${Numeros.formatar(valor, 4)} s⁻¹`;
    caixa.append(cartao(1, "O amortecimento e a frequência natural", `${linha(`α = ${fracao("<i>R</i>", "2<i>L</i>")} = ${fracao(u(R, "Ω"), `2 · ${u(L, "H")}`)} = <b>${r(alfa)}</b>`)}${linha(`ω<sub>0</sub> = ${fracao("1", raiz("<i>LC</i>"))} = ${fracao("1", raiz(`${u(L, "H")} · ${u(C, "F")}`))} = <b>${r(w0)}</b>`)}`, true));
    const sinal = { subamortecido: "&lt;", "crítico": "=", superamortecido: "&gt;" }[tipo];
    const textos = {
      subamortecido: "O resistor gasta pouco: a energia vai e volta entre o capacitor e o indutor, e a tensão oscila cada vez menos.",
      "crítico": "É o limite entre oscilar e não oscilar: o caminho mais rápido até o valor final sem passar dele e voltar.",
      superamortecido: "O resistor gasta muito: a tensão chega devagar ao valor final, sem oscilar."
    };
    caixa.append(cartao(2, `${tipo[0].toUpperCase()}${tipo.slice(1)}: α ${sinal} ω<sub>0</sub>`, `<p>${textos[tipo]}</p>${linha(`Seria crítico com <i>R</i> = 2${raiz("<i>L</i>/<i>C</i>")} = <b>${u(2 * Math.sqrt(L / C), "Ω")}</b>`)}`, true));
    if (tipo === "subamortecido") {
      caixa.append(cartao(3, "A oscilação e a envoltória", `${linha(`ω = ${raiz("ω<sub>0</sub>² − α²")} = <b>${r(wd)}</b>&emsp; período <i>T</i> = 2π/ω = <b>${u(2 * Math.PI / wd, "s")}</b>`)}<p>As curvas tracejadas do gráfico cercam a tensão do capacitor:</p>${linha(`${u(final, "V")} ± ${u(envoltoria, "V")} · e${sup("−α<i>t</i>")}`)}`));
    } else if (tipo === "superamortecido") {
      const d = Math.sqrt(alfa * alfa - w0 * w0);
      caixa.append(cartao(3, "Duas exponenciais", `<p>A solução é a soma de duas quedas, uma lenta e uma rápida:</p>${linha(`1/(α − ${raiz("α² − ω<sub>0</sub>²")}) = <b>${u(1 / (alfa - d), "s")}</b>&emsp; 1/(α + ${raiz("α² − ω<sub>0</sub>²")}) = <b>${u(1 / (alfa + d), "s")}</b>`)}`));
    }
  }

  function montar(caixa, r) {
    const um = Tempo.primeiraOrdem(r);
    const dois = Tempo.segundaOrdem(r);
    if (um) primeira(caixa, um);
    else if (dois) segunda(caixa, dois);
    else caixa.append(cartao(1, "Por que não há uma fórmula curta", `<p>${!r.estado.size ? "Sem capacitor nem indutor, nada fica guardado: em cada instante, as correntes seguem as tensões das fontes naquele momento." : r.elementos.some(e => e.tipo === "CA") ? "Com fonte alternada, o começo soma uma parte que some e uma que continua oscilando." : "Com mais de um capacitor ou indutor, a resposta soma várias exponenciais, e às vezes oscilações."} A página resolve o circuito passo a passo, e o gráfico mostra a soma pronta.</p>`, true));
    caixa.append(cartao(null, "Como a página calculou", `<p>Dividiu ${u(r.duracao, "s")} em ${r.passos.toLocaleString("pt-BR")} passos e, em cada um, trocou capacitores e indutores por resistores com uma fonte (regra do trapézio; nos dois primeiros, Euler implícito). Com metade dos passos, as curvas mudam ${r.diferenca < 1e-6 ? "menos de 0,0001" : Numeros.formatar(100 * r.diferenca, 2)}% do valor máximo.</p>${r.preciso ? "" : "<p><b>Atenção:</b> mesmo com o máximo de passos, as curvas ainda mudam mais de 0,1%. Escolha uma duração menor.</p>"}`));
  }
  return { montar };
})();

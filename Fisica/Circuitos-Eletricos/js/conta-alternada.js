// Os cartões da corrente alternada: impedâncias, corrente e tensões, potências e ressonância.
const ContaAlternada = (() => {
  const { linha, cartao, tabela, fracao, raiz } = Formula;
  const { modulo, fase } = Complexo;
  const R2 = Math.SQRT2;
  const u = (valor, unidade) => Unidades.formatar(valor, unidade, 4);
  const limpo = (parte, z) => (Math.abs(parte) < 1e-7 * modulo(z) ? 0 : parte);
  const graus = valor => `${Unidades.simples(Math.abs(valor) < 5e-4 ? 0 : valor < -179.9995 ? 180 : valor, Math.abs(valor) >= 100 ? 5 : 4)}°`;

  // 95,24 − 21,28i Ω
  function escreverZ(z) {
    const [re, im] = z.map(parte => limpo(parte, z));
    if (!re && !im) return "0 Ω";
    const [prefixo, fator] = Unidades.prefixoDe(modulo(z), 4) || ["", 1];
    const parte = valor => Unidades.simples(Math.abs(valor) / fator, 4);
    const imaginaria = `${parte(im)}i`;
    if (!im) return `${parte(re)} ${prefixo}Ω`;
    if (!re) return `${im < 0 ? "−" : ""}${imaginaria} ${prefixo}Ω`;
    return `${re < 0 ? "−" : ""}${parte(re)} ${im < 0 ? "−" : "+"} ${imaginaria} ${prefixo}Ω`;
  }
  const adianto = graus => (Math.abs(graus) < 5e-4 ? "em fase com a tensão" : graus > 0 ? "adiantada em relação à tensão" : "atrasada em relação à tensão");

  function montar(caixa, pronto, r, { rlc, ressonancias, corte }) {
    const { elementos, fontes } = pronto;
    const w = 2 * Math.PI * r.frequencia;
    const nome = e => Pecas.nomeDe(e.peca);
    const passivos = elementos.filter(e => ["R", "lampada", "L", "C", "semFim"].includes(e.tipo));
    const formula = { R: () => "<i>R</i>", lampada: () => "<i>R</i>", L: () => "iω<i>L</i>", C: () => "−i/(ω<i>C</i>)", semFim: () => "o resto da rede" };
    caixa.append(cartao(1, "A impedância de cada peça", `<p>A impedância <i>Z</i> = <i>R</i> + i<i>X</i> faz o papel da resistência. A parte <i>R</i> gasta energia; a parte <i>X</i> guarda e devolve. Nesta frequência, ω = 2π<i>f</i> = ${Numeros.formatar(w, 4)} rad/s.</p>${tabela(["Peça", "Fórmula", "Impedância"], passivos.map(e => [nome(e), formula[e.tipo](), escreverZ(r.porId.get(e.id).z)]))}`, true));
    if (r.Z) {
      const f = fase(r.Z);
      caixa.append(cartao(2, "A impedância que a fonte vê", `${linha(`<i>Z</i> = <b>${escreverZ(r.Z)}</b>`)}${linha(`|<i>Z</i>| = <b>${u(modulo(r.Z), "Ω")}</b>&emsp; fase = <b>${graus(f)}</b>`)}<p>${Math.abs(f) < 5e-4 ? "Só há parte resistiva: corrente e tensão andam juntas." : f > 0 ? "Fase positiva: o circuito se comporta como indutor." : "Fase negativa: o circuito se comporta como capacitor."}</p>`, true));
    }
    const linhas = elementos.filter(e => !["chave", "voltimetro"].includes(e.tipo)).map(e => {
      const { v, i } = r.porId.get(e.id);
      const [mv, mi] = [modulo(v), modulo(i)];
      // Na fonte, a corrente que ela entrega.
      const corrente = e.tipo === "CA" ? [-i[0], -i[1]] : i;
      const angulo = valor => (modulo(valor) < 1e-12 ? "" : graus(fase(valor)));
      return [nome(e), u(mv, "V"), u(mv / R2, "V"), angulo(v), u(mi, "A"), u(mi / R2, "A"), angulo(corrente)];
    });
    caixa.append(cartao(3, "Tensão e corrente em cada peça", `<p>Amplitude é o valor máximo; eficaz é a amplitude dividida por √2, e é o que um multímetro mostra. As fases são medidas a partir de um seno que começa em zero.</p>${tabela(["Peça", "Tensão, amplitude", "Tensão, eficaz", "Fase", "Corrente, amplitude", "Corrente, eficaz", "Fase"], linhas)}`, true));
    if (fontes.length === 1) {
      const [P, Q] = r.S.map(parte => limpo(parte, r.S));
      const S = modulo(r.S);
      const defasagem = r.Z ? -fase(r.Z) : 0;
      caixa.append(cartao(4, "Potências", S > 0
        ? `${linha(`Média: <i>P</i> = <b>${u(P, "W")}</b>`)}${linha(`Reativa: <i>Q</i> = <b>${u(Q, "var")}</b>`)}${linha(`Aparente: <i>S</i> = <i>V</i><sub>ef</sub>·<i>I</i><sub>ef</sub> = <b>${u(S, "VA")}</b>`)}${linha(`Fator de potência = ${fracao("<i>P</i>", "<i>S</i>")} = <b>${Unidades.simples(P / S, 4)}</b>`)}<p>A corrente está ${Math.abs(defasagem) < 5e-4 ? "" : `${graus(Math.abs(defasagem))} `}${adianto(defasagem)}. A potência média é a que o circuito gasta; a reativa vai e volta entre a fonte e os campos.</p>`
        : "<p>Não passa corrente: as potências são zero.</p>"));
    }
    if (rlc) {
      caixa.append(cartao(5, "A ressonância do RLC em série", `<p>Em <i>f</i><sub>0</sub>, as reatâncias do indutor e do capacitor se cancelam, e só sobra o resistor: a corrente é a maior possível.</p>${linha(`<i>f</i><sub>0</sub> = ${fracao("1", `2π${raiz("<i>LC</i>")}`)} = <b>${u(rlc.f0, "Hz")}</b>`)}${Number.isFinite(rlc.Q) ? `${linha(`<i>Q</i> = ${fracao("2π<i>f</i><sub>0</sub><i>L</i>", "<i>R</i>")} = <b>${Numeros.formatar(rlc.Q, 4)}</b>`)}${linha(`Largura de banda = ${fracao("<i>f</i><sub>0</sub>", "<i>Q</i>")} = <b>${u(rlc.banda, "Hz")}</b>`)}<p>A banda é a faixa em que a potência fica acima da metade da máxima. Quanto maior <i>Q</i>, mais estreito o pico.</p>` : "<p>Sem resistor, o pico não tem limite.</p>"}`, true));
    } else if (ressonancias.length) {
      caixa.append(cartao(5, "Onde a parte reativa some", `<p>Tensão e corrente da fonte ficam em fase em ${ressonancias.map(f => `<b>${u(f, "Hz")}</b>`).join(" e ")}.</p>`, true));
    }
    if (pronto.infinito) {
      const bloqueia = r.Z && Math.abs(r.Z[0]) < 1e-6 * modulo(r.Z);
      const temR = pronto.infinito.rede.elementos.some(e => e.tipo === "R");
      caixa.append(cartao(caixa.querySelectorAll(".cartao").length + 1, "A rede sem fim em corrente alternada", `<p>Vista da entrada, a rede vale <i>X</i>, e tirar uma célula não muda nada. Das duas raízes da equação, vale a da onda que diminui de uma célula para a outra.</p>${temR ? "" : `<p>${bloqueia ? "Aqui a rede bloqueia: a onda morre nas primeiras células e volta. A impedância não tem parte resistiva." : "Não há nenhum resistor, e mesmo assim a impedância tem uma parte resistiva. A energia entra e viaja para sempre pelas células: para a fonte, é como se fosse gasta."}</p>`}${corte ? linha(`Corte: <i>f</i> = ${fracao("1", `π${raiz("<i>LC</i>")}`)} = <b>${Numeros.formatar(corte, 5).includes("×") ? u(corte, "Hz") : `${Numeros.formatar(corte, 5)} Hz`}</b>`) : ""}`, true));
    }
  }
  return { montar, escreverZ, graus };
})();

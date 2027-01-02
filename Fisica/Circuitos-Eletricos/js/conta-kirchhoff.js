// Os sete cartões de Kirchhoff, dos ramos às potências.
const ContaKirchhoff = (() => {
  const { linha, cartao, tabela } = Formula;
  const { criar } = Ficha;
  const amperes = i => Unidades.formatar(i, "A", 4);
  const I = n => `<i>I</i><sub>${n}</sub>`;
  const nomeNo = n => String.fromCharCode(97 + n);
  const puro = valor => Unidades.paraCampo(Math.abs(valor) < 1e-12 ? 0 : valor, 5);

  // Soma com sinais: + 2·I₁ − 3·I₂. termos: [[ramo, fator]].
  function soma(termos) {
    return termos.map(([ramo, fator], n) => {
      const sinal = fator < 0 ? (n ? " − " : "−") : n ? " + " : "";
      const modulo = Math.abs(fator);
      return `${sinal}${modulo === 1 ? "" : `${puro(modulo)}·`}${I(ramo.nome)}`;
    }).join("");
  }
  const juntar = termos => {
    const porRamo = new Map();
    for (const [ramo, fator] of termos) porRamo.set(ramo, (porRamo.get(ramo) || 0) + fator);
    return [...porRamo].filter(([, fator]) => fator !== 0).sort(([x], [y]) => x.nome - y.nome);
  };
  const equacaoDosNos = ({ termos }) => `${soma(termos)} = 0`;
  const equacaoDaMalha = ({ termos, fem }) => `${juntar(termos).length ? soma(juntar(termos)) : "0"} = ${puro(fem)}`;

  // app.acenderVolta(malha ou null) desenha a volta no palco.
  function montar(caixa, { equacoes, porId, elementos }, app) {
    if (!equacoes) {
      caixa.append(criar("p", "", "O circuito não fecha nenhuma volta: não passa corrente, e a tensão da fonte aparece inteira onde ele está aberto."));
      return;
    }
    const { ramos, nos, leiDosNos, malhas } = equacoes;
    const nome = no => nomeNo(nos.indexOf(no));
    const porCartao = (n, titulo, html, aberto) => {
      const feito = cartao(n, titulo, html, aberto);
      caixa.append(feito);
      return feito.lastElementChild;
    };

    const caminho = ramo => (nos.length > 1 ? `de ${nome(ramo.de)} para ${nome(ramo.para)}` : "a volta inteira");
    const um = porCartao(1, "Uma corrente para cada ramo", `<p>Um ramo é um caminho sem bifurcação: a corrente nele é uma só. O sentido é uma escolha, e o sinal da resposta dirá se ela estava certa.</p>
      ${tabela(["Corrente", "Sentido escolhido", "Passa por"], ramos.map(ramo => [I(ramo.nome), caminho(ramo), ramo.pecas.map(({ e }) => Pecas.nomeDe(e.peca)).join(", ")]))}`, true);
    um.append(Ficha.botao("Ver os ramos no palco", app.verRamos, "pequeno"));

    porCartao(2, "Lei dos nós: o que entra é o que sai", leiDosNos.length
      ? `<p>Corrente que chega entra com +; a que sai, com −. Com ${nos.length} nós, ${leiDosNos.length === 1 ? "basta uma equação" : `bastam ${leiDosNos.length} equações`}: a do último nó repete as outras.</p>${leiDosNos.map(lei => linha(`Nó ${nome(lei.no)}: ${equacaoDosNos(lei)}`)).join("")}`
      : "<p>O circuito é uma volta só, sem bifurcação: a corrente é a mesma em todos os pontos, e não há equação de nó.</p>");

    const tres = porCartao(3, "Lei das malhas: em uma volta, a tensão soma zero", `<p>Cada resistor percorrido no sentido da corrente faz a tensão cair <i>R</i>·<i>I</i>. As baterias ficam do outro lado: + quando a volta sai pelo polo positivo. ${malhas.length > 1 ? "Passe o mouse em uma equação, ou chegue nela com Tab, para ver a volta no palco." : ""} Resistências em Ω, tensões em V, correntes em A.</p>`);
    malhas.forEach((malha, n) => {
      const volta = criar("p", "formula volta-malha");
      volta.tabIndex = 0;
      volta.innerHTML = `Malha ${n + 1}: ${equacaoDaMalha(malha)}`;
      for (const evento of ["pointerenter", "focus"]) volta.addEventListener(evento, () => app.acenderVolta(malha));
      for (const evento of ["pointerleave", "blur"]) volta.addEventListener(evento, () => app.acenderVolta(null));
      tres.append(volta);
    });
    if (ramos.some(ramo => ramo.fonte)) tres.append(criar("p", "", "Nenhuma malha passa pela fonte de corrente: a tensão nela só se conhece depois."));

    const fixas = ramos.filter(ramo => ramo.fonte);
    porCartao(4, "O sistema com números", `<p>${ramos.length} ${ramos.length === 1 ? "corrente e uma equação" : `correntes e ${leiDosNos.length + malhas.length + fixas.length} equações`}:</p>
      ${[...leiDosNos.map(equacaoDosNos), ...malhas.map(equacaoDaMalha), ...fixas.map(ramo => `${I(ramo.nome)} = ${puro(-ramo.fonte.sinal * ramo.fonte.e.valor)}`)].map(texto => linha(texto)).join("")}`);
    porCartao(5, "A solução", linha(ramos.map(ramo => `${I(ramo.nome)} = <b>${amperes(ramo.i)}</b>`).join("&emsp; ")), true);

    const contrarias = ramos.filter(ramo => ramo.i < 0);
    const nenhuma = ramos.filter(ramo => ramo.i === 0);
    porCartao(6, "O que diz o sinal", contrarias.length
      ? contrarias.map(ramo => {
        const bateria = ramo.pecas.find(({ e }) => e.tipo === "V");
        return `<p>${I(ramo.nome)} deu negativa: a corrente vai no sentido contrário ao desenhado${nos.length > 1 ? `, de ${nome(ramo.para)} para ${nome(ramo.de)}` : ""}, com ${amperes(-ramo.i)}.${bateria && bateria.sinal < 0 ? ` Ela entra pelo polo positivo da bateria ${Pecas.nomeDe(bateria.e.peca)}, que está recebendo energia.` : ""}</p>`;
      }).join("")
      : `<p>Nenhuma corrente deu negativa: todas vão no sentido escolhido.${nenhuma.length ? ` Em ${nenhuma.map(ramo => I(ramo.nome)).join(" e ")} não passa corrente.` : ""}</p>`);

    const watts = p => Unidades.formatar(p, "W", 4);
    const conta = elementos.map(e => ({ e, ...porId.get(e.id) })).filter(({ e, i }) => i !== 0 && ["V", "I", "R", "lampada"].includes(e.tipo));
    const fontes = conta.filter(({ e }) => Kirchhoff.FONTES.has(e.tipo));
    const resistores = conta.filter(({ e }) => !Kirchhoff.FONTES.has(e.tipo));
    // A resistência interna gasta dentro da bateria: V·I nos polos já desconta isso.
    const total = lista => lista.reduce((acumula, { p }) => acumula + p, 0);
    porCartao(7, "As potências fecham", `<p><i>P</i> = <i>V</i>·<i>I</i>. O que as fontes entregam é o que os resistores gastam.</p>
      ${tabela(["Peça", "Tensão", "Corrente", "Potência"], [...fontes.map(({ e, v, i, p }) => [Pecas.nomeDe(e.peca), Unidades.formatar(Math.abs(v), "V", 4), amperes(Math.abs(i)), p <= 0 ? `entrega ${watts(-p)}` : `recebe ${watts(p)}`]), ...resistores.map(({ e, v, i, p }) => [Pecas.nomeDe(e.peca), Unidades.formatar(Math.abs(v), "V", 4), amperes(Math.abs(i)), `gasta ${watts(p)}`])])}
      ${linha(`Fontes: <b>${watts(-total(fontes))}</b> = resistores: <b>${watts(total(resistores))}</b>`)}`);
  }
  return { montar, nomeNo };
})();

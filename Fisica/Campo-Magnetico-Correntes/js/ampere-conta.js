// Os cartões da conta e as fichas do modo Lei de Ampère.
const AmpereConta = (() => {
  const { u, n4, metros, fracao, linha, tabela, campo, escolha } = Comum;
  const { criar, botao } = Ficha;
  const MU = "μ<sub>0</sub>";
  const A = I => `${I > 0 ? "+" : ""}${u(I, "A")}`;
  const TM = (valor, algarismos = 4) => u(valor, "T·m", algarismos);

  // constante: { B, volta } quando B não muda ao longo da curva.
  function cartoes({ fios, feito, constante, nota, noMeio }) {
    if (!fios.length) return [["Sem corrente", "<p>Ponha um fio para começar.</p>", true]];
    if (feito.emCima) return [["Em cima do fio", "<p>A curva passa em cima de um fio fino. Ali B não tem valor, e a soma não é definida. Afaste a curva ou o fio.</p>", true]];
    const lista = [];
    const aprox = feito.cortados.length ? "<p>A curva corta um fio grosso. A corrente dele foi repartida em 200 fios finos, e cada um conta como dentro ou fora: o valor é aproximado.</p>" : "";
    lista.push(["A corrente de dentro", `<p>Conta só o que fura a área cercada. O que sai da tela é positivo, porque o passeio é anti-horário.</p>${linha(`${MU}<i>I</i><sub>dentro</sub> = 1,257 × 10⁻⁶ T·m/A · (${A(feito.dentro)}) = <b>${TM(Calculo.MU0 * feito.dentro)}</b>`)}${aprox}`, true]);
    const linhas = fios.slice(0, 8).map((fio, n) => {
      const cortado = feito.cortados.includes(fio);
      const voltas = cortado ? null : feito.voltas.get(fio.id);
      return [`${n + 1}`, A(fio.I), cortado ? "cortado" : voltas ? "dentro" : "fora", cortado ? "em parte" : TM(Calculo.MU0 * fio.I * voltas)];
    });
    lista.push(["A soma na curva", `<p>Cada trecho reto soma ${MU}<i>I</i>/(2π) vezes o ângulo Δφ que ele varre, visto do fio. Numa volta em torno do fio, os ângulos somam 2π. Se o fio está fora, eles se cancelam.</p>${linha(`∮ <b class="vetor">B</b> · <b class="vetor">dl</b> = Σ ${fracao(`${MU}<i>I</i>`, "2π")} Δφ = <b>${TM(feito.soma)}</b>`)}${tabela(["Fio", "Corrente", "Onde", "Parte na soma"], linhas)}${fios.length > 8 ? `<p>E mais ${fios.length - 8} fios.</p>` : ""}`, true]);
    lista.push(["Quando a lei ajuda", constante
      ? `<p>∮ <b class="vetor">B</b> · <b class="vetor">dl</b> = ${MU}<i>I</i> vale sempre. Aqui ela também dá B, porque a simetria deixa B igual em toda a curva:</p>${linha(`<i>B</i> = ${fracao(`${MU}<i>I</i>`, "comprimento da curva")} = ${fracao(TM(Math.abs(feito.soma)), metros(constante.volta))} = <b>${u(constante.B, "T")}</b>`)}`
      : `<p>∮ <b class="vetor">B</b> · <b class="vetor">dl</b> = ${MU}<i>I</i> vale sempre, para qualquer curva. Mas ela só dá o valor de B quando a simetria deixa B constante na curva. Aqui B muda de um ponto a outro: a soma está certa, e não diz quanto vale B em cada lugar.</p>`]);
    const grosso = fios.find(({ R }) => R);
    if (grosso) lista.push(["Dentro do fio grosso", `<p>A corrente se espalha por igual. Um círculo de raio <i>r</i> dentro do fio cerca só a parte <i>r</i>²/<i>R</i>² dela:</p>${linha(`<i>B</i> = ${fracao(`${MU}<i>Ir</i>`, "2π<i>R</i>²")}`)}<p>B cresce até a superfície e depois cai com 1/<i>r</i>. Na superfície:</p>${linha(`<i>B</i> = ${fracao(`${MU} · ${u(Math.abs(grosso.I), "A")}`, `2π · ${metros(grosso.R)}`)} = <b>${u(Calculo.MU0 * Math.abs(grosso.I) / (2 * Math.PI * grosso.R), "T")}</b>`)}`]);
    if (nota === "solenoide") {
      const [I, passo] = [Math.abs(fios[0].I), Math.abs(fios[1].x - fios[0].x)];
      const ideal = Calculo.MU0 * I / passo;
      lista.push(["O solenoide em corte", `<p>Do lado de fora, B quase some; nos lados em pé, B é perpendicular ao passeio. Só o lado de dentro conta, e o comprimento dele se cancela:</p>${linha(`<i>B</i> = ${MU}<i>nI</i> = ${MU} · ${n4(1 / passo, 3)} por metro · ${u(I, "A")} = <b>${u(ideal, "T")}</b>`)}<p>As duas fileiras daqui têm ponta. No meio delas, B = ${u(noMeio, "T")}.</p>`]);
    }
    if (nota === "toroide") lista.push(["O toroide em corte", `<p>O círculo pelo meio do tubo cerca só os fios de dentro do anel. Maior que o anel, cerca todos, e a soma dá zero: do lado de fora, o campo quase some.</p>`]);
    if (nota === "coaxial") lista.push(["O cabo coaxial", "<p>A corrente vai pelo miolo e volta pela malha, aqui feita de 24 fios. Entre os dois, só o miolo está dentro da curva. Alargue o elástico até passar da malha: a soma vira zero, e o cabo não atrapalha os vizinhos.</p>"]);
    return lista;
  }

  function fichaFio(quadro, ler, mudar, { meia, largo, tirar }) {
    const cm = [["mm", 1e-3], ["cm", 0.01], ["m", 1]];
    const lugar = (rotulo, nome, limite) => [campo(rotulo, cm, [-limite, limite], `de −${metros(limite, 3)} a ${metros(limite, 3)}`, ler()[nome], valor => mudar({ [nome]: valor })), () => ler()[nome]];
    const fim = criar("div", "linha");
    fim.append(botao("Tirar", tirar));
    const maior = 0.6 * meia;
    const menor = 0.02 * meia;
    return Comum.ficha(quadro, () => (ler().R ? "Fio grosso" : "Fio"), [
      [campo("Corrente", "A", [-1e4, 1e4], "de −10 000 a 10 000 A", ler().I, I => mudar({ I })), () => ler().I],
      ler().R ? [campo("Raio", cm, [menor * 0.999, maior * 1.001], `de ${metros(menor, 3)} a ${metros(maior, 3)}`, ler().R, R => mudar({ R })), () => ler().R] : null,
      lugar("Posição x", "x", largo), lugar("Posição y", "y", meia),
      [criar("p", "", "Positiva sai da tela (⊙). Negativa entra (⊗)."), null], [fim, null]
    ].filter(Boolean));
  }
  function fichaCurva(quadro, ler, { centro, tamanho, mudarTamanho, mover, formar, meia, largo }) {
    const cm = [["mm", 1e-3], ["cm", 0.01], ["m", 1]];
    const [menor, maior] = [0.05 * meia, 1.5 * meia];
    const dito = criar("p");
    dito.atualizar = texto => { dito.textContent = texto; };
    return Comum.ficha(quadro, "Curva", [
      [escolha("Forma", [["circulo", "Círculo"], ["quadrado", "Quadrado"], ["livre", "Livre"]], ler().forma, formar), () => ler().forma],
      [campo("Raio médio", cm, [menor, maior], `de ${metros(menor, 3)} a ${metros(maior, 3)}`, tamanho(), mudarTamanho), tamanho],
      [campo("Centro x", cm, [-largo, largo], `de −${metros(largo, 3)} a ${metros(largo, 3)}`, centro()[0], x => mover(x, centro()[1])), () => centro()[0]],
      [campo("Centro y", cm, [-meia, meia], `de −${metros(meia, 3)} a ${metros(meia, 3)}`, centro()[1], y => mover(centro()[0], y)), () => centro()[1]],
      [dito, () => "Arraste os pontos para deformar. O passeio é anti-horário."]
    ]);
  }
  return { cartoes, fichaFio, fichaCurva, A, TM };
})();

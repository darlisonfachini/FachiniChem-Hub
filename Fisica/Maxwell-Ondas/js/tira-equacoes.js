// Os controles de cada janela aberta, no modo das quatro equações.
const TiraEquacoes = (() => {
  const { campo } = Comum;
  const { criar, botao } = Ficha;
  function fazer(id, forma, { app, ler, cortar, juntar, porCasca }) {
    const caixa = criar("div", "controles-de-baixo");
    const lista = [];
    const poe = (rotulo, nome, unidade, faixa, texto) => {
      const feito = campo(rotulo, unidade, faixa, texto, ler()[nome], valor => app.trocar({ [nome]: valor }));
      lista.push([feito, () => ler()[nome]]);
      caixa.append(feito.caixa);
    };
    const comBotoes = (rotulo, opcoes, nome) => {
      const div = criar("div");
      const feito = Comum.interruptor(opcoes, valor => app.trocar({ [nome]: valor }), rotulo);
      div.append(criar("label", "", rotulo), feito.caixa);
      lista.push([feito, () => ler()[nome]]);
      caixa.append(div);
    };
    const botoes = (rotulo, ...quais) => {
      const div = criar("div");
      const grupo = criar("div", "interruptor");
      grupo.append(...quais.map(([nome, faz]) => botao(nome, faz)));
      div.append(criar("label", "", rotulo), grupo);
      caixa.append(div);
    };
    if (id === "gauss" && forma === "integral") {
      poe("Carga Q", "Q", "C", [-1e-6, 1e-6], "de −1 a 1 µC");
      botoes("Lugar da carga", ["Dentro", () => app.trocar({ carga: [0, 0] })], ["Fora", () => app.trocar({ carga: [1.45, 0.2] })]);
    } else if (id === "gauss") {
      poe("Carga por volume, ρ", "rho", [["nC/m³", 1e-9], ["µC/m³", 1e-6], ["mC/m³", 1e-3], ["C/m³", 1]], [-1, 1], "de −1 a 1 C/m³");
    } else if (id === "ima") {
      botoes("Ímã", ["Cortar", cortar], ["Juntar", juntar]);
      botoes("Lugar da casca", ["No norte", () => porCasca(1)], ["No sul", () => porCasca(-1)], ["No meio", () => porCasca(0)]);
    } else if (id === "faraday") {
      poe("Quanto B muda por segundo", "dBdt", [["mT/s", 1e-3], ["T/s", 1]], [-1e4, 1e4], "de −10 000 a 10 000 T/s");
      poe("Raio do disco com B", "R", "m", [1e-3, 10], "de 1 mm a 10 m");
      if (forma === "integral") poe("Lugar da medida, r", "r", "m", [0, 25], "de 0 a 25 m");
    } else {
      poe("Corrente I", "I", "A", [-1e4, 1e4], "de −10 a 10 kA");
      poe("Raio das placas", "placa", "m", [1e-3, 10], "de 1 mm a 10 m");
      if (forma === "integral") poe("Lugar da medida, r", "rB", "m", [0, 25], "de 0 a 25 m");
      else comBotoes("O corte passa", [["placas", "Entre as placas"], ["fio", "No fio"]], "onde");
    }
    return { caixa, atualizar() { for (const [cada, valor] of lista) cada.atualizar(valor()); } };
  }
  return { fazer };
})();

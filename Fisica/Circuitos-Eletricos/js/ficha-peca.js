// A ficha de uma peça: nome, valor, propriedades, leituras e os botões Girar, Copiar e Apagar.
const FichaPeca = (() => {
  const { criar, botao } = Ficha;
  const FAIXA_C = [["pC", 1e-12], ["nC", 1e-9], ["µC", 1e-6], ["mC", 1e-3], ["C", 1]];
  const EXTRAS = {
    V: [{ chave: "interna", rotulo: "Resistência interna", base: "Ω", unidades: [["mΩ", 1e-3], ["Ω", 1], ["kΩ", 1e3]], menor: 0, maior: 1e9, faixa: "de 0 a 1 GΩ" }],
    CA: [
      { chave: "frequencia", rotulo: "Frequência", base: "Hz", unidades: [["Hz", 1], ["kHz", 1e3], ["MHz", 1e6]], menor: 1e-3, maior: 1e9, faixa: "de 1 mHz a 1 GHz" },
      { chave: "fase", rotulo: "Fase", base: "°", unidades: [["°", 1]], menor: -360, maior: 360, faixa: "de −360° a 360°" }
    ],
    C: [{ chave: "inicial", rotulo: "Carga inicial", base: "C", unidades: FAIXA_C, menor: -1e6, maior: 1e6, faixa: "de −1 MC a 1 MC" }],
    L: [{ chave: "inicial", rotulo: "Corrente inicial", base: "A", unidades: [["µA", 1e-6], ["mA", 1e-3], ["A", 1]], menor: -1e6, maior: 1e6, faixa: "de −1 MA a 1 MA" }]
  };

  // app.trocarPeca(id, mudança) muda o desenho; app.leituras(peca) dá as linhas calculadas, em HTML do programa.
  function montar(app, quadro, peca) {
    const { id } = peca;
    const noTempo = app.noTempo();
    const tipo = Pecas.TIPOS[peca.tipo];
    const titulo = criar("h3");
    const nome = criar("b", "", Pecas.tituloDe(peca));
    nome.id = "nome-ficha";
    quadro.setAttribute("aria-labelledby", "nome-ficha");
    const fechar = botao("×", () => app.fecharFicha(true), "icone");
    fechar.setAttribute("aria-label", "Fechar");
    titulo.append(nome, fechar);
    const partes = [titulo];
    const campos = [];
    const leituras = criar("div", "leituras");
    const apagarLeitura = () => { leituras.textContent = ""; };

    if (tipo.valor) {
      const campo = Ficha.deValor(tipo.valor, { rotulo: tipo.grandeza, valor: peca.valor, aoMudar: valor => app.trocarPeca(id, { valor }), aoErrar: apagarLeitura });
      campos.push([campo, atual => atual.valor]);
      partes.push(campo.caixa);
    }
    // Carga e corrente iniciais só importam no tempo; fora dele, ocupariam a ficha à toa.
    for (const extra of EXTRAS[peca.tipo] || []) {
      const inicial = extra.chave === "inicial";
      if (inicial && !noTempo) continue;
      const campo = Ficha.deNumero({ ...extra, valor: peca[extra.chave] ?? (inicial ? "" : 0), vazio: inicial, dica: inicial ? "Em branco: vale o equilíbrio de antes." : "", aoMudar: valor => app.trocarPeca(id, { [extra.chave]: valor === "" ? undefined : String(valor) }), aoErrar: apagarLeitura });
      campos.push([campo, atual => atual[extra.chave] === undefined ? (inicial ? "" : 0) : Number(atual[extra.chave])]);
      partes.push(campo.caixa);
    }
    if (peca.tipo === "CA") partes.push(criar("p", "", "A amplitude é o valor máximo da tensão. O valor eficaz é a amplitude dividida por √2."));
    let interruptor = null;
    if (peca.tipo === "chave") {
      interruptor = botao("", () => app.trocarPeca(id, { fechada: !app.daId(id).fechada }), "cheio");
      partes.push(interruptor);
    }
    if (peca.tipo === "semFim") partes.push(criar("p", "", "Daqui em diante, o circuito se repete para sempre. Desenhe pelo menos duas células iguais antes dele."));
    partes.push(leituras);
    const extras = criar("div", "linha");
    partes.push(extras);
    const linha = criar("div", "linha");
    linha.append(botao("Girar", () => app.girar(id)), botao("Copiar", () => app.copiar(id)), botao("Apagar", () => app.apagar(id)));
    partes.push(linha);
    quadro.replaceChildren(...partes);

    return {
      id, tipo: peca.tipo, noTempo,
      atualizar() {
        const atual = app.daId(id);
        if (atual?.tipo !== peca.tipo) return; // a peça foi apagada ou trocada: a ficha fecha logo depois
        for (const [campo, pegar] of campos) campo.atualizar(pegar(atual));
        if (interruptor) interruptor.textContent = atual.fechada ? (noTempo ? "Fechada antes de t = 0: abrir" : "Fechada: abrir") : noTempo ? "Aberta antes de t = 0: fechar" : "Aberta: fechar";
        // Os botões do gráfico chegam com a conta, que pode vir depois da ficha.
        const novos = app.botoesDaFicha(atual);
        if (novos.length !== extras.children.length) extras.replaceChildren(...novos);
        extras.hidden = !novos.length;
        leituras.innerHTML = (app.leituras(atual) || []).map(linhaHtml => `<p>${linhaHtml}</p>`).join("");
      }
    };
  }
  return { montar };
})();

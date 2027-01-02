// Junta as contas em uma bancada só: escolhe a que serve ao desenho e mostra o equivalente ao lado dela.
const Conjunto = (() => {
  const { criar } = Ficha;
  const TITULOS = { kirchhoff: "Correntes e tensões", tempo: "No tempo", alternada: "Corrente alternada" };
  const VER = { kirchhoff: "Ver em equilíbrio", tempo: "Ver no tempo", alternada: "Ver em regime alternado" };
  // Com a corrente na tela, estes selos do equivalente não dizem nada de novo.
  const REPETIDOS = new Set(["curto", "aberto", "sobra"]);

  function montar(app) {
    const equivalente = ModoEquivalente.montar(app);
    const motores = { kirchhoff: ModoKirchhoff.montar(app), tempo: ModoTempo.montar(app), alternada: ModoAlternada.montar(app) };
    let vistas = [];
    let vivo = null; // o motor que anima o palco; null: só o equivalente
    let escolha = null; // a vista que a pessoa pediu
    let lidos = new Set();

    const motor = () => motores[vivo];
    // Um selo do equivalente ligado toma o palco.
    const noEquivalente = () => !vivo || equivalente.ligado();
    const ordem = () => (escolha ? [escolha] : vistas);

    function ler() {
      const antes = vivo;
      const serviam = vistas.join();
      equivalente.ler();
      vistas = Analise.vistas(app.desenho);
      // Uma bateria e o bloco ∞: a resistência da rede é o que há para mostrar.
      if (vistas[0] === "kirchhoff" && !equivalente.erro() && app.desenho.pecas.some(peca => peca.tipo === "semFim")) vistas = [];
      // Mudou o tipo de circuito: a escolha era para o outro.
      if (vistas.join() !== serviam) escolha = null;
      lidos = new Set();
      vivo = null;
      for (const id of ordem()) {
        lerMotor(id);
        if (motores[id].erro()) continue;
        vivo = id;
        break;
      }
      vivo ||= ordem()[0] || null;
      if (antes && antes !== vivo) motores[antes].fecharTudo?.();
    }
    function lerMotor(id) {
      if (lidos.has(id)) return;
      lidos.add(id);
      motores[id].ler();
    }
    // A conta no tempo só é feita aqui: se ela não servir, vale a outra.
    function reconhecer() {
      equivalente.reconhecer();
      vivo = null;
      for (const id of ordem()) {
        lerMotor(id);
        motores[id].reconhecer();
        if (motores[id].erro()) continue;
        vivo = id;
        break;
      }
      vivo ||= ordem()[0] || null;
    }

    function selos() {
      const meus = equivalente.selos();
      if (!vivo) return meus;
      const tomado = equivalente.ligado();
      const doMotor = motor().selos().map(selo => ({
        ...selo, ligado: selo.ligado && !tomado,
        clicar() {
          if (tomado) equivalente.fecharTudo();
          if (tomado && selo.ligado) app.mostrar();
          else selo.clicar();
        }
      }));
      const ids = new Set(doMotor.map(({ id }) => id));
      const outros = meus.filter(({ id }) => !REPETIDOS.has(id) && !ids.has(id)).map(selo => ({ ...selo, id: `eq-${selo.id}` }));
      const trocas = vistas.filter(id => id !== vivo).map(id => ({
        id: "vista", texto: VER[id], ligado: false,
        clicar() {
          escolha = id;
          equivalente.fecharTudo();
          app.reler();
        }
      }));
      return [...doMotor, ...outros, ...trocas];
    }

    const temTerminal = () => Boolean(app.desenho.A || app.desenho.B);
    function numero() {
      if (noEquivalente()) return equivalente.numero();
      const dele = motor().numero();
      // Na alternada, Z já é o equivalente visto pela fonte.
      const meu = vivo !== "alternada" && equivalente.vale() ? equivalente.numero() : "";
      return [dele, meu && `<span class="tambem">${meu}</span>`].filter(Boolean).join(" ");
    }
    function conta(caixa) {
      if (!vivo) return equivalente.conta(caixa);
      if (!equivalente.vale() && !temTerminal()) return motor().conta(caixa);
      for (const [titulo, montarParte] of [[TITULOS[vivo], motor().conta], [equivalente.titulo(), equivalente.conta]]) {
        const parte = criar("section", "parte-conta");
        parte.append(criar("h3", "", titulo));
        montarParte(parte);
        caixa.append(parte);
      }
      return undefined;
    }
    function desenhar(...tudo) {
      if (vivo && (!equivalente.ligado() || motor().temVolta?.())) return motor().desenhar(...tudo);
      return equivalente.desenhar(...tudo);
    }

    return {
      ler, reconhecer, selos, numero, conta, desenhar,
      vivo: () => vivo,
      noTempo: () => ordem()[0] === "tempo" || Analise.podeSoltar(app.desenho),
      erro: () => (noEquivalente() ? equivalente.erro() : motor().erro()),
      frase: () => (noEquivalente() ? equivalente.frase() : motor().frase?.()),
      dica: () => (noEquivalente() ? equivalente.dica() : motor().dica()),
      tira: () => (noEquivalente() ? equivalente.tira() : motor().tira?.()),
      limites: () => equivalente.limites(),
      barra: () => motor()?.barra(),
      leituras: peca => [...(motor()?.leituras(peca) || []), ...equivalente.leituras(peca)],
      botoes: peca => motor()?.botoes?.(peca) || [],
      soOlhar: () => equivalente.soOlhar(),
      ligar: selo => equivalente.ligar(selo),
      largarPalco: () => equivalente.fecharTudo(),
      fecharTudo() {
        for (const cada of [equivalente, ...Object.values(motores)]) cada.fecharTudo?.();
      },
      // Um circuito novo: volta à vista que a página escolhe.
      preparar(novo) {
        escolha = null;
        for (const cada of Object.values(motores)) cada.preparar?.(novo);
      }
    };
  }
  return { montar };
})();

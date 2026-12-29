// Compara os sinais observados com a tabela e classifica cada composto.
const Identificar = (() => {
  const TOLERANCIA = { h: 0.03, c: 0.2 };
  const TOLERANCIA_DA_AGUA = 0.1;
  const CALIBRACAO = { h: { maior: 0.1, menor: 0.01 }, c: { maior: 0.5, menor: 0.1 } };
  const MAIOR_PASSO = 0.45; // ppm entre as linhas do multipleto do solvente, em ¹³C (32 Hz a 75 MHz)
  const SIMETRIA = 0.11; // ppm, por causa do arredondamento
  const FOLGA_DA_ESCALA = 0.1; // a diferença entre as escalas de ¹³C em D₂O varia de 2,20 a 2,31
  const ORDEM = { solvente: 0, combina: 1, possivel: 2, pouco: 3 };
  const FOLGA = 1e-9; // 7,29 − 7,26 não é exatamente 0,03 no computador

  const indefinida = (mult) => !mult || mult === "m" || / largo$/.test(mult) || /m$/.test(mult);
  const VIZINHOS = { s: 0, d: 1, t: 2, q: 3, quint: 4, p: 4, sext: 5, h: 5, sept: 6, nonet: 8 };
  const partesDe = (mult) => mult.match(/quint|sext|sept|nonet|[sdtqph]/g) ?? [];
  const vizinhosDe = (mult) => partesDe(mult).reduce((soma, p) => soma + VIZINHOS[p], 0);

  // Um acoplamento pequeno ou com OH nem sempre aparece: "qd" pode ser visto como "q", e "tt" como "quint".
  // `comLabil`: o sinal da tabela acopla com OH ou NH, e pode aparecer com um vizinho a menos.
  function contradiz(observada, tabela, comLabil) {
    if (indefinida(observada) || indefinida(tabela) || observada === tabela) return false;
    const [vista, publicada] = [vizinhosDe(observada), vizinhosDe(tabela)];
    if (vista === publicada || (comLabil && vista === publicada - 1)) return false;
    const sobram = partesDe(tabela);
    if (sobram.length < 2) return true;
    return !partesDe(observada).every((p) => sobram.includes(p) && sobram.splice(sobram.indexOf(p), 1));
  }
  // O J do sinal aparece também no OH ou NH do composto.
  const acoplaComLabil = (s, todos) => !s.labil && todos.some((l) => l.labil && l.j?.some((a) => s.j?.some((b) => Math.abs(a - b) <= 0.3)));

  // Os valores de D₂O em ¹³C estão em duas escalas. `tsp` diz qual delas a pessoa usa.
  const ajuste = (escala = 0, tsp = false, escalaTsp = 0) => (tsp ? escalaTsp : 0) - escala;
  const ESCALA_TSP = Math.max(0, ...TABELA.compostos.map((c) => c.sinais.d2o?.c?.escala ?? 0));

  // O sinal observado que melhor bate com o da tabela: sem contradição primeiro, depois o mais perto.
  // Uma faixa digitada, como a de um multipleto, bate com tudo o que ela cobre.
  function procurar(sinais, { de, ate, mult, comLabil }, tolerancia) {
    let melhor = null;
    sinais.forEach((visto, i) => {
      const { d, mult: vista } = visto;
      const fora = Math.max(de - (visto.ate ?? d), (visto.de ?? d) - ate, 0);
      if (fora > tolerancia + FOLGA) return;
      const novo = { i, desvio: fora, contradiz: contradiz(vista, mult, comLabil) };
      if (!melhor || novo.contradiz < melhor.contradiz || (novo.contradiz === melhor.contradiz && novo.desvio < melhor.desvio)) melhor = novo;
    });
    return melhor;
  }

  // O sinal do solvente é procurado só entre os sinais de um valor. As faixas ficam no lugar, sem bater com nada.
  const semFaixas = (sinais) => sinais.map((s) => (s.de === undefined ? s : { d: Infinity, mult: "" }));

  // As linhas dos lados do multipleto de ¹³C do solvente, simétricas em torno da central.
  function linhasDosLados(sinais, { d: centro, mult }, i) {
    const n = vizinhosDe(mult) / 2;
    if (!Number.isInteger(n) || !n) return [];
    const meia = Math.min(0.9, n * MAIOR_PASSO);
    const c = sinais[i].d;
    const par = (x) => sinais.some((y) => Math.abs(y.d - (2 * c - x)) <= SIMETRIA + FOLGA);
    return sinais.flatMap(({ d }, k) => (k !== i && Math.abs(d - c) <= meia + FOLGA && par(d) ? [{ i: k, desvio: 0, tabela: { de: centro, ate: centro, mult } }] : []));
  }

  function doSolvente(todos, solvente, nucleo, tolerancia) {
    const s = TABELA.solventes[solvente];
    const sinais = semFaixas(todos);
    const achados = [];
    const tentar = (id, nome, d, mult, folga) => {
      const achado = procurar(sinais, { de: d, ate: d, mult }, folga);
      if (achado && !achado.contradiz) achados.push({ id, nome, ...achado, tabela: { de: d, ate: d, mult } });
      if (achado && !achado.contradiz && nucleo === "c") for (const lado of linhasDosLados(sinais, { d, mult }, achado.i)) achados.push({ id, nome, ...lado });
    };
    for (const { d, mult } of s[nucleo]) tentar("residual", solvente === "d2o" ? "HDO" : `residual de ${s.nome}`, d, mult, solvente === "d2o" ? TOLERANCIA_DA_AGUA : tolerancia);
    if (nucleo === "h" && s.agua !== null && solvente !== "d2o") tentar("agua", "água", s.agua, "s", TOLERANCIA_DA_AGUA);
    return achados;
  }

  function classificar(composto, dado, sinais, { nucleo, tolerancia, tsp }, solventeEm) {
    const passo = solventeEm.escala ? ajuste(dado.escala, tsp, ESCALA_TSP) : 0;
    const folga = tolerancia + (passo ? FOLGA_DA_ESCALA : 0);
    const [achados, faltam, semH, contradicoes] = [[], [], [], []];
    for (const s of dado.sinais) {
      const alvo = { ...s, de: s.de + passo, ate: s.ate + passo, comLabil: acoplaComLabil(s, dado.sinais) };
      const achado = procurar(sinais, alvo, folga);
      if (achado?.contradiz && !s.labil) contradicoes.push({ tabela: s, i: achado.i });
      if (achado) achados.push({ tabela: s, i: achado.i, desvio: achado.desvio });
      else if (s.semH) semH.push(s);
      else if (!s.labil) faltam.push(s);
    }
    const contam = achados.filter((a) => !a.tabela.labil);
    if (!contam.length) return null;
    const total = dado.sinais.filter((s) => !s.labil).length;
    const diferentes = new Set(contam.map((a) => a.i)).size;
    let situacao = "pouco";
    if (!contradicoes.length) {
      if (!faltam.length) situacao = total >= 2 && diferentes >= 2 ? "combina" : "possivel";
      else if (faltam.length === 1 && diferentes >= 2) situacao = "possivel";
    }
    return {
      id: composto.id, situacao, achados, faltam, semH, contradicoes, total, ajuste: passo,
      fracao: contam.length / total,
      desvio: contam.reduce((soma, a) => soma + a.desvio, 0) / contam.length,
      // Todos os sinais achados são também os do solvente do espectro.
      noSolvente: contam.every((a) => solventeEm.indices.has(a.i)),
    };
  }

  const comparar = (a, b) => ORDEM[a.situacao] - ORDEM[b.situacao] || a.noSolvente - b.noSolvente || b.fracao - a.fracao || b.achados.length - a.achados.length || a.desvio - b.desvio;

  // Quanto falta somar aos sinais para o residual cair no valor da tabela.
  function calibracao(todos, solvente, nucleo) {
    const sinais = semFaixas(todos);
    const residuais = TABELA.solventes[solvente][nucleo];
    if (!residuais.length || solvente === "d2o") return null;
    const { maior, menor } = CALIBRACAO[nucleo];
    const diferencas = residuais.map(({ d, mult }) => {
      const achado = procurar(sinais, { de: d, ate: d, mult }, maior);
      return achado && !achado.contradiz ? d - sinais[achado.i].d : null;
    }).filter((x) => x !== null).sort((a, b) => Math.abs(a) - Math.abs(b));
    if (!diferencas.length || Math.abs(diferencas[0]) <= menor + FOLGA) return null;
    return Number(diferencas[0].toFixed(3));
  }

  function rodar(sinais, { solvente, nucleo, tolerancia = TOLERANCIA[nucleo], tsp = false }) {
    const solventes = doSolvente(sinais, solvente, nucleo, tolerancia);
    const contexto = { indices: new Set(solventes.map((s) => s.i)), escala: solvente === "d2o" && nucleo === "c" };
    const compostos = [], semDado = [];
    for (const c of TABELA.compostos) {
      const dado = c.sinais[solvente]?.[nucleo];
      if (!dado) semDado.push(c.id);
      else {
        const r = classificar(c, dado, sinais, { nucleo, tolerancia, tsp }, contexto);
        if (r) compostos.push(r);
      }
    }
    compostos.sort(comparar);
    const porSinal = sinais.map(({ d, mult }, i) => {
      const deles = compostos.filter((c) => c.achados.some((a) => a.i === i));
      const bons = deles.filter((c) => c.situacao !== "pouco");
      const doMeio = solventes.filter((s) => s.i === i);
      const melhor = doMeio.length ? doMeio.map((s) => s.id)
        : bons.filter((c) => c.situacao === bons[0].situacao && c.fracao === bons[0].fracao).map((c) => c.id);
      return { d, mult, solvente: doMeio.length > 0, melhor, outros: deles.map((c) => c.id).filter((id) => !melhor.includes(id)) };
    });
    return { solventes, compostos, porSinal, semDado, deslocamento: calibracao(sinais, solvente, nucleo) };
  }

  return { rodar, TOLERANCIA };
})();

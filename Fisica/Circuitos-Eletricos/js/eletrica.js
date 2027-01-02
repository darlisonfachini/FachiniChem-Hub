// Peças do desenho viradas em números, e o que vale para todas as contas com fonte: recusas e corrente dentro dos fios.
const Eletrica = (() => {
  const CARGA = { R: "R", lampada: "R", C: "C", L: "L" }; // o tipo do valor de cada peça

  function numeros(peca, letras) {
    if (CARGA[peca.tipo]) return { valor: Valores.numero(peca.valor, letras) };
    if (peca.tipo === "V") return { valor: Valores.fracao(peca.valor).numero, interna: Number(peca.interna) || 0 };
    if (peca.tipo === "CA") return { valor: Valores.fracao(peca.valor).numero, frequencia: Number(peca.frequencia), fase: Number(peca.fase) || 0 };
    if (peca.tipo === "I") return { valor: Valores.fracao(peca.valor).numero };
    return {};
  }
  const comNumeros = (lida, letras) => lida.elementos.map(e => ({ ...e, ...numeros(e.peca, letras) }));

  function conjuntos(nos) {
    const pai = Array.from({ length: nos }, (_, i) => i);
    const tensao = Array(nos).fill(0); // V(nó) − V(pai)
    const raiz = no => {
      let soma = 0;
      while (pai[no] !== no) {
        soma += tensao[no];
        no = pai[no];
      }
      return [no, soma];
    };
    // Va − Vb = e. Devolve a sobra se a e b já estavam ligados; null se não estavam.
    const ligar = (a, b, e = 0) => {
      const [ra, va] = raiz(a);
      const [rb, vb] = raiz(b);
      if (ra === rb) return va - vb - e;
      pai[ra] = rb;
      tensao[ra] = e + vb - va;
      return null;
    };
    return { raiz: no => raiz(no)[0], ligar };
  }

  // Anéis só com fontes ideais (e o que mais for sem resistência). valorDe(e): a tensão fixa do elemento, ou undefined.
  // Devolve { ids, sobra } do primeiro anel, ou null.
  function anelIdeal(nos, elementos, valorDe) {
    const { ligar } = conjuntos(nos);
    const postos = [];
    for (const e of elementos) {
      const fixa = valorDe(e);
      if (fixa === undefined) continue;
      const sobra = ligar(e.a, e.b, fixa);
      if (sobra !== null) return { ids: [e.id, ...caminho(postos, e.a, e.b)], sobra, elemento: e };
      postos.push(e);
    }
    return null;
  }
  // Os elementos de um caminho mais curto entre dois nós.
  function caminho(elementos, de, para) {
    const veio = new Map([[de, null]]);
    const fila = [de];
    while (fila.length && !veio.has(para)) {
      const no = fila.shift();
      for (const e of elementos) {
        const outro = e.a === no ? e.b : e.b === no ? e.a : null;
        if (outro === null || veio.has(outro)) continue;
        veio.set(outro, [e, no]);
        fila.push(outro);
      }
    }
    const ids = [];
    for (let no = para; veio.get(no); no = veio.get(no)[1]) ids.push(veio.get(no)[0].id);
    return ids;
  }
  // Uma fonte de corrente entre partes que nada mais liga.
  function semCaminho(nos, elementos, conduz) {
    const { raiz, ligar } = conjuntos(nos);
    for (const e of elementos) if (conduz(e)) ligar(e.a, e.b);
    return elementos.find(e => e.tipo === "I" && raiz(e.a) !== raiz(e.b)) || null;
  }

  // A corrente em cada pedaço de fio (e chave fechada), como se todo fio tivesse a mesma resistência por comprimento.
  // correntes: Map id → corrente da primeira para a segunda ponta, por dentro da peça.
  function nosFios(desenho, lida, correntes) {
    const pontos = [...lida.pontas.keys()].map(p => p.split(",").map(Number));
    const lugar = new Map(pontos.map(([x, y], n) => [Ligacoes.chave(x, y), n]));
    const pedacos = [];
    const soltos = new Set(lida.elementos.map(e => e.id));
    for (const peca of desenho.pecas) {
      if (soltos.has(peca.id)) continue;
      const parte = ([x, y]) => (Math.abs(peca.x2 - peca.x1) > Math.abs(peca.y2 - peca.y1) ? (x - peca.x1) / (peca.x2 - peca.x1) : (y - peca.y1) / (peca.y2 - peca.y1));
      const meio = peca.tipo === "fio" ? pontos.filter(([x, y]) => Ligacoes.noMeio(peca, x, y)).sort((p, q) => parte(p) - parte(q)) : [];
      const todos = [[peca.x1, peca.y1], ...meio, [peca.x2, peca.y2]];
      for (let n = 1; n < todos.length; n++) pedacos.push({ id: peca.id, de: todos[n - 1], ate: todos[n] });
    }
    if (!pedacos.length) return [];
    const entra = new Float64Array(pontos.length);
    for (const e of lida.elementos) {
      const i = correntes.get(e.id) || 0;
      entra[lugar.get(Ligacoes.chave(e.peca.x1, e.peca.y1))] -= i;
      entra[lugar.get(Ligacoes.chave(e.peca.x2, e.peca.y2))] += i;
    }
    // Cada injeção vira uma fonte de corrente entre o ponto e o primeiro ponto do mesmo nó: a soma no nó é zero.
    const ramos = pedacos.map(({ de, ate }) => ({ a: lugar.get(Ligacoes.chave(...de)), b: lugar.get(Ligacoes.chave(...ate)), g: 1 / Math.hypot(de[0] - ate[0], de[1] - ate[1]) }));
    const fontes = ramos.map(() => 0);
    for (const grupo of lida.pontosDoNo) {
      const primeiro = lugar.get(Ligacoes.chave(...grupo[0]));
      for (const ponto of grupo.slice(1)) {
        const n = lugar.get(Ligacoes.chave(...ponto));
        if (!entra[n]) continue;
        ramos.push({ a: primeiro, b: n, g: 0 });
        fontes.push(entra[n]);
      }
    }
    const solucao = Matriz.preparar(pontos.length, ramos)?.resolver(fontes);
    if (!solucao) return pedacos.map(pedaco => ({ ...pedaco, i: 0 }));
    return pedacos.map((pedaco, n) => ({ ...pedaco, i: solucao.i[n] }));
  }

  return { CARGA, numeros, comNumeros, conjuntos, anelIdeal, caminho, semCaminho, nosFios };
})();

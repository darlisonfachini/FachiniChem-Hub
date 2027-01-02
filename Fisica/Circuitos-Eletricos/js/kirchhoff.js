// Corrente contínua: resolve o circuito e monta as equações de Kirchhoff. Capacitor é aberto, indutor é fio.
const Kirchhoff = (() => {
  const FONTES = new Set(["V", "I", "CA"]);
  const aberto = tipo => tipo === "C" || tipo === "voltimetro" || tipo === "chave";

  function resolver(desenho, letras) {
    const lida = Ligacoes.ler(desenho, { separa: true });
    if (lida.erros.length) return { erro: lida.erros[0].texto, ids: lida.erros.map(e => e.id) };
    const elementos = Eletrica.comNumeros(lida, letras);
    const recusa = conferir(lida, elementos);
    if (recusa) return recusa;
    const ativos = elementos.filter(e => !aberto(e.tipo));
    const ramos = ativos.map(e => {
      if (e.tipo === "V") return { a: e.a, b: e.b, z: e.interna };
      if (e.tipo === "I") return { a: e.a, b: e.b, g: 0 };
      if (e.tipo === "R" || e.tipo === "lampada") return { a: e.a, b: e.b, g: 1 / e.valor };
      return { a: e.a, b: e.b, z: 0 };
    });
    const sistema = Matriz.preparar(lida.nos, ramos);
    if (!sistema) return { erro: "Este circuito não tem uma solução única: há um caminho sem resistência que fecha uma volta.", ids: [] };
    // A corrente da fonte sai pela primeira ponta: por dentro, vai da segunda para a primeira.
    const solucao = sistema.resolver(ativos.map(e => (e.tipo === "V" ? e.valor : e.tipo === "I" ? -e.valor : 0)));
    const v = aterrar(solucao.v, sistema, elementos);
    const maior = Math.max(...solucao.i.map(Math.abs), 1e-300);
    const porId = new Map();
    for (const e of elementos) porId.set(e.id, { i: 0, v: v[e.a] - v[e.b] });
    ativos.forEach((e, k) => {
      const i = Math.abs(solucao.i[k]) < 1e-11 * maior ? 0 : solucao.i[k];
      porId.set(e.id, { i, v: v[e.a] - v[e.b] });
    });
    const tensaoMaior = Math.max(...v.map(Math.abs), 1e-300);
    for (const medida of porId.values()) {
      if (Math.abs(medida.v) < 1e-11 * tensaoMaior) medida.v = 0;
      medida.p = medida.v * medida.i; // recebida pela peça; negativa em uma fonte que entrega
    }
    return { lida, elementos, v, porId, equacoes: equacoes(lida.nos, ativos, porId, v) };
  }

  // 0 V no polo negativo da primeira fonte de cada parte.
  function aterrar(v, sistema, elementos) {
    const zero = new Map();
    for (const e of elementos) if (FONTES.has(e.tipo) && !zero.has(sistema.referencia(e.b))) zero.set(sistema.referencia(e.b), v[e.b]);
    return v.map((valor, no) => valor - (zero.get(sistema.referencia(no)) || 0));
  }

  function conferir(lida, elementos) {
    if (elementos.some(e => e.tipo === "CA")) return { erro: "Há uma fonte alternada: a conta de corrente contínua não vale. Troque-a por uma bateria.", ids: elementos.filter(e => e.tipo === "CA").map(e => e.id) };
    if (elementos.some(e => e.tipo === "semFim")) return { erro: "Com o bloco ∞, deixe uma bateria só, ou uma fonte alternada só. Para as outras contas, apague-o.", ids: elementos.filter(e => e.tipo === "semFim").map(e => e.id) };
    if (!elementos.some(e => FONTES.has(e.tipo))) return { erro: "Ponha uma bateria ou uma fonte de corrente para haver corrente.", ids: [] };
    return conferirFontes(lida.nos, elementos, e => (e.tipo === "L" || e.tipo === "amperimetro" ? 0 : undefined));
  }
  // semResistencia(e): 0 para o que se comporta como fio nesta conta.
  function conferirFontes(nos, elementos, semResistencia) {
    const fixa = e => (e.tipo === "V" && !e.interna ? e.valor : semResistencia(e));
    const anel = Eletrica.anelIdeal(nos, elementos, fixa);
    if (anel) {
      const baterias = elementos.filter(e => anel.ids.includes(e.id) && e.tipo === "V");
      const { ids } = anel;
      if (baterias.length === 1) return { erro: "A bateria está em curto-circuito: um caminho sem resistência liga os dois polos. A corrente não teria limite. Ponha um resistor, ou uma resistência interna na bateria.", ids };
      if (baterias.length > 1 && Math.abs(anel.sobra) > 1e-12 * Math.max(...baterias.map(e => e.valor))) return { erro: "Há baterias ideais diferentes ligadas uma na outra sem resistência. A corrente não teria limite. Dê uma resistência interna a uma delas.", ids };
      if (baterias.length > 1) return { erro: "Estas baterias ideais fecham uma volta sem resistência: a divisão da corrente entre elas não tem valor definido. Dê uma resistência interna a cada uma.", ids };
      return { erro: "Há uma volta fechada sem nenhuma resistência: a corrente nela não tem valor definido. Tire um dos amperímetros ou indutores, ou ponha um resistor.", ids };
    }
    const solta = Eletrica.semCaminho(nos, elementos, e => !aberto(e.tipo) && e.tipo !== "I");
    if (solta) return { erro: "A fonte de corrente não tem por onde passar: falta um caminho fechado para ela.", ids: [solta.id] };
    return null;
  }

  // ---- As equações da explicação
  // Um ramo é uma fila de componentes com a mesma corrente. { de, para, pecas: [{ e, sinal }], i }
  function equacoes(nos, ativos, porId, v) {
    const emVolta = ativos.filter(e => {
      const resto = ativos.filter(outro => outro !== e);
      return e.a !== e.b && (Eletrica.caminho(resto, e.a, e.b).length > 0);
    });
    if (!emVolta.length) return null;
    const ligados = new Map();
    for (const e of emVolta) for (const no of [e.a, e.b]) ligados.set(no, [...(ligados.get(no) || []), e]);
    const especiais = new Set([...ligados].filter(([, lista]) => lista.length > 2).map(([no]) => no));
    const usados = new Set();
    const ramos = [];
    const seguir = (inicio, primeira) => {
      const pecas = [];
      let no = inicio;
      let e = primeira;
      for (;;) {
        usados.add(e);
        const sinal = e.a === no ? 1 : -1;
        pecas.push({ e, sinal });
        no = sinal > 0 ? e.b : e.a;
        if (especiais.has(no) || no === inicio) break;
        const proxima = ligados.get(no).find(outra => !usados.has(outra));
        if (!proxima) break;
        e = proxima;
      }
      ramos.push({ de: inicio, para: no, pecas });
    };
    for (const no of especiais) for (const e of ligados.get(no)) if (!usados.has(e)) seguir(no, e);
    // Uma volta sozinha não tem nó especial: começa no polo positivo de uma fonte.
    for (const e of [...emVolta].sort((x, y) => FONTES.has(y.tipo) - FONTES.has(x.tipo))) {
      if (usados.has(e)) continue;
      especiais.add(e.b);
      seguir(e.b, e);
    }
    for (const ramo of ramos) {
      // Sentido escolhido: o que sai do polo positivo da fonte do ramo. Sem fonte, o sentido em que a primeira peça foi desenhada.
      const fonte = ramo.pecas.find(({ e }) => FONTES.has(e.tipo));
      if (fonte ? fonte.sinal > 0 : ramo.pecas[0].sinal < 0) {
        [ramo.de, ramo.para] = [ramo.para, ramo.de];
        ramo.pecas = ramo.pecas.reverse().map(({ e, sinal }) => ({ e, sinal: -sinal }));
      }
      const { e, sinal } = ramo.pecas[0];
      ramo.i = porId.get(e.id).i * sinal;
      ramo.fonte = ramo.pecas.find(peca => peca.e.tipo === "I") || null;
      ramo.r = ramo.pecas.reduce((soma, peca) => soma + resistencia(peca.e), 0);
      // O que a volta ganha de tensão ao seguir o ramo: + da bateria na chegada soma.
      ramo.fem = ramo.pecas.reduce((soma, peca) => soma - (peca.e.tipo === "V" ? peca.sinal * peca.e.valor : 0), 0);
    }
    ramos.sort((x, y) => Boolean(y.pecas.find(({ e }) => FONTES.has(e.tipo))) - Boolean(x.pecas.find(({ e }) => FONTES.has(e.tipo))));
    ramos.forEach((ramo, n) => { ramo.nome = n + 1; });

    // Lei dos nós: todos menos um, em cada parte.
    const nosDaConta = [...especiais].filter(no => ramos.some(ramo => ramo.de === no || ramo.para === no));
    const { raiz, ligar } = Eletrica.conjuntos(nos);
    for (const ramo of ramos) ligar(ramo.de, ramo.para);
    const deixados = new Map();
    for (const no of [...nosDaConta].sort((x, y) => v[x] - v[y])) if (!deixados.has(raiz(no))) deixados.set(raiz(no), no);
    const leiDosNos = nosDaConta.filter(no => ![...deixados.values()].includes(no)).map(no => ({
      no, termos: ramos.flatMap(ramo => (ramo.de === ramo.para ? [] : ramo.para === no ? [[ramo, 1]] : ramo.de === no ? [[ramo, -1]] : []))
    }));
    const malhas = menoresVoltas(ramos.filter(ramo => !ramo.fonte)).map(volta => {
      const soma = volta.reduce((total, [ramo, sentido]) => total + sentido * ramo.fem, 0);
      // Anda no sentido em que as baterias empurram; sem bateria, no da primeira corrente.
      const vira = soma < 0 || (soma === 0 && volta[0][1] < 0);
      const certa = vira ? [...volta].reverse().map(([ramo, sentido]) => [ramo, -sentido]) : volta;
      return { volta: certa, termos: certa.map(([ramo, sentido]) => [ramo, sentido * ramo.r]).filter(([, r]) => r !== 0), fem: Math.abs(soma) };
    });
    const maiorI = Math.max(...ramos.map(ramo => Math.abs(ramo.i)), 1e-300);
    let sobra = 0;
    for (const { termos } of leiDosNos) sobra = Math.max(sobra, Math.abs(termos.reduce((soma, [ramo, s]) => soma + s * ramo.i, 0)) / maiorI);
    for (const { termos, fem } of malhas) {
      const tamanho = termos.reduce((soma, [ramo, r]) => soma + Math.abs(r * ramo.i), Math.abs(fem)) || 1;
      sobra = Math.max(sobra, Math.abs(termos.reduce((soma, [ramo, r]) => soma + r * ramo.i, 0) - fem) / tamanho);
    }
    return { ramos, nos: nosDaConta, leiDosNos, malhas, sobra };
  }
  const resistencia = e => (e.tipo === "R" || e.tipo === "lampada" ? e.valor : e.tipo === "V" ? e.interna : 0);

  // Uma base de voltas curtas: de cada nó sai uma árvore de caminhos mínimos, e cada ramo fora dela fecha uma volta.
  function menoresVoltas(ramos) {
    const nos = [...new Set(ramos.flatMap(ramo => [ramo.de, ramo.para]))];
    const candidatas = [];
    for (const ramo of ramos) if (ramo.de === ramo.para) candidatas.push([[ramo, 1]]);
    for (const raiz of nos) {
      const ate = new Map([[raiz, []]]);
      const fila = [raiz];
      while (fila.length) {
        const no = fila.shift();
        for (const ramo of ramos) {
          const outro = ramo.de === no ? ramo.para : ramo.para === no ? ramo.de : null;
          if (outro === null || ate.has(outro)) continue;
          ate.set(outro, [...ate.get(no), [ramo, ramo.de === no ? 1 : -1]]);
          fila.push(outro);
        }
      }
      for (const ramo of ramos) {
        if (ramo.de === ramo.para || !ate.has(ramo.de)) continue;
        const [ida, volta] = [ate.get(ramo.de), ate.get(ramo.para)];
        if (ida.some(([r]) => r === ramo) || volta.some(([r]) => r === ramo) || ida.some(([r]) => volta.some(([s]) => r === s))) continue;
        candidatas.push([...ida, [ramo, 1], ...[...volta].reverse().map(([r, s]) => [r, -s])]);
      }
    }
    // As mais curtas primeiro; no empate, as que passam por menos peças.
    const pecas = volta => volta.reduce((soma, [ramo]) => soma + ramo.pecas.length, 0);
    candidatas.sort((x, y) => x.length - y.length || pecas(x) - pecas(y));
    // Fica com as independentes: soma módulo 2 dos ramos.
    const base = [];
    const escolhidas = [];
    for (const volta of candidatas) {
      let marca = volta.reduce((soma, [ramo]) => soma ^ (1n << BigInt(ramos.indexOf(ramo))), 0n);
      for (const outra of base) if ((marca ^ outra) < marca) marca ^= outra;
      if (!marca) continue;
      base.push(marca);
      base.sort((x, y) => (x < y ? 1 : -1));
      escolhidas.push(volta);
    }
    return escolhidas;
  }

  return { FONTES, aberto, resolver, conferirFontes };
})();

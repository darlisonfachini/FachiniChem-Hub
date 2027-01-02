// O circuito no tempo: regra do trapézio na matriz do circuito, com os dois primeiros passos por Euler implícito.
const Tempo = (() => {
  const AMOSTRAS = 2000;
  const seno = (e, t) => e.valor * Math.sin(2 * Math.PI * e.frequencia * t + e.fase * Math.PI / 180);
  const conduz = e => !["C", "voltimetro", "chave", "I"].includes(e.tipo);
  const ler = (desenho, letras, trocadas) => {
    const lida = Ligacoes.ler(desenho, { separa: true, chaveFechada: peca => (trocadas ? !peca.fechada : peca.fechada) });
    return { lida, elementos: Eletrica.comNumeros(lida, letras) };
  };

  // Tensões e correntes guardadas em t = 0. Com chave, o equilíbrio de antes; sem chave, tudo descarregado.
  // Devolve { estado: Map id → tensão (C) ou corrente (L), caso } ou { erro, ids }.
  function comeco(desenho, letras) {
    const temChave = desenho.pecas.some(peca => peca.tipo === "chave");
    const { lida, elementos } = ler(desenho, letras, false);
    if (lida.erros.length) return { erro: lida.erros[0].texto, ids: lida.erros.map(e => e.id) };
    const estado = new Map();
    for (const e of elementos) if (e.tipo === "C" || e.tipo === "L") estado.set(e.id, 0);
    let caso = "Sem chave: as fontes ligam em t = 0, com capacitores descarregados e indutores sem corrente.";
    if (temChave) {
      const antes = equilibrio(lida, elementos);
      if (antes.erro) return { ...antes, erro: `Antes de t = 0: ${antes.erro}` };
      for (const [id, valor] of antes.estado) estado.set(id, valor);
      caso = "A chave muda em t = 0. Antes disso, o circuito estava em equilíbrio com a chave como foi desenhada.";
    }
    const semFonte = !elementos.some(e => ["V", "I", "CA"].includes(e.tipo));
    let escritas = false;
    for (const { peca, id, valor } of elementos) {
      if (peca.tipo === "C" && peca.inicial) {
        estado.set(id, Number(peca.inicial) / valor);
        escritas = true;
      }
      if (peca.tipo === "L" && peca.inicial) {
        estado.set(id, Number(peca.inicial));
        escritas = true;
      }
    }
    if (semFonte && !temChave) caso = "Sem fonte: o circuito gasta o que estava guardado em t = 0.";
    if (escritas) caso += " Vale a carga ou a corrente inicial escrita na ficha.";
    if (!estado.size) caso = temChave ? "A chave muda em t = 0." : "As fontes ligam em t = 0.";
    return { estado, caso, temChave };
  }

  // Equilíbrio: a parte contínua com vazamentos minúsculos nos capacitores e indutores, que só decidem o que a conta ideal deixa em aberto
  // (como a divisão entre capacitores em série), e a parte alternada por fasores, uma fonte por vez.
  function equilibrio(lida, elementos) {
    const recusa = Kirchhoff.conferirFontes(lida.nos, elementos.filter(e => e.tipo !== "CA"), e => (e.tipo === "amperimetro" ? 0 : undefined));
    if (recusa) return recusa;
    const comL = Eletrica.anelIdeal(lida.nos, elementos.filter(e => e.a !== e.b || e.tipo === "V"), e => (e.tipo === "V" && !e.interna ? e.valor : e.tipo === "L" || e.tipo === "amperimetro" ? 0 : undefined));
    if (comL && Math.abs(comL.sobra) > 0) return { erro: "a bateria está ligada direto em um indutor, e a corrente cresceria sem parar. Ponha um resistor.", ids: comL.ids };
    const resistores = elementos.filter(e => e.tipo === "R" || e.tipo === "lampada").map(e => e.valor);
    const [Rmaior, Rmenor] = [Math.max(...resistores, 1), Math.min(...resistores, 1)];
    const Cmaior = Math.max(...elementos.filter(e => e.tipo === "C").map(e => e.valor), 1e-300);
    const Lmaior = Math.max(...elementos.filter(e => e.tipo === "L").map(e => e.valor), 1e-300);
    const ativos = elementos.filter(e => e.tipo !== "voltimetro" && e.tipo !== "chave");
    const ramos = ativos.map(({ a, b, tipo, valor, interna }) => {
      if (tipo === "C") return { a, b, g: 1e-9 * valor / (Cmaior * Rmaior) };
      if (tipo === "L") return { a, b, z: 1e-9 * Rmenor * valor / Lmaior };
      if (tipo === "I") return { a, b, g: 0 };
      if (tipo === "R" || tipo === "lampada") return { a, b, g: 1 / valor };
      return { a, b, z: interna || 0 };
    });
    const solucao = Matriz.preparar(lida.nos, ramos)?.resolver(ativos.map(e => (e.tipo === "V" ? e.valor : e.tipo === "I" ? -e.valor : 0)));
    if (!solucao) return { erro: "este circuito não tem um equilíbrio definido.", ids: [] };
    const estado = new Map();
    ativos.forEach((e, k) => {
      if (e.tipo === "C") estado.set(e.id, solucao.v[e.a] - solucao.v[e.b]);
      if (e.tipo === "L") estado.set(e.id, solucao.i[k]);
    });
    for (const fonte of ativos.filter(e => e.tipo === "CA")) {
      const sozinha = { lida, elementos: ativos.map(e => (e.tipo === "I" ? { ...e, tipo: "chave" } : e.tipo === "V" ? { ...e, tipo: e.interna ? "R" : "amperimetro", valor: e.interna } : e.tipo === "CA" && e !== fonte ? { ...e, valor: 0 } : e)), fontes: [fonte], frequencia: fonte.frequencia };
      const r = Alternada.resolver(sozinha);
      if (r.erro) return { erro: r.erro, ids: r.ids };
      // Em t = 0, o seno de fase φ vale a parte imaginária do fasor.
      for (const e of ativos) {
        if (e.tipo === "C") estado.set(e.id, estado.get(e.id) + r.porId.get(e.id).v[1]);
        if (e.tipo === "L") estado.set(e.id, estado.get(e.id) + r.porId.get(e.id).i[1]);
      }
    }
    return { estado };
  }

  // A tensão do capacitor e a corrente do indutor não saltam. Se a chave exigir um salto, recusa.
  function conferirSalto(lida, elementos, estado) {
    const recusa = Kirchhoff.conferirFontes(lida.nos, elementos.filter(e => e.tipo !== "L" && e.tipo !== "CA"), e => (e.tipo === "amperimetro" ? 0 : undefined));
    if (recusa && !/fonte de corrente/.test(recusa.erro)) return recusa;
    const maiorV = Math.max(...elementos.map(e => (e.tipo === "C" ? Math.abs(estado.get(e.id)) : e.tipo === "V" || e.tipo === "CA" ? e.valor : 0)), 1e-30);
    const fixa = e => (e.tipo === "C" ? estado.get(e.id) : e.tipo === "V" && !e.interna ? e.valor : e.tipo === "CA" ? seno(e, 0) : e.tipo === "amperimetro" ? 0 : undefined);
    // Cada capacitor que fecha um anel consigo e com os já postos precisa ter a tensão que o anel pede.
    const { ligar } = Eletrica.conjuntos(lida.nos);
    const ordem = [...elementos].sort((x, y) => (x.tipo === "C") - (y.tipo === "C"));
    const postos = [];
    for (const e of ordem) {
      const tensao = fixa(e);
      if (tensao === undefined) continue;
      const sobra = ligar(e.a, e.b, tensao);
      if (sobra !== null && Math.abs(sobra) > 1e-6 * maiorV) {
        const ids = [e.id, ...Eletrica.caminho(postos, e.a, e.b)];
        const bateria = elementos.some(outro => ids.includes(outro.id) && (outro.tipo === "V" || outro.tipo === "CA"));
        return {
          erro: bateria
            ? "Em t = 0, uma fonte ideal fica ligada direto em um capacitor com outra tensão. A corrente seria infinita. Ponha um resistor no caminho."
            : "Em t = 0, a chave junta capacitores com tensões diferentes sem nenhuma resistência. A corrente seria infinita. Ponha um resistor entre eles.",
          ids
        };
      }
      if (sobra === null) postos.push(e);
    }
    // Partes ligadas só por indutores e fontes de corrente: a soma das correntes que entram tem de ser zero.
    const partes = Eletrica.conjuntos(lida.nos);
    for (const e of elementos) if (!["L", "I", "voltimetro", "chave"].includes(e.tipo)) partes.ligar(e.a, e.b);
    const soma = new Map();
    let maiorI = 1e-30;
    for (const e of elementos) {
      if (e.tipo !== "L" && e.tipo !== "I") continue;
      const i = e.tipo === "L" ? estado.get(e.id) : -e.valor;
      maiorI = Math.max(maiorI, Math.abs(i));
      for (const [no, valor] of [[e.a, -i], [e.b, i]]) soma.set(partes.raiz(no), (soma.get(partes.raiz(no)) || 0) + valor);
    }
    const presa = [...soma].find(([, valor]) => Math.abs(valor) > 1e-6 * maiorI);
    if (presa) {
      const ids = elementos.filter(e => (e.tipo === "L" || e.tipo === "I") && [e.a, e.b].some(no => partes.raiz(no) === presa[0])).map(e => e.id);
      const soFonte = elementos.filter(e => ids.includes(e.id)).every(e => e.tipo === "I");
      return { erro: soFonte ? "A fonte de corrente não tem por onde passar depois de t = 0." : "Em t = 0, a chave corta a corrente de um indutor sem deixar outro caminho. A tensão seria infinita. Ponha um resistor em paralelo com o indutor.", ids };
    }
    return null;
  }

  // Resistência vista por um componente, com os outros capacitores abertos, os indutores em fio e as fontes desligadas.
  function vistaPor(lida, elementos, alvo) {
    const ramos = [];
    for (const e of elementos) {
      if (e === alvo || ["C", "I", "voltimetro", "chave", "semFim"].includes(e.tipo)) continue;
      ramos.push(e.tipo === "R" || e.tipo === "lampada" ? { a: e.a, b: e.b, g: 1 / e.valor } : { a: e.a, b: e.b, z: e.tipo === "V" && e.interna ? e.interna : 1e-9 });
    }
    const partes = Eletrica.conjuntos(lida.nos);
    for (const ramo of ramos) partes.ligar(ramo.a, ramo.b);
    if (partes.raiz(alvo.a) !== partes.raiz(alvo.b)) return Infinity;
    const solucao = Matriz.preparar(lida.nos, [...ramos, { a: alvo.b, b: alvo.a, g: 0 }])?.resolver([...ramos.map(() => 0), 1]);
    if (!solucao) return Infinity;
    const r = solucao.v[alvo.a] - solucao.v[alvo.b];
    return r < 1e-7 ? 0 : r;
  }

  function sugerir(lida, elementos) {
    const [Ls, Cs] = ["L", "C"].map(tipo => elementos.filter(e => e.tipo === tipo));
    const taus = [...Cs.map(e => vistaPor(lida, elementos, e) * e.valor), ...Ls.map(e => e.valor / vistaPor(lida, elementos, e))].filter(tau => tau > 0 && Number.isFinite(tau));
    let duracao = 5 * Math.max(0, ...taus);
    if (Ls.length && Cs.length) {
      const maior = lista => Math.max(...lista.map(e => e.valor));
      duracao = Math.max(duracao, 4 * 2 * Math.PI * Math.sqrt(maior(Ls) * maior(Cs)));
    }
    const frequencias = elementos.filter(e => e.tipo === "CA").map(e => e.frequencia);
    if (frequencias.length) duracao = Math.max(duracao, 4 / Math.min(...frequencias));
    if (!duracao) return 1;
    // Um número redondo, sempre para cima.
    const base = 10 ** Math.floor(Math.log10(duracao));
    return Number(([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n * base >= duracao * 0.999) * base).toPrecision(3));
  }

  function andar(lida, elementos, estado, duracao, passos) {
    const ativos = elementos.filter(e => e.tipo !== "voltimetro" && e.tipo !== "chave");
    const montar = (h, trapezio) => Matriz.preparar(lida.nos, ativos.map(({ a, b, tipo, valor, interna }) => {
      if (tipo === "R" || tipo === "lampada") return { a, b, g: 1 / valor };
      if (tipo === "C") return { a, b, g: (trapezio ? 2 : 1) * valor / h };
      if (tipo === "L") return { a, b, z: (trapezio ? 2 : 1) * valor / h };
      if (tipo === "I") return { a, b, g: 0 };
      return { a, b, z: interna || 0 };
    }));
    const h = duracao / passos;
    const minusculo = duracao * 1e-9;
    const [salto, euler, trapezio] = [montar(minusculo, false), montar(h, false), montar(h, true)];
    if (!salto || !euler || !trapezio) return null;
    const v = Float64Array.from(ativos, e => (e.tipo === "C" ? estado.get(e.id) : 0));
    const i = Float64Array.from(ativos, e => (e.tipo === "L" ? estado.get(e.id) : 0));
    const fontes = Array(ativos.length).fill(0);
    const resolver = (sistema, t, passo, fator) => {
      ativos.forEach((e, k) => {
        if (e.tipo === "V") fontes[k] = e.valor;
        else if (e.tipo === "CA") fontes[k] = seno(e, t);
        else if (e.tipo === "I") fontes[k] = -e.valor;
        else if (e.tipo === "C") fontes[k] = -fator * e.valor / passo * v[k] - (fator === 2 ? i[k] : 0);
        else if (e.tipo === "L") fontes[k] = -fator * e.valor / passo * i[k] - (fator === 2 ? v[k] : 0);
      });
      return sistema.resolver(fontes);
    };
    const stride = passos / AMOSTRAS;
    const curvas = new Map(elementos.map(e => [e.id, { v: new Float64Array(AMOSTRAS + 1), i: new Float64Array(AMOSTRAS + 1) }]));
    const anotar = (n, solucao) => {
      for (const e of elementos) curvas.get(e.id).v[n] = solucao.v[e.a] - solucao.v[e.b];
      ativos.forEach((e, k) => { curvas.get(e.id).i[n] = solucao.i[k]; });
    };
    // Logo depois do salto: um passo minúsculo dá as correntes em t = 0⁺ sem mexer no que está guardado.
    anotar(0, resolver(salto, 0, minusculo, 1));
    for (let n = 1; n <= passos; n++) {
      const comEuler = n <= 2;
      const solucao = resolver(comEuler ? euler : trapezio, n * h, h, comEuler ? 1 : 2);
      ativos.forEach((e, k) => {
        v[k] = solucao.v[e.a] - solucao.v[e.b];
        i[k] = solucao.i[k];
      });
      if (n % stride === 0) anotar(n / stride, solucao);
    }
    return curvas;
  }

  function mudanca(antes, depois) {
    let pior = 0;
    for (const [id, curva] of depois) {
      for (const chave of ["v", "i"]) {
        const [x, y] = [antes.get(id)[chave], curva[chave]];
        let maior = 0;
        let diferenca = 0;
        for (let n = 0; n < x.length; n++) {
          maior = Math.max(maior, Math.abs(y[n]));
          diferenca = Math.max(diferenca, Math.abs(x[n] - y[n]));
        }
        if (maior > 1e-9) pior = Math.max(pior, diferenca / maior);
      }
    }
    return pior;
  }

  function resolver(desenho, letras, duracaoPedida = null) {
    if (desenho.pecas.some(peca => peca.tipo === "semFim")) return { erro: "O bloco ∞ não entra na conta no tempo. Apague-o, ou deixe uma fonte alternada só.", ids: desenho.pecas.filter(peca => peca.tipo === "semFim").map(peca => peca.id) };
    const inicio = comeco(desenho, letras);
    if (inicio.erro) return inicio;
    if (!inicio.estado.size && !desenho.pecas.some(peca => peca.tipo === "CA")) return { erro: "Ponha um capacitor ou um indutor: sem eles, nada muda com o tempo.", ids: [] };
    const { lida, elementos } = ler(desenho, letras, inicio.temChave);
    if (!elementos.some(e => ["V", "I", "CA"].includes(e.tipo)) && [...inicio.estado.values()].every(valor => Math.abs(valor) < 1e-15)) return { erro: "Não há fonte nem carga guardada: nada acontece. Ponha uma fonte, ou uma carga inicial no capacitor.", ids: [] };
    const recusa = conferirSalto(lida, elementos, inicio.estado);
    if (recusa) return recusa;
    const sugerida = sugerir(lida, elementos);
    const duracao = duracaoPedida || sugerida;
    let passos = 4000;
    let curvas = andar(lida, elementos, inicio.estado, duracao, passos);
    if (!curvas) return { erro: "Este circuito não tem uma solução única no tempo.", ids: [] };
    let erro = Infinity;
    while (passos < 64000) {
      passos *= 2;
      const melhores = andar(lida, elementos, inicio.estado, duracao, passos);
      erro = mudanca(curvas, melhores);
      curvas = melhores;
      if (erro < 1e-3) break;
    }
    return { lida, elementos, curvas, duracao, sugerida, passos, diferenca: erro, preciso: erro < 1e-3, estado: inicio.estado, caso: inicio.caso, tempos: AMOSTRAS };
  }

  // O valor de uma curva em t, entre duas amostras.
  function em(resultado, id, chave, t) {
    const curva = resultado.curvas.get(id)[chave];
    const lugar = Math.min(AMOSTRAS, Math.max(0, t / resultado.duracao * AMOSTRAS));
    const n = Math.min(AMOSTRAS - 1, Math.floor(lugar));
    return curva[n] + (curva[n + 1] - curva[n]) * (lugar - n);
  }

  // Um só capacitor ou indutor, com fontes contínuas: x(t) = x∞ + (x₀ − x∞)·e^(−t/τ).
  function primeiraOrdem({ lida, elementos, estado }) {
    const guardam = elementos.filter(e => (e.tipo === "C" || e.tipo === "L") && e.a !== e.b);
    if (guardam.length !== 1 || elementos.some(e => e.tipo === "CA")) return null;
    const [alvo] = guardam;
    const R = vistaPor(lida, elementos, alvo);
    const tau = alvo.tipo === "C" ? R * alvo.valor : alvo.valor / R;
    if (!(tau > 0) || !Number.isFinite(tau)) return null;
    // Valor final: capacitor aberto, indutor em fio.
    const ativos = elementos.filter(e => !["voltimetro", "chave"].includes(e.tipo) && !(e === alvo && alvo.tipo === "C"));
    const solucao = Matriz.preparar(lida.nos, ativos.map(e => (e.tipo === "R" || e.tipo === "lampada" ? { a: e.a, b: e.b, g: 1 / e.valor } : e.tipo === "I" ? { a: e.a, b: e.b, g: 0 } : { a: e.a, b: e.b, z: e.interna || 0 })))
      ?.resolver(ativos.map(e => (e.tipo === "V" ? e.valor : e.tipo === "I" ? -e.valor : 0)));
    if (!solucao) return null;
    const final = alvo.tipo === "C" ? solucao.v[alvo.a] - solucao.v[alvo.b] : solucao.i[ativos.indexOf(alvo)];
    return { alvo, R, tau, inicial: estado.get(alvo.id), final };
  }

  // RLC em uma volta só, com fontes contínuas: α, ω₀, o tipo e a envoltória da tensão do capacitor.
  function segundaOrdem({ elementos, estado }) {
    if (elementos.some(e => e.tipo === "CA")) return null;
    const rlc = Alternada.rlcSerie(elementos);
    if (!rlc) return null;
    const { alfa, w0, capacitor, indutor } = rlc;
    const razao = alfa / w0;
    const tipo = Math.abs(razao - 1) < 1e-6 ? "crítico" : razao < 1 ? "subamortecido" : "superamortecido";
    // Tensão final do capacitor: a soma das fontes na volta, no sentido dele.
    let no = capacitor.b;
    let final = 0;
    const resto = rlc.elementos.filter(e => e !== capacitor);
    let sentidoL = 1;
    while (resto.length) {
      const e = resto.splice(resto.findIndex(outro => outro.a === no || outro.b === no), 1)[0];
      const direto = e.a === no;
      if (e.tipo === "V") final += direto ? -e.valor : e.valor;
      if (e === indutor) sentidoL = direto ? 1 : -1;
      no = direto ? e.b : e.a;
    }
    const saida = { ...rlc, tipo, final };
    if (tipo === "subamortecido") {
      const wd = Math.sqrt(w0 * w0 - alfa * alfa);
      const x0 = estado.get(capacitor.id) - final;
      const inclinacao = sentidoL * estado.get(indutor.id) / rlc.C;
      saida.wd = wd;
      saida.envoltoria = Math.hypot(x0, (inclinacao + alfa * x0) / wd);
    }
    return saida;
  }

  return { resolver, em, comeco, primeiraOrdem, segundaOrdem };
})();

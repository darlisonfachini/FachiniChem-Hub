// O bloco ∞: célula, equação, valores com 1, 2, 3... células e a mesma rede em corrente alternada.
const Infinito = (() => {
  const { Fracao } = Nucleo;
  const UM = Fracao.de(1);
  const ZERO = Fracao.de(0);

  // rede com os elementos de um tipo só, sem o bloco; p e q são os nós do bloco.
  function analisar(rede, a, b, p, q) {
    const achado = Nucleo.repeticao(rede, a, b, p, q);
    if (!achado) return null;
    const resultado = Nucleo.infinita(rede, a, b, p, q, achado);
    return { ...resultado, achado, k: achado.razao, forma: formaDaCelula(rede, achado) };
  }

  // A célula é "série; paralelo" ou "paralelo; série"? Devolve as impedâncias das duas partes, ou null.
  function formaDaCelula(rede, achado) {
    const elementos = rede.elementos.filter(e => achado.celulas[0].includes(e.id));
    const [[p0, q0], [p1, q1]] = achado.portas;
    const liga = (e, u, v) => (e.a === u && e.b === v) || (e.a === v && e.b === u);
    let serie = ZERO;
    const paralelos = { saida: null, entrada: null };
    for (const e of elementos) {
      const z = Reconhecer.zDe(e);
      if ((p0 !== p1 && liga(e, p1, p0)) || (q0 !== q1 && liga(e, q1, q0))) serie = serie.mais(z);
      else if (liga(e, p0, q0) && !paralelos.saida) paralelos.saida = z;
      else if (liga(e, p1, q1) && !paralelos.entrada) paralelos.entrada = z;
      else return null;
    }
    if (serie.zero || Boolean(paralelos.saida) === Boolean(paralelos.entrada)) return null;
    return paralelos.saida ? { ordem: "serie", serie, paralelo: paralelos.saida } : { ordem: "paralelo", serie, paralelo: paralelos.entrada };
  }

  // O que se vê da entrada da última célula desenhada com n células dali em diante e nada depois: x₁, x₂, ...
  function sequencia({ porta, razao }, quantas) {
    const { z11, z22, z12 } = porta;
    const lista = [z11];
    while (lista.length < quantas) lista.push(z11.menos(z12.vezes(z12).sobre(z22.mais(razao.vezes(lista.at(-1))))));
    return lista;
  }

  // Valores de A a B com 1, 2, 3... células, em número; no tipo C, já em capacitância.
  function finitos(rede, a, b, analise, quantas = 30) {
    const { achado } = analise;
    if (!achado.porta) return [];
    const m = achado.celulas.length;
    const k = achado.razao.numero;
    const [z11, z22, z12] = [achado.porta.z11.numero, achado.porta.z22.numero, achado.porta.z12.numero];
    const dentro = new Set(achado.celulas.flat());
    const antes = rede.elementos.filter(e => !dentro.has(e.id));
    const [p, q] = achado.portas.at(-1);
    const entrada = antes.length ? Nucleo.porta({ nos: rede.nos, elementos: antes }, a, b, p, q) : null;
    if (antes.length && !entrada) {
      // A entrada é só em série: aberta, não chega nada. Soma o que há entre A e a primeira célula.
      const emSerie = serieDaEntrada(rede, antes, a, b, p, q);
      if (emSerie === null) return [];
      return valores(x => emSerie + x);
    }
    if (!entrada) return valores(x => x);
    const [e11, e22, e12] = [entrada.z11.numero, entrada.z22.numero, entrada.z12.numero];
    return valores(x => e11 - e12 * e12 / (e22 + x));

    function valores(completar) {
      const capacitores = rede.elementos.some(e => e.tipo === "C");
      const saida = [];
      let x = z11;
      for (let n = 0; n < quantas; n++) {
        const total = completar(x / k ** (m - 1));
        saida.push(capacitores ? 1 / total : total);
        x = z11 - z12 * z12 / (z22 + k * x);
      }
      return saida;
    }
  }
  function serieDaEntrada(rede, antes, a, b, p, q) {
    const nos = { nos: rede.nos, elementos: antes.map(e => ({ ...e, tipo: "R", valor: Reconhecer.zDe(e) })) };
    const trecho = (u, v) => (u === v ? 0 : Nucleo.equivalente(nos, u, v)?.numero ?? null);
    const [direto, trocado] = [[trecho(a, p), trecho(b, q)], [trecho(a, q), trecho(b, p)]];
    const par = direto.every(valor => valor !== null) ? direto : trocado;
    return par.every(valor => valor !== null) ? par[0] + par[1] : null;
  }

  // A escada de R e R com n células, em fração: 2, 5/3, 13/8, 34/21...
  function fibonacci(quantas) {
    const porta = { z11: Fracao.de(2), z22: UM, z12: UM };
    return sequencia({ porta, razao: UM }, quantas).map(String);
  }
  const ehPhi = valor => valor && valor.d === 5n && valor.x.igual(valor.y);

  // ---- Corrente alternada. Impedância do que o bloco ∞ representa, com ω um pouco complexo para a escolha da raiz.
  function impedancia(rede, achado, omega) {
    if (!achado) return null;
    const w = [omega, -1e-9 * omega];
    const zDe = e => {
      const valor = e.valor.numero;
      if (e.tipo === "R") return [valor, 0];
      const jw = [-w[1], w[0]];
      return e.tipo === "L" ? Complexo.escala(jw, valor) : Complexo.sobre([1, 0], Complexo.escala(jw, valor));
    };
    const dentro = rede.elementos.filter(e => achado.celulas[0].includes(e.id));
    const [[p0, q0], [p1, q1]] = achado.portas;
    // Injeta 1 A em uma porta, com a outra aberta.
    const ramos = dentro.map(e => ({ a: e.a, b: e.b, z: zDe(e) }));
    const medir = (de, para) => {
      const todos = [...ramos, { a: de, b: para, g: [0, 0] }];
      const sistema = Matriz.preparar(rede.nos, todos, true);
      const solucao = sistema?.resolver([...ramos.map(() => [0, 0]), [-1, 0]]);
      return solucao && ((u, v) => Complexo.menos(solucao.v[u], solucao.v[v]));
    };
    const [entrada, saida] = [medir(p1, q1), medir(p0, q0)];
    if (!entrada || !saida) return null;
    const [z11, z22, z12] = [entrada(p1, q1), saida(p0, q0), entrada(p0, q0)];
    const k = achado.razao.numero;
    // k·X² + (z₂₂ − k·z₁₁)·X − (z₁₁z₂₂ − z₁₂²) = 0
    const meio = Complexo.menos(Complexo.escala(z11, k), z22);
    const D = Complexo.menos(Complexo.vezes(z11, z22), Complexo.vezes(z12, z12));
    const delta = Complexo.raiz(Complexo.mais(Complexo.vezes(meio, meio), Complexo.escala(D, 4 * k)));
    const raizes = [Complexo.mais(meio, delta), Complexo.menos(meio, delta)].map(r => Complexo.escala(r, 1 / (2 * k)));
    // A onda tem de diminuir ao passar de uma célula para a outra.
    const passa = X => Complexo.modulo(Complexo.sobre(z12, Complexo.mais(z22, Complexo.escala(X, k))));
    const X = passa(raizes[0]) < passa(raizes[1]) ? raizes[0] : raizes[1];
    return { entrada: X, resto: Complexo.escala(X, k), passa: passa(X) };
  }

  return { analisar, sequencia, finitos, fibonacci, ehPhi, impedancia };
})();

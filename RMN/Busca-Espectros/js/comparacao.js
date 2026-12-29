// Compara listas de sinais. A nota vai de 0 (iguais) a 1 (nada em comum).
//
// As duas listas ficam em ordem de δ e são alinhadas como dois textos: um par custa a diferença entre
// os δ, e um sinal sem par custa SEM_PAR. A soma é dividida pelo que custaria não casar nada.
// Tudo em números inteiros: décimos de ppm no ¹³C e centésimos no ¹H.
const Comparacao = (() => {
  const ESCALA = { c: 10, h: 100 };
  const SEM_PAR = { c: 30, h: 20 }; // 3 ppm e 0,20 ppm

  const PERTO_DO_SOLVENTE = { c: 0.5, h: 0.04 }; // ppm
  const PERTO_DA_AGUA = 0.1;

  // Marca como `opcional` o sinal que pode ser do solvente ou da água: se sobrar na comparação, não conta
  // contra a molécula. Com integral, a pessoa já disse que o sinal é da molécula. `solvente`: da TABELA.
  function marcarSolvente(sinais, n, solvente) {
    if (!solvente) return sinais;
    return sinais.map((x) => {
      const doSolvente = solvente[n].some((r) => Math.abs(r.d - x.d) <= PERTO_DO_SOLVENTE[n] + 1e-9);
      const daAgua = n === "h" && solvente.agua && Math.abs(solvente.agua - x.d) <= PERTO_DA_AGUA + 1e-9;
      return !x.nH && (doSolvente || daAgua) ? { ...x, opcional: true } : x;
    });
  }

  // `sinais`: os da Leitura, com `opcional` nos que podem ser do solvente: sem par, eles não contam.
  // No ¹H com integral em todos, cada H vale um, para um multipleto poder casar com vários sinais.
  function preparar(sinais, nucleo) {
    const comIntegral = nucleo === "h" && sinais.some((s) => s.nH) && sinais.every((s) => s.nH || s.opcional);
    const itens = sinais.flatMap((s, k) => {
      const item = { v: Math.round(s.d * ESCALA[nucleo]), g: s.opcional ? 0 : SEM_PAR[nucleo], k };
      return comIntegral ? Array(s.nH ?? 1).fill(item) : [item];
    }).sort((a, b) => b.v - a.v);
    const g = Float64Array.from(itens, (i) => i.g);
    return {
      nucleo, comIntegral, n: itens.length, v: Int32Array.from(itens, (i) => i.v), g, G: SEM_PAR[nucleo],
      dono: itens.map((i) => i.k), soma: g.reduce((a, b) => a + b, 0),
      a: new Float64Array(itens.length + 1), b: new Float64Array(itens.length + 1),
    };
  }

  // Nota de um espectro da base: `sig` de `inicio` a `fim`, do maior δ para o menor. `hs`: os H de cada
  // sinal, ou null. Desiste e devolve 1 quando já não dá para ficar abaixo de `corte`.
  function nota(consulta, sig, inicio, fim, hs, total, corte) {
    const { n, v, g, G, soma } = consulta;
    const maximo = soma + total * G;
    if (!maximo) return 1;
    // Um opcional pode casar com um sinal da base, por isso ele entra na conta do que dá para casar.
    if (total > n && ((total - n) * G) / maximo > corte) return 1;
    if (soma > total * G && (soma - total * G) / maximo > corte) return 1;
    let a = consulta.a, b = consulta.b;
    a[0] = 0;
    for (let j = 0; j < n; j++) a[j + 1] = a[j] + g[j];
    for (let i = inicio; i < fim; i++) {
      const x = sig[i];
      for (let h = hs ? hs[i] : 1; h > 0; h--) {
        b[0] = a[0] + G;
        for (let j = 0; j < n; j++) {
          let c = a[j] + Math.abs(x - v[j]);
          const sobraBase = a[j + 1] + G, sobraMinha = b[j] + g[j];
          if (sobraBase < c) c = sobraBase;
          if (sobraMinha < c) c = sobraMinha;
          b[j + 1] = c;
        }
        const troca = a;
        a = b;
        b = troca;
      }
    }
    return a[n] / maximo;
  }

  // O mesmo alinhamento, dizendo quem casou com quem. `base`: [{ v, nH }], do maior δ para o menor.
  // Devolve { nota, pares: [[k, m]], sobras: [k], semPar: [m] }; no ¹H com integral, um par aparece uma vez.
  function parear(consulta, base) {
    const { n, v, g, G, soma, dono } = consulta;
    const linhas = base.flatMap((s, m) => Array(consulta.comIntegral ? s.nH : 1).fill({ v: s.v, m }));
    const t = [new Float64Array(n + 1)];
    for (let j = 0; j < n; j++) t[0][j + 1] = t[0][j] + g[j];
    for (const { v: x } of linhas) {
      const a = t.at(-1), b = new Float64Array(n + 1);
      b[0] = a[0] + G;
      for (let j = 0; j < n; j++) b[j + 1] = Math.min(a[j] + Math.abs(x - v[j]), a[j + 1] + G, b[j] + g[j]);
      t.push(b);
    }
    const pares = new Map();
    let [i, j] = [linhas.length, n];
    while (i && j) {
      const aqui = t[i][j];
      if (aqui === t[i - 1][j - 1] + Math.abs(linhas[i - 1].v - v[j - 1])) {
        const par = [dono[j - 1], linhas[i - 1].m];
        pares.set(par.join(), par);
        i--;
        j--;
      } else if (aqui === t[i - 1][j] + G) i--;
      else j--;
    }
    const lista = [...pares.values()].reverse();
    const usados = [new Set(lista.map((p) => p[0])), new Set(lista.map((p) => p[1]))];
    const maximo = soma + linhas.length * G;
    return {
      nota: maximo ? t.at(-1)[n] / maximo : 1,
      pares: lista,
      sobras: [...new Set(dono)].filter((k) => !usados[0].has(k)),
      semPar: base.map((_, m) => m).filter((m) => !usados[1].has(m)),
    };
  }

  return { marcarSolvente, preparar, nota, parear, ESCALA, SEM_PAR };
})();

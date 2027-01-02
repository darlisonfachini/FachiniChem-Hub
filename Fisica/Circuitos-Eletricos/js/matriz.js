// Sistemas lineares com pivô e o circuito em forma de matriz (análise nodal modificada).
const Matriz = (() => {
  // Fatora A = P·L·U, com as linhas na mesma escala. null se não houver solução única.
  function fatorar(original) {
    const n = original.length;
    const m = original.map(linha => Float64Array.from(linha));
    const escala = m.map(linha => Math.max(...linha.map(Math.abs)));
    if (escala.some(valor => !(valor > 0))) return null;
    m.forEach((linha, i) => linha.forEach((_, j) => { linha[j] /= escala[i]; }));
    const ordem = m.map((_, i) => i);
    for (let k = 0; k < n; k++) {
      let p = k;
      for (let i = k + 1; i < n; i++) if (Math.abs(m[i][k]) > Math.abs(m[p][k])) p = i;
      if (Math.abs(m[p][k]) < 1e-14) return null;
      [m[k], m[p]] = [m[p], m[k]];
      [ordem[k], ordem[p]] = [ordem[p], ordem[k]];
      for (let i = k + 1; i < n; i++) {
        const f = m[i][k] / m[k][k];
        m[i][k] = f;
        if (f) for (let j = k + 1; j < n; j++) m[i][j] -= f * m[k][j];
      }
    }
    return b => {
      const x = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        let valor = b[ordem[i]] / escala[ordem[i]];
        for (let j = 0; j < i; j++) valor -= m[i][j] * x[j];
        x[i] = valor;
      }
      for (let i = n - 1; i >= 0; i--) {
        for (let j = i + 1; j < n; j++) x[i] -= m[i][j] * x[j];
        x[i] /= m[i][i];
      }
      return x;
    };
  }

  // Ramos de dois jeitos, com a corrente i de a para b por dentro do componente:
  //   { a, b, g }: i = g·(Va − Vb) + j          { a, b, z }: Va − Vb = e + z·i
  // Em corrente alternada, g, z, j e e são pares [real, imaginário], e a matriz tem o dobro do tamanho.
  // Devolve { resolver(fontes) }: fontes[k] é o j ou o e do ramo k. null se o sistema não tem solução única.
  function preparar(nos, ramos, complexo = false) {
    // Um nó de referência (0 V) para cada parte solta.
    const pai = Array.from({ length: nos }, (_, i) => i);
    const raiz = i => {
      while (pai[i] !== i) i = pai[i];
      return i;
    };
    const nulo = valor => (complexo ? !valor[0] && !valor[1] : !valor);
    for (const ramo of ramos) if (ramo.z !== undefined || !nulo(ramo.g)) pai[raiz(ramo.a)] = raiz(ramo.b);
    const lugar = Array(nos).fill(-1);
    let n = 0;
    for (let no = 0; no < nos; no++) if (raiz(no) !== no) lugar[no] = n++;
    const linhaDe = ramos.map(ramo => (ramo.z === undefined ? -1 : n++));
    const tamanho = complexo ? 2 * n : n;
    const m = Array.from({ length: tamanho }, () => new Float64Array(tamanho));
    const por = (i, j, valor) => {
      if (i < 0 || j < 0) return;
      if (!complexo) {
        m[i][j] += valor;
        return;
      }
      const [re, im] = Array.isArray(valor) ? valor : [valor, 0];
      m[i][j] += re;
      m[i + n][j + n] += re;
      m[i][j + n] -= im;
      m[i + n][j] += im;
    };
    const menos = valor => (Array.isArray(valor) ? [-valor[0], -valor[1]] : -valor);
    ramos.forEach((ramo, k) => {
      const [a, b] = [lugar[ramo.a], lugar[ramo.b]];
      if (ramo.z === undefined) {
        por(a, a, ramo.g);
        por(b, b, ramo.g);
        por(a, b, menos(ramo.g));
        por(b, a, menos(ramo.g));
        return;
      }
      const linha = linhaDe[k];
      por(a, linha, 1);
      por(b, linha, -1);
      por(linha, a, 1);
      por(linha, b, -1);
      por(linha, linha, menos(ramo.z));
    });
    const solucao = tamanho ? fatorar(m) : () => [];
    if (!solucao) return null;
    function resolver(fontes) {
      const b = new Float64Array(tamanho);
      const soma = (i, valor, sinal) => {
        if (i < 0 || !valor) return;
        if (!complexo) b[i] += sinal * valor;
        else {
          b[i] += sinal * valor[0];
          b[i + n] += sinal * valor[1];
        }
      };
      ramos.forEach((ramo, k) => {
        if (ramo.z === undefined) {
          soma(lugar[ramo.a], fontes[k], -1);
          soma(lugar[ramo.b], fontes[k], 1);
        } else soma(linhaDe[k], fontes[k], 1);
      });
      const x = solucao(b);
      const pegar = i => (complexo ? (i < 0 ? [0, 0] : [x[i], x[i + n]]) : i < 0 ? 0 : x[i]);
      const v = lugar.map(pegar);
      const i = ramos.map((ramo, k) => {
        if (ramo.z !== undefined) return pegar(linhaDe[k]);
        if (!complexo) return ramo.g * (v[ramo.a] - v[ramo.b]) + (fontes[k] || 0);
        const d = Complexo.menos(v[ramo.a], v[ramo.b]);
        return Complexo.mais(Complexo.vezes(ramo.g, d), fontes[k] || [0, 0]);
      });
      return { v, i };
    }
    return { resolver, referencia: no => raiz(no) };
  }

  return { fatorar, preparar };
})();

// Números complexos em pares [real, imaginário].
const Complexo = (() => {
  const mais = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const menos = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const vezes = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const conjugado = a => [a[0], -a[1]];
  const modulo = a => Math.hypot(a[0], a[1]);
  const fase = a => Math.atan2(a[1], a[0]) * 180 / Math.PI;
  const sobre = (a, b) => {
    const d = b[0] * b[0] + b[1] * b[1];
    return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
  };
  const escala = (a, f) => [a[0] * f, a[1] * f];
  const polar = (r, graus) => [r * Math.cos(graus * Math.PI / 180), r * Math.sin(graus * Math.PI / 180)];
  function raiz(a) {
    const r = Math.sqrt(modulo(a));
    const f = Math.atan2(a[1], a[0]) / 2;
    return [r * Math.cos(f), r * Math.sin(f)];
  }
  return { mais, menos, vezes, sobre, escala, conjugado, modulo, fase, polar, raiz };
})();

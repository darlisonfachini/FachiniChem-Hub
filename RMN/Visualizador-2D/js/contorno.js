// Curvas de nível: passa uma vez pelos dados e guarda os segmentos, em índices (j, i).
const Contorno = (() => {
  const NIVEIS = 12;
  const RAZAO = 1.4; // entre um nível e o seguinte

  // Ruído pela mediana de |y|, e o ponto mais alto.
  function medir(y) {
    const salto = Math.max(1, Math.floor(y.length / 100000));
    const amostra = [];
    let maior = 0;
    for (let k = 0; k < y.length; k++) {
      const a = Math.abs(y[k]);
      if (a > maior) maior = a;
      if (k % salto === 0) amostra.push(a);
    }
    const ordem = Float32Array.from(amostra).sort();
    return { maior, ruido: ordem[ordem.length >> 1] / 0.6745 };
  }

  // base: nível mais baixo, positivo. Devolve {mais, menos}: listas de Float32Array [j0, i0, j1, i1, ...].
  function calcular(y, n1, n2, base) {
    const [mais, menos] = [[], []].map(() => Array.from({ length: NIVEIS }, () => []));
    const niveis = Array.from({ length: NIVEIS }, (_, k) => base * RAZAO ** k);
    const v = [0, 0, 0, 0];
    for (let i = 0; i < n1 - 1; i++) {
      for (let j = 0; j < n2 - 1; j++) {
        const p = i * n2 + j;
        [v[0], v[1], v[2], v[3]] = [y[p], y[p + 1], y[p + n2 + 1], y[p + n2]];
        const maximo = Math.max(v[0], v[1], v[2], v[3]);
        const minimo = Math.min(v[0], v[1], v[2], v[3]);
        if (maximo > base) celula(v, i, j, 1, minimo, maximo, niveis, mais);
        if (minimo < -base) celula(v, i, j, -1, -maximo, -minimo, niveis, menos);
      }
    }
    return { mais: mais.map((s) => Float32Array.from(s)), menos: menos.map((s) => Float32Array.from(s)) };
  }

  function celula(v, i, j, sinal, minimo, maximo, niveis, saida) {
    for (let k = 0; k < niveis.length && niveis[k] < maximo; k++) {
      const nivel = niveis[k];
      if (nivel <= minimo) continue;
      const pontos = [];
      for (let lado = 0; lado < 4; lado++) {
        const a = v[lado] * sinal;
        const b = v[(lado + 1) & 3] * sinal;
        if ((a > nivel) === (b > nivel)) continue;
        const t = (nivel - a) / (b - a);
        if (lado === 0) pontos.push(j + t, i);
        else if (lado === 1) pontos.push(j + 1, i + t);
        else if (lado === 2) pontos.push(j + 1 - t, i + 1);
        else pontos.push(j, i + 1 - t);
      }
      saida[k].push(...pontos); // 2 ou 4 pontos: um ou dois segmentos
    }
  }

  return { medir, calcular };
})();

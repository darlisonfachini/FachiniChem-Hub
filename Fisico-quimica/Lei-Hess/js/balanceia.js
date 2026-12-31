// Balanceamento por eliminação de Gauss, com frações de BigInt: a conta é exata. Sem tela.
const Balanceia = (() => {
  const abs = (a) => (a < 0n ? -a : a);
  const mdc = (a, b) => { while (b) [a, b] = [b, a % b]; return abs(a); };

  // Vetores que zeram todas as linhas da matriz de inteiros, cada um com os menores inteiros.
  function solucoes(matriz, colunas) {
    const linhas = matriz.map((l) => [...l]);
    const pivos = [];
    for (let c = 0; c < colunas; c++) {
      const r = pivos.length;
      const p = linhas.findIndex((l, i) => i >= r && l[c] !== 0n);
      if (p < 0) continue;
      [linhas[r], linhas[p]] = [linhas[p], linhas[r]];
      linhas.forEach((l, i) => {
        if (i === r || l[c] === 0n) return;
        const [a, b] = [linhas[r][c], l[c]];
        const nova = l.map((v, j) => v * a - linhas[r][j] * b);
        const d = nova.reduce(mdc, 0n) || 1n;
        linhas[i] = nova.map((v) => v / d);
      });
      pivos.push(c);
    }
    const livres = [...Array(colunas).keys()].filter((c) => !pivos.includes(c));
    return livres.map((livre) => {
      const comum = pivos.reduce((m, c, r) => m * abs(linhas[r][c]) / mdc(m, linhas[r][c]), 1n);
      const v = Array(colunas).fill(0n);
      v[livre] = comum;
      pivos.forEach((c, r) => { v[c] = -linhas[r][livre] * comum / linhas[r][c]; });
      const d = v.reduce(mdc, 0n);
      return v.map((x) => x / d);
    });
  }

  // Se todos têm o mesmo sinal, devolve o vetor positivo.
  function positivo(v) {
    if (v.every((x) => x >= 0n)) return v;
    return v.every((x) => x <= 0n) ? v.map((x) => -x) : null;
  }

  return { solucoes, positivo };
})();

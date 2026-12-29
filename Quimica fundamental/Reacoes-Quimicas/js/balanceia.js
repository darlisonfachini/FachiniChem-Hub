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

  // Reações que não podem ser divididas em outras: cada uma usa um conjunto mínimo de substâncias.
  function reacoesIndependentes(matriz, colunas) {
    const achadas = [];
    const conjuntos = [...Array(2 ** colunas).keys()].slice(1)
      .map((m) => [...Array(colunas).keys()].filter((c) => m & (1 << c)))
      .sort((a, b) => a.length - b.length);
    for (const cs of conjuntos) {
      if (achadas.some((v) => v.every((x, c) => !x || cs.includes(c)))) continue;
      const base = solucoes(matriz.map((l) => cs.map((c) => l[c])), cs.length);
      const v = base.length === 1 && positivo(base[0]);
      if (!v || v.includes(0n)) continue;
      const inteiro = Array(colunas).fill(0n);
      cs.forEach((c, i) => { inteiro[c] = v[i]; });
      achadas.push(inteiro);
    }
    const soma = (v) => v.reduce((a, b) => a + b, 0n);
    return achadas.sort((a, b) => Number(soma(a) - soma(b)));
  }

  const lista = (nomes) => (nomes.length < 2 ? nomes.join("") : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`);
  const nomesDe = (especies) => lista(especies.map(Formulas.unicode));
  const nenhuma = (motivo) => ({ tipo: "nenhuma", motivo });

  function resolver({ reagentes, produtos }) {
    const especies = [...reagentes, ...produtos];
    const n = especies.length;
    const repetidas = reagentes.filter((r) => produtos.some((p) => Formulas.mesma(r, p)));
    if (repetidas.length) return nenhuma(`${nomesDe(repetidas)} aparece nos dois lados. Deixe só no lado em que sobra.`);

    const lado = (i) => (i < reagentes.length ? 1 : -1);
    const elementos = [...new Set(especies.flatMap((e) => Object.keys(e.atomos)))];
    const atomos = elementos.map((s) => especies.map((e, i) => BigInt((e.atomos[s] ?? 0) * lado(i))));
    const matriz = [...atomos, especies.map((e, i) => BigInt(e.carga * lado(i)))];

    const base = solucoes(matriz, n);
    if (base.length === 1) {
      const v = positivo(base[0]);
      if (v && !v.includes(0n)) return { tipo: "unica", coeficientes: v };
      if (!v) {
        const [mais, menos] = [1, -1].map((s) => especies.filter((_, i) => Math.sign(Number(base[0][i])) === s));
        const trocadas = menos.length <= mais.length ? menos : mais;
        if (trocadas.length === 1) return nenhuma(`Só fecharia com ${nomesDe(trocadas)} do outro lado da equação.`);
      }
    }

    const soDeUmLado = [[reagentes, produtos, "nos reagentes"], [produtos, reagentes, "nos produtos"]].map(([a, b, onde]) => {
      const so = elementos.filter((s) => a.some((e) => e.atomos[s]) && !b.some((e) => e.atomos[s])).map((s) => ELEMENTOS[s]);
      return so.length ? `${lista(so)} só ${so.length > 1 ? "aparecem" : "aparece"} ${onde}` : "";
    }).filter(Boolean);
    if (soDeUmLado.length) return nenhuma(`Não fecha: ${soDeUmLado.join("; ")}.`);

    if (base.length > 1) {
      if (n > 14) return nenhuma("Há substâncias demais para separar as reações misturadas. Divida a equação.");
      const reacoes = reacoesIndependentes(matriz, n);
      const fora = especies.filter((_, i) => reacoes.every((v) => !v[i]));
      if (!fora.length) return { tipo: "infinitas", reacoes };
      if (reacoes.length) return nenhuma(`${nomesDe(fora)} não tem como participar desta reação.`);
    } else if (base.length === 1) {
      return nenhuma(`${nomesDe(especies.filter((_, i) => !base[0][i]))} não tem como participar desta reação.`);
    }

    if (solucoes(atomos, n).some((v) => positivo(v) && !v.includes(0n)))
      return nenhuma("Os átomos fecham, mas a carga não. Confira as cargas ou se falta um íon ou elétron.");
    return nenhuma("Não existem coeficientes que fechem todos os elementos ao mesmo tempo. Confira se falta alguma substância.");
  }

  return { resolver, solucoes, positivo, mdc };
})();

// O ímã em pedaços, em uma cena de −1 a 1 na horizontal. As linhas de B são fechadas: por fora, do norte ao sul; por dentro, de volta.
const Ima = (() => {
  // aberto: de 0 (ainda colados) a 1 (separados).
  function pedacos(partes, aberto = 1) {
    const vao = partes === 1 ? 0 : 0.34 / partes ** 0.35;
    const longo = partes === 1 ? 0.8 : (1.9 - vao * (partes - 1)) / partes * 0.72;
    const passo = partes === 1 ? 0 : longo + (1.9 - longo * partes) / (partes - 1) * aberto * 0.86;
    return Array.from({ length: partes }, (_, k) => ({ x: (k - (partes - 1) / 2) * passo, meio: longo / 2, alto: Math.min(0.11, longo * 0.3) }));
  }
  function bezier(a, b, c, d, n) {
    return Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n;
      const [p, q, r, s] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
      return [p * a[0] + q * b[0] + r * c[0] + s * d[0], p * a[1] + q * b[1] + r * c[1] + s * d[1]];
    });
  }
  // As linhas de um pedaço: duas para cima e duas para baixo. Cada uma: { fora, dentro }, com as duas partes ligadas.
  function linhasDe({ x, meio, alto }) {
    return [-1, 1].flatMap(lado => [0.62, 1.15].map((tamanho, n) => {
      const y0 = lado * alto * (n ? 0.3 : 0.65);
      const H = lado * (alto + tamanho * meio);
      const abre = tamanho * meio * (n ? 1.15 : 0.95);
      const ida = bezier([meio, y0], [meio + abre, y0], [meio * 0.85 + abre * 0.75, H], [0, H], 16);
      const fora = [...ida, ...ida.slice(0, -1).reverse().map(([a, b]) => [-a, b])].map(([a, b]) => [a + x, b]);
      return { fora, dentro: [[x - meio, y0], [x - meio / 3, y0], [x + meio / 3, y0], [x + meio, y0]] };
    }));
  }
  const linhas = (partes, aberto = 1) => pedacos(partes, aberto).flatMap(linhasDe).map(({ fora, dentro }) => [...fora, ...dentro.slice(1, -1)]);
  return { pedacos, linhasDe, linhas };
})();

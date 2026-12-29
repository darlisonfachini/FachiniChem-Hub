// As linhas dos sinais em SVG. Só a posição tem significado.
const Grafico = (() => {
  const MARGEM = 26, TOPO = 14, ALTURA_DO_NIVEL = 32, NIVEIS = 5, LETRA = 7.4;
  const PASSOS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
  const texto = (valor) => String(valor).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const numero = (v, casas) => v.toFixed(casas).replace(".", ",").replace("-", "−");

  // O eixo cobre a faixa comum do núcleo e cresce se houver sinal fora dela.
  function eixo(sinais, nucleo) {
    const ds = sinais.map((s) => s.d);
    const [maior, menor, folga] = nucleo === "h" ? [8, 0, 0.5] : [180, 0, 8];
    return { de: Math.max(maior, ...ds.map((d) => Math.ceil(d + folga))), ate: Math.min(menor, ...ds.map((d) => Math.floor(d < 0 ? d - folga : 0))) };
  }

  // sinais: [{ d, rotulo, classe }], na ordem da lista da pessoa.
  function svg(sinais, { nucleo, largura }) {
    const { de, ate } = eixo(sinais, nucleo);
    const x = (d) => MARGEM + ((de - d) / (de - ate)) * (largura - 2 * MARGEM);
    // Cada nome fica no nível mais baixo em que cabe; sem lugar, fica só a linha.
    const fins = Array(NIVEIS).fill(-Infinity);
    const postos = sinais.map((s, i) => ({ ...s, i, x: x(s.d) })).sort((a, b) => a.x - b.x).map((s) => {
      const meia = (Math.max(s.rotulo.length, 5) * LETRA) / 2;
      const centro = Math.min(largura - meia, Math.max(meia, s.x));
      const nivel = fins.findIndex((fim) => centro - meia > fim + 4);
      if (nivel >= 0) fins[nivel] = centro + meia;
      return { ...s, centro, nivel };
    });
    const usados = Math.max(1, ...postos.map((p) => p.nivel + 1));
    const base = TOPO + usados * ALTURA_DO_NIVEL + 44;
    const linhas = postos.map(({ d, i, x: px, centro, nivel, rotulo, classe }) => {
      const y = nivel < 0 ? base : TOPO + (usados - nivel) * ALTURA_DO_NIVEL - 8;
      const nome = nivel < 0 ? "" : `<text class="nome" x="${centro.toFixed(1)}" y="${y - 14}">${texto(rotulo)}</text><text x="${centro.toFixed(1)}" y="${y}">${numero(d, 2)}</text>` +
        `<path class="guia" d="M${px.toFixed(1)} ${y + 4}V${base - 40}"/>`;
      return `<g class="${classe}" data-i="${i}"><title>${numero(d, 2)} ppm: ${texto(rotulo)}</title>${nome}<path class="linha" d="M${px.toFixed(1)} ${base - 40}V${base}"/></g>`;
    });
    const passo = PASSOS.find((p) => (p / (de - ate)) * (largura - 2 * MARGEM) >= 40) ?? 100;
    const marcas = [];
    for (let n = Math.ceil(ate / passo - 1e-9); n * passo <= de + 1e-9; n++) {
      const px = x(n * passo).toFixed(1);
      marcas.push(`<path class="eixo" d="M${px} ${base}v5"/><text x="${px}" y="${base + 19}">${numero(n * passo, passo < 1 ? 1 : 0)}</text>`);
    }
    return `<svg viewBox="0 0 ${largura} ${base + 26}" height="${base + 26}" role="img" aria-label="Posição dos ${sinais.length} sinais no eixo de δ">` +
      `<g class="escala"><path class="eixo" d="M${MARGEM} ${base}H${largura - MARGEM}"/>${marcas.join("")}</g>${linhas.join("")}</svg>`;
  }

  return { svg, eixo };
})();

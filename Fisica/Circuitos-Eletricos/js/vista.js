// Da grade para a tela e de volta. Um quadrado da grade vale "px" pixels: 40 em 100%.
const Vista = (() => {
  const CEM = 40;
  const [MENOR, MAIOR] = [0.4 * CEM, 2 * CEM];
  const entre = (valor, menor, maior) => Math.min(maior, Math.max(menor, valor));

  function criar() {
    const vista = {
      largura: 800, altura: 560, px: CEM, ox: 24, oy: 20,
      get escala() { return vista.px / CEM; },
      paraTela: (x, y) => [vista.ox + x * vista.px, vista.oy + y * vista.px],
      paraGrade: (sx, sy) => [(sx - vista.ox) / vista.px, (sy - vista.oy) / vista.px],
      // O ponto da grade mais perto.
      ponto(sx, sy) {
        const [x, y] = vista.paraGrade(sx, sy);
        return [Math.round(x), Math.round(y)];
      },
      arrastar(dx, dy) {
        vista.ox += dx;
        vista.oy += dy;
      },
      // Aproxima mantendo parado o que está sob (sx, sy).
      aproximar(fator, sx, sy) {
        const [x, y] = vista.paraGrade(sx, sy);
        vista.px = entre(vista.px * fator, MENOR, MAIOR);
        vista.ox = sx - x * vista.px;
        vista.oy = sy - y * vista.px;
      },
      // Mostra a caixa { x0, y0, x1, y1 } inteira, no meio, sem passar de 100%. margens em pixels.
      enquadrar(caixa, { esquerda = 50, direita = 50, topo = 50, base = 60 } = {}) {
        const [largura, altura] = [vista.largura - esquerda - direita, vista.altura - topo - base];
        const [w, h] = [Math.max(1, caixa.x1 - caixa.x0), Math.max(1, caixa.y1 - caixa.y0)];
        vista.px = entre(Math.min(largura / w, altura / h, CEM), MENOR, MAIOR);
        vista.ox = esquerda + (largura - w * vista.px) / 2 - caixa.x0 * vista.px;
        vista.oy = topo + (altura - h * vista.px) / 2 - caixa.y0 * vista.px;
      }
    };
    return vista;
  }
  return { criar };
})();

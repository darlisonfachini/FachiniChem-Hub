// Os campos das cenas pequenas, vistos em um plano, e a lupa da forma diferencial: a caixinha e a rodinha de pás.
// Lugares em unidades da cena; o raio da barra carregada, do disco e do fio vale 1.
const Campos = (() => {
  const D = Desenho;
  const { hypot, atan, log, cos, sin, max, abs, PI } = Math;
  // Barra comprida e carregada, vista de ponta: cresce por dentro e cai com 1/r por fora.
  const barra = ([x, y]) => {
    const r2 = x * x + y * y;
    return r2 < 1 ? [x, y] : [x / r2, y / r2];
  };
  // Em volta de um disco, no sentido anti-horário.
  const roda = p => {
    const [a, b] = barra(p);
    return [-b, a];
  };
  // Ímã comprido na direção da tela, com o norte à direita: duas folhas de corrente em y = ±b, de −a a a. Serve dentro e fora.
  function ima([x, y], a = 1.3, b = 0.5) {
    const folha = y0 => {
      const h = y - y0 || 1e-9;
      return [-(atan((a - x) / h) - atan((-a - x) / h)), 0.5 * log(((x + a) ** 2 + h * h) / ((x - a) ** 2 + h * h))];
    };
    const [cima, baixo] = [folha(b), folha(-b)];
    return [(cima[0] - baixo[0]) / (2 * PI), (cima[1] - baixo[1]) / (2 * PI)];
  }
  // O que sai menos o que entra em um quadrado de lado 2d, e a volta em torno dele, pelo meio de cada pedaço dos lados.
  function noQuadrado(campo, [x, y], d, n = 24) {
    let [sai, volta] = [0, 0];
    for (let k = 0; k < n; k++) {
      const t = -d + 2 * d * (k + 0.5) / n;
      const passo = 2 * d / n;
      const [dir, esq, cima, baixo] = [campo([x + d, y + t]), campo([x - d, y + t]), campo([x + t, y + d]), campo([x + t, y - d])];
      sai += (dir[0] - esq[0] + cima[1] - baixo[1]) * passo;
      volta += (dir[1] - esq[1] - cima[0] + baixo[0]) * passo;
    }
    return { sai, volta };
  }

  // A caixinha: em cada face, três setas com a parte do campo que a atravessa. Laranja se sai, azul se entra.
  function caixinha(g, [cx, cy], raio, campo, p, d, forte) {
    const lado = raio * 0.42;
    g.fillStyle = "rgb(241 240 238 / .06)";
    g.fillRect(cx - lado, cy - lado, 2 * lado, 2 * lado);
    g.strokeStyle = forte ? D.LARANJA : D.BRANCO;
    g.lineWidth = forte ? 3 : 1.8;
    g.strokeRect(cx - lado, cy - lado, 2 * lado, 2 * lado);
    const faces = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const setas = faces.flatMap(([nx, ny]) => [-0.6, 0, 0.6].map(t => {
      const lugar = [nx + (nx ? 0 : t), ny + (ny ? 0 : t)];
      const [ex, ey] = campo([p[0] + d * lugar[0], p[1] + d * lugar[1]]);
      return { lugar, n: [nx, ny], valor: ex * nx + ey * ny };
    }));
    const maior = max(...setas.map(({ valor }) => abs(valor)), 1e-9);
    for (const { lugar, n: [nx, ny], valor } of setas) {
      const longa = raio * 0.44 * abs(valor) / maior;
      if (longa < 3) continue;
      const [x, y] = [cx + lugar[0] * lado, cy - lugar[1] * lado];
      const [dx, dy] = [nx * longa, -ny * longa];
      if (valor > 0) D.seta(g, x, y, x + dx, y + dy, D.LARANJA, 2.6);
      else D.seta(g, x + dx, y + dy, x, y, D.AZUL, 2.6);
    }
  }
  // A rodinha: quatro pás. O campo na ponta de cada uma aparece em volta.
  function rodinha(g, [cx, cy], raio, campo, p, d, angulo, forte, cor) {
    const setas = Array.from({ length: 8 }, (_, k) => {
      const a = k * PI / 4;
      return { a, f: campo([p[0] + d * cos(a), p[1] + d * sin(a)]) };
    });
    const maior = max(...setas.map(({ f }) => hypot(...f)), 1e-9);
    for (const { a, f } of setas) {
      const [x, y] = [cx + raio * 0.72 * cos(a), cy - raio * 0.72 * sin(a)];
      const [dx, dy] = [f[0] / maior * raio * 0.19, -f[1] / maior * raio * 0.19];
      D.seta(g, x - dx, y - dy, x + dx, y + dy, cor, 2.4);
    }
    for (let k = 0; k < 4; k++) {
      const a = angulo + k * PI / 2;
      const ponta = [cx + raio * 0.42 * cos(a), cy - raio * 0.42 * sin(a)];
      D.traco(g, [[cx, cy], ponta], forte ? D.LARANJA : D.BRANCO, 3);
      D.traco(g, [[ponta[0] - raio * 0.09 * sin(a), ponta[1] - raio * 0.09 * cos(a)], [ponta[0] + raio * 0.09 * sin(a), ponta[1] + raio * 0.09 * cos(a)]], forte ? D.LARANJA : D.BRANCO, 5);
    }
    D.disco(g, cx, cy, 5, D.CINZA);
  }
  // O círculo da lupa, ligado ao ponto por uma linha fina.
  function lupa(g, ponto, centro, raio, dentro) {
    const longe = hypot(centro[0] - ponto[0], centro[1] - ponto[1]) || 1;
    if (longe > raio) D.traco(g, [ponto, [centro[0] + (ponto[0] - centro[0]) * raio / longe, centro[1] + (ponto[1] - centro[1]) * raio / longe]], "#c9805f", 1.3);
    g.save();
    g.beginPath();
    g.arc(...centro, raio, 0, 2 * PI);
    g.fillStyle = "#0d0c0b";
    g.fill();
    g.clip();
    dentro();
    g.restore();
    D.anel(g, ...centro, raio, D.LARANJA, 2.6);
    D.anel(g, ...ponto, 7, D.LARANJA, 2.6, D.FUNDO);
  }
  return { barra, roda, ima, noQuadrado, caixinha, rodinha, lupa };
})();

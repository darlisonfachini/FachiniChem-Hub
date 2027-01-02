// Pontinhos que correm pelo circuito no sentido da corrente convencional, e as cores do potencial.
const Correntes = (() => {
  const D = Desenho;
  const ESPACO = 26;

  // Pedaços por onde os pontinhos andam: os fios, e as pontas de cada peça, fora do símbolo.
  function pedacos(app, lida, fios, corrente) {
    const saida = fios.map(({ id, de, ate, i }, n) => ({ chave: `${id}:${n}`, p: app.vista.paraTela(...de), q: app.vista.paraTela(...ate), i }));
    for (const { peca } of lida.elementos) {
      const m = Circuito.centro(app, peca);
      const i = corrente(peca.id);
      saida.push({ chave: `${peca.id}:a`, p: m.p, q: m.antes, i }, { chave: `${peca.id}:b`, p: m.depois, q: m.q, i });
    }
    return saida;
  }

  function criar() {
    const andado = new Map();
    return {
      // maior: a corrente que corre a 120 px/s. Devolve true se algo se mexe.
      desenhar(g, app, lida, fios, corrente, maior, dt) {
        const parado = Ciclo.parado();
        let mexe = false;
        for (const { chave, p, q, i } of pedacos(app, lida, fios, corrente)) {
          const parte = maior ? Math.abs(i) / maior : 0;
          if (parte < 0.002) continue;
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const [ux, uy] = [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
          if (parado) {
            // Sem animação, uma ponta de seta mostra o sentido.
            if (d > 14) flecha(g, p[0] + ux * d / 2, p[1] + uy * d / 2, i > 0 ? [ux, uy] : [-ux, -uy]);
            continue;
          }
          mexe = true;
          const passo = Math.sign(i) * (10 + 110 * Math.min(1, parte)) * dt;
          const fase = (((andado.get(chave) || 0) + passo) % ESPACO + ESPACO) % ESPACO;
          andado.set(chave, fase);
          for (let x = fase; x < d; x += ESPACO) D.disco(g, p[0] + ux * x, p[1] + uy * x, 2.6, "#ffd2bc");
        }
        return mexe;
      }
    };
  }
  function flecha(g, x, y, [ux, uy]) {
    g.fillStyle = "#ffd2bc";
    g.beginPath();
    g.moveTo(x + ux * 7, y + uy * 7);
    g.lineTo(x - ux * 5 - uy * 5, y - uy * 5 + ux * 5);
    g.lineTo(x - ux * 5 + uy * 5, y - uy * 5 - ux * 5);
    g.fill();
  }

  // Laranja no potencial maior, cinza no menor.
  function cores(v) {
    const [menor, maior] = [Math.min(...v), Math.max(...v)];
    return no => D.mistura("#77736e", D.LARANJA, maior > menor ? (v[no] - menor) / (maior - menor) : 0);
  }
  // Para onde vai a corrente de uma peça, em palavras.
  function sentido(peca, i) {
    const [dx, dy] = [(peca.x2 - peca.x1) * Math.sign(i), (peca.y2 - peca.y1) * Math.sign(i)];
    const partes = [];
    if (dy) partes.push(dy > 0 ? "para baixo" : "para cima");
    if (dx) partes.push(dx > 0 ? "para a direita" : "para a esquerda");
    if (Math.abs(dx) > 2.5 * Math.abs(dy)) return partes.at(-1);
    if (Math.abs(dy) > 2.5 * Math.abs(dx)) return partes[0];
    return partes.join(" e ");
  }
  const brilho = potencia => Math.sqrt(Math.max(0, potencia) / (Math.max(0, potencia) + 2));

  return { criar, cores, sentido, brilho };
})();

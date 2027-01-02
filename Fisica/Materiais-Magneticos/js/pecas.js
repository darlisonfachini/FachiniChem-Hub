// Desenhos usados por mais de um modo.
const Pecas = (() => {
  const D = Desenho;
  function comAlfa(g, alfa, desenha) {
    if (alfa <= 0) return;
    g.save();
    g.globalAlpha *= Math.min(1, alfa);
    desenha();
    g.restore();
  }
  // Corrente que fura a tela: um ponto se sai (a ponta da seta), um X se entra (as penas).
  function furo(g, x, y, raio, sai, cor = D.LARANJA) {
    D.anel(g, x, y, raio, cor, 2.4, D.FUNDO);
    if (sai) D.disco(g, x, y, raio * 0.32, cor);
    else {
      const b = raio * 0.62;
      D.traco(g, [[x - b, y - b], [x + b, y + b]], cor, 2.2);
      D.traco(g, [[x - b, y + b], [x + b, y - b]], cor, 2.2);
    }
  }
  return { comAlfa, furo };
})();

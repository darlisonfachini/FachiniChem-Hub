// A cena viva desta ferramenta, para a janela do Hub e para o topo da página. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
// Recebe t e dt em segundos, X e Y do mouse (espaço de 340 por 280, centro em 0) e manda, quando o mouse comanda.
// Com dt = 0 fica parada. Devolve as duas linhas de leitura.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Equilíbrio químico"; // o nome exato da ferramenta em Hub/js/ferramentas.js
  const { SINAL, TEXTO, APOIO, CINZA, limita, num } = DESENHO;
  let g; // a tela da vez
  const ponto = (x, y, raio, cor) => {
    g.fillStyle = cor;
    g.beginPath();
    g.arc(x, y, raio, 0, 7);
    g.fill();
  };
  const risco = (pontos, cor, largura = 2, tracejado = []) => {
    g.strokeStyle = cor;
    g.lineWidth = largura;
    g.lineJoin = g.lineCap = "round";
    g.setLineDash(tracejado);
    g.beginPath();
    for (const [x, y] of pontos) g.lineTo(x, y);
    g.stroke();
    g.setLineDash([]);
  };
  const letra = (texto, x, y, cor = APOIO, tamanho = 13, lado = "center") => {
    g.font = `500 ${tamanho}px "IBM Plex Sans", sans-serif`;
    g.textAlign = lado;
    g.fillStyle = cor;
    g.fillText(texto, x, y);
  };
  // Aproxima do alvo: quase na hora sob o mouse, devagar sozinha.
  const segue = (valor, alvo, dt, manda) => valor + (alvo - valor) * (1 - Math.exp(-dt * (manda ? 45 : 7)));

  // N₂O₄ ⇌ 2 NO₂ a 298,15 K, K = 0,148368 (NBS, como em js/calculo.js). 1 mol de N₂O₄ no início.
  const K = .148368;
  const RT = .08314462618 * 298.15;
  // Pela raiz positiva de 4x² RT/V = K(1 − x).
  const dissociada = V => {
    const c = K * V / (4 * RT);
    return (-c + Math.sqrt(c * c + 4 * c)) / 2;
  };
  const N = 16; // moléculas de N₂O₄ se nada se dissociasse
  const MOLECULAS = Array.from({ length: N }, (_, i) => ({
    x: (i * .618 + .13) % 1, y: (i * .382 + .21) % 1, fase: i * 2.4, aberta: 0
  }));
  let V = 60;
  function cena({ t, dt, X, manda }) {
    // O mouse para a direita puxa o êmbolo. De 5 a 100 L.
    V = segue(V, manda ? 5 + 95 * limita((X + 40) / 190) : 45 - 36 * Math.cos(t * .4), dt, manda);
    const direita = -40 + (V - 5) / 95 * 190;
    const esquerda = -140;
    const [topo, baixo] = [-78, 82];
    const x = dissociada(V);
    risco([[direita, topo], [esquerda, topo], [esquerda, baixo], [direita, baixo]], CINZA, 2.4);
    risco([[direita, topo + 3], [direita, baixo - 3]], SINAL, 5);
    risco([[direita, 2], [Math.min(direita + 20, 168), 2]], SINAL, 3);
    MOLECULAS.forEach((m, i) => {
      m.aberta = segue(m.aberta, (i + .5) / N < x ? 1 : 0, dt, false);
      const largura = direita - esquerda - 26;
      const cx = esquerda + 13 + largura * (.5 + .5 * Math.sin(m.x * 6.3 + t * .31 * (.6 + m.y)));
      const cy = topo + 16 + (baixo - topo - 32) * (.5 + .5 * Math.sin(m.y * 6.3 + t * .43 * (.6 + m.x)));
      const afasta = 4.5 + m.aberta * 9;
      const [dx, dy] = [Math.cos(t * .5 + m.fase) * afasta, Math.sin(t * .5 + m.fase) * afasta];
      const cor = m.aberta > .5 ? SINAL : TEXTO;
      for (const lado of [-1, 1]) {
        ponto(Math.min(direita - 8, Math.max(esquerda + 7, cx + lado * dx)), Math.min(baixo - 7, Math.max(topo + 7, cy + lado * dy)), 5, cor);
      }
    });
    letra("N₂O₄", -66, 116, TEXTO, 18);
    letra("⇌", 0, 116, APOIO, 20);
    letra("2 NO₂", 66, 116, SINAL, 18);
    return [`V = ${num(V, 0)} L`, `${num(100 * x, 0)}% do N₂O₄ dissociado`];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

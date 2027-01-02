// O relevo do potencial: uma malha hexagonal que sobe nas cargas positivas e afunda nas negativas.
const Relevo = (() => {
  const LADO = 15; // lado do hexágono, em px
  const FAIXAS = 9;

  // Hexágonos que cobrem o palco, com o centro na origem. Refeita só quando o tamanho muda.
  function malha(largura, altura) {
    const meio = Math.sqrt(3) / 2;
    const vertices = [];
    const vistos = new Map();
    const hexagonos = [];
    const vertice = (x, y) => {
      const chave = `${Math.round(x * 4)},${Math.round(y * 4)}`;
      if (!vistos.has(chave)) {
        vistos.set(chave, vertices.length);
        vertices.push([x, y]);
      }
      return vistos.get(chave);
    };
    const linhas = Math.ceil(altura / 2 / (1.5 * LADO));
    const colunas = Math.ceil(largura / 2 / (2 * meio * LADO));
    for (let j = -linhas; j <= linhas; j++) {
      for (let i = -colunas; i <= colunas; i++) {
        const x = (2 * i + Math.abs(j % 2)) * meio * LADO;
        const y = 1.5 * j * LADO;
        hexagonos.push({ x, y, cantos: Array.from({ length: 6 }, (_, k) => vertice(x + LADO * Math.sin(k * Math.PI / 3), y + LADO * Math.cos(k * Math.PI / 3))) });
      }
    }
    return { vertices, hexagonos };
  }

  const TINTAS = Array.from({ length: FAIXAS }, (_, n) => {
    const parte = n / (FAIXAS - 1) * 2 - 1;
    const cinza = [125, 120, 115];
    const alvo = parte > 0 ? [255, 155, 113] : [134, 182, 214];
    const quanto = Math.min(1, Math.abs(parte) * 1.5);
    return cinza.map((valor, k) => Math.round(valor + (alvo[k] - valor) * quanto));
  });

  // alturas(x, y) devolve de −1 a 1. vista.t vai de 0 (mesa plana) a 1.
  function desenhar(g, vista, forma, alturas) {
    const { vertices, hexagonos } = forma;
    const { px, cx, cy } = vista;
    const niveis = new Float32Array(vertices.length);
    const pontos = vertices.map(([a, b], n) => {
      const x = cx + a / px;
      const y = cy + (b + vista.desce) / px;
      niveis[n] = alturas(x, y);
      return vista.paraTela(x, y, niveis[n] * vista.relevo);
    });
    // De trás para a frente, para o morro da frente cobrir o de trás.
    const ordem = hexagonos.map(({ cantos }) => {
      const fundo = cantos.reduce((soma, n) => soma + pontos[n][2], 0) / 6;
      const nivel = cantos.reduce((soma, n) => soma + niveis[n], 0) / 6;
      return { cantos, fundo, nivel };
    }).sort((a, b) => b.fundo - a.fundo);
    const longe = Math.max(1, vista.altura * 0.5);
    g.globalAlpha = vista.t;
    g.lineWidth = 1.1;
    g.lineJoin = "round";
    for (const { cantos, fundo, nivel } of ordem) {
      const cor = TINTAS[Math.round((nivel + 1) / 2 * (FAIXAS - 1))].join(" ");
      const luz = Math.min(1, Math.max(0.28, 0.66 - 0.38 * fundo / longe));
      g.beginPath();
      for (const n of cantos) g.lineTo(pontos[n][0], pontos[n][1]);
      g.closePath();
      g.fillStyle = "rgb(12 12 11 / .9)";
      g.fill();
      g.fillStyle = `rgb(${cor} / ${0.05 + 0.2 * Math.abs(nivel)})`;
      g.fill();
      g.strokeStyle = `rgb(${cor} / ${luz})`;
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  return { malha, desenhar };
})();

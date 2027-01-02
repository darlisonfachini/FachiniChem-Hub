// Desenhos usados por mais de um modo: cargas, tanque, bateria, voltímetro, cadeado e pontos que correm em um fio.
const Pecas = (() => {
  const D = Desenho;
  const { PI, cos, sin, max, min, hypot } = Math;

  function comAlfa(g, alfa, desenha) {
    if (alfa <= 0) return;
    g.save();
    g.globalAlpha *= min(1, alfa);
    desenha();
    g.restore();
  }
  // Uma carga: cheia é livre; vazada é presa no material.
  function carga(g, x, y, raio, positiva, vazada = false) {
    const cor = positiva ? D.LARANJA : D.AZUL;
    if (vazada) D.anel(g, x, y, raio, cor, 1.6, D.FUNDO);
    else D.disco(g, x, y, raio, cor);
    const sinal = vazada ? cor : D.FUNDO;
    const braco = raio * 0.55;
    D.traco(g, [[x - braco, y], [x + braco, y]], sinal, 1.8);
    if (positiva) D.traco(g, [[x, y - braco], [x, y + braco]], sinal, 1.8);
  }
  // Uma molécula com as pontas + e −. O ângulo é o da ponta positiva.
  function molecula(g, x, y, angulo, tamanho = 24) {
    const [cx, cy] = [cos(angulo) * tamanho / 2, sin(angulo) * tamanho / 2];
    const grossura = tamanho * 0.4;
    D.traco(g, [[x - cx * 0.6, y - cy * 0.6], [x + cx * 0.6, y + cy * 0.6]], D.FUNDO, grossura + 3);
    D.traco(g, [[x - cx * 0.6, y - cy * 0.6], [x, y]], D.AZUL, grossura);
    g.lineCap = "round";
    D.traco(g, [[x + cx * 0.12, y + cy * 0.12], [x + cx * 0.6, y + cy * 0.6]], D.LARANJA, grossura);
  }
  function cadeado(g, x, y, cor = D.LARANJA) {
    g.strokeStyle = cor;
    g.lineWidth = 1.8;
    g.setLineDash([]);
    g.beginPath();
    g.arc(x, y - 2, 3.4, PI, 0);
    g.stroke();
    g.fillStyle = cor;
    g.fillRect(x - 5, y - 2, 10, 8);
  }
  // Os dois traços da bateria, com o lado comprido (+) em cima.
  function bateria(g, x, y, acesa = false) {
    g.fillStyle = D.FUNDO;
    g.fillRect(x - 18, y - 10, 36, 20);
    D.traco(g, [[x - 17, y - 10], [x + 17, y - 10]], acesa ? D.LARANJA : D.BRANCO, 3);
    D.traco(g, [[x - 9, y + 10], [x + 9, y + 10]], acesa ? D.LARANJA : D.BRANCO, 6);
  }
  function voltimetro(g, x, y, parte) {
    D.anel(g, x, y, 19, D.SUAVE, 2, "#141311");
    const angulo = -PI * 0.8 + PI * 0.6 * max(0, min(1, parte));
    D.traco(g, [[x, y + 6], [x + 14 * cos(angulo), y + 6 + 14 * sin(angulo)]], D.LARANJA, 2);
    D.letra(g, "V", x, y + 11, { tamanho: 11, contorno: false });
  }
  // Pontos ao longo de uma linha quebrada; fase de 0 a 1 é o andamento.
  function pontosNoFio(g, pontos, fase, cor, passo = 34) {
    const trechos = pontos.slice(1).map((p, n) => hypot(p[0] - pontos[n][0], p[1] - pontos[n][1]));
    const total = trechos.reduce((a, b) => a + b, 0);
    for (let onde = ((fase % 1) + 1) % 1 * passo; onde < total; onde += passo) {
      let resto = onde;
      let n = 0;
      while (resto > trechos[n]) resto -= trechos[n++];
      const [a, b] = [pontos[n], pontos[n + 1]];
      const f = resto / (trechos[n] || 1);
      D.disco(g, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 3.2, cor);
    }
  }
  // Um tanque: a água tem a largura C e o nível V. ref: o contorno tracejado de comparação.
  function tanque(g, { x, base, altura, largura, nivel, cor = D.LARANJA, onda = 0, apagado = false, ref = null, dentro = "" }) {
    const topo = base - altura;
    const agua = apagado ? "#5c5855" : cor;
    comAlfa(g, 0.45, () => {
      g.fillStyle = agua;
      g.beginPath();
      g.moveTo(x, base);
      for (let n = 0; n <= 16; n++) g.lineTo(x + largura * n / 16, base - nivel + (nivel > 4 ? 1.4 * sin(onda * 2.4 + n * 0.8) : 0));
      g.lineTo(x + largura, base);
      g.fill();
    });
    if (nivel > 0.5) D.traco(g, [[x, base - nivel], [x + largura, base - nivel]], agua, 2.5);
    D.traco(g, [[x, topo], [x, base], [x + largura, base], [x + largura, topo]], D.SUAVE, 3);
    if (ref) D.traco(g, [[x + 1, base - ref.nivel], [x + ref.largura, base - ref.nivel], [x + ref.largura, base - 1]], D.BRANCO, 1.3, [5, 4]);
    if (dentro) D.letra(g, dentro, x + largura / 2, base - max(14, nivel / 2), { tamanho: 14, peso: 600 });
  }
  function raio(g, [x0, y0], [x1, y1], semente) {
    const pontos = [[x0, y0]];
    const lado = [-(y1 - y0), x1 - x0];
    const tamanho = hypot(...lado) || 1;
    for (let n = 1; n < 9; n++) {
      const fora = (Comum.sorteio(n, semente) - 0.5) * 46;
      pontos.push([x0 + (x1 - x0) * n / 9 + lado[0] / tamanho * fora, y0 + (y1 - y0) * n / 9 + lado[1] / tamanho * fora]);
    }
    pontos.push([x1, y1]);
    D.traco(g, pontos, D.LARANJA, 6);
    D.traco(g, pontos, "#fff6f0", 2.4);
  }
  // Ângulo de uma molécula em relação ao campo, para que a média de cos seja L(x) de Langevin. u vai de 0 a 1.
  function desvio(x, u) {
    const c = x < 1e-3 ? 2 * u - 1 : 1 + Math.log(u + (1 - u) * Math.exp(-2 * x)) / x;
    return Math.acos(max(-1, min(1, c)));
  }
  return { comAlfa, carga, molecula, cadeado, bateria, voltimetro, pontosNoFio, tanque, raio, desvio };
})();

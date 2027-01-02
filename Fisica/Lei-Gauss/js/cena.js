// A cena viva desta ferramenta, para o topo da página e para a página inicial do site. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
//
// A função cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo. Ela recebe:
//   t, dt: tempo e passo, em segundos. Com dt = 0, tem de ficar parada como estava.
//   manda: o mouse está comandando.   X, Y: onde ele está, no espaço da cena.
// Devolve as duas linhas de leitura, que aparecem na página inicial.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Lei de Gauss"; // o nome exato da ferramenta no site
  const { SINAL, TEXTO, APOIO, limita } = DESENHO; // laranja, branco, cinza claro; limitar
  const NEGATIVO = "#86b6d6";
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

  // Pontos espalhados por igual em uma esfera de raio 1.
  const TOTAL = 230;
  const RAIO = 92;
  const pontos = Array.from({ length: TOTAL }, (_, n) => {
    const z = 1 - 2 * (n + 0.5) / TOTAL;
    const fi = n * Math.PI * (3 - Math.sqrt(5));
    return [Math.sqrt(1 - z * z) * Math.cos(fi), z, Math.sqrt(1 - z * z) * Math.sin(fi)];
  });
  let [x, y, giro] = [20, -10, 0];
  function cena({ t, dt, X, Y, manda }) {
    giro += dt * 0.25;
    // Sozinha, a carga passeia: entra e sai da esfera.
    x = segue(x, manda ? limita(X, -150, 150) : 92 * Math.sin(t * 0.5) + 28, dt, manda);
    y = segue(y, manda ? limita(Y, -120, 96) : 34 * Math.sin(t * 0.83), dt, manda);
    const dentro = Math.hypot(x, y) < RAIO;
    const [cosseno, seno] = [Math.cos(giro), Math.sin(giro)];
    const girados = pontos.map(([a, b, c]) => [a * cosseno + c * seno, b, c * cosseno - a * seno]);
    const desenhaPontos = frente => {
      for (const [a, b, c] of girados) {
        if (c > 0 !== frente) continue;
        // Sai campo onde a direção para fora concorda com a da carga ao ponto.
        const [u, v, w] = [a * RAIO - x, b * RAIO - y, c * RAIO];
        const longe = Math.hypot(u, v, w);
        const passa = (u * a + v * b + w * c) / longe;
        g.globalAlpha = (frente ? 0.55 : 0.22) + 0.45 * Math.min(1, Math.abs(passa) * 60 / longe);
        ponto(a * RAIO, b * RAIO, frente ? 3.1 : 2.2, dentro || passa > 0 ? SINAL : NEGATIVO);
      }
      g.globalAlpha = 1;
    };
    desenhaPontos(false);
    if (dentro) carga();
    desenhaPontos(true);
    if (!dentro) carga();
    const leitura = dentro ? "Φ = q/ε₀" : "Φ = 0";
    letra(leitura, 0, 130, TEXTO, 30);
    return [leitura, dentro ? "a carga está dentro" : "a carga está fora"];
  }
  function carga() {
    ponto(x, y, 17, "#0a0a09");
    ponto(x, y, 14, SINAL);
    risco([[x - 6, y], [x + 6, y]], "#2a1108", 2.6);
    risco([[x, y - 6], [x, y + 6]], "#2a1108", 2.6);
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

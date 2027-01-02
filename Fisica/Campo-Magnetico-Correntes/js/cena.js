// A cena viva desta ferramenta, para o topo da página e para a página inicial do site. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
//
// A função cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo. Ela recebe:
//   t, dt: tempo e passo, em segundos. Com dt = 0, tem de ficar parada como estava.
//   manda: o mouse está comandando.   X, Y: onde ele está, no espaço da cena.
// Devolve as duas linhas de leitura, que aparecem na página inicial.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Campo Magnético de Correntes"; // o nome exato da ferramenta no site
  const { SINAL, TEXTO, APOIO, limita, num } = DESENHO; // laranja, branco, cinza claro; limitar; número em português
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

  // Uma espira de 10 cm vista de lado. A direção de cada agulha vem da lei de Biot-Savart, somada em 48 pedaços.
  const RAIO = 78; // pixels de 10 cm
  const AGULHAS = [];
  for (let x = -150; x <= 150; x += 30) for (let y = -104; y <= 104; y += 26) {
    if (Math.abs(Math.abs(x) - RAIO) < 16 && Math.abs(y) < 14) continue;
    let [bx, by] = [0, 0];
    for (let k = 0; k < 48; k++) {
      const fi = 2 * Math.PI * (k + 0.5) / 48;
      const [c, s] = [Math.cos(fi), Math.sin(fi)];
      const [rx, ry, rz] = [x / RAIO - c, -s, -y / RAIO];
      const r3 = Math.hypot(rx, ry, rz) ** 3;
      bx += c * rz / r3;
      by += (-s * ry - c * rx) / r3;
    }
    const forte = limita((Math.log10(Math.hypot(bx, by)) + 0.3) / 2, 0.12, 1);
    AGULHAS.push({ x, y, angulo: Math.atan2(-by, bx), forte });
  }
  let corrente = 5;
  let lado = 1; // 1 com a corrente positiva, −1 com a negativa: as agulhas viram ao passar pelo zero
  let fase = 0;
  function cena({ t, dt, X, manda }) {
    corrente = segue(corrente, manda ? limita(X / 14, -10, 10) : 5 * Math.sin(t * 0.7 + 1.57), dt, manda);
    lado += ((corrente < 0 ? -1 : 1) - lado) * (1 - Math.exp(-dt * 9));
    fase = (fase + dt * corrente * 0.05 + 1) % 1;
    const luz = Math.min(1, Math.sqrt(Math.abs(corrente) / 5));
    for (const { x, y, angulo, forte } of AGULHAS) {
      const a = angulo + Math.PI * (1 - lado) / 2 + 0.05 * Math.sin(t * 1.7 + x * 0.05 + y * 0.03);
      const [c, s] = [9 * Math.cos(a), 9 * Math.sin(a)];
      const brilho = forte * luz;
      const cor = [90 + 165 * brilho, 86 + 69 * brilho, 82 + 31 * brilho].map(Math.round);
      risco([[x - c, y - s], [x + c, y + s]], `rgb(${cor})`, 2);
      ponto(x + c, y + s, 2.2, `rgb(${cor})`);
    }
    const volta = fi => [RAIO * Math.cos(fi), -15 * Math.sin(fi)];
    risco(Array.from({ length: 49 }, (_, k) => volta(2 * Math.PI * k / 48)), "#0a0a09", 9);
    risco(Array.from({ length: 49 }, (_, k) => volta(2 * Math.PI * k / 48)), APOIO, 4);
    for (let k = 0; k < 10; k++) ponto(...volta(2 * Math.PI * (k + fase * 10) / 10), 4, corrente < 0 ? NEGATIVO : SINAL);
    const B = 4e-7 * Math.PI * corrente / 0.2 * 1e6;
    letra(`B no centro = ${num(B, 1)} µT`, 0, 132, TEXTO, 16);
    return [`B no centro = ${num(B, 1)} µT`, `I = ${num(corrente, 1)} A, raio de 10 cm`];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

// A cena viva desta ferramenta, para o topo da página e para a página inicial do site. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
//
// A função cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo. Ela recebe:
//   t, dt: tempo e passo, em segundos. Com dt = 0, tem de ficar parada como estava.
//   manda: o mouse está comandando.   X, Y: onde ele está, no espaço da cena.
// Devolve as duas linhas de leitura, que aparecem na página inicial.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Capacitores e Dielétricos"; // o nome exato da ferramenta no site
  const { SINAL, TEXTO, APOIO, CINZA, limita, num } = DESENHO; // laranja, branco, cinza claro, cinza; limitar; número em português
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

  const KAPPA = 5.6;
  const VAZIO = 88.5419; // pF: placas de 200 cm², a 2 mm uma da outra, com ar
  let dentro = 0.3; // a fração do material entre as placas
  function carga(x, y, positiva, vazada = false) {
    const cor = positiva ? SINAL : NEGATIVO;
    if (vazada) {
      g.strokeStyle = cor;
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(x, y, 4.6, 0, 7);
      g.stroke();
    } else ponto(x, y, 5.4, cor);
    const sinal = vazada ? cor : "#0a0a09";
    risco([[x - 2.6, y], [x + 2.6, y]], sinal, 1.4);
    if (positiva) risco([[x, y - 2.6], [x, y + 2.6]], sinal, 1.4);
  }
  // Placas à direita do meio, material que entra pela esquerda e o tanque na ponta: largura C, nível V.
  function cena({ t, dt, X, manda }) {
    const [x0, x1, alto, baixo] = [-62, 58, -62, 62];
    const largo = x1 - x0;
    const alvo = manda ? limita((X + 130) / 180, 0, 1) : 0.5 - 0.5 * Math.cos(t * 0.7);
    dentro = segue(dentro, alvo, dt, manda);
    const C = VAZIO * (1 + dentro * (KAPPA - 1));
    const ponta = x0 + dentro * largo;
    const comeco = Math.max(-160, ponta - largo);

    g.fillStyle = "rgb(255 155 113 / .2)";
    g.fillRect(comeco, alto + 10, ponta - comeco, baixo - alto - 20);
    risco([[comeco, alto + 10], [ponta, alto + 10], [ponta, baixo - 10], [comeco, baixo - 10]], SINAL, 2);
    for (let n = 0; n < 24; n++) {
      const x = ponta - largo + (n % 6 + 0.5) * largo / 6;
      const y = -36 + 24 * Math.floor(n / 6);
      if (x < -152) continue;
      const solto = 6.28 * ((n * 0.618) % 1);
      const virado = x > x0 ? 0.55 : 0;
      const angulo = solto * (1 - virado) + 1.57 * virado + 0.2 * Math.sin(t * (4 + n % 3) + n);
      const [cx, cy] = [6 * Math.cos(angulo), 6 * Math.sin(angulo)];
      risco([[x - cx, y - cy], [x, y]], NEGATIVO, 5);
      risco([[x, y], [x + cx, y + cy]], SINAL, 5);
    }
    for (const y of [alto, baixo]) risco([[x0, y], [x1, y]], APOIO, 7);
    // As cargas se juntam na parte coberta, como no capacitor de verdade.
    const cobertas = Math.round(14 * dentro);
    for (let n = 0; n < cobertas; n++) {
      const x = x0 + (ponta - x0) * (n + 0.5) / cobertas;
      carga(x, alto, true);
      carga(x, baixo, false);
      if (n % 2) {
        carga(x, alto + 17, false, true);
        carga(x, baixo - 17, true, true);
      }
    }
    const livres = Math.max(0, Math.round(3 * (1 - dentro)));
    for (let n = 0; n < livres; n++) {
      const x = ponta + (x1 - ponta) * (n + 0.5) / livres;
      carga(x, alto, true);
      carga(x, baixo, false);
      risco([[x, alto + 12], [x, baixo - 12]], CINZA, 1.2);
    }

    const largura = 72 * C / (VAZIO * KAPPA);
    g.fillStyle = "rgb(255 155 113 / .45)";
    g.fillRect(84, -22, largura, 84);
    risco([[84, -22], [84 + largura, -22]], SINAL, 2.5);
    risco([[84, -50], [84, 62], [84 + largura, 62], [84 + largura, -50]], APOIO, 2.5);
    letra("largura: C", 84 + 36, 84, APOIO, 12);
    letra(`C = ${num(C, 0)} pF`, -2, 100, TEXTO, 17);
    return [`C = ${num(C, 0)} pF`, `${num(dentro * 100, 0)}% com κ = 5,6`];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

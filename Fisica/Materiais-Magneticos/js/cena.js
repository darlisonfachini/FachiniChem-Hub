// A cena viva desta ferramenta, para o topo da página e para a página inicial do site. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
//
// A função cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo. Ela recebe:
//   t, dt: tempo e passo, em segundos. Com dt = 0, tem de ficar parada como estava.
//   manda: o mouse está comandando.   X, Y: onde ele está, no espaço da cena.
// Devolve as duas linhas de leitura, que aparecem na página inicial.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Materiais Magnéticos"; // o nome exato da ferramenta no site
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

  // O mesmo modelo da ferramenta, com 64 domínios de ferro doce: cada um vira no seu campo e fica como está entre os dois.
  const [BR, HC, MS] = [1, 80, 1.71e6];
  const MU0 = 1.25663706127e-6;
  const FIM = 2.4; // o campo vai até 2,4 Hc
  const Q = [-1.534, -0.887, -0.489, -0.157, 0.157, 0.489, 0.887, 1.534];
  const DOMINIOS = Array.from({ length: 64 }, (_, n) => {
    const [x, y] = [n % 8, Math.floor(n / 8)];
    const [j, k] = [(x + Math.floor(y / 2)) % 8, (y + 3 * Math.floor(x / 3)) % 8];
    return { x, y, hc: 1 + 0.35 * Q[j], hu: 0.15 * Q[k] };
  });
  const vira = (lado, h, { hc, hu }) => (h >= hu + hc ? 1 : h <= hu - hc ? -1 : lado);
  const langevin = x => (Math.abs(x) < 1e-4 ? x / 3 : 1 / Math.tanh(x) - 1 / x);
  function campoB(lados, h) {
    const media = lados.reduce((soma, lado) => soma + lado, 0) / 64;
    return MU0 * (h * HC + BR / MU0 * media + (MS - BR / MU0) * langevin(h / 2));
  }
  function ramo(de, ate, lado) {
    let lados = Array(64).fill(lado);
    return Array.from({ length: 97 }, (_, k) => {
      const h = de + (ate - de) * k / 96;
      lados = lados.map((antes, n) => vira(antes, h, DOMINIOS[n]));
      return [h, campoB(lados, h)];
    });
  }
  const CICLO = [...ramo(FIM, -FIM, 1), ...ramo(-FIM, FIM, -1)];

  let h = 0;
  let lados = Array(64).fill(1);
  const giros = Array(64).fill(1);
  let rastro = [];
  function cena({ t, dt, X, manda }) {
    // Sozinho, para um pouco em H = 0: é ali que se vê a memória.
    const fase = t * 0.75 % (2 * Math.PI);
    const alvo = manda ? limita((X - 80) / 74, -1, 1) * FIM : FIM * Math.sign(Math.cos(fase)) * Math.abs(Math.cos(fase)) ** 1.8;
    if (dt) {
      h = segue(h, alvo, dt, manda);
      if (Math.abs(h - alvo) < 1e-3) h = alvo;
      lados = lados.map((antes, n) => vira(antes, h, DOMINIOS[n]));
      rastro.push([h, campoB(lados, h)]);
      if (rastro.length > 90) rastro = rastro.slice(-90);
    }
    DOMINIOS.forEach(({ x, y }, n) => {
      giros[n] += limita(lados[n] - giros[n], -dt / 0.1, dt / 0.1);
      const [px, py] = [-154 + x * 19, -66 + y * 19];
      const angulo = Math.PI / 2 * giros[n];
      const [dx, dy] = [Math.cos(angulo) * 7, -Math.sin(angulo) * 7];
      const cor = giros[n] > 0 ? SINAL : NEGATIVO;
      risco([[px - dx, py - dy], [px + dx * 0.3, py + dy * 0.3]], cor, 2.2);
      g.beginPath();
      g.moveTo(px + dx, py + dy);
      g.lineTo(px + dx * 0.05 - dy * 0.55, py + dy * 0.05 + dx * 0.55);
      g.lineTo(px + dx * 0.05 + dy * 0.55, py + dy * 0.05 - dx * 0.55);
      g.fill();
    });
    const naTela = ([campo, B]) => [80 + campo / FIM * 74, -B / 1.45 * 74];
    risco([[2, 0], [158, 0]], CINZA, 1.4);
    risco([[80, -84], [80, 84]], CINZA, 1.4);
    letra("H", 160, 16, APOIO, 13);
    letra("B", 92, -78, APOIO, 13);
    g.globalAlpha = 0.45;
    risco(CICLO.map(naTela), SINAL, 1.6);
    g.globalAlpha = 1;
    if (rastro.length > 1) risco(rastro.map(naTela), SINAL, 3);
    const B = campoB(lados, h);
    const [px, py] = naTela([h, B]);
    ponto(px, py, 6.5, SINAL);
    ponto(px, py, 3, "#0a0a09");
    // Com H perto de zero, conta o que ficou: B sem campo.
    const perto = Math.abs(h) < 0.12;
    const fica = Math.abs(campoB(lados, 0));
    letra(perto ? "o ferro lembra" : h > 0 ? "campo para cima" : "campo para baixo", 0, 116, TEXTO, 15);
    return perto ? [`B = ${num(campoB(lados, 0), 1)} T com H = 0`, fica > 0.05 ? "o ferro lembra" : "o ferro está desmagnetizado"] : [`B = ${num(B, 1)} T`, `H = ${num(h * HC, 0)} A/m`];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

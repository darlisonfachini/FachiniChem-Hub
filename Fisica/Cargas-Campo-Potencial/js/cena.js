// A cena viva desta ferramenta, para o topo da página e para a página inicial do site. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
//
// A função cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo. Ela recebe:
//   t, dt: tempo e passo, em segundos. Com dt = 0, tem de ficar parada como estava.
//   manda: o mouse está comandando.   X, Y: onde ele está, no espaço da cena.
// Devolve as duas linhas de leitura, que aparecem na página inicial.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Cargas, Campo e Potencial"; // o nome exato da ferramenta no site
  const { SINAL, TEXTO, limita, num } = DESENHO; // laranja, branco; limitar; número em português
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
  // Aproxima do alvo: quase na hora sob o mouse, devagar sozinha.
  const segue = (valor, alvo, dt, manda) => valor + (alvo - valor) * (1 - Math.exp(-dt * (manda ? 45 : 7)));

  // Duas cargas de 1 nC. A positiva segue o ponteiro, ou dá uma volta lenta. 1 px vale 0,1 cm.
  const K = 8.9875517862e9;
  const METRO = 0.001;
  const CARGA = 1e-9;
  const FIXA = { x: 72, y: 0 };
  let lugar = { x: -72, y: 0 };

  // O campo em (x, y), em N/C, com y para baixo como na tela.
  function campo(x, y) {
    const parte = (carga, onde) => {
      const [dx, dy] = [(x - onde.x) * METRO, (y - onde.y) * METRO];
      const r3 = Math.hypot(dx, dy) ** 3;
      return [K * carga * dx / r3, K * carga * dy / r3];
    };
    const [a, b] = [parte(CARGA, lugar), parte(-CARGA, FIXA)];
    return [a[0] + b[0], a[1] + b[1]];
  }
  function linhaDeCampo(angulo) {
    let x = lugar.x + 15 * Math.cos(angulo);
    let y = lugar.y + 15 * Math.sin(angulo);
    const pontos = [[x, y]];
    for (let n = 0; n < 150; n++) {
      const [ex, ey] = campo(x, y);
      const modulo = Math.hypot(ex, ey);
      // Passo de 4 px com o campo do meio do caminho.
      const [mx, my] = campo(x + 2 * ex / modulo, y + 2 * ey / modulo);
      const meio = Math.hypot(mx, my);
      x += 4 * mx / meio;
      y += 4 * my / meio;
      if (Math.hypot(x - FIXA.x, y - FIXA.y) < 15) break;
      pontos.push([x, y]);
      if (Math.abs(x) > 168 || Math.abs(y) > 138) break;
    }
    return pontos;
  }
  function cena({ t, dt, X, Y, manda }) {
    let alvo = manda ? { x: limita(X, -140, 140), y: limita(Y, -115, 115) } : { x: -72 + 26 * Math.sin(t * 0.5), y: 48 * Math.sin(t * 0.35) };
    // A carga que se move não entra na outra.
    const perto = Math.hypot(alvo.x - FIXA.x, alvo.y - FIXA.y);
    if (perto < 40) {
      const parte = perto ? 40 / perto : 0;
      alvo = perto ? { x: FIXA.x + (alvo.x - FIXA.x) * parte, y: FIXA.y + (alvo.y - FIXA.y) * parte } : { x: FIXA.x - 40, y: FIXA.y };
    }
    lugar = { x: segue(lugar.x, alvo.x, dt, manda), y: segue(lugar.y, alvo.y, dt, manda) };
    for (let n = 0; n < 16; n++) {
      const pontos = linhaDeCampo((n + 0.5) * Math.PI / 8);
      risco(pontos, "rgb(241 240 238 / .6)", 1.8);
      const m = Math.min(12, Math.floor(pontos.length / 2));
      if (m < 2) continue;
      const [[x0, y0], [x1, y1]] = [pontos[m - 1], pontos[m]];
      const angulo = Math.atan2(y1 - y0, x1 - x0);
      risco([[x1 - 8 * Math.cos(angulo - 0.5), y1 - 8 * Math.sin(angulo - 0.5)], [x1, y1], [x1 - 8 * Math.cos(angulo + 0.5), y1 - 8 * Math.sin(angulo + 0.5)]], TEXTO, 1.8);
    }
    ponto(lugar.x, lugar.y, 15, SINAL);
    risco([[lugar.x - 6, lugar.y], [lugar.x + 6, lugar.y]], "#141312", 2.6);
    risco([[lugar.x, lugar.y - 6], [lugar.x, lugar.y + 6]], "#141312", 2.6);
    ponto(FIXA.x, FIXA.y, 15, NEGATIVO);
    ponto(FIXA.x, FIXA.y, 11.5, "#0a0a09");
    risco([[FIXA.x - 5, FIXA.y], [FIXA.x + 5, FIXA.y]], NEGATIVO, 2.6);
    const meio = Math.hypot(...campo((lugar.x + FIXA.x) / 2, (lugar.y + FIXA.y) / 2));
    return [`E no meio = ${meio >= 10000 ? `${num(meio / 1000)} kN/C` : `${num(meio, 0)} N/C`}`, "as linhas saem da + e chegam na −"];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

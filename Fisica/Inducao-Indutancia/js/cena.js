// A cena viva desta ferramenta, para o topo da página e para a página inicial do site. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
//
// A função cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo. Ela recebe:
//   t, dt: tempo e passo, em segundos. Com dt = 0, tem de ficar parada como estava.
//   manda: o mouse está comandando.   X, Y: onde ele está, no espaço da cena.
// Devolve as duas linhas de leitura, que aparecem na página inicial.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Indução e Indutância"; // o nome exato da ferramenta no site
  const { SINAL, TEXTO, APOIO, CINZA, limita, num } = DESENHO;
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

  // Um ímã de 1 A·m² no eixo deitado de uma bobina de 1000 voltas e 2 cm de raio. A tensão sai da lei de Faraday.
  const RAIO = 50; // pixels de 2 cm
  const METRO = RAIO / 0.02;
  const ALTURA = -34; // onde passa o eixo
  const VOLTAS = [-22, -11, 0, 11, 22];
  let lugar = -110;
  let anterior = -110;
  let tensao = 0;
  let fase = 0;
  let traco = [];
  const meiaVolta = (x, frente) => risco(Array.from({ length: 25 }, (_, k) => {
    const fi = Math.PI * (k / 24 + (frente ? 0.5 : -0.5));
    return [x + 13 * Math.cos(fi), ALTURA - RAIO * Math.sin(fi)];
  }), frente ? APOIO : CINZA, 3);
  function cena({ t, dt, X, manda }) {
    lugar = segue(lugar, manda ? limita(X, -135, 135) : 118 * Math.sin(1.7 * t - 1.57), dt, manda);
    if (dt > 0) {
      const v = (lugar - anterior) / dt / METRO;
      const z = lugar / METRO;
      const agora = 1000 * 1.5 * 1.25663706127e-6 * 4e-4 * z / (4e-4 + z * z) ** 2.5 * v;
      tensao += (agora - tensao) * (1 - Math.exp(-dt / 0.09));
      if (Math.abs(tensao) < 5e-5) tensao = 0;
      traco.push(tensao);
      if (traco.length > 150) traco = traco.slice(-150);
      fase += dt * limita(tensao * 60, -7, 7);
    }
    anterior = lugar;
    for (const x of VOLTAS) meiaVolta(x, false);
    // O polo norte, laranja, vai na frente, à direita.
    g.fillStyle = NEGATIVO;
    g.fillRect(lugar - 34, ALTURA - 14, 34, 28);
    g.fillStyle = SINAL;
    g.fillRect(lugar, ALTURA - 14, 34, 28);
    letra("S", lugar - 17, ALTURA + 6, "#0a0a09", 16);
    letra("N", lugar + 17, ALTURA + 6, "#0a0a09", 16);
    for (const x of VOLTAS) meiaVolta(x, true);
    for (const x of VOLTAS) for (let k = 0; k < 4; k++) {
      const fi = Math.PI * (0.5 + (((k + fase) / 4) % 1 + 1) % 1);
      ponto(x + 13 * Math.cos(fi), ALTURA - RAIO * Math.sin(fi), 2.6, tensao ? SINAL : CINZA);
    }
    risco([[-150, 74], [150, 74]], CINZA, 1);
    const teto = Math.max(0.05, ...traco.map(Math.abs));
    if (traco.length > 1) risco(traco.map((valor, k) => [150 - 2 * (traco.length - 1 - k), 74 - 30 * valor / teto]), SINAL, 2.4);
    const dito = tensao ? `ε = ${num(tensao, 2)} V` : "ε = 0 V";
    letra(dito, 0, 132, TEXTO, 16);
    return [dito, "parado, a tensão some"];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

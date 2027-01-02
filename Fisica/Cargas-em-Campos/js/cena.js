// A cena viva desta ferramenta, para o topo da página e para a página inicial do site. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
//
// A função cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo. Ela recebe:
//   t, dt: tempo e passo, em segundos. Com dt = 0, tem de ficar parada como estava.
//   manda: o mouse está comandando.   X, Y: onde ele está, no espaço da cena.
// Devolve as duas linhas de leitura, que aparecem na página inicial.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Cargas em Campos Elétricos e Magnéticos"; // o nome exato da ferramenta no site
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

  // Dois isótopos do cloro em meia volta: qV = mv²/2 e r = mv/(qB), com 3 kV.
  const [CARGA, DALTON, ELETRON, TENSAO] = [1.602176634e-19, 1.66053906892e-27, 9.1093837139e-31, 3000];
  const IONS = [["³⁵Cl⁺", 34.96885269, 75.8, SINAL], ["³⁷Cl⁺", 36.96590257, 24.2, TEXTO]].map(([nome, massa, parte, cor]) => ({ nome, parte, cor, m: massa * DALTON - ELETRON }));
  const raio = (m, B) => Math.sqrt(2 * m * TENSAO / CARGA) / B; // em metros
  const [FONTE, PLACA, TELA] = [-150, 62, 1290]; // a fonte, a placa e quantos pontos vale um metro
  let campo = 0.5;
  let relogio = 0;
  function cena({ t, dt, X, manda }) {
    relogio += dt;
    // Mais campo, arco menor.
    campo = segue(campo, manda ? 0.44 + 0.5 * limita((X + 150) / 300, 0, 1) : 0.6 + 0.14 * Math.sin(t * 0.5), dt, manda);
    risco([[FONTE - 12, PLACA], [158, PLACA]], APOIO, 4);
    for (const [k, { m, parte, cor }] of IONS.entries()) {
      const r = raio(m, campo) * TELA * (k ? 1.02 : 1); // um pouco mais afastados, para se verem
      const total = Math.round(26 * r / 120) + 6;
      for (let n = 0; n <= total; n++) {
        // As bolhas andam da fonte para a placa.
        const volta = Math.PI * ((n + (relogio * 5) % 1) / (total + 1));
        const alto = r * Math.sin(volta) * Math.min(1, 128 / r);
        ponto(FONTE + r - r * Math.cos(volta), PLACA - alto, k ? 2.6 : 3.4, cor);
      }
      risco([[FONTE + 2 * r, PLACA + 4], [FONTE + 2 * r, PLACA + 4 + 0.42 * parte]], cor, 5);
    }
    ponto(FONTE, PLACA, 6, TEXTO);
    const escrita = `B = ${num(campo, 2)} T`;
    letra(escrita, 0, 130, TEXTO, 30);
    return [escrita, IONS.map(({ nome, m }) => `${nome} ${num(raio(m, campo) * 100, 2)} cm`).join(" · ")];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

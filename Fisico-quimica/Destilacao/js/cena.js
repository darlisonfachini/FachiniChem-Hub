// A cena viva desta ferramenta, para a janela do Hub e para o topo da página. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
// Recebe t e dt em segundos, X e Y do mouse (espaço de 340 por 280, centro em 0) e manda, quando o mouse comanda.
// Com dt = 0 fica parada. Devolve as duas linhas de leitura.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Misturas líquido-vapor e destilação"; // o nome exato da ferramenta em Hub/js/ferramentas.js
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

  // Etanol e água a 101,325 kPa, de js/calculo.js: [x, y, temperatura de bolha em °C]. x e y são frações molares de etanol.
  const EQUILIBRIO = [[0, 0, 99.98], [0.01, 0.0956, 97.46], [0.02, 0.1701, 95.36], [0.03, 0.2294, 93.59], [0.04, 0.2775, 92.09], [0.06, 0.3501, 89.71], [0.08, 0.4017, 87.93], [0.1, 0.44, 86.57], [0.125, 0.4757, 85.27], [0.15, 0.5024, 84.29], [0.2, 0.5401, 82.94], [0.25, 0.5662, 82.04], [0.3, 0.5867, 81.39], [0.35, 0.6047, 80.88], [0.4, 0.6219, 80.43], [0.45, 0.6393, 80.04], [0.5, 0.6578, 79.68], [0.55, 0.6778, 79.36], [0.6, 0.6998, 79.06], [0.65, 0.7242, 78.8], [0.7, 0.7515, 78.58], [0.75, 0.7819, 78.4], [0.8, 0.816, 78.27], [0.85, 0.8542, 78.21], [0.9, 0.8971, 78.21], [0.95, 0.9454, 78.28], [1, 1, 78.44]];
  const px = x => -122 + x * 244;
  const py = y => 116 - y * 232;
  function ler(x, coluna) {
    const i = Math.max(1, EQUILIBRIO.findIndex(linha => linha[0] >= x));
    const [antes, depois] = [EQUILIBRIO[i - 1], EQUILIBRIO[i]];
    return antes[coluna] + (depois[coluna] - antes[coluna]) * (x - antes[0]) / (depois[0] - antes[0]);
  }
  let x = .1;
  function cena({ t, dt, X, manda }) {
    x = segue(x, manda ? limita((X + 122) / 244) : .44 - .41 * Math.cos(t * .3), dt, manda);
    const y = ler(x, 1);
    risco([[px(0), py(1)], [px(0), py(0)], [px(1), py(0)]], CINZA, 1.8);
    risco([[px(0), py(0)], [px(1), py(1)]], APOIO, 2);
    risco(EQUILIBRIO.map(([a, b]) => [px(a), py(b)]), TEXTO, 3.6);
    // Cada degrau é um prato sem retirar produto: o vapor sobe, condensa e ferve de novo. Todos param no azeótropo.
    let atual = x;
    const degraus = [[px(x), py(x)]];
    for (let i = 0; i < 6; i++) {
      const sobe = ler(atual, 1);
      if (Math.abs(sobe - atual) < .004) break;
      degraus.push([px(atual), py(sobe)], [px(sobe), py(sobe)]);
      atual = sobe;
    }
    risco(degraus, SINAL, 4);
    risco([[px(x), py(0)], [px(x), py(x)]], SINAL, 2, [5, 5]);
    ponto(px(.875), py(.875), 5, APOIO);
    letra("azeótropo", px(.875) - 14, py(.875) - 12, APOIO, 13, "right");
    letra("y", -136, -108, APOIO, 15);
    letra("x", 116, 134, APOIO, 15);
    letra("etanol e água", -110, -62, TEXTO, 14, "left");
    ponto(px(x), py(y), 9, SINAL);
    return [`x = ${num(x, 2)} · y = ${num(y, 2)}`, `ferve a ${num(ler(x, 2))} °C`];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

// A cena viva desta ferramenta, para a janela do Hub e para o topo da página. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
// Recebe t e dt em segundos, X e Y do mouse (espaço de 340 por 280, centro em 0) e manda, quando o mouse comanda.
// Com dt = 0 fica parada. Devolve as duas linhas de leitura.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Gases ideais e reais"; // o nome exato da ferramenta em Hub/js/ferramentas.js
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

  // CO₂ por van der Waals, com Tc e Pc de js/dados.js. Pressão em bar, volume molar em L/mol.
  const R = 0.08314462618;
  const [TC, PC] = [304.1282, 73.773];
  const a = 27 * (R * TC) ** 2 / (64 * PC);
  const b = R * TC / (8 * PC);
  const real = (v, T) => R * T / (v - b) - a / v ** 2;
  const px = v => -128 + (v - .05) / .35 * 262;
  const py = p => 104 - p / 200 * 214;
  const curva = funcao => {
    const pontos = [];
    for (let v = .056; v <= .4; v += .003) {
      const p = funcao(v);
      if (p <= 205 && p >= 0) pontos.push([px(v), py(p)]);
    }
    return pontos;
  };
  let T = 340;
  function cena({ t, dt, Y, manda }) {
    // O mouse para cima aquece. De 270 a 400 K.
    T = segue(T, manda ? 400 - 130 * limita((Y + 110) / 214) : 335 - 60 * Math.cos(t * .35 + 1.6), dt, manda);
    risco([[px(.05), py(200)], [px(.05), py(0)], [px(.4), py(0)]], CINZA, 1.8);
    risco(curva(v => real(v, TC)), APOIO, 1.8, [3, 5]);
    risco(curva(v => R * T / v), TEXTO, 2.6, [8, 7]);
    risco(curva(v => real(v, T)), SINAL, 4);
    ponto(px(3 * b), py(PC), 5, APOIO);
    const v = .2;
    risco([[px(v), py(R * T / v)], [px(v), py(real(v, T))]], APOIO, 2, [4, 4]);
    ponto(px(v), py(R * T / v), 6, TEXTO);
    ponto(px(v), py(real(v, T)), 8, SINAL);
    letra("P", -142, -100, APOIO, 15);
    letra("Vₘ", 124, 126, APOIO, 15);
    letra("CO₂", 92, -84, TEXTO, 16);
    return [`T = ${num(T, 0)} K`, `Z = ${num(real(v, T) * v / (R * T), 2)} a 0,2 L/mol`];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

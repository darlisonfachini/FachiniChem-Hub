// A cena viva desta ferramenta, para a janela do Hub e para o topo da página. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
// Recebe t e dt em segundos, X e Y do mouse (espaço de 340 por 280, centro em 0) e manda, quando o mouse comanda.
// Com dt = 0 fica parada. Devolve as duas linhas de leitura.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Diagrama de Pourbaix"; // o nome exato da ferramenta em Hub/js/ferramentas.js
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

  // Ferro com atividade 10⁻⁶ e óxidos, como a ferramenta abre. [espécie, situação, vértices em pH e E (V)], de js/calculo.js.
  const REGIOES = [
    ["Fe", "imune", [[0, -1.6], [14, -1.6], [14, -0.9194], [13.846, -0.9057], [8.447, -0.5863], [0, -0.5863]]],
    ["Fe²⁺", "corrói", [[1.375, 0.769], [0, 0.769], [0, -0.5863], [8.447, -0.5863], [6.752, -0.1853]]],
    ["Fe³⁺", "corrói", [[1.375, 1.6], [0, 1.6], [0, 0.769], [1.375, 0.769]]],
    ["HFeO₂⁻", "corrói", [[14, -0.9194], [14, -0.9012], [13.846, -0.9057]]],
    ["Fe₃O₄", "pode passivar", [[14, -0.9012], [14, -0.6141], [6.752, -0.1853], [8.447, -0.5863], [13.846, -0.9057]]],
    ["Fe₂O₃", "pode passivar", [[14, -0.6141], [14, 1.6], [1.375, 1.6], [1.375, 0.769], [6.752, -0.1853]]]
  ];
  const x = pH => -122 + pH / 14 * 266;
  const y = E => -E * 78;
  let pH = 7;
  let E = 0;
  function dentro(vertices) {
    let sim = false;
    vertices.forEach(([a, b], i) => {
      const [c, d] = vertices.at(i - 1);
      if (b > E !== d > E && pH < (c - a) * (E - b) / (d - b) + a) sim = !sim;
    });
    return sim;
  }
  function cena({ t, dt, X, Y, manda }) {
    pH = segue(pH, manda ? limita((X + 122) / 266 * 14, 0.01, 13.99) : 7 + 6 * Math.sin(t * .31), dt, manda);
    E = segue(E, manda ? limita(-Y / 78, -1.59, 1.59) : 1.15 * Math.sin(t * .47 + .4), dt, manda);
    const aqui = REGIOES.find(([, , vertices]) => dentro(vertices)) || REGIOES[0];
    for (const regiao of REGIOES) {
      const vertices = regiao[2].map(([a, b]) => [x(a), y(b)]);
      if (regiao === aqui) {
        g.fillStyle = SINAL;
        g.globalAlpha *= .3;
        g.beginPath();
        for (const [a, b] of vertices) g.lineTo(a, b);
        g.fill();
        g.globalAlpha /= .3;
      }
      risco([...vertices, vertices[0]], TEXTO, 2.4);
    }
    // Entre as duas retas a água é estável.
    for (const padrao of [1.229, 0]) risco([[x(0), y(padrao)], [x(14), y(padrao - .05916 * 14)]], CINZA, 2, [6, 6]);
    letra("Fe", x(4), y(-1.1) + 5, TEXTO, 16);
    letra("Fe²⁺", x(3.2), y(.1) + 5, TEXTO, 16);
    letra("Fe₂O₃", x(9.6), y(.15) + 5, TEXTO, 16);
    letra("E", -136, -114, APOIO, 14);
    letra("pH", 134, 139, APOIO, 13);
    ponto(x(pH), y(E), 9, SINAL);
    const volts = num(E, 2);
    return [`pH ${num(pH)} · E = ${E > 0 && volts !== "0,00" ? "+" : ""}${volts} V`, `${aqui[0]}: o ferro ${aqui[1]}`];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

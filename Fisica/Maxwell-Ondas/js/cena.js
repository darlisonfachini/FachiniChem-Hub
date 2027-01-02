// A cena viva desta ferramenta, para o topo da página e para a página inicial do site. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
//
// A função cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo. Ela recebe:
//   t, dt: tempo e passo, em segundos. Com dt = 0, tem de ficar parada como estava.
//   manda: o mouse está comandando.   X, Y: onde ele está, no espaço da cena.
// Devolve as duas linhas de leitura, que aparecem na página inicial.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Equações de Maxwell e Ondas"; // o nome exato da ferramenta no site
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

  // Uma onda que anda para a direita, com E em pé e B deitado, em perspectiva. A posição do mouse muda o comprimento de onda.
  const C = 299792458;
  const MEIO = 145;
  const seta = (x0, y0, x1, y1, cor) => {
    const longo = Math.hypot(x1 - x0, y1 - y0);
    if (longo < 5) return;
    const [ux, uy] = [(x1 - x0) / longo, (y1 - y0) / longo];
    risco([[x0, y0], [x1, y1]], cor, 1.7);
    risco([[x1 - 5 * ux - 3 * uy, y1 - 5 * uy + 3 * ux], [x1, y1], [x1 - 5 * ux + 3 * uy, y1 - 5 * uy - 3 * ux]], cor, 1.7);
  };
  let tamanho = 120; // o comprimento de onda, em pixels
  let andou = 0;
  function cena({ t, dt, X, manda }) {
    tamanho = segue(tamanho, manda ? limita(120 + X * 0.55, 45, 195) : 120 + 30 * Math.sin(t * 0.5), dt, manda);
    andou += dt * 1.6; // radianos: a crista anda no ritmo dela, sem saltar quando o tamanho muda
    const lambda = tamanho / 200; // 120 pixels são 60 cm
    const valor = x => Math.cos(2 * Math.PI * x / tamanho - andou);
    const eixo = x => [x, -x * 0.16];
    const E = x => [eixo(x)[0], eixo(x)[1] - 72 * valor(x)];
    const B = x => [eixo(x)[0] + 42 * valor(x), eixo(x)[1] + 30 * valor(x)];
    const pontos = de => Array.from({ length: 101 }, (_, k) => de(-MEIO + 2 * MEIO * k / 100));
    risco([eixo(-MEIO - 8), eixo(MEIO + 14)], CINZA, 1.5);
    for (let x = -MEIO; x <= MEIO; x += 14.5) seta(...eixo(x), ...B(x), NEGATIVO);
    risco(pontos(B), NEGATIVO, 1.8);
    for (let x = -MEIO; x <= MEIO; x += 14.5) seta(...eixo(x), ...E(x), SINAL);
    risco(pontos(E), SINAL, 2.2);
    letra("E", -MEIO - 6, -52, SINAL, 17);
    letra("B", -MEIO - 6, 74, NEGATIVO, 17);
    const [a, b] = [-tamanho / 2, tamanho / 2];
    risco([[a, 112], [b, 112]], TEXTO, 1.5);
    for (const x of [a, b]) risco([[x, 107], [x, 117]], TEXTO, 1.5);
    letra(`λ = ${num(lambda * 100, 0)} cm`, 0, 133, APOIO, 13);
    return [`f = ${num(C / lambda / 1e6, 0)} MHz`, `λ = ${num(lambda * 100, 0)} cm`];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

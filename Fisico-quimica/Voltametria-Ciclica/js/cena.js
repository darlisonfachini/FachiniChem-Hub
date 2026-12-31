// A cena viva desta ferramenta, para a janela do Hub e para o topo da página. Usa as peças de ../../Hub/js/cenas.js
// e entra na mesma lista, sem mexer naquele arquivo. Sem a pasta Hub ao lado, não faz nada e fica a figura parada.
// Recebe t e dt em segundos, X e Y do mouse (espaço de 340 por 280, centro em 0) e manda, quando o mouse comanda.
// Com dt = 0 fica parada. Devolve as duas linhas de leitura.
if (typeof CENAS !== "undefined" && typeof DESENHO !== "undefined") (() => {
  const NOME = "Simulador de voltametria cíclica"; // o nome exato da ferramenta em Hub/js/ferramentas.js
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

  // A curva com que a ferramenta abre, de js/calculo.js: corrente em µA (oxidação positiva) em 81 potenciais iguais,
  // de +0,35 V até −0,35 V e de volta. O mouse escolhe o potencial. Em cima do eixo vale a volta, e embaixo, a ida.
  const CORRENTE = [0, -0.05, -0.06, -0.08, -0.11, -0.15, -0.21, -0.3, -0.42, -0.6, -0.84, -1.18, -1.65, -2.28, -3.11, -4.16, -5.46, -6.97, -8.6, -10.22, -11.67, -12.78, -13.46, -13.71, -13.59, -13.19, -12.63, -12, -11.34, -10.71, -10.12, -9.58, -9.1, -8.68, -8.29, -7.95, -7.65, -7.38, -7.13, -6.91, -6.71, -6.49, -6.31, -6.13, -5.95, -5.78, -5.59, -5.38, -5.15, -4.87, -4.53, -4.1, -3.54, -2.83, -1.92, -0.79, 0.58, 2.15, 3.85, 5.54, 7.04, 8.21, 8.95, 9.25, 9.18, 8.83, 8.32, 7.73, 7.12, 6.53, 5.99, 5.49, 5.05, 4.66, 4.32, 4.02, 3.75, 3.51, 3.3, 3.11, 2.95];
  const x = E => E * 400;
  const y = corrente => -corrente * 7.6;
  const potencial = i => .35 - .0175 * (i <= 40 ? i : 80 - i);
  const corrente = i => {
    const antes = Math.min(79, Math.floor(i));
    return CORRENTE[antes] + (CORRENTE[antes + 1] - CORRENTE[antes]) * (i - antes);
  };
  let lugar = 14;
  let volta = false;
  function cena({ t, dt, X, Y, manda }) {
    if (manda) {
      const E = limita(X / 400, -.35, .35);
      if (Math.abs(Y) > 12) volta = Y < 0;
      const alvo = volta ? 80 - (.35 - E) / .0175 : (.35 - E) / .0175;
      lugar = limita(alvo, 0, 80); // o ponto fica na vertical do mouse
    } else {
      // Um ciclo inteiro de cada vez. O salto do fim para o começo é o reinício da varredura, com o ponto apagado.
      lugar = (lugar + dt * 9) % 80;
    }
    volta = lugar > 40;
    risco([[-148, 0], [148, 0]], CINZA, 1.5);
    risco([[0, -108], [0, 118]], CINZA, 1.5, [5, 6]);
    const pontos = CORRENTE.map((i, k) => [x(potencial(k)), y(i)]);
    risco(pontos, TEXTO, 3.4);
    const feito = Math.floor(lugar);
    const E = potencial(feito) + (potencial(Math.min(80, feito + 1)) - potencial(feito)) * (lugar - feito);
    const agora = [x(E), y(corrente(lugar))];
    risco([...pontos.slice(volta ? 40 : 0, feito + 1), agora], SINAL, 5);
    letra("i", -140, -106, APOIO, 15);
    letra("E", 144, -10, APOIO, 14);
    letra("E°′", 14, 116, APOIO, 13);
    letra("R → O + e⁻", 88, -92, corrente(lugar) > 0 ? SINAL : CINZA, 14);
    letra("O + e⁻ → R", -92, 124, corrente(lugar) > 0 ? CINZA : SINAL, 14);
    const pontas = Math.min(1, lugar / 2, (80 - lugar) / 2);
    ponto(agora[0], agora[1], manda ? 9 : 9 * pontas, SINAL);
    const sinal = valor => (valor > 0 ? "+" : "");
    const i = corrente(lugar);
    return [`E = ${sinal(Math.round(E * 100))}${num(E, 2)} V · i = ${sinal(Math.round(i * 10))}${num(i)} µA`, `${volta ? "volta" : "ida"}: ${i > 0 ? "R se oxida" : "O se reduz"}`];
  }

  const { tem, desenha } = CENAS;
  CENAS.tem = nome => nome === NOME || tem(nome);
  CENAS.desenha = (nome, tela, estado) => {
    if (nome !== NOME) return desenha(nome, tela, estado);
    g = tela;
    return cena(estado);
  };
})();

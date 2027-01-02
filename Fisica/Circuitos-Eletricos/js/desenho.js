// Traços do palco: letras, setas, componentes, nós e terminais. Trabalha em pixels e não conhece o circuito.
const Desenho = (() => {
  const LARANJA = "#ff9b71";
  const AZUL = "#86b6d6";
  const BRANCO = "#f1f0ee";
  const SUAVE = "#c9c5c0";
  const CINZA = "#7d7974";
  const FUNDO = "#0a0a09";
  const ERRO = "#ff6b5e";
  const { hypot, atan2, cos, sin, PI, max, min, abs } = Math;

  const letra = (g, texto, x, y, { cor = BRANCO, tamanho = 13, lado = "center", peso = 500, contorno = true } = {}) => {
    g.font = `${peso} ${tamanho}px "IBM Plex Sans", sans-serif`;
    g.textAlign = lado;
    g.textBaseline = "middle";
    if (contorno) {
      g.strokeStyle = FUNDO;
      g.lineWidth = 4;
      g.lineJoin = "round";
      g.setLineDash([]);
      g.strokeText(texto, x, y);
    }
    g.fillStyle = cor;
    g.fillText(texto, x, y);
  };
  function traco(g, pontos, cor, largura = 1.5, tracejado = []) {
    g.strokeStyle = cor;
    g.lineWidth = largura;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.setLineDash(tracejado);
    g.beginPath();
    for (const [x, y] of pontos) g.lineTo(x, y);
    g.stroke();
    g.setLineDash([]);
  }
  function seta(g, x0, y0, x1, y1, cor, largura = 3, tracejado = []) {
    const tamanho = hypot(x1 - x0, y1 - y0);
    if (tamanho < 1) return;
    const angulo = atan2(y1 - y0, x1 - x0);
    const ponta = min(12, tamanho * 0.45);
    traco(g, [[x0, y0], [x1 - cos(angulo) * ponta * 0.7, y1 - sin(angulo) * ponta * 0.7]], cor, largura, tracejado);
    g.fillStyle = cor;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 - ponta * cos(angulo - 0.42), y1 - ponta * sin(angulo - 0.42));
    g.lineTo(x1 - ponta * cos(angulo + 0.42), y1 - ponta * sin(angulo + 0.42));
    g.fill();
  }
  function disco(g, x, y, raio, cor) {
    g.fillStyle = cor;
    g.beginPath();
    g.arc(x, y, raio, 0, 2 * PI);
    g.fill();
  }
  function anel(g, x, y, raio, cor, largura = 2, dentro = null, tracejado = []) {
    g.beginPath();
    g.arc(x, y, raio, 0, 2 * PI);
    if (dentro) {
      g.fillStyle = dentro;
      g.fill();
    }
    g.strokeStyle = cor;
    g.lineWidth = largura;
    g.setLineDash(tracejado);
    g.stroke();
    g.setLineDash([]);
  }

  // Símbolos com letra ou onda ficam de pé: só as pontas acompanham o traço.
  const DE_PE = new Set(["CA", "amperimetro", "voltimetro"]);
  const caminhos = new Map();
  function caminhosDe(nome) {
    if (!caminhos.has(nome)) {
      caminhos.set(nome, Simbolos[nome].flatMap(({ d, cheio, grosso }) => {
        if (!DE_PE.has(nome)) return [{ caminho: new Path2D(d), cheio, grosso }];
        const corte = d.indexOf("1 28 0") + 6;
        return [{ caminho: new Path2D(d.slice(0, corte)) }, { caminho: new Path2D(d.slice(corte)), dePe: true }];
      }));
    }
    return caminhos.get(nome);
  }
  const nomeDoSimbolo = (tipo, fechada) => (tipo === "chave" ? (fechada ? "chaveFechada" : "chaveAberta") : tipo);

  // Onde fica cada parte de um componente entre p e q. desvio: quanto o símbolo sai da reta, em pixels.
  // u: direção para quando p e q estão no mesmo lugar.
  function medidas(p, q, escala, { s = 0.5, desvio = 0, u = null } = {}) {
    const d = hypot(q[0] - p[0], q[1] - p[1]);
    const dir = d > 1 ? [(q[0] - p[0]) / d, (q[1] - p[1]) / d] : u || [1, 0];
    const n = [-dir[1], dir[0]];
    const h = abs(desvio) > 1 ? 30 * escala : min(30 * escala, d / 2);
    const parte = d > 2 * h ? min(1 - h / d, max(h / d, s)) : 0.5;
    const c = [p[0] + (q[0] - p[0]) * parte + n[0] * desvio, p[1] + (q[1] - p[1]) * parte + n[1] * desvio];
    return { p, q, c, h, d, dir, n, angulo: atan2(dir[1], dir[0]), antes: [c[0] - dir[0] * h, c[1] - dir[1] * h], depois: [c[0] + dir[0] * h, c[1] + dir[1] * h] };
  }

  // Um pedaço de reta que pula, com um arco, os traços por baixo dele. saltos: distâncias desde "a".
  function retaComSaltos(g, a, b, saltos, raio, angulo) {
    g.beginPath();
    g.moveTo(...a);
    const d = hypot(b[0] - a[0], b[1] - a[1]);
    const praCima = cos(angulo) >= 0;
    for (const salto of saltos) {
      if (salto < raio || salto > d - raio) continue;
      const [x, y] = [a[0] + cos(angulo) * salto, a[1] + sin(angulo) * salto];
      g.arc(x, y, raio, angulo + PI, angulo, !praCima);
    }
    g.lineTo(...b);
    g.stroke();
  }

  // Um componente entre dois pontos da tela. saltos: partes (0 a 1) em que passa por cima de outro traço.
  function componente(g, tipo, p, q, escala, op = {}) {
    const m = medidas(p, q, escala, op);
    m.redondo = ["CA", "I", "lampada", "amperimetro", "voltimetro"].includes(tipo);
    const { cor = BRANCO, corFim = cor, largura = 2.2, saltos = [], fechada = false } = op;
    let tinta = cor;
    if (cor !== corFim && m.d > 1) {
      tinta = g.createLinearGradient(p[0], p[1], q[0], q[1]);
      tinta.addColorStop(0, cor);
      tinta.addColorStop(1, corFim);
    }
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    g.setLineDash([]);
    g.strokeStyle = tinta;
    const w = largura * max(0.75, min(1.3, escala));
    g.lineWidth = w;
    if (tipo === "fio") {
      retaComSaltos(g, p, q, saltos.map(t => t * m.d), 7 * escala, m.angulo);
      g.restore();
      return m;
    }
    if (tipo === "semFim") {
      for (const [de, ate, daPonta] of [[p, m.antes, cor], [q, m.depois, corFim]]) {
        const some = g.createLinearGradient(de[0], de[1], ate[0], ate[1]);
        some.addColorStop(0, daPonta);
        some.addColorStop(1, "rgb(255 155 113 / 0)");
        g.strokeStyle = some;
        traco(g, [de, ate], some, w);
      }
      g.strokeStyle = cor === BRANCO ? LARANJA : cor;
    } else if (op.desvio) {
      g.beginPath();
      g.moveTo(...p);
      g.lineTo(...m.antes);
      g.moveTo(...m.depois);
      g.lineTo(...q);
      g.stroke();
    } else if (m.d > 2 * m.h) {
      const doSegundo = m.d - hypot(q[0] - m.depois[0], q[1] - m.depois[1]);
      retaComSaltos(g, p, m.antes, saltos.map(t => t * m.d), 7 * escala, m.angulo);
      retaComSaltos(g, m.depois, q, saltos.map(t => t * m.d - doSegundo), 7 * escala, m.angulo);
    }
    if (op.brilho > 0) {
      const raio = (20 + 34 * op.brilho) * escala;
      const luz = g.createRadialGradient(m.c[0], m.c[1], 2, m.c[0], m.c[1], raio);
      luz.addColorStop(0, `rgb(255 210 150 / ${0.25 + 0.7 * op.brilho})`);
      luz.addColorStop(1, "rgb(255 170 110 / 0)");
      disco(g, m.c[0], m.c[1], raio, luz);
    }
    const k = max(m.h, 1) / 30;
    g.translate(...m.c);
    const cores = cor !== corFim;
    if (cores) g.strokeStyle = op.corMeio || cor;
    for (const { caminho, cheio, grosso, dePe } of caminhosDe(nomeDoSimbolo(tipo, fechada))) {
      g.save();
      if (!dePe && tipo !== "semFim") g.rotate(m.angulo);
      const tamanho = tipo === "semFim" ? 1.5 * escala : k;
      g.scale(tamanho, tamanho);
      g.lineWidth = (grosso ? 2.4 : 1) * w / tamanho;
      if (cheio) {
        g.fillStyle = typeof g.strokeStyle === "string" ? g.strokeStyle : BRANCO;
        g.fill(caminho);
      } else g.stroke(caminho);
      g.restore();
    }
    g.restore();
    if (op.carga) cargasNasPlacas(g, m, escala, op.carga);
    return m;
  }
  // Sinais nas placas do capacitor: de 1 a 3 por placa, conforme a carga (−1 a 1).
  function cargasNasPlacas(g, m, escala, carga) {
    if (abs(carga) < 0.02) return;
    const quantos = max(1, Math.round(abs(carga) * 3));
    for (const lado of [-1, 1]) {
      const positivo = lado < 0 === carga > 0;
      for (let k = 0; k < quantos; k++) {
        const v = (k - (quantos - 1) / 2) * 9 * escala;
        const [x, y] = [m.c[0] + m.dir[0] * lado * 11 * escala + m.n[0] * v, m.c[1] + m.dir[1] * lado * 11 * escala + m.n[1] * v];
        letra(g, positivo ? "+" : "−", x, y, { cor: positivo ? LARANJA : AZUL, tamanho: 12 * escala, peso: 700 });
      }
    }
  }

  // O lado do rótulo: em cima nos deitados, à esquerda nos de pé.
  function ladoDoRotulo({ n }) {
    const [x, y] = abs(n[1]) > 0.35 ? [n[0] * -Math.sign(n[1]), -abs(n[1])] : [-abs(n[0]), n[1] * -Math.sign(n[0])];
    return [x, y];
  }
  // outro: do lado contrário, para a leitura da corrente e da tensão. linhas: uma ou mais.
  // ocupados: retângulos já com texto ou símbolo. Com cede, um texto que bateria em um deles não é desenhado.
  function rotulo(g, m, escala, linhas, { outro = false, cor = SUAVE, tamanho = 13, peso = 500, folga = 15, ocupados = null, cede = false } = {}) {
    let [x, y] = ladoDoRotulo(m);
    if (outro) [x, y] = [-x, -y];
    const lado = x < -0.45 ? "right" : x > 0.45 ? "left" : "center";
    const longe = folga * max(0.8, escala) + (lado === "center" || outro ? 5 : 0) + (m.redondo ? 5 : 0);
    const altura = tamanho * 1.25;
    const px = m.c[0] + x * longe;
    const py = m.c[1] + y * longe + (lado === "center" ? (y < 0 ? -(linhas.length - 1) * altura : 0) : -(linhas.length - 1) * altura / 2);
    if (ocupados) {
      const quadro = quadroDe(g, linhas, px, py, { tamanho, lado, peso });
      if (cede && ocupados.some(outroQuadro => bate(quadro, outroQuadro))) return;
      ocupados.push(quadro);
    }
    linhas.forEach((texto, k) => letra(g, texto, px, py + k * altura, { cor, tamanho, lado, peso }));
  }

  // Retângulo [x0, y0, x1, y1] que um texto ocupa.
  function quadroDe(g, linhas, x, y, { tamanho = 13, lado = "center", peso = 500 } = {}) {
    g.font = `${peso} ${tamanho}px "IBM Plex Sans", sans-serif`;
    const largura = max(...linhas.map(texto => g.measureText(texto).width));
    const x0 = lado === "left" ? x : lado === "right" ? x - largura : x - largura / 2;
    return [x0, y - tamanho * 0.5, x0 + largura, y + tamanho * (1.25 * linhas.length - 0.75)];
  }
  const bate = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

  function terminal(g, x, y, nome, escala, apagado = false) {
    const raio = max(11, 15 * min(1.15, escala));
    anel(g, x, y, raio, apagado ? "rgb(255 155 113 / .6)" : LARANJA, 2.4, FUNDO);
    letra(g, nome, x, y + 0.5, { cor: LARANJA, tamanho: raio * 1.05, peso: 600, contorno: false });
  }
  // Pontos da grade, só os que aparecem.
  function grade(g, vista) {
    const [x0, y0] = vista.paraGrade(0, 0).map(Math.floor);
    const [x1, y1] = vista.paraGrade(vista.largura, vista.altura).map(Math.ceil);
    const pulo = vista.px < 22 ? 2 : 1;
    g.fillStyle = "rgb(241 240 238 / .22)";
    for (let x = x0 + ((x0 % pulo) + pulo) % pulo; x <= x1; x += pulo) {
      for (let y = y0 + ((y0 % pulo) + pulo) % pulo; y <= y1; y += pulo) {
        const [a, b] = vista.paraTela(x, y);
        g.fillRect(a - 0.9, b - 0.9, 1.8, 1.8);
      }
    }
  }
  // Mistura duas cores "#rrggbb"; parte de 0 a 1.
  function mistura(a, b, parte) {
    const canais = cor => [1, 3, 5].map(k => parseInt(cor.slice(k, k + 2), 16));
    const [x, y] = [canais(a), canais(b)];
    return `#${x.map((valor, k) => Math.round(valor + (y[k] - valor) * parte).toString(16).padStart(2, "0")).join("")}`;
  }

  return { LARANJA, AZUL, BRANCO, SUAVE, CINZA, FUNDO, ERRO, letra, traco, seta, disco, anel, medidas, componente, rotulo, quadroDe, bate, terminal, grade, mistura };
})();

// As cenas das quatro janelas. Cada uma desenha em uma caixa { x, y, w, h } e devolve os lugares onde se pega e se clica:
// { pegar: [{ x, y, raio, id }], simbolos: [{ x, y, raio, id }] }. aceso(id) diz se o símbolo está ligado.
const Janelas = (() => {
  const D = Desenho;
  const { cos, sin, PI, hypot, min, max, sign, sqrt } = Math;
  const FRACO = "rgb(241 240 238 / .55)";
  const cinza = "#a3a09b";
  // Volta em um círculo visto de lado: rx e ry são os meios eixos. n setas curvas que andam com a fase, para o lado dado.
  function voltaDeSetas(g, [cx, cy], rx, ry, { n, lado, fase, cor, largura = 2.6, parte = 0.6, sem = () => false }) {
    if (!lado) return;
    for (let k = 0; k < n; k++) {
      const a0 = 2 * PI * (k / n) + lado * fase;
      const arco = 2 * PI / n * parte;
      if (sem(a0 + lado * arco / 2)) continue;
      const pontos = Array.from({ length: 9 }, (_, i) => {
        const a = a0 + lado * arco * i / 8;
        return [cx + rx * cos(a), cy - ry * sin(a)];
      });
      D.traco(g, pontos.slice(0, -1), cor, largura);
      const [p, q] = [pontos[6], pontos[8]];
      D.seta(g, p[0], p[1], q[0] + (q[0] - p[0]) * 0.4, q[1] + (q[1] - p[1]) * 0.4, cor, largura);
    }
  }
  const elipse = (g, cx, cy, rx, ry, cor, largura, dentro) => {
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, 2 * PI);
    if (dentro) {
      g.fillStyle = dentro;
      g.fill();
    }
    if (!cor) return;
    g.strokeStyle = cor;
    g.lineWidth = largura;
    g.stroke();
  };

  // ---- Gauss: a carga dentro ou fora de uma casca
  function gauss(g, caixa, e, aceso, tempo, extras) {
    const R = min(caixa.w * (extras.aberta ? 0.245 : 0.3), caixa.h * 0.33);
    const [cx, cy] = [caixa.x + caixa.w / 2, caixa.y + caixa.h / 2];
    const [qx, qy] = [cx + e.carga[0] * R, cy - e.carga[1] * R];
    const dentro = hypot(...e.carga) < 1;
    elipse(g, cx, cy, R, R, null, 0, aceso("eps") ? "rgb(255 155 113 / .16)" : aceso("soma") ? "rgb(255 155 113 / .12)" : "#161514");
    const corE = aceso("E") ? D.LARANJA : FRACO;
    const n = e.Q ? (caixa.w > 500 ? 16 : 12) : 0;
    const longe = R * 1.5;
    for (let k = 0; k < n && e.setas; k++) {
      const a = (k + 0.5) * 2 * PI / n;
      const [ux, uy] = [cos(a), -sin(a)];
      D.traco(g, [[qx + 18 * ux, qy + 18 * uy], [qx + longe * ux, qy + longe * uy]], corE, aceso("E") ? 2.6 : 1.6);
      const meio = longe * 0.86;
      const lado = sign(e.Q) * 6;
      D.seta(g, qx + (meio - lado) * ux, qy + (meio - lado) * uy, qx + (meio + lado) * ux, qy + (meio + lado) * uy, corE, 1.6);
      // Onde a linha fura a casca.
      const [px, py] = [qx - cx, qy - cy];
      const b = px * ux + py * uy;
      const c = px * px + py * py - R * R;
      const raiz = b * b - c;
      if (raiz <= 0) continue;
      for (const [t, sai] of [[-b - sqrt(raiz), -1], [-b + sqrt(raiz), 1]]) if (t > 18 && t < longe) D.disco(g, qx + t * ux, qy + t * uy, 3.4, sai * sign(e.Q) > 0 ? D.LARANJA : D.AZUL);
    }
    elipse(g, cx, cy, R, R, aceso("soma") ? D.LARANJA : D.SUAVE, aceso("soma") ? 4 : 2);
    // Um pedacinho da casca, com a seta para fora.
    const a = 0.52;
    const [ux, uy] = [cos(a), -sin(a)];
    const forte = aceso("dA");
    const [ax, ay] = [cx + R * ux, cy + R * uy];
    if (forte || e.setas) {
      const cor = forte ? D.LARANJA : cinza;
      const [m, h] = [R * 0.17, forte ? 6 : 4];
      g.fillStyle = cor;
      g.beginPath();
      for (const [p, q] of [[-m, -h], [m, -h], [m, h], [-m, h]]) g.lineTo(ax - p * uy + q * ux, ay + p * ux + q * uy);
      g.fill();
      const longa = forte ? R * 0.62 : R * 0.36;
      D.seta(g, ax, ay, ax + longa * ux, ay + longa * uy, cor, forte ? 4 : 2.4);
      if (forte) D.letra(g, "dA", ax + (longa + 16) * ux, ay + (longa + 16) * uy, { cor, tamanho: 17, peso: 700 });
    }
    const cor = e.Q < 0 ? D.AZUL : D.LARANJA;
    if (aceso("Q")) D.anel(g, qx, qy, 24, cor, 2.5, null, [4, 4]);
    D.disco(g, qx, qy, 17, e.Q ? cor : D.CINZA);
    D.letra(g, e.Q > 0 ? "+" : e.Q < 0 ? "−" : "0", qx, qy + 1, { cor: "#0a0a09", tamanho: 22, peso: 700, contorno: false });
    return {
      escala: R, centro: [cx, cy], dentro,
      pegar: [{ x: qx, y: qy, raio: 22, id: "carga", simbolo: "Q" }],
      simbolos: [{ x: ax + R * 0.25 * ux, y: ay + R * 0.25 * uy, raio: 18, id: "dA" }, { x: cx, y: cy, anel: R, raio: 9, id: "soma" }, { x: cx, y: cy, raio: R * 0.9, id: "E" }]
    };
  }

  // ---- O ímã que se corta
  function ima(g, caixa, e, aceso, tempo, extras) {
    const escala = min(caixa.w / 2.65, caixa.h / 1.35);
    const [cx, cy] = [caixa.x + caixa.w / 2, caixa.y + caixa.h * 0.52];
    const tela = ([x, y]) => [cx + x * escala, cy - y * escala];
    const pedacos = Ima.pedacos(e.partes, extras.aberto);
    const cor = aceso("B") ? D.LARANJA : FRACO;
    for (const pedaco of pedacos) {
      if (e.setas) for (const { fora, dentro } of Ima.linhasDe(pedaco)) {
        D.traco(g, fora.map(tela), cor, aceso("B") ? 2.4 : 1.5);
        const meio = fora.length >> 1;
        const [p, q] = [tela(fora[meio - 1]), tela(fora[meio + 1])];
        if (escala * pedaco.meio > 22) D.seta(g, ...p, ...q, cor, 1.5);
        if (aceso("B")) extras.porCima.push(() => D.traco(g, dentro.map(tela), "#0a0a09", 1.4, [4, 4]));
      }
      const [x0, y0] = tela([pedaco.x - pedaco.meio, pedaco.alto]);
      const [w, h] = [pedaco.meio * escala, 2 * pedaco.alto * escala];
      g.fillStyle = D.AZUL;
      g.fillRect(x0, y0, w, h);
      g.fillStyle = D.LARANJA;
      g.fillRect(x0 + w, y0, w, h);
      const letra = min(20, h * 0.75, w * 0.8);
      if (letra > 7) for (const [texto, x] of [["S", x0 + w / 2], ["N", x0 + 1.5 * w]]) D.letra(g, texto, x, y0 + h / 2 + 1, { cor: "#0a0a09", tamanho: letra, peso: 700, contorno: false });
    }
    for (const faz of extras.porCima.splice(0)) faz();
    // A tesoura, no meio.
    const topo = cy - escala * 0.6;
    const pe = cy + escala * 0.56;
    D.traco(g, [[cx, topo + 14], [cx, pe]], D.SUAVE, 1.6, [6, 6]);
    D.letra(g, e.partes >= 8 ? "↺" : "✂", cx, topo, { cor: extras.sobre === "tesoura" ? D.LARANJA : D.BRANCO, tamanho: 25 });
    const saida = { escala, centro: [cx, cy], tela, simbolos: [{ x: cx, y: cy, w: caixa.w / 2 - 10, h: escala * 0.5, id: "B" }], pegar: [{ x: cx, y: topo, raio: 24, id: "tesoura" }] };
    const comCasca = extras.aberta || aceso("soma") || aceso("dA") || aceso("zero");
    if (!comCasca) return saida;
    const [kx, ky] = tela(e.casca);
    const raio = 0.3 * escala;
    const forte = aceso("soma") || extras.sobre === "casca";
    elipse(g, kx, ky, raio, raio, null, 0, "rgb(241 240 238 / .05)");
    D.anel(g, kx, ky, raio, forte ? D.LARANJA : D.BRANCO, forte ? 3.4 : 2, null, [7, 6]);
    if (e.setas) for (const linha of Ima.linhas(e.partes, extras.aberto)) linha.forEach((p, n) => {
      const q = linha[(n + 1) % linha.length];
      const [a, b] = [p, q].map(([x, y]) => hypot(x - e.casca[0], y - e.casca[1]) < 0.3);
      if (a !== b) D.disco(g, ...tela([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]), aceso("zero") ? 5.5 : 4, a ? D.LARANJA : D.AZUL);
    });
    if (aceso("dA")) {
      const [ux, uy] = [cos(0.9), -sin(0.9)];
      D.seta(g, kx + raio * ux, ky + raio * uy, kx + (raio + 44) * ux, ky + (raio + 44) * uy, D.LARANJA, 4);
      D.letra(g, "dA", kx + (raio + 60) * ux, ky + (raio + 58) * uy, { cor: D.LARANJA, tamanho: 17, peso: 700 });
    }
    saida.pegar.push({ x: kx, y: ky, raio, id: "casca", simbolo: "soma" });
    return saida;
  }

  // ---- Faraday: B muda em um disco, e E gira em volta. cresce: 1 ou −1; nivel: B de agora, de 0 a 1.
  function faraday(g, caixa, e, aceso, tempo, extras) {
    const { cresce, nivel, sonda } = extras;
    const rx = min(caixa.w * (extras.aberta ? 0.225 : 0.27), caixa.h * 0.62);
    const ry = rx * 0.36;
    const [cx, cy] = [caixa.x + caixa.w / 2, caixa.y + caixa.h * 0.62];
    const sentido = -cresce * sign(e.dBdt); // positivo: anti-horário, visto de cima
    elipse(g, cx, cy, rx, ry, null, 0, aceso("fluxo") ? "rgb(134 182 214 / .3)" : "#1b2326");
    const raios = extras.aberta ? [0.55, sonda] : [0.6, 1.22];
    const corE = aceso("E") || aceso("menos") ? "#ffb594" : D.LARANJA;
    raios.forEach((r, k) => {
      const daVolta = k === raios.length - 1;
      if (daVolta && (aceso("soma") || extras.aberta)) elipse(g, cx, cy, rx * r, ry * r, aceso("soma") ? D.LARANJA : "rgb(255 155 113 / .35)", aceso("soma") ? 4 : 1.4);
      const forca = r < 1 ? r : 1 / r;
      if (e.setas && e.dBdt) voltaDeSetas(g, [cx, cy], rx * r, ry * r, { n: k ? 10 : 6, lado: sentido, fase: tempo * 0.35, cor: corE, largura: (aceso("E") ? 4 : 2.6) * (0.6 + 0.4 * forca), parte: 0.35 + 0.35 * forca });
    });
    if (aceso("dl")) {
      const r = raios.at(-1);
      const [a, b] = [-1.15, -0.8].map(t => [cx + rx * r * cos(t), cy - ry * r * sin(t)]);
      D.seta(g, ...a, b[0] + (b[0] - a[0]) * 0.4, b[1] + (b[1] - a[1]) * 0.4, D.LARANJA, 7);
      D.letra(g, "dl", b[0] + 14, b[1] + 18, { cor: D.LARANJA, tamanho: 17, peso: 700 });
    }
    // As setas de B: o tamanho é o B de agora.
    const longa = (0.22 + 0.78 * nivel) * min(caixa.h * 0.5, rx * 0.8);
    const forteB = aceso("fluxo");
    for (const [a, b] of [[-0.62, 0.1], [-0.3, -0.5], [0, 0.2], [0.3, -0.5], [0.62, 0.1], [-0.3, 0.62], [0.3, 0.62]]) {
      const [x, y] = [cx + a * rx, cy + b * ry];
      D.seta(g, x, y, x, y - longa, forteB ? "#c4e2f5" : D.AZUL, forteB ? 4 : 2.8);
      if (aceso("ddt")) D.seta(g, x + 7, y - longa + (cresce > 0 ? 10 : -10), x + 7, y - longa - (cresce > 0 ? 14 : -14), D.LARANJA, 2);
    }
    D.letra(g, e.dBdt ? (cresce > 0 ? "B cresce" : "B diminui") : "B não muda", cx, cy - ry * 0.5 - longa - 16, { cor: aceso("ddt") ? D.LARANJA : D.AZUL, tamanho: 15, peso: aceso("ddt") ? 700 : 500 });
    if (e.dBdt) D.letra(g, "E gira em volta", min(cx + rx * 1.32, caixa.x + caixa.w - 50), cy - ry * 1.35, { cor: D.LARANJA, tamanho: 14 });
    const saida = { escala: rx, centro: [cx, cy], simbolos: [{ x: cx, y: cy - longa * 0.5, w: rx * 0.7, h: longa * 0.6 + ry * 0.4, id: "fluxo" }, { x: cx, y: cy, w: rx * 1.35, h: ry * 1.4, id: "E" }], pegar: [] };
    if (extras.aberta) {
      const [x, y] = [cx + rx * sonda, cy];
      D.anel(g, x, y, extras.sobre === "sonda" ? 11 : 9, D.LARANJA, 3.4, D.FUNDO);
      D.traco(g, [[cx, cy], [x - 10, y]], D.SUAVE, 1.2, [3, 4]);
      D.letra(g, "r", (cx + x) / 2, cy + 13, { tamanho: 14, cor: D.SUAVE });
      saida.pegar.push({ x, y, raio: 16, id: "sonda" });
    }
    return saida;
  }

  // ---- Ampère-Maxwell: um fio e um capacitor. A corrente vai para a direita.
  function ampere(g, caixa, e, aceso, tempo, extras) {
    const [cx, cy] = [caixa.x + caixa.w / 2, caixa.y + caixa.h * 0.52];
    const alto = min(caixa.h * (extras.aberta ? 0.27 : 0.36), caixa.w * 0.16);
    const meio = min(caixa.w * 0.1, alto * 0.85);
    const [x0, x1] = [caixa.x + 10, caixa.x + caixa.w - 10];
    const lado = sign(e.I);
    const corB = aceso("B") ? "#c4e2f5" : D.AZUL;
    const raio = extras.aberta ? alto * extras.sonda : alto * 1.12;
    const lugares = [(x0 + cx - meio) / 2, cx, (x1 + cx + meio) / 2];
    // Uma volta de B, vista de lado. O lado de cá passa na frente do fio.
    const volta = (x, frente) => {
      if (!lado || !e.setas) return;
      const rx = max(8, raio * 0.24);
      const pontos = Array.from({ length: 25 }, (_, k) => {
        const a = (frente ? -PI / 2 : PI / 2) + PI * k / 24;
        return [x + rx * cos(a), cy - raio * sin(a)];
      });
      const forte = aceso("soma") && x === cx;
      D.traco(g, pontos, frente ? (forte ? D.LARANJA : corB) : "rgb(134 182 214 / .45)", frente ? (forte ? 5 : aceso("B") ? 4 : 2.8) : 1.8);
      if (!frente) return;
      const y = cy + raio * 0.55;
      const xNaVolta = x + rx * sqrt(1 - 0.55 ** 2);
      if (lado > 0) D.seta(g, xNaVolta + 3, y - 12, xNaVolta - 1, y + 8, corB, 3);
      else D.seta(g, xNaVolta - 1, y + 10, xNaVolta + 3, y - 10, corB, 3);
    };
    lugares.forEach(x => volta(x, false));
    const corFio = aceso("I") ? D.LARANJA : "#d6d3cf";
    D.traco(g, [[x0, cy], [cx - meio, cy]], corFio, 7);
    D.traco(g, [[cx + meio, cy], [x1, cy]], corFio, 7);
    if (lado) for (const [a, b] of [[x0, cx - meio], [cx + meio, x1]]) for (let k = 0; k < 6; k++) {
      const parte = ((k / 6 + lado * tempo * 0.12) % 1 + 1) % 1;
      D.disco(g, a + (b - a) * parte, cy, 2.6, "#0a0a09");
    }
    const placa = x => elipse(g, x, cy, alto * 0.2, alto, aceso("fluxo") ? D.LARANJA : D.SUAVE, 2.2, "#272523");
    placa(cx - meio);
    // E entre as placas: as setas crescem enquanto a corrente passa.
    const cheio = lado ? 0.35 + 0.65 * extras.cheio : 0.5;
    if (e.setas) for (const k of [-0.66, -0.33, 0, 0.33, 0.66]) {
      const y = cy + k * alto;
      const de = cx - meio + alto * 0.2 * sqrt(1 - k * k) + 3;
      const longa = (2 * meio - alto * 0.24) * cheio;
      D.seta(g, lado >= 0 ? de : de + longa, y, lado >= 0 ? de + longa : de, y, aceso("fluxo") ? "#ffc9b0" : D.LARANJA, aceso("fluxo") ? 4 : 2.6);
    }
    placa(cx + meio);
    lugares.forEach(x => volta(x, true));
    if (aceso("dl")) {
      const rx = max(8, raio * 0.24);
      const [a, b] = [0.5, 0.1].map(t => [cx + rx * cos(t), cy - raio * sin(t)]);
      D.seta(g, ...a, b[0], b[1] + 6, D.LARANJA, 7);
      D.letra(g, "dl", b[0] + 18, b[1] - 6, { cor: D.LARANJA, tamanho: 17, peso: 700 });
    }
    if (lado) {
      const x = x0 + 8;
      D.seta(g, lado > 0 ? x : x + 46, cy - 24, lado > 0 ? x + 46 : x, cy - 24, aceso("I") ? D.LARANJA : D.BRANCO, 3);
      D.letra(g, "I", x + 22, cy - 42, { tamanho: 17, peso: 600, cor: aceso("I") ? D.LARANJA : D.BRANCO });
      D.letra(g, "B", lugares[0] + raio * 0.24 + 12, cy - raio * 0.88, { cor: corB, tamanho: 17, peso: 600 });
    }
    D.letra(g, lado ? "E cresce" : "E não muda", cx, cy + max(alto, raio) + 16, { cor: aceso("ddt") ? "#ffc9b0" : D.LARANJA, tamanho: 14.5, peso: aceso("ddt") ? 700 : 500 });
    const saida = { escala: alto, centro: [cx, cy], pegar: [], simbolos: [{ x: cx, y: cy, w: meio * 0.8, h: alto * 0.9, id: "fluxo" }, ...lugares.map(x => ({ x, y: cy, w: raio * 0.3, h: raio, id: "B" })), { x: cx, y: cy, w: caixa.w / 2, h: 16, id: "I" }] };
    if (extras.aberta) {
      const y = cy - raio;
      D.anel(g, cx, y, extras.sobre === "sonda" ? 11 : 9, D.AZUL, 3.4, D.FUNDO);
      saida.pegar.push({ x: cx, y, raio: 16, id: "sonda" });
    }
    return saida;
  }

  // ---- A forma diferencial: um ponto, e a lupa ao lado
  function diferencial(qual, g, caixa, e, aceso, extras) {
    const raio = min(caixa.h * 0.42, caixa.w * 0.24);
    const s = min(caixa.w * 0.13, caixa.h * 0.24);
    const [cx, cy] = [caixa.x + caixa.w * 0.25, caixa.y + caixa.h * 0.52];
    const lente = [caixa.x + caixa.w * 0.75, cy];
    const p = e.pontos[qual];
    const tela = ([x, y]) => [cx + x * s, cy - y * s];
    const d = 0.28;
    const deDentro = hypot(...p) < 1;
    if (qual === "gauss") {
      elipse(g, cx, cy, s, s, aceso("Q") ? D.LARANJA : "#c9805f", 2, aceso("Q") ? "rgb(255 155 113 / .5)" : "rgb(255 155 113 / .28)");
      if (e.setas) for (let k = 0; k < 12; k++) {
        const a = k * PI / 6;
        D.seta(g, ...tela([1.12 * cos(a), 1.12 * sin(a)]), ...tela([1.7 * cos(a), 1.7 * sin(a)]), aceso("E") ? D.LARANJA : FRACO, aceso("E") ? 2.6 : 1.6);
      }
      D.letra(g, "ρ", cx, cy, { tamanho: 17, cor: D.SUAVE });
      const sinal = sign(e.rho) || 0;
      Campos.lupa(g, tela(p), lente, raio, () => Campos.caixinha(g, lente, raio, q => Campos.barra(q).map(v => v * sinal), p, d, aceso("div")));
    } else if (qual === "ima") {
      const [a, b] = [1.3, 0.5];
      if (e.setas) for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) {
        const q = [i * 0.48, j * 0.48];
        const f = Campos.ima(q);
        const m = hypot(...f) || 1;
        const [x, y] = tela(q);
        const t = 0.17 * s * min(1, 0.45 + m * 2.4);
        D.seta(g, x - f[0] / m * t, y + f[1] / m * t, x + f[0] / m * t, y - f[1] / m * t, aceso("B") ? D.LARANJA : FRACO, 1.5);
      }
      for (const [lado, cor] of [[-1, "134 182 214"], [1, "255 155 113"]]) {
        g.fillStyle = `rgb(${cor} / .4)`;
        g.fillRect(cx + (lado < 0 ? -a * s : 0), cy - b * s, a * s, 2 * b * s);
        D.letra(g, lado < 0 ? "S" : "N", cx + lado * a * 0.75 * s, cy, { tamanho: 15, peso: 700 });
      }
      Campos.lupa(g, tela(p), lente, raio, () => Campos.caixinha(g, lente, raio, q => Campos.ima(q), p, 0.16, aceso("div")));
    } else {
      const [cor, corDentro] = qual === "faraday" ? [D.LARANJA, "134 182 214"] : [D.AZUL, "255 155 113"];
      const giro = extras.giro; // sinal do rotacional dentro do disco
      elipse(g, cx, cy, s, s, aceso("fluxo") || aceso("I") ? D.BRANCO : `rgb(${corDentro})`, 2, `rgb(${corDentro} / ${aceso("fluxo") || aceso("I") ? 0.42 : 0.22})`);
      // O que muda vem para fora da tela.
      for (const [x, y] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]]) Pecas.furo(g, ...tela([x, y]), max(4, s * 0.09), true, `rgb(${corDentro})`);
      if (e.setas && giro) for (const r of [0.75, 1.45]) voltaDeSetas(g, [cx, cy], r * s, r * s, { n: 8, lado: giro, fase: extras.fase, cor, largura: 2 });
      D.letra(g, extras.rotulo, cx, cy + s * 1.75 + 6, { cor: aceso("ddt") ? D.LARANJA : D.SUAVE, tamanho: 13.5 });
      Campos.lupa(g, tela(p), lente, raio, () => Campos.rodinha(g, lente, raio, q => Campos.roda(q).map(v => v * giro), p, d, extras.angulo, aceso("rot"), cor));
    }
    return {
      escala: s, centro: [cx, cy], deDentro, pegar: [{ x: tela(p)[0], y: tela(p)[1], raio: 18, id: "ponto" }],
      simbolos: [{ x: lente[0], y: lente[1], raio, id: qual === "gauss" || qual === "ima" ? "div" : "rot" }, { x: cx, y: cy, raio: s, id: { gauss: "Q", ima: "B", faraday: "fluxo", ampere: extras.onde === "fio" ? "I" : "fluxo" }[qual] }]
    };
  }
  return { gauss, ima, faraday, ampere, diferencial };
})();

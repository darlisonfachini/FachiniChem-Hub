// O corpo em corte, com as camadas, as cargas e a superfície gaussiana. Trabalha em pixels, no canvas do modo 2.
const Corte = (() => {
  const D = Desenho;
  const { PI, cos, sin, sqrt, hypot, max, min, abs, round } = Math;
  const tinta = (carga, parte) => `rgb(${carga >= 0 ? "255 155 113" : "134 182 214"} / ${parte})`;
  const METAL = "#4a4743";
  const ALCA = 0.62; // ângulo da alça da gaussiana, em radianos

  // Onde tudo cai: px por metro, centro, e o raio de um ponto da tela.
  function medidas(area, corpo, alcance) {
    const [cx, cy] = [area.x + area.w / 2, area.y + area.h / 2 + 6];
    const px = min(area.w / 2 - 16, area.h / 2 - 34) / alcance;
    const redondo = corpo.geometria === "esfera" || corpo.geometria === "cilindro";
    const meia = min(area.h / 2 - 54, 170); // meia altura das faixas do plano
    const raioEm = (x, y) => (redondo ? hypot(x - cx, y - cy) / px : corpo.geometria === "placas" ? (x - cx) / px : abs(x - cx) / px);
    const alca = r => (redondo ? [cx + r * px * cos(ALCA), cy - r * px * sin(ALCA)] : [cx + r * px, cy + meia * 0.66 * 0.5]);
    return { cx, cy, px, redondo, meia, raioEm, alca, area };
  }

  function desenhar(g, m, corpo, resposta, { r, escolhida, selo }) {
    const { cx, cy, px, redondo, meia } = m;
    const nome = { esfera: "corte de uma esfera", cilindro: "cilindro sem fim, em corte", plano: "plano sem fim, visto de lado", placas: "duas placas sem fim, vistas de lado" }[corpo.geometria];
    D.letra(g, nome, cx, m.area.y + 16, { cor: D.SUAVE, tamanho: 13 });
    g.save();
    g.beginPath();
    g.rect(m.area.x, m.area.y + 26, m.area.w, m.area.h - 26);
    g.clip();
    if (corpo.geometria === "placas") placas(g, m, corpo);
    else camadas(g, m, corpo, resposta, escolhida, selo);
    dentroDaGaussiana(g, m, corpo, r);
    if (corpo.geometria === "esfera" && corpo.pontual) cargaPontual(g, cx, cy, corpo.pontual, escolhida === "pontual");
    setas(g, m, corpo, resposta, r);
    g.restore();
    const [ax, ay] = m.alca(r);
    D.disco(g, ax, ay, 9, D.FUNDO);
    D.disco(g, ax, ay, 6.5, D.LARANJA);
    if (escolhida === "g") D.anel(g, ax, ay, 11, D.BRANCO, 1.6);
    const direita = ax < m.area.x + m.area.w - 104;
    D.letra(g, `${redondo ? "r" : "x"} = ${Unidades.comprimento(r, 3)}`, ax + (direita ? 13 : -13), redondo ? ay - 15 : ay + 19, { cor: D.LARANJA, tamanho: 14, peso: 600, lado: direita ? "left" : "right" });
  }

  function camadas(g, m, corpo, resposta, escolhida, selo) {
    const { cx, cy, px, redondo, meia } = m;
    let antes = 0;
    const faixas = corpo.camadas.map((camada, n) => {
      const faixa = { ...camada, n, de: antes, ate: camada.r };
      antes = camada.r;
      return faixa;
    });
    // De fora para dentro, para cada camada cobrir o miolo da anterior.
    const forma = (de, ate) => {
      g.beginPath();
      if (redondo) {
        g.arc(cx, cy, ate * px, 0, 2 * PI);
        if (de > 0) g.arc(cx, cy, de * px, 0, 2 * PI, true);
      } else for (const lado of [-1, 1]) g.rect(cx + (lado > 0 ? de : -ate) * px, cy - meia, (ate - de) * px, 2 * meia);
    };
    for (const { tipo, de, ate, rho, n } of faixas) {
      const acesa = escolhida === `k${n}`;
      if (tipo === "volume") {
        const expoente = corpo.camadas[n].n || 0;
        let cor = tinta(rho, 0.42);
        if (redondo && expoente) {
          cor = g.createRadialGradient(cx, cy, 0, cx, cy, ate * px);
          for (let k = 0; k <= 10; k++) cor.addColorStop(k / 10, tinta(rho, expoente > 0 ? 0.06 + 0.5 * (k / 10) ** expoente : min(0.62, 0.2 / max(0.3, k / 10))));
        }
        forma(de, ate);
        g.fillStyle = cor;
        g.fill();
        sinaisNoVolume(g, m, de, ate, rho, expoente);
      } else if (tipo === "condutor") {
        forma(de, ate);
        g.fillStyle = METAL;
        g.fill();
      }
      const solta = tipo === "vazio" && corpo.camadas[n + 1]?.tipo !== "condutor";
      contorno(g, m, ate, acesa ? D.LARANJA : solta ? "rgb(241 240 238 / .28)" : "rgb(241 240 238 / .6)", acesa ? 3 : 1.4, solta ? [3, 5] : []);
      if (acesa && de > 0) contorno(g, m, de, D.LARANJA, 1.6);
    }
    for (const { r, carga, qual, camada } of resposta.faces) {
      if (qual === "casca") contorno(g, m, r, carga >= 0 ? D.LARANJA : D.AZUL, escolhida === `k${camada}` ? 7 : 4.5);
      if (abs(carga) > 0) sinaisNaFace(g, m, r, carga, qual, selo === "condutor");
    }
  }
  function contorno(g, { cx, cy, px, redondo, meia }, r, cor, largura, tracejado = []) {
    if (redondo) return D.anel(g, cx, cy, max(0.5, r * px), cor, largura, null, tracejado);
    for (const lado of r ? [-1, 1] : [1]) D.traco(g, [[cx + lado * r * px, cy - meia], [cx + lado * r * px, cy + meia]], cor, largura, tracejado);
    return undefined;
  }
  const sinal = (g, x, y, carga, tamanho) => D.letra(g, carga >= 0 ? "+" : "−", x, y, { cor: carga >= 0 ? "#ffd2bc" : "#cfe4f2", tamanho, peso: 700, contorno: false });
  function sinaisNoVolume(g, { cx, cy, px, redondo, meia }, de, ate, rho, expoente) {
    if (!rho || (ate - de) * px < 9) return;
    if (!redondo) {
      const colunas = max(1, min(6, round((ate - de) * px / 26)));
      for (const lado of [-1, 1]) for (let i = 0; i < colunas; i++) for (let j = 0; j < 8; j++) sinal(g, cx + lado * (de + (ate - de) * (i + 0.5) / colunas) * px, cy + meia * ((j + 0.5 + (i % 2) * 0.4) / 4.2 - 1), rho, 13);
      return;
    }
    // Pontos em espiral, com mais deles onde há mais carga no corte.
    const quantos = max(8, min(46, round((ate ** 2 - de ** 2) * px * px / 520)));
    const p = expoente + 2;
    for (let k = 0; k < quantos; k++) {
      const r = (de ** p + (ate ** p - de ** p) * (k + 0.5) / quantos) ** (1 / p) * px;
      if (r > ate * px - 7) continue;
      const fi = k * PI * (3 - sqrt(5));
      sinal(g, cx + r * cos(fi), cy + r * sin(fi), rho, 13);
    }
  }
  function sinaisNaFace(g, { cx, cy, px, redondo, meia }, r, carga, qual, grandes) {
    const recuo = qual === "interna" ? 7 : qual === "externa" ? -7 : redondo ? 0 : 12; // no plano, o sinal fica ao lado da linha
    const tamanho = grandes ? 19 : 14;
    if (redondo) {
      const raio = max(0, r * px + recuo);
      if (raio < tamanho * 0.75) return sinal(g, cx, cy, carga, tamanho);
      const quantos = max(4, min(18, round(2 * PI * raio / 30)));
      for (let k = 0; k < quantos; k++) sinal(g, cx + raio * cos(2 * PI * (k + 0.5) / quantos), cy + raio * sin(2 * PI * (k + 0.5) / quantos), carga, tamanho);
      return undefined;
    }
    for (const lado of r ? [-1, 1] : [1]) for (let k = 0; k < 9; k++) sinal(g, cx + lado * (r * px + recuo), cy + meia * ((k + 0.5) / 4.5 - 1), carga, tamanho);
    return undefined;
  }
  function placas(g, { cx, cy, px, meia }, { sigma1, sigma2, distancia }) {
    for (const [lado, sigma] of [[-1, sigma1], [1, sigma2]]) {
      const x = cx + lado * distancia / 2 * px;
      D.traco(g, [[x, cy - meia], [x, cy + meia]], sigma >= 0 ? D.LARANJA : D.AZUL, 6);
      for (let k = 0; k < 9 && sigma; k++) sinal(g, x - lado * 11, cy + meia * ((k + 0.5) / 4.5 - 1), sigma, 15);
      D.letra(g, lado < 0 ? "σ₁" : "σ₂", x, cy - meia - 13, { cor: D.SUAVE, tamanho: 14 });
    }
  }

  // O miolo laranja e o tracejado. Nas placas, a caixa começa à esquerda das duas.
  function dentroDaGaussiana(g, m, corpo, r) {
    const { cx, cy, px, redondo, meia } = m;
    g.beginPath();
    const alto = meia * 0.66;
    if (redondo) g.arc(cx, cy, r * px, 0, 2 * PI);
    else {
      const de = corpo.geometria === "placas" ? -caixaDasPlacas(corpo) : -r;
      g.rect(cx + min(de, r) * px, cy - alto / 2, abs(r - de) * px, alto);
    }
    g.fillStyle = "rgb(255 155 113 / .2)";
    g.fill();
    g.setLineDash([8, 6]);
    g.strokeStyle = D.LARANJA;
    g.lineWidth = 2.6;
    g.stroke();
    g.setLineDash([]);
  }
  const caixaDasPlacas = ({ distancia }) => 1.5 * distancia;

  function setas(g, m, corpo, resposta, r) {
    const { cx, cy, px, redondo, meia, area } = m;
    const placasJuntas = corpo.geometria === "placas";
    const alcance = Camadas.alcance(corpo);
    let maior = 0;
    for (let k = 1; k <= 60; k++) maior = max(maior, abs(Camadas.E(resposta, placasJuntas ? alcance * (k / 30 - 1) : alcance * k / 60)));
    const E = Camadas.E(resposta, r);
    if (!maior || abs(E) < 1e-9 * maior) return;
    const tamanho = (14 + 32 * sqrt(min(1, abs(E) / maior))) * Math.sign(E);
    const cor = E > 0 ? D.LARANJA : D.AZUL;
    if (redondo) {
      for (let k = 0; k < 10; k++) {
        const fi = 2 * PI * (k + 0.5) / 10;
        const [ux, uy] = [cos(fi), sin(fi)];
        const [x, y] = [cx + r * px * ux, cy + r * px * uy];
        if (tamanho < 0 || hypot(x + ux * tamanho - cx, y + uy * tamanho - cy) < area.w / 2 + 20) D.seta(g, x, y, x + ux * tamanho, y + uy * tamanho, cor, 2.4);
      }
      return;
    }
    for (const lado of placasJuntas ? [1] : [-1, 1]) for (const y of [-0.24, 0, 0.24]) D.seta(g, cx + lado * r * px, cy + y * meia, cx + lado * (r * px + tamanho), cy + y * meia, cor, 2.4);
  }
  function cargaPontual(g, x, y, q, acesa) {
    D.disco(g, x, y, 15, D.FUNDO);
    if (q > 0) D.disco(g, x, y, 12, D.LARANJA);
    else D.anel(g, x, y, 11, D.AZUL, 3);
    D.letra(g, q > 0 ? "+" : "−", x, y, { cor: q > 0 ? "#2a1108" : D.AZUL, tamanho: 18, peso: 700, contorno: false });
    if (acesa) D.anel(g, x, y, 17, D.BRANCO, 1.8);
  }
  return { medidas, desenhar, caixaDasPlacas };
})();

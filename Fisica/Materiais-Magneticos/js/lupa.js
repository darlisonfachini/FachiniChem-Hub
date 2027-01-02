// A lupa: o círculo grande à direita, com o que há dentro do material. Também diz onde cabem o desenho e a lupa.
const Lupa = (() => {
  const D = Desenho;
  const { sin, cos, PI, min, max, abs, exp } = Math;
  const MEDIO = "#c9805f"; // laranja a meia-luz

  // Onde ficam o desenho da esquerda e a lente. Em tela estreita, a lente vai para baixo.
  function lugar(app, comLupa = true, reserva = 0) {
    const { x, y, w, h } = app.espaco();
    if (!comLupa) return { caixa: { x, y, w, h }, lente: null };
    if (app.estreito()) {
      const r = min(w / 2 - 4, h * 0.21);
      return { caixa: { x, y, w, h: h - 2 * r - 78 }, lente: { x: x + w / 2, y: y + h - r - 62, r } };
    }
    const r = min((w * 0.94 - reserva) * 0.235, (h - 44) / 2);
    return { caixa: { x, y, w: w - 2 * r - 36, h }, lente: { x: x + w - r - 8, y: y + 8 + (h - 30) / 2, r } };
  }
  // "50 vezes", "100 mil vezes", "1 milhão de vezes".
  function vezes(n) {
    const redondo = Number(n.toPrecision(2));
    if (redondo >= 1e6) return `${Unidades.paraCampo(redondo / 1e6)} ${redondo < 2e6 ? "milhão" : "milhões"} de vezes`;
    return redondo >= 1e3 ? `${Unidades.paraCampo(redondo / 1e3)} mil vezes` : `${Unidades.paraCampo(redondo)} vezes`;
  }
  // desenha recebe a tela já recortada no círculo. ligar: o ponto da amostra de onde sai a linha fina.
  function mostrar(g, lente, desenha, { legenda = "", nota = "", ligar = null } = {}) {
    const { x, y, r } = lente;
    if (ligar) {
      const longe = Math.hypot(ligar[0] - x, ligar[1] - y) || 1;
      D.traco(g, [ligar, [x + (ligar[0] - x) * r / longe, y + (ligar[1] - y) * r / longe]], MEDIO, 1.2);
      D.anel(g, ...ligar, 5, D.LARANJA, 1.6);
    }
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, 2 * PI);
    g.fillStyle = "#0d0c0b";
    g.fill();
    g.clip();
    desenha();
    g.restore();
    D.anel(g, x, y, r, D.LARANJA, 3);
    if (legenda) D.letra(g, legenda, x, y + r + 16, { cor: D.SUAVE, tamanho: 13 });
    if (nota) D.letra(g, nota, x, y + r + 33, { cor: D.SUAVE, tamanho: 12 });
  }
  // Uma seta com o meio em (x, y). angulo: 0 para a direita, PI/2 para cima.
  function seta(g, x, y, tamanho, angulo, cor, largura = 2.4) {
    const [dx, dy] = [cos(angulo) * tamanho / 2, -sin(angulo) * tamanho / 2];
    const [nx, ny] = [-dy * 0.36, dx * 0.36];
    g.strokeStyle = g.fillStyle = cor;
    g.lineWidth = largura;
    g.lineCap = "butt";
    g.beginPath();
    g.moveTo(x - dx, y - dy);
    g.lineTo(x + dx * 0.2, y + dy * 0.2);
    g.stroke();
    g.beginPath();
    g.moveTo(x + dx, y + dy);
    g.lineTo(x + dx * 0.1 + nx, y + dy * 0.1 + ny);
    g.lineTo(x + dx * 0.1 - nx, y + dy * 0.1 - ny);
    g.fill();
  }

  // ---- Os 400 domínios. Cada um leva 200 ms para virar e pisca, como o estalo que uma bobina ouviria.
  function criarDominios() {
    const n = Dominios.LADO ** 2;
    const giro = new Float32Array(n); // 1 para cima, 0 para baixo
    const brilho = new Float32Array(n);
    let antes = "";
    // deitado: o "para cima" do modelo vira "para a direita". Devolve true enquanto algo se mexe.
    function pintar(g, { x, y, r }, estado, dt, deitado = false) {
      const passo = 2 * r / (Dominios.LADO + 0.4);
      const parado = Ciclo.parado();
      let mexe = false;
      // Quando quase todos viram juntos, o brilho é fraco: a lupa não pode piscar inteira.
      let viraram = 0;
      if (antes && antes !== estado) for (let k = 0; k < n; k++) if (antes[k] !== estado[k]) viraram++;
      const estalo = min(1, 12 / max(1, viraram));
      for (let k = 0; k < n; k++) {
        const alvo = estado[k] === "+" ? 1 : 0;
        if (antes && antes[k] !== estado[k] && !parado) brilho[k] = max(brilho[k], estalo);
        if (!antes || parado) giro[k] = alvo;
        else giro[k] += max(-dt / 0.2, min(dt / 0.2, alvo - giro[k]));
        if (parado) brilho[k] = 0;
        else brilho[k] = brilho[k] < 0.03 ? 0 : brilho[k] * exp(-dt / 0.16);
        if (giro[k] !== alvo || brilho[k]) mexe = true;
        const coluna = k % Dominios.LADO - (Dominios.LADO - 1) / 2;
        const fila = Math.floor(k / Dominios.LADO) - (Dominios.LADO - 1) / 2;
        if (Math.hypot(coluna, fila) * passo > r - passo * 0.42) continue;
        const [px, py] = [x + coluna * passo, y + fila * passo];
        if (brilho[k]) {
          g.globalAlpha = 0.5 * brilho[k];
          D.disco(g, px, py, passo * 0.52, D.BRANCO);
          g.globalAlpha = 1;
        }
        const angulo = -PI / 2 + PI * Ciclo.suave(giro[k]) - (deitado ? PI / 2 : 0);
        seta(g, px, py, passo * 0.84, angulo, giro[k] > 0.5 ? D.LARANJA : D.AZUL, max(1.4, passo * 0.11));
      }
      antes = estado;
      return mexe;
    }
    return { pintar, esquecer() { antes = ""; } };
  }

  // ---- Momentos soltos: tremem com o calor e se inclinam para o campo. media: o alinhamento mostrado, de 0 a 1.
  function criarSoltos(quantos = 150) {
    const ouro = PI * (3 - Math.sqrt(5));
    const lista = Array.from({ length: quantos }, (_, k) => ({ perto: Math.sqrt((k + 0.5) / quantos), volta: k * ouro, lado: 2 * Comum.sorteio(k, 5) - 1, fase: 2 * PI * Comum.sorteio(k, 9), ritmo: 1.2 + 2.2 * Comum.sorteio(k, 13) }));
    let tempo = 0;
    let mostrada = null;
    // calor: de 0 (parado) a 1 (treme muito).
    function pintar(g, { x, y, r }, { media, calor, para = PI / 2, cor = D.LARANJA }, dt) {
      const parado = Ciclo.parado();
      if (!parado) tempo += dt * (0.25 + 3 * calor);
      const antes = mostrada;
      mostrada = mostrada === null || parado ? media : mostrada + (media - mostrada) * (1 - exp(-dt / 0.15));
      if (abs(mostrada - media) < 1e-3) mostrada = media;
      const leque = PI * Calculo.espalha(mostrada);
      const tamanho = min(26, 1.35 * r / Math.sqrt(quantos) * 1.2);
      for (const { perto, volta, lado, fase, ritmo } of lista) {
        const treme = 0.45 * calor * sin(tempo * ritmo * 2 + fase);
        const angulo = para + leque * lado + treme;
        const alinhada = cos(angulo - para) > 0;
        const [px, py] = [x + (r - tamanho * 0.62) * perto * cos(volta), y + (r - tamanho * 0.62) * perto * sin(volta)];
        seta(g, px, py, tamanho, angulo, alinhada ? cor : D.AZUL, 2.2);
      }
      return (!parado && calor > 0) || antes !== mostrada;
    }
    return { pintar };
  }

  // ---- Diamagnético: nenhuma seta própria. O campo faz surgir voltinhas de corrente, que apontam contra ele.
  // forca: de 0 a 1. contra: o lado para onde elas apontam.
  function voltinhas(g, { x, y, r }, { forca, contra }, tempo) {
    const passo = r / 4.1;
    const fase = tempo * 1.6;
    for (let fila = -4; fila <= 4; fila++) for (let coluna = -4; coluna <= 4; coluna++) {
      const [px, py] = [x + (coluna + (fila % 2 ? 0.5 : 0)) * passo, y + fila * passo * 0.92];
      if (Math.hypot(px - x, py - y) > r - passo * 0.45) continue;
      D.disco(g, px, py, 2.6, D.CINZA);
      if (forca <= 0) continue;
      g.save();
      g.globalAlpha = 0.25 + 0.75 * min(1, forca * 1.4);
      g.translate(px, py);
      g.rotate(-contra + PI / 2);
      const raio = passo * (0.2 + 0.12 * forca);
      g.strokeStyle = D.LARANJA;
      g.lineWidth = 1.8;
      g.beginPath();
      g.ellipse(0, 0, raio, raio * 0.42, 0, 0, 2 * PI);
      g.stroke();
      // Corrente anti-horária, vista de onde a seta aponta.
      for (const k of [0, 1]) D.disco(g, raio * cos(fase + PI * k), -raio * 0.42 * sin(fase + PI * k), 2.3, D.BRANCO);
      g.restore();
      const longa = passo * (0.25 + 0.5 * forca);
      g.save();
      g.globalAlpha = 0.25 + 0.75 * min(1, forca * 1.4);
      seta(g, px + cos(contra) * longa * 0.35, py - sin(contra) * longa * 0.35, longa, contra, D.AZUL, 2);
      g.restore();
    }
  }
  return { MEDIO, lugar, vezes, mostrar, seta, criarDominios, criarSoltos, voltinhas };
})();

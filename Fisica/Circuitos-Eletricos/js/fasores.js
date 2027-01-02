// Setas que giram, à direita, e a onda que cada uma desenha, à esquerda. A soma das setas fecha na fonte.
const Fasores = (() => {
  const D = Desenho;
  const { polar, vezes, modulo } = Complexo;

  // setas: [{ nome, v (fasor, em V), cor, traco }] na ordem do caminho. fonte e corrente: { nome, v }.
  // angulo: quanto já girou, em graus. O seno é a parte vertical.
  function desenhar(g, largura, altura, { setas, fonte, corrente }, angulo) {
    const estreito = largura < 560;
    const giro = polar(1, angulo);
    const agora = v => vezes(v, giro);
    // O tamanho não muda com o giro: vale a maior distância que a soma alcança, em qualquer ordem de pontas.
    let soma = [0, 0];
    let maior = modulo(fonte.v);
    for (const { v } of setas) {
      soma = Complexo.mais(soma, v);
      maior = Math.max(maior, modulo(soma), modulo(v));
    }
    const raio = Math.min(altura / 2 - 24, estreito ? largura * 0.25 : largura * 0.2, 170);
    const k = raio / (maior || 1);
    const [cx, cy] = [largura - raio - (estreito ? 16 : 46), altura / 2];
    const ponta = (v, de = [0, 0]) => [cx + (de[0] + v[0]) * k, cy - (de[1] + v[1]) * k];

    // Ondas: o instante de agora fica na borda direita, e o passado anda para a esquerda.
    const [x1, x0] = [cx - raio - (estreito ? 14 : 34), 14];
    D.traco(g, [[x0, cy], [x1, cy]], "rgb(241 240 238 / .3)", 1);
    D.traco(g, [[x1, 14], [x1, altura - 14]], "rgb(241 240 238 / .22)", 1);
    const voltas = estreito ? 1.2 : 2;
    const onda = (v, estilo, grossa) => {
      const pontos = [];
      for (let n = 0; n <= 160; n++) {
        const parte = n / 160;
        pontos.push([x1 - (x1 - x0) * parte, cy - vezes(v, polar(1, angulo - parte * voltas * 360))[1] * k]);
      }
      D.traco(g, pontos, estilo.cor, grossa, estilo.traco);
    };
    for (const { v, ...estilo } of setas) onda(v, estilo, 1.8);
    onda(fonte.v, { cor: D.LARANJA, traco: [] }, 2.8);

    D.anel(g, cx, cy, raio, "rgb(241 240 238 / .13)", 1);
    D.traco(g, [[cx - raio - 8, cy], [cx + raio + 8, cy]], "rgb(241 240 238 / .2)", 1);
    D.traco(g, [[cx, cy - raio - 8], [cx, cy + raio + 8]], "rgb(241 240 238 / .2)", 1);
    // A soma: cada seta começa onde a anterior acaba.
    let de = [0, 0];
    const nomes = [];
    for (const { nome, v, cor, traco } of setas) {
      const gira = agora(v);
      const [p, q] = [ponta([0, 0], de), ponta(gira, de)];
      D.seta(g, ...p, ...q, cor, 3.2, traco);
      nomes.push([nome, p, q, cor]);
      de = Complexo.mais(de, gira);
    }
    // Cada onda sai da ponta da própria seta, medida a partir do centro.
    for (const { v, cor } of [...setas, { v: fonte.v, cor: D.LARANJA }]) {
      const [x, y] = ponta(agora(v));
      D.traco(g, [[x1, y], [x, y]], "rgb(241 240 238 / .2)", 1, [2, 5]);
      D.disco(g, x1, y, 3.6, cor);
      D.disco(g, x, y, 2.6, cor);
    }
    const daFonte = ponta(agora(fonte.v));
    D.seta(g, cx, cy, ...daFonte, D.FUNDO, 8);
    D.seta(g, cx, cy, ...daFonte, D.LARANJA, 4.4);
    nomes.push([fonte.nome, [cx, cy], daFonte, D.LARANJA]);
    if (corrente && modulo(corrente.v) > 0) {
      const direcao = agora(corrente.v);
      const f = 0.55 * raio / modulo(corrente.v);
      const fim = [cx + direcao[0] * f, cy - direcao[1] * f];
      D.seta(g, cx, cy, ...fim, D.SUAVE, 2, [3, 4]);
      nomes.push(["I", fim, [cx, cy], D.SUAVE]);
    }
    const quadros = [];
    for (const [nome, p, q, cor] of nomes.reverse()) {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < 16) continue;
      const [ux, uy] = [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
      // Ao lado da seta, onde não bata em outro nome.
      const tamanho = estreito ? 11 : 12.5;
      const longe = 12 + 10 * Math.abs(uy);
      const lugares = [0.5, 0.75, 0.25, 1].flatMap(t => [1, -1].map(lado => [p[0] + (q[0] - p[0]) * t - uy * longe * lado, p[1] + (q[1] - p[1]) * t + ux * longe * lado]));
      const quadro = ([x, y]) => D.quadroDe(g, [nome], x, y, { tamanho, peso: 600 });
      const livre = lugares.find(lugar => !quadros.some(outro => D.bate(quadro(lugar), outro))) || lugares[0];
      quadros.push(quadro(livre));
      D.letra(g, nome, ...livre, { cor, tamanho, peso: 600 });
    }
    D.letra(g, "tensões", x0, 12, { cor: D.SUAVE, tamanho: 12, lado: "left" });
    D.letra(g, "agora", x1 - 6, altura - 9, { cor: D.SUAVE, tamanho: 11.5, lado: "right" });
  }
  return { desenhar };
})();

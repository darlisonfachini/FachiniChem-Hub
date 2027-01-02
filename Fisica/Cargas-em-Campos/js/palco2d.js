// A vista de cima em um canvas comum, para navegadores sem 3D. Tem as mesmas funções de palco3d.js.
const Palco2D = (() => {
  const { ladosDe, cantosDe, quantas, nascer, PADROES } = Palco3D;
  const { min, max, abs } = Math;
  const D = Desenho;

  function criar(canvas) {
    const g = canvas.getContext("2d");
    let [largura, altura, margem, zoom] = [1, 1, 0, 1];
    let [escala, centro, caixa, lados, porUnidade] = [1, [0, 0, 0], null, [[1, 0, 0], [0, 1, 0]], 100];
    let [parados, andando, trilhas] = [{}, {}, []];
    let [agora, ritmoDaVez, alvo, aoMudar] = [0, 1, null, () => {}];

    const plano = p => lados.map(lado => Lorentz.escalar(p.map((valor, k) => (valor - centro[k]) * escala), lado));
    function paraTela(p) {
      const [x, y] = plano(p);
      const [ax, ay] = alvo ? plano(alvo) : [0, 0];
      const px = porUnidade * zoom;
      return [(largura + margem) / 2 + (x - ax) * px, altura / 2 - 26 - (y - ay) * px];
    }
    function noPlano(x, y, p) {
      const [a, b] = paraTela(p);
      const px = porUnidade * zoom * escala;
      return p.map((valor, k) => valor + lados[0][k] * (x - a) / px - lados[1][k] * (y - b) / px);
    }
    function arrumar(nova) {
      caixa = nova;
      escala = 4 / max(...nova.max.map((valor, k) => valor - nova.min[k]));
      centro = nova.max.map((valor, k) => (valor + nova.min[k]) / 2);
      lados = ladosDe(nova.normal);
    }
    function vistaInicial() {
      const lugares = cantosDe(caixa).map(plano);
      const [w, h] = [0, 1].map(k => 2 * max(...lugares.map(lugar => abs(lugar[k]))));
      porUnidade = min(max(120, largura - margem - (caixa.lados || 90)) / w, max(120, altura - (caixa.respiro || 215)) / h);
      zoom = 1;
      alvo = null;
    }
    function medir(w, h, m = 0) {
      if (w === largura && h === altura && m === margem) return;
      [largura, altura, margem] = [w, h, m];
      const d = min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
      if (caixa) vistaInicial();
    }
    function cena({ setas = [], canos = [], bolas = [], tracos = [], folhas = [] }) {
      const px = porUnidade * zoom;
      for (const { cantos, cor, opacidade } of folhas) {
        g.globalAlpha = opacidade;
        g.fillStyle = cor;
        g.beginPath();
        for (const p of cantos) g.lineTo(...paraTela(p));
        g.fill();
        g.globalAlpha = 1;
      }
      for (const { a, b, cor } of tracos) D.traco(g, [paraTela(a), paraTela(b)], cor, 1);
      for (const { a, b, raio, cor } of canos) D.traco(g, [paraTela(a), paraTela(b)], cor, max(1, 2 * raio * px));
      for (const { p, u, tamanho, cor } of setas) {
        const [x, y] = paraTela(p);
        const [dx, dy] = lados.map(lado => Lorentz.escalar(u, lado) * tamanho * px);
        D.seta(g, x, y, x + dx, y - dy, cor, 2.6);
      }
      for (const { p, raio, cor } of bolas) D.disco(g, ...paraTela(p), max(1.5, raio * px), cor);
    }
    function pintar() {
      const d = canvas.width / largura;
      g.setTransform(d, 0, 0, d, 0, 0);
      g.fillStyle = D.FUNDO;
      g.fillRect(0, 0, largura, altura);
      cena(parados);
      const px = porUnidade * zoom;
      for (const { pontos, tempos, cor, padrao = 0, linha } of trilhas) {
        const ate = quantas(tempos, agora);
        if (linha) D.traco(g, pontos.slice(0, ate).map(paraTela), cor, 1);
        else for (let n = 0; n < ate; n++) D.disco(g, ...paraTela(pontos[n]), max(1, 0.036 * px * PADROES[padrao % PADROES.length](n) * nascer(agora - tempos[n], ritmoDaVez)), cor);
      }
      cena(andando);
    }
    canvas.addEventListener("wheel", evento => {
      evento.preventDefault();
      zoom = max(0.4, min(30, zoom * Math.exp(-evento.deltaY / 500)));
      aoMudar();
    }, { passive: false });
    return {
      tem3d: false, arrumar, vistaInicial, medir, paraTela, noPlano, pintar,
      fixos: nova => { parados = nova; }, moveis: nova => { andando = nova; }, rastros: lista => { trilhas = lista; },
      crescer: (t, ritmo) => { [agora, ritmoDaVez] = [t, ritmo]; },
      vistaDeCima: vistaInicial, girar() {}, metros: unidades => unidades / escala,
      seguir: p => { alvo = p; },
      ligarControles(avisa) {
        aoMudar = avisa;
        return { enabled: true };
      }
    };
  }
  return { criar };
})();

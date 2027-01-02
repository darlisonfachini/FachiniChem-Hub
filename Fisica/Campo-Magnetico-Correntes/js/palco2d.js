// O mesmo palco em um canvas comum, para navegadores sem 3D. A câmera é a mesma; só não há luz nem sombra.
const Palco2D = (() => {
  const { max, min } = Math;
  const D = Desenho;

  function criar(canvas, camera) {
    const g = canvas.getContext("2d");
    const partes = { folhas: new Map(), linhas: new Map(), tubos: new Map(), bolas: new Map(), bicos: new Map() };
    let limalha = null;
    let [largura, altura] = [0, 0];
    const guarda = qual => (nome, lista) => { partes[qual].set(nome, lista); };
    const deTodos = qual => [...partes[qual].values()].flat();
    const rgb = ([r, v, a]) => `rgb(${r * 255} ${v * 255} ${a * 255})`;

    function agulhas({ quantas, longo, grosso }) {
      const lista = Array(quantas);
      return {
        por(n, p, u, tinta) { lista[n] = { p: [...p], u: [...u], tinta: [...tinta] }; },
        pronto() { limalha = { lista, longo, grosso }; }
      };
    }
    function medir(w, h) {
      if (w === largura && h === altura) return;
      [largura, altura] = [w, h];
      const d = min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    function cena(tela) {
      const { paraTela, porMetro } = camera;
      tela.fillStyle = D.FUNDO;
      tela.fillRect(0, 0, largura, altura);
      const comAlfa = (alfa, faz) => {
        tela.globalAlpha = alfa;
        faz();
        tela.globalAlpha = 1;
      };
      for (const { cantos, cor, opacidade } of deTodos("folhas")) comAlfa(opacidade, () => {
        tela.fillStyle = cor;
        tela.beginPath();
        for (const p of cantos) tela.lineTo(...paraTela(p).slice(0, 2));
        tela.fill();
      });
      if (limalha) for (const { p, u, tinta } of limalha.lista) {
        const ponta = lado => paraTela(p.map((valor, k) => valor + lado * u[k] * limalha.longo / 2));
        D.traco(tela, [ponta(-1), ponta(1)], rgb(tinta), max(1, 2 * limalha.grosso * porMetro(p)));
      }
      for (const { pontos, cor, opacidade = 1 } of deTodos("linhas")) comAlfa(opacidade, () => D.traco(tela, pontos.map(paraTela), cor, 1));
      for (const { pontos, fechado, raio, cor, opacidade = 1 } of deTodos("tubos")) comAlfa(opacidade, () => D.traco(tela, (fechado ? [...pontos, pontos[0]] : pontos).map(paraTela), cor, max(1.2, 2 * raio * porMetro(pontos[0]))));
      for (const { p, u, longo, cor } of deTodos("bicos")) {
        const [a, b] = [paraTela(p.map((valor, k) => valor - u[k] * longo)), paraTela(p)];
        D.seta(tela, a[0], a[1], b[0], b[1], cor, 2);
      }
      for (const { p, raio, cor } of deTodos("bolas")) {
        const [x, y] = paraTela(p);
        D.disco(tela, x, y, max(1.5, raio * porMetro(p)), cor);
      }
    }
    function pintar() {
      const d = canvas.width / largura;
      g.setTransform(d, 0, 0, d, 0, 0);
      cena(g);
    }
    return {
      tem3d: false, medir, pintar, agulhas, copiar: tela => cena(tela), memoria: () => ({}),
      tubos: guarda("tubos"), linhas: guarda("linhas"), folhas: guarda("folhas"), bolas: guarda("bolas"), bicos: guarda("bicos")
    };
  }
  return { criar };
})();

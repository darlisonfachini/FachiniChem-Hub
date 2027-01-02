// O mesmo palco em um canvas comum, para navegadores sem 3D. A câmera é a mesma; só não há luz nem sombra.
const Palco2D = (() => {
  const { max, min } = Math;
  const D = Desenho;

  function criar(canvas, camera) {
    const g = canvas.getContext("2d");
    const partes = { folhas: new Map(), linhas: new Map(), tubos: new Map(), bolas: new Map(), bicos: new Map(), varas: new Map(), blocos: new Map() };
    const saltos = new Map(); // grupos deslocados por mover()
    let [largura, altura] = [0, 0];
    const guarda = qual => (nome, lista) => { partes[qual].set(nome, lista); };
    const anda = (p, d) => (d ? p.map((valor, k) => valor + d[k]) : p);
    const deTodos = qual => [...partes[qual]].flatMap(([nome, lista]) => {
      const d = saltos.get(nome);
      return d ? lista.map(cada => ({ ...cada, ...(cada.pontos && { pontos: cada.pontos.map(p => anda(p, d)) }), ...(cada.c && { c: anda(cada.c, d) }), ...(cada.p && { p: anda(cada.p, d) }) })) : lista;
    });

    // As seis faces de um bloco, com a distância de cada uma, para pintar de trás para a frente.
    function faces({ c, eixos, cor, opacidade = 1 }) {
      return [0, 1, 2].flatMap(k => [-1, 1].map(lado => {
        const [a, b] = [eixos[(k + 1) % 3], eixos[(k + 2) % 3]];
        const meio = c.map((valor, e) => valor + lado * eixos[k][e]);
        const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => camera.paraTela(meio.map((valor, e) => valor + p * a[e] + q * b[e])));
        return { cantos, cor, opacidade: opacidade * [0.7, 0.85, 1][k], longe: camera.paraTela(meio)[2] };
      }));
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
      for (const { cantos, cor, opacidade } of deTodos("blocos").flatMap(faces).sort((a, b) => b.longe - a.longe)) {
        tela.fillStyle = D.FUNDO;
        for (const alfa of [1, opacidade]) comAlfa(alfa, () => {
          tela.beginPath();
          for (const [x, y] of cantos) tela.lineTo(x, y);
          tela.fill();
          tela.fillStyle = cor;
        });
      }
      for (const { pontos, cor, opacidade = 1 } of deTodos("linhas")) comAlfa(opacidade, () => D.traco(tela, pontos.map(paraTela), cor, 1));
      for (const { pontos, fechado, raio, cor, opacidade = 1 } of deTodos("tubos")) comAlfa(opacidade, () => D.traco(tela, (fechado ? [...pontos, pontos[0]] : pontos).map(paraTela), cor, max(1.2, 2 * raio * porMetro(pontos[0]))));
      for (const { a, b, raio, cor } of deTodos("varas")) D.traco(tela, [paraTela(a), paraTela(b)], cor, max(1.2, 2 * raio * porMetro(a)));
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
      tem3d: false, medir, pintar,
      mover: (nome, p) => { saltos.set(nome, p); },
      limpar() {
        for (const mapa of Object.values(partes)) mapa.clear();
        saltos.clear();
      },
      copiar: tela => cena(tela), memoria: () => ({}),
      tubos: guarda("tubos"), linhas: guarda("linhas"), folhas: guarda("folhas"), bolas: guarda("bolas"), bicos: guarda("bicos"), varas: guarda("varas"), blocos: guarda("blocos")
    };
  }
  return { criar };
})();

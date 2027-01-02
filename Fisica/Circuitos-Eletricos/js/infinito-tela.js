// A rede sem fim no palco: molduras nas células, as que nascem até o horizonte, e a chave do X.
const InfinitoTela = (() => {
  const D = Desenho;
  const { suave } = Ciclo;
  const RAZAO = 2 / 3; // cada célula desenhada pela página tem 2/3 do tamanho da anterior
  const PERTO = 1e-6;

  // Onde estão as células desenhadas. Null se elas não formam uma fila regular: aí não dá para continuar o desenho.
  function geometria(desenho, achado, bloco) {
    const daId = new Map(desenho.pecas.map(peca => [peca.id, peca]));
    const celulas = achado.celulas.map(ids => ids.map(id => daId.get(id)));
    const centro = peca => [(peca.x1 + peca.x2) / 2, (peca.y1 + peca.y2) / 2];
    const media = lista => [0, 1].map(k => lista.reduce((soma, peca) => soma + centro(peca)[k], 0) / lista.length);
    const [ultima, penultima] = celulas;
    const [m0, m1] = [media(ultima), media(penultima)];
    const d = [m0[0] - m1[0], m0[1] - m1[1]];
    const w = Math.hypot(...d);
    if (w < 0.9) return null;
    const mesma = (p, q) => Pecas.pontas(p).every(([x, y]) => Pecas.pontas(q).some(([a, b]) => Math.hypot(a - x - d[0], b - y - d[1]) < 0.01));
    for (let n = 1; n < celulas.length; n++) {
      if (!celulas[n].every(p => celulas[n - 1].some(q => q.tipo === p.tipo && mesma(p, q)))) return null;
    }
    const [ux, uy] = [d[0] / w, d[1] / w];
    const paraUV = ([x, y]) => [x * ux + y * uy, y * ux - x * uy];
    const paraXY = (u, v) => [u * ux - v * uy, u * uy + v * ux];
    const pontas = ultima.flatMap(peca => Pecas.pontas(peca).map(paraUV));
    const fim = Math.max(...pontas.map(([u]) => u));
    const [vMenor, vMaior] = [Math.min(...pontas.map(([, v]) => v)), Math.max(...pontas.map(([, v]) => v))];
    const [p, q] = Pecas.pontas(bloco).map(paraUV);
    const uDe = peca => Pecas.pontas(peca).map(ponto => paraUV(ponto)[0]);
    const inicio = fim - w;
    const fios = desenho.pecas.filter(peca => peca.tipo === "fio" && uDe(peca).every(u => u > inicio - PERTO && u < fim + PERTO) && uDe(peca).some(u => u > inicio + PERTO));
    const escondidas = new Set([bloco.id, ...desenho.pecas.filter(peca => peca.tipo === "fio" && uDe(peca).every(u => u > fim - PERTO) && uDe(peca).some(u => u > fim + PERTO)).map(peca => peca.id)]);
    // A moldura passa logo depois do componente que fica na divisa.
    const naDivisa = ultima.some(peca => uDe(peca).every(u => Math.abs(u - fim) < PERTO));
    const total = w * RAZAO / (1 - RAZAO);
    const primeira = fim - w * celulas.length;
    return {
      celulas, w, fim, inicio, total, primeira, vMenor, vMaior, meio: (p[1] + q[1]) / 2, folga: naDivisa ? 0.45 : -0.45,
      paraUV, paraXY, dir: [ux, uy], modelo: [...ultima, ...fios], escondidas,
      daPrimeira: new Set(desenho.pecas.filter(peca => uDe(peca).every(u => u < primeira + w + PERTO)).map(peca => peca.id))
    };
  }
  // Caixa com tudo, para enquadrar.
  function limites(geo, desenho) {
    const base = Pecas.limites(desenho);
    const pontos = [geo.paraXY(geo.fim + geo.total, geo.meio), geo.paraXY(geo.primeira, geo.vMaior + 2.6), geo.paraXY(geo.primeira, geo.vMenor - 1.6)];
    return { x0: Math.min(base.x0, ...pontos.map(p => p[0])), x1: Math.max(...pontos.map(p => p[0]), base.x0 + 1), y0: Math.min(base.y0, ...pontos.map(p => p[1])), y1: Math.max(base.y1, ...pontos.map(p => p[1])) };
  }

  // Lugar de um ponto da última célula na n-ésima célula depois dela.
  function levar(geo, n, ponto) {
    const [u, v] = geo.paraUV(ponto);
    const inicio = geo.total * (1 - RAZAO ** n);
    const largura = geo.total * RAZAO ** n * (1 - RAZAO);
    const longe = inicio + (u - geo.inicio) / geo.w * largura;
    return geo.paraXY(geo.fim + longe, geo.meio + (v - geo.meio) * (1 - longe / geo.total));
  }

  // passado: segundos desde que o selo foi ligado (Infinity: tudo pronto). k: a razão entre uma célula e a anterior.
  // resto: o texto do X que se repete, ou null para não desenhar as molduras.
  function desenhar(g, vista, geo, passado, { k = 1, explicar = true, vale = "X", rotulo }) {
    const quantas = 11;
    for (let n = quantas - 1; n >= 0; n--) {
      const nasce = suave((passado - n * 0.12) / 0.3);
      if (nasce <= 0) continue;
      const escala = vista.escala * RAZAO ** (n + 0.4);
      g.globalAlpha = nasce * Math.max(0.12, 0.82 * RAZAO ** (n * 0.75));
      const letras = [];
      for (const peca of geo.modelo) {
        const [p, q] = Pecas.pontas(peca).map(ponto => vista.paraTela(...levar(geo, n, ponto)));
        const m = D.componente(g, escala * 30 < 3.5 ? "fio" : peca.tipo, p, q, escala, { s: peca.s, largura: Math.max(0.8, 2.2 * RAZAO ** (n * 0.4)) });
        if (peca.tipo !== "fio" && n < 2 && escala > 0.42) letras.push([m, peca]);
      }
      const pontas = new Map();
      for (const peca of geo.modelo) for (const ponto of Pecas.pontas(peca)) pontas.set(String(ponto), [(pontas.get(String(ponto))?.[0] || 0) + 1, ponto]);
      for (const [vezes, ponto] of pontas.values()) {
        const [u] = geo.paraUV(ponto);
        if (vezes > 1 && u > geo.fim - PERTO) D.disco(g, ...vista.paraTela(...levar(geo, n, ponto)), Math.max(1, 4.5 * escala), D.BRANCO);
      }
      for (const [m, peca] of letras) D.rotulo(g, m, escala, [rotulo(peca, k ** (n + 1))], { cor: D.SUAVE, tamanho: 13 * Math.max(0.75, escala) });
    }
    g.globalAlpha = 1;
    const [hx, hy] = vista.paraTela(...geo.paraXY(geo.fim + geo.total, geo.meio));
    const simbolo = new Path2D(Simbolos.semFim[0].d);
    g.save();
    g.translate(hx + 8, hy);
    g.scale(1.45 * vista.escala, 1.45 * vista.escala);
    g.strokeStyle = D.LARANJA;
    g.lineWidth = 2;
    g.stroke(simbolo);
    g.restore();
    if (explicar) molduras(g, vista, geo, vale);
  }
  function molduras(g, vista, geo, vale) {
    const canto = (u, v) => vista.paraTela(...geo.paraXY(u, v));
    const total = geo.celulas.length;
    for (let n = 0; n < total; n++) {
      const [de, ate] = [geo.primeira + n * geo.w + geo.folga + 0.06, geo.primeira + (n + 1) * geo.w + geo.folga - 0.06];
      const [cima, baixo] = [geo.vMenor - 0.95, geo.vMaior + 0.75];
      g.globalAlpha = n ? Math.max(0.3, 0.62 - 0.14 * n) : 1;
      D.traco(g, [canto(de, cima), canto(ate, cima), canto(ate, baixo), canto(de, baixo), canto(de, cima)], D.LARANJA, 2, [7, 6]);
      g.globalAlpha = 1;
      if (!n) {
        const [x, y] = canto((de + ate) / 2, cima);
        D.letra(g, "célula", x, y - 13, { cor: D.LARANJA, tamanho: 14 });
      }
    }
    const [de, ate] = [geo.primeira + geo.w + geo.folga + 0.1, geo.fim + geo.total];
    const v = geo.vMaior + 1.55;
    D.traco(g, [canto(de, v - 0.18), canto(de, v), canto(ate, v), canto(ate, v - 0.18)], D.BRANCO, 1.6);
    const [x, y] = canto((de + ate) / 2, v);
    D.letra(g, `daqui para a direita, a rede ainda vale ${vale}`, x, y + 16, { tamanho: 14 });
  }

  return { geometria, limites, desenhar };
})();

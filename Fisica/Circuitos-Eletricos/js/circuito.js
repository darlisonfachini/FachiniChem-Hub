// O circuito da bancada na tela, e o que há sob o ponteiro.
const Circuito = (() => {
  const D = Desenho;

  // Texto ao lado do símbolo.
  function valorEscrito(peca, letras = null) {
    const { valor: tipo } = Pecas.TIPOS[peca.tipo];
    if (!tipo) return "";
    const texto = letras && peca.valor.letra ? Valores.curto(Valores.numero(peca.valor, letras), Valores.UNIDADE[tipo], 4) : Valores.rotuloDe(peca.valor, tipo);
    return peca.tipo === "CA" ? `${texto}, ${Valores.curto(Number(peca.frequencia), "Hz", 4)}` : texto;
  }

  // estilo(peca) → { cor, corFim, corMeio, apagada, linhas, medida, brilho, carga, esconde }
  function desenhar(g, app, estilo = () => ({}), { semTerminais = false, corDoPonto = null } = {}) {
    const { vista, desenho, lida } = app;
    const saltos = app.saltos;
    const errados = new Map(lida.erros.filter(erro => erro.id).map(erro => [erro.id, erro]));
    const rotulos = [];
    for (const peca of desenho.pecas) {
      const feitio = estilo(peca) || {};
      if (feitio.esconde) continue;
      const [p, q] = [vista.paraTela(peca.x1, peca.y1), vista.paraTela(peca.x2, peca.y2)];
      const escolhida = peca.id === app.escolhida || peca.id === app.sobre?.peca?.id;
      let cor = feitio.cor || D.BRANCO;
      let corFim = feitio.corFim || cor;
      if (escolhida && !feitio.corFim) cor = corFim = D.LARANJA;
      if (errados.has(peca.id)) cor = corFim = D.ERRO;
      g.globalAlpha = feitio.apagada ?? 1;
      const m = D.componente(g, peca.tipo, p, q, vista.escala, {
        ...feitio, cor, corFim, s: peca.s, fechada: feitio.fechada ?? peca.fechada, saltos: saltos.get(peca.id), largura: escolhida ? 3 : 2.2
      });
      if (peca.tipo === "V" || peca.tipo === "CA") sinalDeMais(g, m, vista.escala);
      rotulos.push([peca, feitio, m, escolhida]);
      g.globalAlpha = 1;
    }
    pontos(g, app, estilo, corDoPonto);
    // Primeiro os nomes; depois as leituras, onde couberem. A da peça escolhida aparece sempre.
    const ocupados = [];
    const tamanho = 13 * Math.max(0.85, Math.min(1.2, vista.escala));
    for (const [peca, feitio, m, escolhida] of rotulos) {
      g.globalAlpha = feitio.apagada ?? 1;
      const inteiras = feitio.linhas ?? [valorEscrito(peca)].filter(Boolean);
      // Desenho apertado: nome e valor um embaixo do outro nas peças de pé.
      const linhas = vista.px < 24 && Math.abs(m.dir[1]) > 0.7 ? inteiras.flatMap(texto => texto.replace(/^(\S*[₀-₉]) /, "$1|").split(/\||, /)) : inteiras;
      if (linhas.length && linhas[0]) D.rotulo(g, m, vista.escala, linhas, { cor: escolhida ? D.LARANJA : D.SUAVE, tamanho, ocupados });
      g.globalAlpha = 1;
    }
    const comLeitura = rotulos.filter(([, feitio]) => feitio.medida?.length).sort((x, y) => y[3] - x[3]);
    for (const [peca, feitio, m, escolhida] of comLeitura) {
      const meio = 12 * vista.escala;
      const simbolos = rotulos.filter(([outra]) => outra !== peca && outra.tipo !== "fio").map(([, , { c }]) => [c[0] - meio, c[1] - meio, c[0] + meio, c[1] + meio]);
      const quadros = [...ocupados, ...simbolos];
      const antes = quadros.length;
      D.rotulo(g, m, vista.escala, feitio.medida, { outro: true, cor: D.LARANJA, tamanho, peso: 600, ocupados: quadros, cede: !escolhida });
      if (quadros.length > antes) ocupados.push(quadros.at(-1));
    }
    if (!semTerminais) terminais(g, app);
    for (const erro of lida.erros) {
      if (!erro.ponto) continue;
      const [x, y] = vista.paraTela(...erro.ponto);
      D.anel(g, x, y, 11, D.ERRO, 2.4, null, [4, 3]);
    }
  }
  function sinalDeMais(g, m, escala) {
    const [x, y] = [m.c[0] - m.dir[0] * 13 * escala + m.n[0] * 13 * escala, m.c[1] - m.dir[1] * 13 * escala + m.n[1] * 13 * escala];
    D.letra(g, "+", x, y, { cor: D.SUAVE, tamanho: 13 * Math.max(0.85, escala), peso: 600, contorno: false });
  }
  function pontos(g, app, estilo, corDoPonto) {
    const { vista, desenho, lida } = app;
    const visiveis = new Set(desenho.pecas.filter(peca => !estilo(peca)?.esconde).flatMap(peca => Pecas.pontas(peca).map(([x, y]) => Ligacoes.chave(x, y))));
    // Todo vértice aparece: cheio onde há ligação, maior onde chegam três ou mais, vazado onde a ponta está solta.
    for (const [ponto, quantas] of lida.pontas) {
      if (!quantas || !visiveis.has(ponto)) continue;
      const [x, y] = ponto.split(",").map(Number);
      const lugar = vista.paraTela(x, y);
      const cor = corDoPonto?.(x, y) || D.BRANCO;
      const raio = quantas > 2 ? Math.max(3.8, 5.8 * vista.escala) : Math.max(3, 4.6 * vista.escala);
      if (quantas === 1) D.anel(g, ...lugar, raio, cor, 1.8, D.FUNDO);
      else {
        D.disco(g, ...lugar, raio + 1.6, D.FUNDO);
        D.anel(g, ...lugar, raio, "rgb(241 240 238 / .7)", 1.2, cor);
      }
    }
  }
  function terminais(g, app, desvios = {}) {
    for (const nome of ["A", "B"]) {
      const terminal = app.desenho[nome];
      if (!terminal) continue;
      const [dx, dy] = desvios[nome] || [0, 0];
      const [x, y] = app.vista.paraTela(terminal.x + dx, terminal.y + dy);
      D.terminal(g, x, y, nome, app.vista.escala);
    }
  }

  // O que se está colocando ou arrastando, em meia transparência, e os pontos da grade perto do ponteiro.
  function previa(g, app) {
    const { vista } = app;
    if (app.acesos) {
      const [cx, cy] = app.acesos;
      for (let x = Math.round(cx) - 3; x <= cx + 3; x++) {
        for (let y = Math.round(cy) - 3; y <= cy + 3; y++) {
          const longe = Math.hypot(x - cx, y - cy);
          // As bolinhas embaixo de uma peça não brilham, mas continuam valendo.
          if (longe > 3 || app.desenho.pecas.some(peca => Pecas.naPonta(peca, x, y) || Ligacoes.noMeio(peca, x, y))) continue;
          g.globalAlpha = 1 - longe / 3.2;
          D.disco(g, ...vista.paraTela(x, y), 1.6 + 2 * (1 - longe / 3), D.LARANJA);
        }
      }
      g.globalAlpha = 1;
    }
    if (!app.previa) return;
    const { peca, terminal, serve } = app.previa;
    g.globalAlpha = 0.55;
    if (peca) D.componente(g, peca.tipo, vista.paraTela(peca.x1, peca.y1), vista.paraTela(peca.x2, peca.y2), vista.escala, { cor: serve ? D.LARANJA : D.ERRO, fechada: peca.fechada });
    if (terminal) D.terminal(g, ...vista.paraTela(terminal.x, terminal.y), terminal.nome, vista.escala);
    g.globalAlpha = 1;
  }
  function cursor(g, app) {
    if (!app.cursor.vivo) return;
    const [x, y] = app.vista.paraTela(app.cursor.x, app.cursor.y);
    D.anel(g, x, y, 9, D.LARANJA, 2);
    D.traco(g, [[x - 14, y], [x + 14, y]], D.LARANJA, 1.2);
    D.traco(g, [[x, y - 14], [x, y + 14]], D.LARANJA, 1.2);
  }

  // Distância de um ponto a um segmento, e em que parte dele.
  function aoSegmento(px, py, [ax, ay], [bx, by]) {
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    return { t, d: Math.hypot(px - ax - t * dx, py - ay - t * dy) };
  }
  const naTela = (app, peca) => [app.vista.paraTela(peca.x1, peca.y1), app.vista.paraTela(peca.x2, peca.y2)];
  const centro = (app, peca) => Desenho.medidas(...naTela(app, peca), app.vista.escala, { s: peca.s });

  // { tipo: "ponta" | "no" | "simbolo" | "corpo" | "terminal", peca, ... } ou null. dedo: alvos maiores.
  function sob(app, sx, sy, { dedo = false } = {}) {
    const { vista, desenho } = app;
    const folga = dedo ? 9 : 0;
    const perto = (x, y, raio) => {
      const [a, b] = vista.paraTela(x, y);
      return Math.hypot(a - sx, b - sy) <= raio + folga;
    };
    const escolhida = desenho.pecas.find(peca => peca.id === app.escolhida);
    if (escolhida) {
      const n = Pecas.pontas(escolhida).findIndex(([x, y]) => perto(x, y, 11));
      if (n >= 0) return { tipo: "ponta", peca: escolhida, ponta: n + 1 };
    }
    let melhor = null;
    for (const peca of [...desenho.pecas].reverse()) {
      if (peca.tipo === "fio") continue;
      const { c } = centro(app, peca);
      const d = Math.hypot(c[0] - sx, c[1] - sy);
      if (d <= Math.max(13, 21 * vista.escala) + folga && (!melhor || d < melhor.d)) melhor = { d, tipo: "simbolo", peca };
    }
    if (melhor) return melhor;
    for (const peca of desenho.pecas) {
      const ponto = Pecas.pontas(peca).find(([x, y]) => perto(x, y, 11));
      if (ponto) return { tipo: "no", x: ponto[0], y: ponto[1] };
    }
    for (const nome of ["A", "B"]) if (desenho[nome] && perto(desenho[nome].x, desenho[nome].y, 15)) return { tipo: "no", x: desenho[nome].x, y: desenho[nome].y };
    for (const peca of desenho.pecas) {
      const { d } = aoSegmento(sx, sy, ...naTela(app, peca));
      if (d <= 8 + folga && (!melhor || d < melhor.d)) melhor = { d, tipo: "corpo", peca };
    }
    return melhor;
  }

  return { valorEscrito, desenhar, terminais, previa, cursor, sob, centro, aoSegmento, naTela };
})();

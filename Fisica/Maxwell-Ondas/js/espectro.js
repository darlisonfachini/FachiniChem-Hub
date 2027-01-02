// A régua do espectro: do rádio aos raios gama, em escala logarítmica, com o visível em cores e ampliado embaixo.
const Espectro = (() => {
  const D = Desenho;
  const { C } = Calculo;
  const { log10, min, max } = Math;
  const [MENOR, MAIOR] = [1e5, 1e21]; // Hz
  const [VERMELHO, VIOLETA] = [750e-9, 380e-9]; // m
  // Os limites entre as faixas são convenções, e mudam um pouco de livro para livro.
  const FAIXAS = [["rádio", 1e9], ["micro-ondas", 3e11], ["infravermelho", C / VERMELHO], ["visível", C / VIOLETA], ["ultravioleta", 3e16], ["raios X", 3e19], ["raios gama", Infinity]];
  const MARCAS = [["RMN, 500 MHz", 500e6], ["EPR, 9,5 GHz", 9.5e9], ["C=O, 1700 cm⁻¹", C * 170000], ["Verde, 532 nm", C / 532e-9], ["UV, 254 nm", C / 254e-9], ["Raios X do cobre", C / 1.5406e-10]];
  const faixaDe = f => FAIXAS.find(([, ate]) => f < ate)[0];
  // Uma cor parecida com a que o olho vê. Aproximação em trechos retos.
  function cor(lambda) {
    const nm = lambda * 1e9;
    const pontos = [[380, 110, 0, 160], [440, 40, 30, 255], [490, 0, 220, 255], [510, 0, 230, 60], [580, 255, 235, 0], [645, 255, 30, 0], [750, 140, 0, 0]];
    const n = max(1, pontos.findIndex(([ate]) => nm <= ate));
    const [a, b] = [pontos[n - 1], pontos[n]];
    const t = min(1, max(0, (nm - a[0]) / (b[0] - a[0])));
    return `rgb(${[1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * t)).join(" ")})`;
  }
  const visivel = f => C / f <= VERMELHO && C / f >= VIOLETA;

  // aoMudar(f, fim): enquanto se arrasta e ao soltar.
  function montar(ler, aoMudar) {
    const caixa = Ficha.criar("div", "espectro");
    const tela = Grafico.criar(112, "Régua do espectro. As setas mudam a frequência.");
    const { canvas } = tela;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "slider");
    canvas.setAttribute("aria-valuemin", log10(MENOR));
    canvas.setAttribute("aria-valuemax", log10(MAIOR));
    const marcas = Ficha.criar("div", "marcas");
    const botoes = MARCAS.map(([nome, f]) => [Ficha.botao(nome, () => aoMudar(f, true)), f]);
    marcas.append(...botoes.map(([b]) => b));
    caixa.append(canvas, marcas);
    const MARGEM = 12;
    const largura = () => canvas.clientWidth - 2 * MARGEM;
    const X = f => MARGEM + largura() * log10(f / MENOR) / log10(MAIOR / MENOR);
    const embaixo = () => { const meio = X(C / 550e-9); const w = min(largura() * 0.62, 420); return { x: min(MARGEM + largura() - w, max(MARGEM, meio - w / 2)), w }; };
    let qual = "cima";
    function usar(evento, fim) {
      const { left, top } = canvas.getBoundingClientRect();
      const x = evento.clientX - left;
      if (evento.type === "pointerdown") {
        const { x: a, w } = embaixo();
        qual = evento.clientY - top > 76 && x > a - 6 && x < a + w + 6 ? "baixo" : "cima";
      }
      if (qual === "baixo") {
        const { x: a, w } = embaixo();
        const parte = min(1, max(0, (x - a) / w));
        return aoMudar(Number((C / (VERMELHO + (VIOLETA - VERMELHO) * parte)).toPrecision(5)), fim);
      }
      const parte = min(1, max(0, (x - MARGEM) / largura()));
      return aoMudar(Number((MENOR * (MAIOR / MENOR) ** parte).toPrecision(3)), fim);
    }
    canvas.addEventListener("pointerdown", evento => { canvas.setPointerCapture(evento.pointerId); usar(evento, false); });
    canvas.addEventListener("pointermove", evento => { if (canvas.hasPointerCapture(evento.pointerId)) usar(evento, false); });
    canvas.addEventListener("pointerup", evento => usar(evento, true));
    canvas.addEventListener("keydown", evento => {
      const passo = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 10, PageDown: -10 }[evento.key];
      if (!passo) return;
      evento.preventDefault();
      evento.stopPropagation();
      // No visível, passos menores, para passar pelas cores.
      aoMudar(Number(min(MAIOR, max(MENOR, ler() * 10 ** (passo * (visivel(ler()) ? 0.02 : 0.1)))).toPrecision(4)), true);
    });
    function pintar() {
      const f = ler();
      canvas.setAttribute("aria-valuenow", log10(f).toFixed(2));
      canvas.setAttribute("aria-valuetext", `${Comum.u(f, "Hz", 3)}, ${faixaDe(f)}`);
      for (const [b, dela] of botoes) b.setAttribute("aria-pressed", String(Math.abs(f / dela - 1) < 1e-3));
      tela.pintar((g, w) => {
        let de = MENOR;
        FAIXAS.forEach(([nome, limite], n) => {
          const ate = min(limite, MAIOR);
          const [a, b] = [X(de), X(ate)];
          if (nome !== "visível") {
            g.fillStyle = n % 2 ? "#23211f" : "#191816";
            g.fillRect(a, 26, b - a, 24);
          }
          const curto = { "micro-ondas": "micro", infravermelho: "IV", ultravioleta: "UV", "raios gama": "gama", "raios X": "X" }[nome];
          g.font = '500 12px "IBM Plex Sans", sans-serif';
          const texto = g.measureText(nome).width < b - a - 6 ? nome : curto;
          if (texto && nome !== "visível") D.letra(g, texto, (a + b) / 2, 38, { cor: faixaDe(f) === nome ? D.LARANJA : D.SUAVE, tamanho: 12, contorno: false });
          de = ate;
        });
        for (let x = X(C / VERMELHO); x < X(C / VIOLETA); x++) {
          g.fillStyle = cor(C / (MENOR * (MAIOR / MENOR) ** ((x - MARGEM) / largura())));
          g.fillRect(x, 26, 1.6, 24);
        }
        const { x: a, w: largo } = embaixo();
        g.strokeStyle = "rgb(241 240 238 / .3)";
        g.lineWidth = 1;
        for (const [cima, baixo] of [[X(C / VERMELHO), a], [X(C / VIOLETA), a + largo]]) {
          g.beginPath();
          g.moveTo(cima, 50);
          g.lineTo(baixo, 80);
          g.stroke();
        }
        for (let k = 0; k < largo; k++) {
          g.fillStyle = cor(VERMELHO + (VIOLETA - VERMELHO) * k / largo);
          g.fillRect(a + k, 80, 1.6, 14);
        }
        for (const nm of [700, 600, 500, 400]) D.letra(g, `${nm} nm`, a + largo * (nm * 1e-9 - VERMELHO) / (VIOLETA - VERMELHO), 104, { cor: D.SUAVE, tamanho: 11, contorno: false });
        for (const [, dela] of MARCAS) D.traco(g, [[X(dela), 20], [X(dela), 26]], D.BRANCO, 2);
        const x = X(f);
        D.traco(g, [[x, 20], [x, 54]], D.LARANJA, 3);
        D.disco(g, x, 19, 5.5, D.LARANJA);
        if (visivel(f)) {
          const v = a + largo * (C / f - VERMELHO) / (VIOLETA - VERMELHO);
          D.traco(g, [[v, 76], [v, 97]], D.BRANCO, 3);
        }
        const texto = Comum.u(f, "Hz", 3);
        D.letra(g, texto, min(w - 50, max(50, x)), 7, { cor: D.LARANJA, tamanho: 12.5, peso: 600 });
      });
    }
    return { caixa, pintar };
  }
  return { MENOR, MAIOR, MARCAS, faixaDe, cor, visivel, montar };
})();

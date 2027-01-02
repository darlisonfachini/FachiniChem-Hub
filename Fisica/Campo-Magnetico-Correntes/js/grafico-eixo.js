// O gráfico embaixo do palco: B ao longo do eixo do objeto escolhido. O ponto é a sonda, e se arrasta.
const GraficoEixo = (() => {
  const D = Desenho;
  const { criar } = Ficha;
  const { u, metros, limita } = Comum;
  const { soma, vezes, escalar } = Vetores;
  const { max, abs } = Math;

  // Os lados "para fora" e "em volta" no meio do vão entre duas voltas do toroide.
  function entreVoltas(o) {
    const [u, v] = Calculo.base(o.eixo);
    const fi = Math.PI / o.N;
    return [soma(vezes(u, Math.cos(fi)), vezes(v, Math.sin(fi))), soma(vezes(u, -Math.sin(fi)), vezes(v, Math.cos(fi)))];
  }
  // A linha do gráfico: um ponto s (m) vira um lugar no espaço, e o valor é a componente de B no sentido mostrado.
  function linhaDe(o) {
    const [lado, v, w] = Calculo.base(o.eixo);
    if (o.tipo === "fio") return { de: 0.012 * o.L, ate: 0.5 * o.L, em: s => soma(o.c, vezes(lado, s)), sentido: v, nome: "B em volta do fio", eixo: "distância", ideal: null };
    if (o.tipo === "toroide") {
      // Entre duas voltas, para o gráfico não furar o fio.
      const [e1, e2] = entreVoltas(o);
      return { de: 0, ate: (o.R + o.r) * 1.35, em: s => soma(o.c, vezes(e1, s)), sentido: e2, nome: "B em volta do eixo", eixo: "distância ao eixo", ideal: null };
    }
    const meia = { espira: 3 * o.R, quadrada: 1.5 * o.lado, helmholtz: 2 * o.R, solenoide: 0.55 * o.L + 4 * o.R }[o.tipo];
    return { de: -meia, ate: meia, em: s => soma(o.c, vezes(w, s)), sentido: w, nome: "B no eixo", eixo: "z", ideal: o.tipo === "solenoide" ? Calculo.solenoideIdeal(o) : null };
  }
  function montar({ aoArrastar, aoSoltar }) {
    const caixa = criar("div");
    const tela = Grafico.criar(190, "Campo magnético ao longo do eixo");
    tela.canvas.style.touchAction = "none";
    tela.canvas.style.cursor = "ew-resize";
    caixa.append(tela.canvas);
    let atual = null;
    let X = null;
    let pontos = [];

    function calcular(o, campo) {
      const linha = linhaDe(o);
      const n = 220;
      pontos = Array.from({ length: n + 1 }, (_, k) => {
        const s = linha.de + (linha.ate - linha.de) * k / n;
        return [s, escalar(campo(linha.em(s)), linha.sentido)];
      });
      atual = { o, campo, linha };
      return pontos;
    }
    // A sonda vista do gráfico: a posição dela ao longo da linha.
    function lugarDe(sonda) {
      const { o, linha } = atual;
      const d = soma(sonda, vezes(o.c, -1));
      const [lado, v, w] = Calculo.base(o.eixo);
      return linha.eixo === "z" ? escalar(d, w) : Math.hypot(escalar(d, lado), escalar(d, v));
    }
    function pintar(sonda, trecho) {
      if (!atual) return;
      tela.pintar((g, largura, altura) => {
        const { linha, campo } = atual;
        const area = { x: 58, y: 26, w: largura - 80, h: altura - 66 };
        const valores = pontos.map(([, valor]) => valor);
        const eixoY = Grafico.faixa(linha.ideal ? [...valores, linha.ideal] : valores, 0.14);
        const e = Grafico.eixos(g, area, { de: linha.de < 0 ? linha.de : 0, ate: linha.ate, nome: linha.eixo, unidade: "m" }, { de: eixoY[0], ate: eixoY[1], nome: linha.nome, unidade: "T" });
        X = e;
        if (trecho > 0) {
          const [a, b] = [e.X(-trecho / 2), e.X(trecho / 2)];
          g.fillStyle = "rgb(255 155 113 / .13)";
          g.fillRect(a, area.y, b - a, area.h);
          D.letra(g, `±1% em ${metros(trecho, 2)}`, (a + b) / 2, area.y + area.h * 0.68, { cor: D.LARANJA, tamanho: 13 });
        }
        if (linha.ideal) {
          D.traco(g, [[area.x, e.Y(linha.ideal)], [area.x + area.w, e.Y(linha.ideal)]], D.BRANCO, 1.3, [7, 5]);
          D.letra(g, `infinito: ${u(linha.ideal, "T", 3)}`, area.x + area.w - 4, e.Y(linha.ideal) + (linha.ideal > 0 ? -10 : 12), { lado: "right", tamanho: 12 });
        }
        Grafico.curva(g, area, pontos.map(([s, valor]) => [e.X(s), e.Y(valor)]), Grafico.CURVAS[0]);
        const s = lugarDe(sonda);
        if (s >= linha.de && s <= linha.ate) {
          const valor = limita(escalar(campo(linha.em(s)), linha.sentido), ...eixoY);
          D.traco(g, [[e.X(s), area.y], [e.X(s), area.y + area.h]], D.CINZA, 1, [3, 4]);
          D.anel(g, e.X(s), e.Y(valor), 7, D.LARANJA, 3, D.FUNDO);
        }
      });
    }
    let pega = false;
    const mover = (evento, fim) => {
      if (!pega || !X) return;
      const quadro = tela.canvas.getBoundingClientRect();
      const s = limita(X.Xinverso(evento.clientX - quadro.left), atual.linha.de, atual.linha.ate);
      aoArrastar(atual.linha.em(abs(s) < 0.006 * max(abs(atual.linha.ate), 1e-9) ? 0 : s), fim);
    };
    tela.canvas.addEventListener("pointerdown", evento => {
      if (evento.button) return;
      pega = true;
      tela.canvas.setPointerCapture(evento.pointerId);
      mover(evento);
    });
    tela.canvas.addEventListener("pointermove", mover);
    for (const nome of ["pointerup", "pointercancel"]) tela.canvas.addEventListener(nome, () => {
      if (pega) aoSoltar();
      pega = false;
    });
    return { caixa, calcular, pintar, pontos: () => pontos, linha: () => atual?.linha };
  }
  return { montar, entreVoltas };
})();

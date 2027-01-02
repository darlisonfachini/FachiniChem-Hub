// O osciloscópio embaixo do palco: duas linhas de luz no mesmo tempo, o fluxo em cima e a tensão embaixo.
const Osciloscopio = (() => {
  const D = Desenho;
  const { u, limita } = Comum;
  const { max, min, abs } = Math;

  // aoArrastar(t, fim): a pessoa puxou o cursor. passo(sentido): setas do teclado.
  function criar({ aoArrastar, passo, descricao }) {
    const caixa = Ficha.criar("div");
    const tela = Grafico.criar(206, descricao);
    Object.assign(tela.canvas.style, { touchAction: "none", cursor: "ew-resize" });
    tela.canvas.tabIndex = 0;
    caixa.append(tela.canvas);
    let area = null;
    let vista = { de: 0, ate: 1 };
    // Cada faixa guarda a escala: cresce na hora e volta devagar, para as linhas não tremerem.
    const escalas = new Map();
    function escala(nome, valores, dt) {
      const novo = [min(0, ...valores), max(0, ...valores)];
      const antes = escalas.get(nome);
      if (antes && !Ciclo.parado()) for (const k of [0, 1]) {
        const lado = k ? 1 : -1;
        if (novo[k] * lado < antes[k] * lado) novo[k] = antes[k] + (novo[k] - antes[k]) * (1 - Math.exp(-dt / 1.5));
      }
      escalas.set(nome, novo);
      return novo[0] === novo[1] ? [0, 1] : novo;
    }

    // linhas: [{ nome, unidade, cor, valor: ponto => número, altura }]; pontos com .t; cursor em t; pintada: [t0, t1, linha].
    function pintar({ pontos, de, ate, cursor, linhas, dt = 0, pintada = null, fim = "agora", nota = "" }) {
      vista = { de, ate };
      tela.pintar((g, largura, altura) => {
        const estreito = largura < 480;
        area = { x: estreito ? 52 : 74, w: largura - (estreito ? 62 : 100), y: 12, h: altura - 42 };
        const X = t => area.x + area.w * (t - de) / (ate - de);
        const [letra, fator] = Grafico.prefixo(max(abs(de), abs(ate)));
        for (const t of Grafico.marcas(de, ate, estreito ? 4 : 8)) {
          D.traco(g, [[X(t), area.y], [X(t), area.y + area.h]], "rgb(241 240 238 / .08)", 1);
          D.letra(g, Unidades.paraCampo(abs(t / fator) < 1e-9 ? 0 : t / fator, 4), X(t), altura - 20, { cor: D.SUAVE, tamanho: 11.5, contorno: false });
        }
        D.letra(g, `t (${letra}s)${nota ? `   ${nota}` : ""}`, area.x + area.w, altura - 6, { cor: D.SUAVE, tamanho: 11.5, lado: "right", contorno: false });
        const vistos = pontos.filter(({ t }) => t >= de && t <= ate);
        const cada = area.h / linhas.length;
        linhas.forEach(({ nome, unidade, cor, valor, guia }, n) => {
          const topo = area.y + n * cada + 9;
          const alto = cada - 18;
          const valores = vistos.map(valor);
          const [baixo, cima] = escala(nome, guia ? [...valores, ...vistos.map(guia), ...vistos.map(p => -guia(p))] : valores, dt);
          const Y = v => topo + alto * (cima - v) / (cima - baixo);
          D.traco(g, [[area.x, Y(0)], [area.x + area.w, Y(0)]], "rgb(241 240 238 / .28)", 1);
          D.letra(g, nome, area.x - 12, limita(Y(0), topo + 8, topo + alto - 8), { cor, tamanho: 17, lado: "right", peso: 600, contorno: false });
          const maior = abs(cima) >= abs(baixo) ? cima : baixo;
          if (vistos.length) D.letra(g, u(maior, unidade, 2), area.x + 5, maior > 0 ? topo - 2 : topo + alto + 2, { cor: D.SUAVE, tamanho: 11, lado: "left" });
          if (pintada && pintada.linha === n) {
            const dentro = vistos.filter(({ t }) => t >= pintada.de && t <= pintada.ate);
            if (dentro.length > 1) {
              g.fillStyle = "rgb(255 155 113 / .3)";
              g.beginPath();
              g.moveTo(X(dentro[0].t), Y(0));
              for (const p of dentro) g.lineTo(X(p.t), Y(valor(p)));
              g.lineTo(X(dentro.at(-1).t), Y(0));
              g.fill();
            }
          }
          if (guia) for (const lado of [1, -1]) D.traco(g, ralo(vistos, 400).map(p => [X(p.t), Y(lado * guia(p))]), D.BRANCO, 1.2, [6, 5]);
          D.traco(g, ralo(vistos, 2600, valor).map(p => [X(p.t), Y(valor(p))]), cor, 2.3);
        });
        const x = X(cursor);
        if (x >= area.x - 1 && x <= area.x + area.w + 1) {
          D.traco(g, [[x, area.y - 4], [x, area.y + area.h]], D.BRANCO, 1.3, [5, 4]);
          D.letra(g, fim, x + (x > area.x + area.w - 60 ? -7 : 7), area.y, { cor: D.SUAVE, tamanho: 12, lado: x > area.x + area.w - 60 ? "right" : "left" });
        }
      });
    }
    // Menos pontos, sem perder os picos: de cada grupo ficam o menor e o maior.
    function ralo(lista, quantos, valor) {
      if (lista.length <= quantos) return lista;
      const grupo = Math.ceil(lista.length / quantos * 2);
      const saida = [];
      for (let n = 0; n < lista.length; n += grupo) {
        const parte = lista.slice(n, n + grupo);
        if (!valor) saida.push(parte[0]);
        else {
          let [a, b] = [0, 0];
          parte.forEach((p, k) => {
            if (valor(p) < valor(parte[a])) a = k;
            if (valor(p) > valor(parte[b])) b = k;
          });
          saida.push(...[...new Set([a, b])].sort((p, q) => p - q).map(k => parte[k]));
        }
      }
      if (saida.at(-1) !== lista.at(-1)) saida.push(lista.at(-1));
      return saida;
    }
    let pega = false;
    const mover = (evento, fim = false) => {
      if (!pega || !area) return;
      const quadro = tela.canvas.getBoundingClientRect();
      const parte = limita((evento.clientX - quadro.left - area.x) / area.w, 0, 1);
      aoArrastar(vista.de + parte * (vista.ate - vista.de), fim);
    };
    tela.canvas.addEventListener("pointerdown", evento => {
      if (evento.button) return;
      pega = true;
      tela.canvas.setPointerCapture(evento.pointerId);
      mover(evento);
    });
    tela.canvas.addEventListener("pointermove", evento => mover(evento));
    for (const nome of ["pointerup", "pointercancel"]) tela.canvas.addEventListener(nome, evento => {
      mover(evento, true);
      pega = false;
    });
    tela.canvas.addEventListener("keydown", evento => {
      const lado = { ArrowLeft: -1, ArrowRight: 1 }[evento.key];
      if (!lado) return;
      evento.preventDefault();
      passo(lado * (evento.shiftKey ? 10 : 1));
    });
    return { caixa, pintar, esquecer: () => escalas.clear(), rotular: texto => tela.canvas.setAttribute("aria-label", texto) };
  }
  return { criar };
})();

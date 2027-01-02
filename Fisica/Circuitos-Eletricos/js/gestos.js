// Mouse, dedo e caneta no palco: colocar, mover, escolher, arrastar o fundo e aproximar.
const Gestos = (() => {
  function ligar(app, canvas) {
    const { vista } = app;
    const dedos = new Map();
    let gesto = null;
    let pinca = null;

    const lugar = evento => {
      const caixa = canvas.getBoundingClientRect();
      return [evento.clientX - caixa.left, evento.clientY - caixa.top];
    };
    const mudarCursor = nome => { canvas.style.cursor = nome; };

    function cancelar() {
      if (gesto?.original) app.trocar(gesto.original, { guardar: false });
      gesto = null;
      app.previa = null;
      app.acesos = null;
    }

    canvas.addEventListener("pointerdown", evento => {
      const [x, y] = lugar(evento);
      dedos.set(evento.pointerId, [x, y]);
      canvas.setPointerCapture(evento.pointerId);
      app.cursor.vivo = false;
      if (dedos.size === 2) {
        cancelar();
        const [a, b] = [...dedos.values()];
        pinca = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
        return;
      }
      if (dedos.size > 2) return;
      gesto = comecar(evento, x, y);
      app.pedir();
    });

    function comecar(evento, x, y) {
      const base = { x, y, px: x, py: y, moveu: false, dedo: evento.pointerType === "touch", rodinha: evento.button === 1 };
      if (evento.button === 1 || evento.button === 2 || app.soOlhar()) return { ...base, tipo: "fundo" };
      const ponto = vista.ponto(x, y);
      if (app.caixa === "apagar") {
        apagarSob(x, y, base.dedo);
        return { ...base, tipo: "apagar", original: null };
      }
      if (app.caixa === "terminalA" || app.caixa === "terminalB") {
        app.previa = { terminal: { x: ponto[0], y: ponto[1], nome: app.caixa.at(-1) } };
        return { ...base, tipo: "terminal" };
      }
      if (app.caixa) return { ...base, tipo: "tracar", de: ponto };
      const alvo = Circuito.sob(app, x, y, base);
      if (!alvo) return { ...base, tipo: "fundo" };
      return { ...base, tipo: alvo.tipo, alvo, de: ponto, original: app.desenho };
    }
    // A peça sob o ponteiro, sem contar as pontas: nelas começa uma peça nova.
    function pecaSob(x, y, jeito) {
      const alvo = Circuito.sob(app, x, y, jeito);
      return alvo?.tipo === "simbolo" || alvo?.tipo === "corpo" ? alvo : null;
    }
    // Um clique com uma caixinha em cima de uma peça troca a peça; se já for do mesmo tipo, abre a ficha.
    app.usarSobre = (x, y, jeito) => {
      const alvo = pecaSob(x, y, jeito);
      if (!alvo) return false;
      if (alvo.peca.tipo === app.caixa) app.abrirFicha(alvo.peca.id);
      else app.trocarTipo(alvo.peca.id, app.caixa);
      return true;
    };
    function apagarSob(x, y, dedo) {
      const alvo = Circuito.sob(app, x, y, { dedo });
      if (alvo?.peca) app.apagar(alvo.peca.id);
      else if (alvo) for (const nome of ["A", "B"]) if (app.desenho[nome]?.x === alvo.x && app.desenho[nome]?.y === alvo.y) app.trocar({ ...app.desenho, [nome]: null });
    }

    canvas.addEventListener("pointermove", evento => {
      const [x, y] = lugar(evento);
      if (dedos.has(evento.pointerId)) dedos.set(evento.pointerId, [x, y]);
      if (pinca && dedos.size === 2) {
        const [a, b] = [...dedos.values()];
        const nova = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
        vista.arrastar(nova.x - pinca.x, nova.y - pinca.y);
        if (pinca.d > 5) vista.aproximar(nova.d / pinca.d, nova.x, nova.y);
        pinca = nova;
        app.mudouVista();
        return;
      }
      if (!gesto) return passar(evento, x, y);
      if (!gesto.moveu && Math.hypot(x - gesto.x, y - gesto.y) < (gesto.dedo ? 9 : 4)) return undefined;
      gesto.moveu = true;
      mover(x, y);
      [gesto.px, gesto.py] = [x, y];
      app.pedir();
      return undefined;
    });

    // Sem botão apertado: mostra o que seria pego.
    function passar(evento, x, y) {
      if (evento.pointerType === "touch") return;
      app.passou?.(x, y);
      if (app.soOlhar()) return mudarCursor(app.malha ? "pointer" : "grab");
      if (app.caixa && app.caixa !== "apagar") {
        app.sobre = pecaSob(x, y);
        app.acesos = app.sobre ? null : vista.paraGrade(x, y);
        mudarCursor(app.sobre ? "pointer" : "crosshair");
        app.pedir();
        return undefined;
      }
      const antes = app.sobre?.peca?.id;
      app.sobre = Circuito.sob(app, x, y);
      if (app.sobre?.peca?.id !== antes) app.pedir();
      return mudarCursor(app.caixa === "apagar" ? (app.sobre ? "pointer" : "default") : app.sobre ? (app.sobre.tipo === "no" || app.sobre.tipo === "ponta" ? "move" : "pointer") : "grab");
    }

    function mover(x, y) {
      const { tipo, alvo, original, de } = gesto;
      const ponto = vista.ponto(x, y);
      const [dx, dy] = [ponto[0] - (de?.[0] ?? 0), ponto[1] - (de?.[1] ?? 0)];
      if (tipo === "fundo") {
        vista.arrastar(x - gesto.px, y - gesto.py);
        mudarCursor("grabbing");
        app.mudouVista();
      } else if (tipo === "apagar") {
        apagarSob(x, y, false);
      } else if (tipo === "terminal") {
        app.previa = { terminal: { x: ponto[0], y: ponto[1], nome: app.caixa.at(-1) } };
      } else if (tipo === "tracar") {
        app.sobre = null;
        app.acesos = pecaSob(x, y) ? null : vista.paraGrade(x, y);
        const peca = { tipo: app.caixa, x1: de[0], y1: de[1], x2: ponto[0], y2: ponto[1] };
        app.previa = Pecas.comprimento(peca) ? { peca, serve: app.serve(peca) === "" } : null;
      } else if (tipo === "ponta") {
        const peca = gesto.alvo.ponta === 1 ? { ...alvo.peca, x1: ponto[0], y1: ponto[1] } : { ...alvo.peca, x2: ponto[0], y2: ponto[1] };
        if (Pecas.cabe(peca)) trocarPeca(peca);
      } else if (tipo === "no") {
        const novo = Pecas.moverNo(original, alvo.x, alvo.y, ...ponto);
        if (novo) app.trocar(novo, { guardar: false });
      } else {
        if (tipo === "simbolo" && !gesto.jeito) {
          // Ao longo do próprio traço, só o símbolo anda; para o lado, a peça inteira.
          const { dir, d } = Circuito.centro(app, alvo.peca);
          const [ax, ay] = [x - gesto.x, y - gesto.y];
          const junto = Math.abs(ax * dir[0] + ay * dir[1]);
          gesto.jeito = d > 70 * vista.escala && junto > 1.6 * Math.abs(ax * dir[1] - ay * dir[0]) ? "deslizar" : "mover";
        }
        if (gesto.jeito === "deslizar") {
          const { t } = Circuito.aoSegmento(x, y, ...Circuito.naTela(app, alvo.peca));
          const margem = Math.min(0.5, 31 * vista.escala / Circuito.centro(app, alvo.peca).d);
          // O meio puxa, para dar para voltar a ele.
          trocarPeca({ ...alvo.peca, s: Math.abs(t - 0.5) < 0.03 ? 0.5 : Number(Math.min(1 - margem, Math.max(margem, t)).toFixed(3)) });
        } else trocarPeca(Pecas.mover(alvo.peca, dx, dy));
      }
    }
    const trocarPeca = nova => app.trocar({ ...gesto.original, pecas: gesto.original.pecas.map(peca => (peca.id === nova.id ? nova : peca)) }, { guardar: false });

    function soltar(evento) {
      dedos.delete(evento.pointerId);
      if (pinca) {
        if (!dedos.size) pinca = null;
        return;
      }
      if (!gesto) return;
      const feito = gesto;
      gesto = null;
      const { previa } = app;
      app.previa = null;
      app.acesos = null;
      const [x, y] = lugar(evento);
      if (feito.tipo === "terminal") {
        const [tx, ty] = vista.ponto(x, y);
        app.porTerminal(app.caixa.at(-1), tx, ty);
      } else if (feito.tipo === "tracar") {
        if (previa?.peca) app.colocar(previa.peca);
        else {
          if (!app.usarSobre(feito.x, feito.y, feito)) app.colocar({ tipo: app.caixa, x1: feito.de[0], y1: feito.de[1], x2: feito.de[0] + 3, y2: feito.de[1] });
        }
      } else if (!feito.moveu && feito.rodinha) app.enquadrar();
      else if (!feito.moveu && feito.tipo !== "apagar") {
        if (app.malha) app.clicarNaMalha(x, y);
        else if (feito.alvo?.peca) app.abrirFicha(feito.alvo.peca.id);
        else app.soltarEscolha();
      } else if (feito.moveu && feito.original) app.trocar(app.desenho, { guardar: true });
      app.pedir();
    }
    canvas.addEventListener("pointerup", soltar);
    canvas.addEventListener("pointercancel", evento => {
      dedos.delete(evento.pointerId);
      if (!dedos.size) pinca = null;
      cancelar();
      app.pedir();
    });
    canvas.addEventListener("pointerleave", () => {
      app.sobre = null;
      app.acesos = null;
      app.passou?.(null);
      app.pedir();
    });
    // Sem isto, o toque vira também um clique no que aparecer por baixo, como um campo da ficha.
    canvas.addEventListener("touchend", evento => evento.preventDefault());
    // Sem isto, o clique com a rodinha liga a rolagem automática do navegador.
    canvas.addEventListener("mousedown", evento => { if (evento.button === 1) evento.preventDefault(); });
    canvas.addEventListener("contextmenu", evento => evento.preventDefault());
    canvas.addEventListener("wheel", evento => {
      evento.preventDefault();
      const passo = evento.deltaMode === 1 ? 30 : evento.deltaMode === 2 ? 300 : 1;
      vista.aproximar(Math.exp(-Math.max(-300, Math.min(300, evento.deltaY * passo)) * 0.0015), ...lugar(evento));
      app.mudouVista();
    }, { passive: false });
  }
  return { ligar };
})();

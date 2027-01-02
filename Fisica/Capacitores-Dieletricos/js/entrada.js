// Mouse, dedo, caneta e teclado sobre o palco. Quem sabe o que há em cada lugar é o modo: aqui só se repassa.
const Entrada = (() => {
  function ligar({ app, modo, canvas, ficha, grupos, voltarNoTempo }) {
    // ---- Mouse, dedo e caneta
    let gesto = null;
    const lugarDo = evento => {
      const quadro = canvas.getBoundingClientRect();
      return [evento.clientX - quadro.left, evento.clientY - quadro.top];
    };
    canvas.addEventListener("pointerdown", evento => {
      if (evento.button || gesto) return;
      const [x, y] = lugarDo(evento);
      const dedo = evento.pointerType === "touch";
      const alvo = modo().sob?.(x, y, dedo ? 14 : 0) || null;
      if (!alvo && modo().aoFundo) {
        // Quem gira a cena em 3D é a biblioteca; aqui só se vê se foi um clique.
        gesto = { x, y, alvo: null, moveu: false, qual: evento.pointerId };
        return;
      }
      gesto = { x, y, alvo, moveu: false, dedo, qual: evento.pointerId };
      canvas.setPointerCapture(evento.pointerId);
    });
    canvas.addEventListener("pointermove", evento => {
      const [x, y] = lugarDo(evento);
      if (!gesto) {
        if (evento.pointerType === "touch") return;
        const alvo = modo().sob?.(x, y, 0) || null;
        canvas.style.cursor = alvo ? alvo.cursor || "pointer" : modo().aoFundo ? "grab" : "default";
        if ((alvo?.id ?? null) !== app.sobre) {
          app.sobre = alvo?.id ?? null;
          app.pedir();
        }
        return;
      }
      if (gesto.qual !== evento.pointerId) return;
      if (!gesto.moveu && Math.hypot(x - gesto.x, y - gesto.y) < (gesto.dedo ? 8 : 4)) return;
      gesto.moveu = true;
      gesto.alvo?.mover?.(x, y, x - gesto.x, y - gesto.y);
    });
    function soltar(evento) {
      if (!gesto || gesto.qual !== evento.pointerId) return;
      const { alvo, moveu, dedo } = gesto;
      gesto = null;
      if (moveu) {
        if (alvo) {
          alvo.soltar?.();
          app.guardar();
          app.mostrar();
        }
        return;
      }
      if (alvo?.clicar) alvo.clicar();
      else if (alvo) {
        abriu = Boolean(dedo);
        app.abrirFicha(alvo.ficha || alvo.id);
      } else if (app.ficha) app.fecharFicha();
    }
    canvas.addEventListener("pointerup", soltar);
    canvas.addEventListener("pointercancel", evento => {
      if (gesto?.moveu && gesto.alvo) gesto.alvo.soltar?.();
      if (gesto?.qual === evento.pointerId) gesto = null;
      app.guardar();
      app.mostrar();
    });
    canvas.addEventListener("pointerleave", () => {
      if (gesto || app.sobre === null) return;
      app.sobre = null;
      app.pedir();
    });
    // Sem isto, o toque que abre a ficha cairia também no campo que apareceu sob o dedo.
    let abriu = false;
    canvas.addEventListener("touchend", evento => {
      if (abriu && evento.cancelable) evento.preventDefault();
      abriu = false;
    });

    // ---- Teclado
    canvas.addEventListener("keydown", evento => {
      if (evento.key === "Enter") {
        const [primeiro] = modo().alvos?.() || [];
        if (!primeiro) return;
        evento.preventDefault();
        (primeiro.abrir || (() => app.abrirFicha(primeiro.id, true)))();
      } else modo().tecla?.(evento);
    });
    document.addEventListener("keydown", evento => {
      const digitando = evento.target.closest?.("input:not([type=range]), select, textarea");
      const tecla = evento.key.toLowerCase();
      if ((evento.ctrlKey || evento.metaKey) && !evento.altKey && !digitando && (tecla === "z" || tecla === "y")) {
        evento.preventDefault();
        voltarNoTempo(tecla === "y" || evento.shiftKey ? "refazer" : "desfazer");
        return;
      }
      if (evento.key === "Escape") {
        if (app.ficha) app.fecharFicha(ficha.contains(document.activeElement));
        else modo().escapar?.();
        return;
      }
      if (digitando || evento.ctrlKey || evento.metaKey || evento.altKey) return;
      if (evento.key === "Delete" && app.escolhida !== null && modo().apagar) return void modo().apagar(app.escolhida);
      if (evento.key === " " && modo().espacoTecla && !evento.target.closest?.("button, summary, a")) {
        evento.preventDefault();
        modo().espacoTecla();
        return;
      }
      grupos().flatMap(([, itens]) => itens).find(({ tecla: atalho, presa }) => atalho && atalho.length === 1 && atalho.toLowerCase() === tecla && !presa)?.clicar();
    });
  }
  return { ligar };
})();

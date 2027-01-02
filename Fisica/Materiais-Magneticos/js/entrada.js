// Mouse, dedo, caneta e teclado sobre o palco. Quem sabe o que há em cada lugar é o modo: aqui só se repassa.
const Entrada = (() => {
  function ligar({ app, modo, canvas, ficha, grupos, voltarNoTempo }) {
    // ---- Mouse, dedo e caneta
    let gesto = null;
    const lugarDo = evento => {
      const quadro = canvas.getBoundingClientRect();
      return [evento.clientX - quadro.left, evento.clientY - quadro.top];
    };
    // Sobre o fundo do 3D, arrastar gira a câmera, e a roda ou dois dedos aproximam. modo().camera = { girar, aproximar }.
    const dedos = new Map();
    let abertura = 0;
    const entreDedos = () => {
      const [a, b] = [...dedos.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    canvas.addEventListener("wheel", evento => {
      const camera = modo().camera;
      if (!camera) return;
      evento.preventDefault();
      camera.aproximar(Math.exp(-evento.deltaY / 700));
      app.mexeuCamera();
    }, { passive: false });
    canvas.addEventListener("pointerdown", evento => {
      dedos.set(evento.pointerId, lugarDo(evento));
      if (dedos.size === 2 && modo().camera && gesto && !gesto.alvo) {
        abertura = entreDedos();
        gesto.moveu = true;
        return;
      }
      if (evento.button || gesto) return;
      const [x, y] = lugarDo(evento);
      const dedo = evento.pointerType === "touch";
      const alvo = modo().sob?.(x, y, dedo ? 14 : 0) || null;
      gesto = { x, y, alvo, moveu: false, dedo, qual: evento.pointerId };
      canvas.setPointerCapture(evento.pointerId);
      alvo?.pegar?.();
    });
    canvas.addEventListener("pointermove", evento => {
      const [x, y] = lugarDo(evento);
      if (dedos.has(evento.pointerId)) dedos.set(evento.pointerId, [x, y]);
      if (abertura && dedos.size === 2) {
        const agora = entreDedos();
        modo().camera?.aproximar(agora / (abertura || 1));
        abertura = agora || 1;
        app.mexeuCamera();
        return;
      }
      if (!gesto) {
        if (evento.pointerType === "touch") return;
        const alvo = modo().sob?.(x, y, 0) || null;
        canvas.style.cursor = alvo ? alvo.cursor || "pointer" : modo().camera ? "grab" : "default";
        if ((alvo?.id ?? null) !== app.sobre) {
          app.sobre = alvo?.id ?? null;
          app.pedir();
        }
        return;
      }
      if (gesto.qual !== evento.pointerId) return;
      if (!gesto.moveu && Math.hypot(x - gesto.x, y - gesto.y) < (gesto.dedo ? 8 : 4)) return;
      gesto.moveu = true;
      if (!gesto.alvo && modo().camera) {
        const [antesX, antesY] = gesto.antes || [gesto.x, gesto.y];
        gesto.antes = [x, y];
        modo().camera.girar(x - antesX, y - antesY);
        app.mexeuCamera();
        return;
      }
      gesto.alvo?.mover?.(x, y, x - gesto.x, y - gesto.y);
    });
    const tirarDedo = evento => {
      dedos.delete(evento.pointerId);
      if (dedos.size < 2) abertura = 0;
    };
    function soltar(evento) {
      tirarDedo(evento);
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
      tirarDedo(evento);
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
      const giro = modo().camera && { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[evento.key];
      const zoom = modo().camera && { "+": 1.12, "=": 1.12, "-": 1 / 1.12 }[evento.key];
      if (giro || zoom) {
        evento.preventDefault();
        if (giro) modo().camera.girar(...giro);
        else modo().camera.aproximar(zoom);
        app.mexeuCamera();
        return;
      }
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

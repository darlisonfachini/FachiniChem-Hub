// Os gestos no palco: arrastar a ponta de uma seta, clicar em uma peça, girar e aproximar.
const Gestos = (() => {
  function ligar(canvas, palco, app, exp, aoAndar) {
    let gesto = null;
    const lugarDo = evento => {
      const quadro = canvas.getBoundingClientRect();
      return [evento.clientX - quadro.left, evento.clientY - quadro.top];
    };
    function pertoDe(itens, x, y, folga) {
      let melhor = null;
      for (const item of itens) {
        const [a, b] = palco.paraTela(item.p);
        const d = Math.hypot(a - x, b - y);
        if (d < folga && (!melhor || d < melhor.d)) melhor = { d, item };
      }
      return melhor?.item || null;
    }
    const alcas = () => (exp().erro() ? [] : exp().alcas?.() || []);
    let controles = { enabled: true };
    canvas.addEventListener("pointerdown", evento => {
      if (evento.button) return;
      const [x, y] = lugarDo(evento);
      gesto = { x, y, dedo: evento.pointerType === "touch", alca: pertoDe(alcas(), x, y, evento.pointerType === "touch" ? 30 : 16), moveu: false };
      if (gesto.alca) {
        controles.enabled = false;
        canvas.setPointerCapture(evento.pointerId);
      }
    });
    canvas.addEventListener("pointermove", evento => {
      const [x, y] = lugarDo(evento);
      if (!gesto) {
        canvas.style.cursor = pertoDe(alcas(), x, y, 16) ? "move" : pertoDe(exp().erro() ? [] : exp().alvos(), x, y, 26) ? "pointer" : app.cima ? "default" : "grab";
        return;
      }
      if (!gesto.moveu && Math.hypot(x - gesto.x, y - gesto.y) < 4) return;
      gesto.moveu = true;
      if (gesto.alca) gesto.alca.mover(palco.noPlano(x, y, gesto.alca.p));
    });
    const soltar = () => {
      const feito = gesto;
      gesto = null;
      controles.enabled = true;
      if (!feito) return;
      if (feito.moveu) {
        if (feito.alca) app.trocar({});
        return;
      }
      const alvo = pertoDe(exp().erro() ? [] : exp().alvos(), feito.x, feito.y, feito.dedo ? 34 : 26);
      if (alvo) {
        abriu = feito.dedo;
        app.abrirFicha(alvo.id);
      }
      else if (app.ficha) app.fecharFicha();
    };
    canvas.addEventListener("pointerup", soltar);
    // Sem isto, o toque que abre a ficha cairia também no campo que apareceu sob o dedo.
    let abriu = false;
    canvas.addEventListener("touchend", evento => {
      if (abriu && evento.cancelable) evento.preventDefault();
      abriu = false;
    });
    canvas.addEventListener("pointercancel", () => { gesto = null; controles.enabled = true; });
    controles = palco.ligarControles(aoAndar);
  }
  return { ligar };
})();

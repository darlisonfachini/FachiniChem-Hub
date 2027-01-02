// Chama o desenho só enquanto algo se mexe. Para com a aba escondida ou com o palco fora da tela.
const Ciclo = (() => {
  const parado = () => typeof MOVIMENTO !== "undefined" && MOVIMENTO.reduzido;
  const suave = parte => {
    const t = Math.min(1, Math.max(0, parte));
    return t * t * (3 - 2 * t);
  };

  // desenha(dt, agora) devolve true enquanto quiser outro quadro. dt em segundos.
  function criar(elemento, desenha) {
    let pedido = 0;
    let antes = 0;
    let naTela = true;
    function passo(agora) {
      pedido = 0;
      const dt = antes ? Math.min(0.05, (agora - antes) / 1000) : 0;
      antes = agora;
      if (desenha(dt, agora)) pede();
      else antes = 0;
    }
    function pede() {
      if (!pedido && naTela && !document.hidden) pedido = requestAnimationFrame(passo);
    }
    new IntersectionObserver(entradas => {
      naTela = entradas[entradas.length - 1].isIntersecting;
      if (naTela) pede();
      else antes = 0;
    }).observe(elemento);
    document.addEventListener("visibilitychange", pede);
    addEventListener("movimento", pede);
    return { pede };
  }
  return { criar, parado, suave };
})();

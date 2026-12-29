// Mostra LaTeX pronto na página, só para leitura. Um campo <math-field> por fórmula deixaria a tela lenta com muitos passos.
const Formula = (() => {
  // Única exceção à regra do textContent: o MathLive devolve HTML. O LaTeX vem sempre do motor em Python,
  // que só aceita os nomes da lista dele. Nunca passe aqui um texto digitado.
  function criar(latex, { emBloco = true } = {}) {
    const lugar = document.createElement(emBloco ? "div" : "span");
    lugar.className = "formula";
    // Sem este espaço, as frações de linhas vizinhas de uma matriz se encostam.
    const folgado = latex.includes("\\frac") ? latex.replaceAll(" \\\\ ", " \\\\[0.5em] ") : latex;
    lugar.innerHTML = MathLive.convertLatexToMarkup(folgado, { defaultMode: emBloco ? "math" : "inline-math" });
    lugar.setAttribute("role", "img");
    lugar.setAttribute("aria-label", MathLive.convertLatexToAsciiMath(latex));
    lugar.dataset.latex = latex;
    return lugar;
  }

  return { criar };
})();

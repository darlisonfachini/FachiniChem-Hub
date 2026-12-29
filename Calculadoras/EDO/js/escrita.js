// Do LaTeX do campo para a árvore que motor/leitura.py entende, com as grafias brasileiras.
const Escrita = (() => {
  const NOMES = {
    sen: "\\sin", tg: "\\tan", cotg: "\\cot", cossec: "\\csc",
    arcsen: "\\arcsin", arctg: "\\arctan", arccotg: "\\operatorname{arccot}", arcsec: "\\operatorname{arcsec}",
    arccsc: "\\operatorname{arccsc}", arccossec: "\\operatorname{arccsc}",
    senh: "\\sinh", tgh: "\\tanh",
    arsenh: "\\operatorname{arsinh}", arcosh: "\\operatorname{arcosh}", artgh: "\\operatorname{artanh}",
  };

  // O SymPy escreve \ln{\left(x\right)}^{2}. Com as chaves, o leitor entende ln(x²) no lugar de (ln x)².
  function tirarChavesDoArgumento(latex) {
    const inicio = /(\\operatorname\{[a-z]+\}|\\(?!frac|sqrt|text|mathrm|left|right)[a-z]+)((?:[_^]\{[^{}]*\})?)\{(?=\\left\()/;
    for (let achado = inicio.exec(latex); achado; achado = inicio.exec(latex)) {
      const abre = achado.index + achado[0].length - 1;
      let fundo = 0;
      let fecha = abre;
      for (; fecha < latex.length; fecha += 1) {
        if (latex[fecha] === "{") fundo += 1;
        if (latex[fecha] === "}" && --fundo === 0) break;
      }
      latex = latex.slice(0, abre) + latex.slice(abre + 1, fecha) + latex.slice(fecha + 1);
    }
    return latex;
  }

  // Nas EDOs, um ou dois pontos em cima da letra são derivadas no tempo: \\ddot{x} é x''.
  function pontosParaLinhas(latex) {
    return latex.replace(/\\(d{1,3})ot\s*(?:\{\s*([A-Za-z])\s*\}|([A-Za-z]))/g,
      (tudo, pontos, comChaves, sem) => (comChaves || sem) + "'".repeat(pontos.length) + " ");
  }

  function normalizar(latex) {
    return pontosParaLinhas(tirarChavesDoArgumento(latex))
      .replace(/\\[,;:!]/g, " ")
      .replace(/\\left(?:\[|\\lbrack)/g, "(")
      .replace(/\\right(?:\]|\\rbrack)/g, ")")
      .replace(/\\varepsilon(?![a-z])/g, "\\epsilon")
      .replace(/\\operatorname\{\\mathrm\{([a-z]+)\}\}/g, "\\operatorname{$1}")
      .replace(/\\mathrm\{d\}|\\mathrm d(?![a-z])/g, "d ")
      .replace(/\\mathrm d(?=[a-z])/g, "d ")
      .replace(/\\(?:operatorname|mathrm|text)\{([a-z]+)\}/g, (tudo, nome) => NOMES[nome] ? `${NOMES[nome]} ` : tudo)
      .replace(/(\d)\{,\}(\d)/g, "$1.$2")
      .replace(/(\d),(\d)/g, "$1.$2")
      .replace(/\\differentialD(?![A-Za-z])/g, "d ")
      .replace(/\\exponentialE/g, "e")
      .replace(/\\imaginaryI/g, "i")
      .replace(/\\(?:left|right)(?=[()[\]|])/g, "");
  }

  // Atalhos: a pessoa digita "sen" e o campo já mostra a função. Os do MathLive para int e log pedem partes que podem faltar.
  function prepararCampo(campo) {
    const funcoes = Object.fromEntries(Object.keys(NOMES).map((nome) => [nome, `\\operatorname{${nome}}`]));
    MathfieldElement.decimalSeparator = ",";
    campo.mathVirtualKeyboardPolicy = "manual";
    campo.inlineShortcuts = { ...campo.inlineShortcuts, ...funcoes, int: "\\int", log: "\\log", abs: "|#?|" };
  }

  // Devolve a árvore. Erros de escrita ficam dentro dela e são recusados por leitura.py.
  function arvore(latex) {
    if (/\\placeholder|\\error/.test(latex)) return ["Sequence"];
    const limpo = normalizar(latex);
    if (/\\frac\{\s*(?:d\s*|\\partial\s*)\^\s*(?:\{\s*(?:0|-\d+)\s*\}|0)\s*\}/.test(limpo)) {
      return ["D", "x", ["Set", "x", 0]];
    }
    return Leitor.parse(limpo);
  }

  // Para mostrar: o SymPy escreve \sin; aqui se usa "sen".
  function paraTela(latex) {
    return latex
      .replace(/\\text\{for\}\\:/g, "\\text{se }")
      .replace(/\\text\{otherwise\}/g, "\\text{caso contrário}")
      .replace(/\\wedge(?![a-z])/g, "\\text{ e }")
      .replace(/\\operatorname\{sign\}/g, "\\operatorname{sgn}")
      .replace(/\\operatorname\{asin\}/g, "\\operatorname{arcsen}")
      .replace(/\\operatorname\{acos\}/g, "\\arccos")
      .replace(/\\operatorname\{atan\}/g, "\\operatorname{arctg}")
      .replace(/\\operatorname\{asec\}/g, "\\operatorname{arcsec}")
      .replace(/\\operatorname\{acsc\}/g, "\\operatorname{arccsc}")
      .replace(/\\operatorname\{acot\}/g, "\\operatorname{arccotg}")
      .replace(/\\operatorname\{asinh\}/g, "\\operatorname{arsenh}")
      .replace(/\\operatorname\{acosh\}/g, "\\operatorname{arcosh}")
      .replace(/\\operatorname\{atanh\}/g, "\\operatorname{artgh}")
      .replace(/\\sinh(?![a-z])/g, "\\operatorname{senh}")
      .replace(/\\tanh(?![a-z])/g, "\\operatorname{tgh}")
      .replace(/\\csc(?![a-z])/g, "\\operatorname{cossec}")
      .replace(/\\cot(?![a-z])/g, "\\operatorname{cotg}")
      .replace(/\\sin(?![a-z])/g, "\\operatorname{sen}")
      .replace(/\\tan(?![a-z])/g, "\\operatorname{tg}");
  }

  return { arvore, normalizar, paraTela, prepararCampo };
})();

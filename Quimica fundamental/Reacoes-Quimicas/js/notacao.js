// Lê a escrita do LaTeX e põe índices e cargas no lugar enquanto se digita. Sem tela, a não ser em "ligar".
// O campo continua sendo um campo de texto: os índices são caracteres Unicode, que o cursor, o copiar e o apagar já conhecem.
const Notacao = (() => {
  const SUB = "₀₁₂₃₄₅₆₇₈₉";
  const SOB = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻";
  const NUM_SOB = "⁰¹²³⁴-⁹"; // para usar dentro de [ ]
  const indice = (t) => [...t].map((c) => SUB[c] ?? c).join("");
  const expoente = (t) => [...t].map((c) => SOB["0123456789+-".indexOf(c)] ?? c).join("");
  // A carga pode vir como 4- ou -4. Na tela, o número vem antes do sinal.
  const carga = (t) => expoente(t.replace(/\s/g, "").replace(/^([+-])(\d+)$/, "$2$1"));

  const CARGA = "\\s*(\\d+\\s*[+-]?|[+-]\\s*\\d*)\\s*";
  const TROCAS = [
    [/\\(?:left|right)(?=[()[\]])/g, ""],
    [/\s*\\(?:(?:long)?rightarrow|to|xrightarrow(?:\[[^\]]*\])?\{[^{}]*\})(?![A-Za-z])(\S?)/g, (_, depois) => ` →${depois && " "}${depois}`],
    [/\s*\\rightleftharpoons(?![A-Za-z])(\S?)/g, (_, depois) => ` ⇌${depois && " "}${depois}`],
    [/\s*\\(?:cdot|bullet)(?![A-Za-z])\s?/g, "·"],
    [/\\[,;: ]/g, " "],
    [/\$([^$]*)\$/g, "$1"],
    // Estado: H_2O_{(l)}
    [/_(?:\{\s*\(?(s|l|g|aq)\)?\s*\}|\((s|l|g|aq)\))/g, (_, a, b) => `(${a ?? b})`],
    // Índice: _4, _{4} ou _(4)
    [/_(?:\{\s*(\d+)\s*\}|\(\s*(\d+)\s*\)|(\d))/g, (_, a, b, c) => indice(a ?? b ?? c)],
    // Carga: ^{2-}, ^(-2), ^2- ou {2-}
    [new RegExp(`\\^(?:\\{${CARGA}\\}|\\(${CARGA}\\)|(\\d+[+-]?|[+-]\\d*))`, "g"), (_, a, b, c) => carga(a ?? b ?? c)],
    [/\{\s*(\d*\s*[+-]|[+-]\s*\d+)\s*\}/g, (_, a) => carga(a)],
    // O que é digitado logo depois continua o índice ou a carga.
    [/([₀-₉])(\d+)/g, (_, a, b) => a + indice(b)],
    [new RegExp(`([${NUM_SOB}])(\\d*[+-]|\\d+)(?!>)`, "g"), (_, a, b) => a + expoente(b)],
    [new RegExp(`(?<![${NUM_SOB}])([⁺⁻])([\\d${NUM_SOB}]+)`, "g"), (_, a, b) => expoente(b) + a],
    // Primeiro o índice, depois a carga.
    [new RegExp(`([${NUM_SOB}⁺⁻]+)([₀-₉]+)`, "g"), "$2$1"],
    // Chaves em volta do que já está no lugar, e comandos que só embrulham o texto.
    [new RegExp(`\\{([₀-₉${NUM_SOB}⁺⁻]+)\\}`, "g"), "$1"],
    [/\\(?:ce|text|mathrm|mathsf|mathbf|rm)\s*\{([^{}]*)\}/g, "$1"],
  ];

  function deLatex(texto) {
    let t = texto.replace(/[−–]/g, "-");
    for (let antes = null, voltas = 0; t !== antes && voltas < 8; voltas++) {
      antes = t;
      for (const [de, para] of TROCAS) t = t.replace(de, para);
    }
    return t;
  }

  // O texto como aparece no campo. Lido de novo, dá sempre as mesmas substâncias que o digitado.
  // Um + ou - no fim ainda pode ser "mais" ou o começo da seta: só vira carga quando "fim" diz que a digitação acabou.
  function formatar(texto, fim = false) {
    const comIndices = deLatex(texto).replace(/[^\s+=<>→⟶⇌⇄]+/g, (termo) => (/^[\d.,/]*[([{]*[A-Z]/.test(termo)
      ? termo.replace(/([A-Za-z)\]])(\d+)/g, (_, a, n) => a + indice(n)) : termo));
    const acabou = fim ? "|\\s*$" : "";
    const sinal = new RegExp(`([^\\s+=<>→⟶⇌⇄-]*[A-Za-z)\\]₀-₉])(?:(-)(?=[\\s+=→⟶⇌⇄(]${acabou})|(\\+)(?=\\s*(?:[+=<→⟶⇌⇄]|-+>|\\((?:s|l|g|aq)\\))${acabou}))`, "g");
    return comIndices.replace(sinal, (tudo, corpo, menos, mais) => {
      const coeficiente = Formulas.COEFICIENTE.exec(corpo)?.[0] ?? "";
      const formula = corpo.slice(coeficiente.length);
      if (mais && Formulas.ehMolecula(formula)) return tudo;
      try {
        return coeficiente + Formulas.unicode(Formulas.ler(formula + (menos ?? mais)));
      } catch { return tudo; }
    });
  }

  // Troca só o trecho que mudou, para o cursor e o desfazer (Ctrl+Z) continuarem valendo.
  let trocando = false;
  function escrever(campo, novo) {
    const velho = campo.value;
    if (novo === velho) return;
    if (document.activeElement !== campo) { campo.value = novo; return; }
    const cursor = campo.selectionEnd;
    let a = 0, z = 0;
    const menor = Math.min(velho.length, novo.length);
    while (a < menor && velho[a] === novo[a]) a++;
    while (z < menor - a && velho.at(-1 - z) === novo.at(-1 - z)) z++;
    const depois = velho.length - cursor;
    trocando = true;
    campo.setSelectionRange(a, velho.length - z);
    const trecho = novo.slice(a, novo.length - z);
    document.execCommand(trecho ? "insertText" : "delete", false, trecho);
    trocando = false;
    if (campo.value !== novo) campo.value = novo;
    const lugar = depois <= z ? novo.length - depois : Math.min(formatar(velho.slice(0, cursor)).length, novo.length);
    campo.setSelectionRange(lugar, lugar);
  }

  // Precisa ser o primeiro a ouvir o campo: os outros já recebem o texto formatado.
  function ligar(campo) {
    campo.addEventListener("input", (e) => {
      if (trocando) return e.stopImmediatePropagation();
      if (e.isComposing || /^(delete|history)/.test(e.inputType ?? "")) return;
      escrever(campo, formatar(campo.value));
    });
    campo.addEventListener("compositionend", () => {
      escrever(campo, formatar(campo.value));
      campo.dispatchEvent(new Event("input"));
    });
    campo.addEventListener("change", () => escrever(campo, formatar(campo.value, true)));
  }

  return { deLatex, formatar, escrever, ligar };
})();

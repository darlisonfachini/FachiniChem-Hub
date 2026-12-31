// Lê uma equação química escrita à mão, com índices ₂, em LaTeX ou em \ce{...}. Sem tela.
const Equacao = (() => {
  const INTEIRAS = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅙": "1/6", "⅛": "1/8" };
  const SETA = /<=>|<->|<-->|⇌|⇄|↔|⟷|⟶|→|⇒|-{1,2}>|={1,2}>|=/g;
  const FASES = { s: "s", l: "l", g: "g", v: "g" }; // (v), de vapor, vale como (g)

  // Lei-Hess/js/calculo.js liga esta opção. Desligada, espécies em água e íons são recusados.
  const opcoes = { agua: false };

  // Deixa a equação em uma escrita só: H2O(l), 1/2, -> e +.
  function normalizar(texto) {
    return texto
      .replace(/\\x(?:right|leftright|rightleft)(?:arrow|harpoons)\s*(?:\[[^\]]*\])?\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, " -> ")
      .replace(/\\(?:(?:long)?(?:right|leftright)arrow|to|(?:Long)?[Rr]ightarrow|rightleftharpoons|leftrightharpoons|rightleftarrows|leftrightarrows)(?![A-Za-z])/g, " -> ")
      .replace(/(->|<=>|⇌|→)\s*\[[^\]]*\](?:\[[^\]]*\])?/g, "$1") // condições escritas na seta do mhchem
      .replace(/\\[dt]?frac\s*(\d)\s*(\d)/g, "$1/$2 ")
      .replace(/\\[dt]?frac\s*\{\s*(\d+)\s*\}\s*\{\s*(\d+)\s*\}/g, "$1/$2 ")
      .replace(/\\(?:ce|mathrm|text|textrm|rm|mathit|mathbf|operatorname)(?![A-Za-z])/g, "")
      .replace(/\\(?:cdot|bullet|ast)(?![A-Za-z])/g, "·").replace(/\\times(?![A-Za-z])/g, "×")
      .replace(/\\(?:left|right|displaystyle|big|Big)(?![A-Za-z])/g, "")
      .replace(/\\(?:[,;:! ]|quad(?![a-z]))|~/g, " ")
      .replace(/\\[()[\]]|\$|&/g, "")
      .replace(/\{,\}/g, ",").replace(/_/g, "").replace(/[{}]/g, "")
      .replace(/[₀-₉]/g, digito => "₀₁₂₃₄₅₆₇₈₉".indexOf(digito))
      .replace(/(\d)\s*([½⅓⅔¼¾])/g, (tudo, inteiro, parte) => {
        const [cima, baixo] = INTEIRAS[parte].split("/").map(Number);
        return Number(inteiro) * baixo + cima + "/" + baixo + " ";
      })
      .replace(/[½⅓⅔¼¾⅕⅙⅛]/g, parte => INTEIRAS[parte] + " ")
      .replace(/−/g, "-")
      .replace(/[⁰¹²³⁴-⁹⁺⁻]+/g, sinais => "^" + [...sinais].map(sinal => "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻".indexOf(sinal)).map(n => n < 10 ? n : "+-"[n - 10]).join("")) // SO₄²⁻
      .replace(SETA, " -> ")
      .replace(/(\d)\s*[x×*·]\s*10\s*\^\s*\(?([+-]?\d+)\)?/g, "$1e$2")
      .replace(/\s+/g, " ").trim();
  }

  // Tira a fase e a forma do nome guardado: "SiO2(s, quartzo α)" vira "SiO2".
  const formula = nome => nome.replace(/\((?:s|l|g|aq)(?:, [^()]*)?\)$/, "");

  // Troca a forma escrita pelo nome guardado: C(grafite), C(s,grafite) e C(s) são o mesmo.
  function nomear(texto, fase, forma) {
    const plano = `${texto}(${fase})`;
    if (!forma) return plano;
    const semAcento = palavra => palavra.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
    const padrao = { C: "grafite", S: "rombico", Ca: "alfa", P: "branco", Sn: "branco" }[texto];
    if (fase === "s" && padrao === semAcento(forma)) return plano;
    const conhecida = typeof Catalogo === "undefined" ? null
      : Catalogo.formas(plano).find(item => semAcento(item) === semAcento(forma));
    return `${texto}(${fase}, ${conhecida || forma.trim()})`;
  }

  // Separa a carga de um íon: "SO4^2-" vira ["SO4", "^2-", -2]. Sem ^, só quando não há dúvida: Na+ e NO3-, mas não Ca2+ nem SO42-.
  function carga(especie, texto) {
    const lida = especie.match(/^([^^]*)\^(\d*)([+-])$/) || especie.match(/^([^^]*?)()([+-])$/);
    if (!lida) return [especie, "", 0];
    const [, base, vezes, sinal] = lida;
    const elementos = (base.match(/[A-Z]/g) || []).length;
    if (!especie.includes("^") && (elementos < 2 ? /\d$/ : /\d\d$/).test(base)) {
      throw Error("Escreva a carga do íon depois de ^, como Ca^2+(aq) ou SO4^2-(aq). Confira “" + texto + "”.");
    }
    if (vezes && !Number(vezes)) throw Error("A carga do íon não pode ser zero. Confira “" + texto + "”.");
    const n = Number(vezes || 1);
    return [base, "^" + (n === 1 ? "" : n) + sinal, sinal === "+" ? n : -n];
  }

  // Um termo: coeficiente, fórmula e fase. Devolve { nome, coeficiente (fração), atomos, carga, explicito }.
  function termo(trecho) {
    const texto = trecho.trim();
    if (!texto) throw Error("Há um sinal + ou uma seta sem espécie ao lado.");
    if (/^-/.test(texto)) throw Error("Cada coeficiente deve ser positivo. Confira “" + texto + "”.");
    const partes = texto.match(/^(\(\s*\d+\s*\/\s*\d+\s*\)|\d+\s*\/\s*\d+|(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+)?)?\s*[·×*]?\s*(.*)$/);
    const [, numero, resto] = partes;
    const fim = resto.match(/^(.*?)\s*\(\s*([^()]*?)\s*\)$/);
    const rotulo = fim?.[2] ?? "";
    let especie = resto.replace(/\s+/g, "");
    let fase = null;
    let forma = "";
    const lida = rotulo.match(/^([slgv])(?:\s*,\s*(.+))?$/);
    if (lida) [especie, fase, forma] = [fim[1], FASES[lida[1]], lida[2] || ""];
    else if (rotulo && /^[a-zà-ú][a-zà-úα-ω -]{3,}$/.test(rotulo)) [especie, fase, forma] = [fim[1], "s", rotulo];
    else if (/^aq$/i.test(rotulo)) {
      if (opcoes.agua) [especie, fase] = [fim[1], "aq"];
      else throw Error("Espécies em água, com a fase (aq), não entram nesta página. Use espécies neutras com fase (s), (l) ou (g).");
    }
    especie = especie.replace(/\s*(?:[·*•]|(?<![·*•]\s*\d*)\.)\s*(?=\d*[.,]?\d*\s*[A-Z(])/g, "·").replace(/(·[\d.,]+)\s+/g, "$1").replace(/(·\d+),(?=\d)/g, "$1.").trim();
    let [sinal, cargas] = ["", 0];
    if (/\^|[+-]$/.test(especie)) {
      if (fase !== "aq") throw Error(opcoes.agua ? "Íons só entram em água, com a fase (aq). Confira “" + texto + "”."
        : "Íons não entram nesta página. Use espécies neutras com fase. Confira “" + texto + "”.");
      [especie, sinal, cargas] = carga(especie.replace(/\s/g, ""), texto);
    }
    if (!/^[A-Z([][A-Za-z0-9()[\]·.]*$/.test(especie)) {
      throw Error("Use uma espécie neutra por termo com fase (s), (l) ou (g). Confira “" + texto + "”.");
    }
    const atomos = Formulas.contar(especie, especie);
    if (!Object.values(atomos).every(n => Number.isSafeInteger(2 * n))) throw Error("Índice da espécie grande demais.");
    if (fase === "aq" && especie === "H2O") throw Error("A água é o solvente e não leva a fase (aq). Escreva H2O(l).");
    if (!fase) {
      const fases = typeof Catalogo === "undefined" ? [] : Catalogo.fases(especie);
      const exemplos = (fases.length ? fases : ["g"]).map(letra => `${especie}(${letra})`);
      throw Error(`Falta a fase de ${especie}: escreva ${exemplos.join(" ou ")}` + (fases.length ? "." : ", ou use (s) ou (l)."));
    }
    let coeficiente = Fracoes.um;
    if (numero) {
      const [cima, baixo = "1"] = numero.replace(/[()\s]/g, "").split("/");
      coeficiente = Fracoes.dividir(Fracoes.numero(cima), Fracoes.numero(baixo));
    }
    if (coeficiente.n <= 0n) throw Error("Cada coeficiente deve ser positivo.");
    return { nome: nomear(especie + sinal, fase, forma), coeficiente, atomos, carga: cargas, explicito: Boolean(numero) };
  }

  // Devolve os dois lados, cada um com a lista de termos.
  function ler(texto) {
    if (texto.length > 500) throw Error("Escreva a equação em até 500 caracteres.");
    const lados = normalizar(texto).split("->");
    if (/<-(?!-*>)|←/.test(texto)) throw Error("Escreva a equação da esquerda para a direita, com a seta ->.");
    if (lados.length !== 2 || lados.some(lado => !lado.trim())) {
      throw Error("Escreva a equação com reagentes e produtos separados por uma seta -> ou →.");
    }
    return lados.map(lado => lado.split(/(?<!\d[eE])\+(?!\s*\((?:s|l|g|v|aq)[),])/).map(termo));
  }

  // Lista os elementos, ou a carga, que não fecham. Conta exata, também com 1/3.
  function desequilibrio(lados) {
    const saldo = new Map();
    lados.forEach((lado, indice) => {
      for (const item of lado) for (const [simbolo, total] of Object.entries(item.carga ? { ...item.atomos, "carga elétrica": item.carga } : item.atomos)) {
        const parte = Fracoes.vezes(item.coeficiente, Fracoes.fracao(BigInt(2 * total), 2n));
        saldo.set(simbolo, Fracoes.somar(saldo.get(simbolo) || Fracoes.zero, indice ? parte : Fracoes.negativo(parte)));
      }
    });
    return [...saldo.keys()].filter(simbolo => saldo.get(simbolo).n);
  }

  // Para mostrar: índices embaixo, sem mexer nos números antes de cada fórmula de hidrato nem na forma.
  function bonita(nome) {
    const base = formula(nome);
    const resto = nome.slice(base.length);
    const [atomos, carga = ""] = base.split("^");
    return atomos.replace(/(^|·)(\d+(?:\.\d+)?)|(\d+)/g, (tudo, ponto, vezes, indice) =>
      indice ? [...indice].map(digito => "₀₁₂₃₄₅₆₇₈₉"[digito]).join("") : ponto + vezes.replace(".", ",")) +
      [...carga].map(sinal => "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻"["0123456789+-".indexOf(sinal)]).join("") + resto;
  }
  // O coeficiente como se escreve à mão: 3/2, 1/3 ou 0,125.
  function numero(fracao) {
    const texto = String(fracao);
    const decimal = String(Fracoes.real(fracao));
    return fracao.d > 12n && decimal.length < 12 && !decimal.includes("e") ? decimal.replace(".", ",") : texto;
  }
  const escrever = lados => lados.map(lado => lado.map(({ nome, coeficiente }) =>
    (String(coeficiente) === "1" ? "" : numero(coeficiente) + " ") + bonita(nome)).join(" + ")).join(" → ");
  // Um campo com LaTeX volta em escrita comum. Se não der para ler, fica como estava.
  function reescrever(texto) {
    if (!/[\\_${}^]/.test(texto)) return texto;
    try { return escrever(ler(texto)); } catch { return texto; }
  }
  return { opcoes, escrever, reescrever, numero, ler, normalizar, desequilibrio, formula, bonita };
})();

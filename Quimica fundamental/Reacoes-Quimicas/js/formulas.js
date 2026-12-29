// Lê fórmulas, íons e equações digitadas. Sem tela. As mensagens dos erros vão direto para a pessoa.
const Formulas = (() => {
  const SOBRESCRITOS = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻";
  const SUBSCRITOS = "₀₁₂₃₄₅₆₇₈₉";
  const SETA = /<?[-=]+>|<-+>|[→⟶⇌⇄]|=/g;
  const ESTADO = /\s*\((s|l|g|aq)\)\s*$/;
  const PARES = { "(": ")", "[": "]" };

  const semAcento = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

  // Texto colado: LaTeX, índices e cargas em Unicode viram os sinais do teclado.
  const doTeclado = (t) => Notacao.deLatex(t)
    .replace(/[₀-₉]/g, (c) => SUBSCRITOS.indexOf(c))
    .replace(/[⁰¹²³⁴-⁹⁺⁻]+/g, (c) => "^" + [...c].map((x) => "0123456789+-"[SOBRESCRITOS.indexOf(x)]).join(""));
  // A seta é procurada antes: em "MnO₄⁻->", o sinal do íon não faz parte dela.
  const separarLados = (t) => Notacao.deLatex(t).split(SETA).map(doTeclado);

  function lerCarga(texto, original) {
    const m = /^(\d*)([+-]?)$/.exec(texto) ?? /^([+-])(\d+)$/.exec(texto);
    if (!m || !texto) throw new Error(`Não entendi a carga em "${original}". Escreva como SO4^2- ou SO4{2-}.`);
    const [numero, sinal] = /\d/.test(m[2]) ? [m[2], m[1]] : [m[1], m[2]];
    return Number(numero || 1) * (sinal === "-" ? -1 : 1);
  }

  // Separa a carga do fim da fórmula. Sem ^ nem chaves, o último algarismo pode ser carga ou índice:
  // é carga em Fe3+, em SO42- e depois de colchete, e é índice em MnO4- e NH4+.
  function separarCarga(texto, original) {
    const marcada = /\^?\{([^{}]*)\}$/.exec(texto) ?? /\^([^^{}]*)$/.exec(texto);
    if (marcada) return [texto.slice(0, marcada.index), lerCarga(marcada[1].trim(), original)];
    const solta = /(\d*)([+-])$/.exec(texto);
    if (!solta) return [texto, 0];
    const [, numero, sinal] = solta;
    const antes = texto.slice(0, solta.index);
    if (texto === "N3-") throw new Error('"N3-" pode ser nitreto, N{3-}, ou azida, N3{-}. Escreva a carga entre chaves.');
    const doElemento = /^[A-Z][a-z]?$/.test(antes) && texto !== "I3-";
    const daCarga = doElemento || antes.endsWith("]") || numero.length > 1 ? numero.slice(-1) : "";
    return [antes + numero.slice(0, numero.length - daCarga.length), lerCarga(daCarga + sinal, original)];
  }

  function contar(texto, original) {
    const pilha = [{ atomos: {}, abre: null }];
    const somar = (alvo, atomos, vezes) => {
      for (const [s, n] of Object.entries(atomos)) alvo[s] = (alvo[s] ?? 0) + n * vezes;
    };
    let i = 0;
    const indice = () => {
      const [numero] = /^\d*/.exec(texto.slice(i));
      i += numero.length;
      if (numero && !Number(numero)) throw new Error(`"${original}" tem um índice zero.`);
      return Number(numero || 1);
    };
    while (i < texto.length) {
      const c = texto[i];
      if (/[A-Z]/.test(c)) {
        const simbolo = /^[A-Z][a-z]*/.exec(texto.slice(i))[0];
        if (!Object.hasOwn(ELEMENTOS, simbolo)) throw new Error(`Não conheço o elemento "${simbolo}" em "${original}".`);
        i += simbolo.length;
        somar(pilha.at(-1).atomos, { [simbolo]: 1 }, indice());
      } else if (PARES[c]) {
        pilha.push({ atomos: {}, abre: c });
        i++;
      } else if (c === ")" || c === "]") {
        const grupo = pilha.pop();
        if (PARES[grupo.abre] !== c) throw new Error(`Falta abrir ou fechar um parêntese em "${original}".`);
        if (!Object.keys(grupo.atomos).length) throw new Error(`Há um parêntese vazio em "${original}".`);
        i++;
        somar(pilha.at(-1).atomos, grupo.atomos, indice());
      } else if (/[a-z]/.test(c)) {
        throw new Error(`Não reconheci "${original}". Em fórmulas, a primeira letra de cada elemento é maiúscula.`);
      } else if (c === " ") {
        throw new Error(`Falta um + entre as substâncias em "${original}"?`);
      } else {
        throw new Error(`Não entendi "${c}" em "${original}".`);
      }
    }
    if (pilha.length > 1) throw new Error(`Falta abrir ou fechar um parêntese em "${original}".`);
    return pilha[0].atomos;
  }

  // "formula" fica só com letras, algarismos, parênteses e o ponto do hidrato; a carga vai separada.
  function ler(digitado) {
    const original = digitado.trim();
    let texto = doTeclado(original);
    const estado = ESTADO.exec(texto)?.[1] ?? null;
    texto = texto.replace(ESTADO, "").trim();
    const nome = semAcento(texto);
    if (Object.hasOwn(NOMES, nome)) texto = NOMES[nome];
    texto = texto.replace(/\s*[.*·•]\s*/g, "·").replace(/\s+(?=\d*[+-]$|\^|\{)/, "");
    if (/^(e?\^?-|e\^?\{-\}|\{-\}|e)$/.test(texto)) return { formula: "e", atomos: {}, carga: -1, estado: null };
    const [formula, carga] = separarCarga(texto, original);
    const atomos = {};
    const partes = formula.trim().split("·").map((parte, i) => {
      const [, numero, resto] = i ? /^(\d*)\s*(.*)$/.exec(parte) : [null, "", parte];
      if (i && /^,/.test(resto)) throw new Error(`Use um número inteiro de águas em "${original}". Exemplo: (CaSO4)2.H2O.`);
      if (!resto) throw new Error(`Falta uma parte da fórmula em "${original}".`);
      for (const [s, n] of Object.entries(contar(resto, original))) atomos[s] = (atomos[s] ?? 0) + n * Number(numero || 1);
      return numero + resto;
    });
    return { formula: partes.join("·"), atomos, carga, estado };
  }

  // O + é carga quando está colado na fórmula e depois dele vem outro +, um estado ou o fim do lado.
  // Um ametal com índice não vira íon positivo: em "H2+", o + ainda espera a próxima substância.
  const MOLECULA = /(^|\s)(H|N|O|F|Cl|Br|I|S|P)\d$/;
  function separarTermos(lado) {
    const termos = [""];
    [...lado].forEach((c, i) => {
      const colado = i > 0 && !/[\s+]/.test(lado[i - 1]);
      const resto = lado.slice(i + 1);
      const ehCarga = /(\^\d*|\{[^+}]*)$/.test(termos.at(-1)) || (colado && !MOLECULA.test(termos.at(-1)) && /^\s*($|\+|\((s|l|g|aq)\))/.test(resto));
      if (c !== "+" || ehCarga) termos[termos.length - 1] += c;
      else termos.push("");
    });
    return termos.map((t) => t.trim());
  }

  const COEFICIENTE = /^\d+([.,/]\d+)?\s*(?=[A-Za-zÀ-ÿ([{])/;
  const mesma = (a, b) => a.formula === b.formula && a.carga === b.carga;

  function lerLado(lado) {
    const especies = [];
    for (const termo of separarTermos(lado)) {
      if (!termo) throw new Error("Há um sinal de + sobrando na equação.");
      const especie = ler(termo.replace(COEFICIENTE, ""));
      if (!especies.some((e) => mesma(e, especie))) especies.push(especie);
    }
    return especies;
  }

  // Os coeficientes digitados são ignorados: a conta é refeita. Sem produtos, "produtos" é null.
  function lerEquacao(digitado) {
    const lados = separarLados(digitado);
    if (!digitado.trim()) throw new Error("Escreva uma equação.");
    if (lados.length > 2) throw new Error("A equação deve ter só uma seta ou um sinal de =.");
    if (!lados[0].trim()) throw new Error("Faltam os reagentes, antes da seta.");
    return { reagentes: lerLado(lados[0]), produtos: lados[1]?.trim() ? lerLado(lados[1]) : null };
  }

  function escrever({ formula, carga, estado }, indice, sobrescrito) {
    const numero = Math.abs(carga) > 1 ? Math.abs(carga) : "";
    return formula.replace(/(?<=[A-Za-z)\]])\d+/g, indice)
      + (carga ? sobrescrito(numero + (carga < 0 ? "−" : "+")) : "")
      + (estado ? `(${estado})` : "");
  }
  const html = (especie) => escrever(especie, (n) => `<sub>${n}</sub>`, (c) => `<sup>${c}</sup>`);
  const unicode = (especie) => escrever(especie, (n) => [...n].map((d) => SUBSCRITOS[d]).join(""),
    (c) => [...c].map((x) => SOBRESCRITOS["0123456789+−".indexOf(x)]).join(""));

  const temSeta = (t) => separarLados(t).length > 1;
  const ehMolecula = (t) => MOLECULA.test(doTeclado(t));

  return { ler, lerEquacao, separarTermos, doTeclado, temSeta, ehMolecula, COEFICIENTE, html, unicode, semAcento, mesma };
})();

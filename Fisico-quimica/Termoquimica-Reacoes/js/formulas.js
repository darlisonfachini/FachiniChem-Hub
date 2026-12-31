// Contador adaptado de Reacoes-Quimicas/js/formulas.js.
const Formulas = (() => {
  // Hidratos e sais duplos: cada parte separada por · tem o seu número na frente, como em CuSO4·5H2O.
  function contar(texto, original) {
    const total = {};
    for (const parte of texto.split("·")) {
      const [, vezes, formula] = /^(\d+(?:\.\d+)?)?(.*)$/.exec(parte);
      if (texto.includes("·") && !formula) throw new Error(`Falta uma fórmula ao lado do ponto em "${original}".`);
      for (const [simbolo, n] of Object.entries(contarParte(formula, original))) total[simbolo] = (total[simbolo] ?? 0) + n * (vezes ?? 1);
    }
    return total;
  }

  const PARES = { "(": ")", "[": "]" };
  function contarParte(texto, original) {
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

  return { contar };
})();

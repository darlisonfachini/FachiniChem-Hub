// Tabela de reação: limitante, excesso, massas finais e rendimento. Sem tela. Quantidades em mol e em gramas.
const Tabela = (() => {
  // Aceita vírgula ou ponto decimal. Campo vazio dá null.
  function lerNumero(texto, nome) {
    const t = texto.trim();
    if (!t) return null;
    if (!/^\d*[.,]?\d+(e[+-]?\d+)?$|^\d+[.,]$/i.test(t)) throw new Error(`Não entendi "${t}" em ${nome}. Use só números, com vírgula nas decimais.`);
    return Number(t.replace(",", "."));
  }

  // Quantidade inicial em mol, ou null quando o reagente está em excesso.
  function inicial({ modo, valor, concentracao, pureza }, massaMolar, nome) {
    if (modo === "excesso") return null;
    const v = lerNumero(valor ?? "", nome);
    if (v === null) return null;
    if (modo === "mol") return v;
    if (modo === "volume") {
      const c = lerNumero(concentracao ?? "", `concentração de ${nome}`);
      if (c === null) throw new Error(`Falta a concentração de ${nome}.`);
      return v / 1000 * c;
    }
    const p = lerNumero(pureza ?? "", `pureza de ${nome}`) ?? 100;
    if (p <= 0 || p > 100) throw new Error(`A pureza de ${nome} deve ficar entre 0 e 100%.`);
    if (massaMolar === null) throw new Error(`Não há massa padrão para ${nome}. Use a quantidade em mol.`);
    return v * p / 100 / massaMolar;
  }

  // reacao: { esquerda, direita } com { especie, n }. entradas: { modo: "massa" | "mol" | "volume" | "excesso", valor, concentracao, pureza }, na ordem da esquerda.
  // Volume em mL e concentração em mol/L. Devolve null enquanto nenhum reagente tem quantidade.
  function calcular({ esquerda, direita }, entradas) {
    const nome = ({ especie }) => Formulas.unicode({ ...especie, estado: null });
    const inicios = esquerda.map((t, i) => inicial(entradas[i], Massas.molar(t.especie), nome(t)));
    const avancos = inicios.map((q, i) => (q === null ? Infinity : q / Number(esquerda[i].n)));
    const avanco = Math.min(...avancos);
    if (avanco === Infinity) return null;
    const limita = (i) => avancos[i] - avanco <= avanco * 1e-9;
    const linha = (t, inicio, sinal, limitante) => {
      const massaMolar = Massas.molar(t.especie);
      const variacao = sinal * Number(t.n) * avanco;
      const final = inicio === null ? null : limitante ? 0 : inicio + variacao;
      return { ...t, massaMolar, inicio, variacao, final, massaFinal: final === null || massaMolar === null ? null : final * massaMolar, limitante };
    };
    return {
      avanco,
      reagentes: esquerda.map((t, i) => linha(t, inicios[i], -1, limita(i))),
      produtos: direita.map((t) => linha(t, 0, 1, false)),
      semQuantidade: esquerda.filter((_, i) => inicios[i] === null && entradas[i].modo !== "excesso"),
    };
  }

  // Em %, da massa obtida de um produto. Null quando falta a massa.
  function rendimento(produto, texto) {
    const massa = lerNumero(texto, "massa obtida");
    return massa === null || !produto.massaFinal ? null : massa / produto.massaFinal * 100;
  }

  // Quatro algarismos significativos, com vírgula.
  function escrever(x) {
    if (!x) return "0";
    const m = Math.abs(x);
    if (m >= 1e-3 && m < 1e6) {
      const casas = Math.max(0, 3 - Math.floor(Math.log10(Number(m.toPrecision(4)))));
      return x.toFixed(casas).replace(".", ",").replace("-", "−");
    }
    const [a, e] = x.toExponential(3).split("e");
    const expoente = [...String(Number(e))].map((c) => (c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[c])).join("");
    return `${a.replace(".", ",").replace("-", "−")} × 10${expoente}`;
  }

  return { calcular, rendimento, escrever, lerNumero };
})();

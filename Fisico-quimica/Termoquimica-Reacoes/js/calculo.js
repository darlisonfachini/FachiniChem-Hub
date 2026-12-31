const Calculo = (() => {
  const temperatura = 298.15; // a das tabelas
  const FAIXA = [200, 1000]; // em K. Fora dela, ΔH° e ΔS° constantes não servem
  const constante = 8.314462618;

  // Fases escritas que deixam de ser as estáveis entre 25 °C e T, pela estimativa G = H − TS com os dados da lista.
  function mudancas(lados, T) {
    const livre = (nome, t) => { const { h, s } = Catalogo.buscar(nome); return s === null ? null : h - t * s / 1000; };
    const achadas = new Map();
    for (const { especie } of lados.flat()) {
      if (livre(especie, T) === null) continue;
      const melhor = Catalogo.irmas(especie).filter(outra => livre(outra, T) !== null && livre(outra, T) < livre(especie, T) &&
        livre(outra, temperatura) >= livre(especie, temperatura)).sort((a, b) => livre(a, T) - livre(b, T))[0];
      if (melhor) achadas.set(especie, melhor);
    }
    return [...achadas];
  }
  // Em T diferente de 298,15 K, ΔG° = ΔH° − TΔS°, com ΔH° e ΔS° de 25 °C.
  function resolver(texto, T = temperatura) {
    if (!(T >= FAIXA[0] && T <= FAIXA[1])) throw Object.assign(Error("Use uma temperatura de 200 a 1000 K."), { campo: "temperatura" });
    const tabelada = T === temperatura;
    const lados = Equacao.ler(texto).map(lado => lado.map(item => {
      const especie = Catalogo.achar(item.nome);
      const quantidade = Fracoes.real(item.coeficiente);
      if (!(quantidade >= 1e-6 && quantidade <= 1e6)) throw Error("Use coeficientes de 0,000001 a 1000000.");
      return { especie, quantidade, coeficiente: item.coeficiente, atomos: item.atomos, dados: Catalogo.buscar(especie) };
    }));
    const faltam = Equacao.desequilibrio(lados);
    if (faltam.length) throw Error("Confira o balanceamento de " + faltam.join(", ") + ".");
    // Frações exatas evitam resíduos na subtração, também com coeficientes como 1/3. A tabela tem até quatro casas.
    const somas = lados.map(lado => ["h", "s", "g"].map(chave => lado.reduce((soma, item) =>
      soma && item.dados[chave] !== null && Fracoes.somar(soma, Fracoes.vezes(item.coeficiente,
        Fracoes.fracao(BigInt(Math.round(item.dados[chave] * 10000)), 10000n))), Fracoes.zero)));
    const [h, s, tabela] = somas[1].map((valor, indice) =>
      valor && somas[0][indice] ? Fracoes.real(Fracoes.somar(valor, Fracoes.negativo(somas[0][indice]))) : null);
    // Quem não tem S° ou ΔfG° na lista. Sem eles só dá para calcular ΔH°.
    const semDados = [...new Set(lados.flat().filter(item => item.dados.s === null || (tabelada && item.dados.g === null)).map(item => item.especie))];
    const g = tabelada ? tabela : s === null ? null : Number((h - T * s / 1000).toPrecision(15));
    const comum = { lados, h, s, g, semDados, T, tabelada, mudancas: tabelada ? [] : mudancas(lados, T) };
    if (g === null) return comum;
    const joules = Number((g * 1000).toPrecision(15));
    const ln = -joules / (constante * T) + 0; // + 0 troca −0 por 0
    return { ...comum, joules, ln, log: ln / Math.LN10 };
  }
  // Evita calcular exp(ln K) diretamente quando K ultrapassa a faixa numérica.
  function cientifica(log, algarismos = 4) {
    const expoente = Math.floor(log);
    const mantissa = 10 ** (log - expoente);
    if (mantissa >= 10 - 0.5 / 10 ** (algarismos - 1)) return { mantissa: 1, expoente: expoente + 1 };
    return { mantissa, expoente };
  }
  // O que os números querem dizer, em palavras.
  function leitura({ h, g }) {
    const frases = [Math.abs(h) < 5e-7 ? "Não libera nem absorve calor."
      : h < 0 ? "Exotérmica: libera calor." : "Endotérmica: absorve calor."];
    if (g === null) return frases;
    if (Math.abs(g) < 5e-7) return [...frases, "K é igual a 1: nas condições padrão, a reação já está em equilíbrio."];
    frases.push(g < 0
      ? "K é maior que 1: no equilíbrio, os produtos são favorecidos."
      : "K é menor que 1: no equilíbrio, os reagentes são favorecidos.");
    frases.push(`Com todas as espécies nas condições padrão, a reação é espontânea ${g < 0 ? "no sentido escrito" : "no sentido inverso"}. Com outras pressões, isso pode mudar.`);
    return frases;
  }
  return { resolver, cientifica, leitura, temperatura, constante };
})();

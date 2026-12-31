const Calculo = (() => {
  const combustiveis = Object.keys(Dados).filter(nome => Dados[nome].nome);
  // Os nove de dados.js, os de mais-dados.js e o do usuário, todos na mesma forma.
  const lista = {};
  for (const nome of combustiveis) lista[nome] = { ...Dados[nome], formula:nome };
  for (const [grupo, itens] of Object.entries(MaisCombustiveis)) {
    for (const [nome, formula, fase, m, h, linha] of itens) {
      lista[nome + " (" + fase + ")"] = { nome, formula:formula + "(" + fase + ")", m, h, linha, grupo };
    }
  }
  const PROPRIO = "proprio";

  // Conta os átomos de fórmulas como CO(NH2)2, C_3H_8, \ce{C3H8} e C₃H₈.
  function contar(texto) {
    const limpo = Numeros.limpar(texto).replace(/\\ce\s*/g, "").replace(/[₀-₉]/g, d => "₀₁₂₃₄₅₆₇₈₉".indexOf(d))
      .replace(/[{}_\s]/g, "").replace(/\((?:s|l|g|v)\)$/, "").replace(/\[/g, "(").replace(/\]/g, ")");
    if (!limpo) throw Error("Escreva a fórmula, como C3H8.");
    const pilha = [{ C:0, H:0, O:0, N:0 }];
    let lido = 0;
    for (const [parte, elemento, indice, abre, fecha, vezes] of limpo.matchAll(/([A-Z][a-z]?)(\d*)|(\()|(\))(\d*)/g)) {
      lido += parte.length;
      const atual = pilha.at(-1);
      if (abre) pilha.push({ C:0, H:0, O:0, N:0 });
      else if (fecha) {
        if (pilha.length < 2) throw Error("Confira os parênteses da fórmula.");
        pilha.pop();
        for (const e in atual) pilha.at(-1)[e] += atual[e] * Number(vezes || 1);
      } else {
        if (!(elemento in atual)) throw Error("Use só C, H, O e N. " + elemento + " formaria outros produtos, que esta conta não prevê.");
        atual[elemento] += Number(indice || 1);
      }
    }
    if (lido !== limpo.length) throw Error("Não entendi a fórmula. Escreva como C3H8 ou CO(NH2)2.");
    if (pilha.length > 1) throw Error("Confira os parênteses da fórmula.");
    const total = Object.values(pilha[0]).reduce((soma, n) => soma + n, 0);
    if (!total || total > 10000) throw Error("Confira os índices da fórmula.");
    return { atomos:pilha[0], formula:limpo };
  }
  function definir(nome, formula, fase, entalpia) {
    const lido = contar(formula);
    const h = Numeros.ler(entalpia);
    if (h === null || Math.abs(h) > 1e6) throw Error("Digite ΔfH° em kJ/mol, com o sinal, como −104,39.");
    const m = Object.entries(lido.atomos).reduce((soma, [e, n]) => soma + n * MassasAtomicas[e], 0);
    lista[PROPRIO] = { nome:nome.trim() || "Meu combustível", formula:lido.formula + "(" + fase + ")", m:Number(m.toFixed(4)), h, proprio:true };
    return PROPRIO;
  }
  function quilogramas(texto, unidade) {
    if (!["g","kg"].includes(unidade)) throw Error("Escolha a unidade g ou kg.");
    const valor = Numeros.ler(texto);
    if (valor === null || valor <= 0) throw Error("Digite uma massa positiva, sem a unidade.");
    const massa = valor / (unidade === "g" ? 1000 : 1);
    if (!(massa >= 1e-12 && massa <= 1e12)) throw Error("A massa deve ficar entre 10⁻¹² e 10¹² kg.");
    return massa;
  }
  function resolver(nome, texto, unidade) {
    if (!Object.hasOwn(lista, nome)) throw Error("Selecione um combustível da lista.");
    const massa = quilogramas(texto, unidade);
    const { m, h, formula } = lista[nome];
    // Soma repetições, como os dois grupos de hidrogênio do etanol. Todo o N sai como N₂.
    const { atomos } = contar(formula);
    const carbono = atomos.C;
    const agua = atomos.H / 2;
    const nitrogenio = atomos.N / 2;
    const oxigenio = carbono + agua / 2 - atomos.O / 2;
    if (!(oxigenio > 0)) throw Error("Esta fórmula já tem oxigênio de sobra: ela não consome O₂ e não entra nesta conta.");
    const reagentes = h + oxigenio * Dados["O2(g)"].h;
    const combustao = fase => carbono * Dados["CO2(g)"].h + agua * Dados[fase].h - reagentes;
    const liquida = combustao("H2O(l)");
    const vapor = combustao("H2O(g)");
    const pcs = -liquida / m;
    const pci = -vapor / m;
    if (!(pci > 0)) throw Error("Com este ΔfH° a combustão não libera calor. Confira o valor e o sinal.");
    const co2 = massa * carbono * Dados["CO2(g)"].m / m;
    return { nome, formula, massa, m, h, atomos, carbono, agua, nitrogenio, oxigenio, liquida, vapor,
      pcs, pci, superior:massa * pcs, inferior:massa * pci, co2 };
  }
  function indicador(resultado) {
    return 1000 * resultado.co2 / resultado.inferior;
  }
  // Os nove principais e, se vier, mais um.
  function comparar(outro) {
    return [...new Set([...combustiveis, ...(outro ? [outro] : [])])].map(nome => ({
      nome, valor:indicador(resolver(nome, "1", "kg"))
    })).sort((a,b) => a.valor - b.valor);
  }
  return { combustiveis, lista, PROPRIO, contar, definir, resolver, indicador, comparar };
})();

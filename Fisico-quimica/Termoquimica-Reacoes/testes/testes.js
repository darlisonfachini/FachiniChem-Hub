const Testes = (() => {
  const lista = document.querySelector("ol");
  let falhas = 0;
  function testar(nome, verificar) {
    const linha = document.createElement("li");
    try {
      verificar();
      linha.textContent = "Passou · " + nome;
    } catch (erro) {
      falhas++;
      linha.className = "falha";
      linha.textContent = nome + " · " + erro.message;
    }
    lista.append(linha);
  }
  function perto(valor, esperado, margem = 1e-8) {
    if (!(Math.abs(valor - esperado) <= margem)) throw Error("Esperado " + esperado + ", obtido " + valor);
  }
  const calcular = texto => Calculo.resolver(texto);
  const agua = "2 H2(g) + O2(g) -> 2 H2O(l)";
  // NBS, linhas 15, 27, 41 e 42. S = 2 S(água) − 2 S(hidrogênio) − S(oxigênio).
  for (const [fase, h, s, g, log] of [
    ["l", -571.660, -326.686, -474.258, 83.086407],
    ["g", -483.636, -88.856, -457.144, 80.088164]
  ]) {
    testar("Formação de água (" + fase + ")", () => {
      const resultado = calcular(agua.replace("(l)", "(" + fase + ")"));
      perto(resultado.h, h);
      perto(resultado.s, s);
      perto(resultado.g, g);
      perto(resultado.log, log, 0.0000005);
    });
  }
  testar("Inverter e dobrar", () => {
    const direto = calcular(agua);
    const inverso = calcular("2H₂O(l) → 2H₂(g)+O₂(g)");
    const dobro = calcular("4H2(g)+2O2(g)->4H2O(l)");
    for (const chave of ["h", "s", "g", "log"]) {
      perto(inverso[chave], -direto[chave]);
      perto(dobro[chave], 2 * direto[chave]);
    }
  });
  testar("Meia reação e vírgula", () => perto(calcular("H2(g)+0,5O2(g)->H2O(l)").g, -237.129));
  testar("K extremo", () => perto(calcular("20H2(g)+10O2(g)->20H2O(l)").log, 830.864069, 1e-6));
  testar("Igualdade em todo o catálogo", () => {
    for (const nome of Object.keys(Dados)) perto(calcular(nome + " -> " + nome).log, 0);
  });
  for (const texto of ["", "H2(g)", "H2(g)->", "H2(g)+O2(g)->H2O(l)", "H2->H2", "H+(g)->H+(g)", "Xe(s)->Xe(s)", "0O2(g)->O2(g)", "-2O2(g)->O2(g)", "1e999O2(g)->O2(g)", "2 kg O2(g)->O2(g)", "H2O(aq)->H2O(l)", "H2(g)->H2(g)->H2(g)"]) {
    testar("Recusar " + (texto || "vazio"), () => {
      try {
        calcular(texto);
      } catch (erro) {
        if (erro.constructor === Error) return;
        throw erro;
      }
      throw Error("Entrada aceita");
    });
  }
  testar("K unitário", () => perto(Calculo.cientifica(0).mantissa, 1));
  testar("K da água líquida", () => {
    const valor = Calculo.cientifica(calcular(agua).log);
    perto(valor.expoente, 83);
    perto(valor.mantissa, 1.220132, 0.00001);
  });
  testar("Extremos de coeficiente", () => {
    for (const n of ["0.000001", "1000000", "2 x 10^3"]) perto(calcular(n+"H2(g)->"+n+"H2(g)").g, 0);
  });
  for (const [entrada, esperado] of [
    ["H2(g)+O2(g)->H2O(l)", -571.660],
    ["H2O(l)->H2O(g)", 44.012],
    ["N2(g)+H2(g)->NH3(g)", -92.220],
    ["CH4(g)+O2(g)->CO2(g)+H2O(l)", -890.359],
    ["4H2(g)+2O2(g)->4H2O(l)", -1143.32],
    ["C(s)+O2(g)->CO2(g)", -393.509],
    ["Ca(s)+0,5O2(g)->CaO(s)", -635.09],
    ["S(s)+O2(g)->SO2(g)", -296.83]
  ]) {
    testar("Automático " + entrada, () => {
      const p = Automatico.sugerir(entrada);
      const valor = Calculo.resolver(p.alvo).h;
      if (!(Math.abs(valor - esperado) < 1e-8)) throw Error("Obtido " + valor);
    });
  }
  for (const entrada of ["C(s)+O2(g)->CO(g)+CO2(g)", "3H2(g)+O2(g)->H2O(l)", "H2(g)->O2(g)", "Xe(g)->Xe(l)", "H2+O2->H2O(l)", ""]) {
    testar("Recusar sugestão " + entrada, () => {
      try {
        Automatico.sugerir(entrada);
      } catch (erro) {
        if (erro.constructor === Error) return;
        throw erro;
      }
      throw Error("Aceita indevidamente");
    });
  }

  // ---- Correções da revisão. Valores da conta separada do roteiro, com dados NBS.
  for (const [equacao, h, s, g, log] of [
    ["N2(g) + 3 H2(g) -> 2 NH3(g)", -92.220, -198.762, -32.900, 5.7638],
    ["CH4(g) + 2 O2(g) -> CO2(g) + 2 H2O(l)", -890.359, -242.980, -817.897, 143.2894],
    ["N2O4(g) -> 2 NO2(g)", 57.200, 175.830, 4.730, -0.8287],
    ["H2O(l) -> H2O(g)", 44.012, 118.915, 8.557, -1.4991],
    ["2 AgCl(s) -> 2 Ag(s) + Cl2(g)", 254.136, 115.766, 219.578, -38.4684]
  ]) testar("Conferência " + equacao, () => {
    const r = calcular(equacao);
    perto(r.h, h); perto(r.s, s); perto(r.g, g); perto(r.log, log, 0.00005);
  });
  testar("Fração no manual", () => perto(calcular("H2(g) + 1/2 O2(g) -> H2O(l)").h, -285.83));
  testar("Um terço, sem decimal exato", () => perto(calcular("1/3 N2(g) + H2(g) -> 2/3 NH3(g)").h, -92.22 / 3));
  testar("Um terço de um lado só não fecha", () => {
    try { calcular("0,333333 N2(g) + H2(g) -> 2/3 NH3(g)"); } catch (erro) { if (/balanceamento de N/.test(erro.message)) return; throw erro; }
    throw Error("Aceita");
  });
  testar("Sem −0", () => {
    const r = calcular("H2O(l) -> H2O(l)");
    if (!Object.is(r.ln, 0) || !Object.is(r.log, 0)) throw Error("Zero negativo");
  });
  testar("K com três algarismos", () => texto(Calculo.cientifica(82.99999, 3).mantissa, "1"));
  testar("Leitura em palavras", () => {
    const frases = Calculo.leitura(calcular("N2O4(g) -> 2 NO2(g)")).join(" ");
    if (!/Endotérmica/.test(frases) || !/K é menor que 1/.test(frases) || !/condições padrão/.test(frases)) throw Error(frases);
  });
  testar("Sem S° na lista, só ΔH°", () => {
    const r = calcular("C3H8(g) + 5 O2(g) -> 3 CO2(g) + 4 H2O(l)");
    perto(r.h, 3 * -393.509 + 4 * -285.83 + 104.39);
    texto(r.g, "null");
    texto(r.semDados, "C3H8(g)");
  });
  testar("Todos os exemplos calculam", () => {
    for (const [nome, equacao] of Object.values(Exemplos).flat()) if (!Number.isFinite(calcular(equacao).h)) throw Error(nome);
  });

  // ---- Leitura das equações, igual nas duas ferramentas.
  function texto(valor, esperado) {
    if (String(valor) !== esperado) throw Error("Esperado " + esperado + ", obtido " + valor);
  }
  const escrita = entrada => Equacao.escrever(Equacao.ler(entrada));
  const LIMPA = "H₂(g) + 1/2 O₂(g) → H₂O(l)";
  for (const entrada of [
    "H2(g) + 1/2 O2(g) -> H2O(l)", "H2(g)+½O2(g)→H2O(l)", "H2(g) + 0,5 O2(g) ⇌ H2O(l)", "H2(g) + (1/2) O2(g) <-> H2O(l)", "H2(g) + 1/2 O2(g) <=> H2O(l)",
    "H2(g) + 1/2 O2(g) --> H2O(l)", "H2(g) + 1/2 O2(g) => H2O(l)", "H2(g) + 1/2 O2(g) = H2O(l)", String.raw`\ce{H2(g) + 1/2O2(g) -> H2O(l)}`,
    String.raw`$H_2(g) + \frac{1}{2} O_{2}(g) \rightarrow H_2O(l)$`, String.raw`\mathrm{H_2}_{(g)} + \tfrac12\,\mathrm{O_2}_{(g)} \rightleftharpoons \mathrm{H_2O}_{(l)}`,
    String.raw`H_2(\text{g}) + \frac12 O_2(\text{g}) \xrightarrow{\Delta} H_2O(\text{l})`, String.raw`\ce{H2(g) + 1/2 O2(g) <=>[\Delta] H2O(l)}`
  ]) testar("Ler " + entrada, () => texto(escrita(entrada), LIMPA));
  testar("Hidrato e meio H2O", () => texto(escrita(String.raw`CaSO_4 \cdot 0{,}5 H_2O(s, α) + 3/2 H2O(l) -> CaSO4.2H2O(s)`), "CaSO₄·0,5H₂O(s, α) + 3/2 H₂O(l) → CaSO₄·2H₂O(s)"));
  testar("Forma escrita direto e grafite como C(s)", () => texto(escrita("C(grafite) -> C(DIAMANTE)".toLowerCase().replaceAll("c(", "C(")), "C(s) → C(s, diamante)"));
  testar("Vapor escrito como (v)", () => texto(escrita("H2O(l) -> H2O(v)"), "H₂O(l) → H₂O(g)"));
  for (const [entrada, motivo] of [
    ["2 H2 + O2 -> 2 H2O", /Falta a fase de H2: escreva H2\(g\)/], ["H2(g) + O2 -> H2O(l)", /Falta a fase de O2: escreva O2\(g\)/],
    ["NaCl(aq) -> NaCl(s)", /\(aq\)/], ["Na+(g) -> Na+(g)", /Íons/], ["H2O(g) <- H2O(l)", /esquerda para a direita/],
    ["H2(g) + -> H2O(l)", /sem espécie/], ["H2(g) - O2(g) -> H2O(l)", /espécie/]
  ]) testar("Explicar " + entrada, () => {
    try { Equacao.ler(entrada); } catch (erro) { if (motivo.test(erro.message)) return; throw erro; }
    throw Error("Entrada aceita");
  });
  testar("Toda espécie da lista tem fórmula válida e se balanceia sozinha", () => {
    for (const { formula, fase, forma } of MaisDados.especies) {
      const nome = `${formula}(${fase}${forma ? ", " + forma : ""})`;
      if (Catalogo.achar(Equacao.ler(nome + " -> " + nome)[0][0].nome) !== nome) throw Error(nome);
    }
  });
  testar("ΔfG° da lista concorda com ΔfH° e S°", () => {
    // Uma verificação independente dos algarismos: ΔG = ΔH − TΔS, com o S° dos elementos. Folga de 4 kJ/mol pelo arredondamento da tabela.
    for (const { formula, fase, forma, h, s, g } of MaisDados.especies) {
      if (s === null) continue;
      const nome = `${formula}(${fase}${forma ? ", " + forma : ""})`;
      let elementos = 0;
      for (const [simbolo, n] of Object.entries(Formulas.contar(formula, formula))) {
        const padrao = Catalogo.referencias.get(simbolo);
        elementos += n / Formulas.contar(Equacao.formula(padrao), padrao)[simbolo] * Catalogo.buscar(padrao).s;
      }
      const calculado = h - 0.29815 * (s - elementos);
      if (!(Math.abs(calculado - g) < 4)) throw Error(nome + ": " + g + " e " + calculado);
    }
  });
  testar("Escolher entre as formas do SiO2", () => {
    try { Catalogo.achar("SiO2(s)"); } catch (erro) { if (/quartzo α/.test(erro.message)) return; throw erro; }
    throw Error("Aceito sem escolher a forma");
  });
  testar("Outra escrita da mesma substância", () => texto(Catalogo.achar("HCOOH(l)"), "HCO2H(l)"));
  testar("Balancear hidrato, isobutano e metal novo", () => {
    texto(Automatico.sugerir("CuSO4.5H2O(s) --> CuSO4(s) + H2O(g)").alvo, "CuSO4·5H2O(s) -> CuSO4(s) + 5 H2O(g)");
    texto(Automatico.sugerir("C4H10(g, isobutano) + O2(g) ⇌ CO2(g) + H2O(l)").alvo, "2 C4H10(g, isobutano) + 13 O2(g) -> 8 CO2(g) + 10 H2O(l)");
    texto(Automatico.sugerir("Fe2O3(s) + Al(s) => Al2O3(s) + Fe(s)").alvo, "Fe2O3(s) + 2 Al(s) -> Al2O3(s) + 2 Fe(s)");
  });
  testar("Automático com fração", () => texto(Automatico.sugerir("H2(g) + 1/2 O2(g) -> H2O(l)").alvo, "H2(g) + 1/2 O2(g) -> H2O(l)"));
  testar("Espécie do usuário: ΔfG° sai de ΔfH° e S°", () => {
    // Com os números da NBS do metano, o ΔfG° da tabela é −50,72.
    const dados = Catalogo.guardar("C99H4(g)", { h: -74.81, s: 186.264, g: null });
    const metano = -74.81 - 0.29815 * (186.264 - 99 * 5.74 - 2 * 130.684);
    Catalogo.tirar("C99H4(g)");
    if (Math.abs(dados.g - metano) > 0.001) throw Error("Obtido " + dados.g);
  });
  for (const [entrada, esperado] of [["1e-5", "1 × 10⁻⁵"], [String.raw`1{,}5 \times 10^{-3}`, "1,5 × 10⁻³"], ["-285.83", "−285,83"]]) {
    testar("Escrever " + entrada, () => texto(Numeros.escrever(entrada), esperado));
  }
  testar("Unidade no fim do campo", () => {
    texto(Numeros.semUnidade("44,012 kJ/mol", "kJ/mol"), "44,012");
    texto(Numeros.semUnidade(String.raw`44{,}012\,\text{kJ/mol}`, "kJ/mol"), "44,012");
  });

  // ---- Outras temperaturas. ΔH° e ΔS° da NBS, contas à parte: −92,220 + 500 × 0,198762 = 7,161.
  testar("Amônia a 500 K", () => {
    const r = Calculo.resolver("N2(g) + 3 H2(g) -> 2 NH3(g)", 500);
    perto(r.h, -92.22); perto(r.s, -198.762); perto(r.g, 7.161); perto(r.log, -0.748091, 0.000005);
  });
  testar("N2O4 a 350 K", () => perto(Calculo.resolver("N2O4(g) -> 2 NO2(g)", 350).g, 57.2 - 61.5405));
  testar("298,15 K usa o ΔfG° da tabela", () => perto(Calculo.resolver("H2O(l) -> H2O(g)", 298.15).g, 8.557));
  for (const T of [199, 1001, null, NaN, 0, -300]) testar("Recusar a temperatura " + T, () => {
    try { Calculo.resolver(agua, T); } catch (erro) { if (erro.campo === "temperatura") return; throw erro; }
    throw Error("Aceita");
  });
  testar("Avisar que a água já ferveu a 500 K, e não a 350 K", () => {
    texto(Calculo.resolver(agua, 500).mudancas, "H2O(l),H2O(g)");
    texto(Calculo.resolver(agua, 350).mudancas, "");
    texto(Calculo.resolver("2 H2(g) + O2(g) -> 2 H2O(g)", 300).mudancas, "");
  });
  testar("Sem S°, outra temperatura dá só ΔH°", () => texto(Calculo.resolver("C3H8(g) + 5 O2(g) -> 3 CO2(g) + 4 H2O(l)", 400).g, "null"));
  testar("Xe(g) na lista", () => perto(calcular("Xe(g) -> Xe(g)").g, 0));

  document.querySelector("#resumo").textContent = lista.children.length + " testes, " + falhas + " falhas";
})();


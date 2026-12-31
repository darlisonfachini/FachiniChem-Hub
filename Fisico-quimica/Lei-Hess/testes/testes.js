const Testes = (() => {
  const lista = document.querySelector("ol");
  let falhas = 0;
  function testar(nome, conferir) {
    const linha = document.createElement("li");
    try {
      conferir();
      linha.textContent = "Passou · " + nome;
    } catch (erro) {
      falhas++;
      linha.className = "falha";
      linha.textContent = nome + " · " + erro.message;
    }
    lista.append(linha);
  }
  function igual(valor, esperado) {
    if (String(valor) !== esperado) throw Error("Esperado " + esperado + ", obtido " + valor);
  }
  function recusar(nome, executar, motivo) {
    testar(nome, () => {
      try {
        executar();
      } catch (erro) {
        if (motivo.test(erro.message)) return;
        throw erro;
      }
      throw Error("Entrada aceita");
    });
  }
  const alvo = "H2O(l) -> H2O(g)";
  const liquido = "2 H2(g)+O2(g)->2 H2O(l)";
  const vapor = "2 H2(g)+O2(g)->2 H2O(g)";
  // NBS, linhas 15, 27, 41 e 42. Referências manuais.
  const dados = [[liquido, "−571,660"], [vapor, "-483.636"]];
  testar("Fração e subscritos", () => igual(Calculo.ler("H₂(g)+1/2 O₂(g) → H₂O(l)").get("O2(g)"), "-1/2"));
  testar("Grupos", () => igual(Calculo.ler("Ca(OH)2(s)->CaO(s)+H2O(l)").get("CaO(s)"), "1"));
  testar("Expoente", () => igual(Calculo.numero("−2 x 10^3"), "-2000"));
  testar("Decimal exato", () => igual(Calculo.numero("1e-3"), "1/1000"));
  for (const texto of ["", "H2(g)", "H2O->H2O(l)", "H2O(aq)->H2O(l)", "Na+(g)->Na+(g)", "H2(g)->H2O(g)", "0H2(g)->H2(g)", "Xx(g)->Xx(s)", "H2(g)->H2(g)", "1/0 H2(g)->H2(g)"]) {
    recusar("Recusar " + (texto || "vazio"), () => Calculo.ler(texto), /equação|fase|espécie|balanceamento|coeficiente|elemento|líquida|denominador/i);
  }
  for (const [texto, fatores, valor] of [
    [alvo, "-1/2,1/2", "11003/250"],
    ["H2O(g)->H2O(l)", "1/2,-1/2", "-11003/250"],
    ["2H2O(l)->2H2O(g)", "-1,1", "11003/125"],
    ["2H2O(l)->2H2(g)+O2(g)", "-1,0", "28583/50"]
  ]) {
    testar(texto, () => {
      const resposta = Calculo.resolver(texto, dados);
      igual(resposta.fatores, fatores);
      igual(resposta.total, valor);
    });
  }
  testar("Uma reação e entalpia zero", () => igual(Calculo.resolver(alvo, [[alvo, "0"]]).total, "0"));
  testar("Dez reações dependentes", () => igual(Calculo.resolver(alvo, Array(10).fill([alvo, "1"])).multipla, "true"));
  testar("Ciclo exato", () => igual(Calculo.resolver(alvo, [...dados, [alvo, "44,012"]]).multipla, "true"));
  recusar("Ciclo inconsistente", () => Calculo.resolver(alvo, [...dados, [alvo, "44"]]), /0,012/);
  recusar("Impossível", () => Calculo.resolver(alvo, [dados[0]]), /obter/);
  recusar("Sem dados", () => Calculo.resolver(alvo, []), /10/);
  recusar("Onze reações", () => Calculo.resolver(alvo, Array(11).fill(dados[0])), /10/);
  for (const valor of ["", "1,2.3", "1 kJ", "1e99"]) {
    recusar("ΔH inválido " + valor, () => Calculo.resolver(alvo, [[alvo, valor]]), /número/);
  }
  testar("Cancelamentos e calor de A invertida", () => {
    const resultado = Calculo.resolver(alvo, dados);
    igual(resultado.cancelados.get("H2(g)"), "1");
    igual(resultado.cancelados.get("O2(g)"), "1/2");
    igual(resultado.etapas[0].calor, "28583/100");
    igual(resultado.etapas[0].termos.get("H2O(l)"), "-1");
  });
  testar("Terço exato", () => igual(Calculo.decimal(Calculo.resolver(alvo, [["3H2O(l)->3H2O(g)", "1"]]).total), "1/3"));
  testar("Cancelamento parcial", () => {
    const r = Calculo.resolver("2C(s)+3/2 O2(g)->CO(g)+CO2(g)", [
      ["2C(s)+O2(g)->2CO(g)", "-220"], ["2CO(g)+O2(g)->2CO2(g)", "-560"]
    ]);
    igual(r.cancelados.get("CO(g)"), "1");
    igual(r.total, "-500");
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
      const total = Calculo.resolver(p.alvo, p.etapas).total;
      const valor = Number(total.n) / Number(total.d);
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

  // ---- Correções da revisão. Valores da conta separada do roteiro.
  testar("Energia em decimal, com ≈", () => {
    const r = Calculo.resolver("1/3 O3(g) -> 1/2 O2(g)", [["2 O3(g) -> 3 O2(g)", "-285,4"]]);
    igual(Calculo.energia(r.total, Calculo.casasComuns(Calculo.numero("-285,4"), r.total)).texto, "−47,57");
    igual(Calculo.energia(r.total).exato, "false");
  });
  testar("Energia exata", () => {
    const e = Calculo.energia(Calculo.numero("44,012"), 3);
    igual(e.texto + e.exato, "44,012true");
  });
  testar("Energia pequena não vira zero", () => igual(Calculo.energia(Calculo.numero("1e-5")).texto, "0,00001"));
  testar("Arredondar na metade e sem −0", () => {
    igual(Calculo.energia(Calculo.numero("-0,125"), 3).texto, "−0,125");
    igual(Calculo.energia(Calculo.numero("0"), 2).texto, "0,00");
  });
  testar("Propano do roteiro", () => igual(Calculo.resolver("3 C(s) + 4 H2(g) -> C3H8(g)", [
    ["C3H8(g) + 5 O2(g) -> 3 CO2(g) + 4 H2O(l)", "-2219,2"], ["C(s) + O2(g) -> CO2(g)", "-393,5"], ["H2(g) + 1/2 O2(g) -> H2O(l)", "-285,8"]
  ]).total, "-209/2"));
  testar("Formação do CO do roteiro", () => igual(Calculo.energia(Calculo.resolver("C(s) + 1/2 O2(g) -> CO(g)", [
    ["C(s) + O2(g) -> CO2(g)", "-393,509"], ["CO(g) + 1/2 O2(g) -> CO2(g)", "-282,984"]
  ]).total, 3).texto, "−110,525"));
  testar("ΔH em LaTeX", () => igual(Calculo.numero(String.raw`$-5{,}7 \times 10^{2}$`), "-570"));
  testar("Problemas prontos concordam com as formações", () => {
    for (const { nome, alvo, reacoes } of Exemplos) {
      const direto = Calculo.resolver(alvo, Automatico.sugerir(alvo).etapas).total;
      const r = Calculo.resolver(alvo, reacoes());
      if (Math.abs(Fracoes.real(r.total) - Fracoes.real(direto)) > 1e-9) throw Error(nome + ": " + r.total + " e " + direto);
    }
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
    ["H2O(aq) -> H2O(l)", /solvente/], ["Na+(g) -> Na+(g)", /Íons/], ["H2O(g) <- H2O(l)", /esquerda para a direita/],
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

  // ---- Espécies em água, só nesta página.
  for (const entrada of ["Ag+(aq) + Cl-(aq) -> AgCl(s)", "Ag^+(aq) + Cl^-(aq) -> AgCl(s)", "Ag⁺(aq) + Cl⁻(aq) → AgCl(s)",
    String.raw`\ce{Ag+(aq) + Cl-(aq) -> AgCl(s)}`, String.raw`$Ag^{+}_{(aq)} + Cl^{-}(\text{aq}) \rightarrow AgCl(s)$`]) {
    testar("Ler " + entrada, () => texto(escrita(entrada), "Ag⁺(aq) + Cl⁻(aq) → AgCl(s)"));
  }
  testar("Carga 2 e índice", () => texto(escrita(String.raw`\ce{Ba^2+(aq) + SO4^{2-}(aq) -> BaSO4(s)}`), "Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)"));
  testar("A escrita da tela é lida de volta", () => texto(escrita("Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)"), "Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)"));
  testar("NH4+ tem carga 1", () => texto(Equacao.ler("NH4+(aq) -> NH3(aq) + H+(aq)")[0][0].carga, "1"));
  for (const [entrada, motivo] of [["Ca2+(aq) -> Ca(s)", /depois de \^/], ["SO42-(aq) -> S(s)", /depois de \^/], ["Na^0+(aq) -> Na(s)", /zero/]]) {
    recusar("Carga duvidosa " + entrada, () => Equacao.ler(entrada), motivo);
  }
  recusar("Carga que não fecha", () => Calculo.ler("Ag^+(aq) -> Ag(s)"), /carga elétrica/);
  testar("Neutralização molecular", () => igual(Calculo.resolver("NaOH(s) + HCl(aq) -> NaCl(aq) + H2O(l)", [
    ["NaOH(s) -> NaOH(aq)", "-44,5"], ["NaOH(aq) + HCl(aq) -> NaCl(aq) + H2O(l)", "-55,8"]]).total, "-1003/10"));
  recusar("Automático sem espécies em água", () => Automatico.sugerir("Ag^+(aq) + Cl^-(aq) -> AgCl(s)"), /modo manual/);

  // ---- Valores arredondados.
  const folga = Calculo.numero("0,5");
  testar("Diferença de 0,012 aceita com folga, com a faixa", () => {
    const { faixa, total } = Calculo.resolver(alvo, [...dados, [alvo, "44"]], folga);
    igual([faixa.menor, faixa.maior, total], "44,11003/250,11003/250");
  });
  testar("Diferença de 0,5 aceita", () => igual(Calculo.resolver(alvo, [[alvo, "44"], [alvo, "44,5"]], folga).faixa.maior, "89/2"));
  recusar("Diferença de 0,51 recusada", () => Calculo.resolver(alvo, [[alvo, "44"], [alvo, "44,51"]], folga), /0,51/);
  recusar("Alvo multiplicado passa da folga", () => Calculo.resolver("10 H2O(l) -> 10 H2O(g)", [[alvo, "44"], [alvo, "44,1"]], folga), /muda 1 kJ/);
  testar("Diferença que não toca o alvo", () => {
    const r = Calculo.resolver(alvo, [[alvo, "44"], ["C(s) + O2(g) -> CO2(g)", "-393,5"], ["CO2(g) -> C(s) + O2(g)", "393,4"]], folga);
    igual([r.total, r.faixa, r.desviam], "44,,true");
  });

  document.querySelector("#resumo").textContent = lista.children.length + " testes, " + falhas + " falhas";
})();


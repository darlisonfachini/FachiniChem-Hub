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
  function perto(valor, esperado, margem = 1e-8) {
    if (!(Math.abs(valor - esperado) < margem)) throw Error("Esperado " + esperado + ", obtido " + valor);
  }
  const calcular = (nome = "CH4(g)", massa = "1", unidade = "kg") => Calculo.resolver(nome, massa, unidade);
  // Contas manuais do desenho. Margem de meia unidade da última casa publicada.
  for (const [nome, campo, esperado, margem] of [
    ["CH4(g)", "pcs", 55.4976, 0.00005], ["CH4(g)", "pci", 50.0109, 0.00005],
    ["CH4(g)", "co2", 2.74322, 0.000005], ["H2(g)", "pci", 119.9494, 0.00005],
    ["H2(g)", "co2", 0, 1e-12], ["C2H5OH(l)", "pcs", 29.6684, 0.00005]
  ]) testar(nome + " · " + campo, () => perto(calcular(nome)[campo], esperado, margem));
  testar("Etanol já contém oxigênio", () => perto(calcular("C2H5OH(l)").oxigenio, 3));
  testar("Metano com água líquida", () => perto(calcular().liquida, -890.359));
  testar("Grafite sem água", () => perto(calcular("C(s)").pcs, calcular("C(s)").pci));
  testar("CO sem água", () => perto(calcular("CO(g)").liquida, -282.984));
  testar("Gramas e vírgula", () => perto(calcular("CH4(g)", "16,0432", "g").superior, 0.890359));
  testar("Potência", () => perto(calcular("CH4(g)", "2 x 10^3","g").massa, 2));
  testar("Expoente", () => perto(calcular("CH4(g)", "1e-3").massa, 0.001));
  testar("Massa dobrada", () => perto(calcular("CH4(g)", "2").inferior, 2 * calcular().pci));
  for (const texto of ["", "0", "−1", "1.2,3", "1 kg", "1e999", "1e-300", "1e200"]) {
    recusar("Massa inválida " + texto, () => calcular("CH4(g)", texto), /massa/i);
  }
  recusar("Litros", () => calcular("CH4(g)", "1", "L"), /unidade/i);
  recusar("Fase desconhecida", () => calcular("CH4(l)"), /combustível/i);
  testar("Nove combustíveis", () => igual(Calculo.comparar().length, "9"));
  testar("Metano por energia do PCI", () => perto(Calculo.indicador(calcular()), 44010 / 802.335));
  testar("Independente da massa", () => perto(Calculo.indicador(calcular("CO(g)", "2")), 44010 / 282.984));
  testar("Hidrogênio sem carbono", () => perto(Calculo.indicador(calcular("H2(g)")), 0));
  testar("Ordem crescente de emissões", () => {
    const lista = Calculo.comparar();
    if (lista.some((item,i) => i && item.valor < lista[i-1].valor)) throw Error("Fora de ordem");
  });
  for (const massa of ["1e-12", "1e12"]) testar("Limite " + massa, () => igual(calcular("CH4(g)",massa).massa, String(Number(massa))));
  testar("Conservação de massa e diferença entre PCS e PCI", () => {
    for (const nome of Calculo.combustiveis) {
      const r = calcular(nome);
      perto(r.m + r.oxigenio * 31.9988, r.carbono * 44.01 + r.agua * 18.0154);
      perto((r.pcs - r.pci) * r.m, r.agua * 44.012);
    }
  });
  // ---- Revisão. Tabela do roteiro, calculada em separado: PCS, PCI, CO₂ por kg e por MJ.
  for (const [nome, pcs, pci, co2, gramas] of [["H2(g)",141.7808,119.9494,0,0],["CH4(g)",55.4976,50.0109,2.7432,54.852],["C2H6(g)",51.8725,47.4816,2.9271,61.648],
    ["C2H2(g)",49.9101,48.2198,3.3804,70.104],["CH3OH(l)",22.6732,19.9261,1.3735,68.929],["C2H5OH(l)",29.6684,26.8024,1.9106,71.284],["CO(g)",10.1027,10.1027,1.5712,155.521]]) {
    testar("Tabela do roteiro · " + nome, () => {
      const r = calcular(nome);
      perto(r.pcs, pcs, 0.000051);
      perto(r.pci, pci, 0.000051);
      perto(r.co2, co2, 0.000051);
      perto(Calculo.indicador(r), gramas, 0.00051);
    });
  }
  // Contas à mão com os ΔfH° da lista: 3 × (−393,509) + 4 × (−285,83) − (−104,39) e 1,5 × (−285,83) − (−46,11).
  testar("Propano", () => perto(calcular("Propano (g)").liquida, -2219.457));
  testar("Amônia forma N₂", () => {
    const r = calcular("Amônia (g)");
    perto(r.liquida, -382.635);
    perto(r.nitrogenio, 0.5);
    perto(r.oxigenio, 0.75);
    perto(r.co2, 0);
  });
  testar("Todos os combustíveis conservam a massa", () => {
    for (const nome of Object.keys(Calculo.lista)) {
      const r = calcular(nome);
      perto(r.m + r.oxigenio * 31.9988, r.carbono * 44.01 + r.agua * 18.0154 + r.nitrogenio * 28.0134, 0.0011);
      if (!(r.pcs >= r.pci && r.pci > 0)) throw Error(nome);
    }
  });
  testar("Comparar inclui o escolhido", () => igual(Calculo.comparar("Propano (g)").length, "10"));
  for (const texto of ["CO(NH2)2", String.raw`\ce{CO(NH2)2}`, "CO(NH_{2})_{2}", "CO(NH₂)₂", "CH4N2O(s)"]) {
    testar("Fórmula " + texto, () => igual(JSON.stringify(Calculo.contar(texto).atomos), '{"C":1,"H":4,"O":1,"N":2}'));
  }
  for (const texto of ["", "C3H8)", "(C3H8", "c3h8", "C3H8+", "C0", "CH3Cl", "C99999H2"]) recusar("Fórmula inválida " + texto, () => Calculo.contar(texto), /fórmula|parênteses|índices|Use só/);
  testar("Combustível do usuário igual ao da lista", () => {
    Calculo.definir("", "C_3H_8", "g", "-104{,}39");
    perto(calcular("proprio").pcs, calcular("Propano (g)").pcs);
  });
  recusar("ΔfH° vazio", () => Calculo.definir("", "C3H8", "g", ""), /ΔfH°/);
  recusar("Sem consumo de O₂", () => { Calculo.definir("", "CO2", "g", "-393,509"); calcular("proprio"); }, /oxigênio de sobra/);
  recusar("Não libera calor", () => { Calculo.definir("", "CH4", "g", "-5000"); calcular("proprio"); }, /não libera/);
  testar("Massa em LaTeX", () => perto(calcular("CH4(g)", String.raw`2{,}5 \times 10^{-3}`).massa, 0.0025));
  document.querySelector("#resumo").textContent = lista.children.length + " testes, " + falhas + " falhas";
})();

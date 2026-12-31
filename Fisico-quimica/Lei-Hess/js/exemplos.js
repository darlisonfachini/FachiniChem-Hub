// Problemas prontos: a reação desejada e as conhecidas. O ΔH de cada uma sai da lista de espécies, em calor().
const Exemplos = (() => {
  const lista = [
    ["Vaporização da água", "H2O(l) -> H2O(g)", ["2 H2(g) + O2(g) -> 2 H2O(l)", "2 H2(g) + O2(g) -> 2 H2O(g)"]],
    ["Formação do CO", "C(s) + 1/2 O2(g) -> CO(g)", ["C(s) + O2(g) -> CO2(g)", "CO(g) + 1/2 O2(g) -> CO2(g)"]],
    ["Formação do metano", "C(s) + 2 H2(g) -> CH4(g)", ["C(s) + O2(g) -> CO2(g)", "H2(g) + 1/2 O2(g) -> H2O(l)", "CH4(g) + 2 O2(g) -> CO2(g) + 2 H2O(l)"]],
    ["Formação do acetileno", "2 C(s) + H2(g) -> C2H2(g)", ["C(s) + O2(g) -> CO2(g)", "2 H2(g) + O2(g) -> 2 H2O(l)", "2 C2H2(g) + 5 O2(g) -> 4 CO2(g) + 2 H2O(l)"]],
    ["Formação do etanol", "2 C(s) + 3 H2(g) + 1/2 O2(g) -> C2H5OH(l)", ["C(s) + O2(g) -> CO2(g)", "H2(g) + 1/2 O2(g) -> H2O(l)", "C2H5OH(l) + 3 O2(g) -> 2 CO2(g) + 3 H2O(l)"]],
    ["Formação do propano", "3 C(s) + 4 H2(g) -> C3H8(g)", ["C3H8(g) + 5 O2(g) -> 3 CO2(g) + 4 H2O(l)", "C(s) + O2(g) -> CO2(g)", "H2(g) + 1/2 O2(g) -> H2O(l)"]],
    ["Formação do benzeno gasoso", "6 C(s) + 3 H2(g) -> C6H6(g)", ["2 C6H6(g) + 15 O2(g) -> 12 CO2(g) + 6 H2O(l)", "C(s) + O2(g) -> CO2(g)", "2 H2(g) + O2(g) -> 2 H2O(l)"]],
    ["Hidrogenação do eteno", "C2H4(g) + H2(g) -> C2H6(g)", ["C2H4(g) + 3 O2(g) -> 2 CO2(g) + 2 H2O(l)", "2 H2(g) + O2(g) -> 2 H2O(l)", "2 C2H6(g) + 7 O2(g) -> 4 CO2(g) + 6 H2O(l)"]],
    ["Hidratação do eteno", "C2H4(g) + H2O(l) -> C2H5OH(l)", ["C2H4(g) + 3 O2(g) -> 2 CO2(g) + 2 H2O(l)", "C2H5OH(l) + 3 O2(g) -> 2 CO2(g) + 3 H2O(l)"]],
    ["Formação do SO3", "2 S(s) + 3 O2(g) -> 2 SO3(g)", ["S(s) + O2(g) -> SO2(g)", "2 SO2(g) + O2(g) -> 2 SO3(g)"]],
    ["Formação do NO2", "1/2 N2(g) + O2(g) -> NO2(g)", ["N2(g) + O2(g) -> 2 NO(g)", "2 NO(g) + O2(g) -> 2 NO2(g)"]],
    ["Oxidação da amônia", "4 NH3(g) + 5 O2(g) -> 4 NO(g) + 6 H2O(g)", ["N2(g) + 3 H2(g) -> 2 NH3(g)", "N2(g) + O2(g) -> 2 NO(g)", "2 H2(g) + O2(g) -> 2 H2O(g)"]],
    ["Gás d’água", "C(s) + H2O(g) -> CO(g) + H2(g)", ["2 C(s) + O2(g) -> 2 CO(g)", "2 H2(g) + O2(g) -> 2 H2O(g)"]],
    ["Termita", "2 Al(s) + Fe2O3(s) -> Al2O3(s) + 2 Fe(s)", ["4 Al(s) + 3 O2(g) -> 2 Al2O3(s)", "4 Fe(s) + 3 O2(g) -> 2 Fe2O3(s)"]],
    ["Ferro com CO", "Fe2O3(s) + 3 CO(g) -> 2 Fe(s) + 3 CO2(g)", ["4 Fe(s) + 3 O2(g) -> 2 Fe2O3(s)", "2 CO(g) + O2(g) -> 2 CO2(g)"]],
    ["Grafite em diamante", "C(s) -> C(s, diamante)", ["C(s) + O2(g) -> CO2(g)", "C(s, diamante) + O2(g) -> CO2(g)"]],
    ["Hidratação do sulfato de cobre", "CuSO4(s) + 5 H2O(l) -> CuSO4·5H2O(s)", ["CuSO4·5H2O(s) -> CuSO4(s) + 5 H2O(g)", "H2O(l) -> H2O(g)"]],
    ["NaOH sólido com HCl gasoso, por dissolução", "NaOH(s) + HCl(g) -> NaCl(s) + H2O(l)", ["NaOH(s) -> Na^+(aq) + OH^-(aq)", "HCl(g) -> H^+(aq) + Cl^-(aq)", "H^+(aq) + OH^-(aq) -> H2O(l)", "NaCl(s) -> Na^+(aq) + Cl^-(aq)"]],
    ["Formação do MgO, com ácido diluído", "Mg(s) + 1/2 O2(g) -> MgO(s)", ["Mg(s) + 2 H^+(aq) -> Mg^2+(aq) + H2(g)", "MgO(s) + 2 H^+(aq) -> Mg^2+(aq) + H2O(l)", "H2(g) + 1/2 O2(g) -> H2O(l)"]],
    ["Formação do NH4Cl sólido, por dissolução", "NH3(g) + HCl(g) -> NH4Cl(s)", ["NH3(g) + H^+(aq) -> NH4^+(aq)", "HCl(g) -> H^+(aq) + Cl^-(aq)", "NH4Cl(s) -> NH4^+(aq) + Cl^-(aq)"]],
    ["Ozônio em oxigênio, com terços", "1/3 O3(g) -> 1/2 O2(g)", ["2 O3(g) -> 3 O2(g)"]]
  ];
  // ΔfH° de íons em água, a diluição infinita, em kJ/mol. NBS, linhas 25, 35, 174, 877, 8863 e 10731, na ordem abaixo.
  const EM_AGUA = { "H^+(aq)": 0, "OH^-(aq)": -229.994, "Cl^-(aq)": -167.159, "NH4^+(aq)": -132.51, "Mg^2+(aq)": -466.85, "Na^+(aq)": -240.12 };
  // Σ ν ΔfH°, sem arredondar no meio, com as três casas da tabela ou as que forem precisas.
  function calor(equacao) {
    let soma = Fracoes.zero;
    for (const [nome, n] of Calculo.ler(equacao)) {
      soma = Fracoes.somar(soma, Fracoes.vezes(n, Fracoes.numero(String(EM_AGUA[nome] ?? Catalogo.buscar(Catalogo.achar(nome)).h))));
    }
    return Calculo.energia(soma, Math.max(3, Calculo.casasComuns(soma))).texto;
  }
  return lista.map(([nome, alvo, reacoes]) => ({ nome, alvo, reacoes: () => reacoes.map(equacao => [equacao, calor(equacao)]) }));
})();

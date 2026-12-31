// Reações prontas. Os valores saem da lista de espécies, aqui estão só as equações.
const Exemplos = {
  "Sínteses": [
    ["Formação da água", "2 H2(g) + O2(g) -> 2 H2O(l)"],
    ["Síntese da amônia", "N2(g) + 3 H2(g) -> 2 NH3(g)"],
    ["Síntese do metanol", "CO(g) + 2 H2(g) -> CH3OH(l)"],
    ["Formação do cloreto de hidrogênio", "H2(g) + Cl2(g) -> 2 HCl(g)"],
    ["Hidrogenação do eteno", "C2H4(g) + H2(g) -> C2H6(g)"],
    ["Hidratação do eteno", "C2H4(g) + H2O(l) -> C2H5OH(l)"],
    ["Oxidação do SO2", "2 SO2(g) + O2(g) -> 2 SO3(g)"],
    ["Oxidação do NO", "2 NO(g) + O2(g) -> 2 NO2(g)"],
    ["Oxidação da amônia", "4 NH3(g) + 5 O2(g) -> 4 NO(g) + 6 H2O(g)"]
  ],
  "Combustões": [
    ["Metano", "CH4(g) + 2 O2(g) -> CO2(g) + 2 H2O(l)"],
    ["Etanol", "C2H5OH(l) + 3 O2(g) -> 2 CO2(g) + 3 H2O(l)"],
    ["Acetileno", "2 C2H2(g) + 5 O2(g) -> 4 CO2(g) + 2 H2O(l)"],
    ["Grafite", "C(s) + O2(g) -> CO2(g)"],
    ["Magnésio", "2 Mg(s) + O2(g) -> 2 MgO(s)"],
    ["Propano, só ΔH°", "C3H8(g) + 5 O2(g) -> 3 CO2(g) + 4 H2O(l)"]
  ],
  "Decomposições": [
    ["Calcita", "CaCO3(s, calcita) -> CaO(s) + CO2(g)"],
    ["Água oxigenada", "2 H2O2(l) -> 2 H2O(l) + O2(g)"],
    ["Clorato de potássio", "2 KClO3(s) -> 2 KCl(s) + 3 O2(g)"],
    ["Cloreto de amônio", "NH4Cl(s) -> NH3(g) + HCl(g)"],
    ["Cloreto de prata", "2 AgCl(s) -> 2 Ag(s) + Cl2(g)"],
    ["Bicarbonato de sódio", "2 NaHCO3(s) -> Na2CO3(s) + CO2(g) + H2O(g)"],
    ["Desidratação do sulfato de cobre", "CuSO4·5H2O(s) -> CuSO4(s) + 5 H2O(g)"]
  ],
  "Metalurgia": [
    ["Termita", "2 Al(s) + Fe2O3(s) -> Al2O3(s) + 2 Fe(s)"],
    ["Ferro com CO", "Fe2O3(s) + 3 CO(g) -> 2 Fe(s) + 3 CO2(g)"],
    ["Zinco com carbono", "ZnO(s) + C(s) -> Zn(s) + CO(g)"],
    ["Ustulação da pirita", "4 FeS2(s) + 11 O2(g) -> 2 Fe2O3(s) + 8 SO2(g)"]
  ],
  "Mudanças de fase e de forma": [
    ["Vaporização da água", "H2O(l) -> H2O(g)"],
    ["Sublimação do iodo", "I2(s) -> I2(g)"],
    ["Grafite em diamante", "C(grafite) -> C(diamante)"],
    ["Fósforo branco em vermelho", "P(branco) -> P(vermelho)"]
  ],
  "Equilíbrios e gás-água": [
    ["N2O4 em NO2", "N2O4(g) -> 2 NO2(g)"],
    ["Deslocamento gás-água", "CO(g) + H2O(g) -> CO2(g) + H2(g)"],
    ["Reforma do metano", "CH4(g) + H2O(g) -> CO(g) + 3 H2(g)"],
    ["Dissociação do HI", "2 HI(g) -> H2(g) + I2(g)"],
    ["Ozônio", "3 O2(g) -> 2 O3(g)"]
  ]
};

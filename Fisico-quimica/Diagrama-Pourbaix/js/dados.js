// ΔfG° a 298,15 K e 1 bar, em kJ/mol, das NBS Tables of Chemical Thermodynamic Properties,
// publicadas pelo National Institute of Standards and Technology (NIST), https://doi.org/10.18434/M32124.
// Lido em 30/12/2026 no arquivo NBS_Tables_with_ErratumValues.csv. O NIST pede que a fonte seja citada:
// https://www.nist.gov/open/license
//
// Espécies com "fonte" não têm o valor NBS. Elas foram calculadas com o ΔfG° NBS do íon simples (ou do sólido citado)
// e da água, mais uma constante publicada, que falta nas tabelas ou difere delas em mais de 0,3 unidade de log K:
// BROWN: hidrólise e solubilidade, de Brown e Ekberg, Hydrolysis of Metal Ions, Wiley, 2016.
// GAMSJAGER: Ni²⁺ + 3 H₂O ⇌ Ni(OH)₃⁻ + 3 H⁺, log K = −29,2 ± 1,7, de Gamsjäger e outros, Chemical Thermodynamics of Nickel, 2005.
// FEITKNECHT: PbO₂ + 2 H₂O + 2 OH⁻ ⇌ Pb(OH)₆²⁻, log K = −4,5, de Feitknecht e Schindler, Pure Appl. Chem. 6, 125 (1963).
// BAES: hidrólise do ouro, de Baes e Mesmer, The Hydrolysis of Cations, Wiley, 1976.
//   As quatro foram lidas na compilação aberta https://equilibriumdata.github.io/hydrolysis.html
// BRATSCH: potenciais padrão de S. G. Bratsch, J. Phys. Chem. Ref. Data 18, 1 (1989), https://doi.org/10.1063/1.555839
//   (cópia aberta em https://srd.nist.gov/jpcrdreprint/1.555839.pdf). Volts contra o EPH:
//   Cr³⁺/Cr −0,74; Cr²⁺/Cr −0,89*; Ti²⁺/Ti −1,60*; Ti³⁺/Ti −1,37*; Ti(OH)₂²⁺/Ti −1,00; CoOOH/Co²⁺ 1,76*;
//   NiOOH/Ni(OH)₂ 0,52 em pH 13,996; Au⁺/Au 1,69; Au³⁺/Au 1,50*. O asterisco marca os que o autor estimou.
//
// Ficaram de fora: Pb(OH)₂ sólido (o valor NBS equivale a log K = 8,1 na dissolução ácida, contra cerca de 13 nas
// compilações), hidretos (MgH₂ e TiH₂), espécies com dois ou mais metais em solução e valores estimados com uma casa só.
//
// metal, oxigenio e hidrogenio: quantos átomos há na fórmula. dissolvida: true se está em água.
// familia: só no ferro. Espécies sem família entram nos dois diagramas.
const Dados = (() => {
  const AGUA = -237.129; // H₂O(l)

  const especies = {
    Fe: [
      { formula: "Fe", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Fe²⁺", deltaG: -78.9, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "Fe³⁺", deltaG: -4.7, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 3, dissolvida: true },
      { formula: "FeOH⁺", deltaG: -262.2, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 1, dissolvida: true, fonte: "BROWN" },
      { formula: "FeOH²⁺", deltaG: -229.41, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 2, dissolvida: true },
      { formula: "Fe(OH)₂⁺", deltaG: -438, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 1, dissolvida: true },
      { formula: "HFeO₂⁻", deltaG: -377.7, metal: 1, oxigenio: 2, hidrogenio: 1, carga: -1, dissolvida: true },
      { formula: "Fe₃O₄", deltaG: -1015.4, metal: 3, oxigenio: 4, hidrogenio: 0, carga: 0, dissolvida: false, familia: "oxidos" },
      { formula: "Fe₂O₃", deltaG: -742.2, metal: 2, oxigenio: 3, hidrogenio: 0, carga: 0, dissolvida: false, familia: "oxidos" },
      { formula: "Fe(OH)₂", deltaG: -486.5, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: false, familia: "hidroxidos" },
      { formula: "Fe(OH)₃", deltaG: -696.5, metal: 1, oxigenio: 3, hidrogenio: 3, carga: 0, dissolvida: false, familia: "hidroxidos" }
    ],
    Cu: [
      { formula: "Cu", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Cu⁺", deltaG: 49.98, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 1, dissolvida: true },
      { formula: "Cu²⁺", deltaG: 65.49, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "Cu₂O", deltaG: -146, metal: 2, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "CuO", deltaG: -129.7, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "HCuO₂⁻", deltaG: -258.5, metal: 1, oxigenio: 2, hidrogenio: 1, carga: -1, dissolvida: true },
      { formula: "CuO₂²⁻", deltaG: -183.6, metal: 1, oxigenio: 2, hidrogenio: 0, carga: -2, dissolvida: true }
    ],
    Zn: [
      { formula: "Zn", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Zn²⁺", deltaG: -147.06, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "ZnOH⁺", deltaG: -330.1, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 1, dissolvida: true },
      { formula: "Zn(OH)₂", deltaG: -555.07, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: false },
      { formula: "HZnO₂⁻", deltaG: -457.08, metal: 1, oxigenio: 2, hidrogenio: 1, carga: -1, dissolvida: true },
      { formula: "ZnO₂²⁻", deltaG: -384.24, metal: 1, oxigenio: 2, hidrogenio: 0, carga: -2, dissolvida: true }
    ],
    Al: [
      { formula: "Al", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Al³⁺", deltaG: -485, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 3, dissolvida: true },
      { formula: "AlOH²⁺", deltaG: -694.1, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 2, dissolvida: true },
      { formula: "AlO₂⁻", deltaG: -830.9, metal: 1, oxigenio: 2, hidrogenio: 0, carga: -1, dissolvida: true },
      { formula: "Al₂O₃·3H₂O", deltaG: -2310.21, metal: 2, oxigenio: 6, hidrogenio: 6, carga: 0, dissolvida: false }
    ],
    Mg: [
      { formula: "Mg", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Mg²⁺", deltaG: -454.8, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "MgOH⁺", deltaG: -626.7, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 1, dissolvida: true },
      { formula: "MgO", deltaG: -569.43, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Mg(OH)₂", deltaG: -831.39, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: false, fonte: "BROWN" }
    ],
    Mn: [
      { formula: "Mn", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Mn²⁺", deltaG: -228.1, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "MnOH⁺", deltaG: -405, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 1, dissolvida: true },
      { formula: "Mn(OH)₂(aq)", deltaG: -575.75, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: true, fonte: "BROWN" },
      { formula: "Mn(OH)₃⁻", deltaG: -744.2, metal: 1, oxigenio: 3, hidrogenio: 3, carga: -1, dissolvida: true },
      { formula: "Mn(OH)₄²⁻", deltaG: -901.03, metal: 1, oxigenio: 4, hidrogenio: 4, carga: -2, dissolvida: true, fonte: "BROWN" },
      { formula: "MnO", deltaG: -362.9, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Mn(OH)₂", deltaG: -615, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: false },
      { formula: "Mn₃O₄", deltaG: -1283.2, metal: 3, oxigenio: 4, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Mn₂O₃", deltaG: -881.1, metal: 2, oxigenio: 3, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "MnO₂", deltaG: -465.14, metal: 1, oxigenio: 2, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "MnO₄²⁻", deltaG: -500.7, metal: 1, oxigenio: 4, hidrogenio: 0, carga: -2, dissolvida: true },
      { formula: "MnO₄⁻", deltaG: -447.2, metal: 1, oxigenio: 4, hidrogenio: 0, carga: -1, dissolvida: true }
    ],
    Cr: [
      { formula: "Cr", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Cr²⁺", deltaG: -171.74, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true, fonte: "BRATSCH" },
      { formula: "Cr³⁺", deltaG: -214.2, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 3, dissolvida: true, fonte: "BRATSCH" },
      { formula: "CrOH²⁺", deltaG: -430.78, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 2, dissolvida: true, fonte: "BROWN" },
      { formula: "Cr(OH)₂⁺", deltaG: -633.38, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 1, dissolvida: true, fonte: "BROWN" },
      { formula: "Cr(OH)₃(aq)", deltaG: -832.83, metal: 1, oxigenio: 3, hidrogenio: 3, carga: 0, dissolvida: true, fonte: "BROWN" },
      { formula: "Cr(OH)₄⁻", deltaG: -1005.4, metal: 1, oxigenio: 4, hidrogenio: 4, carga: -1, dissolvida: true, fonte: "BROWN" },
      { formula: "Cr₂O₃", deltaG: -1058.1, metal: 2, oxigenio: 3, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "HCrO₄⁻", deltaG: -764.7, metal: 1, oxigenio: 4, hidrogenio: 1, carga: -1, dissolvida: true },
      { formula: "CrO₄²⁻", deltaG: -727.75, metal: 1, oxigenio: 4, hidrogenio: 0, carga: -2, dissolvida: true }
    ],
    Co: [
      { formula: "Co", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Co²⁺", deltaG: -54.4, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "Co³⁺", deltaG: 134, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 3, dissolvida: true },
      { formula: "CoOH⁺", deltaG: -236.68, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 1, dissolvida: true, fonte: "BROWN" },
      { formula: "Co(OH)₂(aq)", deltaG: -415.81, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: true, fonte: "BROWN" },
      { formula: "HCoO₂⁻", deltaG: -345.5, metal: 1, oxigenio: 2, hidrogenio: 1, carga: -1, dissolvida: true },
      { formula: "CoO", deltaG: -214.2, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Co(OH)₂", deltaG: -453.08, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: false, fonte: "BROWN" },
      { formula: "Co₃O₄", deltaG: -774, metal: 3, oxigenio: 4, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "CoOOH", deltaG: -358.84, metal: 1, oxigenio: 2, hidrogenio: 1, carga: 0, dissolvida: false, fonte: "BRATSCH" }
    ],
    Ni: [
      { formula: "Ni", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Ni²⁺", deltaG: -45.6, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "NiOH⁺", deltaG: -227.6, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 1, dissolvida: true },
      { formula: "Ni(OH)₂(aq)", deltaG: -399.13, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: true, fonte: "BROWN" },
      { formula: "Ni(OH)₃⁻", deltaG: -590.31, metal: 1, oxigenio: 3, hidrogenio: 3, carga: -1, dissolvida: true, fonte: "GAMSJAGER" },
      { formula: "NiO", deltaG: -211.7, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Ni(OH)₂", deltaG: -457.3, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: false, fonte: "BROWN" },
      { formula: "NiOOH", deltaG: -327.24, metal: 1, oxigenio: 2, hidrogenio: 1, carga: 0, dissolvida: false, fonte: "BRATSCH" }
    ],
    Cd: [
      { formula: "Cd", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Cd²⁺", deltaG: -77.61, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "CdOH⁺", deltaG: -258.75, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 1, dissolvida: true, fonte: "BROWN" },
      { formula: "Cd(OH)₂(aq)", deltaG: -434.29, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: true, fonte: "BROWN" },
      { formula: "Cd(OH)₃⁻", deltaG: -597.78, metal: 1, oxigenio: 3, hidrogenio: 3, carga: -1, dissolvida: true, fonte: "BROWN" },
      { formula: "Cd(OH)₄²⁻", deltaG: -756.42, metal: 1, oxigenio: 4, hidrogenio: 4, carga: -2, dissolvida: true, fonte: "BROWN" },
      { formula: "CdO", deltaG: -228.4, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Cd(OH)₂", deltaG: -473.6, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: false }
    ],
    Sn: [
      { formula: "Sn", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Sn²⁺", deltaG: -27.2, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "SnOH⁺", deltaG: -244.18, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 1, dissolvida: true, fonte: "BROWN" },
      { formula: "Sn(OH)₂(aq)", deltaG: -457.62, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: true, fonte: "BROWN" },
      { formula: "Sn(OH)₃⁻", deltaG: -638.35, metal: 1, oxigenio: 3, hidrogenio: 3, carga: -1, dissolvida: true, fonte: "BROWN" },
      { formula: "SnO", deltaG: -256.9, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "SnO₂", deltaG: -519.6, metal: 1, oxigenio: 2, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Sn(OH)₄(aq)", deltaG: -947.85, metal: 1, oxigenio: 4, hidrogenio: 4, carga: 0, dissolvida: true, fonte: "BROWN" },
      { formula: "Sn(OH)₅⁻", deltaG: -1135.89, metal: 1, oxigenio: 5, hidrogenio: 5, carga: -1, dissolvida: true, fonte: "BROWN" },
      { formula: "Sn(OH)₆²⁻", deltaG: -1315.54, metal: 1, oxigenio: 6, hidrogenio: 6, carga: -2, dissolvida: true, fonte: "BROWN" }
    ],
    Pb: [
      { formula: "Pb", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Pb²⁺", deltaG: -24.43, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "PbOH⁺", deltaG: -218.81, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 1, dissolvida: true, fonte: "BROWN" },
      { formula: "Pb(OH)₂(aq)", deltaG: -400.8, metal: 1, oxigenio: 2, hidrogenio: 2, carga: 0, dissolvida: true },
      { formula: "HPbO₂⁻", deltaG: -338.42, metal: 1, oxigenio: 2, hidrogenio: 1, carga: -1, dissolvida: true },
      { formula: "PbO", deltaG: -188.93, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Pb₃O₄", deltaG: -601.2, metal: 3, oxigenio: 4, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "PbO₂", deltaG: -217.33, metal: 1, oxigenio: 2, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Pb(OH)₆²⁻", deltaG: -980.38, metal: 1, oxigenio: 6, hidrogenio: 6, carga: -2, dissolvida: true, fonte: "FEITKNECHT" }
    ],
    Ag: [
      { formula: "Ag", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Ag⁺", deltaG: 77.11, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 1, dissolvida: true },
      { formula: "AgOH(aq)", deltaG: -92, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 0, dissolvida: true },
      { formula: "Ag(OH)₂⁻", deltaG: -258.22, metal: 1, oxigenio: 2, hidrogenio: 2, carga: -1, dissolvida: true, fonte: "BROWN" },
      { formula: "Ag²⁺", deltaG: 269, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true },
      { formula: "Ag₂O", deltaG: -11.2, metal: 2, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Ag₂O₂", deltaG: 27.6, metal: 2, oxigenio: 2, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Ag₂O₃", deltaG: 121.4, metal: 2, oxigenio: 3, hidrogenio: 0, carga: 0, dissolvida: false }
    ],
    Ti: [
      { formula: "Ti", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Ti²⁺", deltaG: -308.75, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 2, dissolvida: true, fonte: "BRATSCH" },
      { formula: "Ti³⁺", deltaG: -396.55, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 3, dissolvida: true, fonte: "BRATSCH" },
      { formula: "TiO²⁺", deltaG: -623.07, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 2, dissolvida: true, fonte: "BRATSCH" },
      { formula: "TiOOH⁺", deltaG: -846.04, metal: 1, oxigenio: 2, hidrogenio: 1, carga: 1, dissolvida: true, fonte: "BROWN" },
      { formula: "TiO(OH)₂(aq)", deltaG: -1065.99, metal: 1, oxigenio: 3, hidrogenio: 2, carga: 0, dissolvida: true, fonte: "BROWN" },
      { formula: "TiO(OH)₃⁻", deltaG: -1235.14, metal: 1, oxigenio: 4, hidrogenio: 3, carga: -1, dissolvida: true, fonte: "BROWN" },
      { formula: "TiO", deltaG: -495, metal: 1, oxigenio: 1, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Ti₂O₃", deltaG: -1434.2, metal: 2, oxigenio: 3, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Ti₃O₅", deltaG: -2317.4, metal: 3, oxigenio: 5, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "TiO₂", deltaG: -889.5, metal: 1, oxigenio: 2, hidrogenio: 0, carga: 0, dissolvida: false }
    ],
    Au: [
      { formula: "Au", deltaG: 0, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 0, dissolvida: false },
      { formula: "Au⁺", deltaG: 163.06, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 1, dissolvida: true, fonte: "BRATSCH" },
      { formula: "Au³⁺", deltaG: 434.18, metal: 1, oxigenio: 0, hidrogenio: 0, carga: 3, dissolvida: true, fonte: "BRATSCH" },
      { formula: "AuOH²⁺", deltaG: 182.27, metal: 1, oxigenio: 1, hidrogenio: 1, carga: 2, dissolvida: true, fonte: "BAES" },
      { formula: "Au(OH)₃", deltaG: -316.92, metal: 1, oxigenio: 3, hidrogenio: 3, carga: 0, dissolvida: false },
      { formula: "Au(OH)₃(aq)", deltaG: -283.37, metal: 1, oxigenio: 3, hidrogenio: 3, carga: 0, dissolvida: true },
      { formula: "H₂AuO₃⁻", deltaG: -216.19, metal: 1, oxigenio: 3, hidrogenio: 2, carga: -1, dissolvida: true, fonte: "BAES" },
      { formula: "HAuO₃²⁻", deltaG: -139.93, metal: 1, oxigenio: 3, hidrogenio: 1, carga: -2, dissolvida: true, fonte: "BAES" },
      { formula: "AuO₃³⁻", deltaG: -51.8, metal: 1, oxigenio: 3, hidrogenio: 0, carga: -3, dissolvida: true }
    ]
  };

  // E: faixa do gráfico, em V. Vai mais fundo nos metais que só são estáveis em potenciais muito negativos.
  const COMUM = [-1.6, 1.6];
  const metais = {
    Al: { nome: "Alumínio", E: [-2.8, 1.6] },
    Cd: { nome: "Cádmio", E: COMUM, nota: "As constantes de hidrólise do cádmio vêm de Brown e Ekberg (2016), e não das tabelas NBS." },
    Pb: { nome: "Chumbo", E: COMUM, nota: "O Pb(OH)₂ sólido ficou de fora: o valor NBS o faria muito mais estável que o PbO, o que as compilações de solubilidade não confirmam. O PbOH⁺ vem de Brown e Ekberg (2016), e o Pb(OH)₆²⁻, de Feitknecht e Schindler (1963)." },
    Co: { nome: "Cobalto", E: COMUM, nota: "A região do CoOOH é aproximada: vem de um potencial estimado por Bratsch (1989). O CoO₂, que pode aparecer em potenciais altos, ficou de fora por falta de um valor confiável." },
    Cu: { nome: "Cobre", E: COMUM },
    Cr: { nome: "Cromo", E: [-2, 1.6], nota: "As tabelas NBS não trazem Cr²⁺ nem Cr³⁺. Eles vêm de Bratsch (1989), e o potencial do Cr²⁺ é estimado. O dicromato, Cr₂O₇²⁻, ficou de fora por ter dois metais; ele importa em soluções ácidas concentradas." },
    Sn: { nome: "Estanho", E: COMUM, nota: "Os íons do estanho com OH⁻ vêm de Brown e Ekberg (2016). O valor do Sn²⁺ foi medido em solução concentrada de perclorato." },
    Fe: { nome: "Ferro", E: COMUM, nota: "O valor do FeOH⁺ vem de Brown e Ekberg (2016), e não das tabelas NBS, que dariam a ele uma região que outras compilações não confirmam. Com este valor, ele não domina em nenhum ponto." },
    Mg: { nome: "Magnésio", E: [-2.8, 1.6], nota: "O hidreto MgH₂ ficou de fora, como é comum nestes diagramas." },
    Mn: { nome: "Manganês", E: [-2, 1.6] },
    Ni: { nome: "Níquel", E: COMUM, nota: "O Ni(OH)₂ vem de Brown e Ekberg (2016), e o NiOOH, de Bratsch (1989). A borda do Ni(OH)₃⁻ é incerta em cerca de 1,7 unidade de pH. O NiO₂, que pode aparecer em potenciais altos, ficou de fora por falta de um valor confiável." },
    Au: { nome: "Ouro", E: [-1.6, 2], nota: "Os íons do ouro com OH⁻ vêm de Baes e Mesmer (1976), e o Au⁺ e o Au³⁺, de Bratsch (1989); o potencial do Au³⁺ é estimado. Em água com cloreto ou cianeto, o ouro se dissolve bem mais fácil do que o mapa mostra." },
    Ag: { nome: "Prata", E: COMUM },
    Ti: { nome: "Titânio", E: [-2.8, 1.6], nota: "As tabelas NBS não trazem os íons do titânio. Eles vêm de Bratsch (1989), e os potenciais do Ti²⁺ e do Ti³⁺ são estimados: a região deles é aproximada. O sólido é o TiO₂ rutilo; o hidreto TiH₂ ficou de fora." },
    Zn: { nome: "Zinco", E: COMUM }
  };

  return { AGUA, especies, metais };
})();

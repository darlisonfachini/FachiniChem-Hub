// Propriedades reais, para as listas da página. O exemplo inicial usa a água.
//
// CALORES: c a 25 °C, em J/(g·K). É Cp dividido pela massa molar, das duas colunas da mesma linha de
// NIST, NBS Tables, https://data.nist.gov/od/id/mds2-2124 · https://www.nist.gov/open/license · recorte em 30/12/2026.
// Cada item: [nome, fórmula, c, Cp em J/(mol·K), massa molar em g/mol, linha da planilha].
const Calores = {
  "Líquidos": [
    ["Água", "H2O", 4.179, 75.291, 18.0154, 41],
    ["Etanol", "C2H5OH", 2.419, 111.46, 46.0698, 2229],
    ["Metanol", "CH3OH", 2.55, 81.6, 32.0426, 1708],
    ["Etilenoglicol", "(CH2OH)2", 2.413, 149.8, 62.0692, 2304],
    ["Tetracloreto de carbono", "CCl4", 0.8565, 131.75, 153.8232, 1782],
    ["Clorofórmio", "CHCl3", 0.9533, 113.8, 119.3782, 1828],
    ["Dissulfeto de carbono", "CS2", 0.994, 75.7, 76.1392, 1928],
    ["Ácido sulfúrico", "H2SO4", 1.416, 138.91, 98.0776, 620],
    ["Bromo", "Br2", 0.4736, 75.689, 159.8180, 310],
    ["Mercúrio", "Hg", 0.1395, 27.983, 200.5900, 4571]
  ],
  "Metais": [
    ["Alumínio", "Al", 0.9025, 24.35, 26.9815, 3558],
    ["Cobre", "Cu", 0.3846, 24.435, 63.5400, 4765],
    ["Ferro", "Fe", 0.4494, 25.10, 55.8470, 5799],
    ["Zinco", "Zn", 0.3886, 25.40, 65.3700, 4017],
    ["Chumbo", "Pb", 0.1276, 26.44, 207.1900, 3211],
    ["Prata", "Ag", 0.235, 25.351, 107.8700, 5041],
    ["Ouro", "Au", 0.129, 25.418, 196.9670, 5223],
    ["Níquel", "Ni", 0.444, 26.07, 58.7100, 5288],
    ["Estanho branco", "Sn", 0.2274, 26.99, 118.6900, 3099],
    ["Magnésio", "Mg", 1.024, 24.89, 24.3120, 8850],
    ["Titânio", "Ti", 0.5223, 25.02, 47.9000, 6952],
    ["Cromo", "Cr", 0.4491, 23.35, 51.9960, 6489],
    ["Cobalto", "Co", 0.421, 24.81, 58.9332, 5471],
    ["Cádmio", "Cd", 0.2311, 25.98, 112.4000, 4307],
    ["Tungstênio", "W", 0.132, 24.27, 183.8500, 6714],
    ["Platina", "Pt", 0.1326, 25.86, 195.0900, 6141],
    ["Manganês", "Mn", 0.4791, 26.32, 54.9380, 6284]
  ],
  "Outros sólidos": [
    ["Grafite", "C", 0.7099, 8.527, 12.0112, 1639],
    ["Diamante", "C", 0.5089, 6.113, 12.0112, 1640],
    ["Silício", "Si", 0.7121, 20.00, 28.0860, 2907],
    ["Enxofre rômbico", "S", 0.7061, 22.64, 32.0640, 507],
    ["Iodo", "I2", 0.2145, 54.438, 253.8088, 397],
    ["Quartzo", "SiO2", 0.7395, 44.43, 60.0848, 2924],
    ["Alumina", "Al2O3", 0.7752, 79.04, 101.9612, 3578],
    ["Hematita", "Fe2O3", 0.6503, 103.85, 159.6922, 5809],
    ["Calcita", "CaCO3", 0.8181, 81.88, 100.0894, 9451],
    ["Óxido de cálcio", "CaO", 0.7632, 42.80, 56.0794, 9196],
    ["Óxido de magnésio", "MgO", 0.9216, 37.15, 40.3114, 8865],
    ["Cloreto de sódio", "NaCl", 0.8641, 50.50, 58.4428, 10819],
    ["Cloreto de potássio", "KCl", 0.6881, 51.30, 74.5550, 12201],
    ["Ureia", "CO(NH2)2", 1.551, 93.14, 60.0560, 2007]
  ]
};

// CURVAS: fusão e ebulição em °C, calores específicos médios em J/(g·K) e latentes em J/g. null = não achei em fonte aberta.
// Fontes, por item:
//   "janaf": NIST-JANAF Thermochemical Tables, 4ª edição, https://janaf.nist.gov, tabela indicada em "tabela", a 1 bar.
//     Latentes: diferença de H − H(Tr) na transição. c do sólido e do líquido: média de H entre "de" (em K), a fusão e a ebulição.
//     c do vapor: Cp na ebulição. Divididos pela massa molar da NBS.
//   "agua": gelo, IAPWS R10-06 (média de −20 a 0 °C). Líquido, vapor e ebulição, IAPWS-95, calculados com CoolProp, a 101,325 kPa.
//   "webbook": fusão (temperatura e calor) da compilação de Domalski e Hearing, 1996, no NIST Chemistry WebBook, https://webbook.nist.gov.
//     c do sólido: Maass e Walbauer, 1925, no WebBook, na temperatura "de" (em K). Líquido, vapor e ebulição: CoolProp, a 101,325 kPa.
//     c do líquido: média entre a fusão e a ebulição. c do vapor: média nos 100 °C acima da ebulição.
const Curvas = [
  { nome: "Água", formula: "H2O", fusao: 0, ebulicao: 99.97, cs: 2.023, cl: 4.191, cv: 1.998, lf: 333.4, lv: 2256, fonte: "agua" },
  { nome: "Metanol", formula: "CH3OH", fusao: -97.8, ebulicao: 64.48, cs: null, cl: 2.396, cv: 1.919, lf: 99.2, lv: 1101, fonte: "webbook" },
  { nome: "Benzeno", formula: "C6H6", fusao: 5.6, ebulicao: 80.07, cs: 1.52, cl: 1.789, cv: 1.48, lf: 126, lv: 393.7, fonte: "webbook", de: 273 },
  { nome: "Acetona", formula: "C3H6O", fusao: -96.5, ebulicao: 56.07, cs: 1.65, cl: 2.074, cv: 1.606, lf: 98.5, lv: 501.4, fonte: "webbook", de: 173 },
  { nome: "Etanol", formula: "C2H5OH", fusao: -114.3, ebulicao: 78.42, cs: null, cl: 2.239, cv: 1.833, lf: 101, lv: 849.6, fonte: "webbook" },
  { nome: "Tolueno", formula: "C7H8", fusao: -95.1, ebulicao: 110.6, cs: null, cl: 1.676, cv: 1.657, lf: 71.7, lv: 360.7, fonte: "webbook" },
  { nome: "Hexano", formula: "C6H14", fusao: -95.3, ebulicao: 68.72, cs: null, cl: 2.16, cv: 2.116, lf: 152, lv: 335.1, fonte: "webbook" },
  { nome: "Ciclo-hexano", formula: "C6H12", fusao: 6.7, ebulicao: 80.71, cs: null, cl: 1.949, cv: 1.825, lf: 31.8, lv: 356.4, fonte: "webbook" },
  { nome: "Alumínio", formula: "Al", fusao: 660.3, ebulicao: 2517.7, cs: 1.049, cl: 1.177, cv: 0.7707, lf: 397, lv: 10900, fonte: "janaf", tabela: "Al-001", de: 298.15 },
  { nome: "Chumbo", formula: "Pb", fusao: 327.45, ebulicao: 1745.9, cs: 0.1356, cl: 0.1412, cv: 0.1198, lf: 23.04, lv: 857.1, fonte: "janaf", tabela: "Pb-001", de: 298.15 },
  { nome: "Cobre", formula: "Cu", fusao: 1084.85, ebulicao: 2570.1, cs: 0.4404, cl: 0.5169, cv: 0.3837, lf: 206.8, lv: 4732, fonte: "janaf", tabela: "Cu-001", de: 298.15 },
  { nome: "Zinco", formula: "Zn", fusao: 419.58, ebulicao: 907, cs: 0.4197, cl: 0.48, cv: 0.318, lf: 112, lv: 1764, fonte: "janaf", tabela: "Zn-001", de: 298.15 },
  { nome: "Magnésio", formula: "Mg", fusao: 649.85, ebulicao: 1093, cs: 1.168, cl: 1.411, cv: 0.855, lf: 348.7, lv: 5259, fonte: "janaf", tabela: "Mg-001", de: 298.15 },
  { nome: "Níquel", formula: "Ni", fusao: 1454.85, ebulicao: 2883.4, cs: 0.5642, cl: 0.6628, cv: 0.3815, lf: 292.2, lv: 6431, fonte: "janaf", tabela: "Ni-001", de: 298.15 },
  { nome: "Cromo", formula: "Cr", fusao: 1856.85, ebulicao: 2678.9, cs: 0.7145, cl: 0.7564, cv: 0.5872, lf: 394.3, lv: 6530, fonte: "janaf", tabela: "Cr-001", de: 298.15 },
  { nome: "Silício", formula: "Si", fusao: 1411.85, ebulicao: 3231.5, cs: 0.9237, cl: 0.9683, cv: 0.8197, lf: 1788, lv: 13690, fonte: "janaf", tabela: "Si-001", de: 298.15 },
  { nome: "Gálio", formula: "Ga", fusao: 29.77, ebulicao: 2203.4, cs: 0.3584, cl: 0.3823, cv: 0.3049, lf: 80.18, lv: 3711, fonte: "janaf", tabela: "Ga-001", de: 200 },
  { nome: "Mercúrio", formula: "Hg", fusao: -38.86, ebulicao: 356.7, cs: 0.1388, cl: 0.137, cv: 0.1036, lf: 11.44, lv: 295.2, fonte: "janaf", tabela: "Hg-001", de: 200 },
  { nome: "Lítio", formula: "Li", fusao: 180.54, ebulicao: 1347, cs: 3.87, cl: 4.17, cv: 2.996, lf: 432.2, lv: 21010, fonte: "janaf", tabela: "Li-001", de: 298.15 },
  { nome: "Sódio", formula: "Na", fusao: 97.83, ebulicao: 897.4, cs: 1.285, cl: 1.287, cv: 0.9041, lf: 113.2, lv: 4220, fonte: "janaf", tabela: "Na-001", de: 298.15 },
  { nome: "Potássio", formula: "K", fusao: 63.2, ebulicao: 766.4, cs: 0.786, cl: 0.7763, cv: 0.5316, lf: 59.69, lv: 2035, fonte: "janaf", tabela: "K-001", de: 298.15 },
  { nome: "Rubídio", formula: "Rb", fusao: 39.5, ebulicao: 697.2, cs: 0.3415, cl: 0.3635, cv: 0.2432, lf: 25.66, lv: 839.9, fonte: "janaf", tabela: "Rb-001", de: 200 },
  { nome: "Césio", formula: "Cs", fusao: 28.4, ebulicao: 674.8, cs: 0.2221, cl: 0.2346, cv: 0.1564, lf: 15.7, lv: 509.1, fonte: "janaf", tabela: "Cs-001", de: 200 },
  { nome: "Bromo", formula: "Br2", fusao: -7.25, ebulicao: 59.4, cs: 0.3585, cl: 0.4752, cv: 0.2273, lf: 66.14, lv: 185, fonte: "janaf", tabela: "Br-038", de: 200 },
  { nome: "Iodo", formula: "I2", fusao: 113.6, ebulicao: 184.5, cs: 0.2291, cl: 0.3178, cv: 0.1473, lf: 61.14, lv: 165.3, fonte: "janaf", tabela: "I-023", de: 298.15 }
];

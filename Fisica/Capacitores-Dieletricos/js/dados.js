// Constante dielétrica (κ) e rigidez, em V/m, à temperatura ambiente. Onde a fonte dá uma faixa, está aqui o menor valor.
// rigidez null: a fonte não traz. Fonte: OpenStax, University Physics, volume 2, tabela 8.1.
const MATERIAIS = [
  { nome: "Ar seco", kappa: 1.00059, rigidez: 3e6 },
  { nome: "Teflon", kappa: 2.1, rigidez: 60e6 },
  { nome: "Parafina", kappa: 2.3, rigidez: 11e6 },
  { nome: "Poliestireno", kappa: 2.56, rigidez: 19.7e6 },
  { nome: "Náilon", kappa: 3.4, rigidez: 14e6 },
  { nome: "Papel", kappa: 3.7, rigidez: 16e6 },
  { nome: "Quartzo fundido", kappa: 3.78, rigidez: 8e6 },
  { nome: "Baquelite", kappa: 4.9, rigidez: 24e6 },
  { nome: "Vidro Pyrex", kappa: 5.6, rigidez: 14e6 },
  { nome: "Mica", kappa: 6, rigidez: 118e6 },
  { nome: "Neopreno", kappa: 6.7, rigidez: 15.7e6 },
  { nome: "Água", kappa: 80, rigidez: null },
  { nome: "Titanato de estrôncio", kappa: 310, rigidez: 8e6 }
];
// Constante dielétrica de solventes e a temperatura da medida, em °C.
// Fonte: tabela de solventes Burdick & Jackson, reproduzida pela Louisiana State University (macro.lsu.edu).
const SOLVENTES = [
  { nome: "Hexano", kappa: 1.88, celsius: 25 },
  { nome: "Tolueno", kappa: 2.38, celsius: 25 },
  { nome: "Clorofórmio", kappa: 4.81, celsius: 20 },
  { nome: "Acetato de etila", kappa: 6.02, celsius: 25 },
  { nome: "Tetraidrofurano", kappa: 7.58, celsius: 25 },
  { nome: "Diclorometano", kappa: 8.93, celsius: 25 },
  { nome: "Acetona", kappa: 20.7, celsius: 25 },
  { nome: "Etanol", kappa: 24.55, celsius: 25 },
  { nome: "Metanol", kappa: 32.7, celsius: 25 },
  { nome: "Acetonitrila", kappa: 37.5, celsius: 20 },
  { nome: "Dimetilsulfóxido", kappa: 46.68, celsius: 20 },
  { nome: "Água", kappa: 80.1, celsius: 20 }
];

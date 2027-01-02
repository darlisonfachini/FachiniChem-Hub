// O que falta em dados.js para pendurar cada substância: densidade usual (kg/m³, arredondada) e o jeito dela.
// Água e bismuto: os valores do roteiro. Gases a 25 °C e 1 atm, pela lei dos gases ideais.
// spins e T: os elétrons soltos e a temperatura usados só para dizer quanto a lupa amplia.
const AMOSTRAS = (() => {
  const EXTRAS = {
    "Água": [997, "liquido"], "Cobre": [8960, "solido"], "Bismuto": [9780, "solido"], "Chumbo": [11340, "solido"], "Diamante": [3510, "solido"], "Mercúrio": [13530, "liquido"],
    "Nitrogênio, gás a 1 atm": [1.145, "gas"], "Ar, 1 atm": [1.184, "gas"], "Oxigênio, gás a 1 atm": [1.308, "gas"], "Magnésio": [1740, "solido"], "Cálcio": [1550, "solido"],
    "Alumínio": [2700, "solido"], "Tungstênio": [19300, "solido"], "Cromo": [7190, "solido"], "Oxigênio líquido, 90 K": [1140, "liquido", 2, 90]
  };
  return SUSCEPTIBILIDADES.map(({ nome, chi }) => {
    const [rho, jeito, spins = 1, T = 298.15] = EXTRAS[nome];
    return { nome, chi, rho, jeito, spins, T };
  });
})();

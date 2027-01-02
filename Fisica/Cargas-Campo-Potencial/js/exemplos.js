// Exemplos da lista. Cargas em coulombs e posições em metros; "quadrado" é quanto vale cada quadrado da grade.
// "mostrar" são pontos que também precisam caber no palco.
const Exemplos = (() => {
  const NANO = 1e-9;
  const MICRO = 1e-6;
  const cm = valor => valor / 100;
  const carga = (q, x, y) => ({ q, x, y });
  const fileira = Array.from({ length: 6 }, (_, n) => cm(-10 + 4 * n));

  return [
    { nome: "Dipolo desigual", quadrado: 0.05, cargas: [carga(4 * NANO, 0, 0), carga(-1 * NANO, cm(30), 0)], mostrar: [[cm(-17), 0], [cm(63), 0], [cm(23), cm(28)], [cm(23), cm(-28)]], sonda: [cm(45), 0], selo: "nulo", escolhida: 1 },
    { nome: "Dipolo", quadrado: 0.02, cargas: [carga(NANO, cm(-5), 0), carga(-NANO, cm(5), 0)], mostrar: [[0, cm(11)], [0, cm(-11)]], sonda: [0, 0], selo: "dipolo" },
    { nome: "Duas cargas iguais", quadrado: 0.02, cargas: [carga(MICRO, cm(-5), 0), carga(MICRO, cm(5), 0)], mostrar: [[0, cm(11)], [0, cm(-11)]], sonda: [0, cm(5)], selo: "forcas" },
    { nome: "Triângulo equilátero", quadrado: 0.02, cargas: [carga(MICRO, 0, 0), carga(MICRO, cm(10), 0), carga(MICRO, cm(5), cm(5) * Math.sqrt(3))], mostrar: [[cm(5), cm(-6)], [cm(5), cm(14)]], sonda: [cm(5), cm(5)], selo: "forcas" },
    { nome: "Quadrupolo", quadrado: 0.02, cargas: [carga(NANO, cm(-5), cm(5)), carga(-NANO, cm(5), cm(5)), carga(NANO, cm(5), cm(-5)), carga(-NANO, cm(-5), cm(-5))], mostrar: [[0, cm(11)], [0, cm(-11)]], sonda: [cm(5), 0], selo: "nulo" },
    { nome: "Três cargas em ângulo reto", quadrado: 0.05, cargas: [carga(2 * MICRO, 0, 0), carga(-3 * MICRO, cm(30), 0), carga(5 * MICRO, 0, cm(40))], mostrar: [[0, cm(-10)], [0, cm(48)]], sonda: [cm(15), cm(15)], selo: "forcas" },
    { nome: "Par Na⁺ e Cl⁻", quadrado: 1e-10, cargas: [carga(1.602176634e-19, -1.41e-10, 0), carga(-1.602176634e-19, 1.41e-10, 0)], mostrar: [[0, 4.4e-10], [0, -4.4e-10]], sonda: [0, 0], selo: "energia" },
    { nome: "Duas placas", quadrado: 0.02, cargas: [...fileira.map(x => carga(NANO, x, cm(4))), ...fileira.map(x => carga(-NANO, x, cm(-4)))], mostrar: [[0, cm(10)], [0, cm(-10)]], sonda: [0, 0], selo: null }
  ];
})();

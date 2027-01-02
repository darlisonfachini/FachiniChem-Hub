// As partículas: elétron, próton, alfa, os íons de dados.js e uma com carga e massa escolhidas.
const Particulas = (() => {
  const L = Lorentz;
  const ALTO = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const alto = n => [...String(n)].map(algarismo => ALTO[algarismo]).join("");
  const cargaEscrita = n => `${Math.abs(n) === 1 ? "" : alto(Math.abs(n))}${n > 0 ? "⁺" : "⁻"}`;
  const maisComum = elemento => ISOTOPOS[elemento].lista.reduce((a, b) => (b[2] > a[2] ? b : a))[0];

  // p: { tipo: "eletron" | "proton" | "alfa" } ou { tipo: "ion", elemento, a, carga } ou { tipo: "outra", carga (em e), massa (em u) }.
  // Devolve { nome, simbolo, q, m }, no SI.
  function de(p) {
    if (p.tipo === "eletron") return { nome: "elétron", simbolo: "e⁻", q: -L.CARGA, m: L.M_ELETRON };
    if (p.tipo === "proton") return { nome: "próton", simbolo: "p⁺", q: L.CARGA, m: L.M_PROTON };
    if (p.tipo === "alfa") return { nome: "partícula alfa", simbolo: "α", q: 2 * L.CARGA, m: L.M_ALFA };
    if (p.tipo === "ion") {
      const isotopo = ISOTOPOS[p.elemento].lista.find(([a]) => a === p.a) || ISOTOPOS[p.elemento].lista[0];
      return doIsotopo(p.elemento, isotopo, p.carga);
    }
    return { nome: "partícula escolhida", simbolo: "q", q: p.carga * L.CARGA, m: p.massa * L.DALTON };
  }
  // A massa do íon é a do átomo menos a dos elétrons retirados.
  function doIsotopo(elemento, [a, massa, abundancia], carga) {
    return { nome: `íon ${alto(a)}${elemento}${cargaEscrita(carga)}`, simbolo: `${alto(a)}${elemento}${cargaEscrita(carga)}`, a, abundancia, q: carga * L.CARGA, m: massa * L.DALTON - carga * L.M_ELETRON };
  }
  const isotopos = (elemento, carga) => ISOTOPOS[elemento].lista.map(isotopo => doIsotopo(elemento, isotopo, carga));
  return { de, isotopos, alto, cargaEscrita, maisComum };
})();

// Os exemplos dos dois modos. Comprimentos em m, cargas em C.
const Exemplos = (() => {
  const nC = 1e-9;
  const cargas = (...lista) => lista.map(([q, x, y, z], n) => ({ id: `c${n + 1}`, q: q * nC, x: x / 100, y: y / 100, z: z / 100 }));
  const forma = (tipo, extra = {}) => ({ tipo, tamanho: tipo === "cubo" ? 0.18 : 0.1, altura: 0.2, a: 0.25, b: 0.12, c: 0.1, ...extra });
  const corpo = (geometria, camadas, extra = {}) => ({ geometria, pontual: 0, camadas, gaussiana: 0.05, referencia: null, sigma1: 1e-6, sigma2: -1e-6, distancia: 0.04, ...extra });
  return [
    { nome: "Carga perto da casca", modo: "superficie", estado: { forma: forma("massinha"), cargas: cargas([2, 2.5, -3, -1], [-1, 14, 5, 9]) }, selo: "dentro" },
    { nome: "Carga no centro de uma esfera", modo: "superficie", estado: { forma: forma("esfera"), cargas: cargas([1, 0, 0, 0]) } },
    { nome: "Carga no centro de um cubo", modo: "superficie", estado: { forma: forma("cubo"), cargas: cargas([1, 0, 0, 0]) }, face: 0 },
    { nome: "Carga fora", modo: "superficie", estado: { forma: forma("esfera"), cargas: cargas([2, 15, -2, 3]) }, selo: "linhas" },
    { nome: "Dipolo dentro: fluxo zero", modo: "superficie", estado: { forma: forma("esfera"), cargas: cargas([1, 4, 0, 0], [-1, -4, 0, 0]) }, selo: "zero" },
    { nome: "Carga no canto de um cubo", modo: "superficie", estado: { forma: forma("cubo", { tamanho: 0.12 }), cargas: cargas([1, 6, -6, 6]) }, selo: "canto" },
    { nome: "Esfera maciça", modo: "simetria", estado: corpo("esfera", [{ tipo: "volume", r: 0.1, rho: 1e-6, n: 0 }]) },
    { nome: "Esfera com ρ que cresce com r", modo: "simetria", estado: corpo("esfera", [{ tipo: "volume", r: 0.1, rho: 1e-6, n: 1 }]) },
    { nome: "Carga dentro de uma casca condutora", modo: "simetria", estado: corpo("esfera", [{ tipo: "vazio", r: 0.1 }, { tipo: "condutor", r: 0.12, carga: 0 }], { pontual: 2e-9 }) },
    { nome: "Cabo coaxial", modo: "simetria", estado: corpo("cilindro", [{ tipo: "condutor", r: 0.002, carga: 1e-8 }, { tipo: "vazio", r: 0.008 }, { tipo: "condutor", r: 0.01, carga: -1e-8 }], { gaussiana: 0.005 }) },
    { nome: "Plano com carga", modo: "simetria", estado: corpo("plano", [{ tipo: "casca", r: 0, sigma: 1e-6 }]) },
    { nome: "Duas placas paralelas", modo: "simetria", estado: corpo("placas", [], { gaussiana: 0.01 }) }
  ];
})();

// Os exemplos da lista. O primeiro abre com a página. Valores no SI; ângulos em graus.
const Exemplos = (() => {
  const massas = (elemento, extra = {}) => ({ elemento, carga: 1, tensao: 3000, B: 0.5, fenda: 1e-3, eixo: "lugar", escolhido: Particulas.maisComum(elemento), ...extra });
  const parado = [0, 1, 0];
  return [
    { nome: "Isótopos do cloro", exp: "massas", cima: true, ficha: "aparelho", estado: massas("Cl") },
    { nome: "Isótopos do neônio", exp: "massas", cima: true, ficha: "aparelho", estado: massas("Ne") },
    { nome: "Bromo: dois picos quase iguais", exp: "massas", cima: true, ficha: "aparelho", estado: massas("Br") },
    { nome: "Hélice do próton", exp: "livre", cima: false, selo: "forma", estado: { particula: { tipo: "proton" }, v: { modulo: 1e6, dir: [Math.sqrt(3), 0, 1] }, E: { modulo: 0, dir: parado }, B: { modulo: 1, dir: [0, 0, 1] } } },
    { nome: "Elétron em campo cruzado: cicloide", exp: "livre", cima: true, selo: "forma", estado: { particula: { tipo: "eletron" }, v: { modulo: 0, dir: [1, 0, 0] }, E: { modulo: 1000, dir: parado }, B: { modulo: 1e-3, dir: [0, 0, 1] } } },
    { nome: "Seletor em 2 × 10⁵ m/s", exp: "seletor", cima: true, selo: "passa", estado: { particula: { tipo: "proton" }, E: 1e5, B: 0.5, v: 2e5, leque: 0.3, comprimento: 0.013, vao: 0.004, fenda: 4e-4 } },
    { nome: "Cíclotron de prótons", exp: "ciclotron", cima: true, selo: "ritmo", estado: { particula: { tipo: "proton" }, B: 1.5, R: 0.5, tensao: 50000, desvio: 0 } },
    { nome: "Hall no cobre", exp: "hall", cima: false, selo: "sinal", estado: { sinal: -1, I: 10, B: 1, n: 8.49123e28, espessura: 1e-3, largura: 0.01 } },
    { nome: "Hall em um semicondutor", exp: "hall", cima: false, selo: "sinal", estado: { sinal: 1, I: 1e-3, B: 0.1, n: 1e22, espessura: 5e-4, largura: 0.005 } },
    { nome: "Motor simples", exp: "fio", cima: false, selo: "comutador", estado: { tipo: "espira", I: 2, B: 0.5, comprimento: 0.2, angulo: 90, voltas: 50, a: 0.05, b: 0.08, giro: 60, comutador: true } },
    { nome: "Força em um fio", exp: "fio", cima: false, selo: "forca", estado: { tipo: "fio", I: 5, B: 0.3, comprimento: 0.2, angulo: 30, voltas: 50, a: 0.05, b: 0.08, giro: 60, comutador: false } }
  ];
})();

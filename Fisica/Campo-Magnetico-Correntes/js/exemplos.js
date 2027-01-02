// Os exemplos de cada modo. O que não aparece aqui fica como no começo do modo.
const EXEMPLOS = (() => {
  const { novo } = ModoCampo;
  const grupo = "Campo em 3D";
  const um = (nome, tipo, extra, estado, selo = null) => ({ nome, grupo, modo: "campo", selo, estado: { objetos: [novo(tipo, "o1", extra)], proximo: 2, corte: { giro: CampoCena.giroInicial(tipo), d: 0 }, ...estado } });
  const { curva, caixa } = ModoAmpere;
  const deFios = (nome, lista, estado, selo = null) => ({ nome, grupo: "Lei de Ampère", modo: "ampere", selo, estado: { fios: lista.map((fio, n) => ({ id: `f${n + 1}`, R: 0, ...fio })), proximo: lista.length + 1, ...estado } });
  const emRoda = (quantos, raio, I) => Array.from({ length: quantos }, (_, n) => ({ x: raio * Math.cos(2 * Math.PI * n / quantos), y: raio * Math.sin(2 * Math.PI * n / quantos), I }));
  const fileira = (y, I) => Array.from({ length: 20 }, (_, n) => ({ x: Number(((n - 9.5) * 0.01).toFixed(4)), y, I }));
  const forca = (nome, estado, selo) => ({ nome, grupo: "Força entre fios", modo: "forca", selo, estado });
  return [
    { ...um("Solenoide de 200 voltas", "solenoide", {}, {}, "uniforme"), ficha: "o1" },
    um("Fio comprido", "fio", {}, { sonda: [0.05, 0, 0] }),
    um("Uma espira", "espira", {}, {}, "centro"),
    um("Bobinas de Helmholtz", "helmholtz", {}, {}, "uniforme"),
    um("Bobinas com correntes contrárias", "helmholtz", { contrario: true }, {}, "nulo"),
    um("Toroide", "toroide", {}, { sonda: [0.09986, 0.00523, 0] }, "infinito"),
    um("Espira quadrada", "quadrada", {}, {}, "centro"),
    um("Fio finito", "fio", { infinito: false, L: 0.2 }, { sonda: [0.05, 0, 0] }, "infinito"),
    deFios("Um fio", [{ x: 0, y: 0, I: 10 }], {}, "simetria"),
    deFios("Dois fios contrários", [{ x: -0.03, y: 0, I: 10 }, { x: 0.03, y: 0, I: -10 }], { curva: curva("circulo", 0, 0, 0.065) }, "zero"),
    deFios("Cabo coaxial", [{ x: 0, y: 0, I: 12, R: 0.003 }, ...emRoda(24, 0.0085, -0.5)], { meia: 0.012, nota: "coaxial", curva: curva("circulo", 0, 0, 0.0055) }, "dentro"),
    deFios("Solenoide em corte", [...fileira(0.03, 2), ...fileira(-0.03, -2)], { meia: 0.07, nota: "solenoide", curva: { forma: "livre", reta: true, pontos: caixa(0, 0.025, 0.04, 0.025) } }, "dentro"),
    deFios("Toroide em corte", [...emRoda(20, 0.028, 2), ...emRoda(20, 0.057, -2)], { meia: 0.07, nota: "toroide", curva: curva("circulo", 0, 0, 0.0425) }, "dentro"),
    forca("Fios no mesmo sentido", {}, "atraem"),
    forca("Fios em sentidos contrários", { I2: -10 }, "repelem"),
    forca("A antiga definição do ampere", { I1: 1, I2: 1, d: 1 }, "ampere")
  ];
})();

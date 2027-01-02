// As contas da amostra, dos íons e dos spins, no SI. Nada aqui toca na página. A histerese está em dominios.js.
const Calculo = (() => {
  const MU0 = 1.25663706127e-6;
  const KB = 1.380649e-23;
  const NA = 6.02214076e23;
  const MUB = 9.2740100657e-24;
  const HP = 6.62607015e-34;
  const G = 9.80665;
  const GAMA_H = 42.577478461e6; // próton, Hz/T
  const { PI, sqrt, tanh, abs, max, min } = Math;

  // ---- Amostra. B é o de dentro do material.
  function amostra(chi, B) {
    const H = B / (MU0 * (1 + chi));
    return { H, M: chi * H, B };
  }
  // Força por volume, para o lado em que o campo cresce se positiva.
  const forca = (chi, B, inclinacao) => chi / MU0 * B * inclinacao;
  // B·dB/dz que segura o peso, em módulo.
  const paraLevitar = (chi, rho) => (chi ? abs(MU0 * rho * G / chi) : Infinity);

  // ---- Íons em octaedro: elétrons em t₂g (três caixas) e e_g (duas). Devolve [[subindo, descendo]] nas cinco.
  function orbitais(d, forte) {
    const ordem = forte ? [0, 1, 2, 0, 1, 2, 3, 4, 3, 4] : [0, 1, 2, 3, 4, 0, 1, 2, 3, 4];
    const caixas = [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];
    for (const caixa of ordem.slice(0, d)) caixas[caixa][caixas[caixa][0] ? 1 : 0] = 1;
    return caixas;
  }
  const desemparelhados = (d, forte) => orbitais(d, forte).filter(([cima, baixo]) => cima !== baixo).length;
  const temDois = d => d >= 4 && d <= 7;
  const momento = n => sqrt(n * (n + 2)); // em magnétons de Bohr
  const curie = (n, T) => MU0 * NA * (momento(n) * MUB) ** 2 / (3 * KB * T); // m³/mol
  const paraCgs = chi => chi * 1e6 / (4 * PI); // cm³/mol
  // coth x, sem perder algarismos perto de zero: devolve coth x − 1/x.
  const langevin = x => (abs(x) < 1e-4 ? x / 3 : 1 / tanh(x) - 1 / x);
  // M/M_sat. coth a − 1/a nas duas parcelas: os 1/x se cancelam.
  function brillouin(J, x) {
    if (!J || !x) return 0;
    const [p, q] = [(2 * J + 1) / (2 * J), 1 / (2 * J)];
    return p * langevin(p * x) - q * langevin(q * x);
  }
  const xDeCampo = (n, B, T) => (T > 0 ? n * MUB * B / (KB * T) : 0); // g·J = n
  const alinhamento = (n, B, T) => brillouin(n / 2, xDeCampo(n, B, T));
  const retaDeCurie = (n, B, T) => (n / 2 + 1) / (3 * n / 2) * xDeCampo(n, B, T) || 0;
  // Evans: c em mol/m³, nu e dnu em Hz. O tubo fica ao longo de B₀.
  const deslocamento = (chi, c) => chi * c / 3;
  function evans({ dnu, nu, c, T }) {
    const chi = 3 * dnu / (nu * c);
    const mu = sqrt(3 * KB * T * chi / (MU0 * NA)) / MUB;
    const n = sqrt(1 + mu * mu) - 1;
    return { chi, mu, n, inteiro: max(0, Math.round(n)) };
  }

  // ---- Spins
  const larmor = (nucleo, B0) => GAMA_H * B0 * nucleo.xi / 100;
  const diferenca = (nu, T) => tanh(HP * nu / (2 * KB * T)); // spin ½
  // Quanto as setas se espalham em volta do campo para a média dos cossenos ser m: de 1 (qualquer lado) a 0 (todas juntas).
  function espalha(m) {
    if (m >= 1) return 0;
    let [a, b] = [0, 1];
    for (let k = 0; k < 40; k++) {
      const s = (a + b) / 2;
      if (Math.sin(PI * s) / (PI * s) > m) a = s;
      else b = s;
    }
    return (a + b) / 2;
  }
  const limita = (valor, menor, maior) => min(maior, max(menor, valor));
  return {
    MU0, KB, NA, MUB, HP, G, GAMA_H, amostra, forca, paraLevitar, orbitais, desemparelhados, temDois, momento, curie, paraCgs, langevin, brillouin, xDeCampo, alinhamento, retaDeCurie,
    deslocamento, evans, larmor, diferenca, espalha, limita
  };
})();

// Geometrias experimentais, em ångström. Da base CCCBDB do NIST (Computational Chemistry Comparison and Benchmark
// DataBase, https://cccbdb.nist.gov, DOI 10.18434/T47C7Z), lida em 30/12/2026 nas páginas "Experimental Geometry".
// As coordenadas são as da base. "fonte" é a referência original que ela cita para as distâncias e os ângulos.
const Dados = (() => {
  const ler = texto => texto.trim().split("\n").map(linha => {
    const [simbolo, x, y, z] = linha.trim().split(/\s+/);
    return { simbolo, x: Number(x), y: Number(y), z: Number(z) };
  });

  // Hexágono regular: C a 1,3970 Å e H a 2,4810 Å do centro (C–C = 1,397 e C–H = 1,084).
  const benzeno = [["C", 1.3970], ["H", 2.4810]].flatMap(([simbolo, raio]) => [0, 1, 2, 3, 4, 5].map(i => ({
    simbolo,
    x: raio * Math.cos(i * Math.PI / 3),
    y: raio * Math.sin(i * Math.PI / 3),
    z: 0
  })));

  const exemplos = [
    { id: "agua", nome: "Água, H₂O", fonte: "Hoy e Bunker, 1979", atomos: ler(`
      O 0 0 0.1173
      H 0 0.7572 -0.4692
      H 0 -0.7572 -0.4692`) },
    { id: "amonia", nome: "Amônia, NH₃", fonte: "Herzberg, 1966", atomos: ler(`
      N 0 0 0
      H 0 -0.9377 -0.3816
      H 0.8121 0.4689 -0.3816
      H -0.8121 0.4689 -0.3816`) },
    { id: "metano", nome: "Metano, CH₄", fonte: "Hirota, 1979", atomos: ler(`
      C 0 0 0
      H 0.6276 0.6276 0.6276
      H 0.6276 -0.6276 -0.6276
      H -0.6276 0.6276 -0.6276
      H -0.6276 -0.6276 0.6276`) },
    { id: "eteno", nome: "Eteno, C₂H₄", fonte: "Herzberg, 1966", atomos: ler(`
      C 0 0 0.6695
      C 0 0 -0.6695
      H 0 0.9289 1.2321
      H 0 -0.9289 1.2321
      H 0 0.9289 -1.2321
      H 0 -0.9289 -1.2321`) },
    { id: "etino", nome: "Etino, C₂H₂", fonte: "Kuchitsu, 1998", atomos: ler(`
      C 0 0 0.6013
      C 0 0 -0.6013
      H 0 0 1.6644
      H 0 0 -1.6644`) },
    { id: "formaldeido", nome: "Formaldeído, CH₂O", fonte: "Gurvich e outros, 1989", atomos: ler(`
      O 0 0 1.2050
      C 0 0 0
      H 0 0.9429 -0.5876
      H 0 -0.9429 -0.5876`) },
    { id: "monoxido", nome: "Monóxido de carbono, CO", fonte: "NIST Diatomic Spectral Database", atomos: ler(`
      C 0 0 0
      O 0 0 1.1282`) },
    { id: "nitrogenio", nome: "Nitrogênio, N₂", fonte: "Huber e Herzberg, 1979", atomos: ler(`
      N 0 0 0.5488
      N 0 0 -0.5488`) },
    { id: "benzeno", nome: "Benzeno, C₆H₆", fonte: "Herzberg, 1966", atomos: benzeno }
  ];

  // Distâncias de equilíbrio, em ångström, das moléculas de dois átomos: o campo de força não as monta.
  // Calculadas da constante rotacional Be da página "Experimental diatomic data" da mesma base (lida em 01/01/2027):
  // r = √(16,857629 / (μ · Be)), com a massa reduzida μ em u e Be em cm⁻¹. A chave é a fórmula de Hill e a carga.
  const DIATOMICAS = {
    "H2:0": 0.7414, "FH:0": 0.9169, "ClH:0": 1.2746, "HI:0": 1.6197, "F2:0": 1.4126, "Cl2:0": 1.9872, "I2:0": 2.6663,
    "ClF:0": 1.6283, "BrF:0": 1.7589, "BrCl:0": 2.1360, "ClI:0": 2.3209, "FI:0": 1.9098, "BrI:0": 2.4690,
    "N2:0": 1.0977, "NP:0": 1.4909, "P2:0": 1.8934, "CO:0": 1.1282, "CS:0": 1.5349, "NO:1": 1.0632, "HS:-1": 1.3433
  };

  return { exemplos, DIATOMICAS };
})();

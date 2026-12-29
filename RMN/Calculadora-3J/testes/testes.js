// Testes do cálculo. Abra testes.html no navegador para rodar.

const testes = [];
const teste = (nome, funcao) => testes.push({ nome, funcao });

function perto(valor, esperado, tolerancia) {
  if (!(Math.abs(valor - esperado) <= tolerancia)) {
    throw new Error(`esperado ${esperado} ± ${tolerancia}, veio ${valor}`);
  }
}

function igual(valor, esperado) {
  const [v, e] = [JSON.stringify(valor), JSON.stringify(esperado)];
  if (v !== e) throw new Error(`esperado ${e}, veio ${v}`);
}

// Quatro pontos p1-p2-p3-p4 com o diedro pedido.
// Olhando de p2 para p3, o sentido horário é positivo (convenção da IUPAC).
function pontosComDiedro(graus) {
  const rad = (graus * Math.PI) / 180;
  return [[1, 0, 0], [0, 0, 0], [0, 0, 1], [Math.cos(rad), Math.sin(rad), 1]];
}

// Molécula mínima H2-C0-C1-H3, com um confôrmero para cada ângulo.
function moleculaHCCH(angulos, energias) {
  return {
    atomos: ["C", "C", "H", "H"],
    ligacoes: [[0, 1, 1], [0, 2, 1], [1, 3, 1]],
    conformeros: angulos.map((angulo, i) => {
      const [h1, c1, c2, h2] = pontosComDiedro(angulo);
      return { energia: energias[i], xyz: [c1, c2, h1, h2] };
    }),
    parInicial: [2, 3],
    grupos: [],
    paresSemMedia: [],
    referencia: null,
  };
}

// H2-C0-C1(H3)(H4)(H5): um confôrmero, com os três H de C1 a 60, 180 e -60 graus.
function moleculaComMetila() {
  const hs = [60, 180, -60].map((angulo) => pontosComDiedro(angulo)[3]);
  return {
    atomos: ["C", "C", "H", "H", "H", "H"],
    ligacoes: [[0, 1, 1], [0, 2, 1], [1, 3, 1], [1, 4, 1], [1, 5, 1]],
    conformeros: [{ energia: 0, xyz: [[0, 0, 0], [0, 0, 1], [1, 0, 0], ...hs] }],
    parInicial: [2, 3],
    grupos: [[3, 4, 5]],
    paresSemMedia: [],
    referencia: { valor: 7, texto: "teste", url: "" },
  };
}

const tricloropropano = window.MOLECULAS.find((m) => m.id === "tricloropropano");
const jInicial = (mol, T) => Calculo.calcularJ(mol, ...mol.parInicial, T).j;

// H-C-C-H com os substituintes S1 a S4 da Fig. 2 do artigo de Haasnoot (1980).
// Cada item é um átomo ("O") ou um átomo com seus vizinhos (["C", "N"]).
function fragmento(grupos, phi) {
  const ponto = (graus, z) => [Math.cos((graus * Math.PI) / 180), Math.sin((graus * Math.PI) / 180), z];
  const mol = {
    atomos: ["C", "C", "H", "H"],
    ligacoes: [[0, 1, 1], [0, 2, 1], [1, 3, 1]],
    conformeros: [{ energia: 0, xyz: [[0, 0, 0], [0, 0, 1.5], ponto(0, -0.4), ponto(phi, 1.9)] }],
    grupos: [],
    paresSemMedia: [],
  };
  // S1 e S2 ficam a +120 e -120 graus de H1. Vistos do outro carbono, S3 e S4 trocam de lado.
  const lugares = [[0, 120, -0.4], [0, -120, -0.4], [1, phi - 120, 1.9], [1, phi + 120, 1.9]];
  grupos.forEach((grupo, i) => {
    const [atomo, ...seguintes] = [].concat(grupo);
    const [carbono, angulo, z] = lugares[i];
    const alfa = mol.atomos.push(atomo) - 1;
    mol.ligacoes.push([carbono, alfa, 1]);
    mol.conformeros[0].xyz.push(ponto(angulo, z));
    for (const beta of seguintes) {
      mol.ligacoes.push([alfa, mol.atomos.push(beta) - 1, 1]);
      mol.conformeros[0].xyz.push([0, 0, 9]);
    }
  });
  return mol;
}
const jHaasnoot = (grupos, phi) => Calculo.calcularJ(fragmento(grupos, phi), 2, 3, 298, "haasnoot").j;

// --- Haasnoot-Altona ---
// Calculadora da Universidade de Denver, que usa a mesma equação sem o efeito beta.
// Só os casos com três ou quatro substituintes, em que ela usa os mesmos conjuntos D e E.
for (const [grupos, phi, j] of [
  [["O", "C", "O", "C"], 60, 3.8],
  [["O", "C", "C", "O"], 180, 8.52],
  [["Cl", "Cl", "Cl", "C"], -60, 1.99],
  [["O", "C", "O", "C"], -60, 0.65],
]) {
  teste(`Haasnoot ${grupos.join("")} a ${phi}° dá ${j} Hz (Denver)`, () => perto(jHaasnoot(grupos, phi), j, 0.006));
}
// Tabela 3 do artigo: ciclo-hexanos monossubstituídos. CC é o carbono do anel, com um C seguinte.
const CC = ["C", "C"];
for (const [x, valores] of [
  ["Br", [4.1, 11.75, 3.25, 3.02]],
  ["Cl", [4.31, 11.51, 2.99, 3.23]],
  [["O", "C"], [4.71, 11.21, 2.39, 3.59]],
]) {
  // Na notação do artigo: XC/CH(56), XC/HC(174), XC/CH(304) e XC/HC(62).
  const casos = [[[CC, "H"], 56], [["H", CC], 174], [[CC, "H"], 304], [["H", CC], 62]];
  casos.forEach(([outros, phi], i) => {
    teste(`Haasnoot ciclo-hexil-${[].concat(x)[0]} a ${phi}° dá ${valores[i]} Hz (artigo)`, () =>
      perto(jHaasnoot([x, CC, ...outros], phi), valores[i], 0.02));
  });
}
teste("Haasnoot ciclo-hexano com o conjunto B dá 3,72 Hz a 56° (artigo)", () =>
  perto(jHaasnoot(["H", CC, CC, "H"], 56), 3.72, 0.02));
teste("Haasnoot: efeito beta e conjunto por número de substituintes", () => {
  const deltas = (grupos) =>
    Calculo.substituintes(fragmento(grupos, 60), 0, 2, 3).map((s) => Number(s.delta.toFixed(3)));
  // Tabela A2 de Syed e outros (2024): valina, com ácido livre e N; metionina, C-gama com S.
  igual(deltas(["N", ["C", "O", "O"], "C", "C"]), [0.85, -0.094, 0.4, 0.4]);
  igual(deltas(["H", ["C", "C", "N"], ["C", "S"], "H"]), [0, 0.225, 0.344, 0]);
});
teste("Haasnoot: o espelho da molécula dá o mesmo J", () => {
  const mol = fragmento(["O", "C", "Cl", "C"], 50);
  const espelho = { ...mol, conformeros: [{ energia: 0, xyz: mol.conformeros[0].xyz.map(([x, y, z]) => [-x, y, z]) }] };
  perto(Calculo.calcularJ(espelho, 2, 3, 298, "haasnoot").j, Calculo.calcularJ(mol, 2, 3, 298, "haasnoot").j, 1e-9);
});
teste("Haasnoot: trocar a ordem dos H do par não muda J", () => {
  const mol = fragmento(["O", "C", "Cl", "H"], 50);
  perto(Calculo.calcularJ(mol, 3, 2, 298, "haasnoot").j, Calculo.calcularJ(mol, 2, 3, 298, "haasnoot").j, 1e-9);
});
teste("Sem escolher equação, vale a Karplus simples", () =>
  perto(Calculo.calcularJ(fragmento(["O", "C", "O", "C"], 60), 2, 3, 298).j, 2.79, 0.001));
teste("Elemento sem eletronegatividade com fonte usa a Karplus simples", () => {
  const mol = fragmento(["P", "C", "O", "C"], 60);
  perto(Calculo.calcularJ(mol, 2, 3, 298, "haasnoot").j, 2.79, 0.001);
  igual(Calculo.avisoDaEquacao(mol, 2, 3), "sem-eletronegatividade");
});
teste("Curvas do painel: uma na Karplus, uma por orientação dos substituintes na Haasnoot", () => {
  igual(Calculo.curvasDoPar(tricloropropano, ...tricloropropano.parInicial, "haasnoot").length, 1);
  const etanol = window.MOLECULAS.find((m) => m.id === "etanol");
  igual(Calculo.curvasDoPar(etanol, ...etanol.parInicial, "karplus").length, 1);
  igual(Calculo.curvasDoPar(etanol, ...etanol.parInicial, "haasnoot").length, 2); // os dois H do CH2
});
teste("Todo ponto fica sobre uma das curvas do painel", () => {
  for (const mol of window.MOLECULAS) {
    const curvas = Calculo.curvasDoPar(mol, ...mol.parInicial, "haasnoot");
    for (const { phi, j } of Calculo.calcularJ(mol, ...mol.parInicial, 298, "haasnoot").pontos) {
      perto(Math.min(...curvas.map((curva) => Math.abs(curva(phi) - j))), 0, 1e-9);
    }
  }
});
teste("Aviso de poucos substituintes: etanol e dicloroetano sim, ciclo-hexano e tricloropropano não", () => {
  igual(Calculo.avisoDaEquacao(fragmento(["O", "H", "H", "H"], 60), 2, 3), "poucos-substituintes");
  igual(Calculo.avisoDaEquacao(fragmento(["Cl", "H", "Cl", "H"], 60), 2, 3), "poucos-substituintes");
  const anel = fragmento(["C", "H", "C", "H"], 60);
  anel.ligacoes.push([4, 6, 1]);
  igual(Calculo.avisoDaEquacao(anel, 2, 3), null);
  igual(Calculo.avisoDaEquacao(tricloropropano, ...tricloropropano.parInicial), null);
});

// --- Diedro ---
for (const angulo of [60, 180, -60, 0, 127.5]) {
  teste(`diedro construído com ${angulo}° é medido como ${angulo}°`, () =>
    perto(Calculo.diedroGraus(...pontosComDiedro(angulo)), angulo, 1e-6));
}

// --- Karplus ---
teste("Karplus a 180° dá 10,26 Hz", () => perto(Calculo.karplus(180), 10.26, 0.001));
teste("Karplus a 60° dá 2,79 Hz", () => perto(Calculo.karplus(60), 2.79, 0.001));
teste("Karplus a 90° dá 1,40 Hz", () => perto(Calculo.karplus(90), 1.4, 0.001));
teste("Karplus é igual para φ e -φ", () =>
  perto(Calculo.karplus(-60), Calculo.karplus(60), 1e-9));

// --- Boltzmann ---
teste("populações somam 1", () => {
  const p = Calculo.populacoes([0, 0.9, 1.4], 298);
  perto(p.reduce((a, b) => a + b), 1, 1e-12);
});
teste("energias iguais dão populações iguais", () =>
  igual(Calculo.populacoes([0, 0], 298), [0.5, 0.5]));
teste("diferença de energia igual a RT dá razão 1/e", () => {
  const [a, b] = Calculo.populacoes([0, 0.0019872 * 298], 298);
  perto(b / a, Math.exp(-1), 1e-9);
});

// --- ³J médio ---
teste("a média é dos J, não dos ângulos: 60° e 180° dão 6,525 Hz", () =>
  perto(jInicial(moleculaHCCH([60, 180], [0, 0]), 298), 6.525, 0.001));
teste("o confôrmero mais estável pesa mais", () => {
  const p = Calculo.populacoes([0, 1], 298);
  perto(jInicial(moleculaHCCH([60, 180], [0, 1]), 298), p[0] * 2.79 + p[1] * 10.26, 0.001);
});
teste("CH3 ideal dá 5,28 Hz, qualquer que seja o H escolhido", () => {
  const mol = moleculaComMetila();
  for (const h of [3, 4, 5]) perto(Calculo.calcularJ(mol, 2, h, 298).j, 5.28, 0.001);
});
teste("a população do confôrmero é dividida entre os seus pares", () => {
  const { pontos } = Calculo.calcularJ(moleculaComMetila(), 2, 3, 298);
  igual(pontos.map((p) => p.conformero), [0, 0, 0]);
  for (const p of pontos) perto(p.populacao, 1 / 3, 1e-12);
});
teste("inverter a ordem dos dois H não muda o J", () => {
  const [h1, h2] = tricloropropano.parInicial;
  perto(Calculo.calcularJ(tricloropropano, h2, h1, 298).j, jInicial(tricloropropano, 298), 1e-9);
});

// --- Escolha do par ---
const molComOH = {
  // H4-C0(H5)-C1(H6)-O2-H3
  atomos: ["C", "C", "O", "H", "H", "H", "H"],
  ligacoes: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [0, 4, 1], [0, 5, 1], [1, 6, 1]],
};
const casos = [
  ["H-C-C-H é aceito", [4, 6], "ok"],
  ["o mesmo H duas vezes", [4, 4], "mesmo"],
  ["um átomo que não é H", [4, 0], "nao-h"],
  ["dois H no mesmo carbono", [4, 5], "nao-vicinal"],
  ["H-C-O-H, também a três ligações", [6, 3], "heteroatomo"],
  ["H de OH como primeiro escolhido", [3, 6], "heteroatomo"],
];
for (const [nome, par, esperado] of casos) {
  teste(`par: ${nome} → ${esperado}`, () =>
    igual(Calculo.classificarPar(molComOH, ...par), esperado));
}

teste("cada H recusado sozinho tem o seu motivo", () => {
  igual([4, 3, 0].map((i) => Calculo.recusaDoH(molComOH, i)), [null, "heteroatomo", "nao-h"]);
});
teste("par: H de C=C → nao-sp3, em qualquer ordem", () => {
  // H3-C0(sp3)-C1(H4)=C2-H5
  const propeno = {
    atomos: ["C", "C", "C", "H", "H", "H"],
    ligacoes: [[0, 1, 1], [1, 2, 2], [0, 3, 1], [1, 4, 1], [2, 5, 1]],
  };
  igual(Calculo.classificarPar(propeno, 3, 4), "nao-sp3");
  igual(Calculo.classificarPar(propeno, 4, 3), "nao-sp3");
  igual(Calculo.classificarPar(propeno, 4, 5), "nao-sp3");
});

// --- Grupos equivalentes ---
teste("H fora de grupo fica sozinho e H de CH3 traz os três", () =>
  igual(Calculo.gruposDoPar(moleculaComMetila(), 2, 4), { a: [2], b: [3, 4, 5], pares: [[2, 3], [2, 4], [2, 5]], comMedia: true }));
teste("par marcado como sem média usa só os dois H, em qualquer ordem", () => {
  const mol = { ...moleculaComMetila(), grupos: [[2], [3, 4, 5]], paresSemMedia: [[0, 1]] };
  igual(Calculo.gruposDoPar(mol, 2, 4), { a: [2], b: [4], pares: [[2, 4]], comMedia: false });
  igual(Calculo.gruposDoPar(mol, 4, 2), { a: [4], b: [2], pares: [[4, 2]], comMedia: false });
});

// --- Valor experimental ---
teste("a referência vale para qualquer H do mesmo grupo, nas duas ordens", () => {
  const mol = moleculaComMetila();
  igual(Calculo.referenciaDoPar(mol, 2, 5), mol.referencia);
  igual(Calculo.referenciaDoPar(mol, 5, 2), mol.referencia);
});
teste("a referência não vale para outro par", () => {
  const hMetila = tricloropropano.grupos[0][0];
  const hCHCl = tricloropropano.parInicial[1];
  igual(Calculo.referenciaDoPar(tricloropropano, hMetila, hCHCl), null);
});

teste("a diferença bate com a subtração dos números mostrados na tela", () => {
  igual(Calculo.diferenca(5.25, 7), -1.7); // a tela mostra 5,3 e 7,0
  igual(Calculo.diferenca(3.852, 3.6), 0.3);
  igual(Calculo.diferenca(3.47, 3.5), 0);
});

// --- Multipleto ---
const linhas = (j, n) => Calculo.multipleto(j, n);
teste("dois vizinhos dão tripleto 1:2:1", () => {
  igual(linhas(7, 2).map((l) => l.posicao), [-7, 0, 7]);
  igual(linhas(7, 2).map((l) => l.intensidade), [0.25, 0.5, 0.25]);
});
teste("um vizinho dá dubleto separado por J", () =>
  igual(linhas(3.6, 1).map((l) => l.posicao), [-1.8, 1.8]));
teste("seis vizinhos com J = 0 dão sete linhas em zero, somando 1", () => {
  const l = linhas(0, 6);
  igual(l.length, 7);
  for (const { posicao } of l) perto(posicao, 0, 0);
  perto(l.reduce((s, x) => s + x.intensidade, 0), 1, 1e-12);
});

teste("linha isolada: altura no centro e metade dela a meia largura", () => {
  const linha = [{ posicao: 2, intensidade: 0.8 }];
  perto(Calculo.sinalEm(linha, 2, 0.5), 0.8, 1e-12);
  perto(Calculo.sinalEm(linha, 2.25, 0.5), 0.4, 1e-12);
  perto(Calculo.sinalEm(linha, 1.75, 0.5), 0.4, 1e-12);
});
teste("linhas sobrepostas se somam", () =>
  perto(Calculo.sinalEm(linhas(0, 2), 0, 0.5), 1, 1e-12));

// --- Molécula real ---
teste("tricloropropano: J sobe pelo menos 0,5 Hz de 200 a 400 K", () => {
  const diferenca = jInicial(tricloropropano, 400) - jInicial(tricloropropano, 200);
  if (!(diferenca >= 0.5)) throw new Error(`subiu só ${diferenca} Hz`);
});

const mol = (id) => window.MOLECULAS.find((m) => m.id === id);
const jDe = (id, T) => jInicial(mol(id), T);

teste("β-glicose tem J pelo menos 3 Hz maior que α-glicose", () => {
  const diferenca = jDe("beta-glicose", 298) - jDe("alfa-glicose", 298);
  if (!(diferenca > 3)) throw new Error(`diferença de ${diferenca} Hz`);
});
teste("etanol: J não muda com a temperatura", () =>
  perto(jDe("etanol", 400), jDe("etanol", 200), 0.1));
teste("butano: J do par anti cai pelo menos 0,5 Hz de 200 a 400 K", () => {
  const queda = jDe("butano", 200) - jDe("butano", 400);
  if (!(queda >= 0.5)) throw new Error(`caiu ${queda} Hz`);
});
teste("butano: CH2-CH2 não tem média", () =>
  igual(Calculo.gruposDoPar(mol("butano"), ...mol("butano").parInicial).comMedia, false));
teste("butano: o CH3 vê os dois H do CH2 (tripleto)", () => {
  const [ch3, , ch2] = mol("butano").grupos;
  const { b, comMedia } = Calculo.gruposDoPar(mol("butano"), ch3[0], ch2[0]);
  igual([b.length, comMedia], [2, true]);
});
teste("mentol: H1/H2 é um par anti, com J acima de 8 Hz", () => {
  if (!(jDe("mentol", 298) > 8)) throw new Error(`J = ${jDe("mentol", 298)} Hz`);
});

// --- Simetria ---
teste("população conta quantas vezes cada forma existe", () => {
  const p = Calculo.populacoes([0, 0], 298, [1, 2]);
  perto(p[0], 1 / 3, 1e-12);
  perto(p[1], 2 / 3, 1e-12);
});
teste("butano: grupos juntam os dois CH3 e os dois CH2", () =>
  igual(Simetria.analisar(mol("butano")).grupos, [[4, 5, 6, 11, 12, 13], [7, 8, 9, 10]]));
for (const id of ["tricloropropano", "etanol", "mentol", "alfa-glicose", "beta-glicose"]) {
  teste(`${id}: grupos automáticos iguais aos declarados`, () =>
    igual(Simetria.analisar(mol(id)).grupos, mol(id).grupos));
}
teste("par inicial automático: prefere H que não são equivalentes entre si", () => {
  const butano = { ...mol("butano"), ...Simetria.analisar(mol("butano")) };
  igual(Calculo.primeiroPar(butano), [4, 7]);
});
teste("par inicial automático: evita o CH3, cujo J quase não depende da conformação", () =>
  igual(Calculo.primeiroPar(tricloropropano), [9, 10]));
teste("par inicial automático: aceita H equivalentes se não houver outro par", () => {
  const etano = { ...moleculaHCCH([60], [0]), grupos: [[2, 3]] };
  igual(Calculo.primeiroPar(etano), [2, 3]);
});
teste("par inicial automático: null se não há H-C-C-H", () =>
  igual(Calculo.primeiroPar({ atomos: ["C", "H"], ligacoes: [[0, 1, 1]], grupos: [], paresSemMedia: [] }), null));
teste("multipleto com muitas linhas cabe no eixo, e o comum mantém 20 Hz", () => {
  igual([Calculo.limiteDoEixo(Calculo.multipleto(7, 3)), Calculo.limiteDoEixo(Calculo.multipleto(7, 9))], [20, 40]);
});
teste("número de simetria: 2 nas formas do butano, 1 nas do etanol e do mentol", () => {
  const numeros = (id) => {
    const { atomos, conformeros } = mol(id);
    return [...new Set(conformeros.map((c) => Simetria.numeroDeSimetria(atomos, c.xyz)))];
  };
  igual([numeros("butano"), numeros("etanol"), numeros("mentol")], [[2], [1], [1]]);
});
teste("rótulos trocados de um CH2 voltam ao lugar", () => {
  const mentol = mol("mentol");
  const { xyz } = mentol.conformeros[0];
  // Dois H do mesmo CH2 do anel, um deles vizinho de H1.
  const [c] = Calculo.vizinhos(mentol, mentol.parInicial[0]).flatMap((x) => Calculo.vizinhos(mentol, x))
    .filter((x) => Calculo.vizinhos(mentol, x).filter((v) => mentol.atomos[v] === "H").length === 2);
  const [h1, h2] = Calculo.vizinhos(mentol, c).filter((v) => mentol.atomos[v] === "H");
  const trocado = [...xyz];
  [trocado[h1], trocado[h2]] = [xyz[h2], xyz[h1]];
  igual(Simetria.uniformizar(mentol, xyz, trocado)[h1], xyz[h1]);
});

// --- Validação do SMILES ---
// Motivo da recusa, ou "aceita" seguido dos avisos.
function validar(smiles) {
  try {
    return ["aceita", ...Validacao.validar(smiles)].join("+");
  } catch (erro) {
    if (!(erro instanceof Validacao.MoleculaRecusada)) throw erro;
    return erro.motivo;
  }
}
const VALIDACAO = [
  ["texto que não é SMILES", "xyz", "invalido"],
  ["SMILES seguido de um nome", "CCO etanol", "invalido"],
  ["anel que não fecha", "C1CCCC", "invalido"],
  ["átomo curinga", "CCC*", "invalido"],
  ["duas moléculas", "CCO.CC", "varias"],
  ["sal", "CC(=O)[O-].[Na+]", "varias"],
  ["cátion", "CC[NH3+]", "carga"],
  ["aminoácido como zwitteríon", "C[C@H]([NH3+])C(=O)[O-]", "carga"],
  ["nitro, em que as cargas são só da escrita", "CCC[N+](=O)[O-]", "aceita"],
  ["radical", "CC[CH2]", "radical"],
  ["deutério", "[2H]CCO", "isotopo"],
  ["boro, fora do MMFF94", "CCB(O)O", "atomo"],
  ["31 átomos pesados", "C1CCCCC1".repeat(5) + "C", "tamanho"],
  ["9 ligações giráveis", "CCCCCCCCCCCC", "tamanho"],
  ["8 ligações giráveis", "CCCCCCCCCCC", "aceita"],
  ["benzeno", "c1ccccc1", "sem-par"],
  ["neopentano", "CC(C)(C)C", "sem-par"],
  ["propeno: só um carbono sp³", "CC=C", "sem-par"],
  ["um centro indefinido, nenhum definido", "CCC(C)O", "aceita+centro"],
  ["um centro definido", "CC[C@H](C)O", "aceita"],
  ["dois centros indefinidos", "CC(O)C(C)O", "estereo"],
  ["um definido e um indefinido são diastereômeros", "CC(O)[C@H](C)O", "estereo"],
  ["cis/trans no anel sem definição", "CC1CCC(O)CC1", "estereo"],
  ["C=C sem E/Z", "CC(C)C=CC", "estereo"],
  ["C=C com E", "CC(C)/C=C/C", "aceita"],
  ["ciclo-hexeno, em que só existe Z", "C1CCC=CC1", "aceita"],
  ["norbornano: as pontes só permitem uma forma", "C1CC2CCC1C2", "aceita+centro"],
  ["triciclo endo ou exo", "C1CC2C(C1)C1CCC2C1", "estereo"],
  ["anidrido endo ou exo", "O=C1OC(=O)C2C1C1CCC2C1", "estereo"],
  ["biciclo fundido: cis ou trans", "C1CC2CCC2C1", "estereo"],
  ["aleno", "CCC=C=CC", "aleno"],
  ["carbodiimida", "CCN=C=NCC", "aceita"],
  ["2-metilnorbornano: endo ou exo", "CC1CC2CCC1C2", "estereo"],
  ["decalina: cis ou trans", "C1CCC2CCCCC2C1", "estereo"],
  ["ciclopropano", "CC1CC1", "aceita+anel-de-3"],
  ["anel de 7", "C1CCCCCC1", "aceita"],
  ["anel de 12", "C1CCCCCCCCCCC1", "aceita+anel-grande"],
];
for (const [nome, smiles, esperado] of VALIDACAO) {
  teste(`SMILES: ${nome} → ${esperado}`, () => igual(validar(smiles), esperado));
}
teste("toda recusa e todo aviso têm uma mensagem", () => {
  for (const [, , resultado] of VALIDACAO) {
    for (const codigo of resultado.split("+").filter((c) => c !== "aceita")) {
      if (!Validacao.MENSAGENS[codigo]) throw new Error(`falta a mensagem de "${codigo}"`);
    }
  }
});

// --- Estereoisômeros ---
for (const { smiles, opcoes, aquirais } of window.REFERENCIA_ISOMEROS) {
  teste(`Isômeros de ${smiles}: ${opcoes} opções, ${aquirais} iguais ao espelho, como no RDKit`, async () => {
    const lista = await Isomeros.listar(smiles);
    igual([lista.length, lista.filter((o) => o.igualAoEspelho).length], [opcoes, aquirais]);
  });
}
teste("Reconhece o isômero montado em 3D: inositol simétrico sim, ponte impossível não", () => {
  igual(Conformeros.podeMontar("O[C@@H]([C@H]([C@H]([C@@H]([C@H]1O)O)O)O)[C@@H]1O"), true);
  igual(Conformeros.podeMontar("O[C@@H]1[C@@H](CC2)C[C@@H]2C1"), true);
  igual(Conformeros.podeMontar("O[C@@H]1[C@@H](CC2)C[C@H]2C1"), false);
});
teste("As opções não têm nada por definir e são moléculas diferentes", async () => {
  const lista = await Isomeros.listar("CC1CCC(C(C)C)C(O)C1");
  for (const { smiles } of lista) igual(Validacao.validar(smiles), []);
  igual(new Set(lista.map((o) => OCL.Molecule.fromSmiles(o.smiles).getIDCode())).size, lista.length);
});
teste("Opções trazem a descrição dos centros e das duplas", async () => {
  igual((await Isomeros.listar("CC(O)C(C)O")).map((o) => o.descricao).sort(), ["R,R", "R,S"]);
  igual((await Isomeros.listar("CCC=CC")).map((o) => o.descricao).sort(), ["E", "Z"]);
});
teste("Só é par de enantiômeros quando o nome não definiu nenhum centro", async () => {
  igual((await Isomeros.listar("CCC(C)O")).map((o) => o.par), [true]);
  igual((await Isomeros.listar("CC[C@@H](C)O")).map((o) => o.par), [false]);
  igual((await Isomeros.listar("OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O")).map((o) => o.par), [false, false]);
});
teste("Isômeros demais: pede um nome mais específico, sem demorar", async () => {
  const antes = performance.now();
  for (const smiles of ["OC(C)C(O)C(O)C(O)C(O)C(O)C(N)C(F)CC", "CC1C(O)C2C(C)C(F)C1C2Cl"]) {
    igual(await motivoDe(Isomeros.listar(smiles)), "isomeros-demais");
  }
  if (performance.now() - antes > 5000) throw new Error("demorou demais");
});
teste("Listar isômeros recusa antes o que o modelo não cobre", async () =>
  igual(await motivoDe(Isomeros.listar("OCC(O)C(O)C(O)C(O)CCCCCCCCCCCCCCCCCCCCCCCCCC")), "tamanho"));
teste("Amina em ponte: o N não é um centro a definir", () => igual(Validacao.validar("OC1CN2CCC1CC2"), ["centro"]));

const motivoDe = async (promessa) => {
  try {
    await promessa;
  } catch (erro) {
    return erro.motivo ?? String(erro);
  }
  return "nenhum";
};

// --- Execução ---
async function executar() {
  let falhas = 0;
  const lista = document.getElementById("lista");
  for (const { nome, funcao } of testes) {
    const item = document.createElement("li");
    try {
      await funcao();
      item.className = "passou";
      item.textContent = nome;
    } catch (erro) {
      falhas += 1;
      item.className = "falhou";
      item.textContent = `${nome}: ${erro.message}`;
    }
    lista.append(item);
  }
  const resumo = document.getElementById("resumo");
  resumo.className = falhas ? "resumo-falhou" : "resumo-passou";
  resumo.textContent = falhas
    ? `${falhas} de ${testes.length} testes falharam`
    : `Todos os ${testes.length} testes passaram`;
}
executar();

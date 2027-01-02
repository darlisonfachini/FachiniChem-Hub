const testes = [];
const teste = (nome, funcao) => testes.push({ nome, funcao });

function igual(valor, esperado) {
  const [v, e] = [JSON.stringify(valor), JSON.stringify(esperado)];
  if (v !== e) throw new Error(`esperado ${e}, veio ${v}`);
}
function perto(valor, esperado, tolerancia) {
  if (!(Math.abs(valor - esperado) <= tolerancia)) throw new Error(`esperado ${esperado}, veio ${valor}`);
}

teste("lê as escritas comuns", () =>
  igual(["0,1", " 0.1 ", "1,5e-3", "−2", "2 x 10^3"].map(Numeros.ler), [0.1, 0.1, 0.0015, -2, 2000]));
teste("recusa vazio, texto e separador duplo", () =>
  igual(["", "abc", "1.234,5", "1,2,3", "5 g"].map(Numeros.ler), [null, null, null, null, null]));
teste("mostra números em português", () =>
  igual([0, 24.789570, -0.5, 4e-8, 123456, 9.9999].map(n => Numeros.formatar(n)),
    ["0", "24,79", "−0,5000", "4,000 × 10⁻⁸", "1,235 × 10⁵", "10,00"]));

// --- Valores de conferência, feitos com o PySCF 2.15.1. ---
const TOLERANCIA = { energia: 2e-5, orbital: 5e-5 };
const xyzDe = nome => Geometria.escreverXyz(Dados.exemplos.find(exemplo => exemplo.id === nome).atomos);
const agua = xyzDe("agua");
const benzeno = xyzDe("benzeno");

async function conferirConta(xyz, metodo, base, [energia, homo, lumo, funcoes], carga = 0) {
  const resposta = await Occ.calcular({ xyz, metodo, base, carga });
  const { homo: achadoHomo, lumo: achadoLumo } = Calculo.fronteira(resposta);
  perto(resposta.energia, energia, TOLERANCIA.energia);
  perto(achadoHomo, homo, TOLERANCIA.orbital);
  perto(achadoLumo, lumo, TOLERANCIA.orbital);
  igual(resposta.funcoes, funcoes);
  return resposta;
}
async function recusa(funcao, trecho) {
  let mensagem = null;
  try { await funcao(); } catch (erro) { mensagem = erro.message; }
  if (mensagem === null || !mensagem.includes(trecho)) throw new Error(`esperava recusa com "${trecho}", veio ${mensagem}`);
}

teste("deitar não muda distâncias nem quiralidade, e põe o comprimento em x", async () => {
  const { atomos } = await Geometria.deSmiles("C[C@H](N)C(=O)O");
  const torta = atomos.map(({ simbolo, x, y, z }) => ({ simbolo, x: 0.6 * x - 0.8 * y + 3, y: 0.48 * x + 0.36 * y - 0.8 * z, z: 0.64 * x + 0.48 * y + 0.6 * z }));
  const reta = Geometria.deitar(torta);
  const distancia = (lista, i, j) => Math.hypot(lista[i].x - lista[j].x, lista[i].y - lista[j].y, lista[i].z - lista[j].z);
  atomos.forEach((_, i) => atomos.forEach((_, j) => perto(distancia(reta, i, j), distancia(torta, i, j), 1e-9)));
  const volume = lista => {
    const [a, b, c] = [1, 2, 3].map(i => ["x", "y", "z"].map(eixo => lista[i][eixo] - lista[0][eixo]));
    return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  };
  perto(volume(reta), volume(torta), 1e-9);
  const espalhar = eixo => reta.reduce((soma, atomo) => soma + atomo[eixo] ** 2, 0);
  if (!(espalhar("x") >= espalhar("y") && espalhar("y") >= espalhar("z"))) throw new Error("eixos fora de ordem");
  const linear = Geometria.deitar([0, 1, 2].map(i => ({ simbolo: "C", x: i, y: i, z: i })));
  perto(Math.abs(linear[2].x), Math.sqrt(3), 1e-9);
});

teste("abre a biblioteca OCC", () => Occ.iniciar(OccDados));
teste("água, HF/STO-3G", () => conferirConta(agua, "hf", "sto-3g", [-74.963023, -0.39124, 0.60517, 7]));
teste("água, HF/6-31G(d,p)", () => conferirConta(agua, "hf", "6-31g(d,p)", [-76.023127, -0.49712, 0.21199, 25]));
teste("água, B3LYP/6-31G(d,p)", () => conferirConta(agua, "b3lyp", "6-31g(d,p)", [-76.419626, -0.29227, 0.06751, 25]));
teste("a norma do orbital fica perto de 1", async () => {
  await Occ.calcular({ xyz: agua, metodo: "hf", base: "6-31g" });
  perto((await Occ.cubo({ orbital: 4, xyz: agua })).norma, 1, 0.01);
});
teste("girar e deslocar a molécula não muda a energia", async () => {
  const [seno, cosseno] = [Math.sin(0.7), Math.cos(0.7)];
  const girados = Geometria.lerXyz(agua).map(({ simbolo, x, y, z }) => ({ simbolo, x: x + 1, y: cosseno * y - seno * z, z: seno * y + cosseno * z }));
  await conferirConta(Geometria.escreverXyz(girados), "hf", "6-31g(d,p)", [-76.023127, -0.49712, 0.21199, 25]);
});
teste("benzeno, HF/STO-3G: energia e HOMO formado por um par", async () => {
  const resposta = await conferirConta(benzeno, "hf", "sto-3g", [-227.890601, -0.27914, 0.26811, 36]);
  igual(resposta.ocupados, 21);
  igual(Calculo.mesmaEnergia(resposta, 20), [19, 20]);
  igual(Calculo.mesmaEnergia(resposta, 20).length, 2);
  perto((await Occ.cubo({ orbital: 20, xyz: benzeno })).norma, 1, 0.01);
});
teste("sem convergência vira erro, e não energia", () =>
  recusa(() => Occ.calcular({ xyz: "2\n\nF 0 0 0\nF 0 0 9\n", metodo: "hf", base: "6-31g" }), "não convergiu"));
teste("cancelar encerra a conta, e a biblioteca abre de novo", async () => {
  const conta = Occ.calcular({ xyz: benzeno, metodo: "b3lyp", base: "6-31g(d,p)" });
  setTimeout(Occ.encerrar, 200);
  await recusa(() => conta, "cancelada");
  await Occ.iniciar(OccDados);
  await conferirConta(agua, "hf", "sto-3g", [-74.963023, -0.39124, 0.60517, 7]);
});

// --- Contagens ---
teste("conta as funções de base como a biblioteca", async () => {
  const moleculas = { CH3Br: "5\n\nC 0 0 0\nBr 0 0 1.94\nH 1.03 0 -0.34\nH -0.51 0.89 -0.34\nH -0.51 -0.89 -0.34\n", agua, H2S: "3\n\nS 0 0 0\nH 0 0.96 0.93\nH 0 -0.96 0.93\n", HCl: "2\n\nCl 0 0 0\nH 0 0 1.27\n", HF: "2\n\nF 0 0 0\nH 0 0 0.92\n", PN: "2\n\nP 0 0 0\nN 0 0 1.49\n", CO: xyzDe("monoxido") };
  for (const [nome, xyz] of Object.entries(moleculas)) for (const base of ["sto-3g", "6-31g", "6-31g(d,p)", "def2-svp"]) {
    const { funcoes, ocupados } = await Occ.calcular({ xyz, metodo: "hf", base });
    const atomos = Geometria.lerXyz(xyz);
    igual([nome, base, Calculo.contarFuncoes(atomos, base), Calculo.contarEletrons(atomos)], [nome, base, funcoes, 2 * ocupados]);
  }
});
teste("fórmula e elétrons dos exemplos", () =>
  igual(Dados.exemplos.map(({ atomos }) => [Calculo.formula(atomos), Calculo.contarEletrons(atomos)]),
    [["H₂O", 10], ["H₃N", 10], ["CH₄", 10], ["C₂H₄", 16], ["C₂H₂", 14], ["CH₂O", 16], ["CO", 14], ["N₂", 14], ["C₆H₆", 42]]));
teste("distâncias dos exemplos são as da fonte", () => {
  const distancia = (nome, i, j) => {
    const { atomos } = Dados.exemplos.find(exemplo => exemplo.id === nome);
    return Math.hypot(...["x", "y", "z"].map(eixo => atomos[i][eixo] - atomos[j][eixo]));
  };
  for (const [nome, i, j, esperada] of [
    ["agua", 0, 1, 0.9578], ["amonia", 0, 1, 1.0124], ["amonia", 1, 2, 1.6242], ["metano", 0, 1, 1.0870], ["metano", 1, 2, 1.7751],
    ["eteno", 0, 1, 1.3390], ["eteno", 0, 2, 1.0860], ["eteno", 2, 4, 2.4642], ["etino", 0, 1, 1.2026], ["etino", 0, 2, 1.0631],
    ["formaldeido", 0, 1, 1.2050], ["formaldeido", 1, 2, 1.1110], ["monoxido", 0, 1, 1.1282], ["nitrogenio", 0, 1, 1.0977],
    ["benzeno", 0, 1, 1.3970], ["benzeno", 0, 6, 1.0840]
  ]) perto(distancia(nome, i, j), esperada, 0.0002);
});
teste("todos os exemplos são aceitos", () => Dados.exemplos.forEach(({ atomos }) => Calculo.conferir(atomos)));
teste("o tempo estimado cresce com a molécula e a base", () => {
  const [menor, maior] = ["agua", "benzeno"].map(nome => Geometria.lerXyz(xyzDe(nome)));
  const tempos = [Calculo.estimarSegundos(menor, "hf", "sto-3g"), Calculo.estimarSegundos(maior, "hf", "sto-3g"), Calculo.estimarSegundos(maior, "hf", "6-31g(d,p)"), Calculo.estimarSegundos(maior, "b3lyp", "6-31g(d,p)")];
  igual(tempos, [...tempos].sort((a, b) => a - b));
});

// --- XYZ ---
teste("lê XYZ com e sem cabeçalho, com vírgula e com colunas a mais", () => {
  const esperado = [{ simbolo: "O", x: 0, y: 0, z: 0.1173 }, { simbolo: "H", x: 0, y: 0.7572, z: -0.4692 }];
  igual(Geometria.lerXyz("2\ncomentário\nO 0 0 0.1173\nH 0 0.7572 -0.4692"), esperado);
  igual(Geometria.lerXyz("o 0 0 0,1173 0.5\r\nh\t0 0,7572 −0,4692\r\n\r\n"), esperado);
  igual(Geometria.lerXyz("2\n\nO 0 0 1.173e-1\nH 0 0.7572 -0.4692\n"), esperado);
});
teste("recusa XYZ com defeito", async () => {
  await recusa(() => Geometria.lerXyz("  "), "vazi");
  await recusa(() => Geometria.lerXyz("3\n\nO 0 0 0\nH 0 0 1"), "3 átomos");
  await recusa(() => Geometria.lerXyz("2\n\nO 0 0 0\nH 0 0"), "linha 4");
  await recusa(() => Geometria.lerXyz("2\n\nO 0 0 0\nH 0 a 1"), "linha 4");
  await recusa(() => Geometria.lerXyz("2\n\nO 0 0 0\n1H 0 0 1"), "linha 4");
});

// --- Recusas ---
const atomosDe = (...simbolos) => simbolos.map((simbolo, i) => ({ simbolo, x: 0, y: 0, z: 1.2 * i }));
teste("recusa elemento, carga, elétrons ímpares e átomos sobrepostos", async () => {
  await recusa(() => Calculo.conferir(atomosDe("Na", "Cl")), "Na");
  await recusa(() => Calculo.conferir(atomosDe("O", "H")), "ímpar");
  await recusa(() => Calculo.conferir(atomosDe("O", "H", "H"), 1), "ímpar");
  await recusa(() => Calculo.conferir(atomosDe("O", "H", "H"), 4), "−2 a +2");
  await recusa(() => Calculo.conferir(atomosDe("O", "H", "H"), 0.5), "−2 a +2");
  await recusa(() => Calculo.conferir(atomosDe("H"), 1), "suficientes");
  await recusa(() => Calculo.conferir([{ simbolo: "H", x: 0, y: 0, z: 0 }, { simbolo: "H", x: 0, y: 0, z: 0.1 }]), "perto demais");
  await recusa(() => Calculo.conferir([{ simbolo: "H", x: 0, y: 0, z: 0 }, { simbolo: "H", x: 0, y: 0, z: 60 }]), "espalhada");
  Calculo.conferir(atomosDe("H", "H"));
  Calculo.conferir(atomosDe("O", "H"), -1);
});
teste("recusa a base que não existe para o elemento e a conta grande demais", async () => {
  await recusa(() => Calculo.conferirBase(atomosDe("I", "I"), "6-31g"), "não existe para I");
  await recusa(() => Calculo.conferirBase(atomosDe("I", "I"), "6-31g(d,p)"), "não existe para I");
  Calculo.conferirBase(atomosDe("I", "I"), "def2-svp");
  const muitos = atomosDe(...Array(Calculo.MAXIMO_DE_FUNCOES / 5).fill("C"));
  Calculo.conferirBase(muitos, "sto-3g"); // no limite exato, cabe
  await recusa(() => Calculo.conferirBase(muitos, "6-31g"), "e cabe");
  await recusa(() => Calculo.conferirBase([...muitos, ...atomosDe("H")], "sto-3g"), "grande demais até");
});
teste("recusa espécies pares com elétrons desemparelhados", async () => {
  for (const simbolos of [["O", "O"], ["S", "S"], ["S", "O"], ["C", "H", "H"], ["N", "H"], ["P", "H"], ["N", "F"], ["O"], ["C"], ["S"]]) {
    await recusa(() => Calculo.conferir(atomosDe(...simbolos)), "desemparelhados");
  }
  await recusa(() => Calculo.conferir(atomosDe("O", "H"), 1), "desemparelhados");
  await recusa(() => Calculo.conferir(atomosDe("N", "O"), -1), "desemparelhados");
});
teste("fórmula com carga", () => igual(
  [[["N", "H", "H", "H", "H"], 1], [["C", "O", "O"], -2], [["Cl"], -1], [["O", "H", "H"], 0]].map(([simbolos, carga]) => Calculo.formula(atomosDe(...simbolos), carga)),
  ["H₄N⁺", "CO₂²⁻", "Cl⁻", "H₂O"]));

// --- SMILES ---
teste("SMILES vira 3D com distâncias razoáveis", async () => {
  const { atomos: etanol, modo } = await Geometria.deSmiles("CCO");
  igual([Calculo.formula(etanol), modo], ["C₂H₆O", "campo"]);
  const [a, b] = etanol;
  perto(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), 1.52, 0.03);
  igual(Calculo.formula((await Geometria.deSmiles("O")).atomos), "H₂O");
  igual(Calculo.formula((await Geometria.deSmiles("C[N+](=O)[O-]")).atomos), "CH₃NO₂");
});
teste("o mesmo SMILES dá sempre a mesma geometria", async () => igual(await Geometria.deSmiles("CCO"), await Geometria.deSmiles("CCO")));
teste("íons por SMILES trazem a carga", async () => {
  for (const [smiles, carga] of [["[NH4+]", 1], ["CC(=O)[O-]", -1], ["[NH3+]CC(=O)[O-]", 0], ["[O-]C(=O)C(=O)[O-]", -2]]) igual([smiles, (await Geometria.deSmiles(smiles)).carga], [smiles, carga]);
});
teste("moléculas de dois átomos usam a distância experimental", async () => {
  for (const [smiles, esperada] of [["Cl", 1.2746], ["[H][H]", 0.7414], ["N#N", 1.0977], ["[C-]#[O+]", 1.1282], ["II", 2.6663]]) {
    const { atomos: [a, b], modo } = await Geometria.deSmiles(smiles);
    igual(modo, "dados");
    perto(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), esperada, 1e-4);
  }
});
teste("recusa SMILES com defeito, radical, mistura, valência e elemento", async () => {
  await recusa(() => Geometria.deSmiles(""), "Escreva");
  await recusa(() => Geometria.deSmiles("C1CC"), "SMILES");
  await recusa(() => Geometria.deSmiles("xyz"), "SMILES");
  await recusa(() => Geometria.deSmiles("C*"), "indefinido");
  await recusa(() => Geometria.deSmiles("O.O"), "uma molécula");
  await recusa(() => Geometria.deSmiles("O=O"), "desemparelhados");
  await recusa(() => Geometria.deSmiles("[CH3]"), "desemparelhados");
  await recusa(() => Geometria.deSmiles("[CH2]"), "desemparelhados");
  await recusa(() => Geometria.deSmiles("C(C)(C)(C)(C)C"), "ligações demais");
  await recusa(() => Geometria.deSmiles("C[Si](C)(C)C"), "Si");
  await recusa(() => Geometria.deSmiles("Br"), "XYZ");
});

// --- Andamento e cartões ---
teste("o avanço vai de 0 a quase 1 e não volta do limite", () => {
  igual([Calculo.avanco(1e-1, 1e-1, 1e-5), Calculo.avanco(1e-1, 1e-3, 1e-5), Calculo.avanco(1e-1, 1e-9, 1e-5), Calculo.avanco(1e-6, 1e-6, 1e-5)], [0, 0.5, 0.99, 0]);
});
teste("a conta avisa cada etapa, com o erro caindo", async () => {
  const etapas = [];
  const { energia } = await Occ.calcular({ xyz: agua, metodo: "b3lyp", base: "6-31g", precisao: Calculo.PRECISAO.normal }, etapa => etapas.push(etapa));
  igual(etapas.map(({ numero }) => numero), etapas.map((_, i) => i + 1));
  if (!(etapas.length > 3 && etapas.at(-1).erro < 1e-4)) throw new Error(JSON.stringify(etapas));
  perto(etapas.at(-1).energia, energia, 1e-6);
});
// --- Íons, Br, I e def2-SVP: parte dos 34 casos de casos-conferencia.json, feitos com o PySCF 2.15.1. ---
const CONFERIDOS = [
  ["acetato | hf/sto-3g", "7\nCC(=O)[O-]\nC -1.188014 3.163621 -0.513309\nC -0.581273 4.533417 -0.263823\nO -1.399264 5.493856 -0.323870\nO 0.658883 4.539055 -0.028906\nH -0.432365 2.374868 -0.448112\nH -1.635149 3.132585 -1.511374\nH -1.964379 2.961154 0.230526\n", -1, "hf", "sto-3g", [-224.0413605, 0.084461, 0.661825, 23]],
  ["metilamonio | b3lyp/6-31g(d,p)", "8\nC[NH3+]\nC 2.259963 1.274555 -1.486244\nN 2.509498 0.585714 -0.205304\nH 1.389237 1.919604 -1.354419\nH 2.072421 0.511972 -2.244480\nH 3.148832 1.859715 -1.729406\nH 3.323296 -0.040037 -0.268634\nH 2.693663 1.257241 0.551650\nH 1.701643 0.015149 0.076951\n", 1, "b3lyp", "6-31g(d,p)", [-96.2265404, -0.626055, -0.188074, 60]],
  ["glicina zwitterion | hf/6-31g", "10\n[NH3+]CC(=O)[O-]\nN 0.643547 1.749926 -5.198584\nC 2.036627 1.165461 -5.293676\nC 2.671934 1.589415 -6.638505\nO 3.828446 1.190088 -6.879322\nO 1.841435 2.311108 -7.285351\nH 0.600515 2.259365 -6.121836\nH 0.542767 2.456933 -4.471686\nH -0.097928 1.051174 -5.217502\nH 2.604033 1.555784 -4.445339\nH 1.931338 0.079813 -5.228423\n", 0, "hf", "6-31g", [-282.6515745, -0.36707, 0.126656, 55]],
  ["bromometano | hf/6-31g", "5\nCBr\nC 1.468573 1.188611 -1.227297\nBr 0.811489 1.563514 0.553600\nH 0.714182 0.597994 -1.749087\nH 1.634980 2.140310 -1.734028\nH 2.401418 0.630765 -1.133463\n", 0, "hf", "6-31g", [-2611.6461331, -0.401014, 0.149277, 44]],
  ["bromometano | hf/sto-3g (5d)", "5\nCBr\nC 1.468573 1.188611 -1.227297\nBr 0.811489 1.563514 0.553600\nH 0.714182 0.597994 -1.749087\nH 1.634980 2.140310 -1.734028\nH 2.401418 0.630765 -1.133463\n", 0, "hf", "sto-3g", [-2583.8127773, -0.306804, 0.360392, 26]],
  ["iodometano | hf/sto-3g (5d)", "5\nCI\nC 1.457101 1.196511 -1.199556\nI 0.710705 1.644749 0.724785\nH 0.741313 0.596489 -1.769600\nH 1.655047 2.110412 -1.767829\nH 2.392378 0.631948 -1.137460\n", 0, "hf", "sto-3g", [-6889.8394323, -0.274279, 0.3108, 35]],
  ["iodometano | b3lyp/sto-3g (5d)", "5\nCI\nC 1.457101 1.196511 -1.199556\nI 0.710705 1.644749 0.724785\nH 0.741313 0.596489 -1.769600\nH 1.655047 2.110412 -1.767829\nH 2.392378 0.631948 -1.137460\n", 0, "b3lyp", "sto-3g", [-6892.2796794, -0.171481, 0.1223, 35]],
  ["iodometano | b3lyp/def2-svp", "5\nCI\nC 1.457101 1.196511 -1.199556\nI 0.710705 1.644749 0.724785\nH 0.741313 0.596489 -1.769600\nH 1.655047 2.110412 -1.767829\nH 2.392378 0.631948 -1.137460\n", 0, "b3lyp", "def2-svp", [-337.6727365, -0.255329, -0.027132, 55]],
  ["bromoetino | b3lyp/def2-svp", "4\nC#CBr\nC -0.495624 -1.404508 0.777242\nC -0.277116 -0.569353 1.579950\nBr 0.058265 0.712498 2.811998\nH -0.671179 -2.075494 0.132325\n", 0, "b3lyp", "def2-svp", [-2650.5179063, -0.278064, -0.001397, 65]],
  ["fluormetano | b3lyp/def2-svp", "5\nCF\nC 1.469647 1.188032 -1.227500\nF 1.174330 1.323479 0.089702\nH 0.655913 0.648151 -1.715887\nH 1.579383 2.181693 -1.666537\nH 2.402822 0.629141 -1.322274\n", 0, "b3lyp", "def2-svp", [-139.6303675, -0.336427, 0.069779, 43]]
];
for (const [nome, xyz, carga, metodo, base, esperado] of CONFERIDOS) {
  teste(`PySCF: ${nome}`, () => conferirConta(xyz, metodo, base, esperado, carga));
}
teste("o modo rápido muda pouco os orbitais", async () => {
  const conta = precisao => Occ.calcular({ xyz: benzeno, metodo: "hf", base: "sto-3g", precisao });
  const [normal, rapido] = [await conta(Calculo.PRECISAO.normal), await conta(Calculo.PRECISAO.rapido)];
  perto(rapido.energia, normal.energia, 1e-4);
  // O mesmo limite que o cartão promete, para todos os orbitais, inclusive os internos.
  normal.orbitais.forEach((energia, i) => perto(Calculo.paraEV(rapido.orbitais[i]), Calculo.paraEV(energia), 0.02));
});
teste("cada cartão tem nome, resumo curto e texto completo", () => {
  for (const [id, { nome, resumo, blocos }] of Object.entries(Explicacoes.CARTOES)) {
    if (!nome || !resumo || resumo.length > 240 || !blocos.length) throw new Error(`${id}: ${resumo.length} letras`);
  }
});
teste("a tabela dos cartões bate com a contagem da página", () => {
  const { tabela } = Explicacoes.CARTOES.base.blocos.find(bloco => bloco.tabela);
  const bases = ["sto-3g", "6-31g", "6-31g(d,p)", "def2-svp"];
  tabela.linhas.forEach(([nome, ...numeros], i) => {
    igual(nome, Calculo.BASES[bases[i]]);
    ["H", "C", "P", "Br", "I"].forEach((simbolo, k) => igual([nome, simbolo, numeros[k]], [nome, simbolo, String(Calculo.ELEMENTOS[simbolo].funcoes[bases[i]] || "não tem")]));
  });
});
teste("as gaussianas da figura formam um orbital normalizado e perto do de Slater", () => {
  const { curvas } = Explicacoes.FIGURAS.sto3g;
  const norma = ({ funcao }) => Array.from({ length: 4000 }, (_, i) => (i + 0.5) * 0.005).reduce((soma, r) => soma + 4 * Math.PI * r * r * funcao(r) ** 2 * 0.005, 0);
  perto(norma(curvas.at(-1)), 1, 1e-4);
  perto(norma(curvas.at(-2)), 1, 1e-4);
  perto(curvas.at(-1).funcao(1), curvas.at(-2).funcao(1), 0.01);
  Explicacoes.FIGURAS.dividida.curvas.forEach(curva => perto(norma(curva), 1, 1e-3));
});

(async () => {
  let falhas = 0;
  for (const { nome, funcao } of testes) {
    const item = document.createElement("li");
    try {
      await funcao();
      item.textContent = `passou: ${nome}`;
    } catch (erro) {
      falhas += 1;
      item.textContent = `FALHOU: ${nome}: ${erro.message}`;
    }
    document.getElementById("lista").append(item);
  }
  document.getElementById("resumo").textContent = `${testes.length} testes, ${falhas} falhas`;
})();

// Fica fora da lista porque leva de 15 a 40 segundos.
document.getElementById("demorado").addEventListener("click", async ({ target }) => {
  target.disabled = true;
  const resposta = document.getElementById("resposta-demorada");
  resposta.textContent = "Calculando...";
  try {
    await conferirConta(benzeno, "b3lyp", "6-31g(d,p)", [-232.258187, -0.24674, 0.00254, 120]);
    resposta.textContent = "passou: benzeno, B3LYP/6-31G(d,p)";
  } catch (erro) {
    resposta.textContent = `FALHOU: ${erro.message}`;
  }
  target.disabled = false;
});

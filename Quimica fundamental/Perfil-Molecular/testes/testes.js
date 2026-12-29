// Abra testes.html no navegador para rodar.
const testes = [];
const teste = (nome, funcao) => testes.push({ nome, funcao });

function igual(valor, esperado) {
  const [v, e] = [JSON.stringify(valor), JSON.stringify(esperado)];
  if (v !== e) throw new Error(`esperado ${e}, veio ${v}`);
}

async function recusa(texto, motivo) {
  let erro = null;
  try {
    await Leitura.ler(texto, bib);
  } catch (e) {
    erro = e;
  }
  igual(erro?.motivo, motivo);
}

let bib;
const chaveDe = (molfile) => Representacoes.gerar(molfile, bib).inchikey;
const lerChave = async (texto) => chaveDe((await Leitura.ler(texto, bib)).molfile);
const MENTOL = "CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O";
const DA_REFERENCIA = (nome) => window.REFERENCIA.find((m) => m.nome === nome);

// --- Formato ---
for (const [texto, formato] of [
  ["CCO", "smiles"],
  ["  CCO\n", "smiles"],
  ["C1CC", "smiles"],
  ["CC(C", "smiles"],
  ["CC(=O", "smiles"],
  ["C(C)(C)(C)(C)=C", "smiles"],
  ["InChI=1S/CH4/h1H4", "inchi"],
  ["LFQSCWFLJHTTHZ-UHFFFAOYSA-N", "inchikey"],
  ["etanol", "nome"],
  ["2-metilpropan-2-ol", "nome"],
  ["ácido acético", "nome"],
  ["", "vazio"],
  ["50-78-2", "cas"],
  ["7732-18-5", "cas"],
  ["CAS: 50-78-2", "cas"],
  ["CAS nº 50-78-2", "cas"],
  ["50–78–2", "cas"],
  ["1-2-3", "smiles"],
]) {
  teste(`formato de "${texto.trim()}": ${formato}`, () => igual(Leitura.detectar(texto, bib), formato));
}

// --- Cada molécula de referência ---
for (const m of window.REFERENCIA) {
  teste(`${m.nome}: igual ao RDKit em Python`, async () => {
    const r = Representacoes.gerar((await Leitura.ler(m.entrada, bib)).molfile, bib);
    igual([r.smiles, r.inchi, r.inchikey, r.massa.toFixed(2)], [m.smiles, m.inchi, m.inchikey, m.massa.toFixed(2)]);
  });
  teste(`${m.nome}: SMILES, InChI, MOL e desenho dão a mesma InChIKey`, async () => {
    const { molfile } = await Leitura.ler(m.entrada, bib);
    const doDesenho = bib.OCL.Molecule.fromMolfile(molfile).toMolfile();
    igual([await lerChave(m.inchi), await lerChave(molfile), chaveDe(doDesenho)], Array(3).fill(m.inchikey));
  });
}
teste("fórmula do mentol", async () => {
  const { molfile } = await Leitura.ler(MENTOL, bib);
  igual(Representacoes.gerar(molfile, bib).formula, "C10H20O");
});

// --- Entradas com problema ---
teste("SMILES com parêntese aberto é recusado", () => recusa("CC(=O", "smiles"));
teste("carbono com cinco ligações é recusado", () => recusa("C(C)(C)(C)(C)=C", "smiles"));
teste("InChI cortado é recusado", () => recusa("InChI=1S/C10H20O/c1-7(2)9-5-4", "inchi"));
teste("InChI com deutério é lido certo ou recusado", async () => {
  const inchi = "InChI=1S/CH4O/c1-2/h2H,1H3/i1D3";
  try {
    igual(Representacoes.gerar((await Leitura.ler(inchi, bib)).molfile, bib).inchi, inchi);
  } catch (erro) {
    igual(erro.motivo, "inchi-detalhe");
  }
});
teste("InChIKey e nome são recusados com o motivo certo", async () => {
  await recusa("LFQSCWFLJHTTHZ-UHFFFAOYSA-N", "inchikey");
  await recusa("etanol", "nome");
  await recusa("   ", "vazio");
});
teste("arquivo MOL cortado é recusado", async () => {
  const { molfile } = await Leitura.ler(MENTOL, bib);
  await recusa(`${molfile.split("\n").slice(0, 8).join("\n")}\n`, "mol");
});
teste("MOL com fim de linha do Windows", async () => {
  const { molfile } = await Leitura.ler(MENTOL, bib);
  igual(await lerChave(molfile.replaceAll("\n", "\r\n")), DA_REFERENCIA("mentol").inchikey);
});
teste("MOL sem as linhas vazias do começo, como ao colar", async () => {
  const { molfile } = await Leitura.ler(MENTOL, bib);
  igual(await lerChave(molfile.trimStart()), DA_REFERENCIA("mentol").inchikey);
});
teste("SDF com duas moléculas: usa a primeira e avisa", async () => {
  const [a, b] = [await Leitura.ler("CCO", bib), await Leitura.ler("CCC", bib)];
  const lido = await Leitura.ler(`${a.molfile}\n$$$$\n${b.molfile}\n$$$$\n`, bib);
  igual([chaveDe(lido.molfile), lido.aviso], [DA_REFERENCIA("etanol").inchikey, "O arquivo tem 2 moléculas. Esta é a primeira."]);
});

// --- Estereoisômeros ---
const opcoesDe = async (texto) => Estereo.listar((await Leitura.ler(texto, bib)).molfile, bib);
const descricoesDe = (opcoes) => opcoes.map((o) => o.descricao);

for (const [smiles, numero] of [
  ["CCO", 1],
  ["CC(O)C(=O)O", 2],
  ["C[C@H](O)C(=O)O", 1],
  ["CC(O)C(C)O", 3],
  ["CC=CC", 2],
  ["OC1CCC(O)CC1", 2],
  ["CC(C)C1CCC(C)CC1O", 8],
  ["CC(O)C(O)C(O)C", 4], // o centro do meio só aparece depois de definir os outros dois
  ["OC1C(O)C(O)C(O)C(O)C1O", 9], // inositol
  ["CC(C)=CCCC(C)=CCO", 2], // geraniol e nerol
  ["CCC(=C(c1ccccc1)c1ccc(OCCN(C)C)cc1)c1ccccc1", 2], // tamoxifeno e o isômero E
  ["CC1(C)C2CCC1(C)C(=O)C2", 2], // cânfora: das 4 combinações, só 2 se montam em 3D
  ["CC(F)=C=C(F)C", 1], // o RDKit não guarda a quiralidade de alenos
]) {
  teste(`estereoisômeros de ${smiles}: ${numero}`, async () => {
    const opcoes = await opcoesDe(smiles);
    igual(opcoes.length, numero);
    igual(new Set(opcoes.map((o) => chaveDe(o.molfile))).size, numero);
  });
}
teste("uma opção só: é o MOL original", async () => {
  const { molfile } = await Leitura.ler(MENTOL, bib);
  igual(Estereo.listar(molfile, bib), [{ molfile, descricao: "R,R,S", meso: false }]);
});
teste("butano-2,3-diol: R,R, S,S e a forma meso", async () => {
  const opcoes = await opcoesDe("CC(O)C(C)O");
  igual(opcoes.map((o) => [o.descricao, o.meso]), [["R,R", false], ["R,S", true], ["S,S", false]]);
});
teste("cis e trans de 1,4-ciclo-hexanodiol não são meso", async () => {
  const opcoes = await opcoesDe("OC1CCC(O)CC1");
  igual(opcoes.map((o) => [o.descricao, o.meso]), [["r,r", false], ["s,s", false]]);
});
teste("cada letra corresponde à estrutura certa", async () => {
  const chaves = async (texto) => Object.fromEntries((await opcoesDe(texto)).map((o) => [o.descricao, chaveDe(o.molfile)]));
  const lactico = await chaves("CC(O)C(=O)O");
  igual(lactico.S, await lerChave("C[C@H](O)C(=O)O"));
  const buteno = await chaves("CC=CC");
  igual([buteno.E, buteno.Z], [await lerChave("C/C=C/C"), await lerChave("C/C=C\\C")]);
  const geraniol = await chaves("CC(C)=CCCC(C)=CCO");
  igual(geraniol.E, await lerChave("CC(C)=CCC/C(C)=C/CO"));
});
teste("molécula definida em parte: só o resto varia", async () => {
  igual(descricoesDe(await opcoesDe("C[C@H](O)C(C)O")), ["R,S", "S,S"]);
});
teste("o desenho das opções não deixa nada por definir", async () => {
  for (const smiles of ["CC(C)C1CCC(C)CC1O", "OC1CCC(O)CC1", "CC(O)C(O)C(O)C"]) {
    for (const { molfile } of await opcoesDe(smiles)) igual((await Estereo.listar(molfile, bib)).length, 1);
  }
});
teste("mais de 16 opções é recusado", async () => {
  let motivo = null;
  try {
    await opcoesDe("CC(O)C(F)C(Cl)C(Br)C(N)C");
  } catch (erro) {
    motivo = erro instanceof Estereo.ErroDeEstereo && erro.motivo;
  }
  igual(motivo, "demais");
});
teste("sem escolher, a estrutura continua sem definição", async () => {
  const { molfile } = await Leitura.ler("CC=CC", bib);
  Estereo.listar(molfile, bib);
  igual(Representacoes.gerar(molfile, bib).smiles, "CC=CC");
});
teste("ponte é reconhecida", async () => {
  const ponte = async (texto) => Estereo.temPonte((await Leitura.ler(texto, bib)).molfile, bib);
  igual([await ponte("CC1(C)C2CCC1(C)C(=O)C2"), await ponte(MENTOL), await ponte("C1CCC2CCCCC2C1")], [true, false, false]);
});

// --- Propriedades ---
const propriedadesDe = async (texto) => Propriedades.calcular((await Leitura.ler(texto, bib)).molfile, bib);

for (const m of window.REFERENCIA) {
  teste(`${m.nome}: propriedades iguais às do RDKit em Python`, async () => {
    const p = await propriedadesDe(m.entrada);
    for (const [campo, esperado] of Object.entries(m.propriedades)) {
      if (!(Math.abs(p[campo] - esperado) <= 0.001)) throw new Error(`${campo}: esperado ${esperado}, veio ${p[campo]}`);
    }
  });
}
for (const [nome, smiles, insaturacoes] of [
  ["etanol", "CCO", 0],
  ["benzeno", "c1ccccc1", 4],
  ["cafeína", "Cn1cnc2c1c(=O)n(C)c(=O)n2C", 6],
  ["mentol", MENTOL, 1],
  ["nitrobenzeno", "O=[N+]([O-])c1ccccc1", 5],
  ["metanol-13C", "[13CH3]O", 0],
  ["metanol deuterado", "[2H]C([2H])([2H])O", 0],
  ["tetrametilsilano", "C[Si](C)(C)C", 0],
  ["trifenilfosfina", "c1ccc(cc1)P(c1ccccc1)c1ccccc1", 12],
  ["cloreto de vinila", "C=CCl", 1],
  ["cloreto de sódio", "[Na+].[Cl-]", null],
  ["dois fragmentos", "CCO.CCO", null],
  ["íon acetato", "CC(=O)[O-]", null],
  ["ácido fenilborônico", "OB(O)c1ccccc1", null],
  ["radical metila", "[CH3]", null],
]) {
  teste(`insaturações de ${nome}: ${insaturacoes}`, async () => igual((await propriedadesDe(smiles)).insaturacoes, insaturacoes));
}

// --- Composição, isótopos e estados de oxidação ---
const composicaoDe = async (texto) => Composicao.calcular((await Leitura.ler(texto, bib)).molfile, bib);

for (const m of window.REFERENCIA) {
  teste(`${m.nome}: composição e estados de oxidação iguais aos do RDKit em Python`, async () => {
    const c = await composicaoDe(m.entrada);
    for (const { elemento, porcentagem } of c.elementar) entre(porcentagem, m.composicao.porcentagem[elemento] - 0.01, m.composicao.porcentagem[elemento] + 0.01);
    igual(c.elementar.length, Object.keys(m.composicao.porcentagem).length);
    // Na ordem do Python: por elemento e valor, um item por átomo. O H que não está escrito fica de fora.
    const lista = c.oxidacao.filter((g) => g.elemento !== "H").flatMap((g) => Array(g.n).fill([g.elemento, g.nox]));
    lista.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]));
    igual(JSON.stringify(lista), JSON.stringify(m.composicao.oxidacao));
  });
  teste(`${m.nome}: o pico M tem a massa exata`, async () => {
    const { picos } = (await composicaoDe(m.entrada)).padrao;
    entre(picos.find((p) => p.delta === 0).massa, m.propriedades.massaExata - 0.0001, m.propriedades.massaExata + 0.0001);
  });
}

for (const [smiles, esperado] of [
  ["CC(=O)O", "C -3 x1, C 3 x1, H 1 x4, O -2 x2"],
  ["OO", "H 1 x2, O -1 x2"],
  ["[NH4+]", "H 1 x4, N -3 x1"],
  ["P", "H -1 x3, P 3 x1"],
  ["[K+].[O-][Mn](=O)(=O)=O", "K 1 x1, Mn 7 x1, O -2 x4"],
  ["CSC", "C -2 x2, H 1 x6, S -2 x1"],
  ["CI", "C -2 x1, H 1 x3, I -1 x1"],
  ["CC", "C -3 x2, H 1 x6"],
  ["[Na+].[H-]", "H -1 x1, Na 1 x1"],
  ["[NH3]->[Cu+2]", "Cu 2 x1, H 1 x3, N -3 x1"],
]) {
  teste(`estados de oxidação de ${smiles}`, async () =>
    igual((await composicaoDe(smiles)).oxidacao.map((g) => `${g.elemento} ${g.nox} x${g.n}`).join(", "), esperado));
}

// Valores de uma conta independente em Python, átomo por átomo: [delta, massa, intensidade].
const ISOTOPOS_CONFERIDOS = [
  ["diclorometano", "ClCCl", [[0, 83.9534, 100.0], [1, 84.9568, 1.1], [2, 85.9504, 63.92], [3, 86.9538, 0.71], [4, 87.9475, 10.22], [5, 88.9509, 0.11]]],
  ["bromo", "BrBr", [[0, 157.8367, 51.4], [2, 159.8346, 100.0], [4, 161.8326, 48.64]]],
  ["cafeína", "Cn1cnc2c1c(=O)n(C)c(=O)n2C", [[0, 194.0804, 100.0], [1, 195.0829, 10.32], [2, 196.085, 0.89]]],
  ["ácido fenilborônico", "OB(O)c1ccccc1", [[-1, 121.0575, 24.44], [0, 122.054, 100.0], [1, 123.0574, 6.68], [2, 124.059, 0.59]]],
  ["tetrametilestanho", "C[Sn](C)(C)C", [[-8, 171.9987, 2.94], [-7, 173.0022, 0.13], [-6, 173.9967, 2.0], [-5, 174.9975, 1.12], [-4, 175.9956, 44.13], [-3, 176.997, 25.25], [-2, 177.9956, 74.51], [-1, 178.9974, 29.34], [0, 179.9962, 100.0], [1, 180.9996, 4.43], [2, 181.9974, 14.11], [3, 183.0008, 0.63], [4, 183.9992, 17.57], [5, 185.0026, 0.78]]],
  ["amônio", "[NH4+]", [[0, 18.0338, 100.0], [1, 19.0319, 0.42]]],
  ["metanol-13C", "[13CH3]O", [[0, 33.0296, 100.0], [2, 35.0338, 0.21]]],
  ["dicátion", "C[N+](C)(C)CC[N+](C)(C)C", [[0, 73.0886, 100.0], [1, 73.5901, 9.64], [2, 74.0915, 0.42]]],
];
for (const [nome, smiles, esperado] of ISOTOPOS_CONFERIDOS) {
  teste(`padrão isotópico de ${nome}`, async () => {
    const { picos } = (await composicaoDe(smiles)).padrao;
    igual(picos.map((p) => p.delta).join(), esperado.map(([delta]) => delta).join());
    picos.forEach((p, i) => {
      entre(p.massa, esperado[i][1] - 0.0002, esperado[i][1] + 0.0002);
      entre(p.intensidade, esperado[i][2] - 0.02, esperado[i][2] + 0.02);
    });
  });
}
teste("sem isótopos naturais não há padrão", async () => igual((await composicaoDe("[Tc]")).padrao, null));

for (const [texto, massaMolar, empirica, molecular] of [
  ["C 40,0; H 6,7; O 53,3", 180.2, "CH2O", "C6H12O6"],
  ["c40.0 h6.7 o53.3", null, "CH2O", null],
  ["C: 93,7% H: 6,3%", 128.2, "C5H4", "C10H8"],
  ["C 84,1; H 15,9", null, "C4H9", null],
  ["C 84,4; H 15,6", 142.3, "C5H11", "C10H22"],
  ["C 60,0; H 4,5; O 35,5", 180.2, "C9H8O4", "C9H8O4"],
  ["C 49,5; H 5,2; N 28,9; O 16,5", 194.2, "C4H5N2O", "C8H10N4O2"],
  ["Na 39,34; Cl 60,66", null, "ClNa", null],
  ["K 26,58; Cr 35,35; O 38,07", null, "Cr2K2O7", null],
  ["Fe 69,94 O 30,06", null, "Fe2O3", null],
]) {
  teste(`fórmula empírica de ${texto}`, () => {
    const r = Composicao.formulaEmpirica(texto, massaMolar);
    igual(r.empirica, empirica);
    igual(r.molecular?.formula ?? null, molecular);
  });
}
const analiseFalha = (texto, trecho, falta = null) => () => {
  try {
    Composicao.formulaEmpirica(texto);
  } catch (erro) {
    if (!(erro instanceof Composicao.ErroDeAnalise) || !erro.message.includes(trecho)) throw erro;
    igual(erro.falta === null ? null : erro.falta.toFixed(2), falta);
    return;
  }
  throw new Error("deveria recusar");
};
teste("análise sem oxigênio diz quanto falta", analiseFalha("C 40,0; H 6,7", "Faltam 53,3%", "53.30"));
teste("análise com oxigênio que não fecha", analiseFalha("C 40; O 40", "Faltam 20,0%"));
teste("análise acima de 100%", analiseFalha("C 90; H 20", "mais que 100%"));
teste("análise vazia", analiseFalha("", "Escreva cada elemento"));
teste("análise com texto solto", analiseFalha("C 40 xyz; H 60", "Escreva cada elemento"));
teste("elemento que não existe", analiseFalha("Xx 50; H 50", "Não conheço"));
teste("elemento repetido", analiseFalha("C 50; C 50", "duas vezes"));
teste("massa molar que não combina", () => igual(Composicao.formulaEmpirica("C 40,0; H 6,7; O 53,3", 100).molecular.erro, true));

for (const [nome, smiles, estereocentros] of [
  ["inositol", "OC1C(O)C(O)C(O)C(O)C1O", 6],
  ["1,4-ciclo-hexanodiol", "OC1CCC(O)CC1", 2],
  ["pentano-2,3,4-triol", "CC(O)C(O)C(O)C", 2],
]) {
  teste(`estereocentros de ${nome}: ${estereocentros}`, async () =>
    igual((await propriedadesDe(smiles)).estereocentros, estereocentros));
}

// --- Modelo 3D ---
const molfileDe = async (texto) => (await Leitura.ler(texto, bib)).molfile;
const modeloDe = async (texto) => Modelo3D.gerar(await molfileDe(texto), bib);
const chaveDo3D = (modelo) =>
  Leitura.comRDKit(bib, modelo.mol, (mol) => bib.RDKit.get_inchikey_for_inchi(mol.get_inchi()));
const distancia = ({ xyz }, i, j) => Math.hypot(...xyz[i].map((v, k) => v - xyz[j][k]));
const entre = (valor, min, max) => {
  if (!(valor >= min && valor <= max)) throw new Error(`esperado entre ${min} e ${max}, veio ${valor}`);
};
const ligacaoEntre = (modelo, a, b, ordem) =>
  modelo.ligacoes.find(([i, j, o]) => o === ordem && [modelo.atomos[i], modelo.atomos[j]].sort().join() === [a, b].sort().join());

teste("3D do etanol: 9 átomos e ligação C-C de 1,50 a 1,55 Å", async () => {
  const m = await modeloDe("CCO");
  igual([m.atomos.length, m.xyz.length, m.ligacoes.length], [9, 9, 8]);
  const [i, j] = ligacaoEntre(m, "C", "C", 1);
  entre(distancia(m, i, j), 1.5, 1.55);
});

for (const m of window.REFERENCIA.filter((r) => /\/[bt]\d/.test(r.inchi))) {
  teste(`3D de ${m.nome}: mesma InChIKey`, async () => igual(chaveDo3D(await modeloDe(m.entrada)), m.inchikey));
}

teste("3D: átomos pesados na ordem do MOL recebido, H depois", async () => {
  const molfile = await molfileDe(DA_REFERENCIA("sacarose").entrada);
  const entrada = bib.OCL.Molecule.fromMolfile(molfile);
  const pesados = Array.from({ length: entrada.getAllAtoms() }, (_, i) => entrada.getAtomLabel(i));
  const m = await Modelo3D.gerar(molfile, bib);
  igual(m.atomos.slice(0, pesados.length), pesados);
  igual(m.atomos.slice(pesados.length).every((a) => a === "H"), true);
  const ligados = new Set(m.ligacoes.map(([i, j]) => [i, j].sort((a, b) => a - b).join("-")));
  for (let k = 0; k < entrada.getAllBonds(); k++) {
    const par = [entrada.getBondAtom(0, k), entrada.getBondAtom(1, k)].sort((a, b) => a - b).join("-");
    if (!ligados.has(par)) throw new Error(`falta a ligação ${par}`);
  }
});

teste("3D do benzeno é plano", async () => {
  const { xyz } = await modeloDe("c1ccccc1");
  const menos = (a, b) => a.map((v, k) => v - b[k]);
  const [a, b] = [menos(xyz[2], xyz[0]), menos(xyz[4], xyz[0])];
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const desvios = xyz.map((p) => Math.abs(menos(p, xyz[0]).reduce((s, v, k) => s + v * n[k], 0)) / Math.hypot(...n));
  entre(Math.max(...desvios), 0, 0.05);
});

teste("3D do trans-but-2-eno: C=C de 1,31 a 1,36 Å", async () => {
  const m = await modeloDe("C/C=C/C");
  const [i, j] = ligacaoEntre(m, "C", "C", 2);
  entre(distancia(m, i, j), 1.31, 1.36);
});

for (const [nome, smiles, atomos] of [
  ["glicina zwitteriônica", "[NH3+]CC(=O)[O-]", 10],
  ["metano", "C", 5],
  ["água", "O", 3],
  ["molécula de 100 átomos", `C=C${"C".repeat(31)}O`, 100],
]) {
  teste(`3D de ${nome}: ${atomos} átomos e mesma InChIKey`, async () => {
    const m = await modeloDe(smiles);
    igual(m.atomos.length, atomos);
    igual(chaveDo3D(m), await lerChave(smiles));
  });
}

// No 3D, o RDKit enxerga configurações que a entrada não traz: cabeças de ponte e C=N-H.
for (const [nome, smiles] of [
  ["adamantano", "C1C2CC3CC1CC(C2)C3"],
  ["biciclo[2.2.2]octano", "C1CC2CCC1CC2"],
  ["cubano", "C12C3C4C1C1C2C3C41"],
  ["etanimina", "CC=N"],
  ["imina com um centro definido", "C[C@H](O)C=N"],
]) {
  teste(`3D de ${nome}: monta a mesma molécula`, async () => {
    const m = await modeloDe(smiles);
    igual(m.motivo, undefined);
    const semEstereo = (molfile) => chaveDe(molfile).slice(0, 14);
    igual(semEstereo(m.mol), semEstereo(await molfileDe(smiles)));
  });
}

for (const [nome, smiles, motivo] of [
  ["cloreto de sódio", "[Na+].[Cl-]", "varias"],
  ["ácido fenilborônico", "OB(O)c1ccccc1", "atomo"],
  ["ferro", "[Fe]", "atomo"],
  ["101 átomos", "C".repeat(33), "grande"],
]) {
  teste(`3D de ${nome}: ${motivo}`, async () => {
    igual(await modeloDe(smiles), { motivo });
    igual(typeof Modelo3D.MENSAGENS[motivo], "string");
  });
}

teste("3D: a mesma entrada dá as mesmas coordenadas", async () => {
  igual((await modeloDe("CCO")).xyz, (await modeloDe("CCO")).xyz);
});

teste("3D: avisa quando a estereoquímica não está definida", async () => {
  const indefinida = async (texto) => (await modeloDe(texto)).indefinida;
  igual(
    [await indefinida("CC(O)C(=O)O"), await indefinida("CC=CC"), await indefinida("C[C@H](O)C(C)O"), await indefinida(MENTOL)],
    [true, true, true, false]
  );
});

teste("3D: parte definida é mantida quando o resto é livre", async () => {
  const chaves = (await opcoesDe("C[C@H](O)C(C)O")).map((o) => chaveDe(o.molfile));
  igual(chaves.includes(chaveDo3D(await modeloDe("C[C@H](O)C(C)O"))), true);
});

teste("ponte: opções conferidas em 3D dispensam o aviso", async () => {
  const opcoes = await opcoesDe("CC1(C)C2CCC1(C)C(=O)C2");
  igual([opcoes.length, opcoes.ponteNaoConferida], [2, false]);
  for (const { molfile } of opcoes) igual(chaveDo3D(await Modelo3D.gerar(molfile, bib)), chaveDe(molfile));
});

teste("ponte: se nenhuma opção se monta em 3D, ficam todas com o aviso", async () => {
  const opcoes = await opcoesDe("OB(O)C12CCC(C)(CC1)C(C)C2");
  igual([opcoes.length > 1, opcoes.ponteNaoConferida], [true, true]);
});

teste("3D cede a vez ao navegador entre os confôrmeros", async () => {
  const molfile = await molfileDe(MENTOL);
  let vezes = 0;
  let fim = false;
  const contar = () => fim || (vezes++, setTimeout(contar));
  setTimeout(contar);
  await Modelo3D.gerar(molfile, bib);
  fim = true;
  entre(vezes, 9, Infinity);
});

teste("3D: cálculo que ficou velho para e não devolve nada", async () => {
  let perguntas = 0;
  igual(await Modelo3D.gerar(await molfileDe(MENTOL), bib, () => ++perguntas > 1), null);
  igual(perguntas, 2);
});

teste("3D: ponte com um só isômero possível não é dada como indefinida", async () => {
  const indefinida = async (texto) => (await modeloDe(texto)).indefinida;
  igual([await indefinida("C1CC2CCC1C2"), await indefinida("CC1(C)C2CCC1(C)C(=O)C2")], [false, true]);
});

// --- Sinais de RMN ---
const sinaisDe = async (texto) => Sinais.contar(await molfileDe(texto), bib);
const doCarbono = (sinais) => sinais.h.filter((s) => !s.emHeteroatomo);
const doHetero = (sinais) => sinais.h.filter((s) => s.emHeteroatomo);
const tamanhos = (grupos) => grupos.map((g) => g.atomos.length);

for (const [nome, smiles, c, h] of [
  ["etanol", "CCO", 2, 2],
  ["p-xileno", "Cc1ccc(C)cc1", 3, 2],
  ["tolueno", "Cc1ccccc1", 5, 4],
  ["mentol", MENTOL, 10, 13],
  ["(S)-1-cloropropan-2-ol", "C[C@H](O)CCl", 3, 4],
  ["meso-butano-2,3-diol", "C[C@H](O)[C@@H](C)O", 2, 2],
  ["propeno", "CC=C", 3, 4],
  ["cloreto de vinila", "C=CCl", 2, 3],
  ["ciclo-hexano", "C1CCCCC1", 1, 1],
  ["1,1,2-tricloropropano", "CC(Cl)C(Cl)Cl", 3, 3],
  ["glicerol", "OCC(O)CO", 2, 3],
  ["cis-1,2-dimetilciclopropano", "C[C@H]1C[C@H]1C", 3, 4],
  ["trans-1,2-dimetilciclopropano", "C[C@H]1C[C@@H]1C", 3, 3],
  ["neopentanol", "CC(C)(C)CO", 3, 2],
  ["cis-but-2-eno", "C/C=C\\C", 2, 2],
  ["ácido cítrico", "OC(=O)CC(O)(CC(=O)O)C(=O)O", 4, 2],
  ["cis-1,2-dimetilciclo-hexano", "C[C@H]1CCCC[C@H]1C", 4, 6],
  ["trans-1,2-dimetilciclo-hexano", "C[C@H]1CCCC[C@@H]1C", 4, 6],
  ["benzeno", "c1ccccc1", 1, 1],
]) {
  teste(`sinais de ${nome}: ${c} de C e ${h} de H`, async () => {
    const s = await sinaisDe(smiles);
    igual([s.c.length, doCarbono(s).length], [c, h]);
  });
}

teste("sinais: os dois cis e trans escritos são mesmo cis e trans", async () => {
  const meso = async (texto) => (await opcoesDe(texto))[0].meso;
  igual([await meso("C[C@H]1C[C@H]1C"), await meso("C[C@H]1C[C@@H]1C")], [true, false]);
  igual([await meso("C[C@H]1CCCC[C@H]1C"), await meso("C[C@H]1CCCC[C@@H]1C")], [true, false]);
});

teste("sinais do etanol: grupos, tipos e portadores", async () => {
  igual(await sinaisDe("CCO"), {
    h: [
      { atomos: [3, 4, 5], emHeteroatomo: false, portadores: [0], tipo: "CH3" },
      { atomos: [6, 7], emHeteroatomo: false, portadores: [1], tipo: "CH2" },
      { atomos: [8], emHeteroatomo: true, portadores: [2], tipo: "OH" },
    ],
    c: [{ atomos: [0], tipo: "CH3" }, { atomos: [1], tipo: "CH2" }],
    avisos: [],
  });
});

teste("sinais: H de O e N ficam marcados (alanina)", async () => {
  const s = await sinaisDe("C[C@H](N)C(=O)O");
  igual(doHetero(s).map((g) => [g.tipo, g.atomos.length]), [["NH2", 2], ["OH", 1]]);
});

// O InChI padrão junta todos os H de O e N; os sinais não podem juntar.
teste("sinais: OH e NH do paracetamol são separados", async () => {
  igual(doHetero(await sinaisDe("CC(=O)Nc1ccc(O)cc1")).map((g) => g.tipo).sort(), ["NH", "OH"]);
});

teste("sinais do ácido cítrico: OH do álcool, dos braços e do ácido do meio", async () => {
  const s = await sinaisDe("OC(=O)CC(O)(CC(=O)O)C(=O)O");
  igual(tamanhos(doHetero(s)).sort(), [1, 1, 2]);
  igual([tamanhos(doCarbono(s)), doCarbono(s).map((g) => g.portadores)], [[2, 2], [[3, 6], [3, 6]]]);
});

teste("sinais do glicerol: os dois OH das pontas são um sinal", async () => {
  igual(tamanhos(doHetero(await sinaisDe("OCC(O)CO"))).sort(), [1, 2]);
});

teste("sinais: isótopos que já estavam na molécula", async () => {
  const s = await sinaisDe("[13CH3]O");
  igual([s.c.length, doCarbono(s).length, doHetero(s).length], [1, 1, 1]);
  igual((await sinaisDe("[13CH3]C")).c.length, 2);
  const deuterado = await sinaisDe("[2H]C([2H])([2H])O"); // o D não aparece no espectro de ¹H
  igual([deuterado.h.map((g) => g.tipo), deuterado.c.map((g) => g.tipo)], [["OH"], ["CD3"]]);
});

teste("sinais: molécula sem carbono e sem H", async () => {
  const agua = await sinaisDe("O");
  igual([agua.c, tamanhos(agua.h)], [[], [2]]);
  igual((await sinaisDe("ClC(Cl)(Cl)Cl")).h, []);
});

teste("sinais de um sal com carbono: só o motivo", async () =>
  igual(await sinaisDe("[Na+].CC([O-])=O"), { motivo: "varias" }));

for (const [nome, smiles] of [
  ["cloreto de sódio", "[Na+].[Cl-]"],
  ["sulfato de cobre", "[Cu+2].[O-]S(=O)(=O)[O-]"],
  ["ouro", "[Au]"],
  ["dióxido de silício", "O=[Si]=O"],
  ["óxido de ferro(III)", "[O-2].[O-2].[O-2].[Fe+3].[Fe+3]"],
  ["água pesada", "[2H]O[2H]"],
]) {
  teste(`sinais de ${nome}: não possui`, async () => igual(await sinaisDe(smiles), { motivo: "sem-nucleos" }));
}
for (const smiles of ["[Na+].[OH-]", "[NH4+].[Cl-]", "O=C=O", "OS(=O)(=O)O", "[H][H]", "[Na+].[H-]"]) {
  teste(`sinais de ${smiles}: tem ¹H ou carbono`, async () =>
    igual((await sinaisDe(smiles)).motivo === "sem-nucleos", false));
}

teste("número CAS: o texto vira o número limpo", () =>
  igual(["CAS 50-78-2", " cas rn 7732–18–5 ", "50-78", "x50-78-2"].map(Leitura.numeroCas), ["50-78-2", "7732-18-5", null, null]));
teste("número CAS com algarismo errado", () => recusa("50-78-3", "cas-invalido"));
teste("número CAS certo pede a busca", () => recusa("50-78-2", "cas"));

for (const [tipo, dept135, dept90] of [
  ["C", 0, 0], ["CH", 1, 1], ["CH2", -1, 0], ["CH3", 1, 0], ["CH4", 1, 0], ["CD3", 0, 0], ["CHD2", 1, 1], ["CH2D", -1, 0],
]) {
  teste(`DEPT de ${tipo}`, () => igual(Sinais.dept(tipo), { dept135, dept90 }));
}
teste("DEPT do mentol: 3 CH3 e 4 CH para cima, 3 CH2 para baixo", async () => {
  const esperados = (await sinaisDe(MENTOL)).c.map((s) => Sinais.dept(s.tipo));
  const conta = (qual, valor) => esperados.filter((e) => e[qual] === valor).length;
  igual([conta("dept135", 1), conta("dept135", -1), conta("dept90", 1)], [7, 3, 4]);
});

teste("sinais: a mesma entrada dá o mesmo resultado", async () => {
  igual(await sinaisDe(MENTOL), await sinaisDe(MENTOL));
});

teste("sinais: usa o modelo 3D já calculado", async () => {
  const molfile = await molfileDe("CCO");
  igual(await Sinais.contar(molfile, bib, { motivo: "grande" }), { motivo: "grande" });
});

for (const [nome, smiles, aviso] of [
  ["DMF", "CN(C)C=O", "Amida"],
  ["N-metilacetamida", "CNC(C)=O", "Amida"],
  ["acetamida", "CC(N)=O", null],
  ["cafeína (amidas em anel)", "Cn1cnc2c1c(=O)n(C)c(=O)n2C", null],
  ["ureia dimetilada", "CNC(=O)NC", null],
  ["butan-2-ol sem definição (só enantiômeros)", "CC(O)CC", null],
  ["but-2-eno sem definição", "CC=CC", "Estereoquímica"],
  ["butano-2,3-diol sem definição", "CC(O)C(C)O", "Estereoquímica"],
  ["1,4-ciclo-hexanodiol sem definição", "OC1CCC(O)CC1", "Estereoquímica"],
  ["norbornano", "C1CC2CCC1C2", null],
  ["cis-but-2-eno", "C/C=C\\C", null],
]) {
  teste(`sinais de ${nome}: aviso ${aviso}`, async () => {
    igual((await sinaisDe(smiles)).avisos.map((a) => a.split(/[: ]/)[0]), aviso ? [aviso] : []);
  });
}

teste("sinais: MOL com H explícito antes dos átomos pesados destaca os átomos certos", async () => {
  const atomo = (simbolo, x) => `    ${x}.0000    0.0000    0.0000 ${simbolo}   0  0  0  0  0  0`;
  const escrito = ["", "", "", "  4  3  0  0  0  0  0  0  0  0999 V2000",
    atomo("H", 0), atomo("C", 1), atomo("C", 2), atomo("O", 3),
    "  1  2  1  0", "  2  3  1  0", "  3  4  1  0", "M  END", ""].join("\n");
  const molfile = await molfileDe(escrito);
  const modelo = await Modelo3D.gerar(molfile, bib);
  const s = await Sinais.contar(molfile, bib, modelo);
  igual([s.c.length, doCarbono(s).length, doHetero(s).length], [2, 2, 1]);
  const [oh] = doHetero(s);
  igual(Sinais.noDesenho(molfile, bib, oh.portadores), [3]);
  igual(Sinais.noDesenho(molfile, bib, s.c.flatMap((g) => g.atomos).sort()), [1, 2]);
});

// --- Consultas externas ---
// Nenhum teste usa a rede: `pegar` devolve respostas gravadas.
const R = window.RESPOSTAS;
const CAFEINA = "RYYVLZVUVIJVGH-UHFFFAOYSA-N";
const BUTANODIOL = "OWBTYPJTUOEWEK-UHFFFAOYSA-N";
const INEXISTENTE = "AAAAAAAAAAAAAA-UHFFFAOYSA-N";
const SEM_NOMES = { iupac: null, popular: null, cas: null, erroNoCas: null };

// `rotas` leva um endereço a uma resposta, a uma lista delas (uma por pedido) ou a um Error.
// Endereço fora das rotas é "não conheço", como nos serviços reais.
function rede(rotas) {
  const pedidos = [];
  const pegar = async (url, opcoes) => {
    pedidos.push({ url, opcoes });
    let rota = rotas[url] ?? (url.includes("opsin") ? R.opsinNaoEntende : url.includes("/inchikey/") ? R.semChave : R.semNome);
    if (Array.isArray(rota)) rota = rota.length > 1 ? rota.shift() : rota[0];
    if (rota instanceof Error) throw rota;
    return new Response(typeof rota.corpo === "string" ? rota.corpo : JSON.stringify(rota.corpo), { status: rota.status });
  };
  return { pedidos, opcoes: { pegar, bibliotecas: bib, espera: 1 } };
}

async function falhaCom(promessa, motivo) {
  let erro = null;
  try {
    await promessa;
  } catch (e) {
    erro = e;
  }
  igual([erro?.motivo, erro instanceof Servicos.ErroDeServico], [motivo, true]);
  if (!erro.message) throw new Error("erro sem mensagem");
}

teste("busca por CAS: só no PubChem, com o número pedido", async () => {
  const { pedidos, opcoes } = rede({ [R.porNome("64-17-5")]: R.etanol });
  igual(await Servicos.buscarCas("64-17-5", opcoes), { estruturas: ["CCO"] });
  igual(pedidos.map((p) => p.url), [R.porNome("64-17-5")]);
});
teste("busca por CAS: várias estruturas, sem repetir", async () => {
  const varias = R.ok(R.propriedades({ SMILES: "CCO" }, { SMILES: "OCC" }, { SMILES: "COC" }));
  igual(await Servicos.buscarCas("64-17-5", rede({ [R.porNome("64-17-5")]: varias }).opcoes), { estruturas: ["CCO", "COC"] });
});
teste("busca por CAS: sal inorgânico", async () => {
  const sal = R.ok(R.propriedades({ SMILES: "[Na+].[Cl-]" }));
  igual(await Servicos.buscarCas("7647-14-5", rede({ [R.porNome("7647-14-5")]: sal }).opcoes), { estruturas: ["[Na+].[Cl-]"] });
});
teste("busca por CAS: número desconhecido e serviço ocupado", async () => {
  await falhaCom(Servicos.buscarCas("64-17-5", rede({}).opcoes), "cas-desconhecido");
  await falhaCom(Servicos.buscarCas("64-17-5", rede({ [R.porNome("64-17-5")]: R.ocupado }).opcoes), "ocupado");
});

const semRede = new TypeError("Failed to fetch");

for (const [nome, traduzido] of [
  ["etanol", "ethanol"],
  ["Metano", "methane"],
  ["ácido lático", "lactic acid"],
  ["ácido ciclo-hexanocarboxílico", "cyclohexanecarboxylic acid"],
  ["acetato de etila", "ethyl acetate"],
  ["brometo de etila", "ethyl bromide"],
  ["2-metilpropan-2-ol", "2-methylpropan-2-ol"],
  ["cicloexano", "cyclohexane"],
  ["but-2-ino", "but-2-yne"],
  ["butan-2-tiol", "butane-2-thiol"],
  ["metoxibenzeno", "methoxybenzene"],
  ["clorobenzeno", "chlorobenzene"],
  ["etanonitrila", "ethanenitrile"],
  ["benzaldeído", "benzaldehyde"],
  ["piridina", "pyridine"],
  ["terc-butanol", "tert-butanol"],
  ["alfa-D-glicose", "alpha-D-glucopyranose"],
  ["L-alanina", "L-alanine"],
  // erros da tabela da calculadora
  ["cloreto de sódio", "sodium chloride"],
  ["iodeto de potássio", "potassium iodide"],
  ["sulfato de sódio", "sodium sulfate"],
  ["sulfeto de dimetila", "dimethyl sulfide"],
  ["hidróxido de sódio", "sodium hydroxide"],
  ["dióxido de carbono", "carbon dioxide"],
  ["peróxido de hidrogênio", "hydrogen peroxide"],
  ["óxido de etileno", "ethylene oxide"],
  ["dimetilsulfóxido", "dimethylsulfoxide"],
  ["anidrido acético", "acetic anhydride"],
  ["álcool isopropílico", "isopropyl alcohol"],
  ["álcool etílico", "ethyl alcohol"],
  ["ácido salicílico", "salicylic acid"],
  ["tetraidrofurano", "tetrahydrofuran"],
  ["tetra-hidrofurano", "tetrahydrofuran"],
  ["estireno", "styrene"],
  ["naftaleno", "naphthalene"],
  ["o-xileno", "o-xylene"],
  ["pirrol", "pyrrole"],
  ["pirrolidina", "pyrrolidine"],
  ["tiofeno", "thiophene"],
  ["etanoamida", "ethanamide"],
  ["ureia", "urea"],
  // nomes comuns conferidos na revisão
  ["aspirina", "aspirin"],
  ["vanilina", "vanillin"],
  ["ácido acetilsalicílico", "acetylsalicylic acid"],
  ["salicilato de metila", "methyl salicylate"],
  ["salicilaldeído", "salicylaldehyde"],
  ["acetofenona", "acetophenone"],
  ["benzofenona", "benzophenone"],
  ["trifenilfosfina", "triphenylphosphine"],
  ["ácido fosfórico", "phosphoric acid"],
  ["fosfato de trimetila", "trimethyl phosphate"],
  ["fosfito de trietila", "triethyl phosphite"],
  ["fosfonato de dietila", "diethyl phosphonate"],
  ["sulfato de dimetila", "dimethyl sulfate"],
  ["formiato de metila", "methyl formate"],
  ["nitrito de sódio", "sodium nitrite"],
  ["nitrato de prata", "silver nitrate"],
  ["sulfato de cobre", "copper sulfate"],
  ["cloreto de ferro", "iron chloride"],
  ["tetracloreto de carbono", "carbon tetrachloride"],
  ["borohidreto de sódio", "sodium borohydride"],
  ["hidreto de alumínio e lítio", "lithium aluminium hydride"],
  ["éter difenílico", "diphenyl ether"],
  ["éter metil terc-butílico", "methyl tert-butyl ether"],
  ["metil etil cetona", "methyl ethyl ketone"],
  ["acetanilida", "acetanilide"],
  ["antraceno", "anthracene"],
  ["fenantreno", "phenanthrene"],
  ["ácido ftálico", "phthalic acid"],
  ["ácido tereftálico", "terephthalic acid"],
  ["ácido esteárico", "stearic acid"],
  ["anidrido maleico", "maleic anhydride"],
  ["ácido benzenossulfônico", "benzenesulfonic acid"],
  ["ácido p-toluenossulfônico", "p-toluenesulfonic acid"],
  ["amônia", "ammonia"],
  ["furano", "furan"],
  ["pirimidina", "pyrimidine"],
  ["imidazol", "imidazole"],
  ["indol", "indole"],
  ["catecol", "catechol"],
  ["mirceno", "myrcene"],
  ["linalol", "linalool"],
  ["timol", "thymol"],
  ["dipirona", "dipyrone"],
  ["dipirona sódica", "dipyrone"],
  ["omeprazol", "omeprazole"],
  ["diclofenaco", "diclofenac"],
  ["diclofenaco de sódio", "diclofenac sodium"],
  ["amoxicilina", "amoxicillin"],
  ["penicilina", "penicillin"],
  ["losartana", "losartan"],
  ["metformina", "metformin"],
  ["sinvastatina", "simvastatin"],
  ["fluoxetina", "fluoxetine"],
  ["morfina", "morphine"],
  ["colina", "choline"],
  ["vitamina C", "vitamin C"],
  ["sacarina", "saccharin"],
  ["glifosato", "glyphosate"],
  ["phenol", "phenol"],
  ["ketone", "ketone"],
  ["acetophenone", "acetophenone"],
  ["phosphoric acid", "phosphoric acid"],
  ["aspirin", "aspirin"],
  ["indole", "indole"],
  ["furan", "furan"],
  ["anthracene", "anthracene"],
  ["phthalic acid", "phthalic acid"],
  ["salicylic acid", "salicylic acid"],
  // em inglês, não muda
  ["sodium chloride", "sodium chloride"],
  ["dimethyl sulfoxide", "dimethyl sulfoxide"],
  ["tetrahydrofuran", "tetrahydrofuran"],
  ["thiophene", "thiophene"],
]) {
  teste(`tradução de ${nome}`, () => igual(Servicos.traduzir(nome), traduzido));
}

teste("nome: traduz, pergunta ao OPSIN e devolve a estrutura", async () => {
  const { pedidos, opcoes } = rede({ [R.opsin("propan-2-ol")]: R.opsinPropanol });
  igual(await Servicos.buscarNome(" propan-2-ol ", opcoes), { nome: "propan-2-ol", fonte: "OPSIN", estruturas: ["CC(C)O"] });
  igual(pedidos.map((p) => p.url), [R.opsin("propan-2-ol")]);
});

teste("nome: etanol, que o OPSIN não conhece, vem do PubChem", async () => {
  const { pedidos, opcoes } = rede({ [R.porNome("ethanol")]: R.etanol });
  igual(await Servicos.buscarNome("etanol", opcoes), { nome: "ethanol", fonte: "PubChem", estruturas: ["CCO"] });
  igual(pedidos.map((p) => p.url), [R.opsin("ethanol"), R.opsin("etanol"), R.porNome("ethanol")]);
});

teste("nome: barra, porcento e acento vão codificados no endereço", async () => {
  const { pedidos, opcoes } = rede({});
  await falhaCom(Servicos.buscarNome("á/50% x?#", opcoes), "nome-desconhecido");
  const cauda = encodeURIComponent("á/50% x?#");
  igual([cauda, pedidos.some((p) => p.url === R.porNome(cauda)), pedidos.some((p) => p.url === R.opsin(cauda))],
    ["%C3%A1%2F50%25%20x%3F%23", true, true]);
});

teste("pedido sem referrer, sem credenciais e com tempo limite", async () => {
  const { pedidos, opcoes } = rede({ [R.porNome("ethanol")]: R.etanol });
  await Servicos.buscarNome("ethanol", opcoes);
  const { referrerPolicy, credentials, signal } = pedidos[0].opcoes;
  igual([referrerPolicy, credentials, signal instanceof AbortSignal], ["no-referrer", "omit", true]);
});

teste("nome desconhecido nos dois serviços", async () => {
  await falhaCom(Servicos.buscarNome("xyzzyqwerty", rede({}).opcoes), "nome-desconhecido");
});

teste("cloreto de sódio não quebra: o sal é lido", async () => {
  const { opcoes } = rede({ [R.porNome("sodium%20chloride")]: R.ok(R.propriedades({ SMILES: "[Na+].[Cl-]" })) });
  igual((await Servicos.buscarNome("cloreto de sódio", opcoes)).estruturas, ["[Na+].[Cl-]"]);
});

teste("OPSIN fora do ar não impede o PubChem", async () => {
  const { pedidos, opcoes } = rede({ [R.opsin("ethanol")]: semRede, [R.porNome("ethanol")]: R.etanol });
  igual((await Servicos.buscarNome("ethanol", opcoes)).fonte, "PubChem");
  igual(pedidos.length, 2);
});

teste("um serviço falhou e o outro não conhece: não diz que o nome não existe", async () => {
  await falhaCom(Servicos.buscarNome("ethanol", rede({ [R.opsin("ethanol")]: semRede }).opcoes), "sem-conexao");
  await falhaCom(Servicos.buscarNome("ethanol", rede({ [R.porNome("ethanol")]: semRede }).opcoes), "sem-conexao");
  await falhaCom(Servicos.buscarNome("ethanol", rede({ [R.porNome("ethanol")]: R.ocupado }).opcoes), "ocupado");
});

teste("503 e depois sucesso: tenta uma segunda vez", async () => {
  const { pedidos, opcoes } = rede({ [R.porChave(CAFEINA)]: [R.ocupado, R.chaves[CAFEINA]] });
  igual((await Servicos.identificar(CAFEINA, opcoes)).iupac, "1,3,7-trimethylpurine-2,6-dione");
  igual(pedidos.filter((p) => p.url === R.porChave(CAFEINA)).length, 2);
});

teste("503 duas vezes: ocupado", async () => {
  const { pedidos, opcoes } = rede({ [R.porChave(CAFEINA)]: R.ocupado });
  await falhaCom(Servicos.buscarChave(CAFEINA, opcoes), "ocupado");
  igual(pedidos.length, 2);
});

teste("503 espera cerca de 1 s antes de tentar de novo", async () => {
  const { opcoes } = rede({ [R.porChave(CAFEINA)]: [R.ocupado, R.chaves[CAFEINA]] });
  const inicio = performance.now();
  await Servicos.identificar(CAFEINA, { ...opcoes, espera: undefined });
  igual(performance.now() - inicio > 900, true);
});

teste("rede fora do ar: sem conexão", async () => {
  const { opcoes } = rede({ [R.porChave(CAFEINA)]: semRede });
  await falhaCom(Servicos.buscarChave(CAFEINA, opcoes), "sem-conexao");
  await falhaCom(Servicos.identificar(CAFEINA, opcoes), "sem-conexao");
});

teste("tempo limite: o pedido é cancelado e vira sem conexão", async () => {
  const pegar = (url, { signal }) => new Promise((_, falhar) => signal.addEventListener("abort", () => falhar(signal.reason)));
  await falhaCom(Servicos.identificar(CAFEINA, { pegar, tempoLimite: 5 }), "sem-conexao");
});

teste("JSON malformado conta como falha do serviço", async () => {
  const { opcoes } = rede({ [R.porChave(CAFEINA)]: { status: 200, corpo: "<html>" } });
  await falhaCom(Servicos.buscarChave(CAFEINA, opcoes), "sem-conexao");
});

teste("erro 500 conta como falha do serviço", async () => {
  const { opcoes } = rede({ [R.porChave(CAFEINA)]: { status: 500, corpo: "" } });
  await falhaCom(Servicos.identificar(CAFEINA, opcoes), "sem-conexao");
});

teste("resposta 200 sem os campos esperados conta como desconhecido", async () => {
  for (const corpo of [null, {}, { PropertyTable: { Properties: "x" } }, R.propriedades(null, { CID: 1, SMILES: 5, IUPACName: {} })]) {
    const { opcoes } = rede({ [R.porChave(CAFEINA)]: R.ok(corpo), [R.porNome("ethanol")]: R.ok(corpo), [R.opsin("ethanol")]: R.ok(corpo) });
    await falhaCom(Servicos.buscarNome("ethanol", opcoes), "nome-desconhecido");
    await falhaCom(Servicos.buscarChave(CAFEINA, opcoes), "chave-desconhecida");
    igual(await Servicos.identificar(CAFEINA, opcoes), SEM_NOMES);
  }
});

teste("estruturas repetidas aparecem uma vez; as diferentes ficam", async () => {
  const lista = R.propriedades({ SMILES: "CCO" }, { SMILES: "OCC" }, { SMILES: "COC" });
  const { opcoes } = rede({ [R.porNome("x")]: R.ok(lista) });
  igual((await Servicos.buscarNome("x", opcoes)).estruturas, ["CCO", "COC"]);
});

teste("estrutura ilegível é pulada; se não sobra nenhuma, avisa", async () => {
  const mista = R.propriedades({ SMILES: "C(C)(C)(C)(C)=C" }, { SMILES: "etanol" }, { SMILES: "CCO" });
  igual((await Servicos.buscarNome("x", rede({ [R.porNome("x")]: R.ok(mista) }).opcoes)).estruturas, ["CCO"]);
  const ruim = R.ok(R.propriedades({ SMILES: "C(C)(C)(C)(C)=C" }));
  await falhaCom(Servicos.buscarNome("x", rede({ [R.porNome("x")]: ruim }).opcoes), "estrutura-ilegivel");
});

teste("menthol: sem estereoquímica, abre as opções", async () => {
  const { opcoes } = rede({ [R.porNome("menthol")]: R.mentol });
  const { estruturas } = await Servicos.buscarNome("mentol", opcoes);
  igual((await opcoesDe(estruturas[0])).length, 8);
});

teste("(-)-mentol: o OPSIN ignora o (-), então vale a estrutura do PubChem", async () => {
  const { opcoes } = rede({ [R.opsin("(-)-menthol")]: R.opsinMenos, [R.porNome("(-)-menthol")]: R.mentolMenos });
  const achado = await Servicos.buscarNome("(-)-mentol", opcoes);
  igual([achado.fonte, achado.estruturas], ["PubChem", ["C[C@@H]1CC[C@H]([C@@H](C1)O)C(C)C"]]);
  igual(await lerChave(achado.estruturas[0]), "NOOLISFMXDJSKH-KXUCPTDWSA-N");
});

teste("InChIKey da cafeína dá a molécula da cafeína", async () => {
  const { pedidos, opcoes } = rede({ [R.porChave(CAFEINA)]: R.chaves[CAFEINA] });
  const { estruturas } = await Servicos.buscarChave(CAFEINA, opcoes);
  igual(pedidos.map((p) => p.url), [R.porChave(CAFEINA)]);
  igual([estruturas.length, await lerChave(estruturas[0])], [1, CAFEINA]);
});

for (const chave of ["NOOLISFMXDJSKH-KXUCPTDWSA-N", BUTANODIOL]) {
  teste(`InChIKey ${chave}: a estrutura confere`, async () => {
    const { opcoes } = rede({ [R.porChave(chave)]: R.chaves[chave] });
    igual(await lerChave((await Servicos.buscarChave(chave, opcoes)).estruturas[0]), chave);
  });
}

teste("InChIKey inexistente", async () => {
  await falhaCom(Servicos.buscarChave(INEXISTENTE, rede({}).opcoes), "chave-desconhecida");
});

teste("InChIKey cuja estrutura gera outra chave é recusada", async () => {
  const { opcoes } = rede({ [R.porChave(CAFEINA)]: R.chaves[BUTANODIOL] });
  await falhaCom(Servicos.buscarChave(CAFEINA, opcoes), "chave-divergente");
});

teste("nomes e CAS da cafeína: dois pedidos, e vale o CAS mais citado", async () => {
  const { pedidos, opcoes } = rede({
    [R.porChave(CAFEINA)]: R.chaves[CAFEINA],
    [R.casDe(2519)]: R.ok(R.fichaDeCas({ "95789-13-2": 1, "58-08-2": 18 })),
  });
  igual(await Servicos.identificar(CAFEINA, opcoes), {
    iupac: "1,3,7-trimethylpurine-2,6-dione", popular: { nome: "cafeína", lingua: "pt" }, cas: "58-08-2", erroNoCas: null,
  });
  igual(pedidos.map((p) => p.url), [R.porChave(CAFEINA), R.casDe(2519)]);
});
teste("nomes e CAS: sem nome popular, com nome IUPAC e sem CAS", async () => {
  const achado = await Servicos.identificar(BUTANODIOL, rede({ [R.porChave(BUTANODIOL)]: R.chaves[BUTANODIOL] }).opcoes);
  igual(achado, { ...SEM_NOMES, iupac: "butane-2,3-diol" });
  igual(await Servicos.identificar(INEXISTENTE, rede({}).opcoes), SEM_NOMES);
});
teste("CAS com algarismo errado na ficha não vale", async () => {
  const { opcoes } = rede({
    [R.porChave(CAFEINA)]: R.chaves[CAFEINA],
    [R.casDe(2519)]: R.ok(R.fichaDeCas({ "58-08-3": 9, "58-08-2": 1 })),
  });
  igual((await Servicos.identificar(CAFEINA, opcoes)).cas, "58-08-2");
});
teste("o pedido do CAS falha: os nomes continuam", async () => {
  const { opcoes } = rede({ [R.porChave(CAFEINA)]: R.chaves[CAFEINA], [R.casDe(2519)]: R.ocupado });
  const { popular, cas, erroNoCas } = await Servicos.identificar(CAFEINA, opcoes);
  igual([popular.nome, cas, erroNoCas.motivo], ["cafeína", null, "ocupado"]);
});
teste("de vários compostos com a mesma InChIKey, vale o que tem título", async () => {
  const lista = R.ok(R.propriedades({ CID: 24291, SMILES: "[Na+].[Cl-]" }, { CID: 5234, Title: "Sodium Chloride", IUPACName: "sodium chloride" }));
  const { opcoes } = rede({ [R.porChave(CAFEINA)]: lista, [R.casDe(5234)]: R.ok(R.fichaDeCas({ "7647-14-5": 14, "14762-51-7": 4 })) });
  const { popular, cas } = await Servicos.identificar(CAFEINA, opcoes);
  igual([popular.nome, cas], ["sal de cozinha", "7647-14-5"]);
});

// Títulos e nomes IUPAC reais do PubChem, vistos em 27/12/2026.
for (const [titulo, iupac, esperado] of [
  ["Aspirin", "2-acetyloxybenzoic acid", "aspirina"],
  ["(-)-Menthol", "(1R,2S,5R)-5-methyl-2-propan-2-ylcyclohexan-1-ol", "(-)-mentol"],
  ["Ibuprofen, (+-)-", "2-[4-(2-methylpropyl)phenyl]propanoic acid", "ibuprofeno"],
  ["L-Ascorbic Acid", "(2R)-2-[(1S)-1,2-dihydroxyethyl]-3,4-dihydroxy-2H-furan-5-one", "vitamina C"],
  ["D-Glucose", "(3R,4S,5S,6R)-6-(hydroxymethyl)oxane-2,3,4,5-tetrol", "D-glicose"],
  ["L-Lactic Acid", "(2S)-2-hydroxypropanoic acid", "ácido L-lático"],
  ["Ethanol", "ethanol", "álcool etílico"],
  ["Water", "oxidane", "água"],
  ["Dimethyl Sulfoxide", "methylsulfinylmethane", "Dimethyl Sulfoxide"],
  ["Cyanocobalamin", "", "Cyanocobalamin"],
  ["Coenzyme Q10", "2-[(2E)-3,7-dimethylocta-2,6-dienyl]-5,6-dimethoxy", "Coenzyme Q10"],
  ["1,1,2-Trichloropropane", "1,1,2-trichloropropane", null],
  ["2-Methyl-3-pentanone", "2-methylpentan-3-one", null],
  ["(+-)-2-Butanol", "butan-2-ol", null],
  ["N-Methylacetamide", "N-methylacetamide", null],
  ["Dichloromethane", "dichloromethane", null],
  ["[(2S)-2-methylbutyl]azanium", "[(2S)-2-methylbutyl]azanium", null],
  ["", "methyl-[2,2,2-trichloro-1-[(4-fluorobenzoyl)amino]ethylidene]azanium", null],
]) {
  teste(`nome popular de "${titulo}": ${esperado}`, () => igual(Servicos.popular(titulo, iupac)?.nome ?? null, esperado));
}

// --- Imagem: abreviações ---
const aberta = (smiles, rotulos) =>
  Imagem.abrirAbreviacoes(`${smiles}<sep>${Object.entries(rotulos).map(([atomo, nome]) => `<a>${atomo}:${nome}</a>`).join("")}`);

teste("imagem: abreviações viram os grupos", async () => {
  for (const [nome, smiles] of [
    ["OMe", "COC1CC1"],
    ["Ph", "c1ccccc1C1CC1"],
    ["NO2", "O=[N+]([O-])C1CC1"],
    ["Boc", "CC(C)(C)OC(=O)C1CC1"],
    ["tBu", "CC(C)(C)C1CC1"],
  ]) {
    igual(await lerChave(aberta("*C1CC1", { 0: nome })), await lerChave(smiles));
  }
  igual(await lerChave(aberta("*c1ccc(*)cc1", { 0: "Me", 5: "CO2H" })), await lerChave("Cc1ccc(C(=O)O)cc1"));
});

teste("imagem: grupo genérico, marca ou rótulo desconhecido dá null", () => {
  igual(
    [
      aberta("*C1CC1", { 0: "R[1]" }),
      aberta("*C1CC1", { 0: "OAll" }),
      aberta("*C1CC1", { 0: "constructor" }),
      aberta("CC1CC1", { 0: "Me" }),
      Imagem.abrirAbreviacoes("*C1CC1"),
      Imagem.abrirAbreviacoes("C1CC1<sep><r>0:R[1]</r>"),
      Imagem.abrirAbreviacoes("*C1CC1<sep><a>0:Me</a><c>0:B</c>"),
      Imagem.abrirAbreviacoes("[1*]C1CC1"),
    ],
    Array(8).fill(null)
  );
});

teste("imagem: sem *, devolve o SMILES sem <sep>", () => {
  igual([Imagem.abrirAbreviacoes("CC[C@H](C)O<sep>"), Imagem.abrirAbreviacoes("CCO")], ["CC[C@H](C)O", "CCO"]);
});

teste("imagem: toda abreviação da tabela, num metila, é aceita pelo RDKit", () => {
  const recusadas = Object.keys(Imagem.ABREVIACOES).filter(
    (nome) => !Leitura.comRDKit(bib, aberta("C*", { 1: nome }), () => true)
  );
  igual(recusadas, []);
});

teste("imagem: Ph e NO2 num estereocentro mantêm R/S", async () => {
  for (const [nome, direto, oposto, naRamificacao] of [
    ["Ph", "c1ccccc1[C@@H](C)O", "c1ccccc1[C@H](C)O", "O[C@@H](c1ccccc1)C"],
    ["NO2", "O=[N+]([O-])[C@@H](C)O", "O=[N+]([O-])[C@H](C)O", "O[C@@H]([N+](=O)[O-])C"],
  ]) {
    const chave = await lerChave(direto);
    if (chave === (await lerChave(oposto))) throw new Error("os dois enantiômeros dão a mesma chave");
    igual(await lerChave(aberta("*[C@@H](C)O", { 0: nome })), chave);
    igual(await lerChave(aberta("O[C@@H](*)C", { 2: nome })), await lerChave(naRamificacao));
  }
});

// --- Imagem: pixels ---
// Uma folha branca com o contorno de um retângulo, em traço de `traco` pontos.
function folha(largura, altura, [x0, y0, x1, y1] = [0, 0, 0, 0], traco = 3) {
  const data = new Uint8ClampedArray(4 * largura * altura).fill(255);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const noContorno = x < x0 + traco || x >= x1 - traco || y < y0 + traco || y >= y1 - traco;
      if (noContorno) data.fill(0, 4 * (y * largura + x), 4 * (y * largura + x) + 3);
    }
  }
  return { data, width: largura, height: altura };
}

teste("imagem: a caixa acha um retângulo, também numa imagem grande", () => {
  for (const [largura, altura, retangulo, traco] of [
    [400, 300, [50, 60, 170, 130], 3],
    [2400, 1600, [1200, 300, 1500, 600], 9],
  ]) {
    const achada = Imagem.caixa(folha(largura, altura, retangulo, traco));
    const folgaDeErro = (2 * Math.max(largura, altura)) / Math.min(800, Math.max(largura, altura));
    if (!achada || achada.some((v, i) => Math.abs(v - retangulo[i]) > folgaDeErro)) {
      throw new Error(`esperado perto de ${retangulo}, veio ${achada}`);
    }
  }
});

teste("imagem: folha em branco não tem caixa", () => {
  igual([Imagem.caixa(folha(300, 200)), Imagem.caixa(folha(300, 200), false)], [null, null]);
});

teste("imagem: traço fino numa imagem grande não conta como folha em branco", () => {
  if (!Imagem.caixa(folha(2400, 1600, [1200, 300, 1500, 600]), false)) throw new Error("não achou o traço");
});

// --- Imagem: leitura ---
const comoArquivo = (url) => {
  const [cabecalho, texto] = url.split(",");
  const tipo = cabecalho.slice(5, cabecalho.indexOf(";"));
  return new Blob([Uint8Array.from(atob(texto), (letra) => letra.charCodeAt(0))], { type: tipo });
};

async function imagemRecusada(blob, motivo) {
  let erro = null;
  try {
    await Imagem.ler(blob);
  } catch (e) {
    erro = e;
  }
  igual(erro?.motivo, motivo);
}

for (const { nome, inchikey, imagem } of window.IMAGENS_EXEMPLO) {
  teste(`imagem: ${nome}`, async () => {
    const { smiles, confianca } = await Imagem.ler(comoArquivo(imagem));
    if (!(confianca > 0 && confianca <= 1)) throw new Error(`confiança ${confianca}`);
    igual(await lerChave(smiles), inchikey);
  });
}

teste("imagem: folha em branco é recusada como vazia", async () => {
  const tela = Object.assign(document.createElement("canvas"), { width: 200, height: 150 });
  await imagemRecusada(await new Promise((pronto) => tela.toBlob(pronto)), "vazia");
});

teste("imagem: arquivo que não é imagem é recusado", () =>
  imagemRecusada(new Blob(["CCO"], { type: "image/png" }), "imagem"));

async function rodar() {
  bib = await Bibliotecas.carregar();
  let falhas = 0;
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
    document.getElementById("lista").append(item);
  }
  document.getElementById("resumo").textContent =
    falhas === 0 ? `Os ${testes.length} testes passaram.` : `${falhas} de ${testes.length} testes falharam.`;
}
rodar();

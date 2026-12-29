// Testes do Preditor de ¹³C. Rodam em testes.html e no Node, com `node testes/rodar.js`.
const TESTES = [];
const teste = (nome, corpo) => TESTES.push({ nome, corpo });

function confere(condicao, mensagem) {
  if (!condicao) throw new Error(mensagem);
}
function perto(valor, esperado, tolerancia, oque) {
  confere(Math.abs(valor - esperado) <= tolerancia, `${oque}: ${valor}, esperado ${esperado} ± ${tolerancia}`);
}

const OCL = window.OCL;
const molecula = (smiles) => OCL.Molecule.fromSmiles(smiles);
const grafoDe = (mol) => Grafo.de(mol, OCL);

// Monta a molécula átomo por átomo. `atomos` são [z, carga] e `ligacoes`, [a, b, ordem].
function montar(atomos, ligacoes) {
  const mol = new OCL.Molecule(atomos.length, ligacoes.length);
  for (const [z, carga = 0] of atomos) mol.setAtomCharge(mol.addAtom(z), carga);
  for (const [a, b, ordem] of ligacoes) mol.setBondOrder(mol.addBond(a, b), ordem);
  return mol;
}

// Escreve o grafo na numeração de `nomes`, para dois grafos da mesma molécula ficarem iguais.
function descrever(grafo, nomes) {
  const nome = [];
  nomes.forEach((n, i) => { if (grafo.indice[i] >= 0) nome[grafo.indice[i]] = n; });
  const atomos = grafo.atomos.map((a, i) => `${nome[i]}:${a}`).sort();
  const ligacoes = grafo.ligacoes.map(([a, b, ...resto]) => `${[nome[a], nome[b]].sort()}:${resto}`).sort();
  return JSON.stringify([atomos, ligacoes]);
}

teste("renumerar os átomos dá o mesmo grafo a menos da ordem", () => {
  const mol = molecula("CC(=O)Oc1ccccc1C(=O)[O-]");
  const n = mol.getAllAtoms();
  // Passo primo com n: visita todos os átomos fora da ordem.
  const ordem = Array.from({ length: n }, (_, k) => (k * 5 + 3) % n);
  confere(new Set(ordem).size === n && ordem.some((i, k) => i !== k), "a ordem não embaralha");
  const novo = [];
  ordem.forEach((antigo, k) => (novo[antigo] = k));
  const embaralhada = montar(
    ordem.map((i) => [mol.getAtomicNo(i), mol.getAtomCharge(i)]),
    Array.from({ length: mol.getAllBonds() }, (_, b) =>
      [novo[mol.getBondAtom(1, b)], novo[mol.getBondAtom(0, b)], mol.getBondOrder(b)]).reverse()
  );
  const antes = descrever(grafoDe(mol), [...Array(n).keys()]);
  const depois = descrever(grafoDe(embaralhada), ordem);
  confere(antes === depois, `${antes} != ${depois}`);
});

teste("as duas formas de Kekulé dão o mesmo grafo", () => {
  // o-xileno: nas duas formas, a ligação entre os carbonos com metila muda de ordem.
  const xileno = (primeira) => montar(Array(8).fill([6]), [
    ...[0, 1, 2, 3, 4, 5].map((i) => [i, (i + 1) % 6, (i + primeira) % 2 ? 1 : 2]), [0, 6, 1], [1, 7, 1],
  ]);
  const [a, b] = [grafoDe(xileno(0)), grafoDe(xileno(1))];
  confere(JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} != ${JSON.stringify(b)}`);
  confere(a.ligacoes.filter(([, , tipo, emAnel]) => tipo === 4 && emAnel === 1).length === 6, "anel sem 6 aromáticas");
  confere(a.atomos.filter(([, , , aromatico, anel]) => aromatico === 1 && anel === 6).length === 6, "átomos do anel");
});

teste("H escritos no MOL contam em nH e não viram átomos", () => {
  // Metanol com os quatro H escritos.
  const mol = montar([[1], [6], [1], [8], [1], [1]], [[0, 1, 1], [2, 1, 1], [1, 3, 1], [3, 4, 1], [1, 5, 1]]);
  const { atomos, ligacoes, indice } = grafoDe(mol);
  confere(JSON.stringify([...atomos].sort()) === "[[6,3,0,0,0],[8,1,0,0,0]]", JSON.stringify(atomos));
  confere(ligacoes.length === 1 && String(ligacoes[0].slice(2)) === "1,0", JSON.stringify(ligacoes));
  // A OpenChemLib leva os H escritos para o fim; `indice` segue a ordem que a molécula passa a ter.
  indice.forEach((p, i) => {
    const z = mol.getAtomicNo(i);
    confere(z === 1 ? p === -1 : atomos[p][0] === z, `indice[${i}] = ${p}`);
  });
  confere(indice.length === 6, `${indice.length} posições`);
});

let modelo;
const prever = (smiles) => {
  modelo ??= Rede.abrir(REDE);
  const mol = molecula(smiles);
  const grafo = grafoDe(mol);
  return { grafo, atomos: Rede.prever(modelo, grafo) };
};

teste("a referência tem 20 moléculas", () => {
  confere(REFERENCIA.length === 20, `${REFERENCIA.length}`);
});

for (const { smiles, carbonos } of REFERENCIA) {
  teste(`${smiles} é igual ao PyTorch`, () => {
    const { grafo, atomos } = prever(smiles);
    confere(atomos.length === grafo.atomos.length, `${atomos.length} previsões`);
    confere(carbonos.length === grafo.atomos.filter(([z]) => z === 6).length, "faltam carbonos na referência");
    for (const [i, delta, desvio] of carbonos) {
      perto(atomos[i].delta, delta, 0.05, `δ do átomo ${i}`);
      perto(atomos[i].desvio, desvio, 0.05, `desvio do átomo ${i}`);
    }
  });
}

teste("metano, um átomo só, tem previsão", () => {
  const { atomos } = prever("C");
  confere(atomos.length === 1 && Number.isFinite(atomos[0].delta) && atomos[0].desvio > 0, JSON.stringify(atomos));
  confere(atomos[0].raro === false, "metano marcado como raro");
});

teste("elemento fora da lista marca os átomos a até 3 ligações", () => {
  const z = [92, 79, 78, 74].find((n) => !REDE.elementos.includes(n));
  // Cadeia de 7 carbonos com o metal na ponta.
  const mol = montar([[z], ...Array(7).fill([6])], [0, 1, 2, 3, 4, 5, 6].map((i) => [i, i + 1, 1]));
  const grafo = grafoDe(mol);
  const atomos = Rede.prever(Rede.abrir(REDE), grafo);
  const raros = grafo.indice.map((p) => atomos[p].raro);
  confere(String(raros) === "true,true,true,true,false,false,false,false", String(raros));
  confere(atomos.every((a) => Number.isFinite(a.delta)), "δ inválido");
});

teste("molécula de 100 átomos em menos de 1 s", () => {
  const modeloNovo = Rede.abrir(REDE);
  const mol = molecula("C".repeat(100));
  const inicio = Date.now();
  const atomos = Rede.prever(modeloNovo, grafoDe(mol));
  const ms = Date.now() - inicio;
  confere(atomos.length === 100, `${atomos.length} átomos`);
  confere(ms < 1000, `${ms} ms`);
});

// ---- Carbonos parecidos ----

// Seis chaves, do raio 0 ao 5, com o nome do ramo em cada raio.
const chavesDe = (...ramos) => Array.from({ length: 6 }, (_, raio) => `r${raio}-${ramos[raio] ?? ramos.at(-1)}`);
const montada = () => Vizinhanca.abrir(Vizinhanca.montar([
  // Três carbonos iguais até o raio 3; no raio 4, só um tem o ramo "x".
  { chaves: chavesDe("a", "a", "a", "a", "x"), delta: 10, codigo: "m1" },
  { chaves: chavesDe("a", "a", "a", "a", "y"), delta: 12, codigo: "m2" },
  { chaves: chavesDe("a", "a", "a", "a", "z"), delta: 20, codigo: "m3" },
  // Iguais entre si só até o raio 1.
  { chaves: chavesDe("b", "b", "c"), delta: 50, codigo: "m4" },
  { chaves: chavesDe("b", "b", "d"), delta: 51, codigo: "m5" },
  { chaves: chavesDe("b", "b", "e"), delta: 52, codigo: "m6" },
  // Quatro carbonos iguais de uma molécula só.
  ...Array(4).fill({ chaves: chavesDe("s"), delta: 47, codigo: "m7" }),
]));

teste("o ambiente vai de 0 a 5 ligações", () => {
  const chaves = Ambiente.chaves(molecula("CCCCCCC"), OCL);
  confere(chaves.size === 7 && [...chaves.values()].every((c) => c.length === 6), "faltam raios");
});

teste("a mediana e os percentis de uma vizinhança montada à mão conferem", () => {
  const achado = Vizinhanca.procurar(chavesDe("a", "a", "a", "a", "w"), montada());
  confere(JSON.stringify(achado) === '{"n":3,"moleculas":3,"mediana":12,"faixa":[10.4,18.4],"raio":3}', JSON.stringify(achado));
});

teste("acha o maior raio que existe e ignora vizinhança com menos de 3", () => {
  confere(Vizinhanca.procurar(chavesDe("a", "a", "a", "a", "x"), montada()).raio === 3, "raio");
});

teste("sem exemplo no raio 2, não há parecidos", () => {
  const tabela = montada();
  confere(Vizinhanca.procurar(chavesDe("b", "b", "c"), tabela) === null, "achou abaixo do raio 2");
  confere(Vizinhanca.procurar(chavesDe("s"), tabela) === null, "uma molécula só contou como evidência");
  confere(Vizinhanca.procurar(chavesDe("q"), tabela) === null, "achou o que não existe");
});

teste("a tabela da base acha a carbonila do cinamato de etila", () => {
  const mol = molecula("CCOC(=O)/C=C/c1ccccc1");
  const achado = Vizinhanca.procurar(Ambiente.chaves(mol, OCL).get(3), Vizinhanca.abrir(VIZINHANCAS));
  confere(achado && achado.raio >= 3 && achado.n >= 3, JSON.stringify(achado));
  perto(achado.mediana, 167, 2, "mediana");
});

// ---- Molécula vira sinais ----

function sinaisDe(smiles) {
  const previsto = Previsao.prever(smiles);
  confere(!previsto.motivo, `${smiles}: ${previsto.motivo}`);
  return previsto;
}
const avisosDe = (smiles) => sinaisDe(smiles).avisos.join(" | ");

const NUMERO_DE_SINAIS = [
  ["benzeno", "c1ccccc1", 1],
  ["p-nitrotolueno", "Cc1ccc(cc1)[N+](=O)[O-]", 5],
  ["cinamato de etila", "CCOC(=O)/C=C/c1ccccc1", 9],
  ["álcool isopropílico", "CC(C)O", 2],
  ["mentol com estereoquímica", "CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O", 10],
  ["mentol sem estereoquímica", "CC(C)C1CCC(C)CC1O", 10],
  ["terc-butanol", "CC(C)(C)O", 2],
  ["tolueno", "Cc1ccccc1", 5],
  ["butan-2-ol", "CCC(C)O", 4],
  ["valina", "CC(C)C(N)C(=O)O", 5],
  // A biblioteca trata a ligação C–N da amida como livre: as duas metilas saem juntas.
  ["DMF", "CN(C)C=O", 2],
  ["3-metilbut-2-enoato de metila", "CC(C)=CC(=O)OC", 6],
  ["2-metilbut-2-eno", "CC=C(C)C", 5],
  ["isobuteno", "C=C(C)C", 3],
  ["1-feniletanol: orto e meta continuam iguais", "CC(O)c1ccccc1", 6],
  ["1-adamantanol", "OC12CC3CC(C1)CC(C3)C2", 4],
  ["rimantadina", "CC(N)C12CC3CC(C1)CC(C3)C2", 6],
  ["2-adamantanona", "O=C1C2CC3CC(C2)CC1C3", 5],
  ["diamantano", "C1C2CC3C4CC5CC(C14)C(C2)C3C5", 3],
  ["cuneano", "C12C3C1C4C5C4C2C35", 3],
  ["norbornano", "C1CC2CCC1C2", 3],
  ["cânfora: as metilas do C7 são diferentes", "CC1(C)C2CCC1(C)C(=O)C2", 10],
  ["β-ciclodextrina sem estereoquímica", "OCC1OC2OC3C(CO)OC(OC4C(CO)OC(OC5C(CO)OC(OC6C(CO)OC(OC7C(CO)OC(OC8C(CO)OC(OC1C(O)C2O)C(O)C8O)C(O)C7O)C(O)C6O)C(O)C5O)C(O)C4O)C(O)C3O", 6],
  ["(2E,4Z)-hexa-2,4-dieno", "C/C=C\\C=C\\C", 6],
  ["D-arabinitol", "OC[C@@H](O)[C@H](O)[C@H](O)CO", 5],
  ["etanol com número de mapa", "C[CH2:1]O", 2],
  ["3,3-dimetilbutan-2-ol: terc-butila continua uma só", "CC(O)C(C)(C)C", 4],
];

for (const [nome, smiles, n] of NUMERO_DE_SINAIS) {
  teste(`${nome} dá ${n} sinais`, () => {
    const { sinais } = sinaisDe(smiles);
    confere(sinais.length === n, `${sinais.length} sinais`);
  });
}

teste("cada sinal tem os campos combinados, do maior δ para o menor", () => {
  const { sinais, mol } = sinaisDe("CCOC(=O)/C=C/c1ccccc1");
  confere(sinais.map((s) => s.letra).join("") === "ABCDEFGHI", "letras");
  confere(sinais.reduce((soma, s) => soma + s.nC, 0) === 11, "nC soma 11");
  sinais.forEach((s, k) => {
    confere(k === 0 || sinais[k - 1].delta >= s.delta, "fora de ordem");
    perto(s.faixa[1] - s.delta, REDE.fatorFaixa * s.desvio, 1e-9, "faixa");
    perto(s.delta - s.faixa[0], REDE.fatorFaixa * s.desvio, 1e-9, "faixa");
    confere(["boa", "média", "baixa"].includes(s.confianca), s.confianca);
    confere(s.atomos.length === s.nC && s.atomos.every((a) => mol.getAtomicNo(a) === 6), "átomos");
    confere(s.parecidos === null || s.parecidos.n >= 3, "parecidos");
    confere(typeof s.discorda === "boolean", "discorda");
  });
  const tipos = sinais.map((s) => `${s.tipo}/${s.nH}`).join();
  confere(tipos === "C=O/0,=CH/1,C arom./0,CH arom./1,CH arom./1,CH arom./1,=CH/1,CH₂/2,CH₃/3", tipos);
});

teste("os nomes dos tipos de carbono", () => {
  const casos = {
    "CC=O": "CHO,CH₃", "C=CC": "=CH,=CH₂,CH₃", "CC=C(C)C": "=C,=CH,CH₃,CH₃,CH₃", "C#CC": "≡C,≡CH,CH₃",
    "CC#N": "C≡N,CH₃", "CC(C)C": "CH,CH₃", "CC(C)(C)C": "C,CH₃", "Cn1c(=O)c2c(ncn2C)n(C)c1=O": "C arom.,C arom.,C=O,C=O,CH arom.,CH₃,CH₃,CH₃",
  };
  for (const [smiles, esperado] of Object.entries(casos)) {
    const tipos = sinaisDe(smiles).sinais.map((s) => s.tipo).sort().join();
    confere(tipos === esperado.split(",").sort().join(), `${smiles}: ${tipos}`);
  }
});

teste("faixas de bom senso: C=O de éster, CH₃ de etila e C≡N", () => {
  const ester = sinaisDe("CCOC(C)=O").sinais;
  confere(ester[0].delta > 160 && ester[0].delta < 180, `C=O ${ester[0].delta}`);
  const metila = sinaisDe("CCOC(=O)/C=C/c1ccccc1").sinais.at(-1).delta;
  confere(metila > 10 && metila < 20, `CH₃ ${metila}`);
  const nitrila = sinaisDe("CC#N").sinais.find((s) => s.tipo === "C≡N").delta;
  confere(nitrila > 110 && nitrila < 125, `C≡N ${nitrila}`);
});

teste("a confiança segue o erro esperado para o desvio", () => {
  const [um, dois] = [Previsao.confiancaDe(0.5), Previsao.confiancaDe(1.2)];
  confere(um === "boa" && dois === "média", `${um}, ${dois}`);
  // O décimo menos seguro da validação (erro médio de 3,1 ppm) é o de desvio acima de 1,9.
  confere(Previsao.confiancaDe(2.5) === "baixa" && Previsao.confiancaDe(80) === "baixa", "baixa");
});

teste("quando a base discorda, a confiança não é boa", () => {
  for (const smiles of ["CCOC(=O)/C=C/c1ccccc1", "CC(C)C1CCC(C)CC1O", "Cn1c(=O)c2c(ncn2C)n(C)c1=O"]) {
    for (const s of sinaisDe(smiles).sinais) {
      const esperado = Boolean(s.parecidos && s.parecidos.raio >= 3 && Math.abs(s.parecidos.mediana - s.delta) > 2);
      confere(s.discorda === esperado && !(s.discorda && s.confianca === "boa"), `${smiles} ${s.letra}`);
    }
  }
});

teste("recusa o que não dá para prever, com o motivo", () => {
  const casos = {
    "": "SMILES", "O": "carbono", "[Na+].[Cl-]": "mais de uma substância", "CCO.Cl": "mais de uma substância",
    "C*": "indefinido", "C1CC": "Não consegui ler", "CCOC(": "Não consegui ler", [`${"C".repeat(101)}`]: "limite é 100",
    "CC(C)(C)(C)C": "ligações demais", "CN(C)(C)C": "ligações demais", "[CH5]C": "ligações demais",
    "CC1(C)CCCC(C)(C)N1[O]": "radical", "CCC[CH2]": "radical", "CCCC[C]CCC": "radical",
  };
  for (const [smiles, trecho] of Object.entries(casos)) {
    const { motivo, sinais } = Previsao.prever(smiles);
    confere(!sinais && motivo?.includes(trecho), `${smiles.slice(0, 20)}: ${motivo}`);
  }
});

teste("avisa sobre flúor, fósforo, metal e deutério", () => {
  confere(avisosDe("FCCF").includes("¹⁹F"), avisosDe("FCCF"));
  confere(avisosDe("CCOP(=O)(OCC)OCC").includes("³¹P"), "fósforo");
  const platina = sinaisDe("CC[Pt](Cl)(Cl)CC");
  confere(platina.avisos.join().includes("Pt") && platina.sinais.every((s) => s.confianca === "baixa"), platina.avisos.join());
  confere(avisosDe("[2H]C(Cl)(Cl)Cl").includes("deutério"), "deutério");
  confere(avisosDe("CCO") === "", avisosDe("CCO"));
});

teste("avisa sobre carbocátion, amida dissubstituída e carga deslocalizada", () => {
  const cation = sinaisDe("CCCCCC[C+](C)CCC");
  confere(cation.sinais[0].confianca === "baixa" && cation.avisos.join().includes("carga positiva"), cation.avisos.join());
  for (const smiles of ["CN(C)C=O", "CCN(CC)C(=O)c1ccccc1"]) confere(avisosDe(smiles).includes("gira devagar"), smiles);
  for (const smiles of ["CNC(C)=O", "CN(C)CC", "CC(=O)N1CCCC1C"]) confere(!avisosDe(smiles).includes("gira devagar"), smiles);
  for (const smiles of ["Cn1cc[n+](C)c1", "CC([O-])=CC(C)=O"]) confere(avisosDe(smiles).includes("deslocalizada"), smiles);
  for (const smiles of ["CC(=O)[O-]", "C[N+](=O)[O-]", "CCC[NH3+]", "[O-][n+]1ccccc1"]) confere(!avisosDe(smiles).includes("deslocalizada"), smiles);
});

teste("nenhuma forma válida comum é recusada", () => {
  for (const smiles of ["CN(=O)=O", "CS(=O)(=O)C", "CP(C)(C)=O", "C[N+](C)(C)C", "C[B-](C)(C)C", "C[Si](C)(C)C", "CS(F)(F)(F)(F)F", "CC[Pt](Cl)(Cl)CC", "CI(=O)=O", "C[N+]#[C-]"]) sinaisDe(smiles);
});

teste("avisa que a estereoquímica não entra só quando faz diferença", () => {
  for (const smiles of ["C/C=C\\C", "CC=CC", "CC(O)C(C)Cl", "CC1CCC(C)CC1", "CCOC(=O)/C=C/c1ccccc1"]) {
    confere(avisosDe(smiles).includes("estereoquímica"), `${smiles} sem aviso`);
  }
  for (const smiles of ["CCC(C)O", "C=CC", "CC(C)=CC", "C1=CCCCC1", "CC1CCCCC1", "c1ccccc1", "CC(C)=O"]) {
    confere(!avisosDe(smiles).includes("estereoquímica"), `${smiles} com aviso`);
  }
});

teste("diastereotópicos: sinais separados, mesmo δ e aviso com as letras", () => {
  const { sinais, avisos } = sinaisDe("CC(C)C(N)C(=O)O");
  const metilas = sinais.filter((s) => s.tipo === "CH₃");
  confere(metilas.length === 2 && metilas[0].delta === metilas[1].delta, JSON.stringify(metilas.map((s) => s.delta)));
  const aviso = avisos.find((a) => a.includes("diastereotópicos"));
  confere(aviso?.includes(`${metilas[0].letra} e ${metilas[1].letra}`), aviso);
  confere(!avisosDe("CC(C)O").includes("diastereotópicos"), "isopropanol com aviso");
});

teste("a mesma molécula em dois SMILES dá os mesmos sinais", () => {
  const pares = [["CCOC(=O)/C=C/c1ccccc1", "c1ccc(/C=C/C(=O)OCC)cc1"], ["CC(C)C1CCC(C)CC1O", "OC1CC(C)CCC1C(C)C"]];
  for (const [a, b] of pares) {
    const [x, y] = [a, b].map((s) => sinaisDe(s).sinais.map((v) =>
      [v.letra, v.tipo, v.nC, v.delta.toFixed(3), v.confianca, v.parecidos?.mediana, v.parecidos?.raio].join(" ")).join("; "));
    confere(x === y, `${x} != ${y}`);
  }
});

teste("previsão de molécula com 100 átomos em menos de 1 s", () => {
  for (const smiles of ["C".repeat(100), `${"CC(C)".repeat(33)}O`, `C${"c1ccc(cc1)".repeat(16)}CCC`,
    "C12C3C4C5C1C6C7C2C8C3C9C4C1C5C6C2C7C8C9C12",
    "C1N2C3C4N(C2=O)CN2C5C6N(C2=O)CN2C7C8N(C2=O)CN2C9C%10N(C2=O)CN2C%11C%12N(C2=O)CN2C%13C%14N(C2=O)CN%14C(=O)N%13CN%12C(=O)N%11CN%10C(=O)N9CN8C(=O)N7CN6C(=O)N5CN4C(=O)N31"]) {
    const inicio = Date.now();
    sinaisDe(smiles);
    confere(Date.now() - inicio < 1000, `${smiles.slice(0, 12)}…: ${Date.now() - inicio} ms`);
  }
});

// ---- Espectro ----

const sinal = (letra, delta, nH = 1, nC = 1) => ({ letra, delta, nH, nC });
// As linhas de cada traçado do SVG: { letra, x, altura } com sinal para cima positivo.
const picos = (svg, traco) => [...svg.matchAll(new RegExp(`class="curva pico" data-traco="${traco}" data-letras="(\\w+)" data-x="[\\d.]+" d="M([\\d.]+) ([\\d.]+)V([\\d.]+)"`, "g"))]
  .map(([, letra, x, base, topo]) => ({ letra, x: Number(x), altura: base - topo }));
const letrasDe = (svg) => [...svg.matchAll(/<text class="letra"[^>]*? x="([\d.]+)" y="([\d.]+)"[^>]*>(\w+)</g)]
  .map(([, x, y, letra]) => ({ letra, x: Number(x), y: Number(y) }));

teste("DEPT-135: CH e CH₃ para cima, CH₂ para baixo; DEPT-90: só CH", () => {
  const casos = [0, 1, 2, 3].map((nH) => ({ nH }));
  confere(String(casos.map((s) => Espectro.visivel(s, "c13"))) === "1,1,1,1", "¹³C");
  confere(String(casos.map((s) => Espectro.visivel(s, "dept135"))) === "0,1,-1,1", "DEPT-135");
  confere(String(casos.map((s) => Espectro.visivel(s, "dept90"))) === "0,1,0,0", "DEPT-90");
  const svg = Espectro.svg([sinal("A", 150, 0), sinal("B", 100, 1), sinal("C", 60, 2), sinal("D", 20, 3)], { dept: true });
  const resumo = (traco) => picos(svg, traco).map((p) => p.letra + Math.sign(p.altura)).join();
  confere(resumo("c13") === "A1,B1,C1,D1", resumo("c13"));
  confere(resumo("dept135") === "B1,C-1,D1", resumo("dept135"));
  confere(resumo("dept90") === "B1", resumo("dept90"));
  confere(!Espectro.svg([sinal("A", 100)], {}).includes("DEPT"), "sem DEPT quando não se pede");
});

teste("a altura é proporcional ao número de carbonos", () => {
  const [a, b, c] = picos(Espectro.svg([sinal("A", 150, 1, 1), sinal("B", 100, 1, 2), sinal("C", 50, 1, 4)], {}), "c13");
  perto(b.altura / a.altura, 2, 0.02, "B/A");
  perto(c.altura / a.altura, 4, 0.02, "C/A");
});

teste("δ iguais ou muito próximos: letras separadas e linhas visíveis", () => {
  const sinais = [sinal("A", 128.8), sinal("B", 128.8), sinal("C", 128.6), sinal("D", 128.5)];
  for (const largura of [320, 1100]) {
    const svg = Espectro.svg(sinais, { largura });
    const letras = letrasDe(svg);
    confere(letras.length === 4, `${letras.length} letras`);
    letras.forEach((a, i) => letras.slice(i + 1).forEach((b) =>
      confere(Math.abs(a.x - b.x) >= 10 || Math.abs(a.y - b.y) >= 12, `${a.letra} sobre ${b.letra} em ${largura} px`)));
    const x = picos(svg, "c13").map((p) => p.x).sort((a, b) => a - b);
    confere(x.every((v, i) => i === 0 || v - x[i - 1] >= 2.9), `linhas em ${x}`);
  }
});

teste("com muitos sinais, nenhuma letra cobre outra nem sai do quadro", () => {
  const sinais = Array.from({ length: 70 }, (_, k) => sinal(k < 26 ? String.fromCharCode(65 + k) : `${String.fromCharCode(65 + (k % 26))}${Math.floor(k / 26) + 1}`, 30 - k * 0.1, 1, (k % 4) + 1));
  const letras = letrasDe(Espectro.svg(sinais, { largura: 320 }));
  confere(letras.length === 70, `${letras.length} letras`);
  letras.forEach((a, i) => {
    confere(a.x >= 0 && a.x <= 320 && a.y > 0, `${a.letra} em ${a.x}, ${a.y}`);
    letras.slice(i + 1).forEach((b) => confere(Math.abs(a.x - b.x) >= 7 * Math.max(a.letra.length, b.letra.length) || Math.abs(a.y - b.y) >= 12, `${a.letra} sobre ${b.letra}`));
  });
});

teste("o eixo se ajusta aos sinais e o δ negativo cabe", () => {
  confere(JSON.stringify(Espectro.eixo([sinal("A", 167.3), sinal("B", 14.2)])) === '{"de":180,"ate":0}', "padrão");
  const largo = Espectro.eixo([sinal("A", 213.5), sinal("B", -20)]);
  confere(largo.de >= 215 && largo.ate <= -22, JSON.stringify(largo));
  const svg = Espectro.svg([sinal("A", -0.7)], { largura: 500 });
  const [{ x }] = picos(svg, "c13");
  confere(x > 0 && x < 500, `x = ${x}`);
});

teste("o zoom deixa de fora o que não está na faixa", () => {
  const svg = Espectro.svg([sinal("A", 150), sinal("B", 30)], { de: 160, ate: 100 });
  confere(picos(svg, "c13").map((p) => p.letra).join() === "A" && letrasDe(svg).length === 1, "faixa");
});

teste("as letras da estrutura não se cobrem em molécula cheia", () => {
  const { mol, sinais } = sinaisDe("CC(C)CCC[C@@H](C)[C@H]1CC[C@H]2[C@@H]3CC=C4C[C@@H](O)CC[C@]4(C)[C@H]3CC[C@]12C");
  const letras = [...Estrutura.svg(mol, sinais).matchAll(/<text class="letra"[^>]*? x="([-\d.]+)" y="([-\d.]+)"[^>]*>([\w,]+)</g)]
    .map(([, x, y, letra]) => ({ letra, x: Number(x), y: Number(y) }));
  confere(letras.length === sinais.length, `${letras.length} letras`);
  letras.forEach((a, i) => letras.slice(i + 1).forEach((b) =>
    confere(Math.abs(a.x - b.x) >= 3.5 * (a.letra.length + b.letra.length) || Math.abs(a.y - b.y) >= 11, `${a.letra} sobre ${b.letra}`)));
});

// ---- Saídas ----

const cinamato = () => sinaisDe("CCOC(=O)/C=C/c1ccccc1").sinais;

teste("listagem do cinamato em português e em inglês", () => {
  const pt = Saida.texto(cinamato(), "pt");
  confere(/^RMN de ¹³C previsto δ 167,\d \(C\), 145,\d \(CH\), 134,\d \(C\), 129,\d \(CH\), 128,\d \(2CH\), 128,\d \(2CH\), 115,\d \(CH\), 60,\d \(CH₂\), 14,\d \(CH₃\)\.$/.test(pt), pt);
  const en = Saida.texto(cinamato(), "en");
  confere(/^Predicted ¹³C NMR δ 167\.\d \(C\), .*\(2CH\).*, 14\.\d \(CH₃\)\.$/.test(en), en);
});

teste("δ corrigido à mão sai no texto, na ordem de δ", () => {
  const sinais = cinamato();
  Object.assign(sinais[0], { delta: 10, corrigido: true });
  const pt = Saida.texto(sinais, "pt");
  confere(pt.endsWith("(CH₃), 10,0 (C).") && !pt.includes("167,"), pt);
});

teste("o CSV abre no Excel em português", () => {
  const sinais = cinamato();
  Object.assign(sinais[0], { delta: -1.5, corrigido: true });
  const csv = Saida.csv(sinais);
  const linhas = csv.slice(1).trimEnd().split("\r\n").map((l) => l.split(";"));
  confere(csv.startsWith("\uFEFF") && linhas.length === 10 && linhas.every((l) => l.length === 10), "BOM, linhas e colunas");
  confere(linhas[1].slice(0, 6).join(";") === "A;C=O;-1,5;;;corrigido", linhas[1].join(";"));
  confere(linhas[2][1] === "CH=" && /^145,\d$/.test(linhas[2][2]) && /^\d+,\d$/.test(linhas[2][3]), linhas[2].join(";"));
});

teste("a imagem leva fundo e estilo próprios", () => {
  const imagem = Saida.imagem(Espectro.svg(cinamato(), { dept: true }));
  confere(imagem.startsWith("<svg") && imagem.includes('fill="#fff"') && imagem.includes("<style>") && imagem.includes(".pico"), imagem.slice(0, 200));
});

teste("moléculas muito pequenas e carbonos com vários Br ou I têm confiança baixa e aviso", () => {
  for (const [smiles, trecho] of [["C=O", "muito pequena"], ["O=C=O", "muito pequena"], ["BrC(Br)(Br)Br", "Br ou I"], ["CCC(I)I", "Br ou I"]]) {
    const { sinais, avisos } = Previsao.prever(smiles);
    confere(sinais.some((s) => s.confianca === "baixa"), `${smiles} sem confiança baixa`);
    confere(avisos.some((a) => a.includes(trecho)), `${smiles}: ${avisos}`);
  }
  // Br aromático e um só Br seguem a regra comum.
  for (const smiles of ["Brc1ccccc1", "CCCCBr"]) {
    const { sinais, avisos } = Previsao.prever(smiles);
    confere(!avisos.some((a) => a.includes("Br ou I")), `${smiles}: ${avisos}`);
    confere(sinais.some((s) => s.confianca === "boa"), `${smiles} sem confiança boa`);
  }
});

function rodarTestes() {
  return TESTES.map(({ nome, corpo }) => {
    try {
      const inicio = Date.now();
      corpo();
      return { nome, ms: Date.now() - inicio };
    } catch (erro) {
      return { nome, erro: erro.message };
    }
  });
}

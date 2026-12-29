// Separa os casos de teste e refaz a tabela de ¹H sem eles.
//
//   node testes/medir/casos.js nmrshiftdb2withsignals.sd saida
//
// A parte 0 é a mesma divisão por molécula do treino do Preditor de ¹³C.
const fs = require("fs");
const path = require("path");
const RAIZ = path.join(__dirname, "../..");
const ler = (nome) => fs.readFileSync(path.join(RAIZ, nome), "utf8");
globalThis.window = globalThis;
globalThis.document = { baseURI: "file:///" };
new Function(ler("js/bibliotecas/openchemlib.js"))();
const OCL = window.OCL;
const Ambiente = new Function(`${ler("js/ambiente.js")}; return Ambiente;`)();
const [base, saida] = process.argv.slice(2);
const MINIMO = [1, 1, 3, 3, 3]; // o mesmo de scripts/gerar_deslocamentos.js, do Simulador

const media = (l) => l.reduce((a, b) => a + b) / l.length;
const quantil = (o, q) => {
  const k = (o.length - 1) * q, b = Math.floor(k);
  return o[b] + ((o[b + 1] ?? o[b]) - o[b]) * (k - b);
};
const sortear = (s) => () => (s = (s * 48271) % 2147483647) / 2147483647;

function classesDe(mol) {
  const plana = mol.getCompactCopy();
  plana.stripStereoInformation();
  plana.ensureHelperArrays(OCL.Molecule.cHelperSymmetrySimple);
  return (i) => plana.getSymmetryRank(i);
}

const registros = [];
for (const texto of fs.readFileSync(base, "latin1").split(/\$\$\$\$\r?\n/)) {
  if (texto.includes("<NMRProgram>")) continue;
  const espectros = (n) => [...texto.matchAll(new RegExp(`> <Spectrum ${n} \\d+>\\r?\\n([^\\r\\n]*)`, "g"))].map((m) => m[1]);
  const [c13, h1] = [espectros("13C"), espectros("1H")];
  if (!c13.length && !h1.length) continue;
  let mol, mapa, codigo;
  try {
    ({ molecule: mol, map: mapa } = OCL.Molecule.fromMolfileWithAtomMap(`${texto.slice(0, texto.indexOf("M  END") + 6)}\n`));
    if (!mol.getAllAtoms()) continue;
    const plana = mol.getCompactCopy();
    plana.stripStereoInformation();
    plana.removeExplicitHydrogens();
    codigo = plana.getIDCode();
  } catch {
    continue;
  }
  mol.ensureHelperArrays(OCL.Molecule.cHelperRings);
  const novo = [];
  Array.from(mapa).forEach((antigo, i) => (novo[antigo] = i));
  // δ por átomo pesado; um H escrito conta no átomo dele.
  const porAtomo = (espectro, serve) => {
    const saida = new Map();
    for (const pico of (espectro ?? "").split("|")) {
      const [ppm, , indice] = pico.split(";");
      let i = indice ? novo[+indice] : undefined;
      if (i === undefined) continue;
      if (mol.getAtomicNo(i) === 1) i = mol.getConnAtom(i, 0);
      if (!serve(i, +ppm)) continue;
      if (!saida.has(i)) saida.set(i, []);
      saida.get(i).push(+ppm);
    }
    return saida;
  };
  const c = c13.map((e) => porAtomo(e, (i, d) => mol.getAtomicNo(i) === 6 && d > -60 && d < 300));
  const h = h1.map((e) => porAtomo(e, (i, d) => mol.getAllHydrogens(i) > 0 && d >= -5 && d <= 20));
  registros.push({ mol, codigo, c, h });
}

const codigos = [...new Set(registros.filter((r) => r.c.some((m) => m.size)).map((r) => r.codigo))].sort();
const parteDe = sortear(1);
const parte0 = new Set(codigos.filter(() => Math.floor(parteDe() * 5) === 0));
console.log(`moléculas com ¹³C: ${codigos.length}, na parte 0: ${parte0.size}`);

// Tabela de ¹H sem a parte 0.
const raios = Array.from({ length: Ambiente.RAIOS }, () => new Map());
for (const { mol, codigo, h } of registros) {
  if (parte0.has(codigo) || !h.length) continue;
  const chaves = Ambiente.chaves(mol, OCL);
  const guardar = (lista, delta) => lista.forEach((chave, r) => {
    if (!raios[r].has(chave)) raios[r].set(chave, []);
    raios[r].get(chave).push(delta);
  });
  for (const espectro of h) {
    for (const [i, deltas] of espectro) {
      guardar(chaves.get(i), media(deltas));
      if (deltas.length === 2 && deltas[0] !== deltas[1] && Ambiente.eMetileno(mol, i)) {
        guardar(Ambiente.marcar(chaves.get(i), "+"), Math.max(...deltas));
        guardar(Ambiente.marcar(chaves.get(i), "-"), Math.min(...deltas));
      }
    }
  }
}
const linhas = raios.map((mapa, r) => [...mapa].filter(([, l]) => l.length >= MINIMO[r]).map(([chave, l]) => {
  l.sort((a, b) => a - b);
  return [chave, ...[0.5, 0.1, 0.9].map((q) => Math.round(quantil(l, q) * 100)), l.length].join(" ");
}).join("\n"));
fs.writeFileSync(path.join(saida, "deslocamentos.js"), `const DESLOCAMENTOS = { raios: ${JSON.stringify(linhas)} };`);

// Casos: moléculas da parte 0 com todos os carbonos atribuídos, uma vez cada.
const sorteio = sortear(7);
const ordem = registros.filter((r) => parte0.has(r.codigo)).map((r) => [sorteio(), r]).sort((a, b) => a[0] - b[0]).map(([, r]) => r);
const vistos = new Set(), casos = [];
for (const { mol, codigo, c, h } of ordem) {
  if (vistos.has(codigo) || mol.getFragmentNumbers([], false, false) > 1) continue;
  const carbonos = [...Array(mol.getAllAtoms()).keys()].filter((i) => mol.getAtomicNo(i) === 6);
  const c13 = c.find((m) => m.size === carbonos.length);
  if (carbonos.length < 4 || !c13) continue;
  vistos.add(codigo);
  const classe = classesDe(mol);
  const juntar = (mapa, atomos, comoC) => {
    const grupos = new Map();
    for (const i of atomos) {
      if (!grupos.has(classe(i))) grupos.set(classe(i), { deltas: [], n: 0, tipo: mol.getAllHydrogens(i) });
      const g = grupos.get(classe(i));
      g.deltas.push(...mapa.get(i));
      g.n += mol.getAllHydrogens(i);
    }
    // Sinais que coincidem saem como um só, como na listagem de uma pessoa.
    const sinais = [];
    for (const { deltas, n, tipo } of grupos.values()) {
      const d = Number(media(deltas).toFixed(comoC ? 1 : 2));
      const igual = sinais.find((s) => s.d === d && (comoC ? s.tipo === tipo : true));
      if (!igual) sinais.push(comoC ? { d, tipo } : { d, nH: n });
      else if (!comoC) igual.nH += n;
    }
    return sinais.sort((a, b) => b.d - a.d);
  };
  const comH = carbonos.filter((i) => mol.getAllHydrogens(i));
  const h1 = comH.length ? h.find((m) => comH.every((i) => m.has(i))) : null;
  casos.push({ smiles: mol.toIsomericSmiles(), c: juntar(c13, carbonos, true), h: h1 ? juntar(h1, comH, false) : null });
}
fs.writeFileSync(path.join(saida, "casos.json"), JSON.stringify(casos));
console.log(`casos: ${casos.length}, com ¹H: ${casos.filter((x) => x.h).length}`);

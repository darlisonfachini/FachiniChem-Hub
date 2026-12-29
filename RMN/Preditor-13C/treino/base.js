// Leitura do nmrshiftdb2, comum a extrair.js e gerar_vizinhancas.js.
const fs = require("fs");
const path = require("path");

const RAIZ = path.join(__dirname, "..");
const ler = (nome) => fs.readFileSync(path.join(RAIZ, nome), "utf8");
global.window = global;
global.document = { baseURI: "file:///" };
new Function(ler("js/bibliotecas/openchemlib.js"))();
const OCL = window.OCL;
// Cada módulo da página é uma `const` global; aqui ele volta como valor.
const modulo = (nome, arquivo) => new Function(`${ler(arquivo)}; return ${nome};`)();
const Grafo = modulo("Grafo", "js/grafo.js");

// Chama `usar` para cada registro com ¹³C medido, com { mol, grafo, codigo, porAtomo }; `porAtomo`
// leva do átomo da `mol` ao δ médio dele. Devolve a contagem do que ficou de fora.
function lerBase(arquivo, usar) {
  const contagem = { calculados: 0, ilegiveis: 0, deltasFora: 0 };
  for (const registro of fs.readFileSync(arquivo, "latin1").split(/\$\$\$\$\r?\n/)) {
    const espectros = [...registro.matchAll(/> <Spectrum 13C \d+>\r?\n([^\r\n]*)/g)].map((m) => m[1]);
    if (!espectros.length) continue;
    if (registro.includes("<NMRProgram>")) {
      contagem.calculados++;
      continue;
    }
    let mol, mapa, codigo, grafo;
    try {
      ({ molecule: mol, map: mapa } = OCL.Molecule.fromMolfileWithAtomMap(registro.slice(0, registro.indexOf("M  END") + 6) + "\n"));
      if (!mol.getAllAtoms()) throw new Error("vazia");
      const plana = mol.getCompactCopy();
      plana.stripStereoInformation();
      plana.removeExplicitHydrogens();
      codigo = plana.getIDCode();
      grafo = Grafo.de(mol, OCL);
    } catch {
      contagem.ilegiveis++;
      continue;
    }
    // O índice do espectro é o do arquivo.
    const novo = [];
    Array.from(mapa).forEach((antigo, i) => (novo[antigo] = i));
    const deltas = new Map();
    for (const espectro of espectros) {
      for (const pico of espectro.split("|")) {
        const [ppm, , indice] = pico.split(";");
        const i = indice ? novo[+indice] : undefined;
        if (i === undefined || mol.getAtomicNo(i) !== 6) continue;
        const delta = +ppm;
        if (!(delta > -60 && delta < 300)) {
          contagem.deltasFora++;
          continue;
        }
        if (!deltas.has(i)) deltas.set(i, []);
        deltas.get(i).push(delta);
      }
    }
    if (!deltas.size) continue;
    const porAtomo = new Map([...deltas].map(([i, l]) => [i, l.reduce((a, b) => a + b) / l.length]));
    usar({ mol, grafo, codigo, porAtomo });
  }
  return contagem;
}

module.exports = { OCL, Grafo, RAIZ, modulo, lerBase };

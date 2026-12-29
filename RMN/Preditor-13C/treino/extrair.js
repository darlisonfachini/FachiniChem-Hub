// Gera treino/saida/moleculas.json a partir do nmrshiftdb2.
//
//   node treino/extrair.js nmrshiftdb2withsignals.sd
//   node treino/extrair.js --smiles < lista.json     (grafos de uma lista de SMILES, para o exportar.py)
//
// O arquivo (cerca de 160 MB) vem de https://sourceforge.net/projects/nmrshiftdb2/files/data/
const fs = require("fs");
const path = require("path");
const { OCL, Grafo, lerBase } = require("./base.js");

const PARTES = 5;
const SEMENTE = 1;

// A parte é sorteada por molécula sem estereoquímica: a mesma nunca está no treino e no teste.
function dividir(moleculas) {
  let s = SEMENTE;
  const sortear = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const codigos = [...new Set(moleculas.map((m) => m.codigo))].sort();
  const parte = new Map(codigos.map((c) => [c, Math.floor(sortear() * PARTES)]));
  for (const m of moleculas) {
    m.parte = parte.get(m.codigo);
    delete m.codigo;
  }
  return codigos.length;
}

const [argumento] = process.argv.slice(2);
if (argumento === "--smiles") {
  const lista = JSON.parse(fs.readFileSync(0, "utf8"));
  process.stdout.write(JSON.stringify(lista.map((s) => Grafo.de(OCL.Molecule.fromSmiles(s), OCL))));
} else if (argumento) {
  const moleculas = [];
  const contagem = lerBase(argumento, ({ grafo, codigo, porAtomo }) => {
    const alvos = [...porAtomo].map(([i, delta]) => [grafo.indice[i], delta]);
    moleculas.push({ atomos: grafo.atomos, ligacoes: grafo.ligacoes, alvos, codigo });
  });
  const distintas = dividir(moleculas);
  fs.mkdirSync(path.join(__dirname, "saida"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "saida", "moleculas.json"), JSON.stringify(moleculas));
  fs.writeFileSync(path.join(__dirname, "saida", "contagem.json"), JSON.stringify({ moleculas: distintas }));
  console.log(`registros: ${moleculas.length}`);
  console.log(`moléculas distintas: ${distintas}`);
  console.log(`carbonos: ${moleculas.reduce((soma, m) => soma + m.alvos.length, 0)}`);
  console.log(`espectros calculados fora: ${contagem.calculados}, ilegíveis: ${contagem.ilegiveis}, δ fora da faixa: ${contagem.deltasFora}`);
} else {
  console.error("uso: node treino/extrair.js <arquivo.sd>");
  process.exitCode = 1;
}

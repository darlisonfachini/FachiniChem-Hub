// Transforma cada SMILES de saida/smiles.txt na entrada da rede do Preditor de ¹³C.
//
//   node montar/grafos.js 0 4      (e também 1 4, 2 4 e 3 4, em paralelo)
//
// grafo.js é a cópia do Preditor: a rede só acerta com os mesmos átomos e anéis que viu no treino.
const fs = require("fs");
const path = require("path");
global.window = global;
global.document = { baseURI: "file:///" };
const ler = (nome) => fs.readFileSync(path.join(__dirname, nome), "utf8");
new Function(ler("../js/bibliotecas/openchemlib.js"))();
const OCL = window.OCL;
const Grafo = new Function(`${ler("grafo.js")}; return Grafo;`)();

const [parte, partes] = process.argv.slice(2).map(Number);
const todos = ler("saida/smiles.txt").split("\n");
const tamanho = Math.ceil(todos.length / partes);
const pedacos = [];
let falhas = 0;
for (const smiles of todos.slice(parte * tamanho, (parte + 1) * tamanho)) {
  let grafo = { atomos: [], ligacoes: [] };
  try {
    grafo = Grafo.de(OCL.Molecule.fromSmiles(smiles), OCL);
  } catch {
    falhas++;
  }
  const { atomos, ligacoes } = grafo;
  const b = Buffer.alloc(4 + 5 * atomos.length + 5 * ligacoes.length);
  b.writeUInt16LE(atomos.length, 0);
  b.writeUInt16LE(ligacoes.length, 2);
  let k = 4;
  for (const atomo of atomos) for (const v of atomo) b.writeInt8(v, k++);
  for (const [u, v, tipo, anel] of ligacoes) {
    b.writeUInt16LE(u, k);
    b.writeUInt16LE(v, k + 2);
    b.writeUInt8(tipo + 5 * anel, k + 4);
    k += 5;
  }
  pedacos.push(b);
}
fs.writeFileSync(path.join(__dirname, "saida", `grafos-${parte}.bin`), Buffer.concat(pedacos));
console.log(`parte ${parte}: ${pedacos.length} moléculas, ${falhas} ilegíveis`);

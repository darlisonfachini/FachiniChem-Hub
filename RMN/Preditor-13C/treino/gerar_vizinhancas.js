// Gera dados/vizinhancas.js a partir do nmrshiftdb2.
//
//   node treino/gerar_vizinhancas.js nmrshiftdb2withsignals.sd
const fs = require("fs");
const path = require("path");
const { OCL, RAIZ, modulo, lerBase } = require("./base.js");

const Ambiente = modulo("Ambiente", "js/ambiente.js");
const Vizinhanca = modulo("Vizinhanca", "js/vizinhanca.js");

const [arquivo] = process.argv.slice(2);
if (arquivo) {
  const carbonos = [];
  lerBase(arquivo, ({ mol, codigo, porAtomo }) => {
    const chaves = Ambiente.chaves(mol, OCL);
    for (const [i, delta] of porAtomo) carbonos.push({ chaves: chaves.get(i), delta, codigo });
  });
  const { raios } = Vizinhanca.montar(carbonos);
  const texto = `// Gerado por treino/gerar_vizinhancas.js. Não editar à mão.
// Derivado do nmrshiftdb2 (www.nmrshiftdb.org). Licença própria: veja LICENCA.txt.
// Um texto por raio, de 2 a 5 ligações. Cada linha: chave, mediana, percentis 10 e 90 (em décimos de ppm), nº de carbonos e de moléculas.
const VIZINHANCAS = { raios: ${JSON.stringify(raios)} };
`;
  fs.writeFileSync(path.join(RAIZ, "dados", "vizinhancas.js"), texto);
  console.log(`carbonos: ${carbonos.length}`);
  console.log(`vizinhanças por raio (2 a 5): ${raios.map((t) => t.split("\n").length).join(", ")}`);
  console.log(`${(Buffer.byteLength(texto) / 1e6).toFixed(2)} MB`);
} else {
  console.error("uso: node treino/gerar_vizinhancas.js <arquivo.sd>");
  process.exitCode = 1;
}

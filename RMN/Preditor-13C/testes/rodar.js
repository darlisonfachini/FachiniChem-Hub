// Roda testes.js no Node: node testes/rodar.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// A OpenChemLib procura a janela do navegador.
globalThis.window = globalThis;
globalThis.document = { baseURI: "file:///" };

const ler = (arquivo) => fs.readFileSync(path.join(__dirname, arquivo), "utf8");
// Os scripts da página, na ordem de testes.html. Juntos, as `const` globais de um valem no outro.
const scripts = [...ler("testes.html").matchAll(/<script src="([^"]+)"/g)].map(([, src]) => src);
const resultados = vm.runInThisContext(scripts.map(ler).join("\n") + "\nrodarTestes()");
for (const { nome, erro, ms } of resultados) console.log(erro ? `FALHOU ${nome}: ${erro}` : `ok ${nome} (${ms} ms)`);
const falhas = resultados.filter((r) => r.erro).length;
console.log(`${resultados.length} testes, ${falhas} falhas`);
process.exitCode = falhas ? 1 : 0;

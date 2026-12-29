// Resume saida/medidas-*.jsonl: node testes/medir/resumo.js
const fs = require("fs");
const path = require("path");

const SAIDA = path.join(__dirname, "saida");
const casos = {};
for (const arquivo of fs.readdirSync(SAIDA)) {
  const tipo = /^medidas-(\w+)-\d+\.jsonl$/.exec(arquivo)?.[1];
  if (tipo) (casos[tipo] ??= []).push(...fs.readFileSync(path.join(SAIDA, arquivo), "utf8").trim().split("\n").filter(Boolean).map(JSON.parse));
}
const porcento = (x) => `${(100 * x).toFixed(1)}%`;
// Intervalo de Wilson, 95%.
function faixa(k, n) {
  const z = 1.96, p = k / n, meio = (p + z * z / (2 * n)) / (1 + z * z / n);
  const lado = (z / (1 + z * z / n)) * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return `${porcento(meio - lado)} a ${porcento(meio + lado)}`;
}
for (const [tipo, todos] of Object.entries(casos)) {
  const lista = todos.filter((c) => !c.semResposta);
  const ate = (k) => lista.filter((c) => c.lugar && c.lugar <= k).length;
  const ms = lista.map((c) => c.ms).sort((a, b) => a - b);
  console.log(`${tipo}: ${lista.length} (e ${todos.length - lista.length} sem resposta na base) | 1º ${porcento(ate(1) / lista.length)} (${faixa(ate(1), lista.length)}) | 5 primeiros ${porcento(ate(5) / lista.length)} | 10 primeiros ${porcento(ate(10) / lista.length)} | ${ms[ms.length >> 1]} ms`);
  // O que a nota do 1º lugar diz: com a molécula na base, e se ela não estivesse.
  const cortes = [0, 0.02, 0.035, 0.05, 0.075, 0.1, 0.15, 0.2, 0.3, 1];
  cortes.slice(1).forEach((b, k) => {
    const a = cortes[k], dentro = (x) => x !== null && x <= b && (x > a || (k === 0 && x >= a));
    const primeiros = lista.filter((c) => dentro(Math.min(c.notaCerta ?? 1, c.notaErrada ?? 1)));
    const certos = primeiros.filter((c) => c.lugar === 1).length;
    const semEla = lista.filter((c) => dentro(c.notaErrada)).length;
    console.log(`   nota até ${b}: ${primeiros.length} primeiros lugares, ${certos} certos; sem a molécula na base seriam ${semEla}, todos errados`);
  });
}

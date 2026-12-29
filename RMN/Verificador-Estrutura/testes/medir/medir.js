// Mede o veredito e a classificação com espectros reais, usando o motor da página.
//
//   node testes/medir/medir.js saida N parte partes     uma fatia dos casos (rodar as fatias em paralelo)
//   node testes/medir/medir.js saida resumo [gravar]    junta as fatias; com "gravar", atualiza dados/cortes.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const RAIZ = path.join(__dirname, "../..");
const [saida, comando, parte, partes] = process.argv.slice(2);
const MODOS = ["c", "cTipo", "h", "hInt", "cH", "cTipoH"];

const quantil = (lista, q) => {
  const o = [...lista].sort((a, b) => a - b);
  const k = (o.length - 1) * q, b = Math.floor(k);
  return o[b] + ((o[b + 1] ?? o[b]) - o[b]) * (k - b);
};
const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;

function medir() {
  globalThis.window = globalThis;
  globalThis.document = { baseURI: "file:///" };
  const fontes = ["js/bibliotecas/openchemlib.js", "js/grafo.js", "js/rede.js", "js/ambiente.js", "js/deslocamento.js", "dados/cortes.js", "dados/solventes.js",
    "busca/traducao.js", "busca/busca.js", "js/previsao-c.js", "js/previsao-h.js", "js/casamento.js", "js/veredito.js", "js/isomeros.js"].map((f) => path.join(RAIZ, f));
  fontes.splice(1, 0, path.join(saida, "rede.js"), path.join(saida, "deslocamentos.js"));
  const { PrevisaoC, PrevisaoH, Veredito, Isomeros } = vm.runInThisContext(
    `${fontes.map((f) => fs.readFileSync(f, "utf8")).join("\n")}\n;({ PrevisaoC, PrevisaoH, Veredito, Isomeros })`);
  // Os seis modos usam a mesma previsão.
  for (const P of [PrevisaoC, PrevisaoH]) {
    const prever = P.prever, memoria = new Map();
    P.prever = (s) => {
      if (memoria.size > 200) memoria.clear();
      if (!memoria.has(s)) memoria.set(s, prever(s));
      return memoria.get(s);
    };
  }
  const todos = JSON.parse(fs.readFileSync(path.join(saida, "casos.json")));
  const comH = todos.filter((x) => x.h), semH = todos.filter((x) => !x.h);
  const casos = [...comH, ...semH].slice(0, +comando).filter((_, k) => k % partes === +parte);
  const linhas = [];
  for (const { smiles, c, h } of casos) {
    const soD = c.map(({ d }) => ({ d })), hSemInt = h?.map(({ d }) => ({ d }));
    const entradas = { c: { c: soD }, cTipo: { c }, ...(h ? { h: { h: hSemInt }, hInt: { h }, cH: { c: soD, h }, cTipoH: { c, h } } : {}) };
    const { lista } = Isomeros.deposicao(smiles);
    const linha = { smiles, modos: {} };
    for (const [modo, entrada] of Object.entries(entradas)) {
      const certa = Veredito.comparar(smiles, entrada);
      if (certa.motivo || certa.semNucleo.length) { linha.motivo = certa.motivo ?? certa.semNucleo[0]; continue; }
      const outros = lista.map((s) => Veredito.comparar(s, entrada)).filter((r) => !r.motivo && !r.semNucleo.length);
      const m = (linha.modos[modo] = { certa: [certa.media, certa.nota], outros: outros.map((r) => [r.media, r.nota]) });
      if (modo === "hInt") m.razoes = certa.h.casamento.pares.filter(({ p }) => !certa.h.previstos[p].trocavel).map(({ p, m }) => Math.abs(certa.h.previstos[p].delta - certa.h.medidos[m].d) / certa.h.previstos[p].desvio);
    }
    linhas.push(linha);
  }
  fs.writeFileSync(path.join(saida, `fatia${parte}.json`), JSON.stringify(linhas));
}

function resumir() {
  const linhas = fs.readdirSync(saida).filter((f) => /^fatia\d+\.json$/.test(f)).flatMap((f) => JSON.parse(fs.readFileSync(path.join(saida, f))));
  const recusadas = linhas.filter((l) => l.motivo);
  console.log(`moléculas: ${linhas.length}, recusadas: ${recusadas.length}`, [...new Set(recusadas.map((l) => l.motivo))]);
  const cortes = {}, tabela = {};
  for (const modo of MODOS) {
    const m = linhas.map((l) => l.modos[modo]).filter(Boolean);
    const medias = m.map((x) => x.certa[0]);
    const [duvida, nao] = [0.8, 0.95].map((q) => Number(quantil(medias, q).toFixed(2)));
    cortes[modo] = { duvida, nao };
    const comIsomeros = m.filter((x) => x.outros.length);
    const outros = comIsomeros.flatMap((x) => x.outros);
    const primeira = comIsomeros.map((x) => x.outros.every((o) => x.certa[1] < o[1]));
    const naFrente = comIsomeros.map((x) => x.outros.every((o) => x.certa[1] - o[1] < 3));
    tabela[modo] = {
      moleculas: m.length, isomeros: outros.length, duvida, nao,
      "isômeros: não combina %": +(100 * media(outros.map((o) => +(o[0] > nao)))).toFixed(0),
      "isômeros: combina %": +(100 * media(outros.map((o) => +(o[0] <= duvida)))).toFixed(0),
      "certa em 1º %": +(100 * media(primeira.map(Number))).toFixed(1),
      "certa em 1º ou empatada %": +(100 * media(naFrente.map(Number))).toFixed(1),
    };
  }
  console.table(tabela);
  const fatorH = Number(quantil(linhas.flatMap((l) => l.modos.hInt?.razoes ?? []), 0.9).toFixed(3));
  console.log("fatorH", fatorH);
  if (parte !== "gravar") return;
  const arquivo = path.join(RAIZ, "dados/cortes.js");
  let texto = fs.readFileSync(arquivo, "utf8").replace("Valores provisórios, até a medida de testes/medir/.", "Medidos por testes/medir/ com moléculas que as previsões não conheciam.")
    .replace(/fatorH: [\d.]+/, `fatorH: ${fatorH}`);
  for (const [modo, { duvida, nao }] of Object.entries(cortes)) texto = texto.replace(new RegExp(`(\\b${modo}: ){ [^}]* }`), `$1{ duvida: ${duvida}, nao: ${nao} }`);
  fs.writeFileSync(arquivo, texto);
}

if (comando === "resumo") resumir();
else medir();

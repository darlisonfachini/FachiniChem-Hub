// Mede o acerto da busca com o motor da página, no Node.
//
//   node testes/medir/medir.js tipo quantos [parte partes]
//
// tipo: c, h, delta (¹H sem as integrais), ambos, formula (¹³C e a fórmula), banco (¹³C do nmrshiftdb2).
// Cada pergunta é um espectro da base sorteado, de uma molécula que tem outro artigo. O espectro sai da base
// durante a busca, com tudo o que o mesmo artigo diz da molécula e as cópias da mesma lista em outros
// artigos. O sorteio é sempre o mesmo; SEMENTE=n dá outro. Grava saida/medidas-tipo-parte.jsonl; resuma com resumo.js.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const RAIZ = path.join(__dirname, "..", "..");
const SAIDA = path.join(__dirname, "saida");
globalThis.window = globalThis;
globalThis.document = { baseURI: "file:///" };
const rodar = (arquivo, fim = "") => vm.runInThisContext(fs.readFileSync(path.join(RAIZ, arquivo), "utf8") + fim, arquivo);
const motor = ["js/bibliotecas/openchemlib.js", "dados/solventes.js", "dados/indice.js", "js/leitura.js", "js/comparacao.js", "js/formula.js", "js/base.js", "js/busca.js"];
rodar(motor[0]);
vm.runInThisContext(motor.slice(1).map((a) => fs.readFileSync(path.join(RAIZ, a), "utf8")).join("\n") +
  "\nObject.assign(globalThis, { TABELA, INDICE, Comparacao, Formula, Base, Busca });");

const [tipo, quantos, parte = "0", partes = "1"] = process.argv.slice(2);
const carregar = async (src) => rodar(src);
const pergunta = { c: ["c"], h: ["h"], delta: ["h"], ambos: ["c", "h"], formula: ["c"], banco: ["c"] }[tipo];
const porFormula = new Map();
const FORA = 32000; // δ que não casa com nada

let semente = Number(process.env.SEMENTE ?? 20261229);
const sorteio = () => (semente = (semente * 48271) % 2147483647) / 2147483647;

const mol = (smiles) => {
  try {
    return OCL.Molecule.fromSmiles(smiles);
  } catch {
    return null;
  }
};
function plana(smiles) {
  const m = mol(smiles);
  m?.stripStereoInformation();
  return m?.getIDCode() ?? null;
}

(async () => {
  const cols = {};
  for (const c of Base.colecoes()) {
    cols[c] = { m: await Base.abrir(c, "m", undefined, carregar) };
    for (const n of ["c", "h"]) if (pergunta.includes(n)) cols[c][n] = await Base.abrir(c, n, undefined, carregar);
  }
  const origem = tipo === "banco" ? "nmrshiftdb2" : "nmrexp";
  const d = cols[origem][pergunta[0]];
  const daLista = (dados, e) => dados.sig.subarray(dados.inicio[e], dados.inicio[e + 1]).join();
  const lista = (n, dados, e) => {
    const sinais = [];
    for (let i = dados.inicio[e]; i < dados.inicio[e + 1]; i++) {
      sinais.push({ d: dados.sig[i] / Comparacao.ESCALA[n], ...(dados.hs && tipo !== "delta" ? { nH: dados.hs[i] } : {}) });
    }
    return Comparacao.marcarSolvente(sinais, n, Object.values(TABELA.solventes).find((s) => s.nome === INDICE.solventes[dados.solvente[e]]));
  };
  fs.mkdirSync(SAIDA, { recursive: true });
  const saida = fs.createWriteStream(path.join(SAIDA, `medidas-${tipo}-${parte}.jsonl`));
  let feitas = 0;
  while (feitas < Number(quantos)) {
    const e = Math.floor(sorteio() * d.n), m = d.molecula[e];
    if (tipo !== "banco" && new Set(d.artigo.subarray(d.primeiro[m], d.primeiro[m + 1])).size < 2) continue;
    // Uma molécula com 200 espectros não pode valer por 200 perguntas.
    if (sorteio() * (d.primeiro[m + 1] - d.primeiro[m]) > 1) continue;
    const es = { [pergunta[0]]: e };
    if (tipo === "ambos") {
      const { primeiro, artigo } = cols[origem].h;
      const outro = Array.from({ length: primeiro[m + 1] - primeiro[m] }, (_, k) => primeiro[m] + k).find((x) => artigo[x] === d.artigo[e]);
      if (outro === undefined) continue;
      es.h = outro;
    }
    const smiles = await cols[origem].m.smiles(m), certa = plana(smiles);
    if (!certa) continue;
    // No nmrshiftdb2 quase não há repetidas: serve a molécula que o NMRexp também tem.
    if (tipo === "banco" && !(await noNMRexp(certa))) continue;
    if (feitas++ % Number(partes) !== Number(parte)) continue;

    const formula = tipo === "formula" ? Formula.hill(mol(smiles).getMolecularFormula().formula) : null;
    const sinais = Object.fromEntries(pergunta.map((n) => [n, lista(n, cols[origem][n], es[n])]));
    const guardados = [];
    for (const n of pergunta) {
      const meu = daLista(cols[origem][n], es[n]), meuArtigo = cols[origem].m.artigos[cols[origem][n].artigo[es[n]]];
      for (const c of Base.colecoes()) {
        const dados = cols[c][n];
        const candidatos = [];
        for (let x = 0; x < dados.n; x++) {
          const mesmoArtigo = cols[c].m.artigos[dados.artigo[x]] === meuArtigo;
          if (mesmoArtigo || (dados.inicio[x + 1] - dados.inicio[x] === sinais[n].length && dados.sig[dados.inicio[x]] === cols[origem][n].sig[cols[origem][n].inicio[es[n]]] && daLista(dados, x) === meu)) candidatos.push(x);
        }
        for (const x of candidatos) {
          if (plana(await cols[c].m.smiles(dados.molecula[x])) !== certa) continue;
          const pedaco = dados.sig.subarray(dados.inicio[x], dados.inicio[x + 1]);
          guardados.push([pedaco, pedaco.slice()]);
        }
      }
    }
    for (const [pedaco] of guardados) pedaco.fill(FORA);
    // Se só havia cópias da mesma lista, a resposta certa não está mais na base: conta à parte.
    const ficou = await sobrou(certa);
    const inicio = performance.now();
    const { resultados } = await Busca.procurar({ sinais, formula, carregar });
    const ms = Math.round(performance.now() - inicio);
    for (const [pedaco, antes] of guardados) pedaco.set(antes);

    // A lista da página: uma entrada por molécula, sem contar a estereoquímica.
    const vistas = [];
    for (const r of resultados) {
      const s = await cols[r.colecao].m.smiles(r.m), p = plana(s);
      if (!p || (formula && Formula.hill(mol(s).getMolecularFormula().formula) !== formula)) continue;
      if (!vistas.some((v) => v.p === p)) vistas.push({ p, nota: r.nota });
    }
    const lugar = vistas.findIndex((v) => v.p === certa) + 1;
    saida.write(`${JSON.stringify({ smiles, sinais: pergunta.map((n) => sinais[n].length), semResposta: !ficou, lugar, notaCerta: vistas[lugar - 1]?.nota ?? null, notaErrada: vistas.find((v) => v.p !== certa)?.nota ?? null, ms })}\n`);
  }
  saida.end();

  // Diz se algum espectro da molécula continua na base, em algum dos núcleos perguntados.
  async function sobrou(certa) {
    const f = Formula.resumo(Formula.hill(OCL.Molecule.fromIDCode(certa).getMolecularFormula().formula));
    for (const c of Base.colecoes()) {
      const { formulas } = cols[c].m;
      for (let m = formulas.indexOf(f); m >= 0; m = formulas.indexOf(f, m + 1)) {
        const restam = pergunta.some((n) => {
          const { primeiro, inicio, sig } = cols[c][n];
          for (let x = primeiro[m]; x < primeiro[m + 1]; x++) if (sig[inicio[x]] !== FORA) return true;
          return false;
        });
        if (restam && plana(await cols[c].m.smiles(m)) === certa) return true;
      }
    }
    return false;
  }

  // Diz se o NMRexp tem a molécula. Ler um milhão de estruturas demora: olha só as de mesma fórmula.
  async function noNMRexp(certa) {
    if (!porFormula.size) {
      const { formulas } = cols.nmrexp.m, { primeiro } = cols.nmrexp.c;
      formulas.forEach((f, m) => primeiro[m + 1] > primeiro[m] && (porFormula.get(f) ?? porFormula.set(f, []).get(f)).push(m));
    }
    const f = Formula.resumo(Formula.hill(OCL.Molecule.fromIDCode(certa).getMolecularFormula().formula));
    for (const m of porFormula.get(f) ?? []) if (plana(await cols.nmrexp.m.smiles(m)) === certa) return true;
    return false;
  }
})();

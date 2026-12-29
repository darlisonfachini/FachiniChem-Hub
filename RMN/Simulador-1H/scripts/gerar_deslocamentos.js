// Gera dados/deslocamentos.js a partir do nmrshiftdb2 e mede o erro da previsão.
//
//   node scripts/gerar_deslocamentos.js nmrshiftdb2withsignals.sd
//
// O arquivo (cerca de 160 MB) vem de https://sourceforge.net/projects/nmrshiftdb2/files/data/
const fs = require("fs");
const path = require("path");

const RAIZ = path.join(__dirname, "..");
const ler = (nome) => fs.readFileSync(path.join(RAIZ, nome), "utf8");
global.window = global;
global.document = { baseURI: "file:///" };
new Function(ler("js/bibliotecas/openchemlib.js"))();
const { Ambiente, Deslocamento } = new Function(
  ler("js/ambiente.js") + ler("js/deslocamento.js") + "; return { Ambiente, Deslocamento };"
)();
const OCL = window.OCL;

const PARTES = 5;
// Com poucos exemplos, um ambiente grande diz mais sobre a molécula do que sobre o δ.
const MINIMO = [1, 1, 3, 3, 3];

const media = (lista) => lista.reduce((a, b) => a + b, 0) / lista.length;
function quantil(ordenada, q) {
  const k = (ordenada.length - 1) * q;
  const baixo = Math.floor(k);
  return ordenada[baixo] + ((ordenada[baixo + 1] ?? ordenada[baixo]) - ordenada[baixo]) * (k - baixo);
}

// Um item por átomo com H de cada espectro: { chaves, delta, molecula, z }.
function lerBase(arquivo) {
  const itens = [];
  const contagem = { espectros: 0, calculados: 0, ilegiveis: 0 };
  for (const registro of fs.readFileSync(arquivo, "utf8").split(/\$\$\$\$\r?\n/)) {
    const espectros = [...registro.matchAll(/> <Spectrum 1H \d+>\r?\n([^\r\n]*)/g)].map((m) => m[1]);
    if (!espectros.length) continue;
    if (registro.includes("<NMRProgram>")) {
      contagem.calculados++;
      continue;
    }
    let mol, mapa, codigo;
    try {
      ({ molecule: mol, map: mapa } = OCL.Molecule.fromMolfileWithAtomMap(registro.slice(0, registro.indexOf("M  END") + 6) + "\n"));
      if (!mol.getAllAtoms()) throw new Error("vazia");
      const plana = mol.getCompactCopy();
      plana.stripStereoInformation();
      plana.removeExplicitHydrogens();
      codigo = plana.getIDCode();
    } catch {
      contagem.ilegiveis++;
      continue;
    }
    const chaves = Ambiente.chaves(mol, OCL);
    // O índice do espectro é o do arquivo: o átomo pesado ou um H escrito nele.
    const novo = [];
    Array.from(mapa).forEach((antigo, i) => (novo[antigo] = i));
    for (const espectro of espectros) {
      const porAtomo = new Map();
      for (const pico of espectro.split("|")) {
        const [ppm, , indice] = pico.split(";");
        let i = novo[Number(indice)];
        const delta = Number(ppm);
        if (indice === undefined || i === undefined || !Number.isFinite(delta) || delta < -5 || delta > 20) continue;
        if (mol.getAtomicNo(i) === 1) i = mol.getConnAtom(i, 0);
        if (!chaves.has(i) || !mol.getAllHydrogens(i)) continue;
        if (!porAtomo.has(i)) porAtomo.set(i, []);
        porAtomo.get(i).push(delta);
      }
      if (porAtomo.size) contagem.espectros++;
      for (const [i, deltas] of porAtomo) {
        const item = { chaves: chaves.get(i), delta: media(deltas), molecula: codigo, z: mol.getAtomicNo(i) };
        itens.push(item);
        // Os dois H de um =CH₂ têm δ diferentes, então também entram separados: o maior e o menor.
        if (deltas.length === 2 && deltas[0] !== deltas[1] && Ambiente.eMetileno(mol, i)) {
          itens.push({ ...item, chaves: Ambiente.marcar(item.chaves, "+"), delta: Math.max(...deltas) });
          itens.push({ ...item, chaves: Ambiente.marcar(item.chaves, "-"), delta: Math.min(...deltas) });
        }
      }
    }
  }
  return { itens, contagem };
}

function montar(itens) {
  const porChave = Array.from({ length: Ambiente.RAIOS }, () => new Map());
  for (const { chaves, delta } of itens) {
    chaves.forEach((chave, raio) => {
      if (!porChave[raio].has(chave)) porChave[raio].set(chave, []);
      porChave[raio].get(chave).push(delta);
    });
  }
  return porChave.map((mapa, raio) => {
    const tabela = new Map();
    for (const [chave, deltas] of mapa) {
      if (deltas.length < MINIMO[raio]) continue;
      deltas.sort((a, b) => a - b);
      const [meio, baixo, alto] = [0.5, 0.1, 0.9].map((q) => Math.round(quantil(deltas, q) * 100) / 100);
      tabela.set(chave, { delta: meio, faixa: [baixo, alto], n: deltas.length });
    }
    return tabela;
  });
}

const { itens, contagem } = lerBase(process.argv[2]);
const moleculas = [...new Set(itens.map((i) => i.molecula))].sort();
console.log(contagem, "moléculas:", moleculas.length, "H:", itens.length);

// Validação cruzada: cada molécula é prevista por uma tabela feita sem ela.
let semente = 1;
const sorteio = () => (semente = (semente * 48271) % 2147483647) / 2147483647;
const parteDe = new Map(moleculas.map((m) => [m, Math.floor(sorteio() * PARTES)]));
const erros = {};
for (let parte = 0; parte < PARTES; parte++) {
  const tabela = montar(itens.filter((i) => parteDe.get(i.molecula) !== parte));
  for (const item of itens) {
    if (parteDe.get(item.molecula) !== parte) continue;
    const achado = Deslocamento.procurar(item.chaves, tabela, item.z);
    if (!achado) continue;
    const grupos = item.z === 6 ? ["carbono", `carbono, confiança ${achado.confianca}`, `carbono, raio ${achado.raio}`] : ["OH, NH e SH"];
    for (const nome of grupos) (erros[nome] ??= []).push(Math.abs(achado.delta - item.delta));
  }
}
const resumo = {};
for (const nome of Object.keys(erros).sort()) {
  const lista = erros[nome].sort((a, b) => a - b);
  resumo[nome] = { medio: Number(media(lista).toFixed(3)), mediano: Number(quantil(lista, 0.5).toFixed(3)), n: lista.length };
}
console.table(resumo);

const tabela = montar(itens);
const linhas = tabela.map((mapa) =>
  [...mapa].map(([chave, { delta, faixa, n }]) => [chave, ...[delta, ...faixa].map((v) => Math.round(v * 100)), n].join(" ")).sort().join("\n")
);
const texto = `// Deslocamentos de ¹H por vizinhança do átomo. Gerado por scripts/gerar_deslocamentos.js; não editar à mão.
// Derivado do nmrshiftdb2 (https://nmrshiftdb.nmr.uni-koeln.de). Licença própria: veja LICENCA.txt.
// Cada linha: chave, mediana, percentis 10 e 90 (em centésimos de ppm) e número de exemplos.
const DESLOCAMENTOS = {
  erro: ${JSON.stringify(resumo)},
  moleculas: ${moleculas.length},
  raios: ${JSON.stringify(linhas)},
};
`;
fs.writeFileSync(path.join(RAIZ, "dados", "deslocamentos.js"), texto);
console.log(tabela.map((m) => m.size), `${Math.round(texto.length / 1024)} KB`);

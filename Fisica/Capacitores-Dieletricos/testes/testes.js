const testes = [];
const teste = (nome, funcao) => testes.push({ nome, funcao });

function igual(valor, esperado) {
  const [v, e] = [JSON.stringify(valor), JSON.stringify(esperado)];
  if (v !== e) throw new Error(`esperado ${e}, veio ${v}`);
}
// Tolerância relativa; para um esperado igual a zero, absoluta.
function perto(valor, esperado, tolerancia = 1e-4) {
  if (!(Math.abs(valor - esperado) <= tolerancia * (Math.abs(esperado) || 1))) throw new Error(`esperado ${esperado}, veio ${valor}`);
}

teste("lê as escritas comuns", () =>
  igual(["0,1", " 0.1 ", "1,5e-3", "−2", "2 x 10^3", "10⁻⁵"].map(Numeros.ler), [0.1, 0.1, 0.0015, -2, 2000, 1e-5]));
teste("recusa vazio, texto e separador duplo", () =>
  igual(["", "abc", "1.234,5", "1,2,3"].map(Numeros.ler), [null, null, null, null]));
teste("mostra números em português", () =>
  igual([0, 24.78957, -0.5, 4e-8].map(n => Numeros.formatar(n)), ["0", "24,79", "−0,5000", "4,000 × 10⁻⁸"]));

const PLACAS = { forma: "plano", A: 0.02, d: 0.002, material: null, fixo: "V", V: 100, Q: 0 };
const com = (material, extra = {}) => Calculo.resolver({ ...PLACAS, ...extra, material: material && { kappa: 5.6, rigidez: 14e6, t: 0.002, x: 1, ...material } });
const LIVRE = 8.8541878188e-9;

teste("plano com ar", () => {
  const r = com(null);
  perto(r.C, 88.5419e-12); perto(r.Q, 8.85419e-9); perto(r.regioes[0].E, 50e3); perto(r.U, 442.709e-9);
  perto(r.entrePlacas, 221.355e-6);
  perto(Calculo.resolver({ ...PLACAS, A: 1e-4, d: 1e-3 }).C, 0.885419e-12);
});
teste("material com a bateria ligada", () => {
  const r = com({});
  perto(r.C, 495.835e-12); perto(r.Q, 49.5835e-9); perto(r.V, 100); perto(r.regioes[0].E, 50e3); perto(r.U, 2.47917e-6); perto(r.presa, 40.7293e-9);
});
teste("material com a bateria desligada", () => {
  const r = com({}, { fixo: "Q", Q: LIVRE });
  perto(r.C, 495.835e-12); perto(r.Q, 8.85419e-9); perto(r.V, 17.8571); perto(r.regioes[0].E, 8.92857e3); perto(r.U, 79.0552e-9); perto(r.presa, 7.27308e-9);
});
teste("fatia fina: o ar sofre mais que o material", () => {
  const r = com({ t: 0.001 });
  perto(r.C, 150.253e-12);
  perto(r.regioes.find(({ nome }) => /^ar/.test(nome)).E, 84.8485e3);
  perto(r.regioes.find(({ nome }) => nome === "material").E, 15.1515e3);
  igual(/^ar/.test(r.maxima.regiao.nome), true);
});
teste("material até 30%: C e a força para dentro, nos dois casos", () => {
  const ligada = com({ x: 0.3 });
  perto(ligada.C, 210.730e-12); perto(ligada.forca, 10.1823e-6);
  const solta = com({ x: 0.3 }, { fixo: "Q", Q: LIVRE });
  perto(solta.forca, 1.79760e-6);
  // O sentido, pela energia: com Q fixo, U cai ao entrar; com V fixo, U sobe e a bateria paga o dobro.
  const passo = 0.001;
  const comprido = Calculo.comprimento(0.02);
  const dU = (extra, um, dois) => com({ x: dois }, extra).U - com({ x: um }, extra).U;
  perto(-dU({ fixo: "Q", Q: LIVRE }, 0.3 - passo, 0.3 + passo) / (2 * passo * comprido), 1.79760e-6);
  perto(dU({}, 0.3 - passo, 0.3 + passo) / (2 * passo * comprido), 10.1823e-6);
  const dQ = com({ x: 0.3 + passo }).Q - com({ x: 0.3 - passo }).Q;
  perto(100 * dQ, 2 * dU({}, 0.3 - passo, 0.3 + passo));
});
teste("tensão máxima", () => {
  const m = Calculo.tensaoMaxima(PLACAS);
  perto(m.V, 6000); perto(m.U, 1.59375e-3);
  igual(Calculo.tensaoMaxima({ ...PLACAS, material: { kappa: 80, rigidez: null, t: 0.002, x: 1 } }), null);
  igual(com(null, { V: 5999 }).faisca, null);
  igual(com(null, { V: 6001 }).faisca.nome, "ar");
  // O material aguenta, mas o ar da parte descoberta não.
  igual(com({ x: 0.5 }, { V: 7000 }).faisca.nome, "ar na parte descoberta");
});
teste("cabo coaxial", () => {
  const r = Calculo.resolver({ forma: "cilindro", a: 1e-3, b: 5e-3, L: 1, material: null, fixo: "V", V: 100 });
  perto(r.C, 34.5664e-12); perto(r.regioes[0].E, 62.1335e3); perto(r.regioes[0].fora, 12.4267e3); perto(r.U, 172.832e-9);
});
teste("esferas, esfera isolada, Terra e nuvem", () => {
  const esfera = (a, b) => Calculo.resolver({ forma: "esfera", a, b, material: null, fixo: "V", V: 100 });
  perto(esfera(0.05, 0.06).C, 33.3795e-12); perto(esfera(0.05, 0.06).regioes[0].E, 12e3);
  perto(esfera(0.05, null).C, 5.56325e-12); perto(esfera(6.371e6, null).C, 708.869e-6);
  perto(Calculo.resolver({ ...PLACAS, A: 1e6, d: 1000 }).C, 8.85419e-9);
});
teste("a energia espalhada no volume soma U", () => {
  for (const material of [null, {}, { t: 0.001 }, { x: 0.3 }, { t: 0.0005, x: 0.7 }]) {
    const r = com(material);
    perto(r.regioes.reduce((soma, { kappa, E, volume }) => soma + 0.5 * kappa * Calculo.EPS0 * E * E * volume, 0), r.U, 1e-10);
  }
});
teste("material fora do palco: C volta exatamente", () => igual(com({ x: 0 }).C, com(null).C));
teste("sentidos ao afastar as placas", () => {
  const longe = { d: 0.004 };
  igual(com(null, { ...longe, fixo: "Q", Q: LIVRE }).V > com(null, { fixo: "Q", Q: LIVRE }).V, true);
  igual(com(null, longe).Q < com(null).Q, true);
});

const c = (id, C) => ({ tipo: "C", id, C: C * 1e-6 });
teste("2, 3 e 6 µF em série e em paralelo", () => {
  const filhos = [c("a", 2), c("b", 3), c("c", 6)];
  perto(Calculo.equivalente({ tipo: "serie", id: "g", filhos }), 1e-6);
  perto(Calculo.equivalente({ tipo: "paralelo", id: "g", filhos }), 11e-6);
});
const MISTO = { tipo: "serie", id: "s", filhos: [{ tipo: "paralelo", id: "p", filhos: [c("a", 2), c("b", 4)] }, c("c", 3)] };
teste("misto em 12 V", () => {
  const mapa = Calculo.distribuir(MISTO, 12);
  perto(mapa.get("s").C, 2e-6); perto(mapa.get("s").Q, 24e-6); perto(mapa.get("c").V, 8); perto(mapa.get("a").V, 4); perto(mapa.get("b").V, 4);
  perto(["a", "b", "c"].reduce((soma, id) => soma + mapa.get(id).U, 0), mapa.get("s").U);
});
teste("redução: cada passo guarda o equivalente", () => {
  const passos = Calculo.reducao(MISTO);
  igual(passos.map(({ regra }) => regra), ["paralelo", "serie"]);
  for (const { arvore } of passos) perto(Calculo.equivalente(arvore), 2e-6);
  igual(passos.at(-1).arvore.tipo, "C");
});
teste("pôr e tirar na árvore", () => {
  let arvore = Calculo.por(c("a", 2), "a", "serie", c("b", 2), "g1");
  arvore = Calculo.por(arvore, "b", "serie", c("c", 2), "g2");
  igual([arvore.tipo, arvore.filhos.map(({ id }) => id)], ["serie", ["a", "b", "c"]]);
  arvore = Calculo.por(arvore, "g1", "paralelo", c("d", 2), "g3");
  igual([arvore.tipo, arvore.filhos.length], ["paralelo", 2]);
  igual(Calculo.tirar(arvore, "g1").id, "d");
  igual(Calculo.tirar(c("a", 2), "a"), null);
});
teste("juntar cargas", () => {
  const caso = extra => Calculo.juntar({ C1: 10e-6, V1: 12, C2: 5e-6, V2: 0, contrario: false, R: 100, ...extra });
  perto(caso({}).V, 8); perto(caso({}).antes, 720e-6); perto(caso({}).depois, 480e-6);
  perto(caso({ V2: 6 }).V, 10);
  const trocado = caso({ V2: 6, contrario: true });
  perto(trocado.V, 6); perto(trocado.antes, 810e-6); perto(trocado.depois, 270e-6);
  for (const r of [caso({}), caso({ V2: 6 }), trocado, caso({ V2: 30, contrario: true })]) perto(r.antes - r.depois, r.perda);
  // A área de RI² não depende de R.
  for (const R of [1, 1e4]) { const r = caso({ R }); perto(R * r.corrente ** 2 * r.tau / 2, 240e-6); }
});
teste("íons em solventes", () => {
  const de = nome => SOLVENTES.find(solvente => solvente.nome === nome);
  const em = nome => Calculo.ions(de(nome), 0.5e-9);
  perto(em("Água").bjerrum, 0.711634e-9); perto(em("Água").termica, 1.42327); perto(em("Água").molar, 3469.05);
  perto(em("Metanol").bjerrum, 1.71394e-9); perto(em("Metanol").termica, 3.42789);
  perto(em("Clorofórmio").bjerrum, 11.8507e-9); perto(em("Clorofórmio").termica, 23.7014);
  perto(em("Hexano").bjerrum, 29.8117e-9); perto(em("Hexano").termica, 59.6233);
});
teste("Langevin perto de zero e longe", () => { perto(Calculo.langevin(1e-4), 1e-4 / 3); perto(Calculo.langevin(2), 0.5373147); perto(Calculo.langevin(500), 0.998); });
teste("extremos da faixa são finitos", () => {
  for (const [A, d] of [[1e-6, 1e-8], [1e7, 1e4], [1e-6, 1e4], [1e7, 1e-8]]) for (const V of [0, 1e9]) {
    const r = Calculo.resolver({ ...PLACAS, A, d, V, material: { kappa: 1e4, rigidez: null, t: d / 2, x: 0.5 } });
    igual([r.C, r.Q, r.U, r.forca].every(Number.isFinite), true);
  }
});

const lista = document.querySelector("#lista");
let falhas = 0;
for (const { nome, funcao } of testes) {
  const item = document.createElement("li");
  try {
    funcao();
    item.textContent = `certo: ${nome}`;
  } catch (erro) {
    falhas++;
    item.textContent = `FALHOU: ${nome}. ${erro.message}`;
  }
  lista.append(item);
}
document.querySelector("#resumo").textContent = `${testes.length} testes, ${falhas} falhas`;

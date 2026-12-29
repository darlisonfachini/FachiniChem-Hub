// Testes do Visualizador de RMN 2D. Rodam em testes.html e no Node, com `node testes/rodar.js`.
const TESTES = [];
const teste = (nome, corpo) => TESTES.push({ nome, corpo });

function confere(condicao, mensagem) {
  if (!condicao) throw new Error(mensagem);
}
function perto(valor, esperado, tolerancia, oque) {
  confere(Math.abs(valor - esperado) <= tolerancia, `${oque}: ${valor}, esperado ${esperado} ± ${tolerancia}`);
}
const igual = (valor, esperado, oque) =>
  confere(JSON.stringify(valor) === JSON.stringify(esperado), `${oque}: ${JSON.stringify(valor)}, esperado ${JSON.stringify(esperado)}`);
function recusa(corpo, motivo) {
  try {
    corpo();
  } catch (erro) {
    igual(erro.motivo, motivo, "motivo");
    return;
  }
  throw new Error(`devia recusar com "${motivo}"`);
}
const bytes = (texto) => new TextEncoder().encode(texto);

// ---- Números e núcleos ----

teste("escreve e lê números com vírgula", () => {
  igual([Numero.texto(-1.25, 1), Numero.texto(-0.001, 2), Numero.texto(7.246, 2, false)], ["−1,3", "0,00", "7.25"], "texto");
  igual([Numero.ler("7,26"), Numero.ler("−1.5"), Numero.ler(" "), Numero.ler("abc") === undefined], [7.26, -1.5, null, true], "ler");
});

teste("os δ das correlações, um por sinal e sem o ¹J provável", () => {
  // Um eixo de 1 ppm por ponto cobriria a junção; aqui o passo é pequeno.
  const eixo = (nuc, mhz, n, de, passo) => ({ nuc, mhz, n, de, passo, ppm: (i) => de + passo * i });
  const e = { f2: eixo("1H", 400, 1000, 0, 0.01), f1: eixo("13C", 100.6, 1000, 0, 0.1), solvente: "CDCl3" };
  const original = Picos.deltas;
  Picos.deltas = (_, c) => c;
  try {
    const linhas = [{ c: { d2: 7.262, d1: 128.4 } }, { c: { d2: 7.27, d1: 60.1 } }, { c: { d2: 1.2, d1: 14.1 }, tipo: "¹J provável" }];
    igual(Correlacoes.deltas(e, linhas), { h: "RMN de ¹H (400 MHz, CDCl₃) δ 7,27.", c: "RMN de ¹³C (101 MHz, CDCl₃) δ 128,4; 60,1." });
    igual(Correlacoes.deltas(e, []), {});
  } finally {
    Picos.deltas = original;
  }
});

teste("reconhece núcleo e experimento", () => {
  igual(["^13C", "<1H>", "N15", "off"].map(Nucleo.limpar), ["13C", "1H", "15N", null], "núcleo");
  const nomes = [["hsqcedetgpsisp2.3", "HSQC editado"], ["hsqcetgp", "HSQC"], ["hmbcetgpl3nd", "HMBC"], ["cosygpppqf", "COSY"], ["noesygpphpp", "NOESY"], ["jresgpprqf", "J-resolvido"]];
  for (const [programa, nome] of nomes) igual(Experimento.reconhecer(programa, "", "1H", "13C"), nome, programa);
  igual(Experimento.reconhecer("", "", "1H", "1H"), "COSY", "sem nome, homonuclear");
  confere(Experimento.pseudo("ledbpgp2s") && !Experimento.pseudo("hsqcetgp"), "pseudo-2D");
});

// ---- JCAMP ----

teste("decodifica tabelas AFFN, SQZ, DIF e DUP", () => {
  const ler = (texto, n) => {
    const saida = new Float32Array(n);
    const r = Jcamp.tabela(texto, saida, 0, n);
    return [[...saida], r.valores, r.erros];
  };
  igual(ler("0 1 2.5 -3 1e2", 4), [[1, 2.5, -3, 100], 4, 0], "AFFN");
  igual(ler("0A0B5c2@", 4), [[10, 25, -32, 0], 4, 0], "SQZ");
  // 10, 12, 14, 16 (DUP de três diferenças) e a linha seguinte começa repetindo o 16.
  igual(ler("0A0KU\n4A6j", 5), [[10, 12, 14, 16, 15], 5, 0], "DIF com DUP e conferência");
  igual(ler("0A0K\n2A9j", 3)[2], 1, "conferência que não bate");
  igual(ler("0E5e1", 2)[0], [55, -51], "E e e são algarismos em ASDF");
});

// Um 2D em JCAMP com um pico em (j, i).
function jcamp2d({ n1 = 8, n2 = 8, i, j, sinal = 100, extra = "" }) {
  const paginas = Array.from({ length: n1 }, (_, a) => `##PAGE= F1=${a}\n##DATA TABLE= (F2++(Y..Y)), PROFILE\n0 ${Array.from({ length: n2 }, (_, b) => (a === i && b === j ? sinal : 0)).join(" ")}\n`);
  return `##TITLE= teste\n##JCAMP-DX= 6.0\n##DATA TYPE= nD NMR SPECTRUM\n##.OBSERVE FREQUENCY= 500\n##.OBSERVE NUCLEUS= ^1H\n##NTUPLES= nD NMR SPECTRUM
##VAR_NAME= FREQUENCY1, FREQUENCY2, SPECTRUM\n##SYMBOL= F1, F2, Y\n##.NUCLEUS= 13C, 1H\n##UNITS= PPM, PPM, ARBITRARY UNITS
##VAR_DIM= ${n1}, ${n2}, ${n1 * n2}\n##FIRST= 140, 7, 0\n##LAST= 0, 0, 0\n${extra}${paginas.join("")}##END NTUPLES=\n##END=\n`;
}

teste("lê um JCAMP 2D com os eixos certos", () => {
  const [e] = Jcamp.ler(bytes(jcamp2d({ i: 2, j: 5, extra: "##$PULPROG= <hsqcetgp>\n" })));
  igual([e.dim, e.nome, e.f2.nuc, e.f1.nuc, e.f2.n, e.f1.n], [2, "HSQC", "1H", "13C", 8, 8], "cabeçalho");
  igual(e.y[2 * 8 + 5], 100, "pico");
  perto(Eixo.ppm(e.f2, 5), 2, 1e-6, "F2");
  perto(Eixo.ppm(e.f1, 2), 100, 1e-6, "F1");
});

teste("recusa JCAMP que não serve, com o motivo", () => {
  recusa(() => Jcamp.ler(bytes("não é um espectro")), "formato");
  recusa(() => Jcamp.ler(bytes("##TITLE= x\n##DATA TYPE= INFRARED SPECTRUM\n##XYDATA= (X++(Y..Y))\n1 2\n##END=\n")), "formato");
  recusa(() => Jcamp.ler(bytes(jcamp2d({ i: 1, j: 1, extra: "##$PULPROG= <ledbpgp2s>\n" }))), "pseudo");
  recusa(() => Jcamp.ler(bytes(jcamp2d({ i: 1, j: 1 }).split("##PAGE= F1=6")[0])), "corrompido");
});

// ---- Bruker ----

const parametros = (p) => bytes(Object.entries(p).map(([n, v]) => `##$${n}= ${v}\n`).join(""));
const EIXO = { BYTORDP: 0, DTYPP: 0 };

function pastaBruker(programa = "hsqcetgp") {
  // 8 × 4 pontos em blocos de 4 × 2: F2 = 8, F1 = 4. Cada ponto vale 10·i + j.
  const inteiros = new Int32Array(32);
  let k = 0;
  for (let i0 = 0; i0 < 4; i0 += 2) for (let j0 = 0; j0 < 8; j0 += 4) for (let i = i0; i < i0 + 2; i++) for (let j = j0; j < j0 + 4; j++) inteiros[k++] = 10 * i + j;
  return {
    "x/1/acqus": parametros({ PULPROG: `<${programa}>`, NUC1: "<1H>", SOLVENT: "<CDCl3>" }),
    "x/1/acqu2s": parametros({ NUC1: "<13C>" }),
    "x/1/pdata/1/procs": parametros({ ...EIXO, OFFSET: 10, SW_p: 4000, SF: 500, SI: 8, XDIM: 4, AXNUC: "<1H>" }),
    "x/1/pdata/1/proc2s": parametros({ ...EIXO, OFFSET: 160, SW_p: 20000, SF: 125, SI: 4, XDIM: 2, AXNUC: "<13C>" }),
    "x/1/pdata/1/2rr": new Uint8Array(inteiros.buffer),
  };
}

teste("lê o 2rr da Bruker, que vem em blocos", () => {
  const [item, ...resto] = Bruker.listar(pastaBruker());
  igual([resto.length, item.id, item.dim], [0, "x/1", 2], "item");
  const e = Bruker.ler(item);
  igual([...e.y], Array.from({ length: 32 }, (_, k) => 10 * Math.floor(k / 8) + (k % 8)), "pontos no lugar");
  igual([e.nome, e.solvente, Eixo.ppm(e.f2, 1), Eixo.ppm(e.f1, 1)], ["HSQC", "CDCl3", 9, 120], "eixos");
});

teste("recusa pasta Bruker que não serve, com o motivo", () => {
  const so = (pasta) => Bruker.ler(Bruker.listar(pasta)[0]);
  recusa(() => so(pastaBruker("ledbpgp2s")), "pseudo");
  const curto = pastaBruker();
  curto["x/1/pdata/1/2rr"] = curto["x/1/pdata/1/2rr"].slice(0, 60);
  recusa(() => so(curto), "corrompido");
  const { "x/1/acqus": aq, "x/1/acqu2s": aq2 } = pastaBruker();
  recusa(() => so({ "x/1/acqus": aq, "x/1/acqu2s": aq2, "x/1/ser": new Uint8Array(4096), "x/1/nuslist": bytes("0\n3\n") }), "nus");
});

// ---- FID ----

// Um sinal só, em 6,00 e 120,0 ppm, com o centro em 5 e 100 ppm. giro: fase em graus nas duas dimensões.
function serieDe(modo, giro = 0) {
  const [np, incrementos] = [256, 64];
  const aq = { PULPROG: "hsqcetgp", NUC1: "1H", BF1: 500, SFO1: 500.0025, SW: 10, GRPDLY: 0 };
  const aq2 = { FnMODE: modo, NUC1: "13C", BF1: 125, SFO1: 125.0125, SW: 100 };
  const w2 = (6 - 5) * 500 / (10 * aq.SFO1);
  const w1 = (120 - 100) * 125 / (100 * aq2.SFO1);
  const g = giro * Math.PI / 180;
  const linhas = modo === 1 ? incrementos : 2 * incrementos;
  const amplitude = (l) => { // parte real e imaginária de cada linha
    const k = modo === 1 ? l : l >> 1;
    const f = 2 * Math.PI * w1 * k + g;
    if (modo === 1) return [Math.cos(f), -Math.sin(f)];
    if (modo === 6) return [Math.cos(f), l & 1 ? Math.sin(f) : -Math.sin(f)];
    const s = modo === 5 && k & 1 ? -1 : 1;
    return [s * (l & 1 ? Math.sin(f) : Math.cos(f)), 0];
  };
  const ponto = (l, k) => {
    const [a, b] = amplitude(l);
    const f = 2 * Math.PI * w2 * k + g;
    const queda = Math.exp(-3 * k / np);
    return [(a * Math.cos(f) - b * Math.sin(f)) * queda, (a * Math.sin(f) + b * Math.cos(f)) * queda];
  };
  return [{ np, linhas, re: (l, k) => ponto(l, k)[0], im: (l, k) => ponto(l, k)[1] }, aq, aq2];
}

function maisAlto(e) {
  let p = 0;
  for (let k = 0; k < e.y.length; k++) if (Math.abs(e.y[k]) > Math.abs(e.y[p])) p = k;
  return { d2: Eixo.ppm(e.f2, p % e.f2.n), d1: Eixo.ppm(e.f1, Math.floor(p / e.f2.n)), v: e.y[p] };
}

for (const [modo, nome] of [[1, "módulo"], [4, "States"], [5, "States-TPPI"], [6, "eco-antieco"]]) {
  teste(`processa o FID em ${nome}: um sinal só, no lugar certo e em fase`, () => {
    const e = Fid.preparar(...serieDe(modo, 40));
    const { d2, d1, v } = maisAlto(e);
    perto(d2, 6, 0.03, "F2");
    perto(d1, 120, 1.2, "F1");
    igual(e.fid.nomeDoModo, nome, "modo");
    if (modo === 1) return igual(e.fase, null, "módulo não tem fase");
    confere(v > 0, "sinal positivo");
    // Em fase, quase não há parte negativa.
    confere(e.y.reduce((m, x) => Math.min(m, x), 0) > -0.12 * v, "sem lóbulo negativo");
    const virado = Fid.aplicar(e.fid, { ...e.fase, a0: e.fase.a0 + 180 });
    perto(virado[1000] + e.y[1000], 0, 1e-3 * v, "180° inverte o sinal");
  });
}

teste("recusa FID em modo que não sabe processar", () => recusa(() => Fid.preparar(...serieDe(3)), "modo"));

// ---- Picos e correlações ----

// Espectro com picos gaussianos: [d2, d1, altura].
function falso(nome, picos, { n1, n2, ini1, ini2, larg1, larg2 } = {}) {
  const homo = nome === "COSY";
  const f2 = { n: n2 ?? 1024, ini: ini2 ?? 10, passo: -(larg2 ?? 10) / 1024, mhz: 500, nuc: "1H" };
  const f1 = { n: n1 ?? 512, ini: ini1 ?? (homo ? 10 : 160), passo: -(larg1 ?? (homo ? 10 : 160)) / 512, mhz: homo ? 500 : 125, nuc: homo ? "1H" : "13C" };
  const y = new Float32Array(f1.n * f2.n);
  let semente = 1;
  for (let k = 0; k < y.length; k++) {
    semente = semente * 16807 % 2147483647;
    y[k] = (semente / 2147483647 - 0.5) * 0.4;
  }
  for (const [d2, d1, h] of picos) {
    const [i0, j0] = [Eixo.indice(f1, d1), Eixo.indice(f2, d2)];
    for (let i = Math.max(0, Math.floor(i0 - 6)); i < Math.min(f1.n, i0 + 6); i++) {
      for (let j = Math.max(0, Math.floor(j0 - 8)); j < Math.min(f2.n, j0 + 8); j++) y[i * f2.n + j] += h * Math.exp(-((i - i0) ** 2) / 2 - (j - j0) ** 2 / 4);
    }
  }
  return { nome, f2, f1, y, origem: "falso", solvente: "CDCl3", ...Contorno.medir(y) };
}
const lidos = (e, lista) => lista.map((c) => Correlacoes.valores(e, c).join("/"));

teste("contorno: um pico isolado vira curvas fechadas em volta dele", () => {
  const e = falso("HSQC", [[5, 80, 100], [2, 30, -100]]);
  const { mais, menos } = Contorno.calcular(e.y, e.f1.n, e.f2.n, 10);
  for (const [lista, d2, d1] of [[mais, 5, 80], [menos, 2, 30]]) {
    confere(lista[0].length > 0, "tem curva");
    const pontas = new Map();
    for (let k = 0; k < lista[0].length; k += 2) {
      const p = `${lista[0][k].toFixed(3)} ${lista[0][k + 1].toFixed(3)}`;
      pontas.set(p, (pontas.get(p) ?? 0) + 1);
      perto(Eixo.ppm(e.f2, lista[0][k]), d2, 0.05, "F2");
      perto(Eixo.ppm(e.f1, lista[0][k + 1]), d1, 1.5, "F1");
    }
    confere([...pontas.values()].every((n) => n === 2), "cada ponta liga dois segmentos");
  }
});

teste("HSQC: lista os picos, junta o multipleto e respeita o corte", () => {
  // 3,50 e 3,53 estão a 15 Hz: é um sinal só.
  const e = falso("HSQC", [[7.2, 128, 100], [3.5, 60, 80], [3.53, 60, 80], [1.2, 14, 5]]);
  igual(lidos(e, Correlacoes.listar(e, 3, [])), ["7,20/128,0", "3,52/60,0", "1,20/14,0"], "lista");
  igual(Correlacoes.listar(e, 10, []).length, 2, "com corte maior");
});

teste("COSY: tira a diagonal, junta o par simétrico e avisa o que não tem par", () => {
  const e = falso("COSY", [[4, 4, 100], [1.3, 1.3, 100], [4, 1.3, 40], [1.3, 4, 40], [7, 2, 30]]);
  const lista = Correlacoes.listar(e, 3, []);
  igual(lidos(e, lista), ["7,00/2,00", "4,00/1,30"], "lista");
  igual(lista.map((c) => Correlacoes.tipo(e, c)), ["sem par simétrico: conferir", ""], "aviso");
});

teste("HMBC: o par em volta do sinal do HSQC é ¹J provável", () => {
  // 1,20 ± 0,125 ppm a 500 MHz: J de 125 Hz.
  const e = falso("HMBC", [[1.325, 14, 50], [1.075, 14, 50], [1.2, 60, 60], [4.1, 14, 40]]);
  const lista = Correlacoes.listar(e, 3, []);
  const tipos = (hsqc) => lista.map((c) => Correlacoes.tipo(e, c, { hsqc }));
  igual(tipos([{ d2: 1.2, d1: 14 }]), ["longa distância", "¹J provável", "longa distância", "¹J provável"], "com HSQC");
  igual(new Set(tipos([])).size, 1, "sem HSQC, nenhum é ¹J");
});

teste("HSQC editado: CH₂ só depois de a pessoa dizer o sinal", () => {
  const e = falso("HSQC editado", [[3, 40, 100], [1, 20, -100]]);
  const tipos = (chDois) => Correlacoes.listar(e, 5, []).map((c) => Correlacoes.tipo(e, c, { chDois }));
  igual(tipos(null), ["positivo", "negativo"], "sem resposta");
  igual(tipos("mais"), ["CH₂", "CH ou CH₃"], "CH₂ positivo");
  igual(tipos("menos"), ["CH ou CH₃", "CH₂"], "CH₂ negativo");
});

teste("listar de novo mantém as marcadas à mão e as com observação", () => {
  const e = falso("HSQC", [[7.2, 128, 100], [1.2, 14, 5]]);
  const primeira = Correlacoes.listar(e, 3, []);
  primeira[1].obs = "CH₃";
  const mao = Correlacoes.nova(Picos.perto(e, Eixo.indice(e.f1, 128), Eixo.indice(e.f2, 7.2), 3, 3), "mao");
  const nova = Correlacoes.listar(e, 50, [mao, primeira[1]]);
  igual(nova.map((c) => [c.origem, c.obs]), [["mao", ""], ["auto", "CH₃"]], "lista nova");
  igual(Picos.perto(e, 300, 300, 3, 3), null, "clique no vazio");
});

teste("texto em português e inglês, e CSV que o Excel abre sem fórmula", () => {
  const e = falso("HSQC editado", [[3, 40, 100], [1, 20, -100]]);
  const linhas = Correlacoes.listar(e, 5, []).map((c) => ({ c, tipo: Correlacoes.tipo(e, c, { chDois: "mais" }) }));
  igual(Correlacoes.texto(e, linhas, "pt"), "HSQC ¹H–¹³C (500 MHz, CDCl₃) δH/δC 3,00/40,0 (CH₂); 1,00/20,0 (CH ou CH₃).", "pt");
  igual(Correlacoes.texto(e, linhas, "en"), "HSQC ¹H–¹³C (500 MHz, CDCl₃) δH/δC 3.00/40.0 (CH₂); 1.00/20.0 (CH or CH₃).", "en");
  igual(Correlacoes.texto(e, [{ c: linhas[0].c, tipo: "¹J provável" }], "pt"), "", "só ¹J");
  linhas[0].c.obs = '=1+1;"x"';
  const [, primeira] = Correlacoes.csv([{ e, linhas }]).split("\r\n");
  confere(primeira.startsWith("HSQC editado;1H;3,0") && primeira.includes(`"'=1+1;""x"""`), primeira);
});

// ---- O exemplo inteiro ----

teste("ibuprofeno: abre os cinco espectros e acha as correlações conhecidas", async () => {
  const zip = Uint8Array.from(atob(EXEMPLO), (c) => c.charCodeAt(0));
  const { itens, falhas } = await Leitura.examinar({ "ibu.zip": zip });
  igual([itens.map((i) => i.id), falhas], [["ibu/carbon", "ibu/cosy", "ibu/hmbc", "ibu/hsqc", "ibu/proton"], []], "itens");
  const [cosy, hmbc, hsqc] = itens.filter((i) => i.dim === 2).map((i) => i.abrir());
  igual([cosy.nome, hmbc.nome, hsqc.nome], ["COSY", "HMBC", "HSQC editado"], "nomes");
  const tem = (e, lista, d2, d1, f2 = 0.04, f1 = 0.6) => lista.some((c) => {
    const d = Picos.deltas(e, c);
    return Math.abs(d.d2 - d2) < f2 && Math.abs(d.d1 - d1) < f1;
  });
  const h = Correlacoes.listar(hsqc, 0.03 * hsqc.maior, []);
  igual(h.length, 7, "sete CH, CH₂ e CH₃");
  for (const [d2, d1] of [[7.24, 127.3], [7.12, 129.4], [3.73, 45], [2.47, 45.1], [1.86, 30.2], [1.52, 18.1], [0.92, 22.4]]) confere(tem(hsqc, h, d2, d1), `HSQC ${d2}/${d1}`);
  const c = Correlacoes.listar(cosy, 0.03 * cosy.maior, []);
  for (const [d2, d1] of [[7.24, 7.13], [3.73, 1.53], [2.47, 1.86], [1.86, 0.92]]) confere(tem(cosy, c, d2, d1, 0.04, 0.04), `COSY ${d2}/${d1}`);
  const m = Correlacoes.listar(hmbc, 0.03 * hmbc.maior, []);
  // O metila do CH(CH₃)COOH vê a carboxila, e o CH₂ vê o anel.
  for (const [d2, d1] of [[1.52, 180.8], [1.52, 137], [2.47, 140.9], [2.47, 129.4]]) confere(tem(hmbc, m, d2, d1), `HMBC ${d2}/${d1}`);
  const doHsqc = h.map((x) => Picos.deltas(hsqc, x));
  const umJ = m.filter((x) => Correlacoes.tipo(hmbc, x, { hsqc: doHsqc }) === "¹J provável");
  confere(tem(hmbc, umJ, 1.64, 18) && tem(hmbc, umJ, 1.4, 18.2) && !tem(hmbc, umJ, 1.52, 180.8), "¹J do metila");
});

teste("abre o que serve e diz o motivo do que não serve", async () => {
  const { itens, falhas } = await Leitura.examinar({ "a.jdx": bytes(jcamp2d({ i: 2, j: 5 })), "b.jdx": bytes("nada"), "c.zip": Uint8Array.of(0x50, 0x4b, 1, 2, 3) });
  igual(itens.map((i) => i.id), ["a.jdx"], "abre o bom");
  igual(falhas.map((f) => f.id), ["b.jdx", "c.zip"], "explica os outros");
  igual(falhas[0].motivo, "formato", "motivo");
});

async function rodarTestes() {
  const resultados = [];
  for (const { nome, corpo } of TESTES) {
    const inicio = Date.now();
    let erro = null;
    try {
      await corpo();
    } catch (e) {
      erro = e.motivo ? `recusou: ${e.motivo}` : e.message;
    }
    resultados.push({ nome, erro, ms: Date.now() - inicio });
  }
  return resultados;
}

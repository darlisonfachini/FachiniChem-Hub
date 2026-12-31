const testes = [];
const teste = (nome, funcao) => testes.push({ nome, funcao });

function igual(valor, esperado) {
  const [v, e] = [JSON.stringify(valor), JSON.stringify(esperado)];
  if (v !== e) throw new Error(`esperado ${e}, veio ${v}`);
}
function perto(valor, esperado, tolerancia) {
  if (!(Math.abs(valor - esperado) <= tolerancia)) throw new Error(`esperado ${esperado}, veio ${valor}`);
}

teste("lê as escritas comuns", () =>
  igual(["0,1", " 0.1 ", "1,5e-3", "−2", "2 x 10^3"].map(Numeros.ler), [0.1, 0.1, 0.0015, -2, 2000]));
teste("recusa vazio, texto e separador duplo", () =>
  igual(["", "abc", "1.234,5", "1,2,3", "5 g"].map(Numeros.ler), [null, null, null, null, null]));
teste("mostra números em português", () =>
  igual([0, 24.789570, -0.5, 4e-8, 123456, 9.9999].map(n => Numeros.formatar(n)),
    ["0", "24,79", "−0,5000", "4,000 × 10⁻⁸", "1,235 × 10⁵", "10,00"]));

// --- Cálculo. Valores de conferência feitos por outro programa. ---
const TOLERANCIA = { temperatura: 0.05, fracao: 0.001 };
const ATM = 101.325;
const sistema = (um, dois, modelo = "nrtl", pressao = ATM) => Calculo.criarSistema(`${um}/${dois}`, pressao, modelo);
function recusa(funcao, trecho) {
  let mensagem = null;
  try { funcao(); } catch (erro) { mensagem = erro.message; }
  if (mensagem === null || !mensagem.includes(trecho)) throw new Error(`esperava recusa com "${trecho}", veio ${mensagem}`);
}

for (const [nome, esperada] of Object.entries({
  etanol: 78.44, agua: 99.98, metanol: 64.49, acetona: 56.08, benzeno: 80.07,
  tolueno: 110.60, hexano: 68.71, ciclohexano: 80.72, cloroformio: 61.21
})) teste(`ebulição: ${nome}`, () => perto(Calculo.ebulicao(Dados.componentes[nome], ATM), esperada, TOLERANCIA.temperatura));

for (const [um, dois, x, t, massa, tipo] of [
  ["etanol", "agua", 0.8750, 78.20, 94.7, "minimo"],
  ["acetona", "metanol", 0.7890, 55.36, 87.1, "minimo"],
  ["acetona", "cloroformio", 0.3374, 64.52, 19.9, "maximo"],
  ["etanol", "benzeno", 0.4476, 68.39, 32.3, "minimo"],
  ["hexano", "etanol", 0.6480, 58.65, 77.5, "minimo"],
  ["ciclohexano", "etanol", 0.5555, 65.21, 69.5, "minimo"]
]) teste(`azeótropo: ${um} / ${dois}`, () => {
  const achado = Calculo.azeotropo(sistema(um, dois));
  perto(achado.x, x, TOLERANCIA.fracao);
  perto(achado.t, t, TOLERANCIA.temperatura);
  perto(100 * achado.massa, massa, 0.1);
  igual(achado.tipo, tipo);
});
teste("metanol / água e benzeno / tolueno não têm azeótropo", () =>
  igual([Calculo.azeotropo(sistema("metanol", "agua")), Calculo.azeotropo(sistema("benzeno", "tolueno"))], [null, null]));
// Os oito primeiros pares são os da primeira versão; os outros são conferidos por testes/referencia.js.
const PRIMEIROS = Dados.pares.slice(0, 8);
teste("no modelo ideal, nenhum par tem azeótropo", () =>
  igual(PRIMEIROS.map(par => Calculo.azeotropo(sistema(par.um, par.dois, "ideal"))), PRIMEIROS.map(() => null)));

for (const [par, modelo, linhas] of [
  [["etanol", "agua"], "nrtl", [[0.1, 86.57, 0.4400], [0.3, 81.39, 0.5867], [0.5, 79.68, 0.6578], [0.7, 78.58, 0.7515], [0.9, 78.21, 0.8971]]],
  [["acetona", "cloroformio"], "nrtl", [[0.1, 62.71, 0.0659], [0.3, 64.48, 0.2871], [0.5, 63.69, 0.5600], [0.7, 61.00, 0.7911], [0.9, 57.69, 0.9468]]],
  [["benzeno", "tolueno"], "ideal", [[0.1, 106.11, 0.2092], [0.3, 98.43, 0.5111], [0.5, 92.08, 0.7136], [0.7, 86.73, 0.8556], [0.9, 82.13, 0.9587]]]
]) for (const [x, t, y] of linhas) teste(`bolha: ${par.join(" / ")}, x = ${x}`, () => {
  const ponto = Calculo.bolha(sistema(...par, modelo), x);
  perto(ponto.t, t, TOLERANCIA.temperatura);
  perto(ponto.y, y, TOLERANCIA.fracao);
});
teste("coeficientes de atividade de etanol / água", () => {
  const [um, dois] = Calculo.atividades(sistema("etanol", "agua"), 0.5, 79.68);
  perto(um, 1.2529, 0.0005);
  perto(dois, 1.4813, 0.0005);
});
teste("nos extremos, o ponto de bolha é o do componente puro", () => {
  const mistura = sistema("etanol", "agua");
  igual([0, 1].map(x => Calculo.bolha(mistura, x).y), [0, 1]);
  perto(Calculo.bolha(mistura, 1).t, 78.44, TOLERANCIA.temperatura);
  perto(Calculo.bolha(mistura, 0).t, 99.98, TOLERANCIA.temperatura);
});

// Regra da alavanca: o que sai do equilíbrio tem de somar o que entrou.
teste("duas fases: conserva a quantidade do componente 1 nos dois lados do azeótropo", () => {
  for (const [um, dois, z] of [["etanol", "agua", 0.3], ["etanol", "benzeno", 0.2], ["etanol", "benzeno", 0.8], ["acetona", "cloroformio", 0.15], ["acetona", "cloroformio", 0.7]]) {
    const mistura = sistema(um, dois);
    const inicio = Calculo.bolha(mistura, z).t;
    const fim = Calculo.orvalho(mistura, z).t;
    if (!(fim > inicio)) throw new Error("o orvalho precisa ficar acima da bolha");
    for (const parte of [0.1, 0.5, 0.9]) {
      const estado = Calculo.separar(mistura, z, inicio + parte * (fim - inicio));
      igual(estado.fase, "duas");
      perto(estado.vapor * estado.y + (1 - estado.vapor) * estado.x, z, 1e-6);
      perto(Calculo.bolha(mistura, estado.x).t, inicio + parte * (fim - inicio), 1e-6);
      if (estado.vapor <= 0 || estado.vapor >= 1) throw new Error("fração de vapor fora de 0 a 1");
    }
    igual([inicio - 1, fim + 1].map(t => Calculo.separar(mistura, z, t).fase), ["liquido", "vapor"]);
  }
});
teste("hexano / etanol: acha o trecho em que o modelo prevê duas fases líquidas", () => {
  for (const pressao of [50, ATM, 200]) {
    const mistura = sistema("hexano", "etanol", "nrtl", pressao);
    const trecho = Calculo.duasFasesLiquidas(mistura);
    const { y } = Calculo.curvaDe(mistura);
    // Fora do trecho, y cresce sempre; nas pontas, ele repete o vale e o pico.
    for (const [inicio, fim] of [[0, trecho.inicio], [trecho.fim, 1]]) for (let i = 1; i <= 100; i++) {
      if (!(y(inicio + (fim - inicio) * i / 100) > y(inicio + (fim - inicio) * (i - 1) / 100))) throw new Error("y cai fora do trecho");
    }
    if (!(trecho.fim - trecho.inicio > 0.01)) throw new Error("trecho vazio");
  }
  recusa(() => Calculo.coluna(sistema("hexano", "etanol"), { zF: 0.2, xD: 0.6475, xB: 0.02, q: 1, multiplo: 1.5 }), "duas fases líquidas");
  igual(Calculo.coluna(sistema("hexano", "etanol"), { zF: 0.2, xD: 0.6, xB: 0.02, q: 1, multiplo: 1.5 }).estagios > 1, true);
});
teste("nos outros dos oito primeiros pares, y cresce com x de 50 a 200 kPa", () => {
  for (const { um, dois } of PRIMEIROS) for (const pressao of [50, ATM, 200]) for (const modelo of ["ideal", "nrtl"]) {
    if (pressao > Calculo.pressaoMaxima(`${um}/${dois}`, modelo)) continue;
    if (um === "hexano" && modelo === "nrtl") continue;
    const mistura = sistema(um, dois, modelo, pressao);
    let anterior = -1;
    for (let i = 0; i <= 200; i++) {
      const { y } = Calculo.bolha(mistura, i / 200);
      if (!(y > anterior)) throw new Error(`${um} / ${dois}, ${pressao} kPa, x = ${i / 200}`);
      anterior = y;
    }
  }
});

// --- McCabe-Thiele ---
const volatilidade = alfa => ({ y: x => alfa * x / (1 + (alfa - 1) * x), x: y => y / (alfa - (alfa - 1) * y) });
for (const [q, minimo, refluxo, estagios, comFracao] of [[1, 1.1, 1.65, 12, 11.67], [0.5, 1.4987, 2.2480, 11, 10.95], [0, 2.1, 3.15, 10, 9.95]]) {
  teste(`coluna com volatilidade 2,5 e q = ${q}`, () => {
    const curva = volatilidade(2.5);
    const dados = { zF: 0.5, xD: 0.95, xB: 0.05, q };
    const achado = Calculo.refluxoMinimo(curva, dados);
    perto(achado, minimo, TOLERANCIA.fracao);
    const coluna = Calculo.degraus(curva, { ...dados, R: 1.5 * achado });
    perto(1.5 * achado, refluxo, TOLERANCIA.fracao);
    igual([coluna.estagios, coluna.alimentacao], [estagios, 6]);
    perto(coluna.comFracao, comFracao, 0.01);
  });
}
teste("refluxo total: 7 degraus, coerente com Fenske", () => {
  const { estagios } = Calculo.degraus(volatilidade(2.5), { zF: 0.5, xD: 0.95, xB: 0.05, q: 1, R: Infinity });
  igual(estagios, 7);
  igual(Math.ceil(Math.log(0.95 / 0.05 * 0.95 / 0.05) / Math.log(2.5)), 7);
});
teste("benzeno / tolueno ideal", () => {
  const coluna = Calculo.coluna(sistema("benzeno", "tolueno", "ideal"), { zF: 0.5, xD: 0.95, xB: 0.05, q: 1, multiplo: 1.5 });
  perto(coluna.minimo, 1.1064, TOLERANCIA.fracao);
  igual([coluna.estagios, coluna.alimentacao], [12, 6]);
  perto(coluna.comFracao, 11.87, 0.01);
});
teste("etanol / água, R = 2", () => {
  const coluna = Calculo.coluna(sistema("etanol", "agua"), { zF: 0.2, xD: 0.80, xB: 0.02, q: 1, R: 2 });
  igual([coluna.estagios, coluna.alimentacao, coluna.total], [12, 10, 7]);
  perto(coluna.comFracao, 11.32, 0.01);
});
teste("R mínimo de etanol / água é o da tangência", () => {
  const curva = Calculo.curvaDe(sistema("etanol", "agua"));
  perto(Calculo.refluxoMinimo(curva, { zF: 0.2, xD: 0.80, xB: 0.02, q: 1 }), 1.022, TOLERANCIA.fracao);
  perto(Calculo.refluxoMinimo(curva, { zF: 0.3, xD: 0.85, xB: 0.02, q: 1 }), 2.200, TOLERANCIA.fracao);
  perto(Calculo.refluxoNoCruzamento(curva, { zF: 0.2, xD: 0.80, q: 1 }), 0.764, TOLERANCIA.fracao);
  perto(Calculo.refluxoNoCruzamento(curva, { zF: 0.3, xD: 0.85, q: 1 }), 0.918, TOLERANCIA.fracao);
});
teste("logo acima de R mínimo a coluna existe, e as retas não cruzam a curva", () => {
  for (const [um, dois, zF, xD, xB] of [["etanol", "agua", 0.2, 0.8, 0.02], ["acetona", "cloroformio", 0.6, 0.95, 0.4], ["acetona", "cloroformio", 0.5, 0.9, 0.345], ["metanol", "agua", 0.4, 0.95, 0.05]]) {
    for (const q of [0, 0.5, 1]) {
      const curva = Calculo.curvaDe(sistema(um, dois));
      const R = 1.01 * Calculo.refluxoMinimo(curva, { zF, xD, xB, q });
      const { operacao } = Calculo.retas({ zF, xD, xB, q, R });
      for (let i = 1; i < 400; i++) {
        const x = xB + (xD - xB) * i / 400;
        if (operacao(x) > curva.y(x) + 1e-9) throw new Error(`${um} / ${dois}, q = ${q}: a reta passa da curva em x = ${x}`);
      }
    }
  }
});

// --- Recusas ---
const colunaDe = (dados, par = ["etanol", "agua"], modelo) => () => Calculo.coluna(sistema(...par, modelo), { zF: 0.2, xD: 0.8, xB: 0.02, q: 1, multiplo: 1.5, ...dados });
teste("recusa composições fora de ordem", () => {
  recusa(colunaDe({ xB: 0.3 }), "nesta ordem");
  recusa(colunaDe({ zF: 0.8 }), "nesta ordem");
});
teste("recusa atravessar o azeótropo", () => {
  recusa(colunaDe({ xD: 0.95 }), "azeótropo");
  recusa(colunaDe({ xD: 0.8751 }), "azeótropo");
  recusa(colunaDe({ zF: 0.5, xD: 0.9, xB: 0.1 }, ["acetona", "cloroformio"]), "azeótropo");
});
teste("recusa quando o componente 1 é o menos volátil", () => {
  recusa(colunaDe({ zF: 0.2, xD: 0.3, xB: 0.05 }, ["acetona", "cloroformio"]), "menos volátil");
  recusa(colunaDe({ zF: 0.93, xD: 0.97, xB: 0.9 }), "menos volátil");
});
teste("recusa a coluna ideal em par com azeótropo", () => recusa(colunaDe({}, ["etanol", "agua"], "ideal"), "modelo ideal"));
teste("recusa refluxo no mínimo ou abaixo", () => {
  recusa(colunaDe({ multiplo: 1 }), "refluxo");
  recusa(colunaDe({ multiplo: undefined, R: 1.0 }), "refluxo");
});
teste("separação que dispensa refluxo: recusa o múltiplo do mínimo e aceita R", () => {
  const dados = { zF: 0.3, xD: 0.5, xB: 0.02, q: 1 }; // o vapor da alimentação já tem y = 0,5867
  recusa(() => Calculo.coluna(sistema("etanol", "agua"), { ...dados, multiplo: 1.5 }), "sem refluxo");
  igual(Calculo.coluna(sistema("etanol", "agua"), { ...dados, R: 0.5 }).minimo, 0);
});
teste("para em 100 estágios", () => recusa(colunaDe({ multiplo: 1.000001 }), "100 estágios"));
teste("recusa pressão que sai da faixa de Antoine", () => {
  recusa(() => sistema("benzeno", "tolueno", "ideal", 200), "kPa");
  recusa(() => sistema("metanol", "agua", "nrtl", 200), "kPa");
  perto(Calculo.pressaoMaxima("benzeno/tolueno", "nrtl"), 170.5, 0.3);
  perto(Calculo.pressaoMaxima("metanol/agua", "nrtl"), 163.7, 0.3);
  igual(Calculo.pressaoMaxima("etanol/agua", "nrtl"), 200);
  for (const { um, dois } of PRIMEIROS) sistema(um, dois, "nrtl", 50);
});
teste("recusa pressão fora de 50 a 200 kPa, vazia ou absurda", () => {
  for (const pressao of [49.9, 200.1, 0, -5, NaN, null, 1e300]) recusa(() => sistema("etanol", "agua", "nrtl", pressao), "50 a 200");
});

// --- Lista inteira ---
for (let parte = 0; parte < REFERENCIA.length; parte += 40) {
  const fatia = REFERENCIA.slice(parte, parte + 40);
  teste(`pares ${parte + 1} a ${parte + fatia.length} da lista: bolha, azeótropo e trecho ambíguo`, () => {
    for (const [par, t1, y1, t2, y2, xAz, tAz, ambiguo] of fatia) {
      const mistura = Calculo.criarSistema(par, ATM, "nrtl");
      const [a, b] = [0.25, 0.75].map(x => Calculo.bolha(mistura, x));
      const azeotropo = Calculo.azeotropo(mistura);
      try {
        perto(a.t, t1, TOLERANCIA.temperatura); perto(a.y, y1, TOLERANCIA.fracao);
        perto(b.t, t2, TOLERANCIA.temperatura); perto(b.y, y2, TOLERANCIA.fracao);
        igual(azeotropo === null, xAz === null);
        if (azeotropo) { perto(azeotropo.x, xAz, TOLERANCIA.fracao); perto(azeotropo.t, tAz, TOLERANCIA.temperatura); }
        igual(Calculo.duasFasesLiquidas(mistura) !== null, ambiguo);
      } catch (erro) { throw new Error(`${par}: ${erro.message}`); }
    }
  });
}
teste("cada par da lista usa líquidos que existem, sem repetição, e cabe em alguma pressão", () => {
  const vistos = new Set();
  for (const { um, dois } of Dados.pares) {
    if (!Dados.componentes[um] || !Dados.componentes[dois]) throw new Error(`${um} / ${dois}`);
    const chave = [um, dois].sort().join("/");
    if (vistos.has(chave)) throw new Error(`repetido: ${chave}`);
    vistos.add(chave);
    if (!Calculo.faixaDePressao(`${um}/${dois}`, "nrtl")) throw new Error(`sem faixa: ${chave}`);
  }
  igual(vistos.size - REFERENCIA.length, 27); // os que só cabem abaixo de 1 atm
});
teste("ao inverter o par, a curva é a mesma", () => {
  for (const [um, dois] of [["etanol", "agua"], ["isopropanol", "agua"], ["cloroformio", "tetra-hidrofurano"]]) {
    const [direto, inverso] = [sistema(um, dois), sistema(dois, um)];
    for (const x of [0.1, 0.4, 0.8]) {
      const [a, b] = [Calculo.bolha(direto, x), Calculo.bolha(inverso, 1 - x)];
      perto(a.t, b.t, 1e-6);
      perto(a.y, 1 - b.y, 1e-8);
    }
  }
});

// --- Dados do usuário ---
teste("Antoine do usuário: qualquer unidade dá a mesma pressão de vapor", () => {
  const { A, B, C, minima, maxima, massaMolar } = Dados.componentes.etanol;
  const base = { nome: "Teste", massaMolar };
  for (const [pressao, fator] of [["kPa", 1], ["bar", 100], ["mmHg", 0.133322368], ["atm", 101.325]]) {
    for (const [logaritmo, vezes] of [["log", 1], ["ln", Math.log(10)]]) for (const [temperatura, soma] of [["C", 0], ["K", 273.15]]) {
      const liquido = Calculo.liquidoPorAntoine({
        ...base, logaritmo, pressao, temperatura,
        A: (A - Math.log10(fator)) * vezes, B: B * vezes, C: C - soma, minima: minima + soma, maxima: maxima + soma
      });
      perto(liquido.fervura, 78.44, TOLERANCIA.temperatura);
      perto(liquido.minima, minima, 1e-9);
      perto(liquido.maxima, maxima, 1e-9);
    }
  }
});
teste("líquido por entalpia: segue Clausius-Clapeyron", () => {
  const liquido = Calculo.liquidoPorEntalpia({ nome: "Teste", massaMolar: 18, fervura: 100, entalpia: 40.65 });
  perto(Calculo.ebulicao(liquido, 101.325), 100, 1e-9);
  perto(Calculo.ebulicao(liquido, 48.243), 80, 0.01);
  igual([liquido.minima, liquido.maxima], [60, 140]);
});
teste("NRTL do usuário: K, J/mol e cal/mol dão a mesma curva, igual à da lista", () => {
  const { b12, b21, alfa } = Dados.pares[0];
  for (const [unidade, fator] of [["K", 1], ["J/mol", 8.314462618], ["cal/mol", 1.987204]]) {
    const par = Calculo.parPorNrtl({ b12: b12 * fator, b21: b21 * fator, alfa, unidade });
    const ponto = Calculo.bolha(Calculo.criarSistema("etanol/agua", ATM, "nrtl", { par }), 0.5);
    perto(ponto.t, 79.68, TOLERANCIA.temperatura);
    perto(ponto.y, 0.6578, TOLERANCIA.fracao);
  }
});
teste("azeótropo do usuário: a curva passa pelo ponto informado", () => {
  const [um, dois] = [Dados.componentes.etanol, Dados.componentes.benzeno];
  const laar = Calculo.vanLaar({ um, dois }, { temperatura: 68.2, massa: 32.4, pressao: ATM });
  perto(laar.A, 1.879391, 0.001);
  perto(laar.B, 1.361524, 0.001);
  const par = { azeotropo: { temperatura: 68.2, massa: 32.4, pressao: ATM }, laar };
  const achado = Calculo.azeotropo(Calculo.criarSistema("etanol/benzeno", ATM, "nrtl", { par }));
  perto(achado.t, 68.2, 1e-6);
  perto(100 * achado.massa, 32.4, 1e-4);
  const porMol = Calculo.vanLaar({ um, dois }, { temperatura: 68.2, fracao: achado.x, pressao: ATM });
  perto(porMol.A, laar.A, 1e-6);
});
teste("azeótropo de máximo do usuário: as duas constantes são negativas", () => {
  const { A, B } = Calculo.vanLaar({ um: Dados.componentes.acetona, dois: Dados.componentes.cloroformio }, { temperatura: 64.7, massa: 20, pressao: ATM });
  igual([A < 0, B < 0], [true, true]);
});
teste("dois líquidos do usuário, no modelo ideal, dão o mesmo que os da lista", () => {
  const liquidos = { a: Dados.componentes.benzeno, b: Dados.componentes.tolueno };
  perto(Calculo.bolha(Calculo.criarSistema("a/b", ATM, "ideal", { liquidos }), 0.5).t, 92.08, TOLERANCIA.temperatura);
});
teste("recusa dados do usuário que não servem", () => {
  const { etanol: um, agua: dois } = Dados.componentes;
  recusa(() => Calculo.vanLaar({ um, dois }, { temperatura: 90, massa: 50, pressao: ATM }), "abaixo ou acima");
  recusa(() => Calculo.liquidoPorAntoine({ ...um, logaritmo: "log", pressao: "bar", temperatura: "K" }), "não ferve");
  recusa(() => Calculo.liquidoPorAntoine({ ...um, minima: 100, maxima: 50, logaritmo: "log", pressao: "kPa", temperatura: "C" }), "maior que a mínima");
  recusa(() => Calculo.criarSistema("hexadecano/agua", ATM, "nrtl"), "Faltam os dados");
  recusa(() => Calculo.criarSistema("hexadecano/pentano", ATM, "ideal"), "não pode ser calculado");
  recusa(() => Calculo.criarSistema("benzeno/hexafluorobenzeno", ATM, "nrtl", { par: { b12: 546.2225109875762, b21: -360.1875332581843, alfa: 0.2989 } }), "mais de um azeótropo");
  recusa(() => Calculo.criarSistema("benzeno/etilbenzeno", ATM, "nrtl"), "use até 85 kPa");
  perto(Calculo.pressaoMaxima("benzeno/etilbenzeno", "nrtl"), 85.506, 0.01);
});

(async () => {
  let falhas = 0;
  for (const { nome, funcao } of testes) {
    const item = document.createElement("li");
    try {
      await funcao();
      item.textContent = `passou: ${nome}`;
    } catch (erro) {
      falhas += 1;
      item.textContent = `FALHOU: ${nome}: ${erro.message}`;
    }
    document.getElementById("lista").append(item);
  }
  document.getElementById("resumo").textContent = `${testes.length} testes, ${falhas} falhas`;
})();

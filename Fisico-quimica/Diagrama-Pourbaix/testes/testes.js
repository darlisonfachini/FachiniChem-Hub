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
const TOLERANCIA = { potencial: 0.0005, inclinacao: 0.0001, pH: 0.005 };
const especie = (metal, formula) => Dados.especies[metal].find(item => item.formula === formula);

// Cada linha: metal, espécie 1, espécie 2, valor com a = 1, valor com a = 10⁻⁶.
// [a, b] é E = a − b·pH. Um número só é o pH de uma linha vertical.
const FRONTEIRAS = [
  ["Fe", "Fe", "Fe²⁺", [-0.4089, 0], [-0.5863, 0]],
  ["Fe", "Fe²⁺", "Fe³⁺", [0.7690, 0], [0.7690, 0]],
  ["Fe", "Fe²⁺", "Fe₂O₃", [0.6581, 0.1775], [1.0130, 0.1775]],
  ["Fe", "Fe²⁺", "Fe₃O₄", [0.8800, 0.2366], [1.4124, 0.2366]],
  ["Fe", "Fe₃O₄", "Fe₂O₃", [0.2142, 0.0592], [0.2142, 0.0592]],
  ["Fe", "Fe", "Fe₃O₄", [-0.0867, 0.0592], [-0.0867, 0.0592]],
  ["Fe", "Fe³⁺", "Fe₂O₃", -0.625, 1.375],
  ["Cu", "Cu", "Cu²⁺", [0.3394, 0], [0.1619, 0]],
  ["Cu", "Cu", "Cu₂O", [0.4722, 0.0592], [0.4722, 0.0592]],
  ["Cu", "Cu₂O", "CuO", [0.6412, 0.0592], [0.6412, 0.0592]],
  ["Cu", "Cu²⁺", "CuO", 3.674, 6.674],
  ["Cu", "Cu²⁺", "Cu₂O", [0.2065, -0.0592], [-0.1484, -0.0592]],
  ["Zn", "Zn", "Zn²⁺", [-0.7621, 0], [-0.9396, 0]],
  ["Zn", "Zn²⁺", "Zn(OH)₂", 5.803, 8.803],
  ["Zn", "Zn(OH)₂", "HZnO₂⁻", 17.167, 11.167],
  ["Al", "Al", "Al³⁺", [-1.6756, 0], [-1.7939, 0]],
  ["Al", "Al³⁺", "Al₂O₃·3H₂O", 2.411, 4.411],
  ["Al", "Al₂O₃·3H₂O", "AlO₂⁻", 15.255, 9.255]
];

for (const [metal, uma, outra, comUm, comMilionesimo] of FRONTEIRAS) {
  for (const [atividade, esperado] of [[1, comUm], [1e-6, comMilionesimo]]) {
    teste(`fronteira ${uma} / ${outra}, a = ${atividade}`, () => {
      const linha = Calculo.fronteira(especie(metal, uma), especie(metal, outra), atividade);
      if (typeof esperado === "number") {
        igual(linha.vertical, true);
        perto(linha.pH, esperado, TOLERANCIA.pH);
        return;
      }
      igual(linha.vertical, false);
      perto(linha.a, esperado[0], TOLERANCIA.potencial);
      perto(linha.b, esperado[1], TOLERANCIA.inclinacao);
    });
  }
}

const SISTEMAS = [["Fe", "oxidos"], ["Fe", "hidroxidos"], ["Cu"], ["Zn"], ["Al"]];
// Hidróxidos em pH 7 e 0 V e em pH 9 e −0,5 V: refeitos por programa independente depois da troca do FeOH⁺.
const PONTOS = [
  [2, 0, "Fe²⁺", "Fe²⁺", "Cu", "Zn²⁺", "Al³⁺"],
  [7, -0.8, "Fe", "Fe", "Cu", "Zn²⁺", "Al₂O₃·3H₂O"],
  [7, 0, "Fe₂O₃", "Fe²⁺", "Cu", "Zn²⁺", "Al₂O₃·3H₂O"],
  [7, 0.6, "Fe₂O₃", "Fe(OH)₃", "CuO", "Zn²⁺", "Al₂O₃·3H₂O"],
  [9, -0.5, "Fe₃O₄", "Fe(OH)₂", "Cu", "Zn(OH)₂", "Al₂O₃·3H₂O"],
  [12, 0, "Fe₂O₃", "Fe(OH)₃", "CuO", "HZnO₂⁻", "AlO₂⁻"],
  [13.9, 0.3, "Fe₂O₃", "Fe(OH)₃", "CuO₂²⁻", "ZnO₂²⁻", "AlO₂⁻"],
  [1, 1.2, "Fe³⁺", "Fe³⁺", "Cu²⁺", "Zn²⁺", "Al³⁺"]
];
for (const [pH, E, ...esperadas] of PONTOS) {
  teste(`espécie estável em pH ${pH} e ${E} V`, () =>
    igual(SISTEMAS.map(([metal, familia]) => Calculo.estavel(Calculo.especiesDe(metal, familia), pH, E, 1e-6).especie.formula), esperadas));
}

// --- Metais acrescentados. Esperados feitos por um programa independente, em Python, a partir das fontes. ---
const LUGARES = [[0, -1], [2, 0], [7, -1.2], [7, 0], [7, 0.9], [9.5, -0.5], [12, 0.2], [13.9, 0.7], [0.5, 1.55], [13.9, -1.4]];
// Metal, atividade e a espécie estável em cada lugar de LUGARES.
const ACRESCENTADOS = [
  ["Mg", 1, "Mg²⁺", "Mg²⁺", "Mg²⁺", "Mg²⁺", "Mg²⁺", "Mg(OH)₂", "Mg(OH)₂", "Mg(OH)₂", "Mg²⁺", "Mg(OH)₂"],
  ["Mg", 1e-06, "Mg²⁺", "Mg²⁺", "Mg²⁺", "Mg²⁺", "Mg²⁺", "Mg²⁺", "Mg(OH)₂", "Mg(OH)₂", "Mg²⁺", "Mg(OH)₂"],
  ["Mn", 1, "Mn²⁺", "Mn²⁺", "Mn", "Mn²⁺", "MnO₂", "Mn(OH)₂", "Mn₂O₃", "MnO₄⁻", "MnO₂", "Mn(OH)₂"],
  ["Mn", 1e-06, "Mn²⁺", "Mn²⁺", "Mn²⁺", "Mn²⁺", "MnO₂", "Mn²⁺", "Mn₂O₃", "MnO₄⁻", "MnO₄⁻", "Mn(OH)₃⁻"],
  ["Cr", 1, "Cr", "Cr³⁺", "Cr", "Cr₂O₃", "CrO₄²⁻", "Cr₂O₃", "CrO₄²⁻", "CrO₄²⁻", "HCrO₄⁻", "Cr₂O₃"],
  ["Cr", 1e-06, "Cr²⁺", "Cr³⁺", "Cr", "Cr₂O₃", "CrO₄²⁻", "Cr₂O₃", "CrO₄²⁻", "CrO₄²⁻", "HCrO₄⁻", "Cr₂O₃"],
  ["Co", 1, "Co", "Co²⁺", "Co", "Co(OH)₂", "Co₃O₄", "Co", "Co₃O₄", "Co₃O₄", "Co²⁺", "Co"],
  ["Co", 1e-06, "Co", "Co²⁺", "Co", "Co²⁺", "Co₃O₄", "Co", "Co₃O₄", "Co₃O₄", "Co²⁺", "Co"],
  ["Ni", 1, "Ni", "Ni²⁺", "Ni", "Ni(OH)₂", "Ni(OH)₂", "Ni", "Ni(OH)₂", "NiOOH", "Ni²⁺", "Ni"],
  ["Ni", 1e-06, "Ni", "Ni²⁺", "Ni", "Ni²⁺", "Ni²⁺", "Ni", "Ni(OH)₂", "NiOOH", "Ni²⁺", "Ni"],
  ["Cd", 1, "Cd", "Cd²⁺", "Cd", "Cd(OH)₂", "Cd(OH)₂", "Cd(OH)₂", "Cd(OH)₂", "Cd(OH)₂", "Cd²⁺", "Cd"],
  ["Cd", 1e-06, "Cd", "Cd²⁺", "Cd", "Cd²⁺", "Cd²⁺", "Cd²⁺", "Cd(OH)₂", "Cd(OH)₄²⁻", "Cd²⁺", "Cd"],
  ["Sn", 1, "Sn", "SnO₂", "Sn", "SnO₂", "SnO₂", "SnO₂", "SnO₂", "Sn(OH)₆²⁻", "SnO₂", "Sn"],
  ["Sn", 1e-06, "Sn", "SnO₂", "Sn", "SnO₂", "SnO₂", "SnO₂", "Sn(OH)₆²⁻", "Sn(OH)₆²⁻", "SnO₂", "Sn"],
  ["Pb", 1, "Pb", "Pb²⁺", "Pb", "PbO", "PbO₂", "Pb", "PbO", "PbO₂", "PbO₂", "Pb"],
  ["Pb", 1e-06, "Pb", "Pb²⁺", "Pb", "Pb²⁺", "PbO₂", "Pb", "HPbO₂⁻", "Pb(OH)₆²⁻", "Pb²⁺", "Pb"],
  ["Ag", 1, "Ag", "Ag", "Ag", "Ag", "Ag₂O", "Ag", "Ag", "Ag₂O₂", "Ag⁺", "Ag"],
  ["Ag", 1e-06, "Ag", "Ag", "Ag", "Ag", "Ag⁺", "Ag", "Ag", "Ag(OH)₂⁻", "Ag⁺", "Ag"],
  ["Ti", 1, "Ti²⁺", "TiO₂", "Ti₂O₃", "TiO₂", "TiO₂", "TiO₂", "TiO₂", "TiO₂", "TiO₂", "Ti₂O₃"],
  ["Ti", 1e-06, "Ti²⁺", "TiO₂", "Ti₂O₃", "TiO₂", "TiO₂", "TiO₂", "TiO₂", "TiO₂", "TiO₂", "Ti₂O₃"],
  ["Au", 1, "Au", "Au", "Au", "Au", "Au", "Au", "Au", "Au(OH)₃", "Au(OH)₃", "Au"],
  ["Au", 1e-06, "Au", "Au", "Au", "Au", "Au", "Au", "Au", "HAuO₃²⁻", "AuOH²⁺", "Au"]
];
for (const [metal, atividade, ...esperadas] of ACRESCENTADOS) {
  teste(`espécies estáveis de ${metal}, a = ${atividade}`, () =>
    igual(LUGARES.map(([pH, E]) => Calculo.estavel(Calculo.especiesDe(metal), pH, E, atividade).especie.formula), esperadas));
}

// log K publicado de cada reação, por átomo do metal: compilação de Brown e Ekberg (2016) e, no ouro, Baes e Mesmer (1976).
const HIDROLISES = [
  ["Mg", "Mg²⁺", "MgOH⁺", -11.7],
  ["Mg", "Mg²⁺", "Mg(OH)₂", -17.11],
  ["Mn", "Mn²⁺", "MnOH⁺", -10.58],
  ["Mn", "Mn²⁺", "Mn(OH)₂", -15.19],
  ["Mn", "Mn²⁺", "MnO", -17.94],
  ["Mn", "Mn²⁺", "Mn(OH)₃⁻", -34.34],
  ["Mn", "Mn²⁺", "Mn(OH)₄²⁻", -48.28],
  ["Cr", "Cr³⁺", "CrOH²⁺", -3.6],
  ["Cr", "Cr³⁺", "Cr(OH)₂⁺", -9.65],
  ["Cr", "Cr³⁺", "Cr(OH)₄⁻", -27.56],
  ["Co", "Co²⁺", "CoOH⁺", -9.61],
  ["Co", "Co²⁺", "Co(OH)₂", -13.24],
  ["Co", "Co²⁺", "CoO", -13.71],
  ["Co", "Co²⁺", "HCoO₂⁻", -32.01],
  ["Ni", "Ni²⁺", "NiOH⁺", -9.9],
  ["Ni", "Ni²⁺", "Ni(OH)₂", -10.96],
  ["Ni", "Ni²⁺", "NiO", -12.48],
  ["Cd", "Cd²⁺", "CdOH⁺", -9.81],
  ["Cd", "Cd²⁺", "Cd(OH)₂", -13.71],
  ["Cd", "Cd²⁺", "Cd(OH)₃⁻", -33.5],
  ["Cd", "Cd²⁺", "Cd(OH)₄²⁻", -47.25],
  ["Sn", "Sn²⁺", "SnOH⁺", -3.53],
  ["Sn", "Sn²⁺", "SnO", -1.6],
  ["Sn", "Sn²⁺", "Sn(OH)₃⁻", -17.56],
  ["Sn", "SnO₂", "Sn(OH)₄(aq)", -8.06],
  ["Sn", "SnO₂", "Sn(OH)₆²⁻", -26.73],
  ["Pb", "Pb²⁺", "PbOH⁺", -7.49],
  ["Pb", "Pb²⁺", "PbO", -12.62],
  ["Pb", "Pb²⁺", "Pb(OH)₂(aq)", -16.99],
  ["Pb", "Pb²⁺", "HPbO₂⁻", -27.94],
  ["Ag", "Ag⁺", "AgOH(aq)", -11.75],
  ["Ag", "Ag⁺", "Ag(OH)₂⁻", -24.34],
  ["Ti", "TiO²⁺", "TiOOH⁺", -2.48],
  ["Au", "Au(OH)₃(aq)", "H₂AuO₃⁻", -11.77],
  ["Au", "Au(OH)₃(aq)", "AuOH²⁺", 1.51]
];
for (const [metal, uma, outra, publicado] of HIDROLISES) {
  teste(`log K de ${uma} para ${outra}`, () => {
    const energiaDe = formula => Calculo.energia(especie(metal, formula), 0, 0, 1);
    perto(-(energiaDe(outra) - energiaDe(uma)) / (8.314462618 * 298.15 * Math.LN10), publicado, 0.31);
  });
}

// Potenciais padrão de Bratsch (1989) que não entraram nos dados: conferem os valores NBS.
for (const [metal, uma, outra, potencial] of [["Mg", "Mg", "Mg²⁺", -2.360], ["Mn", "Mn", "Mn²⁺", -1.182], ["Co", "Co", "Co²⁺", -0.282],
  ["Ni", "Ni", "Ni²⁺", -0.236], ["Cd", "Cd", "Cd²⁺", -0.402], ["Ag", "Ag", "Ag⁺", 0.7993], ["Mn", "Mn²⁺", "MnO₂", 1.230],
  ["Au", "Au", "Au(OH)₃", 1.363], ["Au", "Au", "AuOH²⁺", 1.44], ["Ti", "Ti", "TiO₂", -1.076], ["Cr", "Cr³⁺", "HCrO₄⁻", 1.37], ["Mn", "MnO₂", "MnO₄⁻", 1.692]]) {
  teste(`E° de ${outra} / ${uma}`, () => perto(Calculo.fronteira(especie(metal, uma), especie(metal, outra), 1).a, potencial, 0.01));
}

// Todos os diagramas que a página pode mostrar.
const TODOS = [["Fe", "oxidos"], ["Fe", "hidroxidos"], ...Object.keys(Dados.metais).filter(metal => metal !== "Fe").map(metal => [metal])];
const DIAGRAMAS = TODOS.flatMap(([metal, familia]) => Calculo.ATIVIDADES.map(atividade => ({ metal, familia, atividade })));
const nomeDe = ({ metal, familia, atividade }) => `${metal} ${familia || ""} a = ${atividade}`;
const area = vertices => Math.abs(vertices.reduce((soma, ponto, i) => {
  const seguinte = vertices[(i + 1) % vertices.length];
  return soma + ponto.pH * seguinte.E - seguinte.pH * ponto.E;
}, 0)) / 2;

for (const diagrama of DIAGRAMAS) {
  const { metal, familia, atividade } = diagrama;
  const montar = () => {
    const limites = Calculo.limites(metal);
    const especies = Calculo.especiesDe(metal, familia);
    const regioes = Calculo.regioes(especies, atividade, limites);
    return { limites, especies, regioes };
  };
  teste(`áreas somam o gráfico: ${nomeDe(diagrama)}`, () => {
    const { limites, regioes } = montar();
    const total = (limites.pH[1] - limites.pH[0]) * (limites.E[1] - limites.E[0]);
    perto(regioes.reduce((soma, regiao) => soma + area(regiao.vertices), 0), total, 1e-9 * total);
  });
  teste(`três espécies com o mesmo G nos vértices internos: ${nomeDe(diagrama)}`, () => {
    const { limites, especies, regioes } = montar();
    const interno = (valor, [menor, maior]) => valor > menor + 1e-9 && valor < maior - 1e-9;
    for (const { pH, E } of regioes.flatMap(regiao => regiao.vertices)) {
      if (!interno(pH, limites.pH) || !interno(E, limites.E)) continue;
      const energias = especies.map(item => Calculo.energia(item, pH, E, atividade)).sort((x, y) => x - y);
      perto(energias[2] - energias[0], 0, 1e-3);
    }
  });
  teste(`cada fronteira separa as duas espécies mais estáveis: ${nomeDe(diagrama)}`, () => {
    const { especies, regioes } = montar();
    const linhas = Calculo.fronteirasVisiveis(regioes, atividade);
    if (!linhas.length) throw new Error("nenhuma fronteira");
    for (const { uma, outra, inicio, fim } of linhas) {
      const [pH, E] = [(inicio.pH + fim.pH) / 2, (inicio.E + fim.E) / 2];
      const menor = Math.min(...especies.map(item => Calculo.energia(item, pH, E, atividade)));
      perto(Calculo.energia(uma, pH, E, atividade), menor, 1e-3);
      perto(Calculo.energia(outra, pH, E, atividade), menor, 1e-3);
    }
  });
  teste(`reações conservam átomos e carga: ${nomeDe(diagrama)}`, () => {
    const { regioes } = montar();
    for (const { uma, outra } of Calculo.fronteirasVisiveis(regioes, atividade)) conferirReacao(Calculo.reacao(uma, outra));
  });
}

function conferirReacao({ reagentes, produtos }) {
  const soma = lado => lado.reduce((total, { quantidade, especie: item }) => {
    if (!Number.isInteger(quantidade) || quantidade <= 0) throw new Error(`coeficiente ${quantidade}`);
    return ["metal", "oxigenio", "hidrogenio", "carga"].map((chave, i) => total[i] + quantidade * item[chave]);
  }, [0, 0, 0, 0]);
  igual(soma(reagentes), soma(produtos));
}

const escrita = (metal, uma, outra) => Calculo.textoReacao(Calculo.reacao(especie(metal, uma), especie(metal, outra)));
teste("escreve as reações conhecidas", () => igual([
  escrita("Fe", "Fe", "Fe²⁺"),
  escrita("Fe", "Fe²⁺", "Fe₂O₃"),
  escrita("Fe", "Fe₃O₄", "Fe₂O₃"),
  escrita("Cu", "CuO", "Cu²⁺"),
  escrita("Al", "Al₂O₃·3H₂O", "AlO₂⁻")
], [
  "Fe²⁺ + 2 e⁻ ⇌ Fe",
  "Fe₂O₃ + 6 H⁺ + 2 e⁻ ⇌ 2 Fe²⁺ + 3 H₂O",
  "3 Fe₂O₃ + 2 H⁺ + 2 e⁻ ⇌ 2 Fe₃O₄ + H₂O",
  "Cu²⁺ + H₂O ⇌ CuO + 2 H⁺",
  "Al₂O₃·3H₂O ⇌ 2 AlO₂⁻ + 2 H⁺ + 2 H₂O"
]));

teste("a hidrólise do Fe²⁺ tem o log K da fonte", () => {
  const linha = Calculo.fronteira(especie("Fe", "Fe²⁺"), especie("Fe", "FeOH⁺"), 1e-6);
  igual(linha.vertical, true);
  perto(linha.pH, 9.43, TOLERANCIA.pH);
});
teste("linhas da água", () => {
  perto(Calculo.agua.oxigenio.a, 1.2288, TOLERANCIA.potencial);
  igual(Calculo.agua.hidrogenio.a, 0);
  perto(Calculo.agua.oxigenio.b, 0.05916, 0.00001);
  perto(Calculo.agua.hidrogenio.b, 0.05916, 0.00001);
});
teste("a água é estável só entre as duas linhas", () =>
  igual([[7, 0], [7, 1], [7, -0.5], [0, 1.3], [14, -0.8]].map(([pH, E]) => Calculo.situacaoDaAgua(pH, E)),
    ["estavel", "oxida", "reduz", "oxida", "estavel"]));
teste("classifica metal, sólido e dissolvida", () =>
  igual([["Fe", "Fe"], ["Fe", "Fe₂O₃"], ["Fe", "Fe²⁺"]].map(([metal, formula]) => Calculo.classe(especie(metal, formula))),
    ["imunidade", "passivacao", "corrosao"]));
teste("avisa quando o ponto está em uma fronteira", () => {
  const linha = Calculo.fronteira(especie("Cu", "Cu"), especie("Cu", "Cu²⁺"), 1e-6);
  const lista = Calculo.especiesDe("Cu");
  igual(Calculo.estavel(lista, 2, linha.a, 1e-6).empatadas.map(item => item.formula).sort(), ["Cu", "Cu²⁺"].sort());
  igual(Calculo.estavel(lista, 2, linha.a + 0.01, 1e-6).empatadas.length, 1);
});
teste("cantos do gráfico têm uma espécie estável", () => {
  for (const { metal, familia, atividade } of DIAGRAMAS) {
    const limites = Calculo.limites(metal);
    for (const pH of limites.pH) for (const E of limites.E) {
      if (!Calculo.estavel(Calculo.especiesDe(metal, familia), pH, E, atividade).especie) throw new Error("sem espécie");
    }
  }
});
teste("recusa valores fora do gráfico, vazios e absurdos", () => {
  const limites = Calculo.limites("Fe");
  igual([0, 14, 7, -0.01, 14.01, null, NaN, 1e300].map(pH => Calculo.dentro(pH, limites.pH)), [true, true, true, false, false, false, false, false]);
});
teste("recusa atividade zero ou negativa", () => {
  for (const atividade of [0, -1, NaN]) {
    let recusou = false;
    try { Calculo.energia(especie("Fe", "Fe²⁺"), 7, 0, atividade); } catch { recusou = true; }
    igual(recusou, true);
  }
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

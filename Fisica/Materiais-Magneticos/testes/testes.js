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

// ---- Amostra
teste("água e alumínio em 1 T", () => {
  perto(Calculo.amostra(-9.1e-6, 1).M, -7.24155);
  perto(Calculo.amostra(2.2e-5, 1).M, 17.5070);
  perto(Calculo.forca(2.2e-5, 1, 10) * 1e-6, 175.070e-6);
  const { B, H, M } = Calculo.amostra(3.5e-3, 2);
  perto(B, Calculo.MU0 * (H + M), 1e-12);
});
teste("levitar: água e bismuto", () => {
  perto(Calculo.paraLevitar(-9.1e-6, 997), 1350.16);
  perto(Calculo.paraLevitar(-1.7e-5, 9780), 7089.58);
  igual(Calculo.paraLevitar(0, 1000), Infinity);
});
teste("sentido: o diamagnético sai do campo forte, o paramagnético entra", () =>
  igual([-9.1e-6, 2.2e-5].map(chi => Math.sign(Calculo.forca(chi, 1, 10))), [-1, 1]));

// ---- Íons
teste("momento e lei de Curie, de 1 a 5 elétrons", () => {
  [1.73205, 2.82843, 3.87298, 4.89898, 5.91608].forEach((mu, k) => perto(Calculo.momento(k + 1), mu));
  [1.58117, 4.21645, 7.90584, 12.6493, 18.4470].forEach((chi, k) => perto(Calculo.curie(k + 1, 298.15), chi * 1e-8));
  [1.25825, 3.35534, 6.29126, 10.0660, 14.6796].forEach((chi, k) => perto(Calculo.paraCgs(Calculo.curie(k + 1, 298.15)), chi * 1e-3));
});
teste("spin alto e baixo, de d1 a d10", () => {
  igual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(d => Calculo.desemparelhados(d, false)), [1, 2, 3, 4, 5, 4, 3, 2, 1, 0]);
  igual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(d => Calculo.desemparelhados(d, true)), [1, 2, 3, 2, 1, 0, 1, 2, 1, 0]);
  igual(Calculo.orbitais(6, true), [[1, 1], [1, 1], [1, 1], [0, 0], [0, 0]]);
  for (let d = 0; d <= 10; d++) for (const forte of [false, true]) igual(Calculo.orbitais(d, forte).flat().reduce((a, b) => a + b, 0), d);
});
teste("Brillouin e a reta de Curie", () => {
  perto(Calculo.xDeCampo(5, 5, 2), 8.39642);
  perto(Calculo.alinhamento(5, 5, 2), 0.985585);
  perto(Calculo.retaDeCurie(5, 5, 2), 3.91833);
  perto(Calculo.alinhamento(5, 1, 298.15), 5.25679e-3);
  perto(Calculo.alinhamento(1, 5, 2), 0.932769);
});
teste("Brillouin nos extremos: zero, quase zero, enorme e campo negativo", () => {
  igual([Calculo.alinhamento(5, 0, 300), Calculo.alinhamento(0, 5, 300)], [0, 0]);
  perto(Calculo.alinhamento(5, 1e-6, 300), Calculo.retaDeCurie(5, 1e-6, 300), 1e-6);
  perto(Calculo.brillouin(2.5, 1e6), 1);
  perto(Calculo.alinhamento(3, -4, 2), -Calculo.alinhamento(3, 4, 2), 1e-12);
});
teste("método de Evans, na ida e na volta", () => {
  const chi = Calculo.curie(5, 298.15);
  perto(Calculo.deslocamento(chi, 10), 0.614898e-6);
  perto(Calculo.deslocamento(chi, 10) * 500e6, 307.449);
  const volta = Calculo.evans({ dnu: 307.449, nu: 500e6, c: 10, T: 298.15 });
  perto(volta.mu, 5.91608);
  igual(volta.inteiro, 5);
});

// ---- Spins
teste("frequências e diferença de população", () => {
  const [h, , c] = NUCLEOS;
  perto(Calculo.larmor(h, 11.7433), 500e6);
  perto(Calculo.larmor(c, 11.7433), 125.725e6);
  perto(Calculo.diferenca(500e6, 298.15), 4.02419e-5);
});
teste("as setas da lupa têm a média pedida", () => {
  for (const m of [0.05, 0.3, 0.9]) perto(Math.sin(Math.PI * Calculo.espalha(m)) / (Math.PI * Calculo.espalha(m)), m, 1e-6);
  igual(Calculo.espalha(1), 0);
});

// ---- Histerese
const LACOS = [["ferro", 0.916, 1.50364, 320], ["aco", 0.918, 1.35038, 18000], ["alnico", 0.999, 1.58516, 300803], ["neodimio", 0.975, 4.77189, 4.32e6]];
for (const [qual, zera, topo, calor] of LACOS) teste(`ciclo: ${Dominios.MATERIAIS[qual].nome}`, () => {
  const dados = Dominios.MATERIAIS[qual];
  if (Math.abs(Dominios.coercitivoMedido(dados) / dados.Hc - zera) > 0.002) throw new Error(`zera em ${Dominios.coercitivoMedido(dados) / dados.Hc}`);
  perto(Dominios.inducao(Dominios.todos("+"), 3 * dados.Hc, dados), topo);
  perto(Dominios.calorDoCiclo(dados), calor);
  // O calor dos domínios que viram, somado em um ciclo com muitos passos, e o B que fica em H = 0.
  let [estado, soma] = [Dominios.todos("+"), 0];
  for (const [de, ate] of [[3, -3], [-3, 3]]) for (let k = 1; k <= 300; k++) {
    const passo = Dominios.levar(estado, (de + (ate - de) * k / 300) * dados.Hc, dados);
    estado = passo.estado;
    soma += passo.calor;
    if (de === 3 && k === 150) perto(Dominios.inducao(estado, 0, dados), dados.Br, 1e-12);
  }
  perto(soma, calor);
});
teste("a área do ciclo M-H, somada em trapézios, é o calor", () => {
  const dados = Dominios.MATERIAIS.aco;
  const { desce, sobe } = Dominios.curvas(dados, 6000);
  const area = lista => lista.slice(1).reduce((soma, p, n) => soma + Calculo.MU0 * (p.M + lista[n].M) / 2 * (p.H - lista[n].H), 0);
  perto(-(area(desce) + area(sobe)), 18000, 1e-3);
});
teste("sentido: o ciclo B-H corre no anti-horário", () => {
  const { desce, sobe } = Dominios.curvas(Dominios.MATERIAIS.ferro);
  igual(desce[120].B > sobe[120].B, true);
});
teste("desmagnetizado dá zero, e os ciclos que encolhem chegam perto dele", () => {
  const dados = Dominios.MATERIAIS.aco;
  igual([Dominios.media(Dominios.desmagnetizado()), Dominios.magnetizacao(Dominios.desmagnetizado(), 0, dados)], [0, 0]);
  let estado = Dominios.todos("+");
  for (const H of Dominios.encolhendo(dados.Hc, 3 * dados.Hc)) estado = Dominios.levar(estado, H, dados).estado;
  igual(Math.abs(Dominios.media(estado)) < 0.05, true);
});
teste("um salto grande de H dá o mesmo que muitos passos", () => {
  const dados = Dominios.MATERIAIS.ferro;
  let passo = Dominios.todos("+");
  for (let k = 1; k <= 97; k++) passo = Dominios.levar(passo, -1.03 * dados.Hc * k / 97, dados).estado;
  igual(passo === Dominios.levar(Dominios.todos("+"), -1.03 * dados.Hc, dados).estado, true);
});
teste("laço menor: inteiro com ±3 H_c, menor com ±H_c, nada com quase zero", () => {
  const dados = Dominios.MATERIAIS.ferro;
  perto(Dominios.calorDoLaco(dados, 3), 320);
  const pequeno = Dominios.calorDoLaco(dados, 1);
  igual(pequeno > 0 && pequeno < 320, true);
  igual(Dominios.calorDoLaco(dados, 0.001), 0);
});
teste("entre os dois limiares, o domínio fica como está", () => {
  const dados = Dominios.MATERIAIS.ferro;
  igual(Dominios.levar(Dominios.todos("+"), 0, dados).estado, Dominios.todos("+"));
  igual(Dominios.levar(Dominios.todos("-"), 0, dados).estado, Dominios.todos("-"));
});
teste("o caminho previsto para o mouse é o que os domínios fazem de verdade", () => {
  for (const dados of [Dominios.MATERIAIS.ferro, Dominios.MATERIAIS.neodimio]) {
    for (const [estado, h] of [[Dominios.todos("+"), 3], [Dominios.todos("-"), -3], [Dominios.desmagnetizado(), 0], [Dominios.levar(Dominios.todos("+"), -1.1 * dados.Hc, dados).estado, -1.1]]) {
      for (const fim of [3, -3]) {
        for (const p of Dominios.caminho(estado, h * dados.Hc, fim * dados.Hc, dados)) {
          igual(Math.abs(p.media - Dominios.media(Dominios.levar(estado, p.H, dados).estado)) < 0.0051, true);
        }
      }
    }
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

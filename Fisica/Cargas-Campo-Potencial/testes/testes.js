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

// ---- Unidades
teste("prefixos ao mostrar", () =>
  igual([4.7e-5, 0.4e-6, 7190.04, 999.96, -8.1811e-19, 0].map(v => Unidades.formatar(v, "F")), ["47,0 µF", "400 nF", "7,19 kF", "1,00 kF", "−8,18 × 10⁻¹⁹ F", "0 F"]));
teste("prefixos ao ler", () =>
  igual(["4,7k", "4,7 kΩ", "10u", "10 µΩ", "2m", "2M", "5", "1 Ω"].map(t => Number(Unidades.ler(t, "Ω", 10).valor.toPrecision(12))), [4700, 4700, 1e-5, 1e-5, 0.002, 2e6, 50, 1]));
teste("recusa unidade estranha, vazio e texto", () =>
  igual(["", "abc", "4,7 V", "3 q", "--2"].map(t => Unidades.ler(t, "C")), [null, null, null, null, null]));
teste("avisa 1.234", () => igual([Unidades.ler("1.234", "C").ambiguo, Unidades.ler("1,234", "C").ambiguo], [true, false]));
teste("histórico desfaz, refaz e guarda pelo menos 50 passos", () => {
  const h = Historico.criar(0);
  for (let n = 1; n <= 150; n++) h.guardar(n);
  igual([h.desfazer(), h.refazer(), h.refazer()], [149, 150, null]);
  let passos = 0;
  while (h.desfazer() !== null) passos++;
  if (passos < 50) throw new Error(`só ${passos} passos`);
});

// ---- Cargas pontuais, com os valores de conferência das instruções
const exemplo = numero => Exemplos[numero - 1].cargas;
const N = 1e-9;

teste("exemplo 3: força e energia", () => {
  const f = Calculo.forca(exemplo(3), 1);
  perto(f.modulo, 0.89876);
  igual([f.partes[0].repele, f.fx > 0, Calculo.forca(exemplo(3), 0).fx < 0], [true, true, true]);
  perto(Calculo.energia(exemplo(3)).total, 0.089876);
});
teste("exemplo 6: força na carga de 2 µC", () => {
  const f = Calculo.forca(exemplo(6), 0);
  perto(f.fx, 0.59917);
  perto(f.fy, -0.56172);
  perto(f.modulo, 0.82130);
  perto(f.angulo, -43.152);
});
teste("exemplo 6: energia", () => perto(Calculo.energia(exemplo(6)).total, -0.22469));
teste("exemplo 4: força na origem e energia", () => {
  const f = Calculo.forca(exemplo(4), 0);
  perto(f.modulo, 1.55669);
  perto(f.angulo, -150);
  perto(Calculo.energia(exemplo(4)).total, 0.26963);
});
teste("exemplo 2: centro e mediatriz", () => {
  const centro = Calculo.campo(exemplo(2), 0, 0);
  perto(centro[0], 7190.04);
  perto(centro[1], 0);
  perto(Calculo.potencial(exemplo(2), 0, 0), 0);
  const cima = Calculo.campo(exemplo(2), 0, 0.1);
  perto(cima[0], 643.10);
  perto(cima[1], 0);
  perto(Calculo.potencial(exemplo(2), 0, 0.1), 0);
});
const palco1 = { x0: -0.35, x1: 0.8, y0: -0.31, y1: 0.31 };
teste("exemplo 1: campo nulo em (60; 0) cm", () => {
  const pontos = Calculo.nulos(exemplo(1), palco1, 0.01);
  igual(pontos.length, 1);
  perto(pontos[0][0], 0.6);
  perto(pontos[0][1], 0, 1e-8);
  perto(Calculo.potencial(exemplo(1), ...pontos[0]), 29.959);
});
teste("exemplo 1: V = 0 em x = 24 e 40 cm", () => {
  const c = Calculo.circunferenciaZero(...exemplo(1));
  perto(c.x - c.raio, 0.24);
  perto(c.x + c.raio, 0.40);
  perto(c.y, 0);
  const trocada = Calculo.circunferenciaZero(...[...exemplo(1)].reverse());
  perto(trocada.x, c.x);
  perto(trocada.raio, c.raio);
  for (const a of [0.3, 1.7, 4]) perto(Calculo.potencial(exemplo(1), c.x + c.raio * Math.cos(a), c.y + c.raio * Math.sin(a)), 0, 1e-9);
});
teste("exemplo 1: sonda em (45; 0) cm", () => {
  const [ex, ey] = Calculo.campo(exemplo(1), 0.45, 0);
  perto(ex, -221.9);
  perto(ey, 0);
  // 19,97 foi dado com 4 algarismos: a tolerância é meia unidade do último.
  perto(Calculo.potencial(exemplo(1), 0.45, 0), 19.97, 0.005 / 19.97);
});
teste("exemplo 7: energia em J, eV e kJ/mol", () => {
  const u = Calculo.energia(exemplo(7)).total;
  perto(u, -8.1811e-19);
  perto(u * 1e19, -8.1811);
  perto(u / Calculo.CARGA_E, -5.1063);
  perto(u * Calculo.AVOGADRO / 1000, -492.68);
});
teste("exemplo 8: quase uniforme no meio, para baixo", () => {
  const meio = Calculo.campo(exemplo(8), 0, 0);
  const lado = Calculo.campo(exemplo(8), 0.03, 0);
  igual([meio[1] < 0, Math.abs(meio[0]) < 1e-6 * Math.abs(meio[1])], [true, true]);
  perto(lado[1], meio[1], 0.05);
});
teste("equilíbrio: carga no meio de duas iguais", () => {
  const cargas = [{ q: N, x: -0.1, y: 0 }, { q: N, x: 0.1, y: 0 }, { q: 5 * N, x: 0, y: 0 }];
  igual(Calculo.forca(cargas, 2).nula, true);
  igual(Calculo.forca(cargas, 0).nula, false);
  igual(Calculo.reconhecer(cargas), ["forcas", "energia", "equilibrio"]);
});
teste("reconhece dipolo e dipolo desigual", () =>
  igual([Calculo.reconhecer(exemplo(2)), Calculo.reconhecer(exemplo(1)), Calculo.reconhecer(exemplo(3)), Calculo.reconhecer([exemplo(1)[0]])], [["dipolo", "forcas", "energia"], ["circunferencia", "forcas", "energia"], ["forcas", "energia"], []]));
teste("p vai da negativa para a positiva", () => {
  const p = Calculo.momentoDipolo(...exemplo(2));
  perto(p.px, -1e-10);
  perto(p.py, 0);
  perto(p.modulo * 1e10, 1);
  perto(Calculo.momentoDipolo(...[...exemplo(2)].reverse()).px * 1e10, -1);
});
teste("campo nulo: quadrupolo tem um, no centro; triângulo tem quatro; dipolo não tem", () => {
  const palco = { x0: -0.2, x1: 0.2, y0: -0.12, y1: 0.12 };
  const um = Calculo.nulos(exemplo(5), palco, 0.004);
  igual(um.length, 1);
  perto(um[0][0], 0, 1e-8);
  igual(Calculo.nulos(exemplo(4), { x0: -0.15, x1: 0.25, y0: -0.08, y1: 0.16 }, 0.004).length, 4);
  igual(Calculo.nulos(exemplo(2), palco, 0.004).length, 0);
});
teste("linhas do dipolo: cos θ₁ − cos θ₂ constante", () => {
  const a = 0.05;
  const cargas = [{ q: N, x: -a, y: 0 }, { q: -N, x: a, y: 0 }];
  const linhas = Calculo.linhasDeCampo(cargas, { passo: 5 / 2250, raio: () => 0.006, limites: { x0: -0.23, x1: 0.23, y0: -0.12, y1: 0.12 }, porCarga: 24 });
  if (linhas.length < 24) throw new Error(`só ${linhas.length} linhas`);
  let pior = 0;
  for (const linha of linhas) {
    const quanto = linha.map(([x, y]) => (x + a) / Math.hypot(x + a, y) - (x - a) / Math.hypot(x - a, y));
    pior = Math.max(pior, Math.max(...quanto) - Math.min(...quanto));
  }
  if (!(pior < 1e-3)) throw new Error(`desvio ${pior}`);
});
teste("linhas saem da + e chegam na −", () => {
  const cargas = exemplo(2);
  for (const linha of Calculo.linhasDeCampo(cargas, { passo: 0.002, raio: () => 0.006, limites: { x0: -0.2, x1: 0.2, y0: -0.12, y1: 0.12 }, porCarga: 12 })) {
    const [x, y] = linha[Math.floor(linha.length / 2)];
    const [u, v] = linha[Math.floor(linha.length / 2) + 1];
    const [ex, ey] = Calculo.campo(cargas, x, y);
    if (!((u - x) * ex + (v - y) * ey > 0)) throw new Error("linha contra o campo");
  }
});
teste("quantidade de linhas proporcional à carga, no mínimo 4", () =>
  igual(Calculo.quantasLinhas([{ q: 4 * N }, { q: -N }, { q: 0.01 * N }]), [24, 6, 4]));
teste("equipotencial de uma carga é um círculo", () => {
  const cargas = [{ q: N, x: 0, y: 0 }];
  const malha = Calculo.grade(cargas, { x0: -0.2, x1: 0.2, y0: -0.2, y1: 0.2 }, 0.002);
  const curvas = Calculo.curvasDeNivel(malha, Calculo.K * N / 0.1);
  igual(curvas.length, 1);
  for (const [x, y] of curvas[0]) perto(Math.hypot(x, y), 0.1, 2e-3);
  igual(curvas[0][0], curvas[0][curvas[0].length - 1]);
});
teste("de 6 a 10 níveis, em razão constante", () => {
  Exemplos.forEach(({ cargas, quadrado }) => {
    const malha = Calculo.grade(cargas, { x0: -11 * quadrado, x1: 11 * quadrado, y0: -6 * quadrado, y1: 6 * quadrado }, quadrado / 7);
    const niveis = Calculo.niveis(cargas, malha, quadrado * 0.8);
    if (niveis.length < 6 || niveis.length > 10) throw new Error(`${niveis.length} níveis`);
    const altos = niveis.filter(v => v > 0);
    for (let n = 2; n < altos.length; n++) perto(altos[n] / altos[n - 1], altos[1] / altos[0], 1e-9);
  });
});
teste("partícula de prova: energia conservada e sentido certo", () => {
  Exemplos.forEach(({ cargas, quadrado, sonda }) => {
    const limites = { x0: -11 * quadrado, x1: 11 * quadrado, y0: -6 * quadrado, y1: 6 * quadrado };
    const opcoes = { raio: () => 0.3 * quadrado, limites, duracao: 20 };
    const caminho = Calculo.trajetoria(cargas, sonda[0] + 0.7 * quadrado, sonda[1] + 0.9 * quadrado, opcoes);
    if (!(caminho.desvio < 0.01)) throw new Error(`energia mudou ${caminho.desvio}`);
    if (caminho.pontos.length < 10) throw new Error("não andou");
  });
  const queda = Calculo.trajetoria([{ q: -N, x: 0, y: 0 }], 0.1, 0, { raio: () => 0.01, limites: { x0: -0.2, x1: 0.2, y0: -0.2, y1: 0.2 }, duracao: 20 });
  igual(queda.fim, "tocou");
  const ultimo = queda.pontos[queda.pontos.length - 1];
  const esperado = Math.sqrt(2 * Calculo.CARGA_E * Calculo.K * N * (1 / ultimo.x - 10) / Calculo.MASSA_U);
  perto(ultimo.v, esperado, 1e-3);
});
teste("sem cargas não quebra", () => {
  igual([Calculo.campo([], 0, 0), Calculo.potencial([], 0, 0), Calculo.energia([]).total, Calculo.linhasDeCampo([], {}), Calculo.nulos([], palco1, 0.01)], [[0, 0], 0, 0, [], []]);
});

// ---- Corpos carregados
const corpo = (tipo, conta, ...valores) => Corpos.LISTA[tipo][conta](N, ...valores);
teste("anel", () => {
  perto(corpo("anel", "campo", 0.1, 0.07), 345.908);
  perto(corpo("anel", "potencial", 0.1, 0.07), 73.629);
  perto(Corpos.maximoDoAnel(0.1), 0.070711);
  perto(corpo("anel", "campo", 0.1, Corpos.maximoDoAnel(0.1)), 345.931);
});
teste("disco", () => {
  perto(corpo("disco", "campo", 0.1, 0.07), 766.71);
  perto(corpo("disco", "potencial", 0.1, 0.07), 93.588);
});
teste("fio", () => {
  perto(corpo("fio", "campo", 0.2, 0.05), 1607.74);
  perto(corpo("fio", "potencial", 0.2, 0.05), 129.747);
});
teste("esfera", () => {
  [[0.05, 449.38], [0.1, 898.76], [0.2, 224.69]].forEach(([r, e]) => perto(corpo("esfera", "campo", 0.1, r), e));
  [[0, 134.81], [0.05, 123.58], [0.1, 89.876], [0.2, 44.938]].forEach(([r, v]) => perto(corpo("esfera", "potencial", 0.1, r), v));
});
teste("do outro lado, E inverte e V não muda", () => {
  for (const tipo of ["anel", "disco"]) {
    perto(corpo(tipo, "campo", 0.1, -0.07), -corpo(tipo, "campo", 0.1, 0.07));
    perto(corpo(tipo, "potencial", 0.1, -0.07), corpo(tipo, "potencial", 0.1, 0.07));
  }
});
teste("de longe, todo corpo vira carga pontual", () => {
  for (const tipo of Object.keys(Corpos.LISTA)) perto(Corpos.diferencaDaPontual(tipo, N, 0.1, 100), 0, 1e-5);
});
teste("E é a derivada de V, com o sinal trocado", () => {
  for (const [tipo, x] of [["anel", 0.07], ["disco", 0.07], ["fio", 0.05], ["esfera", 0.05], ["esfera", 0.2]]) {
    const h = 1e-6;
    perto((corpo(tipo, "potencial", 0.1, x - h) - corpo(tipo, "potencial", 0.1, x + h)) / (2 * h), corpo(tipo, "campo", 0.1, x), 1e-6);
  }
});

// ---- Relevo
teste("girando o relevo, nenhuma linha de campo vai parar longe demais do palco", () => {
  const vista = Vista.criar();
  Object.assign(vista, { largura: 1046, altura: 560, px: 45, t: 1 });
  const linhas = Array.from({ length: 24 }, (_, n) => Array.from({ length: 700 }, (_, k) => [k * 0.1 * Math.cos(n * Math.PI / 12), k * 0.1 * Math.sin(n * Math.PI / 12)]));
  for (const tomba of [0.35, 0.9, 1.25]) {
    for (let giro = 0; giro < 6.3; giro += 0.05) {
      Object.assign(vista, { giro, tomba });
      const naTela = Desenho.linhasNaTela(linhas, vista, null);
      if (naTela.length < 24) throw new Error(`sumiram linhas com giro ${giro}`);
      for (const { total } of naTela) if (!(total < 20000)) throw new Error(`linha de ${total} px com giro ${giro} e tomba ${tomba}`);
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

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

// ---- Trajetória exata
const L = Lorentz;
const A = Aparelhos;
const proton = { q: L.CARGA, m: L.M_PROTON };
const eletron = { q: -L.CARGA, m: L.M_ELETRON };
const vetor = (valor, esperado, tolerancia) => esperado.forEach((e, k) => perto(valor[k], e, tolerancia));
const cloro = (extra = {}) => A.espectrometro({ ions: Particulas.isotopos("Cl", 1), tensao: 3000, B: 0.5, ...extra });

teste("próton de 1 kV em 0,5 T", () => {
  const v = L.daTensao(1000, proton.q, proton.m);
  perto(v, 437695);
  perto(L.raio(proton.m, v, proton.q, 0.5), 9.13879e-3);
  perto(L.periodo(proton.m, proton.q, 0.5), 131.189e-9);
  perto(1 / L.periodo(proton.m, proton.q, 0.5), 7.62259e6);
});
teste("elétron de 100 V em 1 mT", () => {
  const v = L.daTensao(100, eletron.q, eletron.m);
  perto(v, 5.93097e6);
  perto(L.raio(eletron.m, v, eletron.q, 1e-3), 3.37213e-2);
  perto(L.periodo(eletron.m, eletron.q, 1e-3), 35.7239e-9);
});
teste("hélice do próton: raio, passo e volta", () => {
  const v = [1e6 * Math.sin(Math.PI / 3), 0, 1e6 * Math.cos(Math.PI / 3)];
  const mov = { ...proton, r: [0, 0, 0], v, E: [0, 0, 0], B: [0, 0, 1] };
  const volta = L.periodo(proton.m, proton.q, 1);
  perto(L.raio(proton.m, v[0], proton.q, 1), 9.04103e-3);
  perto(volta, 65.5945e-9);
  const depois = L.em(mov, volta);
  vetor(depois.r, [0, 0, 3.27972e-2], 1e-4);
  const meia = L.em(mov, volta / 2);
  perto(Math.hypot(meia.r[0], meia.r[1]), 2 * 9.04103e-3);
  igual(L.forma(mov), "hélice");
});
teste("cicloide do próton que parte do repouso", () => {
  const mov = { ...proton, r: [0, 0, 0], v: [0, 0, 0], E: [0, 1e4, 0], B: [0, 0, 0.1] };
  const T1 = L.periodo(proton.m, proton.q, 0.1);
  perto(T1, 655.945e-9);
  vetor(L.em(mov, T1).r, [6.55945e-2, 0, 0], 1e-5);
  perto(L.em(mov, T1 / 2).r[1], 2.08794e-2);
  igual(L.forma(mov), "cicloide");
});
teste("trajetória geral do próton e do elétron", () => {
  const p = L.em({ ...proton, r: [0, 0, 0], v: [1e5, 0, 5e4], E: [1000, 2000, -500], B: [0.01, 0.02, 0.05] }, 2e-6);
  vetor(p.r, [0.103571, 0.0290157, 0.203468]);
  vetor(p.v, [40748.4, 82005.6, 124836]);
  const e = L.em({ ...eletron, r: [0, 0, 0], v: [1e6, 0, 1e5], E: [0, 100, 0], B: [0, 0, 0.001] }, 1e-7);
  vetor(e.r, [5.12597e-3, 3.55879e-3, 0.01]);
  vetor(e.v, [374073, -857254, 1e5]);
});
teste("sentidos da força: próton para −y, elétron para +y", () => {
  const forca = quem => L.forcas({ ...quem, E: [0, 0, 0], B: [0, 0, 1] }, [1e5, 0, 0]).total[1];
  igual([Math.sign(forca(proton)), Math.sign(forca(eletron))], [-1, 1]);
});
teste("com B saindo da tela, a positiva gira como o relógio", () => {
  const giro = quem => {
    const mov = { ...quem, r: [0, 0, 0], v: [1e5, 0, 0], E: [0, 0, 0], B: [0, 0, 1] };
    return Math.sign(L.vetorial(mov.v, L.em(mov, L.periodo(quem.m, quem.q, 1) / 8).v)[2]);
  };
  igual([giro(proton), giro(eletron)], [-1, 1]);
});
teste("a força magnética não muda a rapidez", () => {
  const mov = { ...proton, r: [0, 0, 0], v: [3e5, -2e5, 1e5], E: [0, 0, 0], B: [0.3, -0.7, 0.2] };
  for (const t of [1e-10, 3e-8, 1e-6, 5e-5]) perto(L.modulo(L.em(mov, t).v), L.modulo(mov.v), 1e-12);
});
teste("campo elétrico só: parábola", () => {
  const mov = { ...proton, r: [0, 0, 0], v: [1e5, 0, 0], E: [0, 1000, 0], B: [0, 0, 0] };
  perto(L.em(mov, 1e-6).r[1], proton.q * 1000 / proton.m * 1e-12 / 2, 1e-12);
  igual(L.forma(mov), "parábola");
});
teste("a passagem para a forma sem volta não tem salto", () => {
  const mov = { ...proton, r: [0, 0, 0], v: [1e5, 2e4, 0], E: [500, 2000, 100], B: [0.01, 0, 0.05] };
  const t = 1e-4 / (proton.q * L.modulo(mov.B) / proton.m);
  const [a, b] = [L.em(mov, t * 0.999999), L.em(mov, t * 1.000001)];
  const [rapidez, longe] = [L.modulo(a.v), L.modulo(a.r)];
  a.v.forEach((valor, k) => perto(1 + (valor - b.v[k]) / rapidez, 1, 1e-9));
  a.r.forEach((valor, k) => perto(1 + (valor - b.r[k]) / longe, 1, 3e-6));
});
teste("a trajetória obedece à equação do movimento", () => {
  const mov = { ...proton, r: [0, 0, 0], v: [1e5, 2e4, -3e4], E: [500, 2000, 100], B: [0.01, -0.02, 0.05] };
  const [t, h] = [3e-7, 1e-11];
  const [a, meio, b] = [t - h, t, t + h].map(quando => L.em(mov, quando));
  const aceleracao = L.vezes(L.forcas(mov, meio.v).total, 1 / proton.m);
  const escala = L.modulo(aceleracao);
  aceleracao.forEach((valor, k) => perto(1 + ((b.v[k] - a.v[k]) / (2 * h) - valor) / escala, 1, 1e-8));
});
teste("formas: reta, círculo e as exceções", () => {
  const forma = (v, E, B) => L.forma({ ...proton, v, E, B });
  igual([
    forma([1, 0, 0], [0, 0, 0], [0, 0, 0]), forma([0, 0, 1], [0, 0, 0], [0, 0, 1]), forma([1e5, 0, 0], [0, 0, 0], [0, 0, 1]), forma([1e5, 0, 0], [0, 5e4, 0], [0, 0, 0.5]),
    forma([0, 0, 0], [0, 0, 5], [0, 0, 1]), forma([1e5, 0, 0], [0, 0, 5], [0, 0, 1]), forma([1e5, 0, 3], [0, 1, 1], [0, 0, 1]), forma([1e5, 0, 1e5], [0, 1, 0], [0, 0, 1]), forma([1, 0, 0], [5, 0, 0], [0, 0, 0]), forma([0, 0, 0], [0, 0, 0], [0, 0, 1])
  ], ["reta", "reta", "círculo", "reta", "reta", "hélice que estica", "hélice com deriva", "cicloide inclinada", "reta", "parada"]);
});
teste("relatividade: avisa em 0,1c e recusa em 0,3c", () => {
  const { avisa, recusa } = L.relatividade(0.24 * L.LUZ);
  igual([avisa, recusa, L.relatividade(0.05 * L.LUZ).avisa, L.relatividade(0.31 * L.LUZ).recusa], [true, false, false, true]);
  perto(L.relatividade(0.6 * L.LUZ).gama, 1.25, 1e-12);
});

// ---- Aparelhos
teste("espectrômetro: raios da tabela", () => {
  const raios = { C: [5.4633, 5.6871], Ne: [7.0518, null, 7.396], Cl: [9.3264, 9.589], Br: [14.0108, 14.187] };
  for (const [elemento, valores] of Object.entries(raios)) {
    const achados = A.espectrometro({ ions: Particulas.isotopos(elemento, 1), tensao: 3000, B: 0.5 });
    valores.forEach((valor, n) => { if (valor) perto(achados[n].raio * 100, valor); });
  }
});
teste("cloro: 5,25 mm entre os picos, e a chegada é na placa", () => {
  const [leve, pesado] = cloro();
  perto((pesado.chegada - leve.chegada) * 1000, 5.25, 1e-3);
  const fim = leve.em(leve.total);
  perto(fim.r[0], leve.chegada, 1e-9);
  perto(1 + fim.r[1], 1, 1e-9);
});
teste("m/z a partir do lugar na placa", () => {
  const aparelho = { tensao: 3000, B: 0.5 };
  const [leve] = cloro();
  perto(A.mzDe(leve.chegada, aparelho), leve.m / L.DALTON, 1e-9);
  perto(A.lugarDe(leve.m / L.DALTON, aparelho), leve.chegada, 1e-9);
});
teste("massa do íon: átomo menos elétrons", () => perto(Particulas.isotopos("C", 2)[0].m, 12 * L.DALTON - 2 * L.M_ELETRON, 1e-14));
teste("seletor: só passa v = E/B", () => {
  const velocidades = [0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3].map(parte => parte * 2e5);
  const saida = A.seletor({ ...proton, E: 1e5, B: 0.5, velocidades, comprimento: 0.013, vao: 0.004, fenda: 0.0004 });
  igual(saida.map(({ fim }) => fim === "passou"), [false, false, false, true, false, false, false]);
  const certa = saida[3].em(saida[3].total);
  perto(1 + certa.r[1], 1, 1e-9);
  // Mais lenta: vence a força elétrica, para +y.
  igual([Math.sign(saida[1].em(saida[1].total).r[1]), Math.sign(saida[5].em(saida[5].total).r[1])], [1, -1]);
});
teste("cíclotron de prótons", () => {
  const c = A.ciclotron({ ...proton, B: 1.5, R: 0.5, tensao: 50000 });
  perto(c.certa, 22.8678e6);
  perto(c.maxima / L.CARGA / 1e6, 26.9405);
  perto(c.voltas, 269.4, 2e-4);
  perto(c.vMaxima / L.LUZ, 0.24, 2e-3);
  igual(c.fim, "saiu");
  perto(c.feitas, c.voltas, 4e-3);
});
teste("cíclotron: o raio cresce com a raiz do número de passagens", () => {
  const { trechos } = A.ciclotron({ ...proton, B: 1.5, R: 0.5, tensao: 50000 });
  perto(trechos[99].mov.v[0] ** 2 / trechos[24].mov.v[0] ** 2, 4, 1e-9);
});
teste("cíclotron fora do passo ganha menos e freia", () => {
  const c = A.ciclotron({ ...proton, B: 1.5, R: 0.5, tensao: 50000, desvio: 0.01 });
  igual([c.fim, c.maior < 0.2 * c.maxima], ["parou", true]);
});
teste("efeito Hall no cobre e no semicondutor", () => {
  perto(A.hall({ I: 10, B: 1, n: 8.49123e28, espessura: 1e-3, largura: 0.01, sinal: -1 }).V, 0.735053e-6);
  const semi = { I: 1e-3, B: 0.1, n: 1e22, espessura: 5e-4, largura: 0.01 };
  perto(A.hall({ ...semi, sinal: 1 }).V, 0.12483e-3);
  igual(A.hall({ ...semi, sinal: 1 }).lida, -A.hall({ ...semi, sinal: -1 }).lida);
});
teste("Hall: no equilíbrio, as duas forças são iguais", () => {
  const h = A.hall({ I: 1e-3, B: 0.1, n: 1e22, espessura: 5e-4, largura: 0.01, sinal: 1 });
  perto(L.CARGA * h.campo, h.forca, 1e-12);
});
teste("força no fio", () => {
  const caso = { I: 5, comprimento: 0.2, B: 0.3 };
  perto(A.fio({ ...caso, angulo: Math.PI / 2 }), 0.3);
  perto(A.fio({ ...caso, angulo: Math.PI / 6 }), 0.15);
});
teste("espira: momento, torque e energia", () => {
  const espira = { voltas: 50, I: 2, a: 0.08, b: 0.05, B: 0.5, angulo: Math.PI / 6 };
  perto(A.momento(espira), 0.4);
  perto(A.torque(espira, Math.PI / 6), 0.1);
  perto(A.energia(espira, 0), -0.2);
});
teste("sem comutador a espira para alinhada; com ele, dá voltas", () => {
  const espira = { voltas: 50, I: 2, a: 0.08, b: 0.05, B: 0.5, angulo: 1.2 };
  const parada = A.giro(espira, { comutador: false, segundos: 20 });
  const motor = A.giro(espira, { comutador: true, segundos: 20 });
  igual([Math.abs(parada.em(20)) < 0.01, Math.abs(motor.em(20)) > 20], [true, true]);
});
teste("o caminho junta os trechos sem salto", () => {
  const c = A.ciclotron({ ...proton, B: 1.5, R: 0.5, tensao: 50000 });
  for (const n of [1, 2, 37, 200]) {
    const [antes, depois] = [c.em(c.comecos[n] * (1 - 1e-12)), c.em(c.comecos[n] * (1 + 1e-12))];
    antes.r.forEach((valor, k) => perto(1 + valor, 1 + depois.r[k], 1e-9));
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

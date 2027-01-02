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

// ---- Modo 1: fluxo por ângulo sólido
const S = Superficie;
const nC = 1e-9;
const forma = (tipo, tamanho = 1, extra = {}) => ({ tipo, tamanho, altura: 2, a: 0.25, b: 0.2, c: 0.15, ...extra });
const carga = (x, y = 0, z = 0, q = nC, id = "c") => ({ id, q, x, y, z });
const fluxo = (f, ...cargas) => S.resolver(f, S.malha(f), cargas);
const fracao = valor => valor * S.EPS0 / nC;
const FECHADAS = [forma("esfera"), forma("cubo", 2), forma("cilindro"), forma("massinha")];

teste("1 nC dentro de qualquer casca: Φ = 112,941, para fora", () => {
  for (const f of FECHADAS) {
    perto(fluxo(f, carga(0.1, 0.2, -0.1)).total, 112.941, 1e-5);
    perto(fracao(fluxo(f, carga(0.1, 0.2, -0.1)).total), 1, 1e-9);
    perto(fracao(fluxo(f, carga(0, 0, 0, -nC)).total), -1, 1e-9);
  }
});
teste("a massinha extrema continua fechada e não se cruza", () => {
  for (const [a, b, c] of [[0.25, 0.25, 0.25], [0.25, 0, 0], [0, 0.25, 0], [0, 0, 0.25], [0, 0, 0]]) {
    const f = forma("massinha", 1, { a, b, c });
    perto(fracao(fluxo(f, carga(0)).total), 1, 1e-9);
    perto(fracao(fluxo(f, carga(3, 1, 0)).total), 0, 1e-9);
    for (const u of S.direcoes(500)) if (!(S.raio(f, ...u) > 0.2)) throw new Error("raio pequeno demais");
  }
});
teste("esfera: a carga perto da casca, dentro e fora", () => {
  for (const x of [0.5, 0.95, 0.99]) perto(fracao(fluxo(forma("esfera"), carga(x)).total), 1, 1e-9);
  for (const x of [1.05, 1.5]) perto(fracao(fluxo(forma("esfera"), carga(x)).total), 0, 1e-9);
});
teste("cubo: carga no centro, 1/6 em cada face", () => {
  const r = fluxo(forma("cubo", 2), carga(0));
  igual(r.porFace.length, 6);
  for (const cada of r.porFace) perto(cada, 18.8235, 1e-5);
});
teste("cubo: carga em (0,5; 0; 0) e em (1,5; 0; 0)", () => {
  const f = forma("cubo", 2);
  const dentro = fluxo(f, carga(0.5));
  perto(fracao(dentro.porFace[0]), 0.295167, 3e-6);
  perto(fracao(dentro.porFace[1]), 0.099557, 6e-6);
  for (const face of [2, 3, 4, 5]) perto(fracao(dentro.porFace[face]), 0.151319, 4e-6);
  const fora = fluxo(f, carga(1.5));
  perto(fracao(fora.porFace[0]), -0.295167, 3e-6);
  perto(fracao(fora.total), 0, 1e-9);
  igual([dentro.porCarga[0].dentro, fora.porCarga[0].dentro], [true, false]);
});
teste("cubo: as faces têm o nome do lado em que estão", () => {
  const f = forma("cubo", 2);
  [[0.5, 0, 0], [-0.5, 0, 0], [0, 0.5, 0], [0, -0.5, 0], [0, 0, 0.5], [0, 0, -0.5]].forEach((lugar, face) => {
    const { porFace } = fluxo(f, carga(...lugar));
    igual(porFace.indexOf(Math.max(...porFace)), face);
  });
});
teste("cubo: carga no canto, 1/8", () => {
  const f = forma("cubo", 2);
  const r = fluxo(f, carga(1, 1, 1));
  perto(r.total, 14.1176, 1e-5);
  igual(r.porFace.map(cada => Number(fracao(cada).toFixed(9))), [0, 1, 0, 1, 0, 1].map(n => Number((n / 24).toFixed(9))));
  perto(S.somar(r.porPedaco), r.total, 1e-9);
  igual(fluxo(f, carga(-1, 1, -1)).porFace.map(cada => cada > 0), [true, false, false, true, true, false]);
});
teste("cilindro: tampas e lateral", () => {
  const { porFace } = fluxo(forma("cilindro"), carga(0));
  perto(fracao(porFace[0]), 0.146447, 0.002 / 0.146447);
  perto(fracao(porFace[1]), 0.146447, 0.002 / 0.146447);
  perto(fracao(porFace[2]), 0.707107, 0.002 / 0.707107);
  const { porFace: alta } = fluxo(forma("cilindro"), carga(0, 0, 0.8));
  igual(alta[0] > alta[1], true);
});
teste("em cima da casca, o fluxo não é definido", () => {
  for (const [f, x] of [[forma("esfera"), 0.998], [forma("cubo", 2), 1.004], [forma("cilindro"), 0.998]]) {
    const r = fluxo(f, carga(x), carga(0, 0, 0, nC, "d"));
    igual([r.total, r.sobre], [null, ["c"]]);
  }
  igual(fluxo(forma("cubo", 2), carga(1, 1, 0)).total, null);
  igual(fluxo(forma("cubo", 2), carga(0.98)).sobre, []);
});
teste("várias cargas: soma de dentro, e o tamanho não importa", () => {
  const cargas = [carga(0.2, 0, 0, 2 * nC, "a"), carga(-0.3, 0.1, 0, -5 * nC, "b"), carga(3, 0, 0, 7 * nC, "d")];
  for (const f of FECHADAS) {
    const r = fluxo(f, ...cargas);
    perto(fracao(r.total), -3, 1e-9);
    perto(r.dentro / nC, -3, 1e-9);
    igual(r.porCarga.map(cada => cada.dentro), [true, true, false]);
    perto(S.somar(r.porPedaco), r.total, 1e-9);
  }
  perto(fracao(fluxo(forma("esfera", 0.02), carga(0.01)).total), 1, 1e-9);
  igual(fluxo(forma("esfera")).total, 0);
});
teste("dentro e fora pela forma concordam com o ângulo sólido", () => {
  for (const f of FECHADAS) {
    const rede = S.malha(f);
    for (const [x, y, z] of S.direcoes(12)) for (const r of [0.5, 0.9, 1.9]) {
      const { porCarga: [cada] } = S.resolver(f, rede, [carga(x * r, y * r, z * r)]);
      if (S.perto(rede, [x * r, y * r, z * r]).d > 0.02) igual(cada.dentro, S.contem(f, x * r, y * r, z * r));
    }
  }
});
teste("distância à casca", () => {
  const rede = S.malha(forma("cubo", 2));
  perto(S.perto(rede, [1.5, 0.1, 0.2]).d, 0.5, 1e-12);
  perto(S.perto(rede, [2, 2, 1]).d, Math.SQRT2, 1e-12);
  perto(S.perto(rede, [0.25, 0, 0]).d, 0.75, 1e-12);
});
teste("campo: aponta para fora da carga positiva", () => {
  const E = S.campo([carga(0)], 0.1, 0, 0);
  perto(E[0], 898.755, 1e-5);
  igual(E.slice(1), [0, 0]);
  igual(S.campo([carga(0)], 0, 0, 0), null);
});
teste("linhas: saem menos entram dá 12 por nC de dentro", () => {
  const casos = [
    [[carga(0.25, -0.3, -0.1, 2 * nC), carga(1.4, 0.5, 0.9, -nC)], 24],
    [[carga(1.5, -0.2, 0.3, 2 * nC)], 0],
    [[carga(0.4, 0, 0, nC), carga(-0.4, 0, 0, -nC)], 0],
    [[carga(0.4, 0, 0, nC), carga(-2, 0, 0, -nC)], 12],
    [[carga(0.1, 0, 0, -3 * nC), carga(1.8, 0, 0, nC), carga(0, 0.5, 0.1, nC)], -24],
    [[carga(1.6, 0, 0, 2 * nC), carga(-1.6, 0, 0, -nC), carga(0, 0, 0.2, -nC)], -12]
  ];
  for (const [cargas, esperado] of casos) for (const f of FECHADAS) {
    const { saem, entram } = Linhas.travessias(Linhas.tracar(cargas, 1), f);
    igual(saem.length - entram.length, esperado);
  }
});
teste("linhas: no exemplo que abre, saem 24 e entram 0", () => {
  const { forma: f, cargas } = Exemplos[0].estado;
  const { saem, entram } = Linhas.travessias(Linhas.tracar(cargas, f.tamanho), f);
  igual([saem.length, entram.length], [24, 0]);
});

// ---- Modo 2: campo por simetria
const Cm = Camadas;
const corpo = (geometria, camadas, extra = {}) => Cm.resolver({ geometria, pontual: 0, camadas, ...extra });
const volume = (r, n = 0, rho = 1e-6) => ({ tipo: "volume", r, rho, n });
teste("esfera maciça: E e V", () => {
  const r = corpo("esfera", [volume(0.1)]);
  perto(Cm.E(r, 0.05), 1882.35, 1e-5);
  perto(Cm.E(r, 0.1), 3764.7, 1e-5);
  perto(Cm.E(r, 0.1, -1), 3764.7, 1e-5);
  perto(Cm.E(r, 0.2), 941.17, 1e-5);
  igual(Cm.E(r, 0), 0);
  perto(Cm.V(r, 0), 564.7, 1e-4);
  perto(Cm.V(r, 0.1), 376.47, 1e-4);
});
teste("esfera com ρ que cresce", () => {
  const r = corpo("esfera", [volume(0.1, 1)]);
  perto(r.total, 3.14159e-9, 1e-5);
  perto(Cm.E(r, 0.05), 705.88, 1e-5);
  perto(Cm.E(r, 0.1), 2823.52, 1e-5);
  perto(Cm.V(r, 0), 376.47, 1e-4);
});
teste("carga dentro de uma casca condutora", () => {
  const r = corpo("esfera", [{ tipo: "vazio", r: 0.1 }, { tipo: "condutor", r: 0.12, carga: 0 }], { pontual: 2e-9 });
  perto(Cm.E(r, 0.05), 7190.04, 1e-5);
  igual(Cm.E(r, 0.11), 0);
  perto(Cm.E(r, 0.2), 449.38, 1e-5);
  perto(Cm.V(r, 0.11), 149.79, 1e-4);
  perto(Cm.V(r, 0.05), 329.54, 1e-4);
  igual(r.faces.map(face => [face.qual, Number((face.carga * 1e9).toFixed(9))]), [["interna", -2], ["externa", 2]]);
});
teste("cilindro, com referência na face externa", () => {
  const r = corpo("cilindro", [volume(0.02)]);
  perto(Cm.E(r, 0.01), 564.7, 1e-4);
  perto(Cm.E(r, 0.02), 1129.41, 1e-5);
  perto(Cm.E(r, 0.05), 451.76, 1e-4);
  perto(Cm.V(r, 0.02) - Cm.V(r, 0.05), 20.697, 1e-4);
  igual([r.referencia, Math.abs(Cm.V(r, 0.02)) < 1e-9], [0.02, true]);
});
teste("cabo coaxial: campo só entre os condutores", () => {
  const { estado } = Exemplos.find(({ nome }) => nome === "Cabo coaxial");
  const r = Cm.resolver(estado);
  igual([Cm.E(r, 0.001), Cm.E(r, 0.009), Math.abs(Cm.E(r, 0.02)) < 1e-9], [0, 0, true]);
  perto(Cm.E(r, 0.005), 1e-8 / (2 * Math.PI * S.EPS0 * 0.005), 1e-9);
  perto(Cm.V(r, 0.002) - Cm.V(r, 0.008), 1e-8 / (2 * Math.PI * S.EPS0) * Math.log(4), 1e-9);
});
teste("plano, laje e duas placas", () => {
  const plano = corpo("plano", [{ tipo: "casca", r: 0, sigma: 1e-6 }]);
  for (const x of [0.001, 0.05, 2]) perto(Cm.E(plano, x), 56470.5, 1e-5);
  const laje = corpo("plano", [volume(0.02)]);
  perto(Cm.E(laje, 0.01), 1129.41, 1e-5);
  for (const x of [0.02, 0.3]) perto(Cm.E(laje, x), 2258.82, 1e-5);
  const duas = Cm.resolver({ geometria: "placas", sigma1: 1e-6, sigma2: -1e-6, distancia: 0.04 });
  perto(Cm.E(duas, 0), 112941, 1e-5);
  igual([Cm.E(duas, -0.05), Cm.E(duas, 0.05)], [0, 0]);
  perto(Cm.V(duas, -0.02) - Cm.V(duas, 0.02), 112941 * 0.04, 1e-5);
  perto(Cm.V(duas, -0.3), Cm.V(duas, -0.02), 1e-12);
});
teste("n = −1: E constante dentro, sem erro em r = 0", () => {
  const r = corpo("esfera", [volume(0.1, -1)]);
  perto(Cm.E(r, 0.02), Cm.E(r, 0.09), 1e-12);
  igual([Number.isFinite(Cm.E(r, 0)), Number.isFinite(Cm.V(r, 0))], [true, true]);
  perto(r.total, 2 * Math.PI * 1e-6 * 0.1 ** 3, 1e-9);
});
teste("V é contínuo e E = −dV/dr em qualquer empilhamento", () => {
  const camadas = [volume(0.02, 2), { tipo: "casca", r: 0.03, sigma: -2e-7 }, { tipo: "condutor", r: 0.05, carga: 1e-9 }, volume(0.08, 4, -3e-6)];
  for (const geometria of ["esfera", "cilindro", "plano"]) {
    const r = corpo(geometria, camadas);
    const alto = Math.max(...[0.001, 0.02, 0.05, 0.08].map(x => Math.abs(Cm.V(r, x))), 1);
    for (const t of r.trechos.slice(1)) {
      const antes = r.trechos[r.trechos.indexOf(t) - 1];
      if (Math.abs(antes.V(t.de) - t.V(t.de)) > 1e-10 * alto) throw new Error(`salto de V em ${t.de}, ${geometria}`);
    }
    for (const x of [0.01, 0.025, 0.04, 0.07, 0.2]) {
      const h = 1e-6;
      const pelaDerivada = -(Cm.V(r, x + h) - Cm.V(r, x - h)) / (2 * h);
      if (Math.abs(pelaDerivada - Cm.E(r, x)) > 1e-3 * (Math.abs(Cm.E(r, x)) + 1)) throw new Error(`E e V não combinam em ${x}, ${geometria}`);
    }
    // Em cada superfície com carga, E salta σ/ε₀. Aqui a casca encosta no metal, e as duas cargas contam juntas.
    for (const x of r.raios) {
      const sigma = r.faces.filter(face => face.r === x).reduce((soma, face) => soma + face.sigma, 0);
      const [de, ate] = [Cm.E(r, x, -1), Cm.E(r, x, 1)];
      if (Math.abs(ate - de - sigma / S.EPS0) > 1e-9 * (Math.abs(de) + Math.abs(ate) + 1)) throw new Error(`o salto de E em ${x} não é σ/ε₀, ${geometria}`);
    }
  }
});
teste("condutor maciço: tudo na face de fora", () => {
  const r = corpo("esfera", [{ tipo: "condutor", r: 0.1, carga: 3e-9 }]);
  igual(r.faces.map(face => face.qual), ["externa"]);
  igual(Cm.E(r, 0.05), 0);
  perto(Cm.V(r, 0), S.K * 3e-9 / 0.1, 1e-9);
});
teste("recusas do modo 2", () => {
  igual(/terminar depois/.test(corpo("esfera", [volume(0.1), volume(0.05)]).erro), true);
  igual(/espaço/.test(corpo("esfera", [{ tipo: "condutor", r: 0.1, carga: 0 }], { pontual: 1e-9 }).erro), true);
  igual(/até 4/.test(corpo("esfera", [1, 2, 3, 4, 5].map(n => volume(n / 10))).erro), true);
});
teste("todos os exemplos têm resultado", () => {
  igual(Exemplos.map(({ modo, estado }) => (modo === "superficie" ? S.resolver(estado.forma, S.malha(estado.forma), estado.cargas).sobre.length === 0 : !Cm.resolver(estado).erro)), Exemplos.map(() => true));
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

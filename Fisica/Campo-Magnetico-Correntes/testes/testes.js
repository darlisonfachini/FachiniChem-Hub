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

const objeto = (tipo, extra) => ({ tipo, c: [0, 0, 0], eixo: [0, 0, 1], ...extra });
const B = (o, ...p) => Calculo.campoDe(o)(p);
const modulo = v => Math.hypot(...v);
const FIO = objeto("fio", { I: 10, L: 0.2, infinito: false });
const ESPIRA = objeto("espira", { I: 5, R: 0.1 });
const SOLENOIDE = objeto("solenoide", { I: 2, N: 200, L: 0.4, R: 0.02 });
const HELMHOLTZ = objeto("helmholtz", { I: 1, N: 100, R: 0.1 });

teste("fio infinito e fio de 20 cm", () => {
  perto(modulo(B({ ...FIO, infinito: true }, 0.05, 0, 0)), 40e-6);
  perto(modulo(B(FIO, 0.05, 0, 0)), 35.7771e-6);
  perto(modulo(B(FIO, 0.05, 0, 0.08)), 26.6982e-6);
});
teste("espira de 10 cm, 5 A", () => {
  perto(B(ESPIRA, 0, 0, 0)[2], 31.4159e-6);
  perto(B(ESPIRA, 0, 0, 0.1)[2], 11.1072e-6);
  const a = B(ESPIRA, 0.05, 0, 0.05);
  perto(a[0], 8.08445e-6); perto(a[2], 21.7292e-6);
  const b = B(ESPIRA, 0.15, 0, 0.02);
  perto(b[0], 4.80602e-6); perto(b[2], -6.989e-6);
});
teste("espira quadrada", () => perto(modulo(B(objeto("quadrada", { I: 5, lado: 0.2 }), 0, 0, 0)), 28.2843e-6));
teste("solenoide de 200 voltas", () => {
  perto(B(SOLENOIDE, 0, 0, 0)[2], 1.2504e-3);
  perto(Calculo.solenoideIdeal(SOLENOIDE), 1.25664e-3);
  const b = B(SOLENOIDE, 0.01, 0, 0.1);
  perto(b[0], 1.12238e-6); perto(b[2], 1.24322e-3);
});
teste("bobinas de Helmholtz", () => {
  perto(B(HELMHOLTZ, 0, 0, 0)[2], 0.899176e-3);
  perto(B(HELMHOLTZ, 0, 0, 0.02)[2], 0.897591e-3);
  perto(modulo(B(HELMHOLTZ, 0.03, 0, 0)), 0.895766e-3);
  perto(modulo(B({ ...HELMHOLTZ, contrario: true }, 0, 0, 0)), 0, 1e-15);
});
teste("toroide: o ideal, e a soma das voltas perto dele", () => {
  const o = objeto("toroide", { I: 2, N: 500, R: 0.1, r: 0.02 });
  perto(Calculo.toroideIdeal(o, 0.1), 2e-3);
  perto(modulo(B(o, 0.1 * Math.cos(0.003), 0.1 * Math.sin(0.003), 0)), 2e-3, 2e-3);
  igual(modulo(B(o, 0, 0, 0)) < 1e-8, true);
});
teste("dois fios em x = ±4 cm", () => {
  const fio = (x, I) => objeto("fio", { c: [x, 0, 0], I, L: 1, infinito: true });
  const total = I2 => modulo(Calculo.somaDeCampos([fio(-0.04, 10), fio(0.04, I2)].map(Calculo.campoDe))([0, 0.03, 0]));
  perto(total(-10), 64e-6); perto(total(10), 48e-6);
});
teste("sentidos: fio e espira", () => {
  const b = B({ ...FIO, infinito: true }, 0.05, 0, 0);
  igual([Math.abs(b[0]) < 1e-15, b[1] > 0, Math.abs(b[2]) < 1e-15], [true, true, true]);
  igual([B(FIO, 0.05, 0, 0)[1] > 0, B(ESPIRA, 0, 0, 0)[2] > 0, B(ESPIRA, 0.2, 0, 0)[2] < 0], [true, true, true]);
  igual(B(objeto("quadrada", { I: 5, lado: 0.2 }), 0, 0, 0)[2] > 0, true);
});
teste("girar o objeto gira o campo", () => {
  const b = B({ ...SOLENOIDE, eixo: [1, 0, 0], c: [1, 2, 3] }, 1.1, 2, 3.01);
  perto(b[0], 1.24322e-3); perto(b[2], 1.12238e-6); perto(b[1], 0, 1e-12);
  for (const eixo of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [1, 2, 3]]) {
    const [u, v, w] = Calculo.base(eixo);
    Vetores.vetorial(u, v).forEach((valor, k) => perto(valor, w[k], 1e-12));
  }
});
teste("a tabela rápida acompanha a soma exata", () => {
  const rapido = Calculo.campoRapido(SOLENOIDE);
  for (const p of [[0, 0, 0], [0.01, 0, 0.1], [0.005, 0.003, -0.19], [0.05, 0, 0.1], [0.1, 0.2, 0.3], [0, 0.03, -0.25]]) {
    const [a, b] = [rapido(p), B(SOLENOIDE, ...p)];
    perto(modulo(a.map((valor, k) => valor - b[k])) / modulo(b), 0, 0.03);
  }
});
teste("trecho uniforme até 1%", () => {
  const trecho = Calculo.trechoUniforme(SOLENOIDE);
  perto(B(SOLENOIDE, 0, 0, trecho / 2)[2] / B(SOLENOIDE, 0, 0, 0)[2], 0.99, 1e-6);
  perto(trecho, 0.23, 0.03);
});
teste("divergência nula e campo contínuo perto do eixo", () => {
  const h = 1e-5;
  const div = p => [0, 1, 2].reduce((total, k) => total + (B(ESPIRA, ...p.map((x, n) => x + (n === k ? h : 0)))[k] - B(ESPIRA, ...p.map((x, n) => x - (n === k ? h : 0)))[k]) / (2 * h), 0);
  perto(div([0.03, 0.02, 0.04]), 0, 1e-9);
  perto(B(ESPIRA, 0.99e-5, 0, 0.05)[0] / 0.99e-5, B(ESPIRA, 1.01e-5, 0, 0.05)[0] / 1.01e-5, 1e-4);
});
teste("distância até o metal", () => {
  perto(Calculo.ateOMetal(ESPIRA)([0.1, 0, 0.03]), 0.03);
  perto(Calculo.ateOMetal(objeto("quadrada", { lado: 0.2 }))([0.05, 0, 0]), 0.05);
  perto(Calculo.ateOMetal(objeto("quadrada", { lado: 0.2 }))([0.13, 0.14, 0]), 0.05);
  perto(Calculo.ateOMetal(objeto("quadrada", { lado: 0.2 }))([0.13, 0.02, 0]), 0.03);
});

const redonda = (raio, x = 0, y = 0) => Array.from({ length: 8 }, (_, n) => [x + raio * Math.cos(Math.PI * n / 4), y + raio * Math.sin(Math.PI * n / 4)]);
const soma = (fios, pontos, reta = false) => Ampere.circular(fios, Ampere.poligono(pontos, reta), 1e-4);
teste("circulação em volta de 10 A, em qualquer curva", () => {
  const fio = [{ x: 0.01, y: -0.02, I: 10, R: 0 }];
  const amassada = redonda(0.1).map(([x, y], n) => [x * (n % 2 ? 0.4 : 1.5), y * (n % 3 ? 1 : 0.6)]);
  for (const [pontos, reta] of [[redonda(0.1), false], [redonda(0.1), true], [amassada, false], [amassada, true]]) {
    const r = soma(fio, pontos, reta);
    perto(r.soma, 12.5663706127e-6, 1e-9);
    perto(r.dentro, 10);
  }
  perto(soma([{ x: 0.5, y: 0, I: 10, R: 0 }], redonda(0.1)).soma, 0, 1e-18);
});
teste("fio grosso de 2 mm, 10 A", () => {
  const fio = { x: 0, y: 0, I: 10, R: 0.002 };
  perto(Math.hypot(...Ampere.campoDoFio(fio, 0.001, 0)), 0.5e-3);
  perto(Math.hypot(...Ampere.campoDoFio(fio, 0, 0.002)), 1e-3);
  igual(Ampere.filamentos(fio).length, 200);
  perto(Ampere.filamentos(fio).reduce((total, { I }) => total + I, 0), 10);
  // Um círculo de meio raio pega um quarto da corrente; com 200 fios finos, é aproximado.
  const r = soma([fio], redonda(0.001));
  perto(r.dentro, 2.5, 0.05); perto(r.soma, Calculo.MU0 * r.dentro, 1e-9);
});
teste("sentidos do corte: corrente que sai gira anti-horário", () => {
  const [bx, by] = Ampere.campo([{ x: 0, y: 0, I: 5, R: 0 }], 0.05, 0);
  igual([Math.abs(bx) < 1e-18, by > 0], [true, true]);
});
teste("força entre dois fios", () => {
  perto(Calculo.forcaEntreFios(10, 10, 0.05), 0.4e-3);
  perto(Calculo.forcaEntreFios(1, 1, 1), 2e-7);
  igual(Calculo.forcaEntreFios(3, -3, 1) < 0, true);
});
teste("RMN de 500 MHz", () => {
  perto(500e6 / Calculo.GAMA, 11.7433); perto(500e6 / Calculo.GAMA / Calculo.MU0, 9.34502e6);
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

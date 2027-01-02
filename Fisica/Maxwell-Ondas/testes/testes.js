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

// ---- As quatro equações
teste("a velocidade da luz sai de μ₀ e ε₀", () => perto(Calculo.C, 299792458, 1e-9));
teste("1 nC dentro da casca", () => perto(Calculo.fluxoE(1e-9), 112.941));
teste("Faraday no disco de 10 cm, dentro, na borda e fora", () => {
  perto(Math.abs(Calculo.faraday(0.05, 0.1, 2)), 0.05);
  perto(Math.abs(Calculo.faraday(0.1, 0.1, 2)), 0.1);
  perto(Math.abs(Calculo.faraday(0.2, 0.1, 2)), 0.05);
  igual(Calculo.faraday(0, 0.1, 2) === 0, true);
});
teste("sentido: com B em +z crescendo, E gira no horário", () => igual([2, -2].map(taxa => Math.sign(Calculo.faraday(0.05, 0.1, taxa))), [-1, 1]));
teste("cortar o ímã nunca deixa um polo sozinho", () => {
  for (const partes of [1, 2, 4, 8]) for (let k = 0; k < 40; k++) {
    let [sai, entra] = [0, 0];
    for (const linha of Ima.linhas(partes)) {
      const conta = Calculo.travessias(linha, [Math.sin(k * 7.1) * 1.1, Math.cos(k * 3.7) * 0.6], 0.15 + 0.02 * k);
      sai += conta.sai;
      entra += conta.entra;
    }
    igual(sai, entra);
  }
});

// ---- Corrente de deslocamento
teste("2 A em placas de 5 cm: a subida de E e o campo B", () => {
  perto(Calculo.subidaDeE(2, 0.05), 2.87602e13);
  [[0.025, 4e-6], [0.05, 8e-6], [0.1, 4e-6]].forEach(([r, B]) => perto(Calculo.campoB(2, r, 0.05), B));
  perto(Calculo.furos(2, "placas", 0.025, 0.05).deslocamento, 0.5);
});
teste("circuito RC", () => {
  const dados = { V: 100, Rf: 1e6, R: 0.05, d: 1e-3 };
  perto(Calculo.capacidade(0.05, 1e-3), 69.5406e-12);
  const { tau, I } = Calculo.circuito(dados, 0);
  perto(tau, 69.5406e-6);
  perto(I, 100e-6);
  perto(Calculo.circuito(dados, tau).I, 36.7879e-6);
});
teste("a soma é a mesma em qualquer saco", () => {
  for (const fundo of ["fio", "placas"]) for (const r of [0.001, 0.02, 0.05, 0.08]) {
    const { corrente, deslocamento } = Calculo.furos(2, fundo, r, 0.05);
    perto(corrente + deslocamento, 2, 1e-12);
  }
});
teste("a corrente de deslocamento é ε₀ dΦ/dt", () => perto(Calculo.EPS0 * Calculo.subidaDeE(2, 0.05) * Math.PI * 0.025 ** 2, 0.5));

// ---- Luz
teste("luz do Sol, 1000 W/m²", () => {
  const E0 = Calculo.campoDe(1000);
  perto(E0, 868.021);
  perto(E0 / Calculo.C, 2.89541e-6);
  perto(Calculo.pressao(1000), 3.33564e-6);
  perto(Calculo.pressao(1000, true), 6.67128e-6);
  perto(Calculo.intensidade(E0), 1000, 1e-12);
  perto(Calculo.intensidade(E0, 2), 2000, 1e-12);
});
teste("ponteiro laser de 5 mW", () => {
  const I = 5e-3 / Calculo.areaDe(1e-3);
  const f = Calculo.C / 532e-9;
  perto(I, 6366.20);
  perto(Calculo.campoDe(I), 2190.13);
  perto(Calculo.fotonsPorSegundo(5e-3, f), 1.33908e16);
  perto(Calculo.fotonEmEv(f), 2.33053);
  perto(5e-3 / Calculo.C, 16.6782e-12);
});
teste("RMN, raios X e água", () => {
  perto(Calculo.C / 500e6, 0.599585);
  perto(Calculo.fotonEmEv(500e6), 2.06783e-6);
  perto(Calculo.fotonEmEv(Calculo.C / 1.5406e-10), 8047.79);
  const { v, lambda } = Calculo.noVidro(1.33, Calculo.C / 589e-9);
  perto(v, 225407863);
  perto(lambda, 442.857e-9);
});
teste("vela solar", () => perto(Calculo.pressao(1361, true) * 100, 0.907961e-3));
teste("polarizadores", () => {
  igual(Trem.malus([0, 90]), 0);
  perto(Trem.malus([0, 45, 90]), 0.125);
  perto(Trem.malus([0, 30, 60, 90]), 0.210938);
  perto(Trem.malus([0, 60]), 0.125);
  perto(Trem.malus([37]), 0.5);
  perto(Trem.malus([60], false, 0), 0.25);
  igual(Trem.malus([90], false, 0), 0);
});

// ---- O trem de peças
const K = 2 * Math.PI / 3;
const trem = extras => Trem.montar({ tipo: "reta", angulo: 0, natural: false, pecas: [], k: K, fim: 12, ...extras });
teste("sentido: E em +y e B em +z levam a onda para +x", () => {
  const { E, B } = Trem.campo(trem(), 0, 0);
  igual(E.map(v => Math.round(v)), [1, 0]);
  igual(B.map(v => Math.round(v)), [0, 1]);
  igual(Vetores.vetorial([0, ...E], [0, ...B])[0] > 0, true);
});
teste("na onda que anda, E e B estão em fase, em qualquer polarização", () => {
  for (const tipo of ["reta", "circular", "eliptica"]) for (let x = 0; x < 12; x += 0.37) {
    const { E, B } = Trem.campo(trem({ tipo, angulo: 25 }), x, 1.3);
    perto(Math.hypot(...E), Math.hypot(...B), 1e-12);
    perto(E[0] * B[0] + E[1] * B[1], 0, 1e-12);
    igual(E[0] * B[1] - E[1] * B[0] >= 0, true);
  }
});
teste("a crista anda para +x", () => perto(Trem.campo(trem(), 0.5, K * 0.5).E[0], 1, 1e-12));
teste("vidro: a onda encurta, e a energia passa", () => {
  const dentro = trem({ pecas: [{ tipo: "vidro", x: 3, largo: 4, n: 1.5 }] });
  perto(Trem.campo(dentro, 3 + 2, 0).E[0], 1 / Math.sqrt(1.5), 1e-9); // 3 é uma crista; mais um comprimento de onda no vidro, 3/1,5
  igual(dentro.trechos.map(({ I }) => Number(I.toFixed(9))), [1, 1, 1]);
});
teste("espelho: nó de E, máximo de B e a fórmula da onda parada", () => {
  const parada = trem({ pecas: [{ tipo: "espelho", x: 9 }] });
  for (const wt of [0, 0.7, 2]) perto(Trem.campo(parada, 9, wt).E[0], 0, 1e-12);
  perto(Math.abs(Trem.campo(parada, 9, 0).B[1]), 2, 1e-12);
  for (const wt of [0.4, 1.9]) for (const x of [-0.4, -1.1, -5]) {
    // A fase do começo da onda é outra: a fórmula vale com ωt deslocado de meia volta.
    const { E, B } = Trem.campo(parada, 9 + x, wt);
    const conta = Calculo.parada(1, K, x, wt + Math.PI);
    perto(E[0], conta.E, 1e-9);
    perto(B[1] / Calculo.C, conta.B, 1e-9);
  }
  igual(Trem.campo(parada, 10, 0), null);
});
teste("espelho depois de um polarizador: a volta passa pelo disco", () => {
  const { trechos } = trem({ natural: true, pecas: [{ tipo: "pol", x: 4, angulo: 30 }, { tipo: "espelho", x: 9 }] });
  perto(Math.hypot(trechos[0].volta[0][0], trechos[0].volta[1][0]), Math.sqrt(0.5), 1e-12);
});
teste("dois cruzados são achados; com um no meio, não", () => {
  const pol = (x, angulo) => ({ tipo: "pol", x, angulo });
  igual(Boolean(Trem.cruzados([pol(8, 90), pol(2, 0)])), true);
  igual(Trem.cruzados([pol(8, 90), pol(2, 0), pol(5, 45)]), null);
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

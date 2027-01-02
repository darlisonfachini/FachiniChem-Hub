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

// ---- Ímã e bobina
const { PI } = Math;
const BOBINA = { mu: 1, N: 100, a: 0.02, R: 10 };
const recusa = texto => {
  try {
    Expressao.ler(texto);
  } catch (erro) {
    return erro.message;
  }
  throw new Error(`devia recusar “${texto}”`);
};
const menorQue = (a, b) => { if (!(a < b)) throw new Error(`${a} devia ser menor que ${b}`); };
const mesmos = (valores, esperados, tolerancia) => valores.forEach((valor, n) => perto(valor, esperados[n], tolerancia));

teste("ímã no centro e a 5 cm: fluxo", () => mesmos([Calculo.fluxoIma(1, 0.02, 0), 100 * Calculo.fluxoIma(1, 0.02, 0), Calculo.fluxoIma(1, 0.02, 0.05)], [31.4159e-6, 3.14159e-3, 1.60932e-6]));
teste("ímã a 1 m/s: pico de 0,134876 V a metade do raio", () => {
  const tensoes = Array.from({ length: 4001 }, (_, n) => -0.04 + n * 1e-5).map(z => [Math.abs(Calculo.ima(BOBINA, z, 1).tensao), z]);
  const [pico, lugar] = tensoes.reduce((a, b) => (b[0] > a[0] ? b : a));
  perto(pico, 0.134876);
  perto(Math.abs(lugar), 0.01, 2e-3);
});
teste("sentidos do ímã: chegando por baixo, saindo por cima, polo virado", () => {
  const chega = Calculo.ima(BOBINA, -0.03, 1);
  igual([chega.fluxo > 0, chega.varia > 0, chega.tensao < 0, chega.corrente < 0, chega.forca < 0], [true, true, true, true, true]);
  const sai = Calculo.ima(BOBINA, 0.03, 1);
  igual([sai.tensao > 0, sai.forca < 0], [true, true]);
  const virado = Calculo.ima({ ...BOBINA, mu: -1 }, -0.03, 1);
  igual([virado.fluxo < 0, virado.tensao > 0, virado.forca < 0], [true, true, true]);
});
teste("ímã: a derivada escrita bate com a diferença, e a energia fecha", () => {
  for (const z of [-0.07, -0.01, 0.004, 0.05]) {
    const h = 1e-6;
    perto(Calculo.inclinacaoIma(1, 0.02, z), (Calculo.fluxoIma(1, 0.02, z + h) - Calculo.fluxoIma(1, 0.02, z - h)) / (2 * h), 1e-6);
    const { forca, tensao, corrente } = Calculo.ima(BOBINA, z, 0.7);
    perto(-forca * 0.7, tensao * corrente, 1e-9);
  }
});
teste("a carga não depende da pressa", () => {
  const passeio = tempo => {
    const passos = 20000;
    let carga = 0;
    for (let n = 0; n < passos; n++) carga += Calculo.ima(BOBINA, -0.1 + 0.1 * (n + 0.5) / passos, 0.1 / tempo).corrente * tempo / passos;
    return carga;
  };
  mesmos([passeio(0.1), passeio(3)], [Calculo.cargaIma(BOBINA, -0.1, 0), Calculo.cargaIma(BOBINA, -0.1, 0)], 1e-6);
});
teste("parado, a tensão é zero", () => igual(Math.abs(Calculo.ima(BOBINA, 0.01, 0).tensao), 0));

// ---- Barra em trilhos
const BARRA = { B: 0.5, L: 0.2, R: 0.1, m: 0.05, F: 0.2, v0: 3 };
teste("barra a 3 m/s: tensão, corrente, força e potência", () => {
  const { tensao, corrente, forca, potencia } = Calculo.barra(BARRA, 3);
  mesmos([tensao, corrente, forca, potencia], [-0.3, -3, -0.3, 0.9]);
});
teste("a força na barra é sempre contra o movimento", () => {
  for (const B of [0.5, -0.5]) for (const v of [2, -2]) igual(Math.sign(Calculo.barra({ ...BARRA, B }, v).forca), -Math.sign(v));
});
teste("barra puxada: velocidade limite, tempo e v(1 s)", () => {
  const { tau, vLimite } = Calculo.limites(BARRA);
  mesmos([vLimite, tau, Calculo.corridaDaBarra(BARRA, "puxada", 1).v], [2, 0.5, 1.72933]);
});
teste("barra empurrada: v(0,5 s) e 1,5 m ao todo", () => {
  mesmos([Calculo.corridaDaBarra(BARRA, "empurrao", 0.5).v, Calculo.limites(BARRA).alcance, Calculo.corridaDaBarra(BARRA, "empurrao", 100).x], [1.10364, 1.5, 1.5]);
});
teste("barra: o balanço de energia fecha nos três jeitos", () => {
  for (const modo of ["constante", "puxada", "empurrao"]) for (const t of [0, 0.01, 0.4, 3]) {
    const { trabalho, calor, movimento } = Calculo.corridaDaBarra(BARRA, modo, t);
    perto(calor + movimento, trabalho || 0, 1e-9);
  }
  const semCampo = Calculo.corridaDaBarra({ ...BARRA, B: 0 }, "puxada", 2);
  mesmos([semCampo.v, semCampo.x, semCampo.calor], [8, 8, 0]);
});

// ---- Gerador
const GERADOR = { N: 200, A: 0.01, B: 0.2, f: 60, R: 100 };
teste("gerador: pico, eficaz, potência média e torque máximo", () => {
  const n = 1200;
  const lista = Array.from({ length: n }, (_, k) => Calculo.gerador(GERADOR, k / n / 60));
  const media = qual => lista.reduce((total, cada) => total + qual(cada), 0) / n;
  mesmos([Calculo.picoDoGerador(GERADOR), Math.sqrt(media(({ tensao }) => tensao ** 2)), media(({ potencia }) => potencia), Math.max(...lista.map(({ torque }) => torque))], [150.796, 106.629, 113.698, 0.603186]);
});
teste("gerador: ε = −N·dΦ/dt, e o anel cortado não troca de sinal", () => {
  const [t, h] = [0.0031, 1e-7];
  perto(Calculo.gerador(GERADOR, t).tensao, -200 * (Calculo.gerador(GERADOR, t + h).fluxo - Calculo.gerador(GERADOR, t - h).fluxo) / (2 * h), 1e-6);
  for (let k = 0; k < 20; k++) igual(Calculo.gerador({ ...GERADOR, cortado: true }, k / 1000).tensao >= 0, true);
});
teste("gerador: a potência elétrica vem do torque", () => {
  const { potencia, torque } = Calculo.gerador(GERADOR, 0.0023);
  perto(torque * 2 * PI * 60, potencia, 1e-9);
});

// ---- Fluxo escrito
teste("Φ = 0,02 sen(100t) e^(−10t), N = 50, em 10 ms: −41,2746 V", () => {
  for (const texto of ["0,02 sen(100 t) e^(-10 t)", "0.02*sin(100*t)*exp(−10t)", "0,02 sen 100t e^(-10t)", "0,02sen(100t)e^{-10t}"]) {
    const no = Expressao.ler(texto);
    const dele = Expressao.derivada(no);
    perto(-50 * Expressao.valor(dele, 0.01), -41.2746);
    igual(Expressao.confere(no, dele, 0, 0.3), true);
  }
});
teste("deriva todas as funções", () => {
  for (const texto of ["t^3 - 2t + 1", "tan(t/3)", "ln(1+t^2)", "raiz(t+1)", "abs(cos(5t))", "2^t", "t^t", "1/(1+t)", "(t+1)/(t^2+2)", "π t sen(π t)", "exp(sen(t))^2", "-t^2", "e^-t"]) {
    const no = Expressao.ler(texto);
    if (!Expressao.confere(no, Expressao.derivada(no), 0.01, 1.03)) throw new Error(texto);
  }
});
teste("a ordem das operações", () => mesmos(["-2^2", "2^3^2", "1 - 2 - 3", "8/2/2", "2 + 3 4", "2t^2", "-t^2 + 1"].map(texto => Expressao.valor(Expressao.ler(texto), 3)), [-4, 512, -4, 2, 14, 18, -8], 1e-12));
teste("a derivada sai simples", () => {
  const de = texto => Expressao.escrever(Expressao.derivada(Expressao.ler(texto)));
  igual(["3t", "5", "t^2", "0,02 sen(100 t)", "e^(-10 t)"].map(de), ["3", "0", "2 t", "2 cos(100 t)", "−10 e^(−10 t)"]);
});
teste("recusa expressões erradas, com motivo", () => {
  for (const texto of ["", "2 +", "sen()", "(t", "t)", "x + 1", "t & 2", "alert(1)", "sen", "* 3", "constructor"]) igual(recusa(texto).length > 5, true);
});

// ---- Duas bobinas
teste("indutância própria: solenoide comprido e curto", () => {
  mesmos([Calculo.propria(500, 0.01, 0.2), Calculo.propriaIdeal(500, 0.01, 0.2), Calculo.energia(Calculo.propria(500, 0.01, 0.2), 2)], [0.473152e-3, 0.493480e-3, 0.946305e-3]);
  mesmos([Calculo.propria(100, 0.05, 0.05), Calculo.propriaIdeal(100, 0.05, 0.05)], [1.03732e-3, 1.97392e-3]);
});
teste("indutância própria: sem salto entre as duas contas, e perto da ideal", () => {
  perto(Calculo.propria(100, 0.99e-4, 1) / 0.99 ** 2, Calculo.propria(100, 1.01e-4, 1) / 1.01 ** 2, 1e-5);
});
teste("mútua de espiras de 10 e 5 cm", () => mesmos([0, 0.05, 0.2].map(d => Calculo.mutua(0.1, 0.05, d)), [54.8618e-9, 34.9366e-9, 4.17381e-9]));
teste("mútua de duas bobinas, e a tensão com 50 A/s", () => {
  const M = 100 * 200 * Calculo.mutua(0.05, 0.03, 0.04);
  mesmos([M, M * 50], [0.307442e-3, 15.3721e-3]);
  perto(Calculo.mutua(0.03, 0.05, 0.04), Calculo.mutua(0.05, 0.03, 0.04), 1e-12);
});
teste("mútua de longe cai com o cubo da distância", () => perto(Calculo.mutua(0.01, 0.01, 1), Calculo.MU0 * PI * 1e-8 / 2, 1e-3));

// ---- Sinal de RMN
teste("¹H a 11,7433 T e a largura com T₂ = 0,1 s", () => mesmos([Calculo.larmor(11.7433), Calculo.largura(0.1)], [500e6, 3.18310], 1e-5));
teste("FID e espectro: começo, queda e meia altura", () => {
  const nucleos = [{ dv: 30, peso: 1 }, { dv: -50, peso: 0.5 }];
  mesmos([Calculo.fid(nucleos, 0.1, 0), Calculo.fid([{ dv: 0, peso: 1 }], 0.1, 0.1)], [1.5, Math.exp(-1)]);
  perto(Calculo.espectro([{ dv: 30, peso: 1 }], 0.1, 30 + Calculo.largura(0.1) / 2), 0.5, 1e-9);
  menorQue(Calculo.espectro(nucleos, 0.1, 0), 0.05);
});

teste("mútua com o comprimento contado: igual à das espiras quando as bobinas são curtas, e recíproca", () => {
  perto(Calculo.mutuaMedia(0.05, 1e-5, 0.03, 1e-5, 0.04), Calculo.mutua(0.05, 0.03, 0.04), 1e-6);
  perto(Calculo.mutuaMedia(0.05, 0.02, 0.03, 0.04, 0.1), Calculo.mutuaMedia(0.03, 0.04, 0.05, 0.02, 0.1), 1e-9);
});
teste("fonte: a variação é a derivada da corrente, nas três formas", () => {
  for (const fonte of ["seno", "degrau", "rampa"]) {
    const dados = { fonte, I0: 2, f: 50, tempo: 0.02 };
    for (const t of [0.003, 0.011, 0.017]) perto(Calculo.fonte(dados, t).varia, (Calculo.fonte(dados, t + 1e-7).i - Calculo.fonte(dados, t - 1e-7).i) / 2e-7, 1e-5);
  }
  igual([Calculo.fonte({ fonte: "rampa", I0: 1, tempo: 0.02 }, 0.01).varia, Calculo.fonte({ fonte: "degrau", I0: 1, tempo: 0.02 }, 0.03)], [50, { i: 1, varia: 0 }]);
});

// ---- Fluxo escrito ou desenhado, no intervalo
const estudo = (texto, fim, N = 1) => {
  const no = Expressao.ler(texto);
  const dele = Expressao.derivada(no);
  return Curva.estudar({ fluxo: t => Expressao.valor(no, t), varia: t => Expressao.valor(dele, t), N, fim });
};
teste("curva lisa não tem salto, mesmo bem inclinada", () => {
  igual(estudo("0,02 sen(100 t) e^(-10 t)", 0.2).saltos, []);
  igual(estudo("1/(1 + e^(-(t - 0,5)*5000))", 1).saltos, []);
  igual(estudo("abs(t - 0,5)", 1).saltos, []);
});
teste("acha os saltos", () => {
  const degrau = estudo("abs(t - 0,3)/(t - 0,3)", 1).saltos;
  igual(degrau.length, 1);
  perto(degrau[0], 0.3);
  const tangente = estudo("tan(t)", 6).saltos;
  igual(tangente.length, 2);
  perto(tangente[0], PI / 2);
});
teste("diz onde o fluxo não tem valor", () => {
  igual(estudo("ln(t)", 1).semValor, [0]);
  igual(estudo("raiz(t - 1)", 2).semValor.length, 1000);
});
teste("recusa a oscilação que os pontos não acompanham", () => {
  igual([estudo("sen(100000 t)", 1).cansa, estudo("sen(100 t)", 1).cansa, estudo("5 + 0,001 sen(100 t)", 1).cansa], [true, false, false]);
});
teste("papel: trecho reto dá tensão constante, e a quina não tem tensão", () => {
  const papel = Curva.desenhado([0, 0.01, 0.01, -0.01], 0.3);
  perto(papel.varia(0.05), 0.1);
  igual(papel.varia(0.15), 0);
  perto(papel.varia(0.3), -0.2);
  perto(papel.fluxo(0.25), 0, 1e-12);
  igual([papel.quina(0.1), papel.quina(0.05), papel.quina(0)], [1, null, null]);
});
teste("a área de ε é menos N vezes a variação do fluxo", () => {
  const { pontos } = estudo("0,02 sen(100 t) e^(-10 t)", 0.01, 50);
  const area = pontos.slice(1).reduce((soma, p, n) => soma + (p.eps + pontos[n].eps) / 2 * (p.t - pontos[n].t), 0);
  perto(area, -50 * 0.02 * Math.sin(1) * Math.exp(-0.1));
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

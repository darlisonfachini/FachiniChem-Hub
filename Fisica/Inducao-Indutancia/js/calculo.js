// As contas dos seis experimentos, no SI. Nada aqui toca na página.
// Sinais, os mesmos na ferramenta toda: a normal da espira aponta para +z; Φ é positivo para +z; ε = −N·dΦ/dt;
// corrente positiva é a anti-horária vista de +z.
const Calculo = (() => {
  const MU0 = 1.25663706127e-6;
  const GAMA = 42.577478461e6; // próton, Hz/T
  const G = 9.80665;
  const { PI, sqrt, exp, sin, cos, abs } = Math;

  // Integrais elípticas completas K e E, de parâmetro m, pela média aritmético-geométrica.
  function elipticas(m) {
    let a = 1;
    let g = sqrt(1 - m);
    let resto = m / 2;
    let peso = 0.5;
    for (let n = 0; n < 40; n++) {
      const c = (a - g) / 2;
      const novo = (a + g) / 2;
      g = sqrt(a * g);
      a = novo;
      peso *= 2;
      resto += peso * c * c;
      if (c < 1e-16) break;
    }
    const K = PI / (2 * a);
    return [K, K * (1 - resto)];
  }

  // ---- 1. Ímã (dipolo de momento mu, para +z se positivo) no eixo de uma bobina { N, a, R }. z: altura do ímã, com a bobina em 0.
  const fluxoIma = (mu, a, z) => MU0 * mu * a * a / (2 * (a * a + z * z) ** 1.5);
  const inclinacaoIma = (mu, a, z) => -1.5 * MU0 * mu * a * a * z / (a * a + z * z) ** 2.5;
  function ima({ mu, N, a, R }, z, v) {
    const fluxo = fluxoIma(mu, a, z);
    const varia = inclinacaoIma(mu, a, z) * v; // dΦ/dt por volta
    const tensao = -N * varia;
    const corrente = tensao / R;
    // Força da bobina no ímã: positiva para cima. O trabalho contra ela vira o calor em R.
    return { fluxo, varia, tensao, corrente, forca: N * corrente * inclinacaoIma(mu, a, z) };
  }
  const cargaIma = ({ mu, N, a, R }, z0, z1) => -N * (fluxoIma(mu, a, z1) - fluxoIma(mu, a, z0)) / R;

  // ---- 2. Barra em trilhos { B, L, R, m }. B positivo sai do chão; a barra anda para +x e a área cresce.
  const freio = ({ B, L, R }) => B * B * L * L / R; // força contrária por m/s
  function barra(dados, v) {
    const tensao = -dados.B * dados.L * v;
    return { tensao, corrente: tensao / dados.R, forca: -freio(dados) * v, potencia: tensao * tensao / dados.R };
  }
  // modo: "constante" (v0), "puxada" (F) ou "empurrao" (v0). Devolve { x, v, trabalho, calor, movimento }, com x contado do começo.
  function corridaDaBarra(dados, modo, t) {
    const { m, v0, F } = dados;
    const b = freio(dados);
    if (modo === "constante") return { x: v0 * t, v: v0, trabalho: b * v0 * v0 * t + m * v0 * v0 / 2, calor: b * v0 * v0 * t, movimento: m * v0 * v0 / 2 };
    if (!b) {
      const v = modo === "puxada" ? F * t / m : v0;
      const x = modo === "puxada" ? F * t * t / (2 * m) : v0 * t;
      return { x, v, trabalho: m * v * v / 2, calor: 0, movimento: m * v * v / 2 };
    }
    const tau = m / b;
    const cai = -Math.expm1(-t / tau); // 1 − e^(−t/τ), sem perder algarismos no começo
    if (modo === "puxada") {
      const limite = F / b;
      const x = limite * (t - tau * cai);
      const v = limite * cai;
      const calor = b * limite * limite * (t - 2 * tau * cai - tau / 2 * Math.expm1(-2 * t / tau));
      return { x, v, trabalho: F * x, calor, movimento: m * v * v / 2 };
    }
    const v = v0 * exp(-t / tau);
    return { x: v0 * tau * cai, v, trabalho: m * v0 * v0 / 2, calor: -m * v0 * v0 / 2 * Math.expm1(-2 * t / tau), movimento: m * v * v / 2 };
  }
  const limites = dados => ({ tau: dados.m / freio(dados), vLimite: dados.F / freio(dados), alcance: dados.v0 * dados.m / freio(dados) });

  // ---- 3. Gerador { N, A, B, f, R }. No começo, a normal da espira está ao longo de B.
  function gerador({ N, A, B, f, R, cortado }, t) {
    const w = 2 * PI * f;
    const daEspira = N * A * B * w * sin(w * t);
    const tensao = cortado ? abs(daEspira) : daEspira;
    return { fluxo: B * A * cos(w * t), daEspira, tensao, corrente: tensao / R, potencia: tensao * tensao / R, torque: N * N * B * B * A * A * w * sin(w * t) ** 2 / R };
  }
  const picoDoGerador = ({ N, A, B, f }) => abs(N * A * B * 2 * PI * f);

  // ---- 5. Duas bobinas
  // Mútua entre duas espiras no mesmo eixo, de raios a e b, à distância d.
  function mutua(a, b, d) {
    const m = 4 * a * b / ((a + b) ** 2 + d * d);
    const k = sqrt(m);
    const [K, E] = elipticas(m);
    return MU0 * sqrt(a * b) * ((2 / k - k) * K - 2 / k * E);
  }
  // A mesma, contando o comprimento das bobinas: a média entre voltas espalhadas em la e lb.
  function mutuaMedia(a, la, b, lb, d, n = 10) {
    let soma = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) soma += mutua(a, b, d + lb * ((j + 0.5) / n - 0.5) - la * ((i + 0.5) / n - 0.5));
    return soma / (n * n);
  }
  // Corrente da fonte e quanto ela muda por segundo: seno, subida suave ou rampa, até I0 em tempo.
  function fonte({ fonte: qual, I0, f, tempo }, t) {
    if (qual === "seno") return { i: I0 * sin(2 * PI * f * t), varia: 2 * PI * f * I0 * cos(2 * PI * f * t) };
    if (t >= tempo) return { i: I0, varia: 0 };
    if (qual === "rampa") return { i: I0 * t / tempo, varia: I0 / tempo };
    return { i: I0 * (1 - cos(PI * t / tempo)) / 2, varia: I0 * PI / (2 * tempo) * sin(PI * t / tempo) };
  }
  // Própria de um solenoide de raio r e comprimento l (folha de corrente).
  function propria(N, r, l) {
    const m = 4 * r * r / (4 * r * r + l * l);
    const k = sqrt(m);
    // Muito comprido: a conta exata perderia algarismos. Fica a ideal com a primeira correção das pontas.
    if (r / l < 1e-4) return propriaIdeal(N, r, l) * (1 - 8 * r / (3 * PI * l));
    const [K, E] = elipticas(m);
    return 8 * MU0 * N * N * r ** 3 / (3 * l * l) * ((2 * m - 1) / (k * m) * E + (1 - m) / (k * m) * K - 1);
  }
  const propriaIdeal = (N, r, l) => MU0 * N * N * PI * r * r / l;
  const energia = (L, I) => L * I * I / 2;

  // ---- 6. Sinal de RMN
  const larmor = B0 => GAMA * B0;
  // nucleos: [{ dv, peso }], com dv em Hz.
  const fid = (nucleos, T2, t) => exp(-t / T2) * nucleos.reduce((total, { dv, peso }) => total + peso * cos(2 * PI * dv * t), 0);
  const largura = T2 => 1 / (PI * T2);
  // Uma lorentziana por núcleo, com altura igual ao peso.
  const espectro = (nucleos, T2, f) => nucleos.reduce((total, { dv, peso }) => total + peso / (1 + (2 * PI * T2 * (f - dv)) ** 2), 0);

  return {
    MU0, GAMA, G, elipticas, fluxoIma, inclinacaoIma, ima, cargaIma, freio, barra, corridaDaBarra, limites, gerador, picoDoGerador,
    mutua, mutuaMedia, fonte, propria, propriaIdeal, energia, larmor, fid, largura, espectro
  };
})();

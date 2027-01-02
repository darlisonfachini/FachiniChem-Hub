// As contas das quatro equações, do capacitor e da luz, no SI. Nada aqui toca na página.
const Calculo = (() => {
  const MU0 = 1.25663706127e-6;
  const EPS0 = 8.8541878188e-12;
  const HP = 6.62607015e-34;
  const CARGA = 1.602176634e-19;
  const { PI, sqrt, exp, min } = Math;
  const C = 1 / sqrt(MU0 * EPS0);

  // ---- As quatro equações
  const fluxoE = carga => carga / EPS0;
  // Campo elétrico em volta de um disco de raio R com dB/dt uniforme. Positivo: anti-horário, visto de onde B aponta.
  const faraday = (r, R, dBdt) => -dBdt * (r <= R ? r / 2 : R * R / (2 * r));
  // Quantas vezes uma linha fechada sai de uma casca redonda, e quantas entra.
  function travessias(linha, [cx, cy], raio) {
    let [sai, entra] = [0, 0];
    const dentro = ([x, y]) => (x - cx) ** 2 + (y - cy) ** 2 < raio * raio;
    linha.forEach((p, n) => {
      const q = linha[(n + 1) % linha.length];
      if (dentro(p) && !dentro(q)) sai++;
      if (!dentro(p) && dentro(q)) entra++;
    });
    return { sai, entra };
  }

  // ---- Capacitor de placas redondas, de raio R e distância d
  const capacidade = (R, d) => EPS0 * PI * R * R / d;
  const subidaDeE = (I, R) => I / (EPS0 * PI * R * R);
  // A mesma conta dentro e fora do capacitor, ao longe: quem gira B é a corrente ou o campo que cresce.
  const campoB = (I, r, R) => (r <= R ? MU0 * I * r / (2 * PI * R * R) : MU0 * I / (2 * PI * r));
  const parteDentro = (r, R) => min(1, (r / R) ** 2);
  function circuito({ V, Rf, R, d }, t) {
    const tau = Rf * capacidade(R, d);
    const I = V / Rf * exp(-t / tau);
    return { tau, I, Vc: V - Rf * I };
  }
  // O que fura uma superfície com a mesma boca. fundo: "fio" ou "placas"; r: o raio dela.
  function furos(I, fundo, r, R) {
    if (fundo === "fio") return { corrente: I, deslocamento: 0 };
    const deslocamento = I * parteDentro(r, R);
    return { corrente: I - deslocamento, deslocamento }; // o resto se espalha pela placa e fura o lado do saco
  }

  // ---- Luz. partes: a soma dos quadrados das amplitudes nos dois eixos, em E₀²: 1 na onda reta, 2 na circular.
  const intensidade = (E0, partes = 1) => partes * C * EPS0 * E0 * E0 / 2;
  const campoDe = (I, partes = 1) => sqrt(2 * I / (partes * C * EPS0));
  const pressao = (I, reflete = false) => (reflete ? 2 : 1) * I / C;
  const fotonEmEv = f => HP * f / CARGA;
  const fotonsPorSegundo = (P, f) => P / (HP * f);
  const areaDe = D => PI * D * D / 4;
  const noVidro = (n, f) => ({ v: C / n, lambda: C / n / f });
  // Onda parada diante de um espelho em x = 0, com x < 0 antes dele. E tem nó no espelho; B, um máximo.
  const parada = (E0, k, x, wt) => ({ E: -2 * E0 * Math.sin(k * x) * Math.sin(wt), B: -2 * E0 / C * Math.cos(k * x) * Math.cos(wt) });

  return { MU0, EPS0, HP, CARGA, C, fluxoE, faraday, travessias, capacidade, subidaDeE, campoB, parteDentro, circuito, furos, intensidade, campoDe, pressao, fotonEmEv, fotonsPorSegundo, areaDe, noVidro, parada };
})();

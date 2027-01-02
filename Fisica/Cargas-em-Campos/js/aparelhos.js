// Os aparelhos: seletor, espectrômetro, cíclotron, Hall, fio e espira. Só contas, no SI.
const Aparelhos = (() => {
  const L = Lorentz;
  const { PI, abs, sqrt, sin, cos, max, min } = Math;

  // ---- Seletor de velocidades: placas de 0 a comprimento em x, E para +y, B para +z, fenda em y = 0 na saída.
  // Devolve um caminho por velocidade, com fim: "passou", "placa" ou "parede".
  function seletor({ q, m, E, B, velocidades, comprimento, vao, fenda }) {
    const entrada = 0.22 * comprimento;
    return velocidades.map(v => {
      const livre = { q, m, r: [-entrada, 0, 0], v: [v, 0, 0], E: [0, 0, 0], B: [0, 0, 0] };
      const chega = entrada / v;
      const dentro = { q, m, r: [0, 0, 0], v: [v, 0, 0], E: [0, E, 0], B: [0, 0, B] };
      // Dentro, x avança com a deriva E/B; o limite cobre também quem dá laços.
      const ate = 3 * comprimento / max(1e-9, min(v, B ? E / B || v : v)) + (B ? L.periodo(m, q, B) : 0);
      const passos = max(400, min(6000, B ? Math.ceil(40 * ate / L.periodo(m, q, B)) : 400));
      const placa = L.passagem(dentro, ({ r }) => vao / 2 - abs(r[1]), ate, passos);
      const fim = L.passagem(dentro, ({ r }) => r[0] - comprimento, ate, passos);
      const volta = L.passagem(dentro, ({ r }) => r[0] + 0.02 * comprimento, ate, passos);
      const t = min(placa ?? Infinity, fim ?? Infinity, volta ?? Infinity, ate);
      const trechos = [{ mov: livre, dura: chega }, { mov: dentro, dura: t }];
      if (t === placa) return { v, fim: "placa", ...L.caminho(trechos) };
      if (t !== fim) return { v, fim: "voltou", ...L.caminho(trechos) };
      const saida = L.em(dentro, t);
      if (abs(saida.r[1]) > fenda / 2) return { v, fim: "parede", ...L.caminho(trechos) };
      trechos.push({ mov: { q, m, r: saida.r, v: saida.v, E: [0, 0, 0], B: [0, 0, 0] }, dura: 0.45 * comprimento / max(saida.v[0], 0.05 * v) });
      return { v, fim: "passou", ...L.caminho(trechos) };
    });
  }

  // ---- Espectrômetro: sai de (0, 0, 0) para +y, com B em +z, e chega à placa em y = 0. Negativos vão para −x.
  function espectrometro({ ions, tensao, B }) {
    return ions.map(ion => {
      const v = L.daTensao(tensao, ion.q, ion.m);
      const raio = L.raio(ion.m, v, ion.q, B);
      const mov = { q: ion.q, m: ion.m, r: [0, 0, 0], v: [0, v, 0], E: [0, 0, 0], B: [0, 0, B] };
      return { ...ion, v, raio, chegada: 2 * raio * Math.sign(ion.q), ...L.caminho([{ mov, dura: L.periodo(ion.m, ion.q, B) / 2 }]) };
    });
  }
  // m/z em u por carga elementar, a partir do lugar na placa: m/q = B²r²/(2V).
  const mzDe = (chegada, { tensao, B }) => B * B * (chegada / 2) ** 2 / (2 * tensao) * L.CARGA / L.DALTON;
  const lugarDe = (mz, { tensao, B }) => 2 * sqrt(2 * tensao * mz * L.DALTON / L.CARGA) / B;

  // ---- Cíclotron: vão fino em x = 0, tensão V·cos(2πft) entre os dês, B em +z.
  // desvio é a parte em que a frequência da tensão erra a certa: 0,01 é 1% acima.
  function ciclotron({ q, m, B, R, tensao, desvio = 0 }) {
    const T1 = L.periodo(m, q, B);
    const [certa, f] = [1 / T1, (1 + desvio) / T1];
    const maxima = (q * B * R) ** 2 / (2 * m);
    const trechos = [];
    const energias = [];
    let [energia, y, sentido, fim, maior] = [0, 0, q > 0 ? 1 : -1, "voltas", 0];
    for (let n = 0; n < 6000; n++) {
      const ganho = abs(q) * tensao * cos(2 * PI * f * n * T1 / 2) * (n % 2 ? -1 : 1);
      const nova = energia + ganho;
      if (nova <= 0) {
        fim = "parou";
        break;
      }
      energia = nova;
      maior = max(maior, energia);
      const v = sqrt(2 * energia / m);
      const r = L.raio(m, v, q, B);
      const mov = { q, m, r: [0, y, 0], v: [sentido * v, 0, 0], E: [0, 0, 0], B: [0, 0, B] };
      // Sai quando o raio passa do tamanho dos dês.
      if (r >= R) {
        fim = "saiu";
        trechos.push({ mov, dura: T1 / 4 });
        energias.push(energia);
        break;
      }
      trechos.push({ mov, dura: T1 / 2 });
      energias.push(energia);
      y += (sentido * q > 0 ? -2 : 2) * r;
      sentido = -sentido;
    }
    return { certa, f, periodo: T1, maxima, voltas: maxima / (2 * abs(q) * tensao), feitas: trechos.length / 2, energias, maior, fim, vMaxima: sqrt(2 * maxima / m), ...L.caminho(trechos) };
  }

  // ---- Efeito Hall: corrente em +x, B em +z. sinal: dos portadores.
  function hall({ I, B, n, espessura, largura, sinal }) {
    const V = I * B / (n * L.CARGA * espessura);
    const v = I / (n * L.CARGA * espessura * largura);
    return { V, lida: sinal * V, v, campo: V / largura, forca: L.CARGA * v * B };
  }

  // ---- Fio de comprimento L a um ângulo de B, em radianos.
  const fio = ({ I, comprimento, B, angulo }) => I * comprimento * B * sin(angulo);

  // ---- Espira: angulo entre a normal e B, em radianos.
  const momento = ({ voltas, I, a, b }) => voltas * I * a * b;
  const torque = (espira, angulo) => momento(espira) * espira.B * sin(angulo);
  const energia = (espira, angulo) => -momento(espira) * espira.B * cos(angulo);
  // O giro da animação é ilustrativo: tempo de tela, com atrito. Devolve os ângulos a cada passo.
  function giro(espira, { comutador, segundos, passo = 1 / 120 }) {
    const forte = momento(espira) * espira.B ? 14 : 0;
    const angulos = [espira.angulo];
    const [inverte, atrito] = [Math.sign(momento(espira) * espira.B) || 1, comutador ? 1.5 : 0.7];
    let [angulo, rapidez] = [espira.angulo, 0];
    for (let t = 0; t < segundos; t += passo) {
      for (let k = 0; k < 4; k++) {
        // Com o comutador, a corrente inverte quando a espira passa pelo alinhamento, e o torque empurra sempre para o mesmo lado.
        const puxa = comutador ? -max(0.03, abs(sin(angulo))) : -sin(angulo) * inverte;
        rapidez += (forte * puxa - atrito * rapidez) * passo / 4;
        angulo += rapidez * passo / 4;
      }
      angulos.push(angulo);
    }
    return { angulos, passo, em: t => angulos[min(angulos.length - 1, max(0, Math.round(t / passo)))] };
  }

  return { seletor, espectrometro, mzDe, lugarDe, ciclotron, hall, fio, momento, torque, energia, giro };
})();

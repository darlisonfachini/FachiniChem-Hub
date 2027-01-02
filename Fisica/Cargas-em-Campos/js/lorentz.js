// Força de Lorentz com campos uniformes: posição e velocidade por fórmula exata, em unidades do SI. Vetores são [x, y, z].
const Lorentz = (() => {
  const { PI, hypot, sin, cos, abs, sqrt } = Math;
  // CODATA 2022.
  const CARGA = 1.602176634e-19;
  const M_ELETRON = 9.1093837139e-31;
  const M_PROTON = 1.67262192595e-27;
  const M_ALFA = 6.644657345e-27;
  const DALTON = 1.66053906892e-27;
  const LUZ = 299792458;

  const soma = (...vetores) => [0, 1, 2].map(k => vetores.reduce((total, v) => total + v[k], 0));
  const vezes = (v, n) => [v[0] * n, v[1] * n, v[2] * n];
  const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vetorial = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const modulo = v => hypot(...v);
  const unitario = v => (modulo(v) ? vezes(v, 1 / modulo(v)) : [0, 0, 0]);

  function forcas({ q, E, B }, v) {
    const [eletrica, magnetica] = [vezes(E, q), vezes(vetorial(v, B), q)];
    return { eletrica, magnetica, total: soma(eletrica, magnetica) };
  }

  // mov: { q, m, r, v, E, B }. Devolve { r, v } depois de t segundos.
  function em(mov, t) {
    const { q, m, r, v, E, B } = mov;
    const forca = modulo(B);
    const omega = q * forca / m;
    if (abs(omega * t) < 1e-4) {
      // Quase nada de volta: a aceleração total serve, com o termo seguinte para não perder algarismos.
      const a = vezes(forcas(mov, v).total, 1 / m);
      const salto = vezes(vetorial(a, B), q / m);
      return { r: soma(r, vezes(v, t), vezes(a, t * t / 2), vezes(salto, t ** 3 / 6)), v: soma(v, vezes(a, t), vezes(salto, t * t / 2)) };
    }
    const b = vezes(B, 1 / forca);
    const [vb, Eb] = [escalar(v, b), escalar(E, b)];
    const deriva = vezes(vetorial(E, B), 1 / forca ** 2);
    const u = soma(v, vezes(b, -vb), vezes(deriva, -1));
    const lado = vetorial(u, b);
    const [s, c] = [sin(omega * t), cos(omega * t)];
    const a = q * Eb / m;
    return {
      r: soma(r, vezes(b, vb * t + a * t * t / 2), vezes(deriva, t), vezes(u, s / omega), vezes(lado, 2 * sin(omega * t / 2) ** 2 / omega)),
      v: soma(vezes(b, vb + a * t), deriva, vezes(u, c), vezes(lado, s))
    };
  }

  // O primeiro instante em que g(estado) troca de sinal, entre 0 e ate, ou null. Procura em passos e afina por bisseção.
  function passagem(mov, g, ate, passos = 400) {
    let antes = 0;
    let valor = g(em(mov, 1e-9 * ate));
    for (let n = 1; n <= passos; n++) {
      const t = ate * n / passos;
      const novo = g(em(mov, t));
      if (novo === 0) return t;
      if (valor * novo < 0) {
        let [a, b] = [antes, t];
        for (let k = 0; k < 80; k++) {
          const meio = (a + b) / 2;
          if (g(em(mov, meio)) * valor > 0) a = meio;
          else b = meio;
        }
        return (a + b) / 2;
      }
      [antes, valor] = [t, novo];
    }
    return null;
  }

  // Um caminho por vários trechos: [{ mov, dura }]. em(t) devolve { r, v, mov }.
  function caminho(trechos) {
    const comecos = [];
    let total = 0;
    for (const { dura } of trechos) {
      comecos.push(total);
      total += dura;
    }
    return {
      trechos, comecos, total,
      em(t) {
        const quando = Math.min(total, Math.max(0, t));
        let [a, b] = [0, trechos.length - 1];
        while (a < b) {
          const meio = (a + b + 1) >> 1;
          if (comecos[meio] <= quando) a = meio;
          else b = meio - 1;
        }
        return { ...em(trechos[a].mov, quando - comecos[a]), mov: trechos[a].mov, trecho: a };
      }
    };
  }

  const raio = (m, v, q, B) => m * v / (abs(q) * B);
  const periodo = (m, q, B) => 2 * PI * m / (abs(q) * B);
  const daTensao = (V, q, m) => sqrt(2 * abs(q) * V / m);
  // As contas são sem relatividade: diz quando isso começa a errar e quando não serve mais.
  function relatividade(v) {
    const parte = abs(v) / LUZ;
    const gama = parte < 1 ? 1 / sqrt(1 - parte * parte) : Infinity;
    return { parte, gama, avisa: parte > 0.1, recusa: parte > 0.3 };
  }

  // A forma do caminho, pelas condições exatas, com folga só para arredondamento.
  function forma({ q, m, v, E, B }) {
    const [vm, Em, Bm] = [v, E, B].map(modulo);
    const nada = (valor, escala) => abs(valor) <= 1e-9 * escala;
    if (!q || (!Em && !Bm)) return vm ? "reta" : "parada";
    if (!Bm) return !vm || nada(modulo(vetorial(v, E)), vm * Em) ? "reta" : "parábola";
    const b = vezes(B, 1 / Bm);
    const vb = escalar(v, b);
    const reto = soma(v, vezes(b, -vb));
    if (!Em) return !vm ? "parada" : nada(modulo(reto), vm) ? "reta" : nada(vb, vm) ? "círculo" : "hélice";
    const Eb = escalar(E, b);
    const deriva = vezes(vetorial(E, B), 1 / Bm ** 2);
    const u = soma(reto, vezes(deriva, -1));
    const escala = vm + modulo(deriva);
    if (nada(modulo(u), escala)) return nada(modulo(deriva), escala) || (nada(Eb, Em)) ? "reta" : "parábola";
    if (nada(Eb, Em)) return nada(vb, escala) ? "cicloide" : "cicloide inclinada";
    return nada(modulo(deriva), escala) ? "hélice que estica" : "hélice com deriva";
  }

  return { CARGA, M_ELETRON, M_PROTON, M_ALFA, DALTON, LUZ, soma, vezes, escalar, vetorial, modulo, unitario, forcas, em, passagem, caminho, raio, periodo, daTensao, relatividade, forma };
})();

// O campo magnético de correntes, no SI, pelas fórmulas prontas. Nada aqui toca na página.
const Calculo = (() => {
  const MU0 = 1.25663706127e-6;
  const GAMA = 42.577478461e6; // próton, Hz/T
  const { PI, sqrt, hypot, abs, floor, max, min, atan2, log, sinh, asinh } = Math;
  const { soma, vezes, escalar, vetorial, unitario } = Vetores;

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

  // Espira de raio R com eixo z, no ponto (ro, z): [B_ro, B_z].
  function espira(I, R, ro, z) {
    const k = MU0 * I / (2 * PI);
    if (ro < 1e-4 * R) {
      const q = R * R + z * z;
      const Bz = MU0 * I * R * R / (2 * q * sqrt(q));
      // Perto do eixo, B_ro = −(ro/2)·dB_z/dz.
      return [ro / 2 * 3 * z / q * Bz, Bz];
    }
    const r2 = ro * ro + z * z;
    const alfa2 = R * R + r2 - 2 * R * ro;
    const beta2 = alfa2 + 4 * R * ro;
    const beta = sqrt(beta2);
    const [K, E] = elipticas(4 * R * ro / beta2);
    return [k * z / (alfa2 * beta * ro) * ((R * R + r2) * E - alfa2 * K), k / (alfa2 * beta) * ((R * R - r2) * E + alfa2 * K)];
  }

  // Fio reto de a até b (vetores), no ponto p.
  function segmento(I, a, b, p) {
    const u = unitario([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const ra = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    const za = escalar(ra, u);
    const zb = za - hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const cruz = vetorial(u, ra);
    const ro2 = escalar(cruz, cruz);
    if (ro2 < 1e-24 * (za * za + zb * zb)) return [0, 0, 0];
    // sen α₂ − sen α₁, visto do ponto.
    return vezes(cruz, MU0 * I / (4 * PI * ro2) * (za / sqrt(ro2 + za * za) - zb / sqrt(ro2 + zb * zb)));
  }
  function fioInfinito(I, a, u, p) {
    const cruz = vetorial(u, [p[0] - a[0], p[1] - a[1], p[2] - a[2]]);
    const ro2 = escalar(cruz, cruz);
    return ro2 ? vezes(cruz, MU0 * I / (2 * PI * ro2)) : [0, 0, 0];
  }

  // Dois vetores que completam o eixo w: u × v = w.
  function base(eixo) {
    const w = unitario(eixo);
    const ajuda = abs(w[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    // Para o eixo z, u = x e v = y. Para os outros, v fica o mais perto possível de z.
    if (abs(w[2]) > 0.9) {
      const u = unitario(soma(ajuda, vezes(w, -escalar(ajuda, w))));
      return [u, vetorial(w, u), w];
    }
    const v = unitario(soma(ajuda, vezes(w, -escalar(ajuda, w))));
    return [vetorial(v, w), v, w];
  }

  // As espiras de cada objeto que é feito delas, no eixo do próprio objeto: [{ z, I }].
  function espirasDe({ tipo, I, N, L, R, contrario }) {
    if (tipo === "espira") return [{ z: 0, I }];
    if (tipo === "helmholtz") return [{ z: -R / 2, I: N * I }, { z: R / 2, I: contrario ? -N * I : N * I }];
    return Array.from({ length: N }, (_, n) => ({ z: -L / 2 + (n + 0.5) * L / N, I }));
  }
  function cantosDe({ c, eixo, lado }) {
    const [u, v] = base(eixo);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => soma(c, vezes(u, a * lado / 2), vezes(v, b * lado / 2)));
  }

  // campoDe(objeto) devolve uma função p → [Bx, By, Bz], exata.
  // Objetos: fio { L, infinito }, espira { R }, quadrada { lado }, solenoide { R, L, N }, helmholtz { R, N, contrario }, toroide { R, r, N }.
  function campoDe(o) {
    const { tipo, c, I } = o;
    const [u, v, w] = base(o.eixo);
    if (tipo === "fio") {
      if (o.infinito) return p => fioInfinito(I, c, w, p);
      const [a, b] = [soma(c, vezes(w, -o.L / 2)), soma(c, vezes(w, o.L / 2))];
      return p => segmento(I, a, b, p);
    }
    if (tipo === "quadrada") {
      const cantos = cantosDe(o);
      return p => soma(...cantos.map((canto, n) => segmento(I, canto, cantos[(n + 1) % 4], p)));
    }
    if (tipo === "toroide") {
      // Cada volta é uma espira de raio r, em pé, com o eixo tangente ao círculo de raio R.
      const voltas = Array.from({ length: o.N }, (_, n) => {
        const fi = 2 * PI * n / o.N;
        const fora = soma(vezes(u, Math.cos(fi)), vezes(v, Math.sin(fi)));
        return { centro: soma(c, vezes(fora, o.R)), eixo: vetorial(w, fora) };
      });
      return p => {
        const B = [0, 0, 0];
        for (const { centro, eixo } of voltas) {
          const d = [p[0] - centro[0], p[1] - centro[1], p[2] - centro[2]];
          const z = escalar(d, eixo);
          const f = [d[0] - z * eixo[0], d[1] - z * eixo[1], d[2] - z * eixo[2]];
          const ro = hypot(f[0], f[1], f[2]);
          const [Br, Bz] = espira(I, o.r, ro, z);
          for (let k = 0; k < 3; k++) B[k] += Bz * eixo[k] + (ro ? Br * f[k] / ro : 0);
        }
        return B;
      };
    }
    const espiras = espirasDe(o);
    return axial(o, (ro, z) => {
      let [Br, Bz] = [0, 0];
      for (const cada of espiras) {
        const [r, b] = espira(cada.I, o.R, ro, z - cada.z);
        Br += r;
        Bz += b;
      }
      return [Br, Bz];
    });
  }
  // De (ro, z) para os três componentes.
  function axial({ c, eixo }, plano) {
    const w = unitario(eixo);
    return p => {
      const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
      const z = escalar(d, w);
      const f = [d[0] - z * w[0], d[1] - z * w[1], d[2] - z * w[2]];
      const ro = hypot(f[0], f[1], f[2]);
      const [Br, Bz] = plano(ro, z);
      return [0, 1, 2].map(k => Bz * w[k] + (ro ? Br * f[k] / ro : 0));
    };
  }

  // O mesmo campo, mais rápido, para linhas e limalha. Com muitas voltas, uma tabela (ro, z) de 160 × 160,
  // preenchida só onde é usada, com as casas mais juntas perto do enrolamento.
  function campoRapido(o) {
    if (o.tipo === "toroide") {
      const w = unitario(o.eixo);
      return p => {
        const d = [p[0] - o.c[0], p[1] - o.c[1], p[2] - o.c[2]];
        const z = escalar(d, w);
        const gira = vetorial(w, d);
        const r2 = escalar(gira, gira);
        if (hypot(sqrt(r2) - o.R, z) > o.r) return [0, 0, 0];
        return vezes(gira, MU0 * o.N * o.I / (2 * PI * r2));
      };
    }
    if (o.tipo !== "solenoide" || o.N < 12) return campoDe(o);
    const espiras = espirasDe(o);
    const CASAS = 160;
    const tabela = new Map();
    const longe = 5 * max(o.L, 2 * o.R);
    const perto = o.R / 6;
    const [ka, kz] = [asinh(longe / perto) / CASAS, asinh(longe / (o.L / 2 + o.R)) / (CASAS - 100)];
    const casaR = ro => asinh(ro / perto) / ka;
    const roDe = n => perto * sinh(n * ka);
    // Em z, 100 casas iguais até um pouco depois da ponta, e depois cada vez maiores.
    const meio = o.L / 2 + 2 * o.R;
    const casaZ = z => (z < meio ? 100 * z / meio : 100 + log(z / meio) / (kz || 1));
    const zDe = n => (n <= 100 ? meio * n / 100 : meio * Math.exp((n - 100) * (kz || 1)));
    function ponto(i, j) {
      const chave = i * 1000 + j;
      let achado = tabela.get(chave);
      if (!achado) {
        const [ro, z] = [roDe(i), zDe(j)];
        achado = [0, 0];
        for (const cada of espiras) {
          const [r, b] = espira(cada.I, o.R, ro, z - cada.z);
          achado[0] += r;
          achado[1] += b;
        }
        tabela.set(chave, achado);
      }
      return achado;
    }
    return axial(o, (ro, z) => {
      const [a, b] = [casaR(ro), casaZ(abs(z))];
      const [i, j] = [floor(a), floor(b)];
      const [x, y] = [a - i, b - j];
      const [p, q, r, s] = [ponto(i, j), ponto(i + 1, j), ponto(i, j + 1), ponto(i + 1, j + 1)];
      const misto = k => (1 - y) * ((1 - x) * p[k] + x * q[k]) + y * ((1 - x) * r[k] + x * s[k]);
      return [misto(0) * (z < 0 ? -1 : 1), misto(1)];
    });
  }
  const somaDeCampos = campos => p => {
    const B = [0, 0, 0];
    for (const campo of campos) {
      const b = campo(p);
      B[0] += b[0];
      B[1] += b[1];
      B[2] += b[2];
    }
    return B;
  };

  // Tamanho do objeto, e a distância do ponto até o metal mais próximo.
  const tamanhoDe = ({ tipo, R, L, lado, r }) => ({ fio: L, espira: 2 * R, quadrada: lado, solenoide: max(L, 2 * R), helmholtz: 2 * R, toroide: 2 * (R + r) }[tipo]);
  function ateOMetal(o) {
    const [u, v, w] = base(o.eixo);
    const local = p => {
      const d = [p[0] - o.c[0], p[1] - o.c[1], p[2] - o.c[2]];
      return [escalar(d, u), escalar(d, v), escalar(d, w)];
    };
    return p => {
      const [x, y, z] = local(p);
      const ro = hypot(x, y);
      if (o.tipo === "fio") return hypot(ro, o.infinito ? 0 : max(0, abs(z) - o.L / 2));
      if (o.tipo === "quadrada") {
        const [a, b, h] = [abs(x), abs(y), o.lado / 2];
        const beirada = a > h || b > h ? min(hypot(max(0, a - h), b - h < 0 && a > h ? 0 : b - h), hypot(a - h < 0 && b > h ? 0 : a - h, max(0, b - h))) : min(h - a, h - b);
        return hypot(beirada, z);
      }
      if (o.tipo === "toroide") {
        const fi = atan2(y, x) * o.N / (2 * PI);
        const arco = (fi - Math.round(fi)) * 2 * PI / o.N * ro;
        return hypot(hypot(ro - o.R, z) - o.r, arco);
      }
      if (o.tipo === "solenoide") {
        const passo = o.L / o.N;
        const n = min(o.N - 1, max(0, Math.round((z + o.L / 2) / passo - 0.5)));
        return hypot(ro - o.R, z - (-o.L / 2 + (n + 0.5) * passo));
      }
      return min(...espirasDe(o).map(cada => hypot(ro - o.R, z - cada.z)));
    };
  }
  // O raio do fio desenhado: 1% do tamanho, sem que uma volta encoste na outra.
  function raioDoFio(o) {
    const base1 = 0.01 * tamanhoDe(o);
    if (o.tipo === "solenoide") return min(0.01 * max(o.L, 2 * o.R), 0.12 * o.R, 0.4 * o.L / o.N);
    if (o.tipo === "toroide") return min(base1, 0.12 * o.r, 0.4 * 2 * PI * (o.R - o.r) / o.N);
    return base1;
  }

  // O trecho do eixo, em volta do centro, em que B varia menos que a parte dada. Devolve o comprimento todo.
  function trechoUniforme(o, parte = 0.01) {
    const espiras = espirasDe(o);
    const noEixo = z => espiras.reduce((total, cada) => total + espira(cada.I, o.R, 0, z - cada.z)[1], 0);
    const centro = noEixo(0);
    if (!centro) return 0;
    const fora = z => abs(noEixo(z) / centro - 1) > parte;
    const passo = max(o.L || 0, 2 * o.R) / 400;
    let z = passo;
    while (!fora(z) && z < 1000 * passo) z += passo;
    let [a, b] = [z - passo, z];
    for (let n = 0; n < 50; n++) {
      const meio = (a + b) / 2;
      if (fora(meio)) b = meio;
      else a = meio;
    }
    return 2 * a;
  }
  const solenoideIdeal = ({ N, I, L }) => MU0 * N * I / L;
  const toroideIdeal = ({ N, I }, r) => MU0 * N * I / (2 * PI * r);

  // ---- Força entre dois fios paralelos, por metro. Positiva: atraem-se.
  const forcaEntreFios = (I1, I2, d) => MU0 * I1 * I2 / (2 * PI * d);

  return { MU0, GAMA, elipticas, espira, segmento, fioInfinito, base, espirasDe, cantosDe, campoDe, campoRapido, somaDeCampos, tamanhoDe, ateOMetal, raioDoFio, trechoUniforme, solenoideIdeal, toroideIdeal, forcaEntreFios };
})();

// Do FID 2D (ser) ao espectro: janela, transformada nas duas dimensões e fase.
const Fid = (() => {
  // QF, TPPI, States, States-TPPI e eco-antieco (FnMODE da Bruker).
  const QF = 1;
  const MODOS = { 1: "módulo", 4: "States", 5: "States-TPPI", 6: "eco-antieco" };
  const MAXIMO = 2048; // pontos em F2
  const PONTOS_F1 = 1024; // com zeros até aqui
  const GANHO_DE_P1 = 1.03; // a primeira ordem só entra se melhorar a nota mais que isto
  const FORTE = 0.08; // fração do ponto mais alto; só esses entram na fase automática

  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let b = n >> 1;
      for (; j & b; b >>= 1) j ^= b;
      j ^= b;
      if (i < j) {
        [re[i], re[j]] = [re[j], re[i]];
        [im[i], im[j]] = [im[j], im[i]];
      }
    }
    for (let largura = 2; largura <= n; largura <<= 1) {
      const meia = largura >> 1;
      for (let k = 0; k < meia; k++) {
        const c = Math.cos(2 * Math.PI * k / largura);
        const s = -Math.sin(2 * Math.PI * k / largura);
        for (let p = k; p < n; p += largura) {
          const q = p + meia;
          const x = re[q] * c - im[q] * s;
          const y = re[q] * s + im[q] * c;
          re[q] = re[p] - x;
          im[q] = im[p] - y;
          re[p] += x;
          im[p] += y;
        }
      }
    }
  }

  const potencia = (n) => 2 ** Math.ceil(Math.log2(n));
  // Seno puro no modo módulo; cosseno ao quadrado (seno deslocado de 90°) nos outros.
  const janela = (modo, i, n) => (modo === QF ? Math.sin(Math.PI * i / n) : Math.cos(Math.PI / 2 * i / n) ** 2);

  // Lê os parâmetros e devolve o espectro já com a fase automática.
  function preparar(serie, aq, aq2) {
    const modo = Number(aq2.FnMODE);
    if (!MODOS[modo]) throw new ErroDeLeitura("modo");
    const [f2, f1] = [aq, aq2].map((p) => {
      const sfo = Number(p.SFO1);
      // SF é a referência de quem processou; sem ele, a frequência básica do canal.
      const mhz = Number(p.SF) || Number(p.BF1) || sfo;
      // Em F1 o SW_h pode ter ficado de outro experimento: vale o SW, em ppm.
      const sw = Number(p.SW) * sfo || Number(p.SW_h);
      if (!(mhz > 0) || !(sfo > 0) || !(sw > 0)) throw new ErroDeLeitura("sem-escala");
      return { ini: ((sfo - mhz) * 1e6 + sw / 2) / mhz, sw, mhz, nuc: Nucleo.limpar(p.NUC1) };
    });
    const bruto = transformar(serie, modo, Math.max(0, Number(aq.GRPDLY) || 0));
    for (const [e, n] of [[f2, bruto.n2], [f1, bruto.n1]]) {
      e.n = n;
      e.passo = -e.sw / e.mhz / n;
    }
    const fid = { ...bruto, modo, nomeDoModo: MODOS[modo] };
    fid.automatica = modo === QF ? null : faseAutomatica(fid);
    const fase = fid.automatica && { ...fid.automatica };
    return { nome: Experimento.reconhecer(aq.PULPROG, "", f2.nuc, f1.nuc), f2, f1, fid, fase, y: aplicar(fid, fase) };
  }

  // Devolve as partes rr, ri, ir e ii (F2 e depois F1, real ou imaginária), com ppm decrescente.
  function transformar(serie, modo, atraso) {
    const np = Math.min(serie.np, MAXIMO);
    const n2 = Math.min(MAXIMO, 2 * potencia(np));
    const linhas = serie.linhas;
    const R = [];
    const I = [];
    for (let l = 0; l < linhas; l++) {
      const re = new Float64Array(n2);
      const im = new Float64Array(n2);
      for (let k = 0; k < np; k++) {
        const w = janela(modo, Math.max(0, k - atraso), np - atraso);
        re[k] = serie.re(l, k) * w;
        im[k] = serie.im(l, k) * w;
      }
      fft(re, im);
      const [r, i] = [new Float64Array(n2), new Float64Array(n2)];
      for (let k = 0; k < n2; k++) {
        // O filtro digital atrasa o FID: vira uma fase de primeira ordem. F2 sai ao contrário.
        const s = (k + n2 / 2) % n2;
        const angulo = 2 * Math.PI * (k - n2 / 2) / n2 * atraso;
        const [c, z] = [Math.cos(angulo), Math.sin(angulo)];
        const destino = (n2 - k) % n2;
        r[destino] = re[s] * c - im[s] * z;
        i[destino] = re[s] * z + im[s] * c;
      }
      R.push(r);
      I.push(i);
    }
    const nc = modo === QF ? linhas : linhas >> 1;
    const n1 = PONTOS_F1;
    const usados = Math.min(nc, n1);
    const partes = Array.from({ length: modo === QF ? 2 : 4 }, () => new Float32Array(n1 * n2));
    const x = new Float64Array(n1);
    const y = new Float64Array(n1);
    for (let j = 0; j < n2; j++) {
      for (let parte = 0; parte < partes.length / 2; parte++) {
        x.fill(0);
        y.fill(0);
        const [A, B, sinal] = parte ? [I, R, -1] : [R, I, 1];
        for (let k = 0; k < usados; k++) {
          const w = janela(modo, k, usados);
          let [a, b] = modo === QF ? [R[k][j], I[k][j]] : [A[2 * k][j], A[2 * k + 1][j]];
          if (modo === 6) { // eco e antieco viram cosseno e seno
            [a, b] = [a + b, sinal * (B[2 * k][j] - B[2 * k + 1][j])];
          } else if (modo !== QF) {
            b = -b;
            if (modo === 5 && k & 1) [a, b] = [-a, -b];
          }
          x[k] = a * w;
          y[k] = b * w;
        }
        if (modo !== QF) {
          x[0] /= 2;
          y[0] /= 2;
        }
        fft(x, y);
        for (let i = 0; i < n1; i++) {
          const s = (i + n1 / 2) % n1;
          partes[2 * parte][i * n2 + j] = x[s];
          partes[2 * parte + 1][i * n2 + j] = y[s];
        }
      }
    }
    const [rr, ri, ir, ii] = partes;
    return { n1, n2, rr, ri, ir, ii };
  }

  const RAD = Math.PI / 180;

  // Fase em graus: a0 e a1 em F2, b0 e b1 em F1. a1 e b1 giram em torno do meio do espectro.
  function valor(f, k, { a0, a1, b0, b1 }) {
    const p = (a0 + a1 * ((k % f.n2) / f.n2 - 0.5)) * RAD;
    const q = (b0 + b1 * (Math.floor(k / f.n2) / f.n1 - 0.5)) * RAD;
    const [c, s] = [Math.cos(p), Math.sin(p)];
    return (f.rr[k] * c - f.ir[k] * s) * Math.cos(q) - (f.ri[k] * c - f.ii[k] * s) * Math.sin(q);
  }

  function aplicar(f, fase) {
    const y = new Float32Array(f.n1 * f.n2);
    if (!fase) {
      for (let k = 0; k < y.length; k++) y[k] = Math.hypot(f.rr[k], f.ri[k]);
      return y;
    }
    const girar = (n, g0, g1) => Array.from({ length: n }, (_, i) => (g0 + g1 * (i / n - 0.5)) * RAD);
    const [cp, sp] = [Math.cos, Math.sin].map((g) => Float64Array.from(girar(f.n2, fase.a0, fase.a1), g));
    const [cq, sq] = [Math.cos, Math.sin].map((g) => Float64Array.from(girar(f.n1, fase.b0, fase.b1), g));
    for (let i = 0, k = 0; i < f.n1; i++) {
      for (let j = 0; j < f.n2; j++, k++) {
        y[k] = (f.rr[k] * cp[j] - f.ir[k] * sp[j]) * cq[i] - (f.ri[k] * cp[j] - f.ii[k] * sp[j]) * sq[i];
      }
    }
    return y;
  }

  // Absorção pura concentra a energia na parte real: maximiza a soma de y⁴ nos pontos fortes.
  function faseAutomatica(f) {
    const modulo = (k) => Math.hypot(f.rr[k], f.ri[k], f.ir[k], f.ii[k]);
    let maior = 0;
    for (let k = 0; k < f.rr.length; k++) maior = Math.max(maior, modulo(k));
    let fortes = [];
    for (let k = 0; k < f.rr.length; k++) if (modulo(k) > FORTE * maior) fortes.push(k);
    const salto = Math.ceil(fortes.length / 8000);
    fortes = fortes.filter((_, i) => i % salto === 0);
    const nota = (fase) => fortes.reduce((soma, k) => soma + (valor(f, k, fase) / maior) ** 4, 0);
    let melhor = { a0: 0, a1: 0, b0: 0, b1: 0 };
    let topo = -1;
    const tentar = (fase) => {
      const n = nota(fase);
      if (n <= topo) return false;
      [topo, melhor] = [n, fase];
      return true;
    };
    for (let a0 = 0; a0 < 180; a0 += 15) for (let b0 = 0; b0 < 180; b0 += 15) tentar({ a0, a1: 0, b0, b1: 0 });
    const refinar = (ajustes) => {
      for (const passo of [10, 4, 1]) {
        for (let volta = 0; volta < 12; volta++) {
          let mudou = false;
          for (const [nome, fator] of ajustes) {
            for (const lado of [1, -1]) mudou = tentar({ ...melhor, [nome]: melhor[nome] + lado * passo * fator }) || mudou;
          }
          if (!mudou) break;
        }
      }
    };
    refinar([["a0", 1], ["b0", 1]]);
    const [semP1, notaSemP1] = [melhor, topo];
    refinar([["a0", 1], ["b0", 1], ["a1", 3], ["b1", 3]]);
    if (topo < GANHO_DE_P1 * notaSemP1) melhor = semP1;
    melhor = { ...melhor };
    // A fase e a fase + 180° empatam: fica a que deixa a maior parte da área positiva.
    if (fortes.reduce((soma, k) => soma + valor(f, k, melhor), 0) < 0) melhor.a0 += 180;
    for (const nome of ["a0", "b0"]) melhor[nome] = ((melhor[nome] + 180) % 360 + 360) % 360 - 180;
    return melhor;
  }

  return { preparar, aplicar, fft, faseAutomatica };
})();

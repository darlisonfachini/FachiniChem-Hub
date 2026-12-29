// Correlações: acha os picos do 2D, junta os multipletos e diz o que cada um pode ser.
const Picos = (() => {
  const RUIDOS = 8; // vezes o ruído do espectro
  const RUIDOS_DA_LINHA = 6; // vezes o ruído da linha e da coluna do pico (riscos de t1)
  const JUNTAR_HZ = 22; // em ¹H, picos mais próximos que isto são o mesmo multipleto
  const ONDULACAO = 0.12; // ao lado de um pico forte, na mesma linha ou coluna, abaixo disto é ondulação
  const ALCANCE_DA_ONDULACAO = 14; // pontos
  const J_CH = [110, 230]; // Hz, acoplamento ¹J entre ¹³C e ¹H

  const mediana = (a) => a.sort()[a.length >> 1] / 0.6745;

  function ruidos({ y, f1, f2 }) {
    const [n1, n2] = [f1.n, f2.n];
    const coluna = Float32Array.from({ length: n2 }, (_, j) => mediana(Float32Array.from({ length: n1 }, (_, i) => Math.abs(y[i * n2 + j]))));
    const linha = Float32Array.from({ length: n1 }, (_, i) => mediana(y.slice(i * n2, (i + 1) * n2).map(Math.abs)));
    return { coluna, linha };
  }

  // Vértice da parábola pelos três pontos, entre -0,5 e 0,5.
  function vertice(a, b, c) {
    const d = a - 2 * b + c;
    return d ? Math.max(-0.5, Math.min(0.5, (a - c) / (2 * d))) : 0;
  }

  function topo(e, i, j) {
    const n2 = e.f2.n;
    const p = i * n2 + j;
    const em = (di, dj) => e.y[Math.min(Math.max(i + di, 0), e.f1.n - 1) * n2 + Math.min(Math.max(j + dj, 0), n2 - 1)];
    return { i: i + vertice(em(-1, 0), e.y[p], em(1, 0)), j: j + vertice(em(0, -1), e.y[p], em(0, 1)), v: e.y[p] };
  }

  function maximo(y, n1, n2, i, j) {
    const v = y[i * n2 + j];
    const s = Math.sign(v);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const u = s * y[(i + di) * n2 + j + dj];
        // No empate fica o primeiro.
        if (u > s * v || (u === s * v && (di < 0 || (di === 0 && dj < 0)))) return false;
      }
    }
    return true;
  }

  // Todos os picos com |y| acima do corte, do mais forte para o mais fraco.
  function achar(e, corte) {
    const { y } = e;
    const [n1, n2] = [e.f1.n, e.f2.n];
    const minimo = Math.max(corte, RUIDOS * e.ruido);
    const { coluna, linha } = (e.ruidosPorLinha ??= ruidos(e));
    const achados = [];
    for (let i = 1; i < n1 - 1; i++) {
      for (let j = 1; j < n2 - 1; j++) {
        const a = Math.abs(y[i * n2 + j]);
        if (a < minimo || a < RUIDOS_DA_LINHA * coluna[j] || a < RUIDOS_DA_LINHA * linha[i]) continue;
        if (maximo(y, n1, n2, i, j)) achados.push(topo(e, i, j));
      }
    }
    achados.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    return semOndulacao(e, achados);
  }

  function semOndulacao(e, picos) {
    const largo2 = Math.max(2, 8 / (Math.abs(e.f2.passo) * e.f2.mhz)); // 8 Hz em pontos
    return picos.filter((p, k) => !picos.slice(0, k).some((q) => {
      if (Math.abs(p.v) > ONDULACAO * Math.abs(q.v)) return false;
      const [di, dj] = [Math.abs(p.i - q.i), Math.abs(p.j - q.j)];
      return (dj <= largo2 && di <= ALCANCE_DA_ONDULACAO) || (di <= 1.5 && dj <= ALCANCE_DA_ONDULACAO);
    }));
  }

  const alcance = (eixo) => (eixo.nuc === "1H" && eixo.unidade !== "Hz"
    ? Math.max(1.5, JUNTAR_HZ / (Math.abs(eixo.passo) * eixo.mhz)) : 2.5);

  // Junta os picos do mesmo multipleto. Cada grupo: {i, j, v}, no centro ponderado pela altura.
  function juntar(e, picos) {
    const [a1, a2] = [alcance(e.f1), alcance(e.f2)];
    const grupos = [];
    for (const p of picos) {
      const perto = grupos.find((g) => Math.sign(g.v) === Math.sign(p.v)
        && g.membros.some((m) => Math.abs(m.i - p.i) <= a1 && Math.abs(m.j - p.j) <= a2));
      if (perto) perto.membros.push(p);
      else grupos.push({ v: p.v, membros: [p] });
    }
    return grupos.map(({ v, membros }) => {
      const peso = membros.reduce((s, m) => s + Math.abs(m.v), 0);
      const media = (eixo) => membros.reduce((s, m) => s + m[eixo] * Math.abs(m.v), 0) / peso;
      return { i: media("i"), j: media("j"), v };
    });
  }

  const listar = (e, corte) => {
    let grupos = juntar(e, achar(e, corte));
    if (Experimento.homonuclear(e)) grupos = semDiagonal(e, grupos);
    return grupos.sort((a, b) => a.j - b.j || a.i - b.i);
  };

  const deltas = (e, g) => ({ d2: Eixo.ppm(e.f2, g.j), d1: Eixo.ppm(e.f1, g.i) });

  const naDiagonal = (e, g) => {
    const { d2, d1 } = deltas(e, g);
    return Math.abs(d2 - d1) <= Math.max(JUNTAR_HZ / e.f2.mhz, 2.5 * Math.abs(e.f1.passo));
  };

  // Tira a diagonal e fica com um pico de cada par simétrico, o de maior δ em F2.
  function semDiagonal(e, grupos) {
    const fora = grupos.filter((g) => !naDiagonal(e, g)).map((g) => ({ ...g, ...deltas(e, g) }));
    const folga = Math.max(1.5 * JUNTAR_HZ / e.f2.mhz, 2.5 * Math.abs(e.f1.passo));
    const par = (g) => fora.find((h) => h !== g && Math.abs(h.d2 - g.d1) <= folga && Math.abs(h.d1 - g.d2) <= folga);
    return fora.filter((g) => g.d2 > g.d1 || !par(g))
      .map((g) => ({ i: g.i, j: g.j, v: g.v, simetrico: Boolean(par(g)) }));
  }

  // O máximo local mais alto a até (r1, r2) pontos do clique; null se ali só há ruído.
  function perto(e, i, j, r1, r2) {
    const [n1, n2] = [e.f1.n, e.f2.n];
    let melhor = null;
    for (let a = Math.max(1, Math.ceil(i - r1)); a <= Math.min(n1 - 2, i + r1); a++) {
      for (let b = Math.max(1, Math.ceil(j - r2)); b <= Math.min(n2 - 2, j + r2); b++) {
        const v = Math.abs(e.y[a * n2 + b]);
        if (v > 5 * e.ruido && (!melhor || v > Math.abs(melhor.v)) && maximo(e.y, n1, n2, a, b)) melhor = topo(e, a, b);
      }
    }
    return melhor;
  }

  // No HMBC, dois sinais no mesmo carbono, um de cada lado de um sinal do HSQC, são o ¹J que escapou do filtro.
  function umaLigacao(e, g, hsqc) {
    const { d2, d1 } = deltas(e, g);
    const folga1 = Math.max(0.6, 1.5 * Math.abs(e.f1.passo));
    const folga2 = Math.max(20 / e.f2.mhz, 2 * Math.abs(e.f2.passo));
    return hsqc.some(({ d2: h, d1: c }) => {
      const meio = Math.abs(d2 - h) * e.f2.mhz;
      if (Math.abs(d1 - c) > folga1 || meio < J_CH[0] / 2 - 20 || meio > J_CH[1] / 2 + 20) return false;
      const outro = perto(e, g.i, Eixo.indice(e.f2, 2 * h - d2), 1.5, 2 * folga2 / Math.abs(e.f2.passo));
      if (!outro || Math.abs(outro.v) < 0.25 * Math.abs(g.v) || Math.abs(outro.v) > 4 * Math.abs(g.v)) return false;
      // Os dois lados de um multipleto podem não ser iguais: o que vale é a distância entre eles e o centro.
      const d = deltas(e, outro).d2;
      const j = Math.abs(d2 - d) * e.f2.mhz;
      return j >= J_CH[0] && j <= J_CH[1] && Math.abs((d2 + d) / 2 - h) <= folga2;
    });
  }

  return { achar, listar, perto, deltas, umaLigacao, naDiagonal };
})();

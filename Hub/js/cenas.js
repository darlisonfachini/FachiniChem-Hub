// As cenas vivas das janelas da árvore: uma por ferramenta, com a chave igual ao nome dela em js/ferramentas.js.
// Uma ferramenta sem cena aqui mostra a figura dela, parada.
//
// Cada cena desenha em volta do ponto (0, 0), em um espaço de 340 por 280, com y para baixo, e recebe:
//   v: quanto a janela está aberta, de 0 a 1    t, dt: tempo e passo, em segundos
//   manda: o mouse está comandando              X, Y: onde ele está, no espaço da cena (o que ele comanda fica embaixo dele)
// Com dt = 0 a cena fica parada como estava. Ela devolve as duas linhas de leitura da janela aberta.
const DESENHO = (() => {
  const COR = { C: '#e9e7e4', N: '#ffc0a3', O: '#ff8752', H: '#b9b4ae' }, PRETO = [10, 10, 9], SINAL = '#ff9b71', TEXTO = '#f1f0ee', APOIO = '#c9c5c0', CINZA = '#7d7873';
  const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mistura = (a, b, t) => a + (b - a) * t;
  const suave = t => { t = limita(t); return t * t * (3 - 2 * t); }, chega = t => 1 - (1 - limita(t)) ** 4;
  const num = (v, casas = 1) => { const s = v.toFixed(casas); return (+s === 0 ? s.replace('-', '') : s).replace('.', ',').replace('-', '−'); };
  const guardadas = {}, rgb = h => guardadas[h] ||= [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const tinta = c => `rgb(${c.map(Math.round).join()})`, entre = (a, b, t) => a.map((v, i) => mistura(v, b[i], t));
  return { COR, PRETO, SINAL, TEXTO, APOIO, CINZA, limita, mistura, suave, chega, num, rgb, tinta, entre };
})();

const CENAS = (() => {
  const { COR, PRETO, SINAL, TEXTO, APOIO, CINZA, limita, mistura, suave, num, rgb, tinta, entre } = DESENHO, { sin, cos, PI, abs, max, min, exp, hypot, atan2, sqrt } = Math;
  let g;

  // ---- Peças comuns
  const NIVEIS = 12, prontas = {};
  // Esferas prontas em 12 luzes: quanto mais longe, mais perto do preto.
  function esfera(el, luz) {
    const n = Math.round(limita(luz) * (NIVEIS - 1)), chave = el + n; if (prontas[chave]) return prontas[chave];
    const e = document.createElement('canvas'), k = e.getContext('2d'), c = rgb(COR[el]), f = .3 + .7 * n / (NIVEIS - 1), cor = q => tinta(entre(PRETO, entre(c, [255, 255, 255], max(0, q)).map(v => v * (1 + min(0, q))), f));
    e.width = e.height = 192; const d = k.createRadialGradient(69, 61, 4, 88, 85, 105); d.addColorStop(0, cor(.55)); d.addColorStop(.28, cor(.06)); d.addColorStop(.62, cor(-.32)); d.addColorStop(1, cor(-.8));
    k.fillStyle = d; k.beginPath(); k.arc(96, 96, 94, 0, 7); k.fill(); return prontas[chave] = e;
  }
  const bola = (el, x, y, r, luz = 1) => r > .1 && g.drawImage(esfera(el, luz), x - r, y - r, 2 * r, 2 * r);
  const ponto = (x, y, r, cor) => { g.fillStyle = cor; g.beginPath(); g.arc(x, y, max(0, r), 0, 7); g.fill(); };
  // Destaque de um átomo: um anel, para a cor continuar dizendo só qual é o elemento.
  const anel = (x, y, r) => { g.strokeStyle = SINAL; g.lineWidth = 2.2; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
  const risco = (pts, cor, larg = 2, tracejado) => { g.strokeStyle = cor; g.lineWidth = larg; g.lineJoin = g.lineCap = 'round'; if (tracejado) g.setLineDash(tracejado); g.beginPath(); for (const p of pts) g.lineTo(p[0], p[1]); g.stroke(); if (tracejado) g.setLineDash([]); };
  const letra = (s, x, y, cor = APOIO, tam = 12, lado = 'center') => { g.font = `500 ${tam}px "IBM Plex Sans", sans-serif`; g.textAlign = lado; g.fillStyle = cor; g.fillText(s, x, y); };
  const com = (alfa, f) => { if (alfa <= .01) return; const a = g.globalAlpha; g.globalAlpha = a * limita(alfa); f(); g.globalAlpha = a; };
  const lorentz = (x, picos, larg) => { let v = 0; for (const [c, h] of picos) v += h / (1 + ((x - c) / larg) ** 2); return v; };
  const curva = (x0, x1, f, passo = 1) => { const p = []; for (let x = x0; x <= x1; x += passo) p.push([x, f(x)]); return p; };
  const gira = (a, b) => { const [ca, sa, cb, sb] = [cos(a), sin(a), cos(b), sin(b)]; return ([X, Y, Z]) => { const x = X * ca + Z * sa, z = -X * sa + Z * ca; return [x, Y * cb - z * sb, Y * sb + z * cb]; }; };
  // Chega perto do alvo: quase na hora sob o mouse, devagar sozinha.
  const segue = (v, alvo, dt, manda) => v + (alvo - v) * (1 - exp(-dt * (manda ? 45 : 7)));
  // Régua na base da cena, com o botão embaixo do mouse.
  const regua = (v, X, um, dois) => com(v, () => { risco([[-150, 128], [150, 128]], CINZA, 2); ponto(limita(X, -150, 150), 128, 6, SINAL); letra(um, -150, 119, APOIO, 11, 'left'); letra(dois, 150, 119, APOIO, 11, 'right'); });
  const perto = (lista, x) => lista.reduce((m, v, i) => abs(v - x) < abs(lista[m] - x) ? i : m, 0);

  // ==== Química fundamental ====

  // Superfície de van der Waals da cafeína em pontos, com o esqueleto dentro.
  const perfil = (() => {
    const VDW = { C: 1.7, N: 1.55, O: 1.52, H: 1.2 }, PONTOS = []; let volta = 0;
    CAFEINA.atomos.forEach(([e, ...p], i) => { const n = 130; for (let k = 0; k < n; k++) { const y = 1 - 2 * (k + .5) / n, r = sqrt(1 - y * y), f = k * 2.39996 + i, q = [p[0] + cos(f) * r * VDW[e], p[1] + y * VDW[e], p[2] + sin(f) * r * VDW[e]];
      if (CAFEINA.atomos.every(([e2, ...c], j) => j === i || hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) > VDW[e2])) PONTOS.push([q, e]); } });
    const tons = {}; for (const e of 'CNOH') tons[e] = Array.from({ length: 16 }, (_, i) => tinta(entre(PRETO, rgb(e === 'H' ? '#bdb8b2' : COR[e]), .1 + .9 * i / 15)));
    return ({ v, t, dt, X, Y }) => {
      const x = limita(X / 340 + .5), y = limita(Y / 280 + .5);
      // Aberta, a molécula vira de frente antes de obedecer ao mouse.
      volta += dt * .35 * (1 - v) - atan2(sin(volta + .3), cos(volta + .3)) * min(1, dt * 5 * v);
      const r = gira(volta + ((x - .5) * 2.6 + .16 * sin(t * .9)) * v, -.45 + ((y - .5) * 2 + .1 * sin(t * .7)) * v), k = 28, tudo = PONTOS.map(([p, e]) => [r(p), e]).sort((a, b) => a[0][2] - b[0][2]), esq = CAFEINA.atomos.map(([e, ...p]) => [r(p), e]);
      const pontos = frente => { for (const [p, e] of tudo) if ((p[2] > 0) === frente) ponto(p[0] * k, -p[1] * k, (e === 'O' || e === 'N' ? 1.7 : 1.35) * (1 + p[2] * .05), tons[e][Math.round(limita(.5 + p[2] * .13) * 15)]); };
      pontos(false); const cor = tinta(entre(PRETO, rgb(TEXTO), .34 + .5 * v));
      for (const [a, b] of CAFEINA.ligacoes) { const [p, e] = esq[a], [q, e2] = esq[b]; if (e !== 'H' && e2 !== 'H') risco([[p[0] * k, -p[1] * k], [q[0] * k, -q[1] * k]], cor, 2.4); }
      for (const [p, e] of esq) if (e !== 'H' && e !== 'C') bola(e, p[0] * k, -p[1] * k, 7, .6 + .4 * v);
      pontos(true); return ['C₈H₁₀N₄O₂', '194,19 g/mol'];
    };
  })();

  // 25 mL de HCl 0,1 mol/L com alaranjado de metila (pKa 3,5), titulados com NaOH 0,1 mol/L.
  const solucao = (() => {
    const pH = V => { const c = (2.5 - .1 * V) / (25 + V), h = (c + sqrt(c * c + 4e-14)) / 2; return -Math.log10(h); };
    const frasco = () => { g.beginPath(); g.moveTo(-21, -88); g.lineTo(-21, -38); g.lineTo(-84, 84); g.quadraticCurveTo(-92, 104, -70, 104); g.lineTo(70, 104); g.quadraticCurveTo(92, 104, 84, 84); g.lineTo(21, -38); g.lineTo(21, -88); };
    let volume = 14, onda = 0, gota = 0;
    return ({ v, t, dt, X, Y, manda }) => {
      // Sobre a curva, o mouse escolhe o volume; sobre o frasco, puxa o nível do líquido.
      const antes = volume, xc = X + 62 * v - 112; if (manda) volume = segue(volume, limita(xc > -14 ? xc / 118 * 50 : (92 - (Y - 14)) / 1.62 - 25, 0, 50), dt, true); else volume = volume >= 52 ? 0 : volume + dt * 3.4;
      const V = limita(volume, 0, 50), p = pH(V), cor = entre(rgb('#e2452c'), rgb('#f3b63a'), 1 / (1 + 10 ** (3.5 - p))), topo = 92 - (25 + V) * 1.62;
      onda = min(5, onda * exp(-dt * 1.6) + abs(volume - antes) * (manda ? .5 : 0));
      g.save(); g.translate(-62 * v, 14);
      const vidro = tinta(entre(PRETO, rgb(APOIO), .75)); for (const s of [-1, 1]) risco([[9 * s, -400], [9 * s, -158], [2.5 * s, -142], [2.5 * s, -122]], vidro, 1.8); risco([[-20, -150], [20, -150]], vidro, 1.8);
      if (V < 50) { gota += dt * 1.5; if (gota > 1) { gota = 0; onda = max(onda, 2.2); } const q = max(0, (gota - .35) / .65), n = limita(gota / .3); g.fillStyle = TEXTO; g.beginPath(); g.ellipse(0, mistura(-116, topo, q * q), 3 * n, 4 * n, 0, 0, 7); g.fill(); }
      const nivel = x => topo + sin(x * .09 + t * 7) * onda * .8 + sin(x * .045 - t * 3.1) * 1.1, sup = curva(-100, 100, nivel, 4);
      g.save(); frasco(); g.clip(); const d = g.createLinearGradient(0, topo, 0, 104); d.addColorStop(0, tinta(cor)); d.addColorStop(1, tinta(entre(cor, PRETO, .42))); g.fillStyle = d; g.beginPath(); g.moveTo(-100, 120); sup.forEach(q => g.lineTo(...q)); g.lineTo(100, 120); g.fill(); risco(sup, tinta(entre(cor, [255, 255, 255], .45)), 2); g.restore();
      g.strokeStyle = TEXTO; g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; frasco(); g.stroke(); risco([[-27, -88], [27, -88]], TEXTO, 2.6); for (const y of [20, 44, 68]) { const l = 21 + (y + 38) * .516; risco([[l - 6, y], [l - 22, y]], tinta(entre(PRETO, rgb(TEXTO), .45)), 1.4); }
      com(v * 2 - 1, () => { const X = v => 112 + v / 50 * 118, Y = p => 96 - p / 14 * 176; risco([[112, -80], [112, 96], [230, 96]], CINZA, 1.2); risco(curva(0, 50, pH, .1).map(([a, b]) => [X(a), Y(b)]), TEXTO, 2); ponto(X(V), Y(p), 5, tinta(cor)); letra('pH', 119, -74, APOIO, 11, 'left'); letra('mL de NaOH', 230, 112, APOIO, 11, 'right'); });
      g.restore(); return [`pH ${num(p)}`, `${num(V)} mL de NaOH`];
    };
  })();

  // Um gás de 6 H₂ e 4 O₂ que reage até acabar o H₂. O mouse aquece: para a direita, tudo corre mais.
  const reacao = (() => {
    const FORMA = { H2: [['H', -8.5, 0], ['H', 8.5, 0]], O2: [['O', -13, 0], ['O', 13, 0]], H2O: [['O', 0, 0], ['H', 19 * cos(.912), 19 * sin(.912)], ['H', 19 * cos(.912), -19 * sin(.912)]] }, RAIO = { O: 18, H: 11.5 };
    let mols = [], choque = null, espera = 0, fim = 0, idade = 0;
    const lugar = m => FORMA[m.tipo].map(([e, x, y]) => [e, m.x + x * cos(m.a) - y * sin(m.a), m.y + x * sin(m.a) + y * cos(m.a)]);
    const nova = (tipo, x, y, dir, vel = 34) => ({ tipo, x, y, vx: cos(dir) * vel, vy: sin(dir) * vel, a: dir * 3, w: sin(dir * 7) * 1.6 });
    const comeca = () => { mols = [...'HHHHHHOOOO'].map((e, i) => nova(e + '2', -128 + (i * 3 % 10) * 28.5, [-72, 4, 74][i % 3] + (i * 7 % 5) * 5, i * 2.4)); choque = null; espera = 1.2; fim = idade = 0; };
    comeca(); idade = .5; // a primeira já nasce à vista, mesmo parada
    return ({ v, dt, X, manda }) => {
      const calor = manda ? limita(X / 300 + .5) : .3, q = dt * (.4 + 2 * calor); idade += q; const de = tipo => mols.filter(m => m.tipo === tipo);
      for (const m of mols) { m.x += m.vx * q; m.y += m.vy * q; m.a += m.w * q; if (abs(m.x) > 146) { m.vx = -Math.sign(m.x) * abs(m.vx); m.x = Math.sign(m.x) * 146; } if (abs(m.y) > 108) { m.vy = -Math.sign(m.y) * abs(m.vy); m.y = Math.sign(m.y) * 108; } }
      mols.forEach((a, i) => mols.slice(i + 1).forEach(b => { const dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || 1, f = max(0, 46 - d) * 6 * q / d; a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f; }));
      for (const m of mols) { const s = hypot(m.vx, m.vy) || 1, k = 1 + (34 / s - 1) * min(1, q * 2); m.vx *= k; m.vy *= k; }
      if (!choque && (espera -= q) < 0 && de('H2').length > 1 && de('O2').length) {
        const o = de('O2')[0], hs = de('H2').sort((a, b) => hypot(a.x - o.x, a.y - o.y) - hypot(b.x - o.x, b.y - o.y)).slice(0, 2), cx = limita((o.x * 2 + hs[0].x + hs[1].x) / 4, -90, 90), cy = limita((o.y * 2 + hs[0].y + hs[1].y) / 4, -64, 64), dir = o.a, w = [1, -1].map(s => ({ ...nova('H2O', cx + cos(dir) * 46 * s, cy + sin(dir) * 46 * s, dir + (s < 0 ? PI : 0), 60), a: dir + (s < 0 ? PI : 0) }));
        const [O, A, B] = [o, ...hs].map(lugar), [P, Q] = w.map(lugar); mols = mols.filter(m => m !== o && !hs.includes(m)); choque = { t: 0, cx, cy, w, pares: [[O[0], P[0]], [O[1], Q[0]], [A[0], P[1]], [B[0], P[2]], [A[1], Q[1]], [B[1], Q[2]]] };
      }
      const some = min(suave(idade / .5), 1 - suave((fim - 3.2) / .5)), atomos = mols.flatMap(m => lugar(m).map(a => [...a, m.tipo]));
      if (choque) {
        choque.t += q / 1.25; const s = suave(choque.t), m = sin(PI * s), { cx, cy } = choque;
        com(1.6 * (choque.t - .42) * (choque.t > .42) * (1 - choque.t) * 4, () => { g.strokeStyle = SINAL; g.lineWidth = 2.4; g.beginPath(); g.arc(cx, cy, 20 + 85 * suave((choque.t - .42) / .58), 0, 7); g.stroke(); });
        for (const [a, b] of choque.pares) { const px = mistura(a[1], b[1], s) - cx, py = mistura(a[2], b[2], s) - cy, r = m * .9, k = 1 - .3 * m; atomos.push([a[0], cx + (px * cos(r) - py * sin(r)) * k, cy + (px * sin(r) + py * cos(r)) * k]); }
        if (choque.t >= 1) { mols.push(...choque.w); choque = null; espera = .7; }
      }
      const acabou = !choque && de('H2').length < 2; if (acabou) { fim += dt; if (fim > 3.8) comeca(); }
      if (acabou) { const o = de('O2')[0]; if (o) com(some * (.5 + .5 * sin(fim * 6)), () => { g.strokeStyle = SINAL; g.lineWidth = 2; g.beginPath(); g.arc(o.x, o.y, 38, 0, 7); g.stroke(); }); }
      atomos.sort((a, b) => (a[0] === 'H') - (b[0] === 'H')).forEach(([e, X, Y]) => bola(e === 'H' ? 'C' : e, X, Y, RAIO[e] * some, .88 + .12 * v));
      regua(v, manda ? X : -60, 'frio', 'quente');
      return ['2 H₂ + O₂ → 2 H₂O', acabou ? 'Sobra O₂: o limitante é o H₂' : `${de('H2').length} H₂, ${de('O2').length} O₂, ${de('H2O').length} H₂O`];
    };
  })();

  // ==== RMN ====

  // Projeção de Newman e curva de Karplus, com os mesmos coeficientes da ferramenta (Haasnoot e col., 1980).
  const karplus = (() => {
    const J = f => 7.76 * cos(f) ** 2 - 1.1 * cos(f) + 1.4; let f = 1;
    return ({ v, dt, X, Y, manda }) => {
      // Sobre a curva, o mouse escolhe φ; sobre a projeção, segura a ligação de trás.
      const cx = -88 * v; if (manda) { const alvo = X > 45 ? limita((X - 62) / 150) * 2 * PI : atan2(X - cx, -Y); f += atan2(sin(alvo - f), cos(alvo - f)) * (1 - exp(-dt * 45)); if (X > 205) f = min(f, 2 * PI - .001); } else f = (f + dt * .7) % (2 * PI);
      const R = 50, sai = 88, h = (a, r) => [cx + r * sin(a), -r * cos(a)];
      for (const k of [1, 2, 0]) { const a = f + k * 2 * PI / 3; risco([h(a, R), h(a, sai)], k ? CINZA : SINAL, 3); k ? bola('C', ...h(a, sai), 10, .45) : (bola('C', ...h(a, sai), 11, .85), anel(...h(a, sai), 16)); }
      g.fillStyle = '#1d1c1b'; g.strokeStyle = APOIO; g.lineWidth = 2.6; g.beginPath(); g.arc(cx, 0, R, 0, 7); g.fill(); g.stroke();
      const d = atan2(sin(f), cos(f)); g.strokeStyle = SINAL; g.lineWidth = 2; g.setLineDash([3, 4]); g.beginPath(); g.arc(cx, 0, 68, -PI / 2, d - PI / 2, d < 0); g.stroke(); g.setLineDash([]);
      for (const k of [1, 2, 0]) { const a = k * 2 * PI / 3; risco([[cx, 0], h(a, sai)], k ? TEXTO : SINAL, 3.4); k ? bola('C', ...h(a, sai), 11, .75) : (bola('C', ...h(a, sai), 12), anel(...h(a, sai), 17)); }
      com(v * 2 - 1, () => { const X = a => 62 + a / (2 * PI) * 150, Y = j => 78 - j * 14; risco([[62, -80], [62, 78], [212, 78]], CINZA, 1.2); risco(curva(0, 2 * PI, a => Y(J(a)), .05).map(([a, b]) => [X(a), b]), TEXTO, 2); const q = (f + 2 * PI) % (2 * PI); risco([[X(q), 78], [X(q), Y(J(q))]], SINAL, 1.4, [3, 4]); ponto(X(q), Y(J(q)), 5, SINAL); letra('³J', 69, -74, APOIO, 11, 'left'); letra('φ', 212, 93, APOIO, 11, 'right'); });
      return [`³J = ${num(J(f))} Hz`, `φ = ${Math.round(((f + 2 * PI) % (2 * PI)) * 180 / PI)}°`];
    };
  })();

  // O FID em cima e o espectro embaixo. O mouse muda a fase; sozinha, a aquisição avança e as linhas ficam finas.
  const processador = (() => {
    const F = [[5, .8], [9, .55], [10, .8], [16, 1]], XF = f => -135 + f * 14.5; let aq = .8;
    return ({ v, t, dt, X, manda }) => {
      aq = (aq + dt / 5) % 1.25; const a = manda ? 1 : limita(aq), fase = manda ? limita(X / 150, -1, 1) * PI / 2 : 0, n = manda ? (t * .35) % 1 : a;
      const fid = u => { let s = 0; for (const [f, h] of F) s += h * cos(2 * PI * f * u - fase); return -72 - s * 17 * exp(-u * 3.2); };
      const P = curva(0, 1, fid, 1 / 300).map(([u, y]) => [-150 + u * 300, y]), corte = Math.floor(n * 300);
      risco(P, '#4a4642', 1.4); risco(P.slice(0, corte + 1), TEXTO, 1.8); const c = P[min(corte, 299)]; ponto(c[0], c[1], 4, SINAL);
      const larg = 2 + 16 * exp(-a * 4.5), esp = X => { let s = 0; for (const [f, h] of F) { const d = (X - XF(f)) / larg, l = 1 / (1 + d * d); s += h * (l * cos(fase) + d * l * sin(fase)); } return 96 - s * 88 * (.35 + .65 * a); };
      risco([[-150, 104], [150, 104]], CINZA, 1.1); risco(curva(-150, 150, esp, .8), SINAL, 2.2);
      if (manda) regua(v, X, '−90°', '90°');
      return manda ? [`fase ${num(fase * 180 / PI, 0)}°`, abs(fase) < .06 ? 'Em fase' : 'Leve o botão ao meio'] : ['FID → espectro', 'Mais tempo, linhas finas'];
    };
  })();

  // Dois hidrogênios acoplados: linhas e intensidades exatas do sistema AB.
  const simulador = ({ t, X, manda }) => {
    // O mouse segura um dos dois hidrogênios.
    const J = 15, r = manda ? limita(abs(X) / 12, .3, 10.5) : 5.2 + 4.6 * cos(t * .7), dv = r * J, C = sqrt(dv * dv + J * J), linhas = [-(C + J) / 2, -(C - J) / 2, (C - J) / 2, (C + J) / 2], alt = [1 - J / C, 1 + J / C, 1 + J / C, 1 - J / C];
    const F = u => 98 - 62 * lorentz(u, linhas.map((l, i) => [l * 1.6, alt[i]]), 2.6);
    for (const s of [-1, 1]) { const m = s * dv / 2 * 1.6, [a, b] = s < 0 ? [linhas[0], linhas[1]] : [linhas[2], linhas[3]]; risco([[m, -122], [m, -100]], SINAL, 2.4); for (const l of [a, b]) risco([[m, -100], [l * 1.6, -72], [l * 1.6, -54]], SINAL, 1.8); bola('C', m, -126, 9); if (manda && s === (X < 0 ? -1 : 1)) anel(m, -126, 14 + sin(t * 4)); }
    linhas.forEach((l, i) => risco([[l * 1.6, 98], [l * 1.6, 98 - 62 * alt[i]]], 'rgb(255 155 113 / .45)', 5));
    risco([[-150, 106], [150, 106]], CINZA, 1.1); risco(curva(-150, 150, F, .8), TEXTO, 2.2);
    return [`Δν/J = ${num(r)}`, r < 4 ? 'Efeito de telhado (AB)' : 'Dois dubletos (quase AX)'];
  };

  // Acetato de etila em CDCl₃: deslocamentos de Fulmer e col., 2010 (os mesmos de Solventes e impurezas).
  const preditor = (() => {
    const A = [[-112, -34], [-64, -62], [-16, -34], [32, -62], [80, -34]], O = [-64, -112], C = [[0, 21.04, 'CH₃ do acetato'], [1, 171.36, 'C=O'], [3, 60.49, 'OCH₂'], [4, 14.19, 'CH₃ da etila']].sort((a, b) => b[1] - a[1]), XD = d => 140 - d / 180 * 280, brilho = [0, 0, 0, 0];
    return ({ t, dt, X, Y, manda }) => {
      // Sobre o espectro, vale o sinal mais perto; sobre a molécula, o carbono mais perto.
      const qual = manda ? perto(C.map(c => Y > 20 ? XD(c[1]) : hypot(A[c[0]][0] - X, A[c[0]][1] - Y)), Y > 20 ? X : 0) : Math.floor(t / 1.5) % 4;
      brilho.forEach((b, i) => brilho[i] = segue(b, +(i === qual), dt * 1.6));
      for (let i = 0; i < 4; i++) risco([A[i], A[i + 1]], TEXTO, 3); for (const s of [-3.5, 3.5]) risco([[A[1][0] + s, A[1][1]], [O[0] + s, O[1]]], TEXTO, 2.6);
      bola('O', ...O, 13); bola('O', ...A[2], 13); risco([[-150, 104], [150, 104]], CINZA, 1.2);
      for (const d of [0, 50, 100, 150]) { risco([[XD(d), 104], [XD(d), 109]], CINZA, 1.2); letra(d, XD(d), 122, APOIO, 11); }
      C.forEach(([i, d], k) => { const b = brilho[k], p = A[i], topo = 104 - 46 - 24 * b, meio = (p[1] + topo) / 2; risco([[XD(d), 104], [XD(d), topo]], tinta(entre(rgb(TEXTO), rgb(SINAL), b)), 2.6 + 1.6 * b); bola('C', ...p, 10 + 3 * b, .8 + .2 * b); com(b, () => anel(...p, 19));
        com(b, () => { const via = u => { const w = 1 - u; return [w ** 3 * p[0] + 3 * w * w * u * p[0] + 3 * w * u * u * XD(d) + u ** 3 * XD(d), w ** 3 * p[1] + 3 * w * w * u * meio + 3 * w * u * u * meio + u ** 3 * topo]; }; risco(curva(.12, 1, u => u, .04).map(([u]) => via(u)), SINAL, 1.8, [2, 5]); ponto(...via((t * .9) % 1), 3.4, TEXTO); }); });
      return [`δ ${num(C[qual][1], 2)}`, `${C[qual][2]}, acetato de etila`];
    };
  })();

  // O espectro medido em cima, o previsto espelhado embaixo. Só a estrutura certa casa todos os sinais.
  const verificador = (() => {
    const M = [-118, -62, -6, 52, 112], ERRADA = [-84, -34, 22, 28, 78], H = [.7, 1, .55, .85, 1], onde = [...M];
    return ({ t, dt, X, manda }) => {
      // O mouse segura o sinal do meio e arrasta o espectro previsto inteiro.
      const q = suave((abs((t / 6) % 2 - 1) - .2) / .55), d = limita(X - M[2], -75, 75); onde.forEach((v, i) => { onde[i] = segue(v, manda ? M[i] + d : mistura(ERRADA[i], M[i], q), dt, manda); });
      const P = onde.map((e, i) => e + sin(t * 1.7 + i * 2) * .5), casa = P.map((p, i) => abs(p - M[i]) < 3), n = casa.filter(Boolean).length;
      M.forEach((m, i) => { risco([[m, -14], [P[i], 14]], casa[i] ? SINAL : '#57534f', casa[i] ? 2.4 : 1.4, casa[i] ? null : [3, 4]); });
      risco(curva(-150, 150, X => -18 - 82 * lorentz(X, M.map((m, i) => [m, H[i]]), 2.4), .8), TEXTO, 2.2); risco(curva(-150, 150, X => 18 + 82 * lorentz(X, P.map((m, i) => [m, H[i]]), 2.4), .8), SINAL, 2.2);
      letra('medido', -150, -112, APOIO, 12, 'left'); letra('previsto', -150, 122, SINAL, 12, 'left');
      const ok = n === 5, s = 17 + sin(t * 3) * .8, cx = 132, cy = 112; g.strokeStyle = SINAL; g.fillStyle = ok ? SINAL : '#1d1c1b'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, s, 0, 7); g.fill(); g.stroke();
      ok ? risco([[cx - 7, cy], [cx - 2, cy + 6], [cx + 8, cy - 6]], '#141312', 3.2) : letra(`${n}/5`, cx, cy + 4.5, TEXTO, 13);
      return [`${n} de 5 sinais`, ok ? 'A estrutura combina' : 'Ainda não combina'];
    };
  })();

  // Uma lupa sobre espectros guardados: a semelhança é o cosseno entre as duas curvas.
  const busca = (() => {
    const PED = [[-96, .7], [-88, .7], [-14, 1], [58, .5], [66, 1], [74, .5]], BASE = [[[-120, 1], [-40, .6], [-32, .6], [92, .9]], [[-96, .66], [-88, .72], [-13, 1], [58, .5], [66, .95], [74, .52]], [[-70, .5], [-62, 1], [-54, .5], [30, .8], [108, .6]]], LINHA = [-34, 42, 118];
    const vale = p => curva(-150, 150, X => lorentz(X, p, 2.6), 1).map(q => q[1]), q = vale(PED), cosseno = b => { let s = 0, m = 0, n = 0; b.forEach((v, i) => { s += v * q[i]; m += v * v; n += q[i] ** 2; }); return s / sqrt(m * n); }, NOTA = BASE.map(b => cosseno(vale(b)));
    const desenha = () => { risco(curva(-150, 150, X => -82 - 46 * lorentz(X, PED, 2.6), 1), SINAL, 2.2); BASE.forEach((b, i) => { risco(curva(-150, 150, X => LINHA[i] - 44 * lorentz(X, b, 2.6), 1), NOTA[i] > .9 ? TEXTO : CINZA, NOTA[i] > .9 ? 2.2 : 1.7); }); };
    return ({ t, X, Y, manda }) => {
      const lx = manda ? X : 104 * sin(t * .8), ly = manda ? Y : 26 + 78 * sin(t * .37), R = 42 + sin(t * 2.2), qual = perto(LINHA.map(l => l - 18), ly);
      desenha(); g.save(); g.beginPath(); g.arc(lx, ly, R, 0, 7); g.clip(); g.fillStyle = '#23211f'; g.fillRect(lx - R, ly - R, 2 * R, 2 * R); g.translate(lx, ly); g.scale(1.7, 1.7); g.translate(-lx, -ly); desenha(); g.restore();
      g.strokeStyle = SINAL; g.lineWidth = 3.4; g.beginPath(); g.arc(lx, ly, R, 0, 7); g.stroke(); risco([[lx + R * .72, ly + R * .72], [lx + R * 1.2, ly + R * 1.2]], SINAL, 7);
      return [`${Math.round(NOTA[qual] * 100)}% de semelhança`, NOTA[qual] > .9 ? 'Este é parecido com o seu' : 'Este é diferente do seu'];
    };
  })();

  // COSY do acetato de etila: só o CH₂ e o CH₃ da etila se veem fora da diagonal.
  const cosy = (() => {
    const D = [4.12, 2.05, 1.26], PX = d => 118 - (d - .6) / 4.1 * 226, PY = d => 116 - (d - .6) / 4.1 * 196, PICOS = [[0, 2], [2, 0], [0, 0], [1, 1], [2, 2]], NOME = ['CH₂', 'CH₃ do acetato', 'CH₃ da etila']; let px = 0, py = 0;
    return ({ t, dt, X: mx, Y: my, manda }) => {
      let k = Math.floor(t / 1.7) % 5; // A cruz fica embaixo do mouse e gruda no sinal quando chega perto.
      const longe = i => hypot(PX(D[PICOS[i][0]]) - mx, PY(D[PICOS[i][1]]) - my); if (manda) k = PICOS.reduce((m, _, i) => longe(i) < longe(m) ? i : m, 0);
      const [a, b] = PICOS[k], gruda = !manda || longe(k) < 17; px = segue(px, gruda ? PX(D[a]) : limita(mx, -120, 130), dt, manda); py = segue(py, gruda ? PY(D[b]) : limita(my, -86, 124), dt, manda); if (!gruda) k = -1;
      g.strokeStyle = CINZA; g.lineWidth = 1.2; g.strokeRect(-120, -86, 250, 210); risco([[-120, -92 + 6], [130, 124]], '#4a4642', 1.2, [3, 5]);
      const picos = [[PX(D[0]), .55], [PX(D[1]), 1], [PX(D[2]), .85]], lado = [[PY(D[0]), .55], [PY(D[1]), 1], [PY(D[2]), .85]];
      risco(curva(-120, 130, q => -92 - 40 * lorentz(q, picos, 2.4), 1), TEXTO, 1.8); risco(curva(-86, 124, q => -126 - 34 * lorentz(q, lado, 2.4), 1).map(([q, w]) => [w, q]), TEXTO, 1.8);
      risco([[px, -86], [px, 124]], SINAL, 1.2, [4, 4]); risco([[-120, py], [130, py]], SINAL, 1.2, [4, 4]);
      PICOS.forEach(([i, j], n) => { const fora = i !== j, on = n === k; for (let c = 0; c < 4; c++) { const r = 4 + c * 4 + sin(t * 2.4 - c * .9 + n) * .9 + (on ? 2 : 0); g.strokeStyle = fora ? SINAL : TEXTO; com(1 - c * .2, () => { g.lineWidth = 1.7; g.beginPath(); g.ellipse(PX(D[i]), PY(D[j]), r * 1.1, r * .9, 0, 0, 7); g.stroke(); }); } });
      if (!gruda) return [`${num(.6 + (118 - px) / 226 * 4.1, 2)} × ${num(.6 + (116 - py) / 196 * 4.1, 2)} ppm`, 'Nenhum sinal aqui'];
      return [`${num(D[a], 2)} × ${num(D[b], 2)} ppm`, a === b ? `Diagonal: ${NOME[a]}` : 'CH₂ e CH₃ acoplados'];
    };
  })();

  // Cada gota de solvente que cai deixa um sinal a mais. ¹H em CDCl₃, de Fulmer e col., 2010.
  const solventes = (() => {
    const S = [[7.26, 'Clorofórmio'], [5.3, 'Diclorometano'], [3.48, 'Éter etílico'], [2.17, 'Acetona']], XD = d => 140 - d / 8.4 * 280, AM = [[XD(6.5), .5], [XD(6.42), .5], [XD(4.4), .35], [XD(1.1), .8]], REPOUSO = [.2, .3, .5, .9], alt = [...REPOUSO]; let cai = 1, qual = 3, de = XD(2.17), estava = false;
    return ({ v, dt, X, manda }) => {
      // A gota só existe com o mouse na janela: sai de onde ele está e cai no sinal mais perto dele.
      const antes = cai, alvo = manda ? perto(S.map(s => XD(s[0])), X) : qual; cai = min(1, cai + dt / 1.5);
      if (manda && (cai >= 1 || !estava || alvo !== qual)) { cai = 0; qual = alvo; de = XD(S[qual][0]); } estava = manda; if (manda && cai < .3) de = limita(X, -150, 150); if (antes < .62 && cai >= .62) alt[qual] = 1.25;
      alt.forEach((a, i) => alt[i] = a > 1 ? a - dt * 1.2 : REPOUSO[i] + (a - REPOUSO[i]) * exp(-dt * .33));
      const sinal = XD(S[qual][0]), q = limita((cai - .12) / .5), cx = mistura(de, sinal, suave(q * 1.4)), gy = mistura(-104, 88, q * q), r = 11 * v * limita(cai / .12) * (cai < .62);
      const base = curva(-150, 150, u => 96 - 118 * lorentz(u, S.map((s, i) => [XD(s[0]), alt[i] * .8]), 1.8) - (cai > .62 ? sin((abs(u - cx) - (cai - .62) * 260) * .22) * 5 * exp(-abs(u - cx) * .03) * (1 - cai) * 2 * v : 0), .8);
      risco([[-150, 104], [150, 104]], CINZA, 1.1); risco(base, SINAL, 2.4); risco(curva(-150, 150, u => 96 - 74 * lorentz(u, AM, 1.8), .8), TEXTO, 2.2);
      if (r > .3) { g.fillStyle = SINAL; g.beginPath(); g.moveTo(cx, gy - r * 1.9); g.bezierCurveTo(cx + r * .5, gy - r, cx + r, gy - r * .4, cx + r, gy + r * .1); g.arc(cx, gy + r * .1, r, 0, PI); g.bezierCurveTo(cx - r, gy - r * .4, cx - r * .5, gy - r, cx, gy - r * 1.9); g.fill(); }
      for (const d of [0, 2, 4, 6, 8]) letra(d, XD(d), 121, APOIO, 11);
      return [`δ ${num(S[qual][0], 2)}`, `${S[qual][1]} em CDCl₃`];
    };
  })();

  // O mesmo quarteto e tripleto em campos diferentes: J fica igual em Hz (a lente mostra) e encolhe em ppm.
  const conversor = (() => {
    let nu = 300, giro = 0; return ({ v, t, dt, X: mx, manda }) => {
      nu = segue(nu, manda ? mistura(60, 1000, limita(mx / 300 + .5)) : 520 + 440 * sin(t * .6 - 1), dt, manda); giro += dt * (1.2 + nu / 160);
      const J = 7 / nu * 62, B = nu / 42.577, larg = max(1.1, 1.1 / nu * 62 * 2), X = [-72, 78], picos = [...[-1.5, -.5, .5, 1.5].map((m, i) => [X[0] + m * J * 4, [1, 3, 3, 1][i] / 3]), ...[-1, 0, 1].map((m, i) => [X[1] + m * J * 4, [1, 2, 1][i] / 2 * 1.25])];
      risco([[-150, 108], [150, 108]], CINZA, 1.1); risco(curva(-150, 150, u => 100 - 74 * lorentz(u, picos, larg), .6), TEXTO, 2.2);
      // O spin precessa em volta do campo, mais depressa quando o campo é maior.
      const f = giro, a = .5, h = 74, py = -34, px = h * sin(a) * cos(f), pz = h * sin(a) * sin(f), topo = py - h * cos(a) + pz * .26, cx = 44, bx = 116;
      g.strokeStyle = '#57534f'; g.lineWidth = 1.6; g.setLineDash([3, 5]); g.beginPath(); g.ellipse(cx, py - h * cos(a), h * sin(a), h * sin(a) * .26, 0, 0, 7); g.stroke(); g.setLineDash([]);
      const alto = 30 + 78 * nu / 1000; risco([[bx, -26], [bx, -26 - alto]], SINAL, 4); risco([[bx - 7, -26 - alto + 9], [bx, -26 - alto], [bx + 7, -26 - alto + 9]], SINAL, 4); letra('B₀', bx + 20, -30, SINAL, 15);
      risco([[cx, py], [cx + px, topo]], TEXTO, 4); bola('O', cx, py, 15); ponto(cx + px, topo, 6, SINAL);
      // A lente amplia o quarteto em Hz: as quatro linhas ficam sempre a 7 Hz, por mais estreito que ele esteja em ppm.
      const lx = -90, ly = -72, R = 50, passo = 21, meio = J * 6 + 5, alturaQ = 94 - 74 * max(lorentz(X[0], picos, larg), lorentz(X[0] + J * 2, picos, larg));
      for (const s of [-1, 1]) risco([[lx + s * R * .8, ly + R * .6], [X[0] + s * meio, alturaQ]], '#7d7873', 1.4, [3, 5]);
      ponto(lx, ly, R, '#0a0a09'); g.save(); g.beginPath(); g.arc(lx, ly, R, 0, 7); g.clip();
      risco(curva(lx - R, lx + R, u => ly + 27 - 40 * lorentz(u, [-1.5, -.5, .5, 1.5].map((m, i) => [lx + m * passo, [1, 3, 3, 1][i] / 3]), 1.5), .4), TEXTO, 2); g.restore(); anel(lx, ly, R);
      for (const s of [-.5, .5]) risco([[lx + s * passo, ly - 24], [lx + s * passo, ly - 18]], SINAL, 1.6); risco([[lx - passo / 2, ly - 21], [lx + passo / 2, ly - 21]], SINAL, 1.6); letra('7 Hz', lx, ly - 29, SINAL, 13);
      regua(v, (nu - 60) / 940 * 300 - 150, '60 MHz', '1000 MHz');
      return [`${num(nu, 0)} MHz = ${num(B, 2)} T`, `J = 7 Hz = ${num(7 / nu, 3)} ppm`];
    };
  })();

  // ==== Calculadoras ====

  // O raio que gira no círculo desenha o seno.
  const cientifica = (() => {
    let a = 1, b = 1.7, f = .9; return ({ t, dt, X: mx, Y: my, manda }) => {
      // Sobre o círculo, a ponta do raio fica no mouse; sobre a onda, um ponto anda na curva embaixo dele.
      const cx = -96, segura = manda && mx < -26; a = segue(a, segura ? limita(hypot(mx - cx, my) / 48, .3, 1.5) : .95 + .2 * sin(t * .5), dt, segura); b = segue(b, 1.7 + .9 * sin(t * .37), dt);
      if (segura) { const alvo = atan2(-my, mx - cx); f += atan2(sin(alvo - f), cos(alvo - f)) * (1 - exp(-dt * 45)); } else f += dt * 1.7; f = (f + 2 * PI) % (2 * PI);
      const R = 48 * a, px = cx + R * cos(f), py = -R * sin(f); risco([[-160, 0], [160, 0]], '#57534f', 1.2); risco([[cx, -74], [cx, 74]], '#57534f', 1.2); risco([[-26, -74], [-26, 74]], '#57534f', 1.2);
      g.strokeStyle = TEXTO; g.lineWidth = 2.4; g.beginPath(); g.arc(cx, 0, R, 0, 7); g.stroke(); g.fillStyle = 'rgb(255 155 113 / .22)'; g.beginPath(); g.moveTo(cx, 0); g.arc(cx, 0, R * .42, -f, 0); g.fill();
      risco([[cx, 0], [px, py]], SINAL, 3); risco([[px, py], [-26, py]], SINAL, 1.5, [3, 5]); risco(curva(-26, 160, X => -R * sin(f - (X + 26) / 30 * b), 1), TEXTO, 2.6); ponto(px, py, 6, SINAL); ponto(-26, py, 6, SINAL);
      if (manda && !segura) { const u = limita(mx, -26, 160), w = f - (u + 26) / 30 * b; risco([[u, 0], [u, -R * sin(w)]], SINAL, 1.5, [3, 5]); ponto(u, -R * sin(w), 7, TEXTO); }
      return [`f(x) = ${num(a, 2)} sen(${num(b)}x)`, `sen ${Math.round(f * 180 / PI)}° = ${num(sin(f), 2)}`];
    };
  })();

  // Retângulos pelo ponto médio sob o seno, de 0 a π. A área exata é 2.
  const calculo = (() => {
    let n = 12; return ({ t, dt, X: mx, manda }) => {
      n = segue(n, 3 + 34 * suave(.5 - .5 * cos(t * .55)), dt); const N = Math.round(n), X = u => -140 + u / PI * 280, Y = w => 92 - w * 172, h = PI / N; let soma = 0;
      // O mouse escolhe até onde vai a integral.
      const varre = manda ? limita((mx + 140) / 280) : (t * .22) % 1, ate = varre * PI; for (let i = 0; i < N; i++) { const w = sin((i + .5) * h), perto = manda ? .75 * ((i + .5) / N < varre) : max(0, 1 - abs((i + .5) / N - varre) * 7); soma += w * h; g.fillStyle = tinta(entre(rgb('#1d1c1b'), rgb(SINAL), .32 + .5 * perto)); g.strokeStyle = SINAL; g.lineWidth = 1.2; g.beginPath(); g.rect(X(i * h), Y(w), 280 / N, 92 - Y(w)); g.fill(); g.stroke(); }
      risco([[-155, 92], [155, 92]], CINZA, 1.4); risco(curva(0, PI, sin, .03).concat([[PI, 0]]).map(([u, w]) => [X(u), Y(w)]), TEXTO, 2.8); if (manda) risco([[X(ate), Y(0)], [X(ate), Y(sin(ate))]], TEXTO, 2); ponto(X(ate), Y(sin(ate)), 6, TEXTO); letra('0', -140, 110, APOIO, 12); letra('π', 140, 110, APOIO, 12);
      if (manda) return [`∫ sen x dx = ${num(1 - cos(ate), 3)}`, `de 0 a ${num(ate, 2)}`];
      return [`${N} retângulos: ${num(soma, 4)}`, '∫ sen x dx, de 0 a π = 2'];
    };
  })();

  // Uma matriz deforma o plano. O laranja é a área que vale o determinante.
  const algebra = (() => {
    let p = 1.4, q = .5; return ({ t, dt, X, Y, manda }) => {
      // A ponta da seta laranja, que é a primeira coluna da matriz, fica no mouse.
      const k = 46; p = segue(p, manda ? limita(X / k, -3.4, 3.4) : 1.1 + .5 * sin(t * .6), dt, manda); q = segue(q, manda ? limita(-Y / k, -2.7, 2.7) : .7 * sin(t * .83), dt, manda);
      const r = .35 * sin(t * .5), s = 1, T = (a, b) => [(p * a + r * b) * k, -(q * a + s * b) * k], det = p * s - r * q; g.save(); g.beginPath(); g.rect(-165, -128, 330, 256); g.clip();
      for (let i = -7; i <= 7; i++) { risco([[i * k, -140], [i * k, 140]], '#2b2927', 1); risco([[-180, i * k], [180, i * k]], '#2b2927', 1); risco([T(i, -8), T(i, 8)], i ? '#6b6661' : APOIO, i ? 1.1 : 1.8); risco([T(-8, i), T(8, i)], i ? '#6b6661' : APOIO, i ? 1.1 : 1.8); }
      g.fillStyle = 'rgb(255 155 113 / .38)'; g.beginPath(); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(c => g.lineTo(...T(...c))); g.fill();
      const seta = (c, cor) => { const f = atan2(c[1], c[0]); risco([[0, 0], c], cor, 4); risco([[c[0] - 11 * cos(f - .5), c[1] - 11 * sin(f - .5)], c, [c[0] - 11 * cos(f + .5), c[1] - 11 * sin(f + .5)]], cor, 4); }; seta(T(1, 0), SINAL); seta(T(0, 1), TEXTO); g.restore();
      return [`det A = ${num(det, 2)}`, `A = [${num(p)}  ${num(r)};  ${num(q)}  ${num(s, 0)}]`];
    };
  })();

  // Um fóton no visível: comprimento de onda, energia por fóton e por mol.
  const conversoes = (() => {
    const visivel = l => { const f = l < 420 ? .3 + .7 * (l - 380) / 40 : l > 660 ? .3 + .7 * (740 - l) / 80 : 1, c = l < 440 ? [(440 - l) / 60, 0, 1] : l < 490 ? [0, (l - 440) / 50, 1] : l < 510 ? [0, 1, (510 - l) / 20] : l < 580 ? [(l - 510) / 70, 1, 0] : l < 645 ? [1, (645 - l) / 65, 0] : [1, 0, 0]; return c.map(v => mistura(42, 255, v * limita(f))); };
    let l = 580, f = 0; return ({ t, dt, X: mx, manda }) => {
      l = segue(l, manda ? mistura(390, 730, limita((mx + 150) / 300)) : 560 + 160 * sin(t * .5), dt, manda); f += dt * 5; const cor = tinta(visivel(l)), k = 2 * PI / (l * .13), env = X => exp(-((X / 105) ** 4));
      risco([[-150, -28], [150, -28]], '#3f3b38', 1.2); risco(curva(-155, 155, X => -28 - 62 * env(X) * sin(k * X - f), 1), cor, 3.4);
      const topo = i => (f + PI / 2 + 2 * PI * i) / k, i = Math.ceil((-topo(0) - l * .065) / (l * .13)), a = topo(i), b = a + l * .13; risco([[a, -112], [b, -112]], TEXTO, 1.8); for (const u of [a, b]) risco([[u, -118], [u, -106]], TEXTO, 1.8); letra('λ', (a + b) / 2, -119, TEXTO, 15);
      for (let i = 0; i < 100; i++) { g.fillStyle = tinta(visivel(390 + i * 3.4)); g.fillRect(-150 + i * 3, 70, 3.3, 22); } const X = -150 + (l - 390) / 340 * 300; g.strokeStyle = TEXTO; g.lineWidth = 2.6; g.strokeRect(X - 5, 64, 10, 34); letra('400', -141, 114, APOIO, 11); letra('nm', 0, 114, APOIO, 11); letra('700', 124, 114, APOIO, 11);
      return [`${Math.round(l)} nm = ${num(1239.842 / l, 2)} eV`, `${num(119626.57 / l, 0)} kJ/mol`];
    };
  })();

  // Oscilador amortecido no plano de fase: x′ = v e v′ = −x − 0,25v. A solução sai de onde o mouse está.
  const edo = (() => {
    const K = 44, passo = (p, h) => { const f = ([a, b]) => [b, -a - .25 * b], s = (u, w, e) => [u[0] + w[0] * e, u[1] + w[1] * e], k1 = f(p), k2 = f(s(p, k1, h / 2)), k3 = f(s(p, k2, h / 2)), k4 = f(s(p, k3, h)); return [0, 1].map(i => p[i] + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])); };
    const FOLHAS = Array.from({ length: 34 }, (_, i) => ({ p: [cos(i * 2.4) * (.7 + i * .085), sin(i * 2.4) * (.5 + i * .065)], n: i })); let s0 = [2.6, 1.6];
    return ({ t, dt, X, Y, manda }) => {
      const alvo = manda ? [limita(X / K, -3.7, 3.7), limita(-Y / K, -3, 3)] : [3 * cos(t * .21), 2.2 * sin(t * .21)]; s0 = s0.map((v, i) => segue(v, alvo[i], dt, manda));
      for (let i = -3.5; i <= 3.5; i += .5) for (let j = -2.5; j <= 2.5; j += .5) { const a = j, b = -i - .25 * j, m = hypot(a, b) || 1; risco([[i * K - a / m * 7, -j * K + b / m * 7], [i * K + a / m * 7, -j * K - b / m * 7]], '#57534f', 1.3); }
      for (const f of FOLHAS) { const de = f.p; f.p = passo(f.p, dt * .9); if (hypot(...f.p) < .25) { const a = f.n * 2.4 + t; f.p = [3.4 * cos(a), 2.5 * sin(a)]; } else risco([[de[0] * K, -de[1] * K], [f.p[0] * K, -f.p[1] * K]], APOIO, 2); ponto(f.p[0] * K, -f.p[1] * K, 2.1, APOIO); }
      let p = s0; const via = [p]; for (let i = 0; i < 260; i++) via.push(p = passo(p, .07)); const T = via.map(([a, b]) => [a * K, -b * K]); risco(T, SINAL, 2.6); ponto(...T[0], 6, SINAL); ponto(...T[Math.floor((t * 34) % 260)], 5, TEXTO);
      return ['x″ + 0,25x′ + x = 0', `x(0) = ${num(s0[0])} e x′(0) = ${num(s0[1])}`];
    };
  })();

  // ==== As cinco áreas de Físico-química ====
  const pilha = (() => { let q = 0; const f = [[-88, -20], [-88, -92], [88, -92], [88, -20]], em = s => { const L = [72, 176, 72]; let d = s * 320; for (let i = 0; i < 3; i++) { if (d <= L[i]) return [mistura(f[i][0], f[i + 1][0], d / L[i]), mistura(f[i][1], f[i + 1][1], d / L[i])]; d -= L[i]; } return f[3]; };
    return ({ t, dt, X, manda }) => {
      q = segue(q, manda ? limita(X / 75, -2, 2) : 1.6 * sin(t * .5), dt, manda); const E = 1.10 + .02958 * q;
      for (const [x, cor, s, i] of [[-88, APOIO, 'Zn', 'Zn²⁺'], [88, SINAL, 'Cu', 'Cu²⁺']]) { g.fillStyle = i === 'Cu²⁺' ? `rgb(255 155 113 / ${.12 + .07 * (q + 2)})` : 'rgb(241 240 238 / .1)'; g.fillRect(x - 56, 22, 112, 82); risco([[x - 57, 0], [x - 57, 105], [x + 57, 105], [x + 57, 0]], TEXTO, 2.4); g.fillStyle = cor; g.fillRect(x - 11, -22, 22, 104); letra(s, x, 0, '#141312', 13); letra(i, x + 34, 94, APOIO, 13); }
      risco([[-46, 74], [-46, -12], [46, -12], [46, 74]], CINZA, 9); risco(f, APOIO, 2); for (let i = 0; i < 7; i++) { const p = em((t * .12 + i / 7) % 1); ponto(...p, 5, SINAL); risco([[p[0] - 2.4, p[1]], [p[0] + 2.4, p[1]]], '#141312', 1.4); }
      ponto(0, -92, 27, '#1d1c1b'); g.strokeStyle = TEXTO; g.lineWidth = 2.2; g.beginPath(); g.arc(0, -92, 27, 0, 7); g.stroke(); letra(num(E, 2), 0, -90, TEXTO, 16); letra('V', 0, -74, APOIO, 12);
      return [`E = ${num(E, 2)} V`, 'Zn e Cu a 25 °C'];
    }; })();
  const calor = (() => { let s = 0; const Y = x => 30 - 78 * exp(-(((x + 20) / 44) ** 2)) - 52 * (1 - suave((x + 60) / 130)) + 62 * suave((x + 30) / 130);
    return ({ t, dt, X, manda }) => { s = segue(s, manda ? limita(X, -145, 145) : -145 + 290 * ((t * .16) % 1), dt, manda || !manda);
      risco([[-150, -118], [-150, 122], [150, 122]], CINZA, 1.6); risco([[-145, Y(-145)], [150, Y(-145)]], CINZA, 1.2, [4, 5]); const a = risco(curva(-145, 145, Y, 2), TEXTO, 3);
      risco([[128, Y(-145) + 4], [128, Y(145) - 5]], SINAL, 2.6); risco([[121, Y(145) - 14], [128, Y(145) - 4], [135, Y(145) - 14]], SINAL, 2.6); letra('ΔH', 108, 42, SINAL, 18); letra('CH₄ + 2 O₂', -104, Y(-145) + 20, APOIO, 13); letra('CO₂ + 2 H₂O', 62, 114, APOIO, 13); ponto(s, Y(s) - 8, 8, SINAL); return ['ΔH = −890,5 kJ/mol', 'combustão do metano']; }; })();
  const embolo = (() => { const N = Array.from({ length: 34 }, (_, i) => ({ x: sin(i * 7.3) * 78, y: (i * .6180339) % 1, a: cos(i * 3.1) * 90 + 25, b: sin(i * 5.7) * .8 })); let V = 24.8;
    return ({ t, dt, Y, manda }) => { V = segue(V, manda ? limita((104 - Y) / 6.2, 8, 34) : 21 + 11 * sin(t * .6), dt, manda); const topo = 104 - V * 6.2;
      g.fillStyle = 'rgb(255 155 113 / .09)'; g.fillRect(-90, topo, 180, 104 - topo); for (const p of N) { p.x += p.a * dt; if (abs(p.x) > 82) { p.a = -Math.sign(p.x) * abs(p.a); p.x = Math.sign(p.x) * 82; } p.y += p.b * dt * 20 / V; if (p.y < 0 || p.y > 1) { p.b = p.y < 0 ? abs(p.b) : -abs(p.b); p.y = limita(p.y); } ponto(p.x, mistura(97, topo + 8, p.y), 4.5, SINAL); }
      risco([[-92, -124], [-92, 106], [92, 106], [92, -124]], TEXTO, 3); g.fillStyle = APOIO; g.fillRect(-90, topo - 13, 180, 13); g.fillRect(-6, -132, 12, max(0, topo - 13 + 132)); return [`P = ${num(24.79 / V, 2)} bar`, `V = ${num(V)} L, 1 mol a 25 °C`]; }; })();
  const meiaVida = (() => { let s = 2; const k = .25; return ({ t, dt, X, manda }) => { s = segue(s, manda ? limita((X + 145) / 24, 0, 12) : (t * 1.1) % 12, dt, manda || !manda); const px = u => -145 + u * 24, A = u => 112 - 215 * exp(-k * u), B = u => 112 - 215 * (1 - exp(-k * u));
      risco([[-145, -120], [-145, 112], [150, 112]], CINZA, 1.6); const h = Math.LN2 / k; risco([[-145, A(h)], [px(h), A(h)], [px(h), 112]], CINZA, 1.3, [4, 5]); risco(curva(0, 12, A, .1).map(([u, y]) => [px(u), y]), SINAL, 3.2); risco(curva(0, 12, B, .1).map(([u, y]) => [px(u), y]), TEXTO, 3.2);
      letra('A', -118, -86, SINAL, 17); letra('B', 128, -106, TEXTO, 17); risco([[px(s), 112], [px(s), -112]], CINZA, 1.2); ponto(px(s), A(s), 7, SINAL); ponto(px(s), B(s), 7, TEXTO); return [`[A] = ${num(exp(-k * s), 2)} mol/L`, `t = ${num(s)} min; meia-vida de ${num(h)} min`]; }; })();
  const orbital = (() => { let n = 7, volta = 0, incl = -.35; const ac = () => (n = (n * 16807) % 2147483647) / 2147483647, P = [];
    while (P.length < 1500) { const p = [ac(), ac(), ac()].map(v => (v - .5) * 36), r = hypot(...p), a = 3 * p[1] ** 2 - r * r; if (r < 18 && ac() * 5200 < a * a * exp(-2 * r / 3)) P.push([p, a > 0]); }
    return ({ v, t, dt, X, Y, manda }) => { volta = manda ? segue(volta, X / 60, dt, false) : volta + dt * .4; incl = segue(incl, manda ? limita(Y / 90, -1.5, 1.5) : -.35, dt, false); const r = gira(volta, incl), k = 8.6; for (const [p, z, s] of P.map(([p, s]) => { const q = r(p); return [q, q[2], s]; }).sort((a, b) => a[1] - b[1])) ponto(p[0] * k, -p[1] * k, 1.8 + z * .035, tinta(entre(PRETO, rgb(s ? SINAL : TEXTO), limita(.62 + z * .04, .25, 1)))); return ['Orbital 3d z²', 'n = 3 e l = 2']; }; })();

  // ==== As quatro áreas de Química analítica ====
  // Eletrodo de vidro a 25 °C: 59,16 mV por unidade de pH, com 0 mV em pH 7. O mouse escolhe o pH na reta.
  const eletrodo = (() => { let p = 7; const X = u => -145 + u * 290 / 14, Y = u => -105 + u * 15;
    return ({ t, dt, X: mx, manda }) => { p = segue(p, manda ? limita((mx + 145) / 290 * 14, 0, 14) : 7 + 5 * sin(t * .5), dt, manda); const E = (7 - p) * 59.16;
      risco([[-145, -118], [-145, 118], [150, 118]], CINZA, 1.6); letra('mV', -136, -110, APOIO, 12, 'left'); letra('pH', 148, 134, APOIO, 12, 'right');
      g.fillStyle = 'rgb(255 155 113 / .13)'; g.fillRect(-123, 52, 84, 50); for (let i = 0; i < 24; i++) com(1.2 * (1 - p / 14) * 24 - i, () => ponto(-81 + 36 * sin(i * 2.7 + t * .5), 79 + 18 * sin(i * 1.9 + t * .7), 2.6, SINAL));
      risco([[-124, 32], [-124, 103], [-38, 103], [-38, 32]], TEXTO, 2.4); risco([[-87, 74], [-87, 8], [-75, 8], [-75, 74]], TEXTO, 2); ponto(-81, 80, 9, SINAL); risco([[-81, 74], [-81, 20]], APOIO, 2);
      risco([[X(0), Y(0)], [X(14), Y(14)]], TEXTO, 3.2); risco([[X(p), Y(p)], [X(p), 118]], CINZA, 1.3, [4, 5]); ponto(X(p), Y(p), 8, SINAL);
      g.strokeStyle = APOIO; g.lineWidth = 2; g.beginPath(); g.roundRect(30, -112, 112, 44, 7); g.stroke(); letra(`${num(E, 0)} mV`, 86, -83, TEXTO, 19);
      return [`E = ${num(E)} mV`, `pH ${num(p)}, eletrodo de vidro a 25 °C`]; }; })();
  // Tempo de voo: 1 m, 20 kV, carga +1. Todos saem juntos, e o mais leve chega antes. O mouse escolhe o m/z.
  const voo = (() => { let m = 500; const X = u => -145 + (u - 100) * 290 / 900, tempo = u => .509 * sqrt(u), IONS = [195.09, 524.27, 922.01];
    return ({ t, dt, X: mx, manda }) => { m = segue(m, manda ? limita((mx + 145) / 290 * 900 + 100, 100, 1000) : 550 + 330 * sin(t * .45), dt, manda); const r = (t * 5) % 21, lugar = u => -122 + 250 * min(1, r / tempo(u));
      risco([[-136, -118], [140, -118]], CINZA, 1.6); risco([[-136, -26], [140, -26]], CINZA, 1.6); risco([[-128, -106], [-128, -38]], APOIO, 5); risco([[136, -106], [136, -38]], TEXTO, 6);
      for (const [i, u] of [...IONS, m].entries()) { const x = lugar(u), y = -98 + i * 17.5, meu = i === 3, cor = meu ? SINAL : APOIO; com(r > tempo(u) + 1.5 ? 0 : 1, () => { risco([[max(-122, x - 26), y], [x, y]], cor, 1.4); ponto(x, y, 3.5 + sqrt(u) * .16, cor); }); }
      risco([[-148, 104], [148, 104]], CINZA, 1.6); for (const u of IONS) { risco([[X(u), 104], [X(u), 34]], r > tempo(u) ? TEXTO : CINZA, 3); letra(num(u, 0), X(u), 26, APOIO, 12); } letra('m/z', 146, 122, APOIO, 12, 'right');
      risco([[X(m), 104], [X(m), 36]], SINAL, 2.6); ponto(X(m), 104, 6, SINAL); return [`m/z ${num(m, 0)}`, `chega em ${num(tempo(m))} µs (1 m, 20 kV)`]; }; })();
  // Infravermelho da água (vapor): 3657, 1595 e 3756 cm⁻¹. O mouse escolhe o número de onda, e a molécula vibra na banda mais perto.
  const infravermelho = (() => { let n = 1595; const X = u => 145 - (u - 1000) * 290 / 3000, BANDAS = [[1595, 1, 'deformação angular'], [3657, .1, 'estiramento simétrico'], [3756, .75, 'estiramento assimétrico']], PICOS = BANDAS.map(([u, h]) => [X(u), h * 74]);
    return ({ t, dt, X: mx, manda }) => { n = segue(n, manda ? limita(1000 + (145 - mx) / 290 * 3000, 1000, 4000) : 2600 + 1300 * sin(t * .35), dt, manda); const k = perto(BANDAS.map(b => b[0]), n), longe = abs(BANDAS[k][0] - n), a = exp(-((longe / 140) ** 2)), q = a * sin(t * (k ? 17 : 10)), Y = x => 30 + lorentz(x, PICOS, 3.2);
      const H = s => { const f = .912 + (k === 0 ? .2 * q : 0), l = 66 + (k === 1 ? 12 * q : k === 2 ? 12 * q * s : 0); return [s * l * sin(f), -96 + l * cos(f)]; }; for (const s of [-1, 1]) { risco([[0, -96], H(s)], APOIO, 6); bola('H', ...H(s), 17); } bola('O', 0, -96, 27);
      risco([[-148, 118], [148, 118]], CINZA, 1.6); risco(curva(-148, 148, Y, .5), TEXTO, 2.6); letra('4000', -145, 134, APOIO, 11, 'left'); letra('cm⁻¹', 0, 134, APOIO, 11); letra('1000', 145, 134, APOIO, 11, 'right');
      risco([[X(n), 118], [X(n), 18]], SINAL, 1.8); ponto(X(n), Y(X(n)), 6.5, SINAL); return [`${num(n, 0)} cm⁻¹`, longe < 140 ? `água: ${BANDAS[k][2]}` : 'água: sem banda aqui']; }; })();
  // Gravimetria: o cloreto pesado como AgCl, contra um peso de 0,500 g. O mouse puxa o prato da amostra.
  const balanca = (() => { let s = 0; const B = 104, fio = 82;
    return ({ t, dt, Y, manda }) => { s = segue(s, manda ? limita((Y + 12) / B, -.32, .32) : .2 * sin(t * .8), dt, manda); const m = .5 + .9 * s, c = sqrt(1 - s * s), lados = [[-B * c, -94 + B * s], [B * c, -94 - B * s]];
      risco([[0, -94], [0, 112]], APOIO, 5); risco([[-58, 114], [58, 114]], TEXTO, 6); risco([[-26, 40], [26, 40]], CINZA, 1.6); risco([[0, -94], [-s * 128, -94 + c * 128]], SINAL, 2.2); risco(lados, TEXTO, 5); ponto(0, -94, 7, SINAL);
      for (const [i, [x, y]] of lados.entries()) { const b = y + fio; risco([[x - 38, b], [x, y], [x + 38, b]], CINZA, 1.6);
        if (i) { g.fillStyle = APOIO; g.fillRect(x - 15, b - 25, 30, 25); g.fillRect(x - 6, b - 33, 12, 9); letra('0,500 g', x, b + 26, APOIO, 13); }
        else { const h = 14 + 34 * (m - .2); g.fillStyle = TEXTO; g.beginPath(); g.moveTo(x - 30, b); g.quadraticCurveTo(x - 8, b - h * 1.1, x, b - h); g.quadraticCurveTo(x + 8, b - h * 1.1, x + 30, b); g.fill(); letra('AgCl', x, b + 26, APOIO, 13); }
        risco([[x - 42, b], [x + 42, b]], TEXTO, 4); }
      return [`Cl⁻: ${num(m * .24737, 3)} g`, `em ${num(m, 3)} g de AgCl`]; }; })();

  // ==== As três áreas de Física ====
  // Lançamento a 20 m/s, sem ar, g = 9,8 m/s². Um metro vale 7 px. O mouse escolhe o ângulo, e a bola sai de novo a cada volta.
  const lancamento = (() => { let a = .9, u = 0; const V = 20, G = 9.8, M = 7, X0 = -143, Y0 = 104, alcance = a => V * V * sin(2 * a) / G, lugar = (a, s) => [X0 + V * cos(a) * s * M, Y0 - (V * sin(a) * s - G * s * s / 2) * M], voo = a => 2 * V * sin(a) / G;
    const arco = a => Array.from({ length: 41 }, (_, i) => lugar(a, voo(a) * i / 40));
    return ({ t, dt, X, Y, manda }) => { a = segue(a, manda ? limita(atan2(Y0 - Y, max(1, X - X0)), .18, 1.4) : .8 + .42 * sin(t * .45), dt, manda); u = (u + dt * .75) % (voo(a) + .5); const s = min(u, voo(a)), [x, y] = lugar(a, s), fim = X0 + alcance(a) * M;
      for (const f of [30, 45, 60, 75]) com(.4, () => risco(arco(f * PI / 180), CINZA, 1.4, [3, 6])); risco([[-150, Y0 + 8], [152, Y0 + 8]], APOIO, 2.4); risco(arco(a), TEXTO, 2.8);
      risco([[X0, Y0 + 20], [fim, Y0 + 20]], SINAL, 2); for (const q of [X0, fim]) risco([[q, Y0 + 15], [q, Y0 + 25]], SINAL, 2);
      const seta = (dx, dy, cor) => { const l = hypot(dx, dy); if (l < 7) return; const f = atan2(dy, dx); risco([[x, y], [x + dx, y + dy]], cor, 2.2); risco([-.5, 0, .5].map(d => [x + dx - (d ? 7 * cos(f + d) : 0), y + dy - (d ? 7 * sin(f + d) : 0)]), cor, 2.2); };
      seta(V * cos(a) * 1.9, 0, APOIO); seta(0, -(V * sin(a) - G * s) * 1.9, SINAL); ponto(x, y, 8, SINAL);
      return [`alcance de ${num(alcance(a))} m`, `${num(a * 180 / PI, 0)}° a 20 m/s, sem ar`]; }; })();
  // Onda estacionária em corda presa nas pontas: 0,65 m, com o fundamental em 110 Hz. O mouse escolhe o harmônico; o tempo passa devagar.
  const corda = (() => { let n = 3, alto = 1; const X0 = -145, C = 290;
    return ({ t, dt, X, manda }) => { const quer = manda ? 1 + Math.floor(limita((X + 150) / 300, 0, .999) * 6) : 1 + Math.floor(t / 3.2) % 6; if (quer !== n && dt) { alto = max(0, alto - dt * 7); if (!alto) n = quer; } else if (dt) alto = min(1, alto + dt * 4);
      const onda = f => curva(X0, X0 + C, x => -8 + 74 * alto * f * sin(n * PI * (x - X0) / C), 2), f = cos(t * (2.4 + n * .7)); for (const e of [-1, 1]) risco(onda(e), CINZA, 1.4, [3, 6]); for (const e of [.35, .7]) com(.28, () => risco(onda(f * e), TEXTO, 1.4)); risco(onda(f), TEXTO, 3.4);
      for (const e of [-1, 1]) risco([[e * 149, -44], [e * 149, 28]], APOIO, 6); for (let i = 1; i < n; i++) ponto(X0 + C * i / n, -8, 6, SINAL);
      for (let i = 1; i <= 6; i++) { const x = -150 + (i - .5) * 50; risco([[x, 118], [x, 118 - 5 * i]], i === n ? SINAL : CINZA, i === n ? 9 : 6); letra(`${i}`, x, 135, i === n ? SINAL : APOIO, 12); }
      return [`${num(110 * n, 0)} Hz`, `${n}º harmônico, corda de 0,65 m`]; }; })();
  // Indução: um ímã (5 A·m², como dipolo) atravessa uma bobina de 200 voltas e 4 cm de raio. Dez px valem 1 cm. A lâmpada de cada lado acende com um sentido da corrente.
  const inducao = (() => { let x = -110, e = 0; const R = 40, Y = -34, fluxo = x => 4e-7 * PI * 200 * 5 / (2 * .04) * (1 + (x / R) ** 2) ** -1.5;
    return ({ t, dt, X, manda }) => { const antes = x; x = segue(x, manda ? limita(X, -118, 118) + 6 * sin(t * 4) : 118 * sin(t * 1.1), dt, manda); if (dt) e = mistura(e, -(fluxo(x) - fluxo(antes)) / dt, 1 - exp(-dt * 12)); const f = limita(abs(e) / .06);
      const volta = (frente) => { for (let i = -3; i <= 3; i++) { g.strokeStyle = frente ? SINAL : '#8a5039'; g.lineWidth = 3.4; g.beginPath(); g.ellipse(i * 9, Y, 13, 62, 0, frente ? -PI / 2 : PI / 2, frente ? PI / 2 : PI * 1.5); g.stroke(); } };
      volta(false); g.fillStyle = '#e9e7e4'; g.fillRect(x - 50, Y - 20, 50, 40); g.fillStyle = CINZA; g.fillRect(x, Y - 20, 50, 40); letra('S', x - 27, Y + 8, '#141312', 22); letra('N', x + 27, Y + 8, '#141312', 22); volta(true);
      for (const s of [-1, 1]) { const acesa = s * e > 0 ? f : 0, cx = s * 62; risco([[s * 27, Y + 62], [s * 27, 86], [cx - s * 14, 86]], APOIO, 2.4); com(acesa * .3, () => ponto(cx, 86, 30, SINAL)); ponto(cx, 86, 14, tinta(entre(rgb('#2a2725'), rgb(SINAL), acesa))); g.strokeStyle = APOIO; g.lineWidth = 2.2; g.beginPath(); g.arc(cx, 86, 14, 0, 7); g.stroke(); }
      risco([[-76, 86], [-96, 86], [-96, 122], [96, 122], [96, 86], [76, 86]], APOIO, 2.4);
      return [`ε = ${num(e * 1000, 0)} mV`, 'ímã na bobina de 200 voltas']; }; })();

  const LISTA = {
    'Física 1': lancamento, 'Física 2': corda, 'Física 3': inducao,
    'Métodos eletroanalíticos': eletrodo, 'Espectrometria de massas': voo, 'Outros métodos espectroscópicos': infravermelho, 'Análises clássicas': balanca,
    'Eletroquímica': pilha, 'Termoquímica': calor, 'Termodinâmica e equilíbrio': embolo, 'Cinética': meiaVida, 'Estrutura e química quântica': orbital,
    'Perfil Molecular': perfil, 'Soluções, pH e tampão': solucao, 'Reações Químicas': reacao,
    'Calculadora de ³J': karplus, 'Processador Espectral': processador, 'Simulador de ¹H': simulador, 'Preditor de ¹³C': preditor, 'Verificador de Estrutura': verificador, 'Busca de Espectros': busca, 'Visualizador de RMN 2D': cosy, 'Solventes e impurezas': solventes, 'Conversor de RMN': conversor,
    'Calculadora Científica': cientifica, 'Calculadora de Cálculo Diferencial e Integral': calculo, 'Calculadora de Álgebra Linear': algebra, 'Calculadora de Conversões': conversoes, 'Calculadora de Equações Diferenciais': edo
  };
  return { tem: nome => nome in LISTA, desenha: (nome, tela, estado) => { g = tela; return LISTA[nome](estado); } };
})();

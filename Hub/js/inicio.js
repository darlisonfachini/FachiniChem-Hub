// Parte viva da página inicial: os desenhos dos quadros, que seguem o mouse, e o espectro do topo.
// Os dados (elementos e geometria da cafeína) estão em js/dados-inicio.js. A página é montada em js/pagina.js.
const INICIO = (() => {
  const novo = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };
  const num = (v, casas = 1) => v.toFixed(casas).replace('.', ',').replace('-', '−');
  const parado = { get matches() { return MOVIMENTO.reduzido; } }, limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const BRANCO = '#f1f0ee', APOIO = '#8f8a84', SINAL = '#ff9b71', PAINEL = '#1d1c1b';

  /* ---------- Os desenhos. x e y vão de 0 a 1 e dizem onde está o ponteiro. Todos têm 300 por 170. ---------- */
  function cafeina(x, y) {
    const a = (x - .5) * 3 - .3, b = (y - .5) * 1.8 - .5, [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const P = CAFEINA.atomos.map(([s, X, Y, Z]) => { const x1 = X * ca + Z * sa, z1 = -X * sa + Z * ca, y1 = Y * cb - z1 * sb, z2 = Y * sb + z1 * cb, k = 23 * (1 + z2 * .045); return { s, x: 150 + x1 * k, y: 88 - y1 * k, z: z2 }; });
    const cor = s => s === 'N' || s === 'O' ? SINAL : BRANCO, fundo = z => limita(.62 + z * .11, .3, 1), pecas = [];
    for (const [i, j, n] of CAFEINA.ligacoes) {
      const p = P[i], q = P[j], mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, L = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = -(q.y - p.y) / L, ny = (q.x - p.x) / L, h = p.s === 'H' || q.s === 'H';
      for (const d of n === 2 ? [-2.3, 2.3] : [0]) for (const [t, c] of [[p, cor(p.s)], [q, cor(q.s)]])
        pecas.push([(p.z + q.z) / 2 - .3, `<path d="M${(t.x + nx * d).toFixed(1)} ${(t.y + ny * d).toFixed(1)}L${(mx + nx * d).toFixed(1)} ${(my + ny * d).toFixed(1)}" stroke="${h ? APOIO : c}" stroke-width="${h ? 1.3 : 2.2}" stroke-linecap="round" opacity="${fundo((p.z + q.z) / 2).toFixed(2)}"/>`]);
    }
    for (const p of P) pecas.push([p.z, `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${((p.s === 'H' ? 2.4 : p.s === 'C' ? 4 : 6) * (1 + p.z * .07)).toFixed(1)}" fill="${p.s === 'H' ? APOIO : cor(p.s)}" stroke="${PAINEL}" stroke-width="1.2"/>`]);
    return [pecas.sort((m, n) => m[0] - n[0]).map(m => m[1]).join(''), 'Cafeína, C₈H₁₀N₄O₂'];
  }

  function quarteto(x) {
    const J = 2 + x * 12, passo = J * 5.4, picos = [[-1.5, 1], [-.5, 3], [.5, 3], [1.5, 1]].map(([m, h]) => [150 + m * passo, h]);
    let d = ''; const ys = [];
    for (let i = 0; i <= 600; i++) ys.push(picos.reduce((t, [c, h]) => t + h / (1 + ((i / 2 - c) / 2.4) ** 2), 0));
    ys.forEach((v, i) => { d += `${i ? 'L' : 'M'}${i / 2} ${(148 - v * 32).toFixed(1)}`; });
    const [a, b] = [picos[1][0], picos[2][0]];
    return [`<path d="M0 158H300" stroke="${APOIO}"/><path d="${d}" fill="none" stroke="${BRANCO}" stroke-width="2" stroke-linejoin="round"/><path d="M${a} 16V30M${b} 16V30M${a} 23H${b}" stroke="${SINAL}" stroke-width="1.8"/>`, `J = ${num(J)} Hz`];
  }

  const CASA = 15.4, X0 = (300 - 18 * CASA) / 2, casaDe = e => [X0 + (e[3] - 1) * CASA, 6 + (e[4] - 1) * CASA];
  function tabela(x, y) {
    const px = x * 300, py = y * 170; let perto = null, menor = Infinity;
    for (const e of ELEMENTOS) { const [a, b] = casaDe(e), d = (a + 7 - px) ** 2 + (b + 7 - py) ** 2; if (d < menor) { menor = d; perto = e; } }
    let g = '';
    for (const e of ELEMENTOS) {
      const [a, b] = casaDe(e), d = Math.hypot(e[3] - perto[3], e[4] - perto[4]), f = limita(1 - d / 4.5);
      g += `<rect x="${a + 1}" y="${b + 1}" width="${CASA - 2.6}" height="${CASA - 2.6}" rx="1" fill="${SINAL}" fill-opacity="${(f * .4).toFixed(2)}" stroke="${f > .05 ? SINAL : APOIO}" stroke-width="1" stroke-opacity="${(.6 + f * .4).toFixed(2)}"/>`;
    }
    const [a, b] = casaDe(perto), cx = limita(a + 7, 22, 278), cy = limita(b + 7, 22, 146);
    return [g + `<rect x="${cx - 21}" y="${cy - 21}" width="42" height="42" rx="3" fill="${SINAL}" stroke="${PAINEL}" stroke-width="3"/><text x="${cx}" y="${cy + 7.5}" style="font-size:21px;fill:${PAINEL}">${perto[1]}</text>`, `${perto[2]}, Z = ${perto[0]}`];
  }

  function tangente(x) {
    const f = t => t ** 3 / 3 - 2 * t, g = t => t * t - 2, u = -2.7 + x * 5.4, X = t => 150 + t * 48, Y = v => 84 - v * 27, m = g(u);
    let d = ''; for (let t = -2.95; t <= 2.951; t += .05) d += `${d ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(f(t)).toFixed(1)}`;
    const k = 58 / Math.hypot(48, m * 27);
    return [`<path d="M4 84H296M150 4V166" stroke="${APOIO}"/><path d="${d}" fill="none" stroke="${BRANCO}" stroke-width="2.2"/><path d="M${X(u - k)} ${Y(f(u) - m * k)}L${X(u + k)} ${Y(f(u) + m * k)}" stroke="${SINAL}" stroke-width="2.4" stroke-linecap="round"/><circle cx="${X(u)}" cy="${Y(f(u))}" r="5" fill="${SINAL}" stroke="${PAINEL}" stroke-width="2"/>`, `f(x) = x³/3 − 2x\nf′(${num(u)}) = ${num(m)}`];
  }

  // Velocidades das moléculas de N₂ (Maxwell-Boltzmann). O mouse muda a temperatura; a curva apagada é a de 300 K.
  function velocidades(x) {
    const T = Math.round((150 + x * 1350) / 10) * 10, pico = t => Math.sqrt(2 * 8.314462618 * t / .0280134), X = v => 8 + v * .142; // pico: a velocidade mais provável, em m/s
    const curva = t => { const p = pico(t); let d = ''; for (let v = 0; v <= 2000; v += 20) { const u = v / p; d += `${v ? 'L' : 'M'}${X(v).toFixed(1)} ${(158 - 142 * (pico(150) / p) * u * u * Math.exp(1 - u * u)).toFixed(1)}`; } return d; };
    const p = pico(T), topo = 158 - 142 * pico(150) / p, d = curva(T);
    return [`<path d="M4 158H296" stroke="${APOIO}"/><path d="${curva(300)}" fill="none" stroke="${APOIO}" stroke-width="1.4" stroke-dasharray="4 4"/><path d="${d}L292 158Z" fill="${SINAL}" fill-opacity=".14"/><path d="${d}" fill="none" stroke="${BRANCO}" stroke-width="2.2" stroke-linejoin="round"/><path d="M${X(p)} 158V${topo}" stroke="${SINAL}" stroke-width="1.8"/><circle cx="${X(p)}" cy="${topo}" r="5" fill="${SINAL}" stroke="${PAINEL}" stroke-width="2"/>`, `N₂ a ${T} K\nvelocidade mais provável: ${Math.round(p)} m/s`];
  }

  // 25 mL de ácido acético 0,100 mol/L com NaOH 0,100 mol/L, a 25 °C. O mouse escolhe o volume de base.
  const titulacao = (() => {
    const pH = v => { const T = 25 + v, a = 2.5 / T, na = .1 * v / T; let de = 0, ate = 14; for (let i = 0; i < 40; i++) { const p = (de + ate) / 2, h = 10 ** -p; if (h + na > 1e-14 / h + a * 1.75e-5 / (1.75e-5 + h)) de = p; else ate = p; } return (de + ate) / 2; };
    const X = v => 10 + v * 5.6, Y = p => 160 - p * 11.2; let d = ''; for (let v = 0; v <= 50; v += .25) d += `${d ? 'L' : 'M'}${X(v).toFixed(1)} ${Y(pH(v)).toFixed(1)}`;
    return x => { const v = limita((x * 300 - 10) / 280) * 50, p = pH(v), cx = X(v).toFixed(1), cy = Y(p).toFixed(1);
      return [`<path d="M10 6V160H294" fill="none" stroke="${APOIO}"/><path d="M${X(25)} 160V${Y(pH(25))}" stroke="${APOIO}" stroke-width="1.4" stroke-dasharray="4 4"/><path d="${d}" fill="none" stroke="${BRANCO}" stroke-width="2.2" stroke-linejoin="round"/><path d="M${cx} 160V${cy}" stroke="${SINAL}" stroke-width="1.8"/><circle cx="${cx}" cy="${cy}" r="5" fill="${SINAL}" stroke="${PAINEL}" stroke-width="2"/>`, `ácido acético + ${num(v)} mL de NaOH\npH ${num(p)}`]; };
  })();

  // Linhas de campo entre +1 µC, parada, e −1 µC, que segue o mouse. Dez unidades do desenho valem 1 cm.
  function cargas(x, y) {
    const [ax, ay] = [95, 85], R = 11; let bx = limita(x * 300, 16, 284), by = limita(y * 170, 16, 154), D = Math.hypot(bx - ax, by - ay);
    if (D < 40) { const [ux, uy] = D ? [(bx - ax) / D, (by - ay) / D] : [1, 0]; bx = ax + ux * 40; by = ay + uy * 40; D = 40; }
    const campo = (px, py) => { const r = Math.hypot(px - ax, py - ay) ** 3, s = Math.hypot(px - bx, py - by) ** 3, ex = (px - ax) / r - (px - bx) / s, ey = (py - ay) / r - (py - by) / s, m = Math.hypot(ex, ey) || 1; return [ex / m, ey / m]; };
    let linhas = '', setas = ''; const rumo = Math.atan2(by - ay, bx - ax);
    for (let i = 0; i < 16; i++) {
      const t = rumo + (i + .5) * Math.PI / 8; let px = ax + R * Math.cos(t), py = ay + R * Math.sin(t), dentro = false, andou = 0, seta = false;
      for (let k = 0; k < 400 && Math.hypot(px - bx, py - by) > R; k++) {
        const visivel = px > 0 && px < 300 && py > 0 && py < 170; if (visivel) linhas += `${dentro ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`; dentro = visivel;
        const h = visivel ? 3 : 3 + .12 * Math.hypot(px - 150, py - 85), [ux, uy] = campo(px, py), [vx, vy] = campo(px + ux * h / 2, py + uy * h / 2); px += vx * h; py += vy * h; andou += h;
        if (!seta && andou > 21) { seta = true; if (px > 6 && px < 294 && py > 6 && py < 164) setas += `<path d="M${(px - 5 * vx - 3 * vy).toFixed(1)} ${(py - 5 * vy + 3 * vx).toFixed(1)}L${px.toFixed(1)} ${py.toFixed(1)}L${(px - 5 * vx + 3 * vy).toFixed(1)} ${(py - 5 * vy - 3 * vx).toFixed(1)}"/>`; }
        if (Math.hypot(px - 150, py - 85) > 3000) break;
      }
    }
    const F = 8.9875517923e9 * 1e-12 / (D / 1000) ** 2; // D / 10 cm, em metros
    return [`<g fill="none" stroke="${BRANCO}" stroke-linecap="round" stroke-linejoin="round"><path d="${linhas}" stroke-width="1.3" opacity=".6"/><g stroke-width="1.6">${setas}</g></g><circle cx="${ax}" cy="${ay}" r="${R}" fill="${SINAL}"/><path d="M${ax - 5} ${ay}h10M${ax} ${ay - 5}v10" stroke="${PAINEL}" stroke-width="2.2"/><circle cx="${bx}" cy="${by}" r="${R}" fill="${BRANCO}"/><path d="M${bx - 5} ${by}h10" stroke="${PAINEL}" stroke-width="2.2"/>`, `+1 µC e −1 µC a ${num(D / 10)} cm\nF = ${num(F, 2)} N`];
  }

  // Um desenho por quadro: [desenho, posição de repouso]. Quadro sem desenho aqui usa a figura de AREAS.
  const VIVOS = { 'quimica-fundamental': [cafeina, .5, .5], rmn: [quarteto, .425, .5], 'tabela-periodica': [tabela, .79, .2], 'calculadora-cientifica': [tangente, .8, .5], 'fisico-quimica': [velocidades, .33, .5], 'quimica-analitica': [titulacao, .5, .5], fisica: [cargas, .65, .5] };
  const comToque = [];
  function daVida(cartao, area) {
    if (!VIVOS[area.id]) { const f = novo('div', 'figura'); f.innerHTML = area.figura; cartao.append(f); return; }
    const [desenho, rx, ry] = VIVOS[area.id];
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'vivo'); svg.setAttribute('viewBox', '0 0 300 170'); svg.setAttribute('aria-hidden', 'true');
    const medida = novo('span', 'medida'); medida.setAttribute('aria-hidden', 'true'); cartao.append(svg, medida);
    let x = rx, y = ry, ax = rx, ay = ry, quadro = 0;
    const pinta = () => { const [g, t] = desenho(x, y); svg.innerHTML = g; medida.textContent = t; };
    const anda = () => { x += (ax - x) * .16; y += (ay - y) * .16; const longe = Math.abs(ax - x) + Math.abs(ay - y) > .002; if (!longe) { x = ax; y = ay; } pinta(); quadro = longe ? requestAnimationFrame(anda) : 0; };
    const vai = (nx, ny) => { ax = limita(nx); ay = limita(ny); if (parado.matches) { x = ax; y = ay; pinta(); } else if (!quadro) quadro = requestAnimationFrame(anda); };
    cartao.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = svg.getBoundingClientRect(); vai((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
    cartao.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') vai(rx, ry); });
    comToque.push(() => { const r = svg.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) { const t = limita(1 - (r.top + r.height / 2) / innerHeight); vai(limita(rx + (t - .5) * 1.1, .05, .95), ry); } });
    pinta();
  }
  // Sem mouse, os desenhos respondem à rolagem da página.
  if (matchMedia('(hover: none)').matches) addEventListener('scroll', () => parado.matches || comToque.forEach(f => f()), { passive: true });

  /* ---------- Espectro da vanilina. δ e integrais: exemplo da Busca de Espectros. J típicos: 8,1 e 1,8 Hz. ---------- */
  const DE = 10.55, ATE = 3.35, par = (d, a, b) => [1, -1].flatMap(i => [1, -1].map(j => [d + (i * a + j * b) / 800, .25]));
  const SINAIS = [
    { id: 'cho', de: 10.15, ate: 9.49, texto: 'δ 9,82 (s, 1H): hidrogênio do aldeído', picos: [[9.82, 1]] },
    { id: 'arila', de: 7.85, ate: 7.23, texto: 'δ 7,42 (m, 2H): H-2 e H-6 do anel', picos: [...par(7.43, 8.1, 1.8), ...par(7.41, 1.8, 0)] },
    { id: 'orto', de: 7.23, ate: 6.7, texto: 'δ 7,04 (d, 1H): H-5 do anel', picos: par(7.04, 8.1, 0) },
    { id: 'oh', de: 6.7, ate: 6.1, texto: 'δ 6,36 (s, 1H): hidroxila', picos: [[6.36, 1]] },
    { id: 'ome', de: 4.26, ate: 3.66, texto: 'δ 3,96 (s, 3H): metoxila', picos: [[3.96, 3]] }
  ];
  const abertura = document.querySelector('.abertura'), traco = document.querySelector('.traco'), sinais = document.querySelector('.sinais'), molecula = document.querySelector('.molecula');
  const leitura = document.getElementById('leitura'), CONVITE = leitura.textContent;
  let L = 0, A = 0, ys = [], cursor, linha;
  const x = p => (DE - p) / (DE - ATE) * L;
  const acende = s => {
    document.querySelectorAll('.halos circle').forEach(c => c.classList.toggle('aceso', c.dataset.h === s?.id));
    SINAIS.forEach(k => k.botao.classList.toggle('aceso', k === s));
    leitura.textContent = s ? s.texto : CONVITE; leitura.classList.toggle('ativa', !!s);
  };
  for (const s of SINAIS) {
    const b = s.botao = novo('button'); b.type = 'button'; b.setAttribute('aria-label', s.texto); sinais.append(b);
    b.addEventListener('pointerenter', () => acende(s)); b.addEventListener('focus', () => acende(s)); b.addEventListener('click', () => acende(s)); b.addEventListener('blur', () => acende());
    b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') acende(SINAIS.find(k => k.botao === document.activeElement)); });
  }
  abertura.addEventListener('pointermove', e => {
    const r = abertura.getBoundingClientRect(), px = e.clientX - r.left, vivo = e.pointerType === 'mouse' && e.clientY - r.top > A - 190;
    cursor.classList.toggle('vivo', vivo); if (vivo) { cursor.setAttribute('d', `M${px} ${A - 26}V${A - 170}`); }
  });
  abertura.addEventListener('pointerleave', () => cursor.classList.remove('vivo'));
  function desenha() {
    L = abertura.clientWidth; A = abertura.clientHeight; const estreita = L <= 680, base = A - 30, alto = estreita ? 170 : 310, larg = Math.max(1.1, L / 1000);
    const picos = SINAIS.flatMap(s => s.picos).map(([p, h]) => [x(p), h]); ys = [];
    for (let i = 0; i <= L * 4; i++) { let v = 0; for (const [c, h] of picos) v += h / (1 + ((i / 4 - c) / larg) ** 2); ys.push(v); }
    const teto = Math.max(...ys), d = ys.map((v, i) => `${i ? 'L' : 'M'}${i / 4} ${(base - v / teto * alto).toFixed(1)}`).join('');
    let g = '';
    for (let p = 10; p >= 4; p--) g += `<path class="eixo" d="M${x(p)} ${base + 5}v5"/><text x="${x(p)}" y="${A - 4}">${p}</text>`;
    traco.setAttribute('viewBox', `0 0 ${L} ${A}`); traco.innerHTML = g + `<path class="cursor"/><path class="linha" d="${d}"/>`;
    cursor = traco.querySelector('.cursor'); linha = traco.querySelector('.linha');
    for (const s of SINAIS) Object.assign(s.botao.style, { left: x(s.de) + 'px', width: x(s.ate) - x(s.de) + 'px' });
    molecula.style.left = x(5.12) + 'px'; molecula.style.top = estreita ? A - 176 + 'px' : Math.max(20, base - molecula.clientHeight - 70) + 'px';
  }
  new ResizeObserver(desenha).observe(abertura); desenha();
  // Na chegada, o espectro é traçado uma vez, da esquerda para a direita, como no registrador.
  if (!parado.matches) traco.animate({ clipPath: ['inset(0 100% 0 0)', 'inset(0 0 0 0)'] }, { duration: 1100, easing: 'cubic-bezier(.3,0,.2,1)' });
  return { daVida };
})();

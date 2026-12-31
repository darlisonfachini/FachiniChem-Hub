// A árvore de uma área: o quadro no meio, as linhas e uma janela viva por ferramenta (js/cenas.js).
// A janela sob o mouse cresce e obedece a ele; as vizinhas se apertam para nada ficar coberto.
// js/pagina.js decide quando abrir e fechar, e cuida do endereço e do histórico.
const ARVORE = (() => {
  const { PRETO, SINAL, TEXTO, APOIO, limita, mistura, suave, chega, rgb, tinta, entre } = DESENHO;
  const palco = document.getElementById('arvore'), campo = palco.querySelector('.campo'), tela = palco.querySelector('.tela'), cortina = palco.querySelector('.cortina'), fundo = palco.querySelector('.grafeno'), voltar = palco.querySelector('.voltar'), casa = document.getElementById('casa'), g = tela.getContext('2d');
  const parado = { get matches() { return MOVIMENTO.reduzido; } }, semMouse = matchMedia('(hover: none)');
  const novo = (tag, classe, texto) => { const e = document.createElement(tag); e.className = classe; if (texto) e.textContent = texto; return e; };
  const ZOOM = 1.3; // quanto a janela cresce sob o mouse, em largura e em altura
  const LADOS = ['x', 'y', 'w', 'h'];
  let a = null, L = 0, A = 0, quadro = 0;

  // ---- Onde fica cada coisa
  // Fileiras da árvore; m é o quadro do meio. Com três, duas em cima e uma embaixo.
  const FILEIRAS = { 1: [[], ['m'], [0]], 2: [[], [0, 'm', 1], []], 3: [[0, 1], ['m'], [2]], 4: [[0, 1], ['m'], [2, 3]], 5: [[1, 0, 2], ['m'], [3, 4]], 6: [[0, 1, 2], ['m'], [3, 4, 5]], 7: [[0, 1, 2], [3, 'm', 4], [5, 6]], 8: [[0, 1, 2], [3, 'm', 4], [5, 6, 7]], 9: [[0, 1, 2, 3], [4, 'm', 5], [6, 7, 8]], 10: [[0, 1, 2, 3], [4, 'm', 5], [6, 7, 8, 9]] };

  // Reparte uma direção. itens: { p, s, m } (início, tamanho e mínimo em repouso). O item aberto cresce em volta
  // da âncora e os outros encolhem só o necessário. Ele sempre contém o lugar que ocupava, e o mouse não escapa.
  function reparte(itens, T, vao, aberto, W, ancora) {
    if (aberto < 0) return itens.map(i => [i.p, i.s]);
    const outros = itens.filter((_, i) => i !== aberto), min = outros.reduce((s, i) => s + i.m, 0), soma = outros.reduce((s, i) => s + i.s, 0), vaos = vao * outros.length;
    W = Math.max(itens[aberto].s, Math.min(W, T - min - vaos)); const k = soma > min ? limita((T - W - vaos - min) / (soma - min)) : 1, tam = itens.map((i, n) => n === aberto ? W : i.m + (i.s - i.m) * k), r = [];
    const antes = tam.slice(0, aberto).reduce((s, v) => s + v + vao, 0), depois = tam.slice(aberto + 1).reduce((s, v) => s + v + vao, 0);
    r[aberto] = [limita(ancora - W / 2, antes, Math.max(antes, T - depois - W)), W];
    for (let i = aberto - 1; i >= 0; i--) r[i] = [Math.min(itens[i].p + (itens[i].s - tam[i]) / 2, r[i + 1][0] - vao - tam[i]), tam[i]];
    for (let i = aberto + 1; i < itens.length; i++) r[i] = [Math.max(itens[i].p + (itens[i].s - tam[i]) / 2, r[i - 1][0] + r[i - 1][1] + vao), tam[i]];
    return r;
  }

  const larga = n => L >= 960 && A >= 600 && n <= 10;
  function planta(n, aberto, ancora) {
    if (!larga(n)) { // uma coluna, com o tronco à esquerda
      const w = Math.min(560, L - 40), x = (L - w) / 2, h = Math.min(250, Math.max(200, A * .32)), recuo = 34;
      return { coluna: true, m: { x, y: 72, w, h: 104 }, j: Array.from({ length: n }, (_, i) => ({ x: x + recuo, y: 200 + i * (h + 18), w: w - recuo, h })), fim: 200 + n * (h + 18) + 24 };
    }
    const X0 = 24, Y0 = 66, T = L - 2 * X0, U = A - Y0 - 22, F = FILEIRAS[n], comLado = F[1].length > 1, vaoH = 20, vaoV = comLado ? 26 : 38, maior = Math.max(...F.map((f, i) => i === 1 ? 0 : f.length), 3);
    const cw = Math.min(400, L * (comLado ? .25 : .29)), ch = Math.min(124, A * .16), w = Math.min(500, L * .27, (T - (maior - 1) * vaoH) / (maior + (n === 5) * .22)), usadas = F.filter((f, i) => i !== 1 && f.length).length;
    const h = comLado ? Math.min(330, (U - 2 * vaoV) / (usadas + 1)) : Math.min(350, (U - ch - 2 * vaoV) / Math.max(1, usadas));
    const naFileira = aberto === null ? -1 : F.findIndex(f => f.includes(aberto)), alto = [F[0].length ? h : 0, comLado ? h : ch, F[2].length ? h : 0], minimo = [F[0].length ? 108 : 0, comLado ? 124 : ch, F[2].length ? 108 : 0], meioY = (U - alto[1]) / 2;
    const linhas = reparte([{ p: 0, s: alto[0], m: minimo[0] }, { p: meioY, s: alto[1], m: minimo[1] }, { p: U - alto[2], s: alto[2], m: minimo[2] }], U, vaoV, naFileira, h * ZOOM, ancora ? ancora.y - Y0 : 0);
    const r = { coluna: false, comLado, j: [], fim: A };
    F.forEach((f, i) => {
      const lugar = f.length === 2 && i !== 1 ? [.5 - Math.min(600, L * .3125) / T, .5 + Math.min(600, L * .3125) / T] : f.map((_, k) => (k + .5) / f.length), itens = f.map((q, k) => { const s = q === 'm' ? cw : w * (n === 5 && a.blocos[q].f.destaque ? 1.22 : 1); return { p: i === 1 && f.length === 3 ? [0, (T - cw) / 2, T - w][k] : limita(lugar[k] * T - s / 2, 0, T - s), s, m: q === 'm' ? 236 : Math.min(150, w) }; });
      if (n === 5 && i === 0) { itens[0].p = 0; itens[1].p = (T - itens[1].s) / 2; itens[2].p = T - itens[2].s; }
      reparte(itens, T, vaoH, naFileira === i ? f.indexOf(aberto) : -1, (itens[f.indexOf(aberto)]?.s || 0) * ZOOM, ancora ? ancora.x - X0 : 0).forEach(([x, s], k) => {
        const c = { x: X0 + x, y: Y0 + linhas[i][0], w: s, h: linhas[i][1] }; if (f[k] !== 'm') r.j[f[k]] = c; else { const q = Math.min(ch, c.h); r.m = { ...c, y: c.y + (c.h - q) / 2, h: q }; }
      });
    });
    return r;
  }

  // A linha da árvore: um vão escuro a separa do grafeno; por cima, o brilho que respira, a linha vibrante e um pulso de luz que vai do meio até a ferramenta.
  const VIVA = '#ff7a3c';
  function corda(v, i, quieto, vao) {
    const forca = g.globalAlpha, larg = 4 + v * 1.4, respira = quieto ? .5 : .5 + .5 * Math.sin(a.t * 2.1); g.lineCap = 'round';
    if (vao) { g.strokeStyle = tinta(PRETO); g.lineWidth = larg + 14; g.stroke(); return; }
    g.strokeStyle = VIVA; g.globalAlpha = forca * (.1 + .16 * respira); g.lineWidth = larg + 9; g.stroke(); g.globalAlpha = forca * (.16 + .2 * respira); g.lineWidth = larg + 4; g.stroke();
    g.globalAlpha = forca; g.lineWidth = larg; g.stroke();
    if (!quieto) { g.strokeStyle = '#ffe3d3'; g.setLineDash([46, 4000]); g.lineDashOffset = 46 - (a.t * 190 + i * 260) % 900; g.lineWidth = larg - .6; g.stroke(); g.setLineDash([]); }
  }

  // ---- Um quadro da animação
  const poe = (e, r) => { e.style.left = r.x + 'px'; e.style.top = r.y + 'px'; e.style.width = r.w + 'px'; e.style.height = r.h + 'px'; };
  function mede() {
    L = palco.clientWidth; A = palco.clientHeight; const p = planta(a.blocos.length, null), alto = Math.max(p.fim, A), d = Math.min(devicePixelRatio || 1, alto > 1.5 * A ? 1.5 : 2), l = Math.round(L * d), h = Math.round(alto * d);
    if (tela.width !== l || tela.height !== h) { tela.width = l; tela.height = h; tela.style.height = campo.style.height = alto + 'px'; a.mudou = true; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, L, alto);
  }
  function passo(agora) {
    quadro = 0; if (!a) return; const quieto = parado.matches, dt = quieto ? 0 : limita((agora - a.antes) / 1000, 0, .05); a.antes = agora; a.T += quieto ? 9 : dt; a.t += dt; const real = limita((agora - a.relogio) / 1000, 0, .05); a.relogio = agora;
    if (a.saida !== null) a.saida += dt / .5; if (a.saida >= 1) return termina();
    mede(); const n = a.blocos.length, base = planta(n, null), S = a.saida === null ? 0 : a.saida, T = a.T;
    const nasce = i => (quieto ? 1 : chega((T - .4 - i * .07) / .85)) * (1 - suave(S * 1.7)), pronta = T > .4 + n * .07 + .85;
    if (S === 0) palco.dataset.estado = pronta ? 'aberta' : 'abrindo';

    // Quem está acesa. No toque, a janela mais perto do meio da tela.
    let quer = a.foco ?? a.sobre; if (semMouse.matches && base.coluna && a.foco === null) { let m = 1e9; base.j.forEach((r, i) => { const e = Math.abs(r.y + r.h / 2 - palco.scrollTop - A / 2); if (e < m) { m = e; quer = i; } }); }
    if (a.entra !== null) quer = a.entra; else if (S > 0 || (quer !== null && nasce(quer) < .85)) quer = null;
    if (quer !== a.acesa) { a.acesa = quer; const c = quer === null ? null : a.blocos[quer].c || base.j[quer]; a.ancora = c && { x: c.x + c.w / 2, y: c.y + c.h / 2 }; a.blocos.forEach((b, i) => b.e.classList.toggle('aceso', i === quer)); }

    const P = planta(n, base.coluna || a.entra !== null ? null : a.acesa, a.ancora), salta = quieto || a.mudou || !a.meio, k = salta ? 1 : 1 - Math.exp(-dt * (a.entra === null ? 7.5 : 11)); a.mudou = false;
    const fora = a.entra === null ? 0 : limita((agora - a.quando) / 460), resto = 1 - limita(fora * 2.6), forte = Math.max(...a.blocos.map(b => b.v));
    a.meio ||= { ...P.m }; for (const l of LADOS) a.meio[l] += (P.m[l] - a.meio[l]) * k;
    a.blocos.forEach((b, i) => { const alvo = a.entra === i ? { x: 0, y: palco.scrollTop, w: L, h: A } : P.j[i]; b.c ||= { ...alvo }; for (const l of LADOS) b.c[l] += (alvo[l] - b.c[l]) * k; b.v = quieto ? +(a.acesa === i) : b.v + ((a.acesa === i) - b.v) * (1 - Math.exp(-dt * 6)); b.e.classList.toggle('miudo', P.j[i].w < 230 || P.j[i].h < 170); });

    // O quadro da página inicial vira o quadro do meio, e volta a ser ele na saída.
    const ida = quieto ? 1 : chega(T / .62), vem = suave((S - .15) / .85), o = a.origem(), m = {}; for (const l of LADOS) m[l] = mistura(o ? mistura(o[l], a.meio[l], ida) : a.meio[l], o ? o[l] : a.meio[l], vem);
    if (o && S > 0) m.y += palco.scrollTop * vem;
    poe(a.centro, m); a.centro.style.opacity = resto; a.capa.style.opacity = quieto ? 0 : Math.max(a.dentro ? 0 : 1 - suave((T - .06) / .26), suave((S - .55) / .45)); a.rotulo.style.opacity = (quieto ? 1 : suave((T - .3) / .26)) * (1 - suave(S / .4));
    const cobre = (quieto || a.dentro ? 1 : suave(T / .32)) * (1 - suave((S - .35) / .65)); casa.style.opacity = 1 - cobre; palco.style.backgroundColor = `rgb(10 10 9 / ${cobre})`; voltar.style.opacity = fundo.style.opacity = cobre * resto; cortina.style.opacity = suave((fora - .45) / .55);

    const mx = m.x + m.w / 2, my = m.y + m.h / 2, R = a.blocos.map((b, i) => { const q = nasce(i), e = mistura(.3, 1, q), cx = mistura(mx, b.c.x + b.c.w / 2, q), cy = mistura(my, b.c.y + b.c.h / 2, q); return { x: cx - b.c.w * e / 2, y: cy - b.c.h * e / 2, w: b.c.w * e, h: b.c.h * e, e }; });
    // As linhas saem do meio e passam por trás de tudo.
    // Primeiro todos os vãos escuros, depois todas as linhas, para um vão não cortar a linha vizinha.
    for (const vao of [true, false]) R.forEach((r, i) => {
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2, v = a.blocos[i].v; g.globalAlpha = limita(nasce(i) * 2) * resto * (1 - .55 * (forte - v)); g.beginPath();
      if (base.coluna) { const x = m.x + 14; g.moveTo(x, my); g.lineTo(x, cy - 14); g.quadraticCurveTo(x, cy, x + 14, cy); g.lineTo(cx, cy); corda(v, i, quieto, vao); return; }
      const lado = Math.abs(cy - my) < r.h / 2 && base.comLado, corredor = cy < my ? r.y + r.h + 13 : r.y - 13, p1 = lado ? [mistura(mx, cx, .5), my] : base.comLado ? [mx, corredor] : [mistura(mx, cx, 2 / 3), my], p2 = lado ? [mistura(mx, cx, .5), cy] : base.comLado ? [cx, corredor] : [cx, mistura(cy, my, 2 / 3)];
      g.moveTo(mx, my); g.bezierCurveTo(...p1, ...p2, cx, cy); corda(v, i, quieto, vao);
      if (!vao && v > .05 && !quieto) for (const f of [0, .5]) { const q = (a.t * .55 + f) % 1, s = 1 - q, em = (c0, c1, c2, c3) => s ** 3 * c0 + 3 * s * s * q * c1 + 3 * s * q * q * c2 + q ** 3 * c3; g.globalAlpha = v * resto; g.fillStyle = TEXTO; g.beginPath(); g.arc(em(mx, p1[0], p2[0], cx), em(my, p1[1], p2[1], cy), 3.4, 0, 7); g.fill(); }
    });

    // As janelas; a acesa por último, para ficar por cima.
    const alturas = a.blocos.map(b => b.texto.offsetHeight);
    a.blocos.map((b, i) => i).sort((p, q) => a.blocos[p].v - a.blocos[q].v).forEach(i => {
      const b = a.blocos[i], r = R[i], q = nasce(i), v = b.v, some = a.entra !== null && a.entra !== i ? resto : 1; poe(b.e, r); b.texto.style.opacity = suave((q - .75) / .25) * resto; b.e.style.visibility = q < .02 ? 'hidden' : '';
      if (q < .02 || r.y > palco.scrollTop + A || r.y + r.h < palco.scrollTop) return;
      g.globalAlpha = limita(q * 1.6) * some; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 10 * (1 - (a.entra === i) * fora)); g.fillStyle = tinta(entre(b.f.destaque ? [36, 28, 24] : [20, 19, 18], b.f.destaque ? [40, 31, 27] : [29, 28, 27], v)); g.fill(); if (b.cena) { g.strokeStyle = tinta(entre(rgb(b.f.destaque ? SINAL : '#45413d'), rgb(SINAL), v)); g.lineWidth = 1 + v * .8 + (b.f.destaque ? 1.6 : 0); g.stroke(); }
      b.faixa = b.faixa && !salta ? b.faixa + (alturas[i] + 26 - b.faixa) * (1 - Math.exp(-dt * 12)) : alturas[i] + 26; if (!b.cena) return;
      const sh = Math.max(10, r.h - b.faixa * r.e), u = Math.min(r.w * .94 / 345, sh * .95 / 288);
      g.save(); g.clip(); g.translate(r.x + r.w / 2, r.y + sh / 2 + 5); g.scale(u, u);
      // O mouse, no espaço da cena: o que ele comanda fica exatamente embaixo dele. Com as animações desligadas, só a acesa anda.
      const anda = !quieto || a.acesa === i ? real : 0; b.t += anda; const X = (b.dedo.x - r.x - r.w / 2) / u, Y = (b.dedo.y + palco.scrollTop - r.y - sh / 2 - 5) / u;
      let um = '', dois = ''; try { [um, dois] = CENAS.desenha(b.f.nome, g, { v: base.coluna ? 0 : v, t: b.t, dt: anda, X, Y, manda: b.manda && a.acesa === i }); } catch (erro) { console.error(b.f.nome, erro); poeFigura(b); } g.restore();
      if (forte - v > .01) { g.globalAlpha = (forte - v) * (b.f.destaque ? .25 : .45) * some; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 10); g.fillStyle = tinta(PRETO); g.fill(); }
      // Em janela estreita, a leitura toma a linha do resumo, para não espremer o nome.
      if (a.acesa === i) b.cabe = P.j[i].w > 390; const mostra = !base.coluna && v > .4, miudo = b.e.classList.contains('miudo'); b.e.classList.toggle('estreito', mostra && !b.cabe);
      if (mostra && !b.cabe) { g.globalAlpha = suave((v - .5) / .4) * resto; g.textAlign = 'left'; g.fillStyle = SINAL; g.font = '500 17px "IBM Plex Sans", sans-serif'; g.fillText(um, r.x + (miudo ? 12 : 18), r.y + r.h - (miudo ? 15 : 19)); } else if (mostra) { g.globalAlpha = suave((v - .5) / .4) * resto; g.textAlign = 'right'; g.fillStyle = SINAL; g.font = '500 18px "IBM Plex Sans", sans-serif'; g.fillText(um, r.x + r.w - 18, r.y + r.h - 41); b.larg = Math.max(b.larg, g.measureText(um).width); g.fillStyle = APOIO; g.font = '14.5px "IBM Plex Sans", sans-serif'; g.fillText(dois, r.x + r.w - 18, r.y + r.h - 19); b.larg = Math.max(b.larg, g.measureText(dois).width); } else if (v < .02) b.larg = 90;
      b.texto.style.right = base.coluna || (mostra && !b.cabe) ? '' : 18 + v * (b.larg + 14) + 'px';
    });
    g.globalAlpha = 1; if (!quieto || a.acesa !== null) pede();
  }
  // Com as animações desligadas e nenhuma janela acesa, só desenha quando algo muda.
  const pede = () => { quadro ||= requestAnimationFrame(passo); };
  const muda = () => { if (a) { pede(); if (parado.matches) setTimeout(pede, 60); } };

  // ---- Entrar em uma ferramenta: a janela toma a tela
  function entra(e, i) {
    if (a.blocos[i].f.arvore) { if (!(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) a.clicou = i; return; } // js/pagina.js abre a outra árvore
    if (parado.matches || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); if (a.entra !== null || a.saida !== null) return;
    a.entra = i; a.quando = performance.now(); const vai = a.blocos[i].e.href; setTimeout(() => { location.href = vai; }, 460);
  }
  // Ao voltar pela memória do navegador, a janela estaria ainda tomando a tela.
  addEventListener('pageshow', e => { if (e.persisted && a) { a.entra = a.sobre = a.foco = a.clicou = null; a.blocos.forEach(b => { b.c = null; b.v = 0; }); muda(); } });
  addEventListener('resize', muda); addEventListener('movimento', muda); palco.addEventListener('scroll', muda, { passive: true }); document.fonts.ready.then(muda);

  // Sem cena, ou se a cena falhar, a janela mostra a figura parada e as outras seguem.
  const poeFigura = b => { const d = novo('div', 'figura'); d.innerHTML = b.f.figura; b.e.prepend(d); b.cena = false; };

  // origem: função que diz onde está o quadro na tela, ou null para já nascer aberta. dentro: veio de outra árvore, sem passar pela página inicial.
  function abre({ area, ferramentas, capa, origem, movimento, dentro = false }) {
    const centro = novo('div', 'centro'), rotulo = novo('div', 'rotulo'), titulo = novo('h2', '', area.nome); titulo.id = 'titulo-arvore'; capa.setAttribute('aria-hidden', 'true'); rotulo.append(titulo, novo('p', '', area.frase)); centro.append(capa, rotulo);
    a = { dentro, clicou: null, centro, capa, rotulo, origem: movimento ? origem : () => null, T: movimento ? 0 : 99, t: 4, antes: performance.now(), relogio: performance.now(), saida: null, entra: null, sobre: null, foco: null, acesa: null, meio: null, mudou: true };
    a.blocos = ferramentas.map((f, i) => {
      const e = novo(f.endereco ? 'a' : 'div', 'bloco' + (f.endereco ? '' : ' em-breve') + (f.destaque ? ' destaque' : '')), texto = novo('div', 'texto'), cena = CENAS.tem(f.nome), b = { f, e, texto, cena, v: 0, t: 4 + i * .6, larg: 90, dedo: { x: 0, y: 0 }, manda: false };
      texto.append(novo('h3', '', f.nome), novo('p', '', f.resumo)); e.append(texto); if (!cena) poeFigura(b); if (!f.endereco) e.append(novo('span', 'selo', 'Em breve'));
      if (f.endereco) { e.href = encodeURI(f.endereco); e.addEventListener('click', q => entra(q, i)); }
      e.addEventListener('pointermove', q => { if (q.pointerType !== 'mouse' || !a) return; b.dedo = { x: q.clientX, y: q.clientY }; b.manda = true; a.sobre = i; muda(); });
      e.addEventListener('pointerleave', () => { b.manda = false; if (a?.sobre === i) a.sobre = null; muda(); });
      e.addEventListener('focus', () => { if (a && e.matches(':focus-visible')) { a.foco = i; muda(); } }); e.addEventListener('blur', () => { if (a?.foco === i) a.foco = null; muda(); });
      return b;
    });
    palco.hidden = false; palco.scrollTop = 0; GRAFENO.liga(); campo.append(centro, ...a.blocos.map(b => b.e)); palco.dataset.estado = 'abrindo'; passo(performance.now()); muda();
  }
  // De uma árvore para outra: a antiga some em cima, e a nova nasce da janela clicada (ou do meio, na volta).
  function troca(opcoes) {
    const c = a.clicou === null ? a.meio : a.blocos[a.clicou].c, de = { x: c.x, y: c.y - palco.scrollTop, w: c.w, h: c.h }, movimento = !parado.matches;
    if (movimento) {
      const foto = campo.cloneNode(true), copia = foto.querySelector('.tela'); copia.width = tela.width; copia.height = tela.height; copia.getContext('2d').drawImage(tela, 0, 0);
      foto.inert = true; foto.style.cssText = `position:fixed;left:0;right:0;top:${-palco.scrollTop}px;height:${campo.style.height};z-index:3;pointer-events:none`; palco.append(foto);
      foto.animate({ opacity: [1, 0] }, { duration: 320, easing: 'ease-out' }).onfinish = () => foto.remove();
    }
    cancelAnimationFrame(quadro); quadro = 0; campo.querySelectorAll('.centro, .bloco').forEach(e => e.remove()); abre({ ...opcoes, origem: () => de, movimento, dentro: true });
  }
  let aoFim = null;
  function termina() {
    cancelAnimationFrame(quadro); quadro = 0; campo.querySelectorAll('.centro, .bloco').forEach(e => e.remove()); palco.hidden = true; palco.style.backgroundColor = casa.style.opacity = cortina.style.opacity = ''; delete palco.dataset.estado; a = null; GRAFENO.liga(); const f = aoFim; aoFim = null; f?.();
  }
  function fecha({ origem, movimento, fim }) { aoFim = fim; if (!movimento || parado.matches) return termina(); a.origem = origem; a.saida = 0; palco.dataset.estado = 'fechando'; pede(); }
  return { abre, troca, fecha, termina, get fechando() { return !!a && a.saida !== null; } };
})();

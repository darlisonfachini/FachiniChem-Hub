// Página inicial: um quadro por área, que se abre em uma árvore de ferramentas (js/ferramentas.js).
// O fim do endereço (#rmn) diz qual quadro está aberto; por isso o Voltar do navegador fecha a árvore.
{
  const casa = document.getElementById('casa'), grade = document.getElementById('areas');
  const palco = document.getElementById('arvore'), campo = palco.querySelector('.campo');
  const linhas = palco.querySelector('.linhas'), voltar = palco.querySelector('.voltar');
  const parado = matchMedia('(prefers-reduced-motion: reduce)');
  const SUAVE = 'cubic-bezier(.22,.8,.24,1)';
  let aberta = null, emCurso = [];

  const novo = (tag, classe, texto) => { const e = document.createElement(tag); e.className = classe; if (texto) e.textContent = texto; return e; };

  const ferramentasDe = area => FERRAMENTAS.filter(f => f.area === area.id);

  for (const a of AREAS) {
    const q = novo(a.emBreve ? 'div' : 'a', 'quadro card bg-base-100 border border-borda overflow-hidden ' + (a.emBreve ? 'em-breve' : 'caixa'));
    if (!a.emBreve) q.href = a.endereco ? encodeURI(a.endereco) : '#' + a.id;
    q.dataset.area = a.id;
    const figura = novo('div', 'figura bg-base-300 px-6 pt-6 pb-4'); figura.innerHTML = a.figura;
    const corpo = novo('div', 'card-body gap-2 p-6');
    const prontas = ferramentasDe(a).filter(f => f.endereco).length;
    corpo.append(novo('h2', 'text-[24px] leading-tight font-semibold tracking-tight', a.nome), novo('p', 'grow-0 text-base text-suave', a.frase),
      novo('p', 'situacao mt-auto grow-0 text-[15px] text-primary', a.emBreve ? 'Em breve' : a.endereco ? 'Abrir a ferramenta' : prontas === 1 ? '1 ferramenta pronta' : `${prontas} ferramentas prontas`));
    q.append(figura, corpo); grade.append(q);
  }

  // Lugares em volta do centro: [horizontal, vertical], de -1 a 1.
  const LUGAR = { c: [-.72, -.86], C: [0, -1], d: [.72, -.86], e: [-1, 0], D: [1, 0], b: [-.72, .86], B: [0, 1], f: [.72, .86] };
  const ORDEM = { 1: 'D', 2: 'eD', 3: 'cdB', 4: 'cdbf', 5: 'Ccdbf', 6: 'cdeDbf', 7: 'cCdeDbf', 8: 'cCdeDbBf', 9: '1234eDbBf', 10: '1234eD5678' };
  // Com 9 ou 10, a fileira de cima (e a de baixo) passa a ter quatro blocos.
  const QUATRO = { 1: [-1.5, -.9], 2: [-.5, -1], 3: [.5, -1], 4: [1.5, -.9], 5: [-1.5, .9], 6: [-.5, 1], 7: [.5, 1], 8: [1.5, .9] };

  function arruma(forcaColuna) {
    const { centro, blocos } = aberta, L = palco.clientWidth, A = palco.clientHeight;
    const larga = !forcaColuna && L >= 960 && A >= 600 && blocos.length <= 10;
    palco.classList.toggle('em-coluna', !larga);
    const topo = 64, tracos = [];
    const poe = (e, x, y, w, h) => { Object.assign(e.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h ? h + 'px' : 'auto' }); };
    if (larga) {
      const n = blocos.length, w = n > 4 ? Math.min(250, L * (n > 8 ? .2 : .21)) : Math.min(300, L * .25);
      const cw = Math.min(400, L * .3), ch = 140, cx = L / 2;
      blocos.forEach(b => poe(b, 0, 0, w));
      const texto = Math.max(...blocos.map(b => b.querySelector('.texto').offsetHeight)) + 2, util = A - topo - 18, cy = topo + util / 2;
      // A figura ocupa a altura que sobra sem um bloco encostar no outro nem no centro.
      const canto = n > 8 ? .9 : .86, temLado = blocos.some((_, i) => 'eD'.includes(ORDEM[n][i]));
      const cabe = Math.min((util - ch - 40) / 2, (canto * util - ch - 24) / (1 + canto), temLado ? (canto * util / 2 - 12) / (1 + canto / 2) : Infinity);
      const figura = Math.min(n > 4 ? 100 : 130, Math.floor(cabe - texto)), h = texto + figura;
      if (figura < 48) return arruma(true); // tela baixa demais para a roda
      palco.style.setProperty('--figura', figura + 'px');
      const X = Math.min(640, (L - w) / 2 - 28), Y = Math.min(320, (util - h) / 2);
      aberta.fim = { left: cx - cw / 2, top: cy - ch / 2, width: cw, height: ch };
      blocos.forEach((b, i) => {
        const quatro = QUATRO[ORDEM[blocos.length][i]];
        const [fx, fy] = quatro || LUGAR[ORDEM[blocos.length][i]], sx = Math.sign(fx), sy = Math.sign(fy);
        const px = quatro ? cx + fx * (w + Math.min(34, (L - 4 * w) / 5)) : fx && fy ? cx + sx * Math.max(Math.abs(fx) * X, w + 22) : cx + fx * X, py = cy + fy * Y;
        poe(b, px - w / 2, py - h / 2, w, h);
        b.origem = [cx - px, cy - py];
        if (quatro) {
          const fora = Math.abs(fx) > 1, x1 = fora ? cx + sx * Math.min(Math.abs(px - cx) - w * .36, X - w / 2 - 10) : px, y1 = py - sy * h / 2;
          if (fora) { const x0 = cx + sx * cw / 2, y0 = cy + sy * ch * .42; tracos.push(`M${x0} ${y0}C${x1} ${y0} ${x1} ${y0} ${x1} ${y1}`); }
          else { const y0 = cy + sy * ch / 2, m = (y0 + y1) / 2; tracos.push(`M${px} ${y0}C${px - 16} ${m} ${px + 16} ${m} ${px} ${y1}`); }
        } else if (fx && fy) { const x0 = cx + sx * cw / 2, y0 = cy + sy * ch * .26, y1 = py - sy * h / 2; tracos.push(`M${x0} ${y0}C${px} ${y0} ${px} ${y0} ${px} ${y1}`); }
        else if (fx) { const x0 = cx + sx * cw / 2, x1 = px - sx * w / 2, m = (x0 + x1) / 2; tracos.push(`M${x0} ${cy}C${m} ${cy - 22} ${m} ${cy + 22} ${x1} ${cy}`); }
        else { const y0 = cy + sy * ch / 2, y1 = py - sy * h / 2, m = (y0 + y1) / 2; tracos.push(`M${cx} ${y0}C${cx - 16} ${m} ${cx + 16} ${m} ${cx} ${y1}`); }
      });
      campo.style.height = A + 'px';
    } else {
      palco.style.setProperty('--figura', '96px');
      const w = Math.min(520, L - 40), x = (L - w) / 2, recuo = 40, ch = 128;
      aberta.fim = { left: x, top: topo + 8, width: w, height: ch };
      let y = topo + 8 + ch + 24;
      blocos.forEach(b => {
        poe(b, x + recuo, y, w - recuo); const h = b.offsetHeight, m = y + h / 2, t = x + 16;
        b.origem = [0, topo + ch / 2 - m];
        tracos.push(`M${t} ${topo + 8 + ch}V${m - 12}Q${t} ${m} ${t + 12} ${m}H${x + recuo}`);
        y += h + 14;
      });
      campo.style.height = y + 40 + 'px';
    }
    const f = aberta.fim; poe(centro, f.left, f.top, f.width, f.height);
    linhas.replaceChildren(...tracos.map(d => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('pathLength', '1'); return p; }));
  }

  // Só o que já terminou de se mover fica na lista; mudar de ideia no meio leva tudo ao fim.
  const anima = (e, quadros, opcoes) => { const a = e.animate(quadros, { fill: 'both', easing: SUAVE, ...opcoes }); emCurso.push(a); return a; };
  const conclui = () => { const l = emCurso; emCurso = []; l.forEach(a => a.finish()); return l; };
  const px = r => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  const quadroDe = id => grade.querySelector(`[data-area="${id}"]`);
  const deOnde = id => { const r = quadroDe(id).getBoundingClientRect(); return { left: r.left, top: r.top + palco.scrollTop, width: r.width, height: r.height }; };

  function abre(area, comMovimento) {
    const quadro = quadroDe(area.id), origem = deOnde(area.id);
    const centro = novo('div', 'centro');
    const capa = novo('div', 'capa'); capa.append(...[...quadro.cloneNode(true).children]); capa.setAttribute('aria-hidden', 'true');
    capa.style.width = origem.width + 'px';
    const rotulo = novo('div', 'rotulo'); const titulo = novo('h2', '', area.nome); titulo.id = 'titulo-arvore';
    rotulo.append(titulo, novo('p', '', area.frase)); centro.append(capa, rotulo);
    const blocos = ferramentasDe(area).map(f => {
      const b = novo(f.endereco ? 'a' : 'div', 'bloco' + (f.endereco ? '' : ' em-breve') + (f.destaque ? ' destaque' : ''));
      if (f.endereco) b.href = encodeURI(f.endereco);
      const figura = novo('div', 'figura'), texto = novo('div', 'texto'); figura.innerHTML = f.figura;
      texto.append(novo('h3', '', f.nome), novo('p', '', f.resumo)); b.append(figura, texto);
      if (!f.endereco) b.append(novo('span', 'selo', 'Em breve'));
      return b;
    });
    aberta = { area, centro, blocos };
    campo.querySelectorAll('.centro, .bloco').forEach(e => e.remove());
    palco.hidden = false; palco.scrollTop = 0; campo.append(centro, ...blocos);
    document.documentElement.classList.add('com-arvore'); casa.inert = true; quadro.style.visibility = 'hidden';
    arruma();
    voltar.focus({ preventScroll: true });
    if (!comMovimento || parado.matches) { casa.style.opacity = 0; capa.hidden = true; return; }
    const n = blocos.length;
    anima(casa, { opacity: [1, 0] }, { duration: 320, easing: 'ease' });
    anima(centro, [px(origem), px(aberta.fim)], { duration: 620 });
    anima(capa, { opacity: [1, 0] }, { duration: 260, delay: 60, easing: 'ease' });
    anima(rotulo, { opacity: [0, 1] }, { duration: 260, delay: 300, easing: 'ease' });
    anima(voltar, { opacity: [0, 1] }, { duration: 300, delay: 300, easing: 'ease' });
    blocos.forEach((b, i) => {
      const espera = 460 + i * Math.min(80, 480 / n);
      anima(linhas.children[i], { strokeDashoffset: [1, 0] }, { duration: 460, delay: espera });
      anima(b, [{ opacity: 0, transform: `translate(${b.origem[0] * .55}px, ${b.origem[1] * .55}px) scale(.35)` }, { opacity: 1, offset: .5 }, { opacity: 1, transform: 'none' }], { duration: 560, delay: espera + 60 });
    });
    const estas = emCurso;
    Promise.allSettled(estas.map(a => a.finished)).then(() => { if (emCurso === estas) { capa.hidden = true; casa.style.opacity = 0; solta(estas); emCurso = []; } });
  }
  const solta = lista => lista.forEach(a => a.cancel());

  function fecha(comMovimento) {
    const { area, centro, blocos } = aberta, quadro = quadroDe(area.id), capa = centro.querySelector('.capa'), rotulo = centro.querySelector('.rotulo');
    const estas = [], termina = () => {
      palco.hidden = true; aberta = null; quadro.style.visibility = ''; casa.style.opacity = ''; casa.inert = false;
      document.documentElement.classList.remove('com-arvore'); campo.querySelectorAll('.centro, .bloco').forEach(e => e.remove()); linhas.replaceChildren();
    };
    if (!comMovimento || parado.matches) { termina(); quadro.focus({ preventScroll: true }); return; }
    capa.hidden = false; casa.style.opacity = '';
    const fim = deOnde(area.id);
    blocos.forEach((b, i) => {
      anima(linhas.children[i], { strokeDashoffset: [0, 1] }, { duration: 240 });
      anima(b, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${b.origem[0] * .55}px, ${b.origem[1] * .55}px) scale(.35)` }], { duration: 260, easing: 'ease-in' });
    });
    anima(centro, [px(aberta.fim), px(fim)], { duration: 480, delay: 160 });
    anima(rotulo, { opacity: [1, 0] }, { duration: 200, delay: 160, easing: 'ease' });
    anima(capa, { opacity: [0, 1] }, { duration: 260, delay: 340, easing: 'ease' });
    anima(voltar, { opacity: [1, 0] }, { duration: 160, easing: 'ease' });
    anima(casa, { opacity: [0, 1] }, { duration: 320, delay: 280, easing: 'ease' });
    estas.push(...emCurso); const lista = emCurso;
    aberta.termina = () => { termina(); solta(estas); quadro.focus({ preventScroll: true }); };
    Promise.allSettled(estas.map(a => a.finished)).then(() => { if (emCurso === lista) { emCurso = []; aberta.termina(); } });
  }

  function segue(comMovimento = true) {
    const area = AREAS.find(a => !a.emBreve && !a.endereco && '#' + a.id === location.hash);
    if (emCurso.length) { // clique no meio do movimento
      const l = conclui();
      if (aberta?.termina) aberta.termina(); else { aberta.centro.querySelector('.capa').hidden = true; casa.style.opacity = 0; solta(l); }
    }
    if (aberta && aberta.area !== area) fecha(comMovimento && !area);
    if (area && !aberta) abre(area, comMovimento);
  }

  const sair = () => { location.hash = ''; };
  voltar.addEventListener('click', sair);
  addEventListener('keydown', e => { if (e.key === 'Escape' && aberta) sair(); });
  addEventListener('hashchange', () => segue());
  addEventListener('resize', () => { if (aberta && !aberta.termina) { solta(conclui()); aberta.centro.querySelector('.capa').hidden = true; casa.style.opacity = 0; arruma(); } });
  document.fonts.ready.then(() => { if (aberta && !emCurso.length) arruma(); });
  segue(false);
}

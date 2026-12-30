// A cena viva da ferramenta (js/cenas.js), no topo da página dela, no lugar da figura parada.
// Só se mexe com o mouse em cima, para não disputar a atenção com o trabalho. Sem a pasta Hub, fica a figura.
// Uso, no fim do index.html da ferramenta, depois de dados-cafeina.js e cenas.js: <script src="…/topo.js" data-cena="Nome da ferramenta">
{
  const nome = document.currentScript.dataset.cena, topo = document.querySelector('header.topo');
  if (topo && typeof CENAS !== 'undefined' && CENAS.tem(nome)) {
    let lugar = topo.querySelector('.figura-topo');
    if (!lugar) { lugar = document.createElement('div'); lugar.className = 'figura-topo'; topo.prepend(lugar); }
    const tela = document.createElement('canvas'), g = tela.getContext('2d'); tela.setAttribute('aria-hidden', 'true');
    let v = 0, t = 0, antes = 0, manda = false, dedo = { x: 0, y: 0 }, pedido = 0;
    const desenha = agora => {
      pedido = 0; const r = tela.getBoundingClientRect(); if (!r.width) return;
      const d = Math.min(devicePixelRatio || 1, 2), l = Math.round(r.width * d), a = Math.round(r.height * d), u = Math.min(r.width / 345, r.height / 288);
      if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
      const dt = manda ? Math.min(.05, Math.max(0, (agora - antes) / 1000)) : 0; antes = agora; t += dt; v = manda ? 1 : 0;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height); g.save(); g.translate(r.width / 2, r.height / 2); g.scale(u, u);
      CENAS.desenha(nome, g, { v, t, dt, manda, X: (dedo.x - r.left - r.width / 2) / u, Y: (dedo.y - r.top - r.height / 2) / u });
      g.restore(); if (manda) pede();
    };
    const pede = () => { pedido ||= requestAnimationFrame(desenha); };
    // Se a cena falhar, a figura original continua lá.
    try { lugar.append(tela); lugar.classList.add('viva'); desenha(0); } catch (erro) { console.error(nome, erro); tela.remove(); lugar.classList.remove('viva'); }
    if (tela.isConnected) {
      tela.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; if (!manda) antes = performance.now(); dedo = { x: e.clientX, y: e.clientY }; manda = true; pede(); });
      tela.addEventListener('pointerleave', () => { manda = false; pede(); });
      addEventListener('resize', pede); document.fonts.ready.then(pede);
    }
  }
}

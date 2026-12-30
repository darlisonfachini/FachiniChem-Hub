// Fundo das páginas: uma folha de grafeno em perspectiva, que ondula bem devagar. Com as animações desligadas, fica parada.
// Fica na página inicial, atrás das árvores e na Tabela Periódica. Precisa de js/movimento.js e de um <canvas class="grafeno">.
// js/arvore.js chama GRAFENO.liga() ao abrir e ao fechar, para redesenhar também com as animações desligadas.
const GRAFENO = (() => {
  const LENTO = .08;      // velocidade da onda, em rad/s: uma ondulação completa leva pouco mais de um minuto
  const FAIXAS = 22;      // arestas agrupadas por profundidade, para desenhar tudo em poucos traços
  const V = [], E = [], vistos = new Map(), lados = new Set(), h = Math.sqrt(3) / 2;
  const ponto = (x, y) => { const k = x.toFixed(2) + ',' + y.toFixed(2); if (!vistos.has(k)) { vistos.set(k, V.length); V.push([x, y]); } return vistos.get(k); };
  // x deslocado, para nenhuma ligação ficar em cima da linha vertical da árvore.
  for (let j = 0; j < 40; j++) for (let i = -30; i < 30; i++) {
    const cx = (i * 2 + j % 2) * h + .43, cy = j * 1.5; if (Math.abs(cx) > (cy + 7) * .95) continue;
    const q = Array.from({ length: 6 }, (_, k) => ponto(cx + Math.sin(k * Math.PI / 3), cy + Math.cos(k * Math.PI / 3)));
    for (let k = 0; k < 6; k++) { const a = Math.min(q[k], q[(k + 1) % 6]), b = Math.max(q[k], q[(k + 1) % 6]), c = a + '_' + b; if (!lados.has(c)) { lados.add(c); E.push([a, b]); } }
  }
  const perto = Math.min(...V.map(v => v[1])) + 5.2, longe = Math.max(...V.map(v => v[1])) + 5.2;
  const faixa = z => Math.min(FAIXAS - 1, Math.floor(FAIXAS * Math.log(z / perto) / Math.log(longe / perto))), fundura = n => perto * (longe / perto) ** ((n + .5) / FAIXAS);
  const arestas = Array.from({ length: FAIXAS }, () => []), atomos = Array.from({ length: FAIXAS }, () => []);
  for (const [a, b] of E) arestas[faixa((V[a][1] + V[b][1]) / 2 + 5.2)].push(a, b);
  V.forEach((v, i) => atomos[faixa(v[1] + 5.2)].push(i));
  const X = new Float32Array(V.length), Y = new Float32Array(V.length);

  function desenha(g, L, A, t) {
    const f = t * LENTO, larg = Math.max(L, A * 1.1); g.clearRect(0, 0, L, A); g.lineCap = 'round';
    V.forEach(([x, y], i) => { const z = y + 5.2, onda = Math.sin(x * .32 + y * .16 + f) * .95 + Math.sin(y * .36 - x * .13 - f * .7) * .85, k = larg * .62 / z; X[i] = L / 2 + x * k; Y[i] = A * .02 + (8.2 - onda) * k * .93 * (A / larg) / .598; });
    const fora = i => X[i] < -20 || X[i] > L + 20 || Y[i] > A + 20;
    for (let n = FAIXAS - 1; n >= 0; n--) {
      const z = fundura(n), e = arestas[n]; g.strokeStyle = `rgb(226 128 88 / ${Math.min(.36, 4.6 / z)})`; g.lineWidth = Math.min(1.8, 15 / z); g.beginPath();
      for (let i = 0; i < e.length; i += 2) { const a = e[i], b = e[i + 1]; if (fora(a) && fora(b)) continue; g.moveTo(X[a], Y[a]); g.lineTo(X[b], Y[b]); } g.stroke();
      const r = Math.min(4.6, 32 / z); g.fillStyle = `rgb(226 128 88 / ${Math.min(.5, 6.5 / z)})`; g.beginPath(); for (const i of atomos[n]) if (!fora(i)) { g.moveTo(X[i] + r, Y[i]); g.arc(X[i], Y[i], r, 0, 7); } g.fill();
    }
  }

  // Cada <canvas class="grafeno"> só é desenhado enquanto aparece: o da árvore, com ela aberta; o da página, enquanto a árvore não a cobre.
  const palco = document.getElementById('arvore'), casa = document.getElementById('casa');
  const telas = [...document.querySelectorAll('.grafeno')].map(tela => ({ tela, g: tela.getContext('2d'), aparece: () => palco?.contains(tela) ? !palco.hidden : casa?.style.opacity !== '0' }));
  let quadro = 0, t = 0, antes = 0;
  function passo(agora) {
    const quieto = MOVIMENTO.reduzido; quadro = quieto ? 0 : requestAnimationFrame(passo);
    if (!quieto && agora - antes < 30) return; // o movimento é lento: uns 30 quadros por segundo bastam
    if (!quieto) t += Math.min(.1, (agora - antes) / 1000); antes = agora;
    for (const { tela, g, aparece } of telas) {
      if (!aparece()) continue;
      const L = tela.clientWidth, A = tela.clientHeight, d = Math.min(devicePixelRatio || 1, 1.5), l = Math.round(L * d), a = Math.round(A * d);
      if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
      g.setTransform(d, 0, 0, d, 0, 0); desenha(g, L, A, t);
    }
  }
  const liga = () => { quadro ||= requestAnimationFrame(passo); };
  addEventListener('resize', liga); addEventListener('movimento', liga); liga();
  return { liga };
})();

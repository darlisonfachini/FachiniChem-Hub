// O modo Lei de Ampère: fios que furam a tela, o elástico e o medidor.
const ModoAmpere = (() => {
  const D = Desenho;
  const { u, limita, entre, limpo, sorteio } = Comum;
  const { A: comSinal, TM } = AmpereConta;
  const { PI, cos, sin, hypot, min, max, abs, log } = Math;
  const LIMITE = 60;
  const LARGO = 1.55; // o palco mede 2 × 1,55 meias por 2 meias

  const roda = (x, y, r) => Array.from({ length: 8 }, (_, k) => [x + r * cos(k * PI / 4), y + r * sin(k * PI / 4)]);
  // Cantos e meios dos lados, no sentido anti-horário, a partir do meio da direita.
  const caixa = (x, y, a, b) => [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([p, q]) => [x + p * a, y + q * b]);
  const solto = (x, y, r) => [1.15, 0.7, 1.05, 1.2, 0.75, 1.1, 0.8, 1.25].map((parte, k) => [x + r * parte * cos(k * PI / 4), y + r * parte * sin(k * PI / 4)]);
  const FORMAS = { circulo: roda, quadrado: (x, y, r) => caixa(x, y, r * 0.86, r * 0.86), livre: solto };
  const curva = (forma, x, y, r) => ({ forma, reta: forma === "quadrado", pontos: FORMAS[forma](x, y, r) });
  const vazio = () => ({ fios: [], proximo: 1, meia: 0.1, nota: null, curva: curva("circulo", 0, 0, 0.05), mostrar: { limalha: true, linhas: false } });
  const inicial = () => ({ ...vazio(), fios: [{ id: "f1", x: 0, y: 0, I: 10, R: 0 }], proximo: 2 });
  const serve = e => entre(e.meia, 1e-4, 1e3) && Array.isArray(e.fios) && e.fios.length <= LIMITE && Number.isInteger(e.proximo)
    && e.fios.every(f => typeof f?.id === "string" && entre(f.x, -4 * e.meia, 4 * e.meia) && entre(f.y, -4 * e.meia, 4 * e.meia) && entre(f.I, -1e4, 1e4) && entre(f.R, 0, e.meia))
    && Boolean(FORMAS[e.curva?.forma]) && Array.isArray(e.curva.pontos) && e.curva.pontos.length === 8 && e.curva.pontos.every(p => Array.isArray(p) && entre(p[0], -9 * e.meia, 9 * e.meia) && entre(p[1], -9 * e.meia, 9 * e.meia)) && Boolean(e.mostrar);

  function montar(app, ler) {
    let feito = null;
    let caminho = [];
    let marcaFundo = "";
    let agulhas = [];
    let linhas = [];
    let ondas = [];
    let selo = null;
    let fase = 0;
    const anda = Comum.suaves(0.12);
    const largo = () => ler().meia * LARGO;
    const fioDe = id => ler().fios.find(fio => fio.id === id) || null;

    // ---- Metros e pixels
    function vista() {
      const { x, w } = app.espaco();
      const [cima, baixo] = [app.estreito() ? 84 : 74, 44];
      const h = app.altura - cima - baixo;
      const s = min(w / (2 * largo()), h / (2 * ler().meia));
      return { s, cx: x + w / 2, cy: cima + h / 2 };
    }
    let v = { s: 1, cx: 0, cy: 0 };
    const tela = (x, y) => [v.cx + x * v.s, v.cy - y * v.s];
    const mundo = (px, py) => [(px - v.cx) / v.s, (v.cy - py) / v.s];
    // Arrastar anda em passos de um milésimo do palco, para a ficha mostrar números curtos.
    const arredonda = valor => Comum.emPassos(valor, ler().meia);
    const prender = (x, y) => [arredonda(limita(x, -largo(), largo())), arredonda(limita(y, -ler().meia, ler().meia))];

    function mudou() {
      const { fios, curva: c } = ler();
      // O círculo é exato; as outras formas passam lisas pelos 8 pontos.
      caminho = c.forma === "circulo" ? redondo() : Ampere.poligono(c.pontos, c.reta);
      const antes = feito?.voltas;
      feito = Ampere.circular(fios, caminho, 0.005 * 2 * largo());
      feito.voltas = new Map(fios.map(fio => [fio.id, Ampere.voltas(caminho, fio.x, fio.y)]));
      // Um fio que entrou ou saiu solta uma onda no ponto da curva mais perto dele.
      if (antes && !Ciclo.parado()) for (const fio of fios) {
        if (!antes.has(fio.id) || antes.get(fio.id) === feito.voltas.get(fio.id) || ondas.length > 3) continue;
        let perto = 0;
        caminho.forEach((p, n) => { if (hypot(p[0] - fio.x, p[1] - fio.y) < hypot(caminho[perto][0] - fio.x, caminho[perto][1] - fio.y)) perto = n; });
        ondas.push({ de: perto, tempo: 0 });
      }
      feito.constante = constante();
      if (selo && !quais().includes(selo)) selo = null;
    }
    function redondo() {
      const [[x, y], r] = [centro(), tamanho()];
      return Array.from({ length: Ampere.TRECHOS }, (_, n) => [x + r * cos(2 * PI * n / Ampere.TRECHOS), y + r * sin(2 * PI * n / Ampere.TRECHOS)]);
    }
    // B igual em toda a curva, e ao longo dela: é quando a lei dá o valor de B.
    function constante() {
      const { fios } = ler();
      if (!fios.length || feito.emCima || !feito.soma) return null;
      let [menor, maior, volta] = [Infinity, 0, 0];
      caminho.forEach((a, n) => {
        const b = caminho[(n + 1) % caminho.length];
        const longe = hypot(b[0] - a[0], b[1] - a[1]);
        const partes = abs(feito.porTrecho[n]) / longe;
        const B = hypot(...Ampere.campo(fios, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2));
        menor = min(menor, partes, B);
        maior = max(maior, partes, B);
        volta += longe;
      });
      return maior < 1.02 * menor ? { B: abs(feito.soma) / volta, volta } : null;
    }

    // ---- Desenho
    function refazerFundo(w, h) {
      const { fios, mostrar } = ler();
      const nova = JSON.stringify([fios, mostrar, w, h, v]);
      if (nova === marcaFundo) return;
      marcaFundo = nova;
      agulhas = [];
      linhas = [];
      if (!fios.some(({ I }) => I)) return;
      if (mostrar.limalha) {
        const passo = app.estreito() ? 24 : 30;
        for (let y = passo / 2; y < h; y += passo) for (let x = passo / 2; x < w; x += passo) {
          const [a, b] = mundo(x, y);
          if (fios.some(fio => !fio.R && hypot(a - fio.x, b - fio.y) * v.s < 12)) continue;
          const [bx, by] = Ampere.campo(fios, a, b);
          const m = hypot(bx, by);
          if (m) agulhas.push({ x, y, u: bx / m, v: -by / m, m, meio: passo * 0.36 });
        }
        const ordem = agulhas.map(({ m }) => m).sort((a, b) => a - b);
        const alto = ordem[Math.floor(0.95 * (ordem.length - 1))];
        const baixo = max(ordem[Math.floor(0.05 * (ordem.length - 1))], alto / 1000);
        agulhas.forEach(cada => { cada.luz = limita(log(cada.m / baixo) / (log(alto / baixo) || 1), 0, 1); });
        agulhas.escala = [baixo, alto];
      }
      if (mostrar.linhas) {
        const [a, b] = [mundo(0, h), mundo(w, 0)];
        const nx = min(170, Math.round(w / 5));
        linhas = Ampere.niveis((x, y) => Ampere.potencial(fios, x, y), { x0: a[0], x1: b[0], y0: a[1], y1: b[1] }, nx, Math.round(nx * h / w), 14);
      }
    }
    function pintarFundo(g) {
      for (const { x, y, u: a, v: b, luz, meio } of agulhas) {
        const cor = [70 + 185 * luz, 66 + 89 * luz, 62 + 51 * luz].map(Math.round);
        D.traco(g, [[x - a * meio, y - b * meio], [x + a * meio, y + b * meio]], `rgb(${cor})`, 1.6);
      }
      g.strokeStyle = "rgb(241 240 238 / .6)";
      g.lineWidth = 1.3;
      for (const nivel of linhas) {
        g.beginPath();
        for (const [a, b] of nivel) {
          g.moveTo(...tela(...a));
          g.lineTo(...tela(...b));
        }
        g.stroke();
        for (let k = 20; k < nivel.length; k += 90) {
          const [x, y] = nivel[k][0];
          const [bx, by] = Ampere.campo(ler().fios, x, y);
          const m = hypot(bx, by);
          const [px, py] = tela(x, y);
          if (m) D.seta(g, px - 5 * bx / m, py + 5 * by / m, px + 5 * bx / m, py - 5 * by / m, D.BRANCO, 1.3);
        }
      }
    }
    const raioDe = fio => {
      const { fios } = ler();
      return fio.R ? max(8, fio.R * v.s) : fios.length > 12 ? limita(v.s * ler().meia * 0.055, 5, 11) : 12;
    };
    function pintarFios(g) {
      for (const fio of ler().fios) {
        const [x, y] = tela(fio.x, fio.y);
        const cor = fio.I < 0 ? D.AZUL : fio.I > 0 ? D.LARANJA : D.SUAVE;
        const r = raioDe(fio);
        const dentro = feito.voltas.get(fio.id);
        if ((selo === "dentro" && dentro) || (selo === "fora" && !dentro)) D.anel(g, x, y, r + 7, D.BRANCO, 2, null, [4, 4]);
        if (app.sobre === fio.id || app.escolhida === fio.id) D.anel(g, x, y, r + 4, D.BRANCO, 1.5);
        if (fio.R) {
          D.disco(g, x, y, r, D.FUNDO);
          Pecas.comAlfa(g, 0.25, () => D.disco(g, x, y, r, cor));
          D.anel(g, x, y, r, cor, 2);
        }
        if (fio.I) Pecas.furo(g, x, y, fio.R ? min(12, r * 0.6) : r, fio.I > 0, cor);
        else D.anel(g, x, y, min(r, 12), cor, 2, D.FUNDO);
        if (ler().fios.length <= 8) D.letra(g, comSinal(fio.I), x, y + r + 15, { cor, tamanho: 13, peso: 600 });
      }
    }
    function pintarCurva(g, dt) {
      const pontos = caminho.map(p => tela(...p));
      const fechada = [...pontos, pontos[0]];
      const cinza = Boolean(feito.emCima);
      D.traco(g, fechada, D.FUNDO, 9);
      D.traco(g, fechada, cinza ? D.CINZA : "#8d5c47", 2.5);
      if (!cinza) {
        const maior = max(...feito.porTrecho.map(abs)) || 1;
        for (let n = 0; n < pontos.length; n++) {
          const parte = feito.porTrecho[n] / maior;
          if (abs(parte) < 0.004) continue;
          D.traco(g, [fechada[n], fechada[n + 1]], parte > 0 ? D.LARANJA : D.AZUL, 2.5 + 4.5 * Math.sqrt(abs(parte)));
        }
      }
      const total = pontos.length;
      for (const onda of ondas) {
        onda.tempo += dt;
        const longe = total / 2 * Ciclo.suave(onda.tempo / 0.7);
        for (const lado of [-1, 1]) for (let k = 0; k < 9; k++) {
          const [x, y] = pontos[Math.floor(((onda.de + lado * (longe - k)) % total + total) % total)];
          D.disco(g, x, y, 7 - k * 0.6, `rgb(241 240 238 / ${(0.9 - k * 0.09) * (1 - onda.tempo / 0.9)})`);
        }
      }
      ondas = ondas.filter(({ tempo }) => tempo < 0.7);
      if (!Ciclo.parado()) fase = (fase + dt * 14) % (total / 12);
      for (let k = 0; k < 12; k++) {
        const [x, y] = pontos[Math.floor(fase + k * total / 12) % total];
        D.disco(g, x, y, 2.6, D.BRANCO);
      }
      // O sentido do passeio, longe dos pontos de pegar.
      for (const n of [15, 135]) {
        const [a, b] = [pontos[n], pontos[n + 4]];
        const longe = hypot(b[0] - a[0], b[1] - a[1]) || 1;
        D.seta(g, a[0], a[1], a[0] + 13 * (b[0] - a[0]) / longe, a[1] + 13 * (b[1] - a[1]) / longe, D.BRANCO, 2);
      }
      ler().curva.pontos.forEach((p, k) => {
        const aceso = app.sobre === `p${k}`;
        D.anel(g, ...tela(...p), aceso ? 8 : 6, cinza ? D.SUAVE : D.LARANJA, 2.2, aceso ? D.LARANJA : D.FUNDO);
      });
    }
    // Duas barras que partem do meio: a soma e a corrente de dentro.
    function medidor(g, w) {
      const { x: x0, w: cabe } = app.espaco();
      const estreito = app.estreito();
      const inteiro = min(cabe, 560);
      const x = x0 + (cabe - inteiro) / 2;
      const nomes = estreito ? ["soma B·dl", "μ₀ I dentro"] : ["soma de B·dl", "μ₀ × corrente de dentro"];
      const rotulo = estreito ? 78 : 166;
      const numero = estreito ? 78 : 92;
      const [meio, meia] = [x + rotulo + (inteiro - rotulo - numero) / 2, (inteiro - rotulo - numero) / 2 - 4];
      const escala = Calculo.MU0 * max(1e-9, ler().fios.reduce((total, { I }) => total + abs(I), 0), abs(feito.dentro));
      g.fillStyle = "rgb(10 10 9 / .82)";
      g.fillRect(x - 6, 6, inteiro + 12, 58);
      [feito.soma, Calculo.MU0 * feito.dentro].forEach((valor, n) => {
        const y = 22 + 25 * n;
        const longo = anda.vai(`b${n}`, feito.emCima ? 0 : valor / escala, 1) * meia;
        D.letra(g, nomes[n], x + rotulo - 8, y, { lado: "right", tamanho: estreito ? 12 : 13.5, cor: D.SUAVE });
        g.fillStyle = "rgb(241 240 238 / .08)";
        g.fillRect(meio - meia, y - 7, 2 * meia, 14);
        g.fillStyle = longo < 0 ? D.AZUL : D.LARANJA;
        g.fillRect(min(meio, meio + longo), y - 7, abs(longo), 14);
        D.letra(g, feito.emCima ? "sem valor" : TM(limpar(valor, escala), 3), x + inteiro - numero + 4, y, { lado: "left", tamanho: 13, peso: 600, cor: feito.emCima ? D.CINZA : D.BRANCO });
      });
      D.traco(g, [[meio, 10], [meio, 59]], D.BRANCO, 1.4);
      return w;
    }
    // O que sobra do arredondamento vira zero.
    const limpar = (valor, escala) => (abs(valor) < 1e-9 * escala ? 0 : valor);
    const somaLimpa = () => limpar(feito.soma, Calculo.MU0 * ler().fios.reduce((total, { I }) => total + abs(I), 0));

    function desenhar(g, w, h, dt) {
      anda.comecar(dt);
      v = vista();
      refazerFundo(w, h);
      pintarFundo(g);
      pintarFios(g);
      pintarCurva(g, dt);
      medidor(g, w);
      if (agulhas.escala && !app.estreito() && !dito()) D.letra(g, `limalha: de ${u(agulhas.escala[0], "T", 2)} (cinza) a ${u(agulhas.escala[1], "T", 2)} (laranja)`, w - 14, h - 22, { lado: "right", tamanho: 12, cor: D.SUAVE });
      return anda.mexendo || !Ciclo.parado();
    }

    // ---- Mouse e teclado
    const mudarFio = (id, extra, opcoes) => app.trocar({ nota: null, fios: ler().fios.map(fio => (fio.id === id ? { ...fio, ...extra } : fio)) }, opcoes);
    const mudarCurva = (extra, opcoes) => app.trocar({ curva: { ...ler().curva, ...extra } }, opcoes);
    const centro = () => [0, 1].map(e => limpo(ler().curva.pontos.reduce((total, p) => total + p[e], 0) / 8));
    const tamanho = () => {
      const [x, y] = centro();
      return limpo(ler().curva.pontos.reduce((total, p) => total + hypot(p[0] - x, p[1] - y), 0) / 8);
    };
    function levar(pontos, dx, dy) {
      // O centro não sai do palco.
      const [cx, cy] = [0, 1].map(e => pontos.reduce((total, p) => total + p[e], 0) / 8);
      const [nx, ny] = prender(cx + dx, cy + dy);
      return pontos.map(([x, y]) => [limpo(x + nx - cx), limpo(y + ny - cy)]);
    }
    const deformar = (k, x, y, opcoes) => mudarCurva({ forma: "livre", pontos: ler().curva.pontos.map((p, n) => (n === k ? prender(x, y) : p)) }, opcoes);
    function sob(x, y, folga) {
      v = vista();
      const { fios, curva: c } = ler();
      const k = c.pontos.findIndex(p => {
        const [a, b] = tela(...p);
        return hypot(a - x, b - y) < 9 + folga;
      });
      if (k >= 0) return { id: `p${k}`, cursor: "grab", ficha: "curva", mover: (px, py) => deformar(k, ...mundo(px, py), { guardar: false }) };
      const fio = fios.findLast(cada => {
        const [a, b] = tela(cada.x, cada.y);
        return hypot(a - x, b - y) < raioDe(cada) + folga * 0.6;
      });
      if (fio) {
        const [mx, my] = mundo(x, y);
        return { id: fio.id, cursor: "grab", mover(px, py) {
          const [nx, ny] = mundo(px, py);
          const [a, b] = prender(fio.x + nx - mx, fio.y + ny - my);
          mudarFio(fio.id, { x: a, y: b }, { guardar: false });
        } };
      }
      const [mx, my] = mundo(x, y);
      if (Ampere.distancia(caminho, mx, my) * v.s < 9 + folga) {
        const antes = c.pontos;
        return { id: "curva", cursor: "move", mover(px, py) {
          const [nx, ny] = mundo(px, py);
          mudarCurva({ pontos: levar(antes, nx - mx, ny - my) }, { guardar: false });
        } };
      }
      return null;
    }
    function alvos() {
      v = vista();
      const passo = 0.04 * ler().meia;
      const c = centro();
      const [x, y] = tela(c[0], c[1]);
      const lista = [{ id: "curva", x, y, rotulo: `Curva: soma de ${feito.emCima ? "valor não definido" : TM(somaLimpa(), 3)}. As setas movem.`, setas: (dx, dy) => mudarCurva({ pontos: levar(ler().curva.pontos, dx * passo, -dy * passo) }) }];
      ler().curva.pontos.forEach((p, k) => {
        const [a, b] = tela(...p);
        lista.push({ id: `p${k}`, x: a, y: b, rotulo: `Ponto ${k + 1} da curva. As setas deformam.`, abrir: () => app.abrirFicha("curva", true), setas: (dx, dy) => deformar(k, p[0] + dx * passo, p[1] - dy * passo) });
      });
      for (const fio of ler().fios) {
        const [a, b] = tela(fio.x, fio.y);
        lista.push({ id: fio.id, x: a, y: b, rotulo: `Fio de ${comSinal(fio.I)}, ${feito.voltas.get(fio.id) ? "dentro" : "fora"} da curva. As setas movem.`, setas(dx, dy) {
          const [nx, ny] = prender(fio.x + dx * passo, fio.y - dy * passo);
          mudarFio(fio.id, { x: nx, y: ny });
        } });
      }
      return lista;
    }
    function colocar(I, R) {
      const { fios, proximo, meia } = ler();
      if (fios.length >= LIMITE) return;
      const cabe = ([x, y]) => fios.every(fio => hypot(fio.x - x, fio.y - y) > 0.22 * meia + fio.R + R) && Ampere.distancia(caminho, x, y) > 0.12 * meia + R;
      const lugares = [[0, 0], [0.25, 0], [-0.25, 0], ...Array.from({ length: 60 }, (_, n) => [(sorteio(n, 1) - 0.5) * 2.6, (sorteio(n, 2) - 0.5) * 1.6])].map(([x, y]) => [x * meia, y * meia]);
      const [x, y] = lugares.find(cabe) || lugares.at(-1);
      const id = `f${proximo}`;
      app.trocar({ nota: null, fios: [...fios, { id, x: limpo(x), y: limpo(y), I, R }], proximo: proximo + 1 });
      app.abrirFicha(id);
    }
    function tirar(id) {
      if (!fioDe(id)) return;
      app.ficha = false;
      app.escolhida = null;
      app.trocar({ nota: null, fios: ler().fios.filter(fio => fio.id !== id) });
    }
    function formar(forma) {
      const [x, y] = centro();
      mudarCurva(curva(forma, x, y, limita(tamanho(), 0.05 * ler().meia, 1.5 * ler().meia)));
    }

    // ---- O que a página diz
    const fora = () => ler().fios.reduce((total, fio) => total + (feito.voltas.get(fio.id) || feito.cortados.includes(fio) ? 0 : fio.I), 0);
    const dentro = () => limpar(feito.dentro, ler().fios.reduce((total, { I }) => total + abs(I), 0));
    function quais() {
      if (!ler().fios.length || feito.emCima) return [];
      const zero = somaLimpa() === 0 && ler().fios.some(({ I }) => I);
      return ["dentro", ler().fios.some(fio => !feito.voltas.get(fio.id) && !feito.cortados.includes(fio)) && "fora", zero && "zero", feito.constante && "simetria"].filter(Boolean);
    }
    const nome = { dentro: () => `Dentro: ${comSinal(dentro())}`, fora: () => `Fora: ${comSinal(limpar(fora(), 1e3))}`, zero: () => "Soma zero, campo não", simetria: () => "B igual na curva toda" };
    const frases = {
      dentro: () => (feito.cortados.length ? "A curva corta um fio grosso: só a parte de dentro conta, e o valor é aproximado." : "Só estes fios contam na soma. Amasse a curva: enquanto eles ficarem dentro, nada muda."),
      fora: () => "Estes fios mudam B em cada ponto da curva, mas as partes deles se cancelam na volta.",
      zero: () => "Há trechos a favor (laranja) e contra (azul), que se cancelam. O campo na curva não é zero.",
      simetria: () => `Com B constante, a lei dá o valor dele: ${u(feito.constante.B, "T", 3)}.`
    };
    function dito() {
      if (feito.emCima) return "Em cima do fio, a soma não é definida.";
      return selo && quais().includes(selo) ? frases[selo]() : "";
    }
    const grosso = () => {
      const escolhido = fioDe(app.escolhida);
      return escolhido?.R ? escolhido : ler().fios.find(({ R }) => R);
    };
    const grafico = Grafico.criar(170, "B em volta do fio grosso, contra a distância ao centro");
    const tira = { caixa: Ficha.criar("div"), atualizar() {
      const fio = grosso();
      if (!fio) return;
      grafico.pintar((g, w, h) => {
        const area = { x: 58, y: 26, w: w - 80, h: h - 66 };
        const pontos = Array.from({ length: 201 }, (_, n) => [5 * fio.R * n / 200, hypot(...Ampere.campoDoFio(fio, fio.x + 5 * fio.R * n / 200, fio.y))]);
        const faixa = Grafico.faixa(pontos.map(([, B]) => B), 0.14);
        const e = Grafico.eixos(g, area, { de: 0, ate: 5 * fio.R, nome: "distância ao centro", unidade: "m" }, { de: faixa[0], ate: faixa[1], nome: "B só do fio grosso", unidade: "T" });
        g.fillStyle = "rgb(255 155 113 / .13)";
        g.fillRect(area.x, area.y, e.X(fio.R) - area.x, area.h);
        if (e.X(fio.R) - area.x > 90) D.letra(g, "dentro do fio", (area.x + e.X(fio.R)) / 2, area.y + area.h - 14, { tamanho: 12, cor: D.SUAVE });
        Grafico.curva(g, area, pontos.map(([r, B]) => [e.X(r), e.Y(B)]), Grafico.CURVAS[0]);
        const maior = pontos[40][1];
        if (maior) D.letra(g, `na superfície: ${u(maior, "T", 3)}`, e.X(fio.R) + 10, e.Y(maior) - 2, { lado: "left", tamanho: 12.5 });
      });
    } };
    tira.caixa.append(grafico.canvas);
    const ver = (id, titulo, tecla, figura) => ({ id, nome: titulo, tecla, figura, ligada: ler().mostrar[id], clicar: () => app.trocar({ mostrar: { ...ler().mostrar, [id]: !ler().mostrar[id] } }) });
    const forma = (id, titulo, tecla, figura) => ({ id, nome: `Curva: ${titulo}`, tecla, figura, ligada: ler().curva.forma === id, clicar: () => formar(id) });

    return {
      mudou, desenhar, sob, alvos, vazio,
      abrir() { ondas = []; },
      tira: () => (grosso() ? tira : null),
      caixas() {
        const cheio = ler().fios.length >= LIMITE;
        const por = (id, titulo, tecla, figura, I, R) => ({ id, nome: cheio ? `${titulo} (cabem ${LIMITE})` : titulo, tecla, figura, presa: cheio, clicar: () => colocar(I, R) });
        return [
          ["Colocar", [
            por("sai", "Corrente que sai", "1", '<circle cx="17" cy="13" r="9"/><circle cx="17" cy="13" r="2"/>', 10, 0),
            por("entra", "Corrente que entra", "2", '<circle cx="17" cy="13" r="9"/><path d="M11 7l12 12M23 7L11 19"/>', -10, 0),
            por("grosso", "Fio grosso", "3", '<circle cx="17" cy="13" r="11"/><circle cx="17" cy="13" r="6"/><circle cx="17" cy="13" r="1.500"/>', 10, Number((0.2 * ler().meia).toPrecision(2)))
          ]],
          ["Curva", [
            forma("circulo", "Círculo", "C", '<circle cx="17" cy="13" r="10" stroke-dasharray="4 3"/>'), forma("quadrado", "Quadrado", "Q", '<path d="M7 3h20v20H7z" stroke-dasharray="4 3"/>'),
            forma("livre", "Livre", "L", '<path d="M8 8c5-8 9 3 14-3s8 8 3 11-5 8-11 5-10-5-6-13z" stroke-dasharray="4 3"/>')
          ]],
          ["Mostrar", [ver("limalha", "Limalha", "M", '<path d="M4 7l5-2M13 5h8M25 5l5 2M4 13h6M14 13h6M24 13h6M4 19l5 2M13 21h8M25 21l5-2"/>'), ver("linhas", "Linhas de B", "B", '<circle cx="17" cy="13" r="4"/><circle cx="17" cy="13" r="10"/><path d="M15 0.500l4 2.500-4 2.500"/>')]]
        ];
      },
      editar() {
        const { fios } = ler();
        const fio = fioDe(app.escolhida);
        return [{ id: "inverter", nome: "Inverter a corrente", tecla: "I", figura: '<path d="M6 9h20M21 4l5 5-5 5M28 19H8M13 14l-5 5 5 5"/>', presa: !fios.length, clicar: () => app.trocar({ fios: fios.map(cada => (!fio || cada === fio ? { ...cada, I: -cada.I } : cada)) }) }];
      },
      existe: id => id === "curva" || /^p\d$/.test(id) || Boolean(fioDe(id)),
      chaveDaFicha: id => `${Boolean(fioDe(id)?.R)}:${ler().meia}`,
      ficha(id, quadro) {
        const meia = ler().meia;
        if (fioDe(id)) return AmpereConta.fichaFio(quadro, () => fioDe(id), extra => mudarFio(id, extra), { meia, largo: largo(), tirar: () => tirar(id) });
        return AmpereConta.fichaCurva(quadro, () => ler().curva, {
          centro, tamanho, formar, meia, largo: largo(),
          mover: (x, y) => mudarCurva({ pontos: levar(ler().curva.pontos, x - centro()[0], y - centro()[1]) }),
          mudarTamanho(novo) {
            const [[x, y], antes] = [centro(), tamanho()];
            mudarCurva({ pontos: ler().curva.pontos.map(p => [limpo(x + (p[0] - x) * novo / antes), limpo(y + (p[1] - y) * novo / antes)]) });
          }
        });
      },
      apagar: tirar,
      selos: () => quais().map(id => ({ id, texto: nome[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => (!ler().fios.length ? "" : feito.emCima ? "<small>Curva em cima do fio</small>" : `<small>∮ B·dl</small> ${TM(somaLimpa(), 3)}`),
      frase: dito,
      dica: () => (ler().fios.length ? "Amasse o elástico: a soma só muda quando um fio entra ou sai." : "Ponha um fio com as caixinhas à esquerda."),
      conta: () => Comum.cartoes(AmpereConta.cartoes({ fios: ler().fios, feito: { ...feito, soma: somaLimpa(), dentro: dentro() }, constante: feito.constante, nota: ler().nota, noMeio: hypot(...Ampere.campo(ler().fios, 0, 0)) })),
      descricao: () => `Corte com ${ler().fios.length} fios que furam a tela e uma curva fechada.`,
      lista: () => [...ler().fios.slice(0, 20).map(fio => `Fio de ${comSinal(fio.I)}, ${feito.voltas.get(fio.id) ? "dentro" : "fora"} da curva`), `Soma de B·dl: ${feito.emCima ? "não definida" : TM(somaLimpa())}`, `Corrente de dentro: ${comSinal(dentro())}`],
      planilha: () => ["circulacao.csv", [["x (m)", "y (m)", "Bx (T)", "By (T)", "B·dl do trecho (T·m)"], ...caminho.map(([x, y], n) => [Comum.emPassos(x, ler().meia * 1e-3), Comum.emPassos(y, ler().meia * 1e-3), ...Ampere.campo(ler().fios, x, y), feito.porTrecho[n]])]],
      exemplo(caso) {
        selo = caso.selo ?? null;
        ondas = [];
        anda.esquecer();
      }
    };
  }
  return { inicial, vazio, serve, montar, curva, caixa };
})();

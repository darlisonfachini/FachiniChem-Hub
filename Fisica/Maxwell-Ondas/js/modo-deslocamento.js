// Modo 2: a corrente de deslocamento. Um capacitor que carrega, uma curva em volta do fio e um saco que se estica a partir dela.
// No desenho, a unidade é o raio das placas, e o zero é o meio do capacitor.
const ModoDeslocamento = (() => {
  const D = Desenho;
  const { u, campo, escolha, limita, entre, limpo, metros, fracao, linha } = Comum;
  const { MU0, EPS0, campoB, furos, circuito, capacidade, subidaDeE } = Calculo;
  const { PI, abs, sign, sqrt, cos, sin, max, min, hypot } = Math;
  const BOCA = -1.9;
  const PLACA = 0.62; // a distância de cada placa ao meio
  const FIM = 0.42; // até onde o saco vai
  const S_PLACA = (-PLACA - BOCA) / (FIM - BOCA);
  const FAISCA = 3e6; // V/m, no ar seco
  const DURA = 7; // segundos na tela
  const inicial = () => ({ fonte: "constante", I: 2, V: 100, Rf: 1e6, R: 0.05, d: 1e-3, saco: 0.8, raio: 1.25, rB: 0.025, maxwell: true, mostrar: { E: true, B: true } });
  const serve = e => ["constante", "rc"].includes(e.fonte) && entre(e.I, -1e4, 1e4) && entre(e.V, 1e-3, 1e6) && entre(e.Rf, 1e-3, 1e12) && entre(e.R, 1e-3, 10) && entre(e.d, 1e-6, 1) &&
    entre(e.saco, 0, 1) && entre(e.raio, 0.2, 1.6) && entre(e.rB, 0, 30) && typeof e.maxwell === "boolean" && Boolean(e.mostrar);

  function montar(app, ler) {
    let parte = 0.35; // do tempo do processo, de 0 a 1
    let espera = 0;
    let tocando = true;
    let selo = null;
    let lugar = null;
    let andado = 0;

    // ---- O circuito, no instante que está na tela
    const total = () => {
      const { fonte, I, R, Rf, d } = ler();
      if (fonte === "rc") return 5 * Rf * capacidade(R, d);
      return I ? FAISCA / abs(subidaDeE(I, R)) : 1;
    };
    function em(t) {
      const { fonte, I, R, d } = ler();
      if (fonte === "constante") return { t, I, E: subidaDeE(I, R) * t };
      const rc = circuito(ler(), t);
      return { t, I: rc.I, E: rc.Vc / d, tau: rc.tau };
    }
    // Com as animações desligadas, o começo (E = 0) não mostra nada: vale um instante do meio, t = τ no circuito RC.
    const instante = () => (Ciclo.parado() && !parte ? 0.2 : parte);
    const agora = () => em(instante() * total());
    const fundo = () => (ler().saco > S_PLACA ? "placas" : "fio");
    const conta = () => furos(agora().I, fundo(), ler().raio * ler().R, ler().R);
    const soma = () => { const { corrente, deslocamento } = conta(); return corrente + (ler().maxwell ? deslocamento : 0); };
    const zera = valor => (abs(valor) < 1e-12 * abs(agora().I) ? 0 : valor);

    // ---- Desenho
    const elipse = (g, x, y, r, cor, largura, dentro, tracejado = []) => {
      g.beginPath();
      g.ellipse(x, y, max(1, r * 0.24), max(1, r), 0, 0, 2 * PI);
      if (dentro) {
        g.fillStyle = dentro;
        g.fill();
      }
      if (!cor) return;
      g.setLineDash(tracejado);
      g.strokeStyle = cor;
      g.lineWidth = largura;
      g.stroke();
      g.setLineDash([]);
    };
    function medirPalco() {
      const { x, w } = app.espaco();
      const h = app.altura;
      const P = min(h * 0.2, w * 0.17);
      return { P, cx: x + w * 0.54, cy: h * 0.36, x0: x, x1: x + w };
    }
    const xDoSaco = saco => BOCA + saco * (FIM - BOCA);
    function desenhar(g, w, h, dt) {
      const parado = Ciclo.parado();
      if (!parado && tocando) {
        andado += dt;
        if (parte >= 1) {
          espera += dt;
          if (espera > 1.2) parte = espera = 0;
        } else parte = min(1, parte + dt / DURA);
      }
      const e = ler();
      const { I, E, t } = agora();
      const { P, cx, cy, x0, x1 } = lugar = medirPalco();
      const X = valor => cx + valor * P;
      const lado = sign(I);
      const raio = e.raio * P;
      const [boca, base] = [X(BOCA), X(xDoSaco(e.saco))];
      const nasPlacas = fundo() === "placas";
      const { corrente, deslocamento } = conta();
      const corSaco = e.maxwell || !nasPlacas ? "255 155 113" : "255 107 94";

      // O fundo da cena: as metades de trás.
      elipse(g, boca, cy, raio, "rgb(134 182 214 / .4)", 2);
      if (e.saco > 0.02) {
        g.fillStyle = `rgb(${corSaco} / .1)`;
        g.fillRect(boca, cy - raio, base - boca, 2 * raio);
      }
      // O fio e as bolinhas da corrente.
      const fio = (a, b) => {
        D.traco(g, [[a, cy], [b, cy]], "#d6d3cf", 8);
        const quantas = max(3, Math.round((b - a) / 34));
        for (let k = 0; k < quantas && I; k++) {
          const p = ((k / quantas + lado * andado * 0.9 * abs(I / em(0).I) / quantas) % 1 + 1) % 1;
          D.disco(g, a + (b - a) * p, cy, 3, D.FUNDO);
        }
      };
      fio(x0, X(-PLACA));
      const placa = (valor, sinal) => {
        elipse(g, X(valor) + 5, cy, P, null, 0, "#3a3733");
        elipse(g, X(valor), cy, P, D.SUAVE, 2.2, "#272523");
        const cor = sinal > 0 ? D.LARANJA : D.AZUL;
        const cheia = min(1, abs(E) / (e.fonte === "rc" ? e.V / e.d : FAISCA));
        if (E) for (const y of [-0.7, -0.35, 0, 0.35, 0.7]) {
          g.globalAlpha = 0.25 + 0.75 * cheia;
          D.letra(g, sinal > 0 ? "+" : "−", X(valor) + (sinal * lado > 0 ? 3 : 2), cy + y * P, { cor, tamanho: 16, peso: 700, contorno: false });
          g.globalAlpha = 1;
        }
      };
      placa(-PLACA, sign(E));
      // E entre as placas cresce com a carga.
      if (e.mostrar.E && E) {
        const cheia = min(1, abs(E) / (e.fonte === "rc" ? e.V / e.d : FAISCA));
        const longa = (2 * PLACA - 0.42) * P * (0.22 + 0.78 * cheia);
        for (const y of [-0.8, -0.48, -0.16, 0.16, 0.48, 0.8]) {
          const de = X(-PLACA) + 0.24 * P * sqrt(1 - y * y) + 8;
          D.seta(g, E > 0 ? de : de + longa, cy + y * P, E > 0 ? de + longa : de, cy + y * P, D.LARANJA, 2.4);
        }
      }
      // O fundo do saco, e o que o fura.
      elipse(g, base, cy, raio, `rgb(${corSaco})`, 2.4, `rgb(${corSaco} / .26)`);
      if (e.saco > 0.02) for (const y of [-raio, raio]) D.traco(g, [[boca, cy + y], [base, cy + y]], `rgb(${corSaco})`, 2);
      if (nasPlacas) {
        if (e.raio < 1 && I) for (const y of [-1, 1]) {
          // A carga que se espalha pela placa sai pelo lado do saco.
          const [de, ate] = [cy + y * raio * 0.72, cy + y * (raio + 20)];
          D.seta(g, X(-PLACA) - 7, lado > 0 ? de : ate, X(-PLACA) - 7, lado > 0 ? ate : de, D.BRANCO, 3);
        }
        if (I) for (const y of [-0.8, -0.48, -0.16, 0.16, 0.48, 0.8]) if (abs(y) < e.raio) D.disco(g, base, cy + y * P, 3.6, e.maxwell ? D.LARANJA : D.CINZA);
      }
      placa(PLACA, -sign(E));
      fio(X(PLACA) + 6, x1);
      if (!nasPlacas) {
        D.disco(g, base, cy, 8, D.BRANCO);
        D.disco(g, base, cy, 4, D.LARANJA);
      }
      // A curva, com B em volta. É sempre a mesma.
      const metade = Array.from({ length: 25 }, (_, k) => [boca + raio * 0.24 * cos(-PI / 2 + PI * k / 24), cy - raio * sin(-PI / 2 + PI * k / 24)]);
      D.traco(g, metade, D.AZUL, 3.6);
      const setaDeB = (x, r) => {
        if (!lado || r < 6) return;
        const [a, b] = lado > 0 ? [0.42, 0.68] : [0.68, 0.42];
        const ponto = y => [x + r * 0.24 * sqrt(1 - y * y), cy + r * y];
        const [p, q] = [ponto(a), ponto(b)];
        D.seta(g, ...p, ...q, D.AZUL, 3.6);
      };
      if (e.mostrar.B) setaDeB(boca, raio);
      // B entre as placas, e a sonda.
      const sonda = min(e.rB / e.R, 1.72) * P;
      if (e.mostrar.B) {
        const volta = Array.from({ length: 25 }, (_, k) => [X(0.1) + sonda * 0.24 * cos(-PI / 2 + PI * k / 24), cy - sonda * sin(-PI / 2 + PI * k / 24)]);
        if (I) D.traco(g, volta, "rgb(134 182 214 / .8)", 2);
        setaDeB(X(0.1), sonda);
        D.anel(g, X(0.1), cy - sonda, app.sobre === "sonda" ? 11 : 8.5, D.AZUL, 3.2, D.FUNDO);
      }
      // As pegas do saco.
      D.anel(g, boca, cy - raio, app.sobre === "raio" ? 11 : 8.5, D.AZUL, 3.2, D.FUNDO);
      D.anel(g, base, cy + raio, app.sobre === "saco" ? 12 : 9.5, `rgb(${corSaco})`, 3.4, D.FUNDO);
      D.traco(g, [[base - 5, cy + raio], [base + 5, cy + raio]], `rgb(${corSaco})`, 2);

      const estreito = app.estreito();
      const tamanho = estreito ? 12.5 : 14;
      if (I) {
        D.seta(g, lado > 0 ? x0 + 4 : x0 + 50, cy - 22, lado > 0 ? x0 + 50 : x0 + 4, cy - 22, D.BRANCO, 3);
        D.letra(g, `I = ${u(abs(I), "A", 3)}`, x0 + 2, cy + (estreito ? 24 : -42), { lado: "left", tamanho });
      } else D.letra(g, "I = 0", x0 + 2, cy - 24, { lado: "left", tamanho });
      D.letra(g, "a curva", boca, cy - raio - 22, { cor: D.AZUL, tamanho });
      if (!estreito || e.saco < 0.3) D.letra(g, e.saco > 0.02 ? "puxe o saco" : "superfície plana", base, cy + raio + 24, { cor: `rgb(${corSaco})`, tamanho });
      D.letra(g, `t = ${u(t, "s", 3)}`, x1 - 4, 24, { lado: "right", tamanho, cor: D.SUAVE });
      D.letra(g, `E = ${u(abs(E), "V/m", 3)}`, x1 - 4, 44, { lado: "right", tamanho, cor: D.LARANJA });
      barras(g, x0, x1, h, corrente, deslocamento, I);
      return !parado && tocando;
    }
    // As duas parcelas, uma depois da outra, contra a corrente do fio.
    function barras(g, x0, x1, h, corrente, deslocamento, I) {
      const { maxwell } = ler();
      const estreito = app.estreito();
      const largo = min(x1 - x0 - 8, 720);
      const x = x0 + (x1 - x0 - largo) / 2;
      const y = h - (estreito ? 116 : 104);
      const cheio = abs(em(0).I) || 1;
      const escala = largo / cheio;
      const [a, b] = [abs(corrente) * escala, abs(deslocamento) * escala];
      g.fillStyle = "#1c1b19";
      g.fillRect(x, y, largo, 22);
      g.fillStyle = "#e4e1dc";
      g.fillRect(x, y, a, 22);
      g.fillStyle = maxwell ? D.LARANJA : "rgb(255 155 113 / .16)";
      g.fillRect(x + a, y, b, 22);
      if (!maxwell && b > 1) D.traco(g, [[x + a, y], [x + a + b, y], [x + a + b, y + 22], [x + a, y + 22], [x + a, y]], D.LARANJA, 1.4, [5, 5]);
      const ate = x + abs(I) * escala;
      D.traco(g, [[ate, y - 7], [ate, y + 29]], D.BRANCO, 2, [3, 3]);
      const t = estreito ? 12.5 : 14;
      D.letra(g, `corrente que fura: ${u(zera(abs(corrente)), "A", 3)}`, x, y - 17, { lado: "left", tamanho: t });
      const nome = `ε₀ dΦ_E/dt: ${u(zera(abs(deslocamento)), "A", 3)}`.replace("Φ_E", "Φᴇ");
      D.letra(g, `${maxwell ? "" : "esquecido: "}${nome}`, x + largo, estreito ? y + 38 : y - 17, { lado: "right", tamanho: t, cor: maxwell ? D.LARANJA : D.ERRO });
    }

    // ---- Mouse e teclado
    const longeDaPlaca = saco => (abs(saco - S_PLACA) < 0.06 ? S_PLACA + (saco < S_PLACA ? -0.06 : 0.06) : saco);
    const porSaco = (valor, opcoes) => app.trocar({ saco: Number(longeDaPlaca(limita(valor, 0, 1)).toFixed(3)) }, opcoes);
    const porRaio = (valor, opcoes) => app.trocar({ raio: Number(limita(valor, 0.2, 1.6).toFixed(2)) }, opcoes);
    const porSonda = (valor, opcoes) => app.trocar({ rB: limpo(Number((limita(valor, 0, 3) * ler().R).toPrecision(3))) }, opcoes);
    function lugares() {
      const { P, cx, cy } = lugar || medirPalco();
      const { saco, raio, rB, R } = ler();
      return { boca: [cx + BOCA * P, cy - raio * P], base: [cx + xDoSaco(saco) * P, cy + raio * P], sonda: [cx + 0.1 * P, cy - min(rB / R, 1.72) * P] };
    }
    function sob(x, y, folga) {
      const { P, cx, cy, x0, x1 } = lugar || medirPalco();
      const { boca, base, sonda } = lugares();
      const { saco, raio, mostrar } = ler();
      const solto = { guardar: false };
      const perto = ([a, b]) => hypot(x - a, y - b) < 13 + folga;
      const puxa = (_x, _y, dx) => porSaco(saco + dx / P / (FIM - BOCA), solto);
      if (perto(base)) return { id: "saco", cursor: "ew-resize", mover: puxa };
      if (perto(boca)) return { id: "raio", cursor: "ns-resize", mover: (_x, _y, _dx, dy) => porRaio(raio - dy / P, solto) };
      if (mostrar.B && perto(sonda)) return { id: "sonda", cursor: "ns-resize", mover: (_x, _y, _dx, dy) => porSonda((cy - sonda[1] - dy) / P, solto) };
      // O fundo do saco inteiro também serve para puxar.
      if (((x - base[0]) / (0.24 * raio * P + 8 + folga)) ** 2 + ((y - cy) / (raio * P)) ** 2 < 1) return { id: "saco", cursor: "ew-resize", mover: puxa };
      if (abs(abs(x - cx) - PLACA * P) < 0.24 * P + folga && abs(y - cy) < P) return { id: "capacitor" };
      if (abs(y - cy) < 12 + folga && x > x0 && x < x1) return { id: "fonte" };
      return null;
    }
    function alvos() {
      const { P, cx, cy, x1 } = lugar || medirPalco();
      const { boca, base, sonda } = lugares();
      const { saco, raio, rB, R, mostrar } = ler();
      return [
        { id: "saco", x: base[0], y: base[1], rotulo: `Fundo do saco, ${fundo() === "fio" ? "no fio" : "entre as placas"}. As setas para os lados o puxam.`, setas: (dx, dy) => {
          // Perto da placa, a tecla faz o fundo passar para o outro lado.
          const novo = saco + 0.06 * (dx - dy);
          porSaco(abs(novo - S_PLACA) < 0.06 ? S_PLACA + 0.061 * (dx - dy) : novo);
        } },
        { id: "raio", x: boca[0], y: boca[1], rotulo: `Curva em volta do fio, com ${metros(raio * R, 3)} de raio. As setas para cima e para baixo mudam o raio.`, setas: (dx, dy) => porRaio(raio + 0.05 * (dx - dy)) },
        ...(mostrar.B ? [{ id: "sonda", x: sonda[0], y: sonda[1], rotulo: `Sonda de B, a ${metros(rB, 3)} do eixo. As setas a movem.`, setas: (dx, dy) => porSonda(rB / R + 0.1 * (dx - dy)) }] : []),
        { id: "capacitor", x: cx + PLACA * P, y: cy + P, rotulo: `Capacitor de placas com ${metros(R, 3)} de raio` },
        { id: "fonte", x: x1 - 30, y: cy, rotulo: `Fio, com ${u(agora().I, "A", 3)}` }
      ];
    }
    function ficha(id, quadro) {
      const trocar = nome => valor => app.trocar({ [nome]: valor });
      const poe = (rotulo, nome, unidade, faixa, texto) => [campo(rotulo, unidade, faixa, texto, ler()[nome], trocar(nome)), () => ler()[nome]];
      if (id === "capacitor") return Comum.ficha(quadro, "Capacitor", [poe("Raio das placas", "R", "m", [1e-3, 10], "de 1 mm a 10 m"), poe("Distância entre elas", "d", "m", [1e-6, 1], "de 1 µm a 1 m")]);
      if (id === "sonda") return Comum.ficha(quadro, "Sonda de B", [poe("Distância do eixo, r", "rB", "m", [0, 30], "de 0 a 30 m")]);
      if (id === "saco" || id === "raio") return Comum.ficha(quadro, "Saco", [
        [campo("Raio da curva", "m", [0, 20], "de 0,2 a 1,6 vez o raio das placas", ler().raio * ler().R, valor => {
          const vezes = valor / ler().R;
          if (vezes < 0.2 - 1e-9 || vezes > 1.6 + 1e-9) return app.avisar(`O raio da curva vai de ${metros(0.2 * ler().R, 3)} a ${metros(1.6 * ler().R, 3)}.`);
          return app.trocar({ raio: limita(limpo(vezes), 0.2, 1.6) });
        }), () => limpo(ler().raio * ler().R)],
        [escolha("O fundo está", [["fio", "No fio"], ["placas", "Entre as placas"]], fundo(), valor => porSaco(valor === "fio" ? 0 : 0.8)), fundo]
      ]);
      const { fonte } = ler();
      return Comum.ficha(quadro, "Fonte", [
        [escolha("Tipo", [["constante", "Corrente constante"], ["rc", "Bateria e resistência"]], fonte, comFonte), () => ler().fonte],
        ...(fonte === "constante" ? [poe("Corrente I", "I", "A", [-1e4, 1e4], "de −10 a 10 kA")] : [poe("Bateria V", "V", "V", [1e-3, 1e6], "de 1 mV a 1 MV"), poe("Resistência", "Rf", [["Ω", 1], ["kΩ", 1e3], ["MΩ", 1e6], ["GΩ", 1e9]], [1e-3, 1e12], "de 1 mΩ a 1000 GΩ")])
      ]);
    }
    function comFonte(fonte) {
      parte = 0;
      app.trocar({ fonte });
    }

    // ---- Os dois gráficos
    const tira = fazerTira();
    function fazerTira() {
      const caixa = Ficha.criar("div", "dois-graficos");
      const tempo = Grafico.criar(168, "Corrente no fio e corrente de deslocamento, no tempo. As setas movem o instante.");
      const perto = Grafico.criar(168, "Campo magnético entre as placas, contra a distância do eixo. As setas movem a sonda.");
      caixa.append(tempo.canvas, perto.canvas);
      const areaDe = largura => ({ x: 56, y: 26, w: largura - 72, h: 100 });
      const pegar = (canvas, faz, tecla) => {
        canvas.tabIndex = 0;
        const usar = (evento, fim) => {
          const area = areaDe(canvas.clientWidth);
          faz(limita((evento.clientX - canvas.getBoundingClientRect().left - area.x) / area.w, 0, 1), fim);
        };
        canvas.addEventListener("pointerdown", evento => { canvas.setPointerCapture(evento.pointerId); usar(evento, false); });
        canvas.addEventListener("pointermove", evento => { if (canvas.hasPointerCapture(evento.pointerId)) usar(evento, false); });
        canvas.addEventListener("pointerup", evento => usar(evento, true));
        canvas.addEventListener("keydown", evento => {
          const lado = { ArrowLeft: -1, ArrowRight: 1 }[evento.key];
          if (!lado) return;
          evento.preventDefault();
          evento.stopPropagation();
          tecla(lado);
        });
      };
      const porTempo = valor => {
        tocando = false;
        espera = 0;
        parte = limita(valor, 0, 1);
        app.mostrar();
      };
      pegar(tempo.canvas, porTempo, lado => porTempo(instante() + lado * 0.04));
      pegar(perto.canvas, (valor, fim) => porSonda(valor * 3, { guardar: fim }), lado => porSonda(ler().rB / ler().R + lado * 0.1));
      function pintar() {
        const fim = total();
        const { R, rB } = ler();
        tempo.pintar((g, largura) => {
          const area = areaDe(largura);
          const pontos = Array.from({ length: 81 }, (_, k) => em(fim * k / 80));
          const [de, ate] = Grafico.faixa(pontos.map(({ I }) => I), 0.25);
          const { X, Y } = Grafico.eixos(g, area, { de: 0, ate: fim, nome: "t", unidade: "s" }, { de, ate, nome: "corrente", unidade: "A" });
          Grafico.curva(g, area, pontos.map(({ t, I }) => [X(t), Y(I)]), { cor: D.BRANCO, traco: [] }, 4);
          Grafico.curva(g, area, pontos.map(({ t, I }) => [X(t), Y(I)]), { cor: D.LARANJA, traco: [8, 8] }, 3);
          const { t, I } = agora();
          D.traco(g, [[X(t), area.y], [X(t), area.y + area.h]], D.SUAVE, 1, [3, 4]);
          D.disco(g, X(t), Y(I), 5, D.LARANJA);
          D.letra(g, "— no fio", largura - 16, 13, { lado: "right", tamanho: 12 });
          D.letra(g, "- - de deslocamento", largura - 74, 13, { lado: "right", tamanho: 12, cor: D.LARANJA });
        });
        perto.pintar((g, largura) => {
          const area = areaDe(largura);
          const corrente = agora().I;
          const maior = campoB(em(0).I, R, R);
          const [de, ate] = Grafico.faixa([maior], 0.2);
          const { X, Y } = Grafico.eixos(g, area, { de: 0, ate: 3 * R, nome: "r", unidade: "m" }, { de, ate, nome: "B", unidade: "T" });
          D.traco(g, [[X(R), area.y], [X(R), area.y + area.h]], D.CINZA, 1.2, [5, 5]);
          D.letra(g, "borda da placa", X(R) + 6, area.y + area.h - 10, { lado: "left", tamanho: 11.5, cor: D.SUAVE });
          Grafico.curva(g, area, Array.from({ length: 121 }, (_, k) => 3 * R * k / 120).map(r => [X(r), Y(campoB(corrente, r, R))]), { cor: D.AZUL, traco: [] }, 2.6);
          const B = campoB(corrente, rB, R);
          if (rB <= 3 * R) D.anel(g, X(rB), Y(B), 7, D.AZUL, 3, D.FUNDO);
          D.letra(g, `B(${metros(rB, 3)}) = ${u(abs(B), "T", 3)}`, largura - 16, 13, { lado: "right", tamanho: 12.5, cor: D.AZUL });
        });
      }
      return { caixa, pintar, atualizar: () => requestAnimationFrame(pintar) };
    }

    // ---- O que a página diz
    const quais = () => [
      ["soma", ler().maxwell ? "A soma é sempre I" : "Falta um termo"],
      ["mexe", "A mesma curva, outra superfície"],
      ["campo", "Há B onde não passa carga"],
      ler().raio < 1 && fundo() === "placas" && ["parte", "Só conta o que está dentro"],
      agora().E && abs(ler().fonte === "rc" ? ler().V / ler().d : 0) > FAISCA && ["faisca", "Aqui saltaria faísca"]
    ].filter(Boolean);
    const frases = {
      soma: () => (ler().maxwell ? "Puxe o saco para onde quiser: o que falta de corrente aparece como campo elétrico que cresce." : fundo() === "placas" ? `A volta de B pede ${u(agora().I, "A", 3)}, e o saco só encontra ${u(zera(conta().corrente), "A", 3)}. A lei de Ampère, sozinha, se contradiz.` : "Com o fundo no fio, está tudo certo. Puxe o saco até o vão entre as placas."),
      mexe: () => "A volta de B depende só da curva azul. A superfície pode ser qualquer uma que tenha essa curva como boca.",
      campo: () => `Entre as placas não passa carga, mas E cresce. A ${metros(ler().rB, 3)} do eixo, B = ${u(abs(campoB(agora().I, ler().rB, ler().R)), "T", 3)}.`,
      parte: () => `O fundo do saco pega (r/R)² = ${Numeros.formatar(ler().raio ** 2, 3)} do campo. O resto é carga que se espalha pela placa e fura o lado do saco.`,
      faisca: () => "O campo passa de 3 MV/m, e o ar seco não aguenta. A conta segue como se houvesse vácuo."
    };
    function cartoes() {
      const e = ler();
      const { I, E, t } = agora();
      const { corrente, deslocamento } = conta();
      const r = e.raio * e.R;
      const C = capacidade(e.R, e.d);
      const dentro = e.rB <= e.R;
      return [
        ["A corrente no fio", e.fonte === "constante" ? `<p>A fonte mantém <i>I</i> = <b>${u(I, "A")}</b>. ${I ? `A cena acaba em ${u(total(), "s", 3)}, quando E chega a 3 MV/m, o limite do ar seco.` : ""}</p>` : `${linha(`<i>C</i> = ${fracao("ε<sub>0</sub>π<i>R</i>²", "<i>d</i>")} = ${u(C, "F", 6)}, τ = <i>R</i><sub>f</sub><i>C</i> = ${u(e.Rf * C, "s", 6)}`)}${linha(`<i>I</i> = ${fracao("<i>V</i>", "<i>R</i><sub>f</sub>")} e<sup>−<i>t</i>/τ</sup> = ${u(e.V / e.Rf, "A")} · e<sup>−${Numeros.formatar(t / (e.Rf * C), 3)}</sup> = <b>${u(I, "A")}</b>`)}<p>Em <i>t</i> = τ, a corrente é ${u(e.V / e.Rf / Math.E, "A", 6)}.</p>`, true],
        ["E entre as placas cresce", `${linha(`${fracao("d<i>E</i>", "d<i>t</i>")} = ${fracao("<i>I</i>", "ε<sub>0</sub>π<i>R</i>²")} = <b>${u(subidaDeE(I, e.R), "V/(m·s)", 6)}</b>`)}<p>Em ${u(t, "s", 3)}, E = ${u(E, "V/m", 3)}.</p>`, true],
        ["O que fura a superfície", `<p>O fundo do saco está ${fundo() === "fio" ? "no fio: toda a corrente o fura" : "entre as placas: por ali não passa carga"}.</p>${linha(`corrente que fura = <b>${u(zera(corrente), "A")}</b>`)}${linha(`ε<sub>0</sub> ${fracao("dΦ<sub>E</sub>", "d<i>t</i>")} = ${fundo() === "fio" ? "" : r < e.R ? `<i>I</i> · ${fracao("<i>r</i>²", "<i>R</i>²")} = ` : "<i>I</i> = "}<b>${u(zera(deslocamento), "A")}</b>`)}`, true],
        ["Ampère-Maxwell na curva", `${linha(`∮ <i>B</i>·d<i>l</i> = μ<sub>0</sub>(<i>I</i>${e.maxwell ? ` + ε<sub>0</sub> ${fracao("dΦ<sub>E</sub>", "d<i>t</i>")}` : ""}) = μ<sub>0</sub> · ${u(zera(soma()), "A")} = <b>${u(MU0 * zera(soma()), "T·m")}</b>`)}<p>${e.maxwell ? "O resultado é o mesmo para qualquer posição do saco." : fundo() === "fio" ? "Com o saco entre as placas, esta conta, sem o termo de Maxwell, daria outro resultado para a mesma curva." : `Com a superfície plana, a mesma curva daria ${u(MU0 * I, "T·m")}. Os dois não podem estar certos.`}</p>`, true],
        ["B a uma distância r do eixo", `${linha(`<i>B</i> = ${dentro ? fracao("μ<sub>0</sub><i>Ir</i>", "2π<i>R</i>²") : fracao("μ<sub>0</sub><i>I</i>", "2π<i>r</i>")} = <b>${u(campoB(I, e.rB, e.R), "T", 6)}</b>`)}<p>A ${metros(e.rB)} do eixo, ${dentro ? "dentro" : "fora"} das placas de ${metros(e.R)}. Dentro de um círculo desse raio, a corrente de deslocamento é ${u(I * Calculo.parteDentro(e.rB, e.R), "A")}. O campo que escapa pelas bordas é desprezado.</p>`]
      ];
    }
    const interruptor = Comum.interruptor([[true, "Com Maxwell"], [false, "Sem Maxwell"]], maxwell => {
      if (!maxwell) selo = "soma";
      app.trocar({ maxwell });
    }, "O termo de Maxwell");
    const tocar = Ficha.botao("", alternar);
    interruptor.caixa.append(tocar);
    function alternar() {
      tocando = !tocando;
      app.mostrar();
    }
    const alterna = nome => () => app.trocar({ mostrar: { ...ler().mostrar, [nome]: !ler().mostrar[nome] } });
    return {
      mudou() { if (selo && !quais().some(([id]) => id === selo)) selo = null; },
      desenhar(g, w, h, dt) {
        const anda = desenhar(g, w, h, dt);
        if (dt) tira.pintar();
        // A corrente do RC muda com o tempo: o número grande acompanha.
        if (anda && ler().fonte === "rc") app.mostrarNumero();
        return anda;
      },
      sob, alvos, ficha, tira: () => tira,
      barra() {
        interruptor.atualizar(ler().maxwell);
        tocar.textContent = tocando ? "Pausar" : "Continuar";
        return interruptor.caixa;
      },
      caixas: () => [
        ["Saco", [
          { id: "plano", nome: "Superfície plana, furada pelo fio", tecla: "1", figura: '<ellipse cx="17" cy="13" rx="4" ry="10"/><path d="M3 13h11M21 13h10"/>', ligada: ler().saco === 0, clicar: () => porSaco(0) },
          { id: "esticado", nome: "Saco até o vão entre as placas", tecla: "2", figura: '<path d="M6 4h16M6 22h16"/><ellipse cx="6" cy="13" rx="3" ry="9"/><ellipse cx="23" cy="13" rx="3" ry="9"/>', ligada: fundo() === "placas", clicar: () => porSaco(0.8) }
        ]],
        ["Fonte", [
          { id: "constante", nome: "Corrente constante", tecla: "3", figura: '<path d="M5 21V4M5 21h24M5 10h23"/>', ligada: ler().fonte === "constante", clicar: () => comFonte("constante") },
          { id: "rc", nome: "Bateria e resistência", tecla: "4", figura: '<path d="M5 21V4M5 21h24M6 6c3 10 9 12 22 13"/>', ligada: ler().fonte === "rc", clicar: () => comFonte("rc") }
        ]],
        ["Mostrar", [
          { id: "E", nome: "Campo elétrico", tecla: "E", figura: '<text x="17" y="19">E</text>', ligada: ler().mostrar.E, clicar: alterna("E") },
          { id: "B", nome: "Campo magnético e sonda", tecla: "B", figura: '<text x="17" y="19">B</text>', ligada: ler().mostrar.B, clicar: alterna("B") }
        ]]
      ],
      existe: id => ["saco", "raio", "capacitor", "fonte"].includes(id) || (id === "sonda" && ler().mostrar.B),
      chaveDaFicha: id => (id === "fonte" ? ler().fonte : ""),
      espacoTecla: alternar,
      selos: () => quais().map(([id, texto]) => ({ id, texto, ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => `${ler().maxwell ? "Soma" : "Só corrente"}: ${u(zera(soma()), "A", 3)}`,
      frase: () => (selo ? frases[selo]() : ""),
      dica: () => (fundo() === "fio" ? "O fio fura a superfície. Puxe o fundo do saco para a direita, até passar da placa." : "O saco passa entre as placas, e nenhuma carga o fura. O campo E que cresce, sim."),
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => "Um capacitor de placas redondas que carrega, com uma curva em volta do fio e um saco preso a ela.",
      lista: () => [`Corrente no fio: ${u(agora().I, "A", 3)}`, `Fundo do saco: ${fundo() === "fio" ? "no fio" : "entre as placas"}`, `Corrente que fura: ${u(zera(conta().corrente), "A", 3)}; de deslocamento: ${u(zera(conta().deslocamento), "A", 3)}`],
      planilha() {
        const fim = total();
        const { R } = ler();
        return ["deslocamento.csv", [["t (s)", "corrente no fio (A)", "corrente de deslocamento (A)", "E entre as placas (V/m)", "", "r (m)", "B agora (T)"], ...Array.from({ length: 121 }, (_, k) => {
          const { t, I, E } = em(fim * k / 120);
          const r = 3 * R * k / 120;
          return [t, I, I, E, "", r, campoB(agora().I, r, R)];
        })]];
      },
      exemplo(caso) {
        selo = caso.selo ?? null;
        parte = caso.parte ?? 0.15;
        espera = 0;
        tocando = true;
      }
    };
  }
  return { inicial, serve, montar };
})();

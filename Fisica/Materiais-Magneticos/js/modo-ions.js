// Modo 2: os íons. Orbitais, momento de spin, lei de Curie, curva de Brillouin e o método de Evans.
const ModoIons = (() => {
  const D = Desenho;
  const { u, n4, campo, escolha, limita, entre, limpo, fracao, raiz, linha } = Comum;
  const { PI, abs, max, min, sin } = Math;
  const { FRIO, QUENTE } = Termometro;
  const inicial = () => ({ ion: "Fe³⁺", forte: false, n: 5, T: 298.15, B: 1, vista: "curva", dnu: 307.449, nu: 5e8, c: 10, mostrar: { lupa: true, reta: true } });
  const serve = e => (e.ion === "" || IONS.some(({ nome }) => nome === e.ion)) && typeof e.forte === "boolean" && Number.isInteger(e.n) && entre(e.n, 0, 7) && entre(e.T, FRIO, QUENTE) && entre(e.B, 0, 20) && ["curva", "evans"].includes(e.vista) &&
    entre(e.dnu, 0, 1e6) && entre(e.nu, 1e6, 2e9) && entre(e.c, 0.001, 1e4) && typeof e.mostrar?.lupa === "boolean" && typeof e.mostrar?.reta === "boolean";
  const MUB = "μ<sub>B</sub>";

  function montar(app, ler) {
    const suave = Comum.suaves(0.14);
    const soltos = Lupa.criarSoltos(140);
    let selo = null;
    let conta = null;
    let naTela = null;
    const daLista = () => IONS.find(({ nome }) => nome === ler().ion) || null;
    const d = () => daLista()?.d ?? null;
    const n = () => (daLista() ? Calculo.desemparelhados(d(), ler().forte) : ler().n);
    const nomeDo = () => {
      if (!daLista()) return `Íon com ${n()} ${n() === 1 ? "elétron solto" : "elétrons soltos"}`;
      return `${ler().ion}${Calculo.temDois(d()) ? ` de spin ${ler().forte ? "baixo" : "alto"}` : ""}`;
    };
    const eletrons = quantos => (quantos === 1 ? "1 elétron desemparelhado" : `${quantos} elétrons desemparelhados`);

    function mudou() {
      const { T, B, dnu, nu, c } = ler();
      const quantos = n();
      conta = {
        n: quantos, mu: Calculo.momento(quantos), chi: Calculo.curie(quantos, T), x: Calculo.xDeCampo(quantos, B, T), M: Calculo.alinhamento(quantos, B, T), reta: Calculo.retaDeCurie(quantos, B, T),
        evans: Calculo.evans({ dnu, nu, c, T })
      };
      conta.desvio = Calculo.deslocamento(conta.chi, c) * nu; // o que este íon daria, em Hz
      if (selo && !quais().includes(selo)) selo = null;
    }
    const falha = () => conta.M > 0 && conta.reta / conta.M - 1 > 0.05;

    // ---- Os orbitais
    function orbitais(g, area) {
      const quantos = conta.n;
      const { x, y, w, h } = area;
      const lado = min(40, (w - 70) / 7, h * 0.3);
      if (!daLista()) {
        // n digitado: só os elétrons soltos, sem dizer em que orbital.
        for (let k = 0; k < max(1, quantos); k++) caixinha(g, x + w / 2 + (k - (max(1, quantos) - 1) / 2) * (lado + 7), y + h / 2, lado, quantos ? [[1, true]] : []);
        D.letra(g, "elétrons soltos, sem dizer em que orbital", x + w / 2, y + h / 2 + lado / 2 + 18, { cor: D.SUAVE, tamanho: 12.5 });
        return;
      }
      const cheios = Calculo.orbitais(d(), ler().forte);
      const salto = suave.vai("campo", ler().forte ? 1 : 0, 1);
      const meio = y + h / 2 + 4;
      const abre = h * (0.17 + 0.13 * salto);
      const cx = x + w / 2 + 20;
      const centro = caixa => (caixa < 3 ? [cx + (caixa - 1) * (lado + 7), meio + abre] : [cx + (caixa - 3.5) * (lado + 7), meio - abre]);
      for (let caixa = 0; caixa < 5; caixa++) caixinha(g, ...centro(caixa), lado, []);
      const nomeX = cx - 1.5 * (lado + 7) - 12;
      D.letra(g, "e", nomeX - 8, meio - abre, { lado: "right", tamanho: 16, peso: 600 });
      D.letra(g, "g", nomeX - 7, meio - abre + 5, { lado: "left", tamanho: 11, peso: 600 });
      D.letra(g, "t", nomeX - 13, meio + abre, { lado: "right", tamanho: 16, peso: 600 });
      D.letra(g, "2g", nomeX - 12, meio + abre + 5, { lado: "left", tamanho: 11, peso: 600 });
      const dx = cx + 1.5 * (lado + 7) + 16;
      if (w > 330) {
        D.seta(g, dx, meio + 4, dx, meio - abre, D.CINZA, 1.4);
        D.seta(g, dx, meio - 4, dx, meio + abre, D.CINZA, 1.4);
        D.letra(g, ler().forte && Calculo.temDois(d()) ? "campo forte" : "energia", dx + 10, meio, { lado: "left", tamanho: 12, cor: D.SUAVE });
      }
      // Os elétrons: cada um anda até o lugar dele. O salto entre caixas é um arco.
      const lugares = [];
      cheios.forEach(([cima, baixo], caixa) => {
        const sozinho = cima !== baixo;
        if (cima) lugares.push([caixa, 1, sozinho]);
        if (baixo) lugares.push([caixa, 0, sozinho]);
      });
      // Primeiro os que sobem, depois os que descem: assim, ao trocar o campo, só saltam os que têm de saltar.
      const ordem = [...lugares].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
      ordem.forEach(([caixa, cima, sozinho], k) => {
        const [ax, ay] = centro(caixa);
        const alvoX = ax - cx + (sozinho ? 0 : (cima ? -1 : 1) * lado * 0.18);
        const px = suave.vai(`x${k}`, alvoX, 40);
        const py = suave.vai(`y${k}`, ay - meio, 40);
        const falta = min(1, abs(py - (ay - meio)) / 40);
        const giro = suave.vai(`g${k}`, cima ? 1 : -1, 1);
        Lupa.seta(g, cx + px, meio + py - 14 * sin(PI * falta), lado * 0.74, (PI / 2) * giro, sozinho ? D.LARANJA : D.CINZA, sozinho ? 3 : 2.4);
      });
    }
    function caixinha(g, x, y, lado, dentro) {
      const aceso = app.sobre === "orbitais" || app.escolhida === "orbitais";
      g.strokeStyle = aceso ? D.LARANJA : "#a3a09b";
      g.lineWidth = aceso ? 2.2 : 1.5;
      g.fillStyle = "#161412";
      g.beginPath();
      g.roundRect(x - lado / 2, y - lado / 2, lado, lado, 5);
      g.fill();
      g.stroke();
      for (const [, sozinho] of dentro) Lupa.seta(g, x, y, lado * 0.74, PI / 2, sozinho ? D.LARANJA : D.CINZA, 3);
    }

    // ---- A curva de Brillouin contra B/T. Com B/T pequeno, a janela se aproxima do ponto.
    const janela = () => {
      const parte = ler().B / ler().T;
      return [0.01, 0.03, 0.1, 0.3, 1, 3, 10, 20].find(fim => parte <= fim * 0.85) || 20;
    };
    function curva(g, area) {
      const fim = janela();
      const quantos = conta.n;
      const noFim = Calculo.alinhamento(quantos, fim, 1);
      const alto = quantos ? limita(noFim * 1.25, 1e-4, 1.18) : 1;
      // Longe da saturação, o eixo conta em milésimos.
      const vezes = alto < 0.1 ? 1000 : 1;
      const dele = Grafico.eixos(g, area, { de: 0, ate: fim, nome: "B/T", unidade: "T/K" }, { de: 0, ate: alto * vezes, nome: vezes > 1 ? "M/Msat (× 10⁻³)" : "M/Msat" });
      const eixo = { ...dele, Y: valor => dele.Y(valor * vezes) };
      naTela.eixo = eixo;
      const pontos = Array.from({ length: 121 }, (_, k) => k * fim / 120);
      if (!quantos) return void D.letra(g, "Sem elétrons soltos, M = 0", area.x + area.w / 2, area.y + area.h / 2, { cor: D.SUAVE });
      if (alto > 1) {
        D.traco(g, [[area.x, eixo.Y(1)], [area.x + area.w, eixo.Y(1)]], D.CINZA, 1.2, [2, 5]);
        D.letra(g, "todos alinhados", area.x + area.w * 0.6, eixo.Y(1) - 9, { cor: D.SUAVE, tamanho: 12 });
      }
      if (ler().mostrar.reta) {
        Grafico.curva(g, area, pontos.map(p => [eixo.X(p), eixo.Y(Calculo.retaDeCurie(quantos, p, 1))]), { cor: selo === "falha" ? D.BRANCO : "#ffd2bc", traco: [7, 5] });
        const meio = min(fim * 0.55, 0.72 * alto / Calculo.retaDeCurie(quantos, 1, 1));
        const cabe = eixo.X(meio) - 100 > area.x;
        const [rx, ry] = cabe ? [eixo.X(meio) - 10, eixo.Y(Calculo.retaDeCurie(quantos, meio, 1)) - 8] : [eixo.X(alto / Calculo.retaDeCurie(quantos, 1, 1)) + 6, area.y - 8];
        D.letra(g, "reta de Curie", rx, ry, { lado: cabe ? "right" : "left", tamanho: 12, cor: "#ffd2bc" });
      }
      Grafico.curva(g, area, pontos.map(p => [eixo.X(p), eixo.Y(Calculo.alinhamento(quantos, p, 1))]), { cor: D.LARANJA, traco: [] }, 2.8);
      const parte = ler().B / ler().T;
      const [px, py] = [eixo.X(parte), eixo.Y(conta.M)];
      D.traco(g, [[px, eixo.Y(0)], [px, py]], D.LARANJA, 1.2, [3, 4]);
      D.anel(g, px, py, app.sobre === "campo" || app.escolhida === "campo" ? 10 : 8, D.LARANJA, 3.4, D.FUNDO);
      naTela.ponto = [px, py];
    }

    // ---- Evans: o tubo no ímã e as duas linhas do solvente
    function evans(g, area) {
      const { dnu, nu } = ler();
      const { x, y, w, h } = area;
      const tubo = x + 16;
      const alto = min(h - 10, 170);
      const y0 = y + (h - alto) / 2;
      g.strokeStyle = app.sobre === "tubo" || app.escolhida === "tubo" ? D.LARANJA : D.SUAVE;
      g.lineWidth = 2;
      g.fillStyle = "rgb(255 155 113 / .3)";
      g.fillRect(tubo - 13, y0 + 34, 26, alto - 40);
      g.beginPath();
      g.moveTo(tubo - 14, y0);
      g.lineTo(tubo - 14, y0 + alto - 14);
      g.arc(tubo, y0 + alto - 14, 14, PI, 0, true);
      g.lineTo(tubo + 14, y0);
      g.stroke();
      // O capilar, só com o solvente.
      g.fillStyle = "#1c3340";
      g.fillRect(tubo - 4, y0 + 12, 8, alto - 28);
      g.strokeStyle = D.AZUL;
      g.lineWidth = 1.5;
      g.strokeRect(tubo - 4, y0 + 12, 8, alto - 28);
      D.seta(g, tubo + 30, y0 + alto * 0.7, tubo + 30, y0 + alto * 0.35, D.BRANCO, 2.4);
      D.letra(g, "B₀", tubo + 38, y0 + alto * 0.35, { lado: "left", tamanho: 13 });
      naTela.tubo = [tubo, y0 + alto / 2, alto / 2];
      const [a, b] = [x + 76, x + w - 10];
      const chao = y + h - 34;
      const teto = y + 26;
      D.traco(g, [[a, chao], [b, chao]], D.CINZA, 1.4);
      const meio = (a + b) / 2;
      const abre = suave.vai("dnu", dnu ? (b - a) * 0.27 : 0, 100);
      const [xa, xb] = [meio + abre, meio - abre];
      const pico = (px, altura, largo) => Array.from({ length: 41 }, (_, k) => {
        const t = (k - 20) / 5;
        return [px + t * largo, chao - altura / (1 + t * t)];
      });
      Grafico.curva(g, { x: a, y: teto - 10, w: b - a, h: chao - teto + 12 }, pico(xa, (chao - teto) * 0.6, 3), { cor: D.AZUL, traco: [] }, 2.4);
      Grafico.curva(g, { x: a, y: teto - 10, w: b - a, h: chao - teto + 12 }, pico(xb, (chao - teto) * 0.8, 7), { cor: D.LARANJA, traco: [] }, 2.4);
      D.letra(g, "solvente puro", limita(xa, a + 50, b - 44), chao + 14, { cor: D.AZUL, tamanho: 12 });
      D.letra(g, "com o íon", limita(xb, a + 34, b - 30), chao + (dnu ? 14 : 29), { cor: D.LARANJA, tamanho: 12 });
      if (dnu) {
        D.traco(g, [[xb, teto - 6], [xa, teto - 6]], D.SUAVE, 1.4);
        D.letra(g, `Δν = ${u(dnu, "Hz", 4)}`, meio, teto - 18, { tamanho: 13, peso: 600 });
        if (b - a > 210) D.letra(g, `${n4(dnu / nu * 1e6, 3)} ppm`, meio, teto + 10, { tamanho: 12, cor: D.SUAVE });
      }
    }

    function desenhar(g, _w, _h, dt) {
      suave.comecar(dt);
      const estreito = app.estreito();
      const { mostrar, vista, T } = ler();
      const { caixa, lente } = Lupa.lugar(app, mostrar.lupa, 60);
      naTela = {};
      const direita = estreito ? 34 : 56;
      const w = caixa.w - direita;
      const cima = caixa.h * (estreito ? 0.42 : 0.44);
      D.letra(g, nomeDo(), caixa.x + w / 2, caixa.y + 12, { tamanho: estreito ? 15 : 17, peso: 600 });
      naTela.orbitais = { x: caixa.x, y: caixa.y + 24, w, h: cima - 28 };
      orbitais(g, naTela.orbitais);
      const area = { x: caixa.x + 48, y: caixa.y + cima + 28, w: w - 60, h: caixa.h - cima - (estreito ? 56 : 66) };
      if (vista === "curva") curva(g, area);
      else evans(g, { x: caixa.x + 6, y: caixa.y + cima + 10, w: w - 6, h: caixa.h - cima - 14 });
      naTela.termometro = Termometro.pintar(g, app, { x: caixa.x + caixa.w - (estreito ? 16 : 26), y: caixa.y + 60, h: caixa.h - (estreito ? 84 : 110), T });
      let mexe = suave.mexendo;
      if (!lente) return mexe;
      const vezes = conta.M > 0 ? max(1, redondo(min(1000, 0.6 / conta.M))) : 1;
      const media = min(0.999, conta.M * vezes);
      const calor = limita(0.12 + 0.5 * Termometro.parte(T), 0, 0.62) * (1 - media * 0.75);
      Lupa.mostrar(g, lente, () => {
        if (conta.n) mexe = soltos.pintar(g, lente, { media, calor }, dt) || mexe;
        else for (let k = 0; k < 60; k++) {
          const [r, a] = [lente.r * 0.9 * Math.sqrt((k + 0.5) / 60), k * 2.39996];
          D.disco(g, lente.x + r * Math.cos(a), lente.y + r * sin(a), 3, D.CINZA);
        }
      }, conta.n ? { legenda: `lupa: ${n4(100 * conta.M, 3)}% do alinhamento máximo`, nota: vezes > 1 ? `a inclinação aparece ${Lupa.vezes(vezes)} maior` : "do jeito que é, sem ampliar" } : { legenda: "lupa: nenhuma seta própria", nota: "todos os elétrons estão em pares" });
      return mexe;
    }
    const redondo = valor => {
      const base = 10 ** Math.floor(Math.log10(valor));
      return [5, 2, 1].find(k => k * base <= valor) * base;
    };

    // ---- Mouse, teclado e fichas
    const porT = (T, guardar) => app.trocar({ T }, { guardar });
    function sob(x, y, folga) {
      if (!naTela?.orbitais) return null;
      const { termometro: t, orbitais: o, ponto, tubo } = naTela;
      const noTermometro = Termometro.sob(t, x, y, folga, porT);
      if (noTermometro) return noTermometro;
      if (ponto && Math.hypot(x - ponto[0], y - ponto[1]) < 16 + folga) {
        const deLa = ponto[0];
        const { Xinverso } = naTela.eixo;
        return { id: "campo", cursor: "ew-resize", mover: (_x, _y, dx) => app.trocar({ B: limpo(Number(limita(Xinverso(deLa + dx) * ler().T, 0, 20).toPrecision(3))) }, { guardar: false }) };
      }
      if (tubo && abs(x - tubo[0]) < 24 + folga && abs(y - tubo[1]) < tubo[2]) return { id: "tubo" };
      if (x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h) return { id: "orbitais" };
      return null;
    }
    function alvos() {
      if (!naTela?.orbitais) return [];
      const { termometro: t, orbitais: o, ponto, tubo } = naTela;
      const guardado = muda => { muda(); app.guardar(); app.mostrar(); };
      return [
        { id: "orbitais", x: o.x + o.w / 2 + 20, y: o.y + o.h / 2, rotulo: `${nomeDo()}: ${eletrons(conta.n)}` },
        ponto && { id: "campo", x: ponto[0], y: ponto[1], rotulo: `Campo de ${u(ler().B, "T", 3)}. As setas para os lados mudam o campo.`, setas(dx) { if (dx) guardado(() => app.trocar({ B: limpo(limita(ler().B + dx * 0.5, 0, 20)) }, { guardar: false })); } },
        tubo && { id: "tubo", x: tubo[0], y: tubo[1], rotulo: `Tubo de RMN: o sinal andou ${u(ler().dnu, "Hz", 4)}` },
        Termometro.alvo(t, ler().T, porT, () => app.abrirFicha("campo", true))
      ].filter(Boolean);
    }
    const usar = nome => (nome ? { ion: nome, forte: false } : { ion: "", n: n(), forte: false });
    const porForte = forte => app.trocar({ forte });
    const campoT = () => [campo("Temperatura", [["K", 1]], [FRIO, QUENTE], "de 1 a 600 K", ler().T, T => app.trocar({ T })), () => ler().T];
    function ficha(id, quadro) {
      if (id === "campo") return Comum.ficha(quadro, "Campo e temperatura", [[campo("Campo B", "T", [0, 20], "de 0 a 20 T", ler().B, B => app.trocar({ B })), () => ler().B], campoT(), [Ficha.criar("p", "", "Para alinhar os spins, conta a razão B/T: campo forte e muito frio."), null]]);
      if (id === "tubo") return Comum.ficha(quadro, "Método de Evans", [
        [campo("Quanto o sinal andou, Δν", "Hz", [0, 1e6], "de 0 a 1 MHz", ler().dnu, dnu => app.trocar({ dnu })), () => ler().dnu],
        [campo("Frequência do ¹H no aparelho", [["MHz", 1e6]], [1e6, 2e9], "de 1 a 2000 MHz", ler().nu, nu => app.trocar({ nu })), () => ler().nu],
        [campo("Concentração do íon", [["mmol/L", 1], ["mol/L", 1000]], [0.001, 1e4], "de 0,001 mmol/L a 10 mol/L", ler().c, c => app.trocar({ c })), () => ler().c],
        campoT(),
        [Ficha.criar("p", "", "Tubo ao longo de B₀, como nos ímãs supercondutores."), null]
      ]);
      const livre = !daLista();
      const dois = !livre && Calculo.temDois(d());
      return Comum.ficha(quadro, nomeDo, [
        [escolha("Íon", [...IONS.map(({ nome, d: quantos }) => [nome, `${nome}, d${"⁰¹²³⁴⁵⁶⁷⁸⁹"[quantos] ?? "¹⁰"}`]), ["", "Outro: digite n"]], ler().ion, nome => app.trocar(usar(nome))), () => ler().ion],
        ...(livre ? [[campo("Elétrons desemparelhados, n", [["", 1]], [0, 7], "inteiro de 0 a 7", ler().n, valor => app.trocar({ n: Math.round(valor) })), () => ler().n]] : []),
        ...(dois ? [[escolha("Ligantes, em octaedro", [["fraco", "Campo fraco: spin alto"], ["forte", "Campo forte: spin baixo"]], ler().forte ? "forte" : "fraco", valor => porForte(valor === "forte")), () => (ler().forte ? "forte" : "fraco")]] : []),
        ...(!livre && !dois ? [[Ficha.criar("p", "", motivo()), null]] : [])
      ]);
    }
    const motivo = () => (daLista() ? "Só de d⁴ a d⁷ há dois arranjos possíveis no octaedro. Aqui, os ligantes não mudam os elétrons soltos." : "Com n digitado, os orbitais não entram na conta.");

    // ---- Os controles embaixo do palco
    let controles = null;
    let deEvans = null;
    function tira() {
      if (ler().vista === "curva") {
        if (!controles) {
          const caixa = Ficha.criar("div", "controles");
          const solta = () => { app.guardar(); app.mostrar(); };
          const doB = Comum.regua("Campo B", { menor: 0, maior: 20, passo: 0.05, valor: ler().B, texto: B => u(B, "T", 3), aoMudar: B => app.trocar({ B: limpo(B) }, { guardar: false }), aoSoltar: solta });
          const doT = Comum.regua("Temperatura", { menor: 0, maior: 1, valor: Termometro.parte(ler().T), texto: parte => u(Termometro.certo(Termometro.daParte(parte)), "K", 3), aoMudar: parte => porT(Termometro.certo(Termometro.daParte(parte)), false), aoSoltar: solta });
          for (const cada of [doB, doT]) cada.caixa.classList.add("larga");
          caixa.append(doB.caixa, doT.caixa);
          controles = { caixa, atualizar() { doB.atualizar(ler().B); doT.atualizar(Termometro.parte(ler().T)); } };
        }
        return controles;
      }
      if (!deEvans) {
        const caixa = Ficha.criar("div", "controles-de-baixo");
        const campos = [
          [campo("Quanto o sinal andou, Δν", "Hz", [0, 1e6], "de 0 a 1 MHz", ler().dnu, dnu => app.trocar({ dnu })), () => ler().dnu],
          [campo("Frequência do ¹H", [["MHz", 1e6]], [1e6, 2e9], "de 1 a 2000 MHz", ler().nu, nu => app.trocar({ nu })), () => ler().nu],
          [campo("Concentração", [["mmol/L", 1], ["mol/L", 1000]], [0.001, 1e4], "de 0,001 mmol/L a 10 mol/L", ler().c, c => app.trocar({ c })), () => ler().c],
          campoT()
        ];
        caixa.append(...campos.map(([cada]) => cada.caixa));
        deEvans = { caixa, atualizar() { for (const [cada, valor] of campos) cada.atualizar(valor()); } };
      }
      return deEvans;
    }

    // ---- O que a página diz
    const quais = () => ["soltos", daLista() && Calculo.temDois(d()) && "spin", ler().vista === "curva" && falha() && "falha", ler().vista === "evans" && "evans"].filter(Boolean);
    const NOMES = {
      soltos: () => (conta.n ? eletrons(conta.n) : "Diamagnético"), falha: () => "Aqui, Curie falha", evans: () => (conta.evans.inteiro ? `Pelo sinal: n perto de ${conta.evans.inteiro}` : "Pelo sinal: nenhum elétron solto"),
      spin: () => (ler().forte ? (conta.n ? `Spin baixo: só ${conta.n}` : "Spin baixo: nenhum solto") : `Spin alto: ${conta.n}`)
    };
    const frases = {
      soltos: () => (conta.n ? `Cada elétron sem par é um ímã minúsculo. Com ${conta.n}, o momento de spin é ${n4(conta.mu, 3)} magnétons de Bohr.` : "Todos os elétrons têm par, e os momentos se cancelam. Resta só o diamagnetismo, muito fraco."),
      spin() {
        const outro = Calculo.desemparelhados(d(), !ler().forte);
        return ler().forte ? `Os ligantes abrem muito os níveis, e os elétrons fazem par embaixo. Com campo fraco, seriam ${outro} sem par.` : `Os níveis ficam perto, e cada elétron prefere uma caixa só para ele. Com campo forte, ${outro === 0 ? "não sobraria nenhum" : outro === 1 ? "sobraria 1" : `sobrariam ${outro}`} sem par.`;
      },
      falha: () => `A reta de Curie daria ${n4(100 * conta.reta, 3)}% da saturação. O certo é ${n4(100 * conta.M, 3)}%${conta.M > 0.9 ? ": quase não há mais o que alinhar" : ""}.`,
      evans: () => `Uma solução assim de ${nomeDo().replace("Íon", "íon")} faria o sinal andar ${u(conta.desvio, "Hz", 4)}. O sinal medido dá μ = ${n4(conta.evans.mu, 3)} magnétons de Bohr.`
    };
    function cartoes() {
      const { T, B, dnu, nu, c, ion, vista } = ler();
      const { n: quantos, mu, chi, x, M, reta, evans: e } = conta;
      const deEvansCartao = ["Pelo sinal de RMN: Evans", `<p>O íon aumenta o campo dentro do tubo, e o sinal do solvente anda. Com o tubo ao longo de B₀:</p>${linha(`Δδ = ${fracao("Δν", "ν")} = ${fracao("χ<sub>M</sub> <i>c</i>", "3")}, χ<sub>M</sub> = ${fracao("3Δν", "ν<i>c</i>")} = ${fracao(`3 · ${u(dnu, "Hz", 6)}`, `${u(nu, "Hz")} · ${n4(c)} mol/m³`)} = <b>${n4(e.chi)} m³/mol</b>`)}${linha(`μ = <b>${n4(e.mu, 6)} ${MUB}</b>, e √(<i>n</i>(<i>n</i> + 2)) dá <i>n</i> = ${n4(e.n, 3)}: o mais próximo é <b>${e.inteiro}</b>`)}<p>${abs(e.n - e.inteiro) > 0.25 ? "O número ficou longe de um inteiro. Confira a concentração, a temperatura e o momento orbital. " : ""}${e.inteiro > 7 ? "Nenhum íon simples tem tantos elétrons soltos: confira os dados. " : ""}Falta a correção diamagnética do ligante e do solvente. Em íons como Co²⁺, o momento orbital também conta, e μ passa do valor só de spin.</p>`, true];
      return [
        ["Os elétrons soltos", daLista() ? `<p>${ion} tem ${d()} elétrons d. ${Calculo.temDois(d()) ? `Com ligantes de campo ${ler().forte ? "forte, eles enchem primeiro as três caixas de baixo" : "fraco, eles ocupam as cinco caixas antes de fazer par"}.` : "O arranjo é o mesmo com qualquer ligante."} Sobram <b>${quantos}</b> sem par.</p>` : `<p>Você escolheu <i>n</i> = <b>${quantos}</b>.</p>`, true],
        ["O momento, só de spin", `${linha(`μ = ${raiz("<i>n</i>(<i>n</i> + 2)")} ${MUB} = ${raiz(`${quantos} · ${quantos + 2}`)} ${MUB} = <b>${n4(mu, 6)} ${MUB}</b>`)}<p>${MUB} = 9,274 × 10⁻²⁴ J/T é o magnéton de Bohr. O movimento do elétron em volta do núcleo não entra nesta conta.</p>`, true],
        vista === "evans" ? deEvansCartao : null,
        ["A lei de Curie", `${linha(`χ<sub>M</sub> = ${fracao("μ₀<i>N</i><sub>A</sub>μ²", "3<i>k</i><sub>B</sub><i>T</i>")} = <b>${n4(chi, 6)} m³/mol</b>`)}<p>É a susceptibilidade <b>molar</b>, no SI, a ${u(T, "K", 5)}. Em cgs: χ<sub>M</sub>(SI) · 10⁶/(4π) = <b>${n4(Calculo.paraCgs(chi), 6)} cm³/mol</b>.</p><p>São números diferentes da susceptibilidade de volume, que não tem unidade: ela é χ<sub>M</sub> vezes a concentração.</p>`, true],
        ["Quando Curie falha", quantos ? `<p>Com campo forte e muito frio, os spins já estão quase todos alinhados. A conta certa é a de Brillouin, com <i>J</i> = <i>n</i>/2 = ${n4(quantos / 2, 2)} e <i>g</i> = 2:</p>${linha(`<i>x</i> = ${fracao(`<i>g</i>${MUB}<i>JB</i>`, "<i>k</i><sub>B</sub><i>T</i>")} = <b>${n4(x, 6)}</b>`)}${linha(`${fracao("<i>M</i>", "<i>M</i><sub>sat</sub>")} = ${fracao("2<i>J</i>+1", "2<i>J</i>")} coth ${fracao("(2<i>J</i>+1)<i>x</i>", "2<i>J</i>")} − ${fracao("1", "2<i>J</i>")} coth ${fracao("<i>x</i>", "2<i>J</i>")} = <b>${n4(M, 6)}</b>`)}<p>A reta de Curie daria ${n4(reta, 6)}${reta > 1 ? ", impossível: passa de todos alinhados" : falha() ? ", alto demais" : ", quase o mesmo"}. Aqui B/T = ${n4(B / T)} T/K.</p>` : "<p>Sem elétrons soltos, não há o que alinhar.</p>"],
        vista === "curva" ? null : ["O que este íon faria", `<p>${nomeDo()}, na mesma concentração, daria Δδ = <b>${n4(Calculo.deslocamento(chi, c) * 1e6, 6)} ppm</b>, ou <b>${u(conta.desvio, "Hz", 6)}</b>.</p>`]
      ];
    }
    const letras = (texto, tamanho = 12) => `<text x="17" y="17.5" style="font-size:${tamanho}px">${texto}</text>`;
    const interruptor = (id, nome, tecla, figura) => ({ id, nome, tecla, figura, ligada: ler().mostrar[id], clicar: () => app.trocar({ mostrar: { ...ler().mostrar, [id]: !ler().mostrar[id] } }) });
    return {
      mudou, desenhar, sob, alvos, ficha, tira,
      caixas() {
        const dois = daLista() && Calculo.temDois(d());
        const doCampo = (forte, nome, tecla, figura) => ({ id: forte ? "forte" : "fraco", nome: dois ? nome : `${nome}. Apagada: só de d⁴ a d⁷ há dois arranjos`, tecla, figura, ligada: ler().forte === forte, presa: !dois, clicar: () => porForte(forte) });
        const metodo = (vista, nome, tecla, escrito) => ({ id: `metodo-${vista}`, nome, tecla, escrito, ligada: ler().vista === vista, clicar: () => app.trocar({ vista }) });
        return [
          ["Método", [metodo("curva", "Curva de Brillouin", "B", "Brillouin"), metodo("evans", "Método de Evans", "E", "Evans")]],
          ["Íon", IONS.map(({ nome }) => ({ id: `ion-${nome}`, nome, tecla: "", figura: letras(nome, 11.5), ligada: ler().ion === nome, clicar: () => app.trocar(usar(nome)) }))],
          ["Ligantes", [doCampo(false, "Campo fraco: spin alto", "", '<path d="M10 9h14M7 17h20"/>'), doCampo(true, "Campo forte: spin baixo", "", '<path d="M10 3h14M7 23h20M17 8v10"/>')]],
          ["Mostrar", [interruptor("lupa", "Lupa", "L", '<circle cx="15" cy="11" r="7"/><path d="M20 16l7 7"/>'), interruptor("reta", "Reta de Curie", "C", '<path d="M5 23C10 8 16 6 30 6"/><path d="M5 23L20 2" stroke-dasharray="3 4.5"/>')]]
        ];
      },
      existe: id => id === "orbitais" || id === "campo" || (id === "tubo" && ler().vista === "evans"),
      chaveDaFicha: id => (id === "orbitais" ? `${ler().ion}` : ""),
      abrir() { suave.esquecer(); },
      selos: () => quais().map(id => ({ id, texto: NOMES[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => (ler().vista === "evans" ? `μ = ${n4(conta.evans.mu, 3)} ${MUB}, <i>n</i> = ${conta.evans.inteiro}` : `μ = ${n4(conta.mu, 3)} ${MUB}`),
      frase: () => (selo ? frases[selo]() : ""),
      dica: () => (ler().vista === "evans" ? "Digite quanto o sinal do solvente andou, e a página conta os elétrons soltos." : "Troque o íon ou os ligantes. Arraste o termômetro e o ponto da curva."),
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => `Os orbitais de ${nomeDo()}, ${ler().vista === "curva" ? "a curva de Brillouin" : "o método de Evans"}, um termômetro e uma lupa com os momentos.`,
      lista: () => [`${nomeDo()}: ${eletrons(conta.n)}, momento de ${n4(conta.mu, 3)} magnétons de Bohr`, `Campo de ${u(ler().B, "T", 3)} e temperatura de ${u(ler().T, "K", 3)}: ${n4(100 * conta.M, 3)}% do alinhamento máximo`, `Susceptibilidade molar: ${n4(conta.chi, 4)} m³/mol`],
      planilha() {
        const { T } = ler();
        const fim = janela();
        return ["ions.csv", [["n", "T (K)", "B (T)", "B/T (T/K)", "M/Msat (Brillouin)", "M/Msat (reta de Curie)"], ...Array.from({ length: 101 }, (_, k) => {
          const parte = fim * k / 100;
          return [conta.n, T, parte * T, parte, Calculo.alinhamento(conta.n, parte, 1), Calculo.retaDeCurie(conta.n, parte, 1)];
        })]];
      },
      exemplo(caso) { selo = caso.selo ?? null; }
    };
  }
  return { inicial, serve, montar };
})();

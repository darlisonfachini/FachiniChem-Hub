// Experimento 1: o ímã na mão. No palco, a unidade é o raio da bobina.
const ModoIma = (() => {
  const D = Desenho;
  const { u, n4, metros, campo, escolha, limita, entre, limpo, fracao, linha } = Comum;
  const { criar, botao } = Ficha;
  const { PI, sin, cos, exp, abs, sign, sqrt, max, min, hypot } = Math;
  const LONGE = 3; // de onde o ímã sai, em raios
  const V_MAX = 5;
  const inicial = () => ({ mu: 1, N: 100, a: 0.02, R: 10, jeito: "vaivem", ritmo: 0.8, vel: 0.3, mostrar: { linhas: true, lenz: true, area: true } });
  const serve = e => entre(e.mu, -10, 10) && abs(e.mu) >= 0.0099 && Number.isInteger(e.N) && entre(e.N, 1, 1e5) && entre(e.a, 0.999e-3, 1.001) && entre(e.R, 1e-3, 1e6)
    && ["vaivem", "atravessar", "cair", "mao"].includes(e.jeito) && entre(e.ritmo, 0.099, 5) && entre(e.vel, 0.0099, V_MAX) && Boolean(e.mostrar);

  function montar(app, ler) {
    const palco = Palco3D.montar(app);
    const { camera } = palco;
    let alvo = -1.3; // onde a mão está, em raios
    let z = -1.3;
    let pico = 0;
    let selo = null;
    let marca = "";
    let marcaTempo = "";
    let falta = true;
    let fase = 0;
    let naMao = false;

    // ---- O movimento
    const retrato = (alturaEmRaios, v) => {
      const { fluxo, varia, tensao, corrente } = Calculo.ima(ler(), alturaEmRaios * ler().a, v);
      return { fi: fluxo, varia, eps: tensao, I: corrente, z: alturaEmRaios, v };
    };
    function andar(dt, t) {
      const { jeito, a, ritmo, vel } = ler();
      let v = 0;
      if (jeito === "vaivem") {
        const w = 2 * PI * ritmo;
        z = -1.3 - 1.3 * cos(w * t);
        v = 1.3 * a * w * (abs(sin(w * t)) < 1e-9 ? 0 : sin(w * t));
      } else if (jeito === "atravessar") {
        z = -LONGE + vel * t / a;
        v = vel;
      } else if (jeito === "cair") {
        z = LONGE - Calculo.G * t * t / 2 / a;
        v = -Calculo.G * t;
      } else if (dt) {
        // A posição suavizada, com média exponencial de 60 ms, é a que conta.
        const passo = limita((alvo - z) * (1 - exp(-dt / 0.06)), -V_MAX * dt / a, V_MAX * dt / a);
        z += passo;
        v = passo * a / dt;
      }
      const agora = retrato(z, v);
      pico = max(abs(agora.eps), pico * exp(-dt / 4));
      // A mão parou: a tensão chega a zero de verdade.
      if (jeito === "mao" && abs(agora.eps) < 1e-4 * pico) Object.assign(agora, retrato(alvo, 0), { eps: 0, I: 0, varia: 0 });
      return agora;
    }
    function duracao() {
      const { jeito, a, vel } = ler();
      return jeito === "atravessar" ? 2 * LONGE * a / vel : jeito === "cair" ? sqrt(4 * LONGE * a / Calculo.G) : Infinity;
    }
    const corrida = Corrida.criar({
      app, andar, fim: duracao, lenta: () => ler().jeito !== "mao",
      voltar(ponto) { z = alvo = ponto.z; },
      janela() {
        const { jeito, ritmo } = ler();
        return jeito === "vaivem" ? 5 / ritmo : jeito === "mao" ? 8 : duracao() * 1.12;
      },
      linhas: () => [{ nome: "Φ", unidade: "Wb", cor: D.BRANCO, valor: ({ fi }) => fi }, { nome: "ε", unidade: "V", cor: D.LARANJA, valor: ({ eps }) => eps }],
      descricao: "Osciloscópio: o fluxo por volta em cima e a tensão embaixo. As setas movem o cursor."
    });
    corrida.pintar((de, ate) => (selo === "area" ? { ...trecho(ate - de), linha: 1 } : null));
    function mudou() {
      const { mu, N, a, R, jeito, ritmo, vel } = ler();
      const dados = JSON.stringify([mu, N, a, R]);
      const tempo = JSON.stringify([jeito, jeito === "vaivem" ? ritmo : 0, jeito === "atravessar" ? vel : 0, jeito === "mao" ? 0 : a]);
      if (tempo !== marcaTempo) {
        const paraMao = marcaTempo && jeito === "mao" && corrida.pontos().length;
        marcaTempo = tempo;
        if (!paraMao) {
          corrida.comecar();
          falta = true;
        }
      } else if (dados !== marca) corrida.refazer(ponto => {
        const novo = retrato(ponto.z, ponto.v);
        return ponto.eps ? novo : { ...novo, eps: 0, I: 0, varia: 0 };
      });
      marca = dados;
      if (selo && !quais().includes(selo)) selo = null;
    }
    // O trecho do osciloscópio pintado pelo selo da área: o último quarto antes do cursor.
    function trecho(janela = 1) {
      const ate = corrida.agora().t;
      return { de: max(corrida.pontos()[0]?.t || 0, ate - janela / 4), ate };
    }

    // ---- Desenho
    function vistaInicial() {
      Object.assign(camera, { giro: -PI / 2 + 0.05, subida: 0.24 });
      falta = true;
      app.pedir();
    }
    function porFixos() {
      const { mu, N } = ler();
      const voltas = N === 1 ? 1 : N < 5 ? N : 5;
      palco.tubos("bobina", Experimentos.bobina(1, 0.5, voltas).map(cada => ({ ...cada, raio: 0.026, cor: Experimentos.METAL })));
      const cima = mu > 0 ? 1 : -1;
      const meio = (lado, cor) => ({ c: [0, 0, lado * 0.23], eixos: [[0.2, 0, 0], [0, 0.2, 0], [0, 0, 0.23]], cor });
      palco.blocos("ima", [meio(cima, Experimentos.NORTE), meio(-cima, Experimentos.SUL)]);
      const lacos = [1.1, 1.8, 2.8, 4.2].flatMap(C => [1, -1].map(lado => ({ C, lado, pontos: Array.from({ length: 49 }, (_, k) => {
        const teta = PI * k / 48;
        const r = C * sin(teta) ** 2;
        return [lado * r * sin(teta), 0, r * cos(teta)];
      }).filter(([x, , altura]) => hypot(x, altura) > 0.22) })));
      palco.linhas("linhas", ler().mostrar.linhas ? lacos.map(({ pontos }) => ({ pontos, cor: "#f1f0ee", opacidade: 0.4 })) : []);
      palco.bicos("bicos", []);
    }
    let marcaFixos = "";
    function desenhar(g, w, h, dt) {
      const { jeito, mostrar, mu, N } = ler();
      const mexe = naMao || (jeito === "mao" && abs(alvo - z) > 1e-4);
      const anda = corrida.quadro(dt, mexe);
      const agora = corrida.agora();
      const nova = JSON.stringify([mu > 0, N, mostrar.linhas]);
      if (nova !== marcaFixos) {
        marcaFixos = nova;
        porFixos();
      }
      if (falta) {
        falta = false;
        palco.acertar();
        const cabe = app.estreito() ? 2 : 2.5;
        const [baixo, cima] = ["atravessar", "cair"].includes(ler().jeito) ? [-3.5, 3.5] : [-2.9, 1.5];
        camera.enquadrar([[-cabe, 0, baixo], [cabe, 0, baixo], [-cabe, 0, cima], [cabe, 0, cima]], [w - (app.comFicha() ? 268 : 0) - 40, h - 80]);
        app.mostrarAlvos();
      } else palco.acertar();
      palco.mover("ima", [0, 0, agora.z]);
      palco.mover("linhas", [0, 0, agora.z]);
      const maior = abs(Calculo.fluxoIma(mu, ler().a, 0));
      palco.folhas("area", mostrar.area ? [{ cantos: Experimentos.roda(0.985, 0, 48), cor: agora.fi >= 0 ? D.LARANJA : D.AZUL, opacidade: 0.06 + 0.5 * abs(agora.fi) / maior }] : []);
      // As bolinhas correm no sentido da corrente, em rapidez proporcional a ela.
      const teto = max(1e-30, ...corrida.pontos().slice(-600).map(({ I }) => abs(I)));
      if (!Ciclo.parado() || mexe) fase += dt * 5 * agora.I / teto * (anda ? 1 : 0);
      const bolas = Experimentos.bobina(1, 0.5, N === 1 ? 1 : min(N, 5)).flatMap(cada => Experimentos.andar(cada, 14, fase).map(p => ({ p, raio: 0.045, cor: agora.I ? D.LARANJA : "#8d5c47" })));
      palco.bolas("corrente", bolas);
      palco.pintar();
      porCima(g, agora, maior);
      if (selo === "carga") painelDaCarga(g, w);
      return anda || mexe;
    }
    function porCima(g, agora, maior) {
      const { mu, mostrar } = ler();
      const [cima, baixo] = mu > 0 ? ["N", "S"] : ["S", "N"];
      for (const [nome, lado] of [[cima, 1], [baixo, -1]]) {
        const [x, y] = camera.paraTela([0, 0, agora.z + 0.23 * lado]);
        D.letra(g, nome, x, y, { cor: "#0a0a09", tamanho: max(12, 0.26 * camera.porMetro([0, 0, agora.z])), peso: 700, contorno: false });
      }
      const estreito = app.estreito();
      if (agora.v && abs(agora.z) < 2.9) {
        const [x, y] = camera.paraTela([0.36, 0, agora.z]);
        const longo = limita(60 * abs(agora.v), 16, 70) * sign(agora.v);
        D.seta(g, x, y + longo / 2, x, y - longo / 2, D.BRANCO, 3);
        D.letra(g, `${ler().jeito === "mao" ? "mão: " : ""}${Experimentos.velocidade(abs(agora.v))}`, x + 12, y, { lado: "left", tamanho: 13 });
      }
      if (!mostrar.lenz) return;
      const lado = estreito ? 1.5 : 1.75;
      const [xe, ye] = camera.paraTela([-lado, 0, 0.35]);
      const [xd, yd] = camera.paraTela([lado, 0, 0.35]);
      const alto = limita(30 + 90 * abs(agora.fi) / maior, 30, 120) * sign(agora.fi);
      Lenz.seta(g, xe - (estreito ? 14 : 40), ye, alto, D.BRANCO, "B do ímã");
      const muda = abs(agora.varia) > pouco();
      const tamanho = estreito ? 48 : 70;
      if (muda) {
        Lenz.seta(g, xe + (estreito ? 16 : 44), ye, tamanho * sign(agora.varia), "#a3a09b", agora.fi * agora.varia > 0 ? "cresce" : "diminui", 3.5);
        Lenz.seta(g, xd + (estreito ? 0 : 20), yd, -tamanho * 1.3 * sign(agora.varia), D.LARANJA, estreito ? "B induzido" : "B da corrente");
        if (!estreito) D.letra(g, `corrente ${Lenz.giro(agora.I)}, vista de cima`, min(xd + 20, app.largura - 130), yd + 82, { tamanho: 13, cor: D.SUAVE });
      }
    }
    const pouco = () => 1e-3 * max(1e-30, ...corrida.pontos().slice(-300).map(({ varia }) => abs(varia)));
    // Dois passeios iguais, um devagar e um depressa: curvas diferentes, mesma área.
    function painelDaCarga(g, w) {
      const estreito = app.estreito();
      const [largo, alto] = estreito ? [min(w - 16, 330), 128] : [360, 150];
      const [x, y] = [w - largo - 12, 12];
      g.fillStyle = "rgb(20 19 17 / .94)";
      g.fillRect(x, y, largo, alto);
      g.lineWidth = 1;
      g.setLineDash([]);
      g.strokeStyle = "rgb(241 240 238 / .2)";
      g.strokeRect(x, y, largo, alto);
      D.letra(g, "Do longe ao centro: devagar e depressa", x + 12, y + 16, { lado: "left", tamanho: 13, peso: 600 });
      const { a } = ler();
      const v = 0.2;
      const total = LONGE * a / v; // o passeio lento
      const maior = abs(Calculo.ima(ler(), -a / 2, 3 * v).corrente);
      const meio = y + 26 + (alto - 52) / 2;
      const Q = Calculo.cargaIma(ler(), -LONGE * a, 0);
      let x0 = x + 12;
      for (const vezes of [1, 3]) {
        const largura = (largo - 48) * (vezes === 1 ? 0.75 : 0.25);
        const pontos = Array.from({ length: 81 }, (_, k) => {
          const i = Calculo.ima(ler(), -LONGE * a * (1 - k / 80), vezes * v).corrente;
          return [x0 + largura * k / 80, meio - (i / maior) * (alto - 62) / 2];
        });
        g.fillStyle = "rgb(255 155 113 / .35)";
        g.beginPath();
        g.moveTo(x0, meio);
        for (const [px, py] of pontos) g.lineTo(px, py);
        g.lineTo(x0 + largura, meio);
        g.fill();
        D.traco(g, [[x0, meio], [x0 + largura, meio]], D.CINZA, 1);
        D.traco(g, pontos, D.LARANJA, 2);
        D.letra(g, vezes === 1 ? `em ${u(total, "s", 2)}` : `em ${u(total / 3, "s", 2)}`, x0 + largura / 2, sign(Q) > 0 ? meio + 13 : meio - 13, { tamanho: 12, cor: D.SUAVE });
        x0 += largura + 24;
      }
      D.letra(g, `Nos dois, Q = N·ΔΦ/R = ${u(abs(Q), "C", 3)}`, x + 12, y + alto - 14, { lado: "left", tamanho: 13, cor: D.LARANJA, peso: 600 });
    }

    // ---- Mouse e teclado
    function segurar(novo) {
      if (!corrida.tocando()) corrida.continuar(true);
      alvo = limita(novo, -LONGE, LONGE);
      if (ler().jeito !== "mao") app.trocar({ jeito: "mao" }, { guardar: false });
      app.pedir();
    }
    const naTela = altura => camera.paraTela([0, 0, altura]);
    function sob(x, y, folga) {
      const { z: altura } = corrida.agora();
      const [xi, yi] = naTela(altura);
      const escala = camera.porMetro([0, 0, altura]);
      if (abs(x - xi) < 0.24 * escala + folga + 6 && abs(y - yi) < 0.5 * escala + folga) return {
        id: "ima", cursor: "grab",
        mover(_px, _py, _dx, dy) {
          naMao = true;
          segurar(altura - dy / escala);
        },
        soltar() { naMao = false; }
      };
      const [xb, yb] = naTela(0);
      if (abs(x - xb) < 1.08 * escala + folga && abs(y - yb) < 0.55 * escala + folga && abs(abs(x - xb) - escala) < 0.2 * escala + folga) return { id: "bobina" };
      return abs(x - xb) < escala && abs(y - yb) < 0.5 * escala ? { id: "bobina" } : null;
    }
    function alvos() {
      const agora = corrida.agora();
      const [xi, yi] = naTela(agora.z);
      const [xb, yb] = camera.paraTela([1, 0, 0]);
      return [
        { id: "ima", x: xi, y: yi, rotulo: `Ímã, a ${metros(agora.z * ler().a, 2)} da bobina. As setas para cima e para baixo o movem.`, setas: (dx, dy) => segurar((ler().jeito === "mao" ? alvo : agora.z) - 0.4 * (dy - dx)) },
        { id: "bobina", x: xb, y: yb, rotulo: `Bobina de ${ler().N} voltas` }
      ];
    }

    // ---- O que a página diz
    function quais() {
      const pontos = corrida.pontos();
      const maior = max(0, ...pontos.map(({ eps }) => abs(eps)));
      const temOsDois = pontos.some(({ eps }) => eps > 0.4 * maior) && pontos.some(({ eps }) => eps < -0.4 * maior);
      return [ler().jeito === "mao" && corrida.agora().eps === 0 && "parado", maior > 0 && temOsDois && "picos", "carga", "area", "lenz"].filter(Boolean);
    }
    const NOMES = { parado: "Parado: tensão zero", picos: "Dois picos contrários", carga: "A carga que passou não depende da pressa", area: "Área de ε = variação do fluxo", lenz: "Lei de Lenz" };
    const deLenz = () => {
      const { fi, varia } = corrida.agora();
      return Lenz.frase(fi, varia, pouco());
    };
    const frases = {
      parado: () => "O fluxo está lá, mas não muda. Por mais forte que seja o ímã, parado ele não cria tensão.",
      picos: () => "Chegando, o fluxo cresce; saindo, diminui. A tensão troca de sinal no meio.",
      carga: () => "Depressa, a corrente é maior e dura menos. A área, que é a carga, é a mesma.",
      area() {
        const { de, ate } = trecho(corrida.vista().ate - corrida.vista().de);
        const pontos = corrida.pontos().filter(({ t }) => t >= de && t <= ate);
        const varia = pontos.length ? pontos.at(-1).fi - pontos[0].fi : 0;
        return `No trecho pintado, a área é ${u(-ler().N * varia, "V·s", 3)}: menos N vezes a variação do fluxo.`;
      },
      lenz: () => `${deLenz()} A bobina sempre empurra contra a mudança.`
    };
    function cartoes() {
      const { mu, N, a, R } = ler();
      const { fi, varia, eps, I, z: altura, v } = corrida.agora();
      const conta = Calculo.ima(ler(), altura * a, v);
      const Q = Calculo.cargaIma(ler(), -LONGE * a, 0);
      return [
        ["O fluxo", `<p>O ímã está a ${metros(altura * a, 3)} do meio da bobina. Por volta:</p>${linha(`Φ = ${fracao("μ<sub>0</sub><i>μa</i>²", "2(<i>a</i>² + <i>z</i>²)<sup>3/2</sup>")} = <b>${u(fi, "Wb")}</b>`)}<p>Nas ${Unidades.paraCampo(N)} voltas: <i>N</i>Φ = ${u(N * fi, "Wb")}. O momento do ímã é ${n4(mu, 3)} A·m², e o raio da bobina, ${metros(a, 3)}.</p>`, true],
        ["A variação", `<p>O fluxo muda porque o ímã anda, a ${Experimentos.velocidade(v, 3)}:</p>${linha(`${fracao("dΦ", "d<i>t</i>")} = ${fracao("dΦ", "d<i>z</i>")} · <i>v</i> = <b>${u(varia, "Wb/s")}</b>`)}`, true],
        ["A lei de Faraday", linha(`ε = −<i>N</i> ${fracao("dΦ", "d<i>t</i>")} = −${Unidades.paraCampo(N)} · (${u(varia, "Wb/s")}) = <b>${u(eps, "V")}</b>`), true],
        ["O sentido, pela lei de Lenz", Lenz.cartao(fi, varia, pouco()), true],
        ["Corrente, força e carga", `${linha(`<i>I</i> = ${fracao("ε", "<i>R</i>")} = ${fracao(u(eps, "V"), u(R, "Ω"))} = <b>${u(I, "A")}</b>`)}<p>A bobina ${eps === 0 ? "não puxa nem empurra o ímã agora" : `faz no ímã uma força de ${u(abs(conta.forca), "N", 3)}, contra o movimento`}. Esta página despreza esse freio.</p><p>Do longe ao centro, passa sempre a mesma carga, depressa ou devagar:</p>${linha(`<i>Q</i> = ${fracao("<i>N</i> |ΔΦ|", "<i>R</i>")} = <b>${u(abs(Q), "C")}</b>`)}`]
      ];
    }
    function ficha(id, quadro) {
      const trocar = nome => valor => app.trocar({ [nome]: valor });
      if (id === "bobina") {
        const dito = criar("p");
        dito.atualizar = I => { dito.textContent = `Corrente agora: ${u(I, "A", 3)}`; };
        return Comum.ficha(quadro, "Bobina", [
          [campo("Voltas", [["", 1]], [1, 1e5], "inteiro de 1 a 100 000", ler().N, N => app.trocar({ N: Math.round(N) })), () => ler().N],
          [campo("Raio", [["mm", 1e-3], ["cm", 0.01], ["m", 1]], [1e-3, 1], "de 1 mm a 1 m", ler().a, trocar("a")), () => ler().a],
          [campo("Resistência", "Ω", [1e-3, 1e6], "de 1 mΩ a 1 MΩ", ler().R, trocar("R")), () => ler().R],
          [dito, () => corrida.agora().I]
        ]);
      }
      const { jeito } = ler();
      const lista = [
        [escolha("Movimento", [["vaivem", "Vaivém"], ["atravessar", "Atravessar a bobina"], ["cair", "Cair"], ["mao", "Na mão"]], jeito, trocar("jeito")), () => ler().jeito],
        jeito === "vaivem" ? [campo("Vaivéns por segundo", [["", 1]], [0.1, 5], "de 0,1 a 5", ler().ritmo, trocar("ritmo")), () => ler().ritmo] : null,
        jeito === "atravessar" ? [campo("Velocidade", [["cm/s", 0.01], ["m/s", 1]], [0.01, V_MAX], "de 1 cm/s a 5 m/s", ler().vel, trocar("vel")), () => ler().vel] : null,
        [campo("Momento do ímã (A·m²)", [["", 1]], [0.01, 10], "de 0,01 a 10", abs(ler().mu), mu => app.trocar({ mu: mu * sign(ler().mu) })), () => abs(ler().mu)]
      ];
      const virar = criar("div", "linha");
      virar.append(botao("Virar o polo", () => app.trocar({ mu: -ler().mu })));
      return Comum.ficha(quadro, "Ímã", [...lista.filter(Boolean), [virar, null]]);
    }
    return {
      camera: { girar: camera.girar, aproximar: camera.aproximar },
      mudou, desenhar, sob, alvos, ficha,
      abrir() {
        palco.limpar();
        palco.mostrar(true);
        marcaFixos = "";
        vistaInicial();
        corrida.comecar();
      },
      fechar() {
        naMao = false;
        palco.mostrar(false);
      },
      imagem3d: (g, w, h) => palco.copiar(g, w, h),
      barra: corrida.barra,
      tira: () => corrida.tira,
      caixas: () => Experimentos.caixas(app, ler().mostrar, mostrar => app.trocar({ mostrar }), vistaInicial),
      editar: () => [{ id: "virar", nome: "Virar o polo", tecla: "I", figura: '<path d="M6 9h20M21 4l5 5-5 5M28 19H8M13 14l-5 5 5 5"/>', clicar: () => app.trocar({ mu: -ler().mu }) }],
      existe: id => id === "ima" || id === "bobina",
      chaveDaFicha: id => (id === "ima" ? ler().jeito : ""),
      espacoTecla() {
        if (corrida.tocando()) corrida.parar();
        else corrida.continuar();
        app.mostrar();
      },
      selos: () => quais().map(id => ({ id, texto: NOMES[id], ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => `ε = ${u(corrida.agora().eps, "V", 3)}`,
      frase: () => (selo ? frases[selo]() : ""),
      dica: () => `${ler().jeito === "mao" || app.estreito() ? "" : "Pegue o ímã e sacuda. "}${deLenz()}`,
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => "Um ímã no eixo de uma bobina, em 3D. As setas giram a vista.",
      lista: () => [`Ímã a ${metros(corrida.agora().z * ler().a, 2)} da bobina, a ${Experimentos.velocidade(corrida.agora().v)}`, `Fluxo por volta: ${u(corrida.agora().fi, "Wb", 3)}`, `Tensão: ${u(corrida.agora().eps, "V", 3)}`, deLenz()],
      planilha: () => ["ima-e-bobina.csv", [["t (s)", "posição do ímã (m)", "fluxo por volta (Wb)", "tensão (V)", "corrente (A)"], ...corrida.pontos().map(({ t, z: altura, fi, eps, I }) => [limpo(t), limpo(altura * ler().a), fi, eps, I])]],
      exemplo(caso) {
        selo = caso.selo ?? null;
        corrida.noRitmo(caso.ritmo ?? 1);
        marcaTempo = "";
        mudou();
      }
    };
  }
  return { inicial, serve, montar };
})();

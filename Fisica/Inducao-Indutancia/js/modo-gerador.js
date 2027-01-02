// Experimento 3: a espira que gira. No palco, B aponta para cima e o eixo é o x.
const ModoGerador = (() => {
  const D = Desenho;
  const { u, n4, campo, escolha, limita, entre, limpo, fracao, raiz, linha } = Comum;
  const { PI, sin, cos, abs, sign, max, min, sqrt } = Math;
  const [MEIO_X, MEIO_Y] = [1.05, 0.62]; // meio comprimento e meia largura da espira
  const inicial = () => ({ N: 200, A: 0.01, B: 0.2, f: 60, R: 100, cortado: false, fechado: true, mostrar: { linhas: true, lenz: true, area: true } });
  const serve = e => Number.isInteger(e.N) && entre(e.N, 1, 1e5) && entre(e.A, 1e-6, 100.1) && entre(e.B, -20, 20) && entre(e.f, 0.0099, 1e4) && entre(e.R, 1e-3, 1e9) && typeof e.cortado === "boolean" && typeof e.fechado === "boolean" && Boolean(e.mostrar);

  function montar(app, ler) {
    const palco = Palco3D.montar(app);
    const { camera } = palco;
    let selo = null;
    let marca = "";
    let marcaFixos = "";
    let falta = true;
    let fase = 0;
    const w = () => 2 * PI * ler().f;
    function andar(_dt, t) {
      const agora = Calculo.gerador(ler(), t);
      if (!ler().fechado) Object.assign(agora, { corrente: 0, potencia: 0, torque: 0 });
      return { fi: agora.fluxo, eps: agora.tensao, daEspira: agora.daEspira, varia: -agora.daEspira / ler().N, I: agora.corrente, P: agora.potencia, torque: agora.torque };
    }
    // Na tela, no máximo uma volta por segundo.
    const corrida = Corrida.criar({
      app, andar, razao: () => min(1, 1 / ler().f), janela: () => 4 / ler().f,
      linhas: () => [{ nome: "Φ", unidade: "Wb", cor: D.BRANCO, valor: ({ fi }) => fi }, { nome: "ε", unidade: "V", cor: D.LARANJA, valor: ({ eps }) => eps }],
      descricao: "Osciloscópio: o fluxo por volta em cima e a tensão nas escovas embaixo. As setas movem o cursor."
    });
    function mudou() {
      const nova = JSON.stringify({ ...ler(), mostrar: null });
      if (nova !== marca) {
        marca = nova;
        corrida.comecar();
      }
      if (selo && !quais().includes(selo)) selo = null;
    }

    // ---- Desenho
    function vistaInicial() {
      Object.assign(camera, { giro: -PI / 2 + 0.55, subida: 0.3 });
      falta = true;
      app.pedir();
    }
    function porFixos() {
      const { B, cortado, mostrar } = ler();
      const norte = B >= 0 ? -1 : 1; // B sai do norte: com B para cima, o norte fica embaixo
      const polo = (lado, cor) => ({ c: [0, 0, lado * 1.12], eixos: [[0.95, 0, 0], [0, 0.72, 0], [0, 0, 0.2]], cor });
      palco.blocos("polos", [polo(norte, Experimentos.NORTE), polo(-norte, Experimentos.SUL)]);
      const lugares = mostrar.linhas && B ? [-0.7, -0.23, 0.23, 0.7].flatMap(x => [-0.48, 0, 0.48].map(y => [x, y])) : [];
      palco.linhas("campo", lugares.map(([x, y]) => ({ pontos: [[x, y, -0.9], [x, y, 0.9]], cor: "#f1f0ee", opacidade: 0.3 })));
      palco.bicos("campo", lugares.map(([x, y]) => ({ p: [x, y, 0.82 * sign(B)], u: [0, 0, sign(B)], raio: 0.03, longo: 0.1, cor: "#a8a49e" })));
      const escova = (x, z) => ({ c: [x, 0, z], eixos: [[0.05, 0, 0], [0, 0.05, 0], [0, 0, 0.09]], cor: "#8f8a83" });
      palco.blocos("escovas", cortado ? [escova(1.62, 0.26), escova(1.62, -0.26)] : [escova(1.5, -0.26), escova(1.78, -0.26)]);
    }
    // Um ponto da espira, girado do ângulo teta em volta de x.
    const girado = (x, y, teta, z = 0) => [x, y * cos(teta) - z * sin(teta), y * sin(teta) + z * cos(teta)];
    function porEspira(teta, agora, dt, anda) {
      const { cortado, mostrar, N } = ler();
      const canto = (x, y) => girado(x, y, teta);
      const [a, b] = cortado ? [1.62, 1.62] : [1.5, 1.78];
      const fio = [canto(a, -0.13), canto(MEIO_X + 0.12, -0.13), canto(MEIO_X, -0.13), canto(MEIO_X, -MEIO_Y), canto(-MEIO_X, -MEIO_Y), canto(-MEIO_X, MEIO_Y), canto(MEIO_X, MEIO_Y), canto(MEIO_X, 0.13), canto(MEIO_X + 0.12, 0.13), canto(b, 0.13)];
      palco.tubos("espira", [{ pontos: fio, raio: N > 1 ? 0.045 : 0.03, cor: Experimentos.METAL }]);
      // Os anéis: dois inteiros, ou um só, cortado ao meio.
      const arco = (x, de, ate) => Array.from({ length: 17 }, (_, k) => {
        const fi = teta + de + (ate - de) * k / 16;
        return [x, 0.17 * cos(fi), 0.17 * sin(fi)];
      });
      const aneis = cortado ? [arco(1.62, 0.22, PI - 0.22), arco(1.62, PI + 0.22, 2 * PI - 0.22)] : [arco(1.5, 0, 2 * PI), arco(1.78, 0, 2 * PI)];
      palco.tubos("aneis", aneis.map(pontos => ({ pontos, raio: 0.05, cor: "#d98a68" })));
      palco.folhas("area", mostrar.area ? [{ cantos: [canto(-MEIO_X, -MEIO_Y), canto(MEIO_X, -MEIO_Y), canto(MEIO_X, MEIO_Y), canto(-MEIO_X, MEIO_Y)], cor: agora.fi >= 0 ? D.LARANJA : D.AZUL, opacidade: 0.08 + 0.4 * abs(agora.fi) / (abs(ler().B * ler().A) || 1) }] : []);
      // O rastro de um lado da espira.
      palco.linhas("rastro", Array.from({ length: 12 }, (_, k) => ({ pontos: [0, 1].map(e => girado(-MEIO_X, MEIO_Y, teta - 0.11 * (k + e))), cor: D.LARANJA, opacidade: 0.9 * (1 - k / 12) })));
      const pico = Calculo.picoDoGerador(ler()) || 1;
      if (anda) fase += dt * 7 * (agora.I ? agora.daEspira / pico : 0);
      palco.bolas("corrente", agora.I ? Experimentos.andar({ pontos: fio.slice(3, 7), fechado: true }, 16, fase).map(p => ({ p, raio: 0.065, cor: D.LARANJA })) : []);
    }
    function desenhar(g, largura, h, dt) {
      const anda = corrida.quadro(dt);
      const agora = corrida.agora();
      const { B, cortado, mostrar } = ler();
      const nova = JSON.stringify([sign(B), cortado, mostrar.linhas]);
      if (nova !== marcaFixos) {
        marcaFixos = nova;
        porFixos();
      }
      if (falta) {
        falta = false;
        palco.acertar();
        camera.enquadrar([[-1.25, -0.8, -1.35], [2.9, 0, -0.9], [-1.25, 0.8, 1.35], [2.6, 0, 0.9]], [largura - (app.comFicha() ? 268 : 0) - 30, h - 100]);
        app.mostrarAlvos();
      } else palco.acertar();
      porEspira((w() * agora.t) % (2 * PI), agora, dt, anda);
      palco.pintar();
      porCima(g, agora);
      return anda;
    }
    function porCima(g, agora) {
      const { B, N, A, f, R, fechado, mostrar } = ler();
      for (const lado of [-1, 1]) {
        const [x, y] = camera.paraTela([0.3, -0.72, lado * 1.12]);
        D.letra(g, (lado > 0) === (B >= 0) ? "S" : "N", x, y, { cor: "#0a0a09", tamanho: 22, peso: 700, contorno: false });
      }
      // A lâmpada, ligada às escovas.
      const [bx, by] = camera.paraTela([1.62, 0, -0.35]);
      const [lx, ly] = camera.paraTela([2.6, 0, -0.55]);
      const [tx, ty] = camera.paraTela([1.62, 0, ler().cortado ? 0.35 : -0.35]);
      D.traco(g, [[bx - 6, by], [bx - 6, ly + 26], [lx, ly + 26], [lx, ly + 12]], D.SUAVE, 2);
      if (fechado) D.traco(g, [[tx + 8, ty], [tx + 8, ly - 26], [lx, ly - 26], [lx, ly - 12]], D.SUAVE, 2);
      else D.traco(g, [[tx + 8, ty], [tx + 8, ly - 26], [(tx + 8 + lx) / 2 - 10, ly - 26], [(tx + 8 + lx) / 2 + 8, ly - 42]], D.SUAVE, 2);
      const pico = Calculo.picoDoGerador(ler());
      const luz = fechado && pico ? agora.P / (pico * pico / R) : 0;
      if (luz > 0.01) {
        const brilho = g.createRadialGradient(lx, ly, 6, lx, ly, 26 + 46 * luz);
        brilho.addColorStop(0, `rgb(255 190 140 / ${0.75 * luz})`);
        brilho.addColorStop(1, "rgb(255 155 113 / 0)");
        g.fillStyle = brilho;
        g.fillRect(lx - 80, ly - 80, 160, 160);
      }
      D.anel(g, lx, ly, 13, luz > 0.3 ? D.LARANJA : D.SUAVE, 2.4, `rgb(${Math.round(20 + 235 * luz)} ${Math.round(18 + 180 * luz)} ${Math.round(16 + 120 * luz)})`);
      D.letra(g, fechado ? u(agora.P, "W", 3) : "aberto", lx, ly + 44, { tamanho: 13, cor: D.SUAVE });
      // O braço que gira, na outra ponta.
      const torqueMax = N * N * B * B * A * A * 2 * PI * f / R;
      const [mx, my] = camera.paraTela([-1.25, 0, 0]);
      const estreito = app.estreito();
      const forte = fechado && torqueMax ? agora.torque / torqueMax : 0;
      const raio = estreito ? 20 : 30;
      const arco = Array.from({ length: 25 }, (_, k) => [mx - 8 + raio * 0.45 * cos(-0.4 + k * 0.2), my - raio * sin(-0.4 + k * 0.2)]);
      D.traco(g, arco, D.FUNDO, 7);
      D.traco(g, arco, D.BRANCO, 1.5 + 3 * forte);
      const [p, q] = [arco.at(-2), arco.at(-1)];
      D.seta(g, p[0], p[1], q[0] + 2 * (q[0] - p[0]), q[1] + 2 * (q[1] - p[1]), D.BRANCO, 2);
      D.letra(g, estreito ? "mão" : `mão: ${u(agora.torque, "N·m", 3)}`, max(mx - 10, estreito ? 26 : 84), my + raio + 18, { tamanho: 13, peso: 600 });
      if (mostrar.lenz && agora.I && B) {
        const cima = -sign(agora.daEspira); // para onde vai a normal do B induzido, contada da normal da espira
        const teta = w() * agora.t;
        const [ax, ay] = camera.paraTela([0, 0, 0]);
        const ponta = girado(0, 0, teta, 0.75 * -cima);
        const [cx, cy] = camera.paraTela(ponta);
        D.seta(g, ax, ay, cx, cy, D.FUNDO, 8);
        D.seta(g, ax, ay, cx, cy, D.LARANJA, 4);
        if (Math.hypot(cx - ax, cy - ay) > 24) D.letra(g, app.estreito() ? "induzido" : "B da corrente", cx + 10, cy + (cy < ay ? 6 : -4), { lado: "left", cor: D.LARANJA, tamanho: 13, peso: 600 });
      }
    }

    // ---- Mouse e teclado
    const lugares = () => ({ espira: camera.paraTela([0, 0, 0]), lampada: camera.paraTela([2.6, 0, -0.55]), polos: camera.paraTela([0, -0.72, -1.12]) });
    function sob(x, y, folga) {
      const { espira, lampada, polos } = lugares();
      const escala = camera.porMetro([0, 0, 0]);
      if (Math.hypot(x - lampada[0], y - lampada[1]) < 24 + folga) return { id: "lampada" };
      const [, cima] = camera.paraTela([0, 0, 1.12]);
      if (abs(x - polos[0]) < 0.95 * escala && (abs(y - polos[1]) < 0.24 * escala || abs(y - cima) < 0.28 * escala)) return { id: "polos" };
      return abs(x - espira[0]) < 1.05 * escala && abs(y - espira[1]) < 0.7 * escala ? { id: "espira" } : null;
    }
    function alvos() {
      const { espira, lampada, polos } = lugares();
      const noTempo = dx => dx && corrida.irAte(max(0, corrida.agora().t + dx / ler().f / 40), true);
      return [
        { id: "espira", x: espira[0], y: espira[1], rotulo: `Espira de ${ler().N} voltas, a ${u(ler().f, "Hz", 3)}. As setas para os lados movem o tempo.`, setas: noTempo },
        { id: "polos", x: polos[0], y: polos[1], rotulo: `Ímã, com campo de ${u(ler().B, "T", 3)}` },
        { id: "lampada", x: lampada[0], y: lampada[1], rotulo: `Lâmpada de ${u(ler().R, "Ω", 3)}` }
      ];
    }
    function ficha(id, quadro) {
      const numero = (rotulo, nome, unidade, faixa, texto) => [campo(rotulo, unidade, faixa, texto, ler()[nome], valor => app.trocar({ [nome]: nome === "N" ? Math.round(valor) : valor })), () => ler()[nome]];
      if (id === "polos") return Comum.ficha(quadro, "Ímã", [numero("Campo B", "B", "T", [-20, 20], "de −20 a 20 T"), [Ficha.criar("p", "", "Positivo aponta para cima."), null]]);
      if (id === "lampada") return Comum.ficha(quadro, "Lâmpada", [
        [escolha("Circuito", [["sim", "Fechado"], ["nao", "Aberto"]], ler().fechado ? "sim" : "nao", valor => app.trocar({ fechado: valor === "sim" })), () => (ler().fechado ? "sim" : "nao")],
        numero("Resistência", "R", "Ω", [1e-3, 1e9], "de 1 mΩ a 1000 MΩ")
      ]);
      return Comum.ficha(quadro, "Espira", [
        numero("Voltas", "N", [["", 1]], [1, 1e5], "inteiro de 1 a 100 000"), numero("Área", "A", [["cm²", 1e-4], ["m²", 1]], [1e-6, 100], "de 0,01 cm² a 100 m²"), numero("Giros por segundo", "f", "Hz", [0.01, 1e4], "de 0,01 a 10 000 Hz"),
        [escolha("Escovas", [["nao", "Dois anéis: alternada"], ["sim", "Anel cortado: contínua que pulsa"]], ler().cortado ? "sim" : "nao", valor => app.trocar({ cortado: valor === "sim" })), () => (ler().cortado ? "sim" : "nao")]
      ]);
    }

    // ---- O que a página diz
    const pico = () => Calculo.picoDoGerador(ler());
    const quais = () => ["pico", ler().fechado && ler().B && "braco", ler().cortado && "cortado", ler().f > 1 && "lenta"].filter(Boolean);
    const NOMES = { pico: () => `Pico: ${u(pico(), "V", 3)}; eficaz: ${u(pico() / sqrt(2), "V", 3)}`, braco: () => "A luz sai do seu braço", cortado: () => "O anel cortado desvira a tensão", lenta: () => `1 s na tela = ${u(1 / ler().f, "s", 3)}` };
    const frases = {
      pico: () => "O pico vem quando a espira está de pé, ao longo de B: o fluxo é zero, mas muda mais depressa.",
      braco: () => `Com o circuito fechado, a espira resiste ao giro. A mão gasta ${u(pico() ** 2 / ler().R / 2, "W", 3)} em média, e é essa a luz da lâmpada.`,
      cortado: () => "A cada meia volta, as escovas trocam de metade do anel. A tensão pulsa, mas não troca de sinal.",
      lenta: () => `A ${u(ler().f, "Hz", 3)}, ninguém veria a espira girar. A cena mostra uma volta por segundo.`
    };
    const deLenz = () => {
      const { fi, varia } = corrida.agora();
      const pouco = 0.02 * pico() / ler().N;
      if (abs(varia) <= pouco) return "Espira deitada: o fluxo é o maior, e por um instante não muda. A tensão é zero.";
      return `O fluxo ${fi * varia > 0 ? "cresce" : "diminui"}, e a corrente se opõe a isso.`;
    };
    function cartoes() {
      const { N, A, B, f, R, cortado, fechado } = ler();
      const { t, fi, eps, I, P, torque } = corrida.agora();
      const cm2 = `${Unidades.paraCampo(A * 1e4, 5)} cm²`;
      return [
        ["O fluxo", `<p>A normal da espira gira, e só a parte dela ao longo de B conta:</p>${linha(`Φ = <i>BA</i> cos ω<i>t</i> = ${u(B, "T")} · ${cm2} · cos ω<i>t</i> = <b>${u(fi, "Wb")}</b> por volta`)}<p>ω = 2π<i>f</i> = ${n4(2 * PI * f)} rad/s, e agora <i>t</i> = ${u(t, "s")}.</p>`, true],
        ["A lei de Faraday", `${linha(`ε = −<i>N</i> ${fracao("dΦ", "d<i>t</i>")} = <i>NBA</i>ω sen ω<i>t</i> = <b>${u(corrida.agora().daEspira, "V")}</b>`)}<p>O pico é <i>NBA</i>ω = <b>${u(pico(), "V")}</b>. O valor eficaz é o pico dividido por ${raiz("2")}: <b>${u(pico() / sqrt(2), "V")}</b>.</p>${cortado ? `<p>O anel cortado troca as ligações quando a tensão ia mudar de sinal. Nas escovas: ${u(eps, "V")}.</p>` : ""}`, true],
        ["Corrente e luz", fechado ? `${linha(`<i>I</i> = ${fracao("ε", "<i>R</i>")} = <b>${u(I, "A")}</b>, <i>P</i> = ${fracao("ε²", "<i>R</i>")} = <b>${u(P, "W")}</b>`)}<p>Em média, a lâmpada recebe ${fracao("ε<sub>pico</sub>²", "2<i>R</i>")} = <b>${u(pico() ** 2 / R / 2, "W")}</b>.</p>` : "<p>O circuito está aberto: há tensão, mas não há corrente, nem luz, nem freio.</p>", true],
        ["O torque da mão", fechado ? `<p>A corrente no campo cria um torque contra o giro. A mão precisa vencê-lo:</p>${linha(`τ = ${fracao("<i>N</i>²<i>B</i>²<i>A</i>²ω sen²ω<i>t</i>", "<i>R</i>")} = <b>${u(torque, "N·m")}</b>`)}<p>Vezes ω, dá ${u(torque * 2 * PI * f, "W")}: a mesma potência da lâmpada. O maior torque é ${u(pico() ** 2 / R / (2 * PI * f), "N·m")}.</p>` : "<p>Sem corrente, a espira gira livre. Feche o circuito e o torque aparece.</p>"]
      ];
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
      fechar() { palco.mostrar(false); },
      imagem3d: (g, largura, h) => palco.copiar(g, largura, h),
      barra: corrida.barra,
      tira: () => corrida.tira,
      caixas: () => Experimentos.caixas(app, ler().mostrar, mostrar => app.trocar({ mostrar }), vistaInicial),
      editar: () => [{ id: "virar", nome: "Virar o campo", tecla: "I", figura: '<path d="M6 9h20M21 4l5 5-5 5M28 19H8M13 14l-5 5 5 5"/>', clicar: () => app.trocar({ B: -ler().B }) }],
      existe: id => ["espira", "polos", "lampada"].includes(id),
      espacoTecla() {
        if (corrida.tocando()) corrida.parar();
        else corrida.continuar();
        app.mostrar();
      },
      selos: () => quais().map(id => ({ id, texto: NOMES[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => `ε = ${u(limita(corrida.agora().eps, -1e15, 1e15), "V", 3)}`,
      frase: () => (selo ? frases[selo]() : ""),
      dica: deLenz,
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => "Uma espira que gira entre os polos de um ímã, ligada a uma lâmpada, em 3D. As setas giram a vista.",
      lista: () => [`Espira de ${ler().N} voltas, a ${u(ler().f, "Hz", 3)}`, `Tensão nas escovas: ${u(corrida.agora().eps, "V", 3)}`, `Lâmpada: ${ler().fechado ? u(corrida.agora().P, "W", 3) : "circuito aberto"}`, `Torque da mão: ${u(corrida.agora().torque, "N·m", 3)}`],
      planilha: () => ["gerador.csv", [["t (s)", "fluxo por volta (Wb)", "tensão (V)", "corrente (A)", "potência (W)", "torque (N·m)"], ...corrida.pontos().map(p => [limpo(p.t), p.fi, p.eps, p.I, p.P, p.torque])]],
      exemplo(caso) {
        selo = caso.selo ?? null;
        corrida.noRitmo(caso.ritmo ?? 1);
        corrida.comecar();
      }
    };
  }
  return { inicial, serve, montar };
})();

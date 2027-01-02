// Modo 4: os spins e a RMN. O campo B₀, o cone da precessão, a magnetização que o pulso inclina e a diferença de população.
const ModoSpins = (() => {
  const D = Desenho;
  const { u, n4, campo, escolha, limita, entre, limpo, fracao, linha } = Comum;
  const { GAMA_H, HP, KB } = Calculo;
  const { PI, sin, cos, acos, atan2, sqrt, abs, max, min, round, hypot } = Math;
  const GRAU = PI / 180;
  const VOLTA = 3; // segundos de tela por volta
  const GAMA_NEGATIVO = ["¹⁵N", "²⁹Si"]; // giram para o outro lado
  const B500 = 500e6 / GAMA_H;
  const inicial = () => ({ nucleo: 0, B0: B500, T: 298.15, pulso: 0, mostrar: { lupa: true, cone: true, bobina: true } });
  const serve = e => Number.isInteger(e.nucleo) && Boolean(NUCLEOS[e.nucleo]) && entre(e.B0, 1e-6, 30) && entre(e.T, 1, 600) && entre(e.pulso, 0, 180) && ["lupa", "cone", "bobina"].every(id => typeof e.mostrar?.[id] === "boolean");
  const hz = (valor, algarismos = 4) => u(valor, "Hz", algarismos);
  const ESCALAS = [[1e3, "mil núcleos"], [1e6, "1 milhão de núcleos"], [1e9, "1 bilhão de núcleos"], [1e12, "1 trilhão de núcleos"], [1e15, "1 quatrilhão de núcleos"], [1e18, "1 quintilhão de núcleos"]];

  function montar(app, ler) {
    const suave = Comum.suaves(0.17);
    let selo = null;
    let conta = null;
    let naTela = null;
    let fase = 0.6;
    let onda = 0;
    const nucleo = () => NUCLEOS[ler().nucleo];
    const meio = () => nucleo().spin === 0.5;
    const sentido = () => (GAMA_NEGATIVO.includes(nucleo().nome) ? 1 : -1); // −1: horário, visto da ponta de B₀

    function mudou() {
      const nu = Calculo.larmor(nucleo(), ler().B0);
      const dif = meio() ? Calculo.diferenca(nu, ler().T) : null;
      const [quantos, nome] = dif === null ? [0, ""] : ESCALAS.find(([n]) => dif * n >= 1) || ESCALAS.at(-1);
      const { spin } = nucleo();
      conta = { nu, dif, quantos, nome, mais: dif * quantos, nuH: GAMA_H * ler().B0, cone: acos(spin / sqrt(spin * (spin + 1))) };
      if (selo && !quais().includes(selo)) selo = null;
    }
    const aMais = () => (conta.mais < 10 ? n4(conta.mais, 2) : String(round(conta.mais)));

    // ---- O desenho em pseudo-3D: x para a direita, y para o fundo, z para cima
    function eixos(caixa) {
      const estreito = app.estreito();
      const { bobina } = ler().mostrar;
      const w = caixa.w - (estreito ? 38 : 62);
      const R = min(w * (bobina ? 0.28 : 0.42), caixa.h * (estreito ? 0.36 : 0.36));
      const [cx, cy] = [caixa.x + (bobina ? R + 24 : w / 2), caixa.y + caixa.h * 0.52];
      return { R, cx, cy, tela: (x, y, z) => [cx + R * x, cy - R * z - R * 0.32 * y] };
    }
    const roda = (tela, raio, z, cor, largura, tracejado) => (g, de = 0, ate = 2 * PI) => D.traco(g, Array.from({ length: 49 }, (_, k) => {
      const a = de + (ate - de) * k / 48;
      return tela(raio * cos(a), raio * sin(a), z);
    }), cor, largura, tracejado);

    function cena(g, caixa, dt) {
      const { pulso, mostrar, B0 } = ler();
      const estreito = app.estreito();
      const e = eixos(caixa);
      const { tela, R } = e;
      const teta = suave.vai("pulso", pulso, 180) * GRAU;
      if (!Ciclo.parado()) fase += sentido() * dt * 2 * PI / VOLTA;
      // O plano da bobina.
      const plano = Array.from({ length: 49 }, (_, k) => tela(cos(k * PI / 24), sin(k * PI / 24), 0));
      g.fillStyle = "rgb(241 240 238 / .045)";
      g.beginPath();
      for (const [x, y] of plano) g.lineTo(x, y);
      g.fill();
      D.traco(g, plano, "rgb(241 240 238 / .28)", 1.2);
      const [topo, base] = [tela(0, 0, 1.28), tela(0, 0, -1.12)];
      const aceso = app.sobre === "campo" || app.escolhida === "campo";
      D.seta(g, ...base, ...topo, aceso ? D.LARANJA : D.SUAVE, aceso ? 3 : 2);
      D.letra(g, `B₀ = ${u(B0, "T", 4)}`, topo[0] + 12, topo[1] + 6, { lado: "left", tamanho: 14, peso: 600 });
      if (mostrar.cone) {
        // Um momento só, no cone dele.
        const [z, raio] = [0.86 * cos(conta.cone), 0.86 * sin(conta.cone)];
        roda(tela, raio, z, "rgb(134 182 214 / .8)", 1.4, [4, 5])(g);
        const [ox, oy] = tela(0, 0, 0);
        for (const lado of [0, PI]) D.traco(g, [[ox, oy], tela(raio * cos(lado), raio * sin(lado), z)], "rgb(134 182 214 / .35)", 1);
        const ponta = tela(raio * cos(fase), raio * sin(fase), z);
        D.seta(g, ox, oy, ...ponta, D.AZUL, 3);
        // Um pedaço da roda, com ponta: o lado do giro.
        const depois = [0.35, 0.8].map(quanto => tela(raio * cos(fase + sentido() * quanto), raio * sin(fase + sentido() * quanto), z));
        D.seta(g, ...depois[0], ...depois[1], D.AZUL, 2);
        if (!estreito) D.letra(g, "um núcleo só", ...tela(-raio - 0.04, 0, z + 0.14), { cor: D.AZUL, tamanho: 12.5 });
      }
      // A magnetização: a soma de todos.
      const alto = 0.98;
      const [mz, mr] = [alto * cos(teta), alto * sin(teta)];
      if (mr > 0.03) roda(tela, mr, mz, "rgb(255 155 113 / .55)", 1.4, [2, 5])(g);
      const ponta = tela(mr * cos(fase), mr * sin(fase), mz);
      const forte = app.sobre === "m" || app.escolhida === "m";
      D.seta(g, ...tela(0, 0, 0), ...ponta, D.LARANJA, forte ? 7 : 5.5);
      D.letra(g, "M, a soma", ponta[0] + (ponta[0] >= e.cx ? 12 : -12), ponta[1] + (mz < 0 ? 16 : teta < 0.2 ? 14 : -10), { lado: ponta[0] >= e.cx ? "left" : "right", cor: D.LARANJA, tamanho: 13, peso: 600 });
      if (mostrar.bobina) bobina(g, e, caixa, sin(teta), dt);
      D.letra(g, estreito ? `1 volta em ${VOLTA} s na tela` : `Na tela, uma volta leva ${VOLTA} s. De verdade, são ${porExtenso(conta.nu)} por segundo.`, caixa.x + (caixa.w - 50) / 2, caixa.y + caixa.h - (estreito && !mostrar.lupa ? 30 : 6), { cor: D.SUAVE, tamanho: 12.5 });
      naTela = { ...naTela, ...e, m: ponta, topo };
      return R;
    }
    function porExtenso(valor) {
      const escolha3 = [[1e9, "bilhão", "bilhões"], [1e6, "milhão", "milhões"], [1e3, "mil", "mil"]].find(([fator]) => valor >= fator * 0.9995);
      if (!escolha3) return `${Unidades.paraCampo(valor, 3)} voltas`;
      const [fator, um, muitos] = escolha3;
      const quantos = Number((valor / fator).toPrecision(3));
      return `${Unidades.paraCampo(quantos)} ${quantos < 2 ? um : muitos}${fator > 1e3 ? " de" : ""} voltas`;
    }
    // A bobina, ao lado, só sente o que gira no plano.
    function bobina(g, { tela, R }, caixa, forca, dt) {
      if (!Ciclo.parado()) onda += dt * 2 * PI / VOLTA;
      const [bx, by] = tela(1.32, 0, 0);
      for (let k = 0; k < 4; k++) {
        g.strokeStyle = forca > 0.05 ? D.LARANJA : "#a06a52";
        g.lineWidth = 2.6;
        g.beginPath();
        g.ellipse(bx + k * 7, by, R * 0.07, R * 0.26, 0, 0, 2 * PI);
        g.stroke();
      }
      const de = bx + 34 + R * 0.05;
      const ate = min(caixa.x + caixa.w - (app.estreito() ? 44 : 70), de + 170);
      const largo = max(20, ate - de);
      const pontos = Array.from({ length: 61 }, (_, k) => {
        const t = k / 60;
        return [de + largo * t, by - R * 0.22 * forca * cos(onda - t * largo / 13)];
      });
      D.traco(g, pontos, forca > 0.02 ? D.LARANJA : D.CINZA, 2.2);
      D.letra(g, forca > 0.02 ? "sinal" : "sem sinal", app.estreito() ? bx + 8 : de + largo / 2, by + R * 0.26 + 16, { cor: D.SUAVE, tamanho: 12.5 });
    }

    // ---- A lupa
    function duzentos(g, { x, y, r }) {
      const lado = 16;
      const passo = 2 * r / (lado + 0.3);
      let k = 0;
      const lugares = [];
      for (let fila = 0; fila < lado; fila++) for (let coluna = 0; coluna < lado; coluna++) {
        const [dx, dy] = [coluna - (lado - 1) / 2, fila - (lado - 1) / 2];
        if (hypot(dx, dy) * passo <= r - passo * 0.4) lugares.push([x + dx * passo, y + dy * passo, Comum.sorteio(k++, 21)]);
      }
      // Os 200 do meio; metade para cada lado, em lugares sorteados.
      const usados = lugares.sort((a, b) => hypot(a[0] - x, a[1] - y) - hypot(b[0] - x, b[1] - y)).slice(0, 200).sort((a, b) => a[2] - b[2]);
      usados.forEach(([px, py], n) => {
        const parte = n / usados.length;
        if (meio()) Lupa.seta(g, px, py, passo * 0.82, parte < 0.5 ? PI / 2 : -PI / 2, parte < 0.5 ? D.LARANJA : D.AZUL, 2.2);
        else Lupa.seta(g, px, py, passo * 0.82, [PI / 2, 0, -PI / 2][Math.floor(parte * 3)], [D.LARANJA, D.CINZA, D.AZUL][Math.floor(parte * 3)], 2.2);
      });
    }
    function multidao(g, { x, y, r }) {
      const ouro = PI * (3 - sqrt(5));
      for (let k = 0; k < 2600; k++) {
        const [raio, a] = [r * sqrt((k + 0.5) / 2600), k * ouro];
        g.fillStyle = Comum.sorteio(k, 4) < 0.5 ? "rgb(255 155 113 / .22)" : "rgb(134 182 214 / .22)";
        g.fillRect(x + raio * cos(a) - 1.2, y + raio * sin(a) - 1.2, 2.4, 2.4);
      }
      const quantos = max(1, min(999, round(conta.mais)));
      const tamanho = limita(1.5 * r / sqrt(quantos), 9, 30);
      for (let k = 0; k < quantos; k++) {
        const [raio, a] = [(r - tamanho * 0.7) * sqrt((k + 0.5) / quantos), k * ouro + 0.4];
        Lupa.seta(g, x + raio * cos(a), y + raio * sin(a), tamanho, PI / 2, D.LARANJA, max(1.6, tamanho * 0.13));
      }
    }
    function desenhar(g, _w, _h, dt) {
      suave.comecar(dt);
      const estreito = app.estreito();
      const { caixa, lente } = Lupa.lugar(app, ler().mostrar.lupa, 50);
      naTela = {};
      cena(g, caixa, dt);
      naTela.termometro = Termometro.pintar(g, app, { x: caixa.x + caixa.w - (estreito ? 16 : 22), y: caixa.y + 60, h: caixa.h - (estreito ? 94 : 120), T: ler().T });
      if (lente) {
        const muitos = selo === "poucos" && meio();
        Lupa.mostrar(g, lente, () => (muitos ? multidao(g, lente) : duzentos(g, lente)), {
          legenda: muitos ? `de ${conta.nome}, ${aMais()} a mais para cima` : meio() ? "lupa: 200 núcleos, 100 para cada lado" : "lupa: spin 1, três níveis",
          nota: muitos ? "as setas fortes são só a diferença" : meio() ? "a diferença não aparece: é pequena demais" : "aqui, a conta de dois níveis não serve"
        });
      }
      return suave.mexendo || !Ciclo.parado();
    }

    // ---- Mouse, teclado e fichas
    const porT = (T, guardar) => app.trocar({ T }, { guardar });
    // Perto de 0°, 90° e 180°, o pulso encaixa.
    const encaixa = graus => {
      const certo = [0, 90, 180].find(alvo => abs(graus - alvo) < 4);
      return certo ?? round(limita(graus, 0, 180));
    };
    function sob(x, y, folga) {
      if (!naTela?.m) return null;
      const noTermometro = Termometro.sob(naTela.termometro, x, y, folga, porT);
      if (noTermometro) return noTermometro;
      const { m, topo, cx, cy, R } = naTela;
      // A ponta de M gira. Vale também a metade de fora da seta.
      const naSeta = [0.55, 0.7, 0.85, 1].some(parte => hypot(x - cx - (m[0] - cx) * parte, y - cy - (m[1] - cy) * parte) < 14 + folga);
      if (naSeta) return { id: "m", cursor: "ns-resize", mover(ax, ay) {
        const graus = atan2(abs(ax - cx), cy - ay) / GRAU;
        app.trocar({ pulso: encaixa(graus) }, { guardar: false });
      } };
      if (abs(x - topo[0]) < 14 + folga && y > topo[1] - 10 && y < cy + 1.12 * R) return { id: "campo" };
      return abs(x - topo[0] - 60) < 66 && abs(y - topo[1] - 6) < 14 + folga ? { id: "campo" } : null;
    }
    function alvos() {
      if (!naTela?.m) return [];
      const { cx, cy, R, topo } = naTela;
      const { pulso, B0, T } = ler();
      return [
        { id: "m", x: cx, y: cy - R * 0.5, rotulo: `Magnetização inclinada ${pulso}°. As setas para cima e para baixo mudam o pulso.`, setas(_dx, dy) { if (dy) app.trocar({ pulso: limita(pulso + 5 * dy, 0, 180) }); } },
        { id: "campo", x: topo[0], y: topo[1] + 6, rotulo: `Campo B₀ de ${u(B0, "T", 4)}` },
        Termometro.alvo(naTela.termometro, T, porT, () => app.abrirFicha("campo", true))
      ];
    }
    const DE_B0 = [["µT", 1e-6], ["mT", 1e-3], ["T", 1]];
    const doNucleo = () => [escolha("Núcleo", NUCLEOS.map(({ nome, spin }, n) => [n, `${nome}, spin ${spin === 0.5 ? "½" : spin}`]), ler().nucleo, n => app.trocar({ nucleo: Number(n) })), () => ler().nucleo];
    const doB0 = () => [campo("Campo B₀", DE_B0, [1e-6, 30], "de 1 µT a 30 T", ler().B0, B0 => app.trocar({ B0 })), () => Number(ler().B0.toPrecision(7))];
    const doH = () => [campo("Frequência do ¹H", "Hz", [GAMA_H * 1e-6, GAMA_H * 30], "de 42,6 Hz a 1277 MHz", conta.nuH, nu => app.trocar({ B0: limita(nu / GAMA_H, 1e-6, 30) })), () => Number(conta.nuH.toPrecision(7))];
    const doT = () => [campo("Temperatura", [["K", 1]], [1, 600], "de 1 a 600 K", ler().T, T => app.trocar({ T })), () => ler().T];
    function ficha(id, quadro) {
      if (id === "campo") return Comum.ficha(quadro, "Campo e temperatura", [doB0(), doH(), doT()]);
      return Comum.ficha(quadro, "Magnetização", [doNucleo(), [campo("Ângulo do pulso", [["°", 1]], [0, 180], "de 0° a 180°", ler().pulso, pulso => app.trocar({ pulso })), () => ler().pulso], [Ficha.criar("p", "", "Um pulso de rádio na frequência certa inclina M. Com 90°, ela gira toda no plano da bobina."), null]]);
    }

    // ---- Os controles embaixo do palco
    let controles = null;
    function tira() {
      if (controles) return controles;
      const caixa = Ficha.criar("div", "controles-de-baixo");
      const campos = [doB0(), doH(), doT()];
      const pulso = Comum.regua("Pulso", { menor: 0, maior: 180, passo: 1, valor: ler().pulso, texto: graus => `${graus}°`, aoMudar: graus => app.trocar({ pulso: graus }, { guardar: false }), aoSoltar: () => { app.guardar(); app.mostrar(); } });
      pulso.caixa.className = "em-pe";
      caixa.append(...campos.map(([cada]) => cada.caixa), pulso.caixa);
      controles = { caixa, atualizar() {
        for (const [cada, valor] of campos) cada.atualizar(valor());
        pulso.atualizar(ler().pulso);
      } };
      return controles;
    }

    // ---- O que a página diz
    const escuta = () => ler().pulso > 0 && ler().pulso < 180;
    const quais = () => [meio() && "poucos", escuta() && "bobina", !meio() && "spin1", "modelo", GAMA_NEGATIVO.includes(nucleo().nome) && "contrario"].filter(Boolean);
    const emCada = () => `${aMais()} em cada ${conta.nome.replace(/^1 /, "").replace(/ de núcleos$| núcleos$/, "")}`;
    const NOMES = { poucos: () => `Contam só ${emCada()}`, bobina: () => (ler().pulso === 90 ? "A bobina escuta este giro" : "A bobina escuta uma parte"), spin1: () => "Spin 1: três níveis", modelo: () => "O cone é um modelo", contrario: () => "Gira ao contrário" };
    const frases = {
      poucos: () => `O calor quase iguala os dois lados. De ${conta.nome}, sobram ${aMais()} para cima, e só eles dão sinal.`,
      bobina: () => (ler().pulso === 90 ? "É este giro que a bobina escuta. Veja em Indução e Indutância." : `Só a parte de M no plano dá sinal: ${n4(100 * sin(ler().pulso * GRAU), 3)}% do que daria com 90°.`),
      spin1: () => "O ²H tem três níveis de energia. A conta de dois níveis não serve para ele, e por isso a diferença não aparece.",
      modelo: () => "O cone é a figura clássica. Um spin de verdade segue a mecânica quântica, mas a soma de muitos, M, gira mesmo assim.",
      contrario: () => `O ${nucleo().nome} tem razão giromagnética negativa: gira para o lado oposto ao do ¹H.`
    };
    function cartoes() {
      const { B0, T, pulso } = ler();
      const { nome, xi } = nucleo();
      const { nu, dif, nuH } = conta;
      return [
        ["A frequência do giro", `${linha(`ν = ${fracao("|γ|<i>B</i>₀", "2π")}`)}<p>Para o ¹H, |γ|/2π = 42,577 MHz/T. Em ${u(B0, "T", 6)}, dá <b>${hz(nuH, 6)}</b>.</p>${xi === 100 ? "" : `<p>O ${nome} gira a ${n4(xi, 6)}% da frequência do ¹H, a razão Ξ da IUPAC:</p>${linha(`ν = ${n4(xi / 100, 6)} · ${hz(nuH, 6)} = <b>${hz(nu, 6)}</b>`)}`}`, true],
        dif === null ? ["A diferença de população", "<p>A conta de dois níveis vale para spin ½. O ²H tem spin 1, com três níveis, e a página não mostra a diferença para ele.</p>", true]
          : ["Quão poucos contam", `<p>Os dois lados diferem em energia por <i>h</i>ν = ${n4(HP * nu)} J. O calor, <i>k</i><sub>B</sub><i>T</i> = ${n4(KB * T)} J, é ${KB * T > HP * nu ? `${Lupa.vezes(KB * T / (HP * nu))} maior` : "menor"}:</p>${linha(`${fracao("<i>N</i><sub>cima</sub> − <i>N</i><sub>baixo</sub>", "<i>N</i>")} = tanh ${fracao("<i>h</i>ν", "2<i>k</i><sub>B</sub><i>T</i>")} = <b>${n4(dif, 6)}</b>`)}<p>De ${conta.nome}, são ${aMais()} a mais para cima. O sinal cresce com o campo e com o frio.</p>`, true],
        ["O pulso", `<p>O pulso inclinou M em ${n4(pulso, 3).replace(/,0+$/, "")}°. A parte no plano, a que a bobina escuta, é ${linha(`sen ${n4(pulso, 3).replace(/,0+$/, "")}° = <b>${n4(abs(sin(pulso * GRAU)) < 1e-12 ? 0 : sin(pulso * GRAU))}</b>`)}</p><p>${escuta() ? "É este giro que a bobina escuta. Veja em Indução e Indutância." : "M está ao longo de B₀: não há giro para escutar. Leve o pulso a 90°."} A volta de M ao equilíbrio (T₁ e T₂) não entra aqui.</p>`, true],
        ["O que o cone quer dizer", `<p>É a figura clássica: um momento que não se alinha de todo, e gira em volta de B₀. O ângulo do cone vem de cos θ = ${fracao("<i>I</i>", "√(<i>I</i>(<i>I</i> + 1))")}: ${n4(conta.cone / GRAU, 3)}° para spin ${nucleo().spin === 0.5 ? "½" : "1"}. É um modelo: o spin de verdade não tem uma direção definida.</p>`]
      ];
    }
    const letras = texto => `<text x="17" y="17.5" style="font-size:13px">${texto}</text>`;
    const interruptor = (id, nome, tecla, figura) => ({ id, nome, tecla, figura, ligada: ler().mostrar[id], clicar: () => app.trocar({ mostrar: { ...ler().mostrar, [id]: !ler().mostrar[id] } }) });
    const deGraus = (graus, tecla, figura) => ({ id: `p${graus}`, nome: `Pulso de ${graus}°`, tecla, figura, ligada: ler().pulso === graus, clicar: () => app.trocar({ pulso: graus }) });
    return {
      mudou, desenhar, sob, alvos, ficha, tira,
      caixas: () => [
        ["Núcleo", NUCLEOS.map(({ nome }, n) => ({ id: `n${n}`, nome, tecla: String(n + 1), figura: letras(nome), ligada: ler().nucleo === n, clicar: () => app.trocar({ nucleo: n }) }))],
        ["Pulso", [deGraus(0, "Q", '<path d="M17 23V4M12 9l5-5 5 5"/>'), deGraus(90, "W", '<path d="M5 13h23M23 8l5 5-5 5"/>'), deGraus(180, "E", '<path d="M17 3v19M12 17l5 5 5-5"/>')]],
        ["Mostrar", [
          interruptor("lupa", "Lupa", "L", '<circle cx="15" cy="11" r="7"/><path d="M20 16l7 7"/>'),
          { id: "poucos", nome: meio() ? "Trocar a escala da lupa" : "Trocar a escala da lupa: só para spin ½", tecla: "M", figura: letras("10⁶"), ligada: selo === "poucos", presa: !meio(), clicar() {
            selo = selo === "poucos" ? null : "poucos";
            app.mostrar();
          } },
          interruptor("cone", "Cone de um núcleo", "C", '<ellipse cx="17" cy="6" rx="11" ry="3.6"/><path d="M6 7l11 17L28 7"/>'),
          interruptor("bobina", "Bobina", "B", '<path d="M4 13h3c0-12 7-12 7 0s-4 8-4 0c0-12 8-12 8 0s-4 8-4 0c0-12 9-12 9 0h7"/>')
        ]]
      ],
      existe: id => ["m", "campo"].includes(id),
      abrir() { suave.esquecer(); },
      selos: () => quais().map(id => ({ id, texto: NOMES[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => `ν = ${hz(conta.nu)}`,
      frase: () => (selo ? frases[selo]() : ""),
      dica: () => (escuta() ? "Arraste a ponta de M para mudar o pulso." : ler().pulso ? "O pulso virou M por inteiro. Arraste a ponta dela de volta." : "Arraste a ponta de M para baixo: é o que o pulso de rádio faz."),
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => `O campo B₀, um núcleo que gira em um cone, a magnetização inclinada ${ler().pulso}° e uma lupa com os spins.`,
      lista: () => [`${nucleo().nome} em ${u(ler().B0, "T", 4)}: gira a ${hz(conta.nu)}`, conta.dif === null ? "Spin 1: sem a conta de dois níveis" : `De ${conta.nome}, ${aMais()} a mais para cima`, `Pulso de ${ler().pulso}°`],
      planilha: () => ["rmn.csv", [["núcleo", "B₀ (T)", "ν (Hz)", "T (K)", "diferença de população"], ...NUCLEOS.map(cada => {
        const nu = Calculo.larmor(cada, ler().B0);
        return [cada.nome, ler().B0, nu, ler().T, cada.spin === 0.5 ? Calculo.diferenca(nu, ler().T) : "só para spin ½"];
      })]],
      exemplo(caso) { selo = caso.selo ?? null; }
    };
  }
  return { inicial, serve, montar };
})();

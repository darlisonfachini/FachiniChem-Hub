// Modo 3: a histerese. O gráfico à esquerda, desenhado pela caneta, e os 400 domínios na lupa.
const ModoHisterese = (() => {
  const D = Desenho;
  const { u, n4, campo, escolha, limita, entre, fracao, linha } = Comum;
  const { MU0 } = Calculo;
  const { MATERIAIS } = Dominios;
  const { abs, max, min, sign } = Math;
  const FIM = 3; // o campo vai até 3 H_c
  const doMaterial = ({ Br, Hc, Ms }) => ({ Br, Hc, Ms });
  const inicial = () => ({ material: "ferro", dados: doMaterial(MATERIAIS.ferro), H: 0, dominios: Dominios.desmagnetizado(), eixo: "B", f: 60, mostrar: { lupa: true, curva: true } });
  const serve = e => MATERIAIS[e.material] && e.dados && entre(e.dados.Br, 0.01, 3) && entre(e.dados.Hc, 0.1, 1e7) && entre(e.dados.Ms, e.dados.Br / MU0 * (1 - 1e-9), 1e7) && entre(e.H, -3.001 * e.dados.Hc, 3.001 * e.dados.Hc) &&
    typeof e.dominios === "string" && /^[+-]{400}$/.test(e.dominios) && ["B", "M"].includes(e.eixo) && entre(e.f, 0, 1e6) && typeof e.mostrar?.lupa === "boolean" && typeof e.mostrar?.curva === "boolean";
  const kA = valor => u(valor, "A/m", 3);
  const calorDe = valor => u(valor, "J/m³", 3);

  function montar(app, ler) {
    const caneta = Caneta.criar();
    const lupa = Lupa.criarDominios();
    let selo = "fica";
    let base = null; // o último estado que já está na caneta
    let laco = null;
    let marca = "";
    let naTela = null; // { X, Y, area }
    let peca = [0, 0];
    let desdeOUltimo = 0;
    const agora = () => ({ H: caneta.H, estado: caneta.estado, B: Dominios.inducao(caneta.estado, caneta.H, ler().dados), M: Dominios.magnetizacao(caneta.estado, caneta.H, ler().dados) });
    const valorDe = ({ M, B }) => (ler().eixo === "B" ? B : M);

    function mudou() {
      const { dados, H, dominios, material } = ler();
      if (!base || base.H !== H || base.dominios !== dominios || base.material !== material) {
        caneta.por({ dados, H, estado: dominios });
      } else if (base.dados !== dados) caneta.escalar(dados);
      base = { H, dominios, dados, material };
      const nova = JSON.stringify(dados);
      if (nova === marca) return;
      marca = nova;
      laco = { ...Dominios.curvas(dados), medido: Dominios.coercitivoMedido(dados), calor: Dominios.calorDoCiclo(dados), menor: Dominios.calorDoLaco(dados, 1) };
      if (selo && !quais().includes(selo)) selo = null;
    }
    // Leva o que a caneta fez para o estado que a página guarda.
    function firmar(guardar = true) {
      base = { H: caneta.H, dominios: caneta.estado, dados: ler().dados, material: ler().material };
      app.trocar({ H: caneta.H, dominios: caneta.estado }, { guardar });
    }
    // guardar: o filme que abre um exemplo não vira um passo do desfazer.
    function filmar(pernas, duracao, guardar = true) {
      if (caneta.filmando) firmar(false);
      caneta.filmar(pernas, duracao, () => setTimeout(() => { if (app.modo === "histerese" && !caneta.filmando) firmar(guardar); }));
      app.mostrar();
    }
    const ciclo = () => filmar([FIM, -FIM, FIM, 0], 6);
    const desmagnetizar = () => {
      const comeco = max(2, abs(caneta.H) / ler().dados.Hc);
      filmar(Dominios.encolhendo(1, comeco), 8);
    };
    const menor = () => filmar([1, -1, 1, -1, 1], 6);
    function moverPara(H) {
      caneta.parar();
      caneta.ir(limita(H, -FIM * ler().dados.Hc, FIM * ler().dados.Hc));
      app.mostrarNumero();
      controles?.atualizar();
      app.pedir();
    }

    // ---- Desenho
    function eixos(g, area) {
      const { Hc } = ler().dados;
      const alto = 1.06 * valorDe(laco.desce[0]);
      const [largo, unidadeY] = [3.08 * Hc, ler().eixo === "B" ? "T" : "A/m"];
      const { x, y, w, h } = area;
      const X = H => x + w * (H / largo + 1) / 2;
      const Y = valor => y + h * (1 - valor / alto) / 2;
      const [px, fx] = Grafico.prefixo(largo);
      const [py, fy] = Grafico.prefixo(alto);
      const escrito = (valor, fator) => Unidades.paraCampo(valor / fator, 4);
      for (const valor of Grafico.marcas(-largo, largo, w < 330 ? 4 : 6)) {
        const zero = abs(valor) < 1e-9 * largo;
        D.traco(g, [[X(valor), y], [X(valor), y + h]], zero ? "rgb(241 240 238 / .38)" : "rgb(241 240 238 / .1)", 1);
      }
      for (const valor of Grafico.marcas(-alto, alto, 7)) {
        const zero = abs(valor) < 1e-9 * alto;
        D.traco(g, [[x, Y(valor)], [x + w, Y(valor)]], zero ? "rgb(241 240 238 / .38)" : "rgb(241 240 238 / .1)", 1);
      }
      naTela = { X, Y, area };
      return () => {
        for (const valor of Grafico.marcas(-largo, largo, w < 330 ? 4 : 6)) if (abs(valor) > 1e-9 * largo) D.letra(g, escrito(valor, fx), X(valor), Y(0) + 14, { cor: D.SUAVE, tamanho: 12 });
        for (const valor of Grafico.marcas(-alto, alto, 7)) if (abs(valor) > 1e-9 * alto) D.letra(g, escrito(valor, fy), X(0) - 8, Y(valor), { cor: D.SUAVE, tamanho: 12, lado: "right" });
        D.letra(g, `${ler().eixo} (${py}${unidadeY})`, X(0) + 8, y - 8, { cor: D.SUAVE, tamanho: 13, lado: "left" });
        D.letra(g, `H (${px}A/m)`, x + w, Y(0) + 31, { cor: D.SUAVE, tamanho: 13, lado: "right" });
      };
    }
    const pontoDe = p => [naTela.X(p.H), naTela.Y(valorDe(p))];
    const doTraco = ({ H, media }) => {
      const M = Dominios.deMedia(media, H, ler().dados);
      return pontoDe({ H, M, B: MU0 * (H + M) });
    };
    function grafico(g, caixa) {
      const estreito = app.estreito();
      const area = { x: caixa.x + 6, y: caixa.y + 26, w: caixa.w - 12, h: caixa.h - (estreito ? 30 : 56) };
      const numeros = eixos(g, area);
      const { X, Y } = naTela;
      if (ler().mostrar.curva) {
        const volta = [...laco.desce, ...laco.sobe].map(pontoDe);
        g.fillStyle = `rgb(255 155 113 / ${selo === "calor" ? 0.34 : 0.14})`;
        g.beginPath();
        for (const [x, y] of volta) g.lineTo(x, y);
        g.fill();
        D.traco(g, laco.primeira.map(pontoDe), D.SUAVE, 1.8, [6, 6]);
        D.traco(g, volta, "#c9805f", 2);
      }
      caneta.pintar(g, doTraco);
      numeros();
      if (ler().mostrar.curva) rotulos(g, estreito);
      if (selo === "memoria") {
        // O mesmo H, dois valores: depende de onde o material veio.
        const H = caneta.H;
        const nos = [laco.desce, laco.sobe].map(ramo => ramo.reduce((a, b) => (abs(b.H - H) < abs(a.H - H) ? b : a)));
        D.traco(g, [[X(H), Y(valorDe(nos[0]))], [X(H), Y(valorDe(nos[1]))]], D.BRANCO, 1.5, [3, 5]);
        for (const no of nos) D.disco(g, ...pontoDe(no), 5, D.BRANCO);
      }
      const { H, M, B } = agora();
      D.anel(g, ...pontoDe({ H, M, B }), app.sobre === "ponto" || app.escolhida === "ponto" ? 13 : 11, D.LARANJA, 4, D.FUNDO);
      if (!estreito) D.letra(g, area.w > 470 ? "Forma ilustrativa: 400 domínios que viram, cada um no seu campo." : "Forma ilustrativa: 400 domínios.", area.x + area.w / 2, area.y + area.h + 18, { cor: D.SUAVE, tamanho: 12.5 });
    }
    function rotulos(g, estreito) {
      const { X, Y } = naTela;
      const { Br, Hc } = ler().dados;
      const fica = valorDe({ B: Br, M: Br / MU0 });
      const forte = selo === "fica";
      D.disco(g, X(0), Y(fica), forte ? 6 : 4.5, D.BRANCO);
      D.letra(g, `${ler().eixo}r: o que fica`, X(0) + 12, Y(fica) + 18, { lado: "left", tamanho: 13.5, peso: forte ? 700 : 500 });
      const zera = { H: -laco.medido, M: 0, B: -MU0 * laco.medido };
      const [zx, zy] = pontoDe(zera);
      D.disco(g, zx, zy, 4.5, D.BRANCO);
      D.letra(g, estreito ? "Hc" : "Hc: o que apaga", zx - 14, zy - 20, { lado: "right", tamanho: 13.5 });
      if (!estreito) {
        const meio = laco.primeira[Math.round(laco.primeira.length * 0.52)];
        const [px, py] = pontoDe(meio);
        D.letra(g, "primeira vez", px + 16, py + 6, { lado: "left", cor: D.SUAVE, tamanho: 12.5 });
      }
      D.letra(g, "calor por ciclo", X(0) + 6, Y(-0.52 * fica), { lado: "left", cor: D.LARANJA, tamanho: 12.5, peso: selo === "calor" ? 700 : 500 });
    }
    // A amostra: uma barra dentro de uma bobina. As letras dos polos seguem M.
    function amostra(g, lente) {
      const { area } = naTela;
      const estreito = app.estreito();
      const [x, y] = [area.x + area.w - (estreito ? 30 : 44), area.y + area.h - (estreito ? 34 : 52)];
      peca = [x, y];
      const [a, b] = estreito ? [9, 25] : [13, 36];
      const parte = agora().M / ler().dados.Ms;
      const cor = parte >= 0 ? "255 155 113" : "134 182 214";
      g.fillStyle = D.FUNDO;
      g.fillRect(x - a - 8, y - b - 4, 2 * a + 16, 2 * b + 8);
      g.fillStyle = `rgb(${cor} / ${0.12 + 0.6 * abs(parte)})`;
      g.fillRect(x - a, y - b, 2 * a, 2 * b);
      g.strokeStyle = app.sobre === "material" || app.escolhida === "material" ? D.LARANJA : D.SUAVE;
      g.lineWidth = 1.6;
      g.strokeRect(x - a, y - b, 2 * a, 2 * b);
      for (let k = -2; k <= 2; k++) D.traco(g, [[x - a - 5, y + k * b / 4 + 3], [x + a + 5, y + k * b / 4 - 3]], "#d98a68", 2.4);
      if (abs(parte) > 0.02) for (const lado of [-1, 1]) D.letra(g, (lado < 0) === (parte > 0) ? "N" : "S", x, y + lado * (b - 8), { tamanho: estreito ? 10 : 12, peso: 700 });
      return estreito ? null : [x + a + 5, y];
    }
    function desenhar(g, _largura, _h, dt) {
      const filmava = caneta.filmando;
      const anda = caneta.andar(dt);
      if (filmava) {
        app.mostrarNumero();
        controles?.atualizar();
        desdeOUltimo += dt;
        if (desdeOUltimo > 0.25) {
          desdeOUltimo = 0;
          setTimeout(app.mostrar);
        }
        app.mostrarAlvos();
      }
      const { caixa, lente } = Lupa.lugar(app, ler().mostrar.lupa);
      grafico(g, caixa);
      const ligar = amostra(g, lente);
      let mexe = false;
      if (lente) Lupa.mostrar(g, lente, () => { mexe = lupa.pintar(g, lente, caneta.estado, dt); }, { legenda: `lupa: os domínios quando H chega a ${kA(caneta.H)}`, ligar });
      return anda || mexe;
    }

    // ---- Mouse, teclado e fichas
    // A bolinha só anda por onde o material pode passar: subindo ou baixando H a partir daqui. Destes lugares, ela vai ao
    // mais perto do mouse. A altura pesa menos, para um arraste só para o lado também percorrer o laço todo.
    const PESO = 0.35;
    const TREMOR = 3; // px que voltar atrás precisa ganhar: sem isto, a mão trêmula sairia do laço
    let sentido = 0;
    function seguir(x, y) {
      const { dados } = ler();
      const longe = p => {
        const [px, py] = doTraco(p);
        return Math.hypot(px - x, PESO * (py - y));
      };
      let melhor = null;
      for (const lado of [1, -1]) {
        const custo = sentido && lado !== sentido ? TREMOR : 0;
        for (const p of Dominios.caminho(caneta.estado, caneta.H, lado * FIM * dados.Hc, dados)) {
          const valor = longe(p) + (p.H === caneta.H ? 0 : custo);
          if (!melhor || valor < melhor.valor) melhor = { valor, H: p.H };
        }
      }
      if (melhor.H === caneta.H) return;
      sentido = sign(melhor.H - caneta.H);
      moverPara(melhor.H);
    }
    const arrastar = () => ({
      id: "ponto", cursor: "grab",
      // O filme para quando a bolinha é pega: ela não foge da mão.
      pegar() {
        sentido = 0;
        if (!caneta.filmando) return;
        caneta.parar();
        firmar(false);
      },
      mover: seguir,
      soltar() { firmar(false); }
    });
    function sob(x, y, folga) {
      if (!naTela) return null;
      const [px, py] = pontoDe(agora());
      if (Math.hypot(x - px, y - py) < 24 + folga) return arrastar();
      if (abs(x - peca[0]) < 24 + folga / 2 && abs(y - peca[1]) < 42 + folga / 2) return { id: "material" };
      return null;
    }
    function alvos() {
      if (!naTela) return [];
      const [x, y] = pontoDe(agora());
      return [
        { id: "ponto", x, y, rotulo: `Caneta: H = ${kA(caneta.H)}. As setas para os lados mudam H.`, setas(dx) {
          if (!dx) return;
          moverPara(caneta.H + dx * 0.05 * ler().dados.Hc);
          firmar();
        } },
        { id: "material", x: peca[0], y: peca[1], rotulo: `Amostra de ${MATERIAIS[ler().material].nome}` }
      ];
    }
    const trocarDados = extra => {
      const dados = { ...ler().dados, ...extra };
      const minimo = dados.Br / MU0;
      if (dados.Ms < minimo) {
        dados.Ms = Number((minimo * 1.0001).toPrecision(6));
        setTimeout(() => app.avisar("M de saturação subiu: não pode ser menor que Br/μ₀."));
      }
      const razao = dados.Hc / ler().dados.Hc;
      if (caneta.filmando) firmar(false);
      const H = caneta.H * razao;
      caneta.parar();
      caneta.escalar(dados);
      base = { H, dominios: caneta.estado, dados, material: ler().material };
      app.trocar({ dados, H, dominios: caneta.estado });
    };
    const paraH = [["A/m", 1], ["kA/m", 1e3], ["MA/m", 1e6]];
    function ficha(id, quadro) {
      if (id === "ponto") {
        const { Hc } = ler().dados;
        return Comum.ficha(quadro, "Caneta", [
          [campo("Campo H", paraH, [-FIM * Hc, FIM * Hc], `de ${kA(-FIM * Hc)} a ${kA(FIM * Hc)}`, caneta.H, valor => { moverPara(valor); firmar(); }), () => Number(caneta.H.toPrecision(6))],
          [escolha("Eixo vertical", [["B", "B, o campo total"], ["M", "M, só o material"]], ler().eixo, eixo => app.trocar({ eixo })), () => ler().eixo],
          [Ficha.criar("p", "", "O campo vai em linha reta até o valor novo. Os domínios viram no caminho."), null]
        ]);
      }
      const { dados } = ler();
      return Comum.ficha(quadro, () => MATERIAIS[ler().material].nome, [
        [campo("Br, o que fica", "T", [0.01, 3], "de 0,01 a 3 T", dados.Br, Br => trocarDados({ Br })), () => ler().dados.Br],
        [campo("Hc, o que apaga", paraH, [0.1, 1e7], "de 0,1 A/m a 10 MA/m", dados.Hc, Hc => trocarDados({ Hc })), () => ler().dados.Hc],
        [campo("M de saturação", paraH, [8000, 1e7], "de 8 kA/m a 10 MA/m, e pelo menos Br/μ₀", dados.Ms, Ms => trocarDados({ Ms })), () => ler().dados.Ms],
        [campo("Ciclos por segundo", "Hz", [0, 1e6], "de 0 a 1 MHz", ler().f, f => app.trocar({ f })), () => ler().f],
        [Ficha.criar("p", "", "Ordens de grandeza de materiais comuns. Mude à vontade."), null]
      ]);
    }

    // ---- Os controles embaixo do palco
    let controles = null;
    function tira() {
      if (controles) return controles;
      const caixa = Ficha.criar("div", "controles");
      const dizer = parte => `${kA(parte * ler().dados.Hc)}`;
      const regua = Comum.regua("Campo H", { menor: -FIM, maior: FIM, valor: 0, texto: dizer, aoMudar: parte => moverPara(parte * ler().dados.Hc), aoSoltar: () => firmar() });
      regua.caixa.classList.add("larga");
      const eixo = Comum.interruptor([["B", "B contra H"], ["M", "M contra H"]], valor => app.trocar({ eixo: valor }), "Eixo vertical");
      caixa.append(regua.caixa, eixo.caixa);
      controles = { caixa, atualizar() {
        regua.atualizar(caneta.H / ler().dados.Hc);
        eixo.atualizar(ler().eixo);
      } };
      return controles;
    }

    // ---- O que a página diz
    const tipo = () => (ler().dados.Hc > 1e4 ? "ima" : ler().dados.Hc < 1e3 ? "trafo" : "meio");
    const quais = () => ["fica", tipo(), "calor", "memoria"];
    const NOMES = {
      fica: () => `O que fica: ${u(ler().dados.Br, "T", 3)}`, ima: () => "Ímã permanente", trafo: () => "Bom para transformador", meio: () => "Nem ímã, nem transformador",
      calor: () => `Calor por ciclo: ${calorDe(laco.calor)}`, memoria: () => "Guarda a memória"
    };
    const frases = {
      fica: () => `Sem campo, sobram ${u(ler().dados.Br, "T", 3)}: os domínios não voltam sozinhos. Arraste o ponto para ver.`,
      ima: () => `É preciso um campo contrário de ${kA(laco.medido)} para apagar este ímã. Por isso ele dura.`,
      trafo: () => `Basta ${kA(laco.medido)} para virar o material, e cada ciclo gasta pouco: ${calorDe(laco.calor)}.`,
      meio: () => "Apaga fácil demais para um bom ímã, e gasta calor demais para um transformador.",
      calor: () => `A área pintada é o calor de um ciclo: ${calorDe(laco.calor)}. A ${u(ler().f, "Hz", 3)}, são ${u(laco.calor * ler().f, "W/m³", 3)}.`,
      memoria: () => "O mesmo H dá dois valores: um para quem vem de cima, outro para quem vem de baixo. O material lembra o caminho."
    };
    function cartoes() {
      const { dados: { Br, Hc, Ms }, f, material } = ler();
      const { H, B, M, estado } = agora();
      const cima = [...estado].filter(sinal => sinal === "+").length;
      const uso = {
        ima: `<p>H<sub>c</sub> passa de 10 kA/m. O material resiste a ser apagado: serve para <b>ímã permanente</b>, de motor, alto-falante ou porta de geladeira.</p>`,
        trafo: `<p>H<sub>c</sub> fica abaixo de 1 kA/m. O laço é estreito, e cada ida e volta gasta pouco: serve para <b>núcleo de transformador</b>, que vira 120 vezes por segundo na rede de 60 Hz.</p>`,
        meio: `<p>H<sub>c</sub> fica entre 1 e 10 kA/m. É pouco para um bom ímã e muito para um transformador. Aços assim já serviram de agulha de bússola.</p>`
      };
      return [
        ["B<sub>r</sub>: o que fica", `<p>Depois de um campo forte, H volta a zero, e os domínios continuam virados:</p>${linha(`<i>B</i><sub>r</sub> = μ₀<i>M</i><sub>r</sub> = <b>${u(Br, "T")}</b>, <i>M</i><sub>r</sub> = ${fracao(u(Br, "T"), "μ₀")} = <b>${u(Br / MU0, "A/m")}</b>`)}<p>É ${n4(100 * Br / (MU0 * Ms), 3)}% da saturação, <i>M</i><sub>s</sub> = ${u(Ms, "A/m")}.</p>`, true],
        ["H<sub>c</sub>: o que apaga", `<p>É o campo contrário que zera M. No modelo, cada domínio vira perto de ${u(Hc, "A/m")}. Medido na curva:</p>${linha(`<i>H</i><sub>c</sub> medido = <b>${kA(laco.medido)}</b> = ${n4(laco.medido / Hc, 3)} <i>H</i><sub>c</sub> do modelo`)}<p>São próximos, mas não iguais: uma parte de M acompanha o campo sem travar, e ajuda a apagar.</p>`, true],
        ["O calor de um ciclo", `<p>Cada domínio que vira solta calor. Em um ciclo inteiro, a soma é a área do laço:</p>${linha(`<i>W</i> = 4<i>B</i><sub>r</sub><i>H</i><sub>c</sub> = 4 · ${u(Br, "T")} · ${u(Hc, "A/m")} = <b>${u(laco.calor, "J/m³")}</b>`)}${linha(`<i>P</i> = <i>f</i><i>W</i> = ${u(f, "Hz")} · ${u(laco.calor, "J/m³")} = <b>${u(f * laco.calor, "W/m³")}</b>`)}<p>Um laço menor, só até ±<i>H</i><sub>c</sub>, gasta ${u(laco.menor, "J/m³")}.</p>`, true],
        ["Para que serve", uso[tipo()]],
        ["Onde a caneta está", `${linha(`<i>M</i> = ${fracao("<i>B</i><sub>r</sub>", "μ₀")} · média + parte que acompanha = <b>${u(M, "A/m")}</b>`)}${linha(`<i>B</i> = μ₀(<i>H</i> + <i>M</i>) = μ₀(${u(H, "A/m")} ${M < 0 ? "−" : "+"} ${u(abs(M), "A/m")}) = <b>${u(B, "T")}</b>`)}<p>${cima} domínios de ${MATERIAIS[material].nome.toLowerCase().replace("(ndfeb)", "(NdFeB)")} apontam para cima, e ${400 - cima}, para baixo.</p>`]
      ];
    }
    const escolher = id => {
      caneta.parar();
      app.trocar({ material: id, dados: doMaterial(MATERIAIS[id]), H: 0, dominios: Dominios.desmagnetizado() });
      ciclo();
    };
    const letras = (texto, tamanho = 13) => `<text x="17" y="${13 + tamanho * 0.36}" style="font-size:${tamanho}px">${texto}</text>`;
    const interruptor = (id, nome, tecla, figura) => ({ id, nome, tecla, figura, ligada: ler().mostrar[id], clicar: () => app.trocar({ mostrar: { ...ler().mostrar, [id]: !ler().mostrar[id] } }) });
    return {
      mudou, desenhar, sob, alvos, ficha, tira,
      caixas: () => [
        ["Material", Object.entries(MATERIAIS).map(([id, { nome, sigla }], n) => ({ id, nome, tecla: String(n + 1), figura: letras(sigla, sigla.length > 3 ? 10 : 12.5), ligada: ler().material === id, clicar: () => escolher(id) }))],
        ["Mostrar", [
          interruptor("lupa", "Lupa", "L", '<circle cx="15" cy="11" r="7"/><path d="M20 16l7 7"/>'),
          interruptor("curva", "Ciclo, área e primeira vez", "C", '<path d="M5 22c9 0 9-3 11-9s3-9 13-9M5 22c12 0 13-3 14-9s2-9 10-9"/>')
        ]],
        ["Ciclo", [
          { id: "completo", nome: "Ciclo completo", tecla: "G", figura: '<path d="M10 19c-8-4-5-13 7-13s14 13 2 14h-9M14 16l-4 4 4 4"/>', clicar: ciclo },
          { id: "espiral", nome: "Desmagnetizar", tecla: "D", figura: '<path d="M17 13c2 0 2 3-1 3-5 0-5-7 2-7 8 0 8 10-2 10-13 0-12-15 2-15"/>', clicar: desmagnetizar },
          { id: "menor", nome: "Laço menor", tecla: "M", figura: '<path d="M4 23c9 0 9-3 11-10s3-10 15-10" opacity=".45"/><ellipse cx="17" cy="13" rx="7" ry="3.6" transform="rotate(-52 17 13)"/>', clicar: menor }
        ]]
      ],
      existe: id => ["ponto", "material"].includes(id),
      chaveDaFicha: id => (id === "ponto" ? ler().dados.Hc : ""),
      espacoTecla: ciclo,
      abrir() { lupa.esquecer(); },
      fechar() {
        if (!caneta.filmando) return;
        caneta.parar();
        base = { H: caneta.H, dominios: caneta.estado, dados: ler().dados, material: ler().material };
        app.estado = { ...app.estado, histerese: { ...ler(), H: caneta.H, dominios: caneta.estado } };
      },
      selos: () => [
        ...quais().map(id => ({ id, texto: NOMES[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
        { id: "desmagnetizar", texto: "Desmagnetizar", ligado: false, clicar: desmagnetizar }
      ],
      numero() {
        const { H } = agora();
        const redondo = limita(valorDe(agora()), -1e9, 1e9);
        const certo = abs(redondo) < 5e-4 * abs(valorDe(laco.desce[0])) ? 0 : redondo;
        return `${ler().eixo} = ${u(certo, ler().eixo === "B" ? "T" : "A/m", 3)} em H = ${kA(abs(H) < 1e-6 * ler().dados.Hc ? 0 : H)}`;
      },
      frase: () => (selo ? frases[selo]() : ""),
      dica: () => "Arraste o ponto. As setas da lupa viram em bandos, e não voltam sozinhas.",
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => `Gráfico do ciclo de histerese de ${MATERIAIS[ler().material].nome}, com uma caneta, e uma lupa com 400 domínios. Espaço faz um ciclo.`,
      lista() {
        const { H, B, M, estado } = agora();
        return [`${MATERIAIS[ler().material].nome}: Br de ${u(ler().dados.Br, "T", 3)} e Hc de ${kA(ler().dados.Hc)}`, `Caneta: H = ${kA(H)}, B = ${u(B, "T", 3)}, M = ${kA(M)}`, `Lupa: ${[...estado].filter(sinal => sinal === "+").length} domínios para cima, de 400`];
      },
      planilha: () => ["histerese.csv", [["ramo", "H (A/m)", "M (A/m)", "B (T)"], ...[["descida", laco.desce], ["subida", laco.sobe], ["primeira vez", laco.primeira]].flatMap(([nome, ramo]) => ramo.map(({ H, M, B }) => [nome, H, M, B]))]],
      exemplo(caso) {
        selo = caso.selo ?? null;
        // Espera a página ficar pronta, para o filme não começar antes dela.
        const filme = caso.filme;
        if (filme) setTimeout(() => { if (app.modo === "histerese" && !caneta.filmando && ler().material === (caso.estado?.material || "ferro")) filmar(filme === "desmagnetizar" ? Dominios.encolhendo(1, 3) : filme, caso.duracao || 7, false); });
      }
    };
  }
  return { inicial, serve, montar };
})();

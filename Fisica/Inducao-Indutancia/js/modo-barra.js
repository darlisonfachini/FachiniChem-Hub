// Experimento 2: a barra que corre em trilhos. No palco, a largura dos trilhos vale 1,6, e o caminho todo cabe na tela.
const ModoBarra = (() => {
  const D = Desenho;
  const { u, n4, metros, campo, escolha, limita, entre, limpo, fracao, linha, tabela } = Comum;
  const { velocidade } = Experimentos;
  const { PI, abs, sign, max, min } = Math;
  const [LARGO, CAMINHO, COMECO] = [0.8, 4.4, -1.6]; // meia largura; quanto a barra anda na tela; onde ela começa
  const inicial = () => ({ B: 0.5, L: 0.2, R: 0.1, m: 0.05, F: 0.2, v0: 3, jeito: "puxada", mostrar: { linhas: true, lenz: true, area: true } });
  const serve = e => entre(e.B, -20, 20) && entre(e.L, 0.999e-3, 100.1) && entre(e.R, 1e-6, 1e6) && entre(e.m, 1e-6, 1e4) && entre(e.F, 0, 1e6) && entre(e.v0, 0, 1000)
    && ["constante", "puxada", "empurrao"].includes(e.jeito) && Boolean(e.mostrar);

  function montar(app, ler) {
    const palco = Palco3D.montar(app);
    const { camera } = palco;
    let selo = null;
    let marca = "";
    let marcaFixos = "";
    let falta = true;
    let fase = 0;
    const abertaNoComeco = () => 0.6 * ler().L; // o trecho de trilho que já existe atrás da barra

    function duracao() {
      const { B, L, m, v0, jeito } = ler();
      const { tau } = Calculo.limites(ler());
      const normal = Number.isFinite(tau) ? { constante: 3, puxada: 5, empurrao: 6 }[jeito] * tau : 0;
      if (B && L && normal > 0 && jeito !== "constante") return limita(normal, 1e-6, 1e6);
      // Sem freio, ou com a velocidade fixa, basta a barra andar oito larguras.
      if (jeito === "puxada") return ler().F ? limita(Math.sqrt(16 * L * m / ler().F), 1e-6, 1e6) : 1;
      return v0 ? limita(8 * L / v0, 1e-6, 1e6) : 1;
    }
    function andar(_dt, t) {
      const corrida = Calculo.corridaDaBarra(ler(), ler().jeito, t);
      const { tensao, corrente, forca } = Calculo.barra(ler(), corrida.v);
      return { ...corrida, fi: ler().B * ler().L * (abertaNoComeco() + corrida.x), varia: ler().B * ler().L * corrida.v, eps: tensao, I: corrente, forca };
    }
    // Um movimento de menos de meio segundo, ou de muito tempo, passa em 4 segundos de tela.
    const razao = () => (duracao() >= 0.5 && duracao() <= 20 ? 1 : duracao() / 4);
    const corrida = Corrida.criar({
      app, andar, fim: duracao, razao, janela: () => duracao() * 1.12,
      linhas: () => [{ nome: "Φ", unidade: "Wb", cor: D.BRANCO, valor: ({ fi }) => fi }, { nome: "ε", unidade: "V", cor: D.LARANJA, valor: ({ eps }) => eps }],
      descricao: "Osciloscópio: o fluxo no circuito em cima e a tensão embaixo. As setas movem o cursor."
    });
    function mudou() {
      const dados = { ...ler(), mostrar: null };
      const nova = JSON.stringify(dados);
      if (nova !== marca) {
        marca = nova;
        corrida.comecar();
      }
      if (selo && !quais().includes(selo)) selo = null;
    }

    // ---- Desenho
    function vistaInicial() {
      Object.assign(camera, { giro: -PI / 2 + 0.28, subida: 0.62 });
      falta = true;
      app.pedir();
    }
    const naTelaX = x => COMECO + CAMINHO * x / (Calculo.corridaDaBarra(ler(), ler().jeito, duracao()).x || 1);
    const FUNDO = -2.5; // onde está o resistor
    function porFixos() {
      const { B, mostrar } = ler();
      const direita = COMECO + CAMINHO + 0.3;
      const zigue = Array.from({ length: 12 }, (_, k) => [FUNDO + (k === 0 || k === 11 ? 0 : k % 2 ? 0.09 : -0.09), -0.35 + 0.7 * k / 11, 0]);
      palco.tubos("trilhos", [
        { pontos: [[FUNDO, -LARGO, 0], [direita, -LARGO, 0]], raio: 0.03, cor: Experimentos.METAL }, { pontos: [[FUNDO, LARGO, 0], [direita, LARGO, 0]], raio: 0.03, cor: Experimentos.METAL },
        { pontos: [[FUNDO, -LARGO, 0], [FUNDO, -0.35, 0]], raio: 0.024, cor: Experimentos.METAL }, { pontos: [[FUNDO, 0.35, 0], [FUNDO, LARGO, 0]], raio: 0.024, cor: Experimentos.METAL },
        { pontos: zigue, raio: 0.026, cor: "#d98a68" }
      ]);
      const setas = [];
      if (mostrar.linhas && B) for (let x = FUNDO + 0.35; x < direita; x += 0.72) for (const y of [-1.25, 0, 1.25]) setas.push([x, y]);
      const s = sign(B);
      palco.linhas("campo", setas.map(([x, y]) => ({ pontos: [[x, y, -0.3 * s], [x, y, 0.22 * s]], cor: "#f1f0ee", opacidade: 0.45 })));
      palco.bicos("campo", setas.map(([x, y]) => ({ p: [x, y, 0.32 * s], u: [0, 0, s], raio: 0.04, longo: 0.12, cor: "#a8a49e" })));
    }
    function desenhar(g, w, h, dt) {
      const anda = corrida.quadro(dt);
      const agora = corrida.agora();
      const { mostrar, B } = ler();
      const nova = JSON.stringify([sign(B), mostrar.linhas]);
      if (nova !== marcaFixos) {
        marcaFixos = nova;
        porFixos();
      }
      if (falta) {
        falta = false;
        palco.acertar(app.estreito() ? 34 : 60);
        camera.enquadrar([[FUNDO - 0.2, -1.3, 0], [3.2, -1.3, 0], [FUNDO - 0.2, 1.3, 0.4], [3.2, 1.3, 0.4]], [w - (app.comFicha() ? 268 : 0) - 36, h - 200]);
        app.mostrarAlvos();
      } else palco.acertar(app.estreito() ? 34 : 60);
      const x = naTelaX(agora.x);
      palco.tubos("barra", [{ pontos: [[x, -LARGO - 0.16, 0.05], [x, LARGO + 0.16, 0.05]], raio: 0.055, cor: app.sobre === "barra" || app.escolhida === "barra" ? "#f1f0ee" : "#d5d1ca" }]);
      palco.folhas("area", mostrar.area && B ? [{ cantos: [[FUNDO, -LARGO, 0], [x, -LARGO, 0], [x, LARGO, 0], [FUNDO, LARGO, 0]], cor: B > 0 ? D.LARANJA : D.AZUL, opacidade: 0.28 }] : []);
      const volta = { pontos: [[FUNDO, -LARGO, 0.02], [x, -LARGO, 0.02], [x, LARGO, 0.02], [FUNDO, LARGO, 0.02]], fechado: true };
      const teto = max(1e-30, ...corrida.pontos().map(({ I }) => abs(I)));
      if (anda) fase += dt * 6 * agora.I / teto;
      palco.bolas("corrente", agora.I ? naVolta(volta.pontos, 22, fase).map(p => ({ p, raio: 0.05, cor: D.LARANJA })) : []);
      palco.pintar();
      porCima(g, w, agora, x);
      return anda;
    }
    // Pontos com espaço igual em metros de tela, e não por lado.
    function naVolta(cantos, n, passo) {
      const lados = cantos.map((a, k) => [a, cantos[(k + 1) % 4]]);
      const longos = lados.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
      const total = longos.reduce((soma, valor) => soma + valor, 0);
      return Array.from({ length: n }, (_, k) => {
        let s = (((k + passo) / n) % 1 + 1) % 1 * total;
        let qual = 0;
        while (qual < 3 && s > longos[qual]) s -= longos[qual++];
        const [a, b] = lados[qual];
        return a.map((valor, e) => valor + (b[e] - valor) * s / longos[qual]);
      });
    }
    function porCima(g, w, agora, x) {
      const { B, jeito, F, R } = ler();
      const estreito = app.estreito();
      const [bx, by] = camera.paraTela([x, -LARGO - 0.16, 0]);
      const [cx, cy] = camera.paraTela([x, -0.42, 0.05]);
      const [tx, ty] = camera.paraTela([x, LARGO + 0.16, 0]);
      const alto = (forca, maior) => limita(26 + 60 * abs(forca) / (maior || 1), 26, 86);
      const maior = max(F, ...corrida.pontos().map(({ forca }) => abs(forca)));
      // Sem lugar para o nome na ponta, ele vai para cima ou para baixo da seta, encostado na borda.
      const seta = (dx, y, cor, nome, x0 = bx, sobra = 17) => {
        g.font = '600 13.5px "IBM Plex Sans", sans-serif';
        const sai = dx > 0 && x0 + dx + 14 + g.measureText(nome).width > w;
        if (sai) dx = max(18, min(dx, w - 8 - x0));
        D.seta(g, x0, y, x0 + dx, y, D.FUNDO, 8);
        D.seta(g, x0, y, x0 + dx, y, cor, 4);
        if (sai) D.letra(g, nome, w - 8, y + sobra, { cor, lado: "right", tamanho: 13.5, peso: 600 });
        else D.letra(g, nome, x0 + dx + (dx > 0 ? 8 : -8), y, { cor, lado: dx > 0 ? "left" : "right", tamanho: 13.5, peso: 600 });
      };
      if (agora.v > 1e-9 * (ler().v0 || 1)) seta(limita(24 + 50 * agora.v / max(1e-30, ...corrida.pontos().map(({ v }) => v)), 24, 74), ty - 14, D.BRANCO, `v = ${velocidade(agora.v, 3)}`, tx, -17);
      const mao = jeito === "puxada" ? F : jeito === "constante" ? -agora.forca : 0;
      if (mao) seta(alto(mao, maior), by + 16, "#c9c5c0", `mão: ${u(mao, "N", 3)}`);
      if (agora.forca) seta(-alto(agora.forca, maior), cy, D.LARANJA, estreito ? "F" : `F = ${u(abs(agora.forca), "N", 3)}`, cx);
      const [rx, ry] = camera.paraTela([FUNDO, -LARGO, 0]);
      D.letra(g, `R = ${u(R, "Ω", 3)}`, max(rx, 48), ry + 20, { cor: D.SUAVE, tamanho: 13 });
      if (ler().mostrar.lenz && B && agora.I) {
        const [mx, my] = camera.paraTela([(FUNDO + x) / 2, 0, 0]);
        Lenz.seta(g, mx - 34, my, 50 * sign(B), D.BRANCO, "B");
        if (!estreito || mx + 34 < cx - 90) Lenz.seta(g, mx + 34, my, -50 * sign(B), D.LARANJA, estreito ? "induzido" : "B da corrente");
      }
      balanco(g, w, agora);
    }
    // O que a mão pôs, à esquerda, e para onde foi, à direita: as duas colunas têm sempre a mesma altura.
    function balanco(g, w, { trabalho, calor, movimento }) {
      const { jeito } = ler();
      const estreito = app.estreito();
      const { x, w: cabe } = app.espaco();
      const largo = min(cabe, 520);
      const x0 = w - largo - 14 < x ? x : w - largo - 14;
      const total = max(1e-30, ...corrida.pontos().map(ponto => ponto.trabalho), trabalho);
      g.fillStyle = "rgb(20 19 17 / .9)";
      g.fillRect(x0, 10, largo, 92);
      const rotulo = estreito ? 74 : 122;
      const longo = largo - rotulo - (estreito ? 74 : 92);
      const deLado = (valor, inicio, y, cor) => {
        g.fillStyle = cor;
        g.fillRect(x0 + rotulo + inicio * longo, y - 9, valor * longo, 18);
      };
      const letra = { tamanho: 13, cor: D.SUAVE };
      D.letra(g, estreito ? "a mão pôs" : jeito === "empurrao" ? "o empurrão pôs" : "a mão pôs", x0 + rotulo - 8, 32, { ...letra, lado: "right" });
      D.letra(g, "foi para", x0 + rotulo - 8, 58, { ...letra, lado: "right" });
      deLado(trabalho / total, 0, 32, D.BRANCO);
      deLado(calor / total, 0, 58, D.LARANJA);
      deLado(movimento / total, calor / total, 58, "#8f8a83");
      D.letra(g, u(trabalho, "J", 3), x0 + largo - 8, 32, { lado: "right", tamanho: 13, peso: 600 });
      D.letra(g, u(calor + movimento, "J", 3), x0 + largo - 8, 58, { lado: "right", tamanho: 13, peso: 600 });
      D.letra(g, `calor em R: ${u(calor, "J", 3)}`, x0 + 10, 86, { lado: "left", tamanho: 12.5, cor: D.LARANJA });
      D.letra(g, `movimento: ${u(movimento, "J", 3)}`, x0 + largo - 8, 86, { lado: "right", tamanho: 12.5, cor: "#b5b0a9" });
    }

    // ---- Mouse e teclado
    const doPalco = () => {
      const x = naTelaX(corrida.agora().x);
      return [[[x, -LARGO, 0.05], [x, LARGO, 0.05]], [[FUNDO, -LARGO, 0], [FUNDO, LARGO, 0]]].map(par => par.map(p => camera.paraTela(p)));
    };
    function sob(x, y, folga) {
      const perto = ([a, b], r) => {
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const t = limita(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) < r + folga;
      };
      const [barra, resistor] = doPalco();
      return perto(barra, 13) ? { id: "barra" } : perto(resistor, 16) ? { id: "circuito" } : null;
    }
    function alvos() {
      const [barra, resistor] = doPalco();
      const meio = ([a, b]) => ({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 });
      return [
        { id: "barra", ...meio(barra), rotulo: `Barra a ${velocidade(corrida.agora().v, 3)}. As setas para os lados movem o tempo.`, setas: dx => dx && corrida.irAte(corrida.agora().t + dx * duracao() / 40, true) },
        { id: "circuito", ...meio(resistor), rotulo: `Circuito, com resistência de ${u(ler().R, "Ω", 3)}` }
      ];
    }
    function ficha(id, quadro) {
      const numero = (rotulo, nome, unidade, faixa, texto) => [campo(rotulo, unidade, faixa, texto, ler()[nome], valor => app.trocar({ [nome]: valor })), () => ler()[nome]];
      const { jeito } = ler();
      if (id === "circuito") return Comum.ficha(quadro, "Circuito e campo", [
        numero("Campo B", "B", "T", [-20, 20], "de −20 a 20 T"), numero("Distância entre os trilhos", "L", [["mm", 1e-3], ["cm", 0.01], ["m", 1]], [1e-3, 100], "de 1 mm a 100 m"),
        numero("Resistência", "R", "Ω", [1e-6, 1e6], "de 1 µΩ a 1 MΩ"), [Ficha.criar("p", "", "B positivo sai do chão."), null]
      ]);
      return Comum.ficha(quadro, "Barra", [
        [escolha("Movimento", [["constante", "Velocidade constante"], ["puxada", "Puxada por uma força"], ["empurrao", "Um empurrão, e solta"]], jeito, valor => app.trocar({ jeito: valor })), () => ler().jeito],
        jeito === "puxada" ? numero("Força da mão", "F", [["mN", 1e-3], ["N", 1], ["kN", 1e3]], [0, 1e6], "de 0 a 1000 kN") : numero(jeito === "constante" ? "Velocidade" : "Velocidade no começo", "v0", [["cm/s", 0.01], ["m/s", 1]], [0, 1000], "de 0 a 1000 m/s"),
        numero("Massa", "m", [["g", 1e-3], ["kg", 1]], [1e-6, 1e4], "de 0,001 g a 10 000 kg")
      ]);
    }

    // ---- O que a página diz
    const quais = () => {
      const freia = Calculo.freio(ler()) > 0;
      const { jeito } = ler();
      return [freia && jeito === "puxada" && ler().F && "limite", freia && jeito === "empurrao" && ler().v0 && "alcance", "energia", freia && "contra", "area"].filter(Boolean);
    };
    const NOMES = { limite: () => `Velocidade limite: ${velocidade(Calculo.limites(ler()).vLimite, 3)}`, alcance: () => `Anda ${metros(Calculo.limites(ler()).alcance, 3)} ao todo`, energia: () => "A soma fecha sempre", contra: () => "A força é contra o movimento", area: () => "Área de ε = variação do fluxo" };
    corrida.pintar(() => (selo === "area" ? { de: 0, ate: corrida.agora().t, linha: 1 } : null));
    const frases = {
      limite: () => `A corrente cresce com a velocidade, até a força dela igualar a da mão. Em τ = ${u(Calculo.limites(ler()).tau, "s", 3)}, a barra chega a 63% do limite.`,
      alcance: () => `A velocidade cai a 37% a cada τ = ${u(Calculo.limites(ler()).tau, "s", 3)}. O movimento todo vira calor no resistor.`,
      energia: () => "O que a mão põe é igual ao calor mais o movimento, em qualquer instante.",
      contra: () => "É a lei de Lenz: a corrente induzida freia quem a criou. Virar B não muda isso.",
      area: () => `Do começo até aqui, a área é ${u(corrida.pontos()[0].fi - corrida.agora().fi, "V·s", 3)}: menos a variação do fluxo.`
    };
    const deLenz = () => Lenz.frase(corrida.agora().fi, corrida.agora().varia, 1e-9 * abs(ler().B * ler().L));
    function cartoes() {
      const { B, L, R, m, F, v0, jeito } = ler();
      const { fi, varia, eps, I, v, x, forca, trabalho, calor, movimento, t } = corrida.agora();
      const { tau, vLimite, alcance } = Calculo.limites(ler());
      const b = Calculo.freio(ler());
      const lista = [
        ["O fluxo", `<p>A área cresce enquanto a barra anda. Contando o pedaço de trilho que já havia atrás dela:</p>${linha(`Φ = <i>BL</i>(<i>x</i><sub>0</sub> + <i>x</i>) = ${u(B, "T")} · ${metros(L)} · ${metros(abertaNoComeco() + x)} = <b>${u(fi, "Wb")}</b>`)}`, true],
        ["A lei de Faraday", linha(`ε = −${fracao("dΦ", "d<i>t</i>")} = −<i>BLv</i> = −${u(B, "T")} · ${metros(L)} · ${velocidade(v, 4)} = <b>${u(eps, "V")}</b>`), true],
        ["O sentido, pela lei de Lenz", Lenz.cartao(fi, varia, 1e-9 * abs(B * L)), true],
        ["Corrente e força", `${linha(`<i>I</i> = ${fracao("ε", "<i>R</i>")} = <b>${u(I, "A")}</b>`)}${linha(`<i>F</i> = |<i>I</i>|<i>LB</i> = ${fracao("<i>B</i>²<i>L</i>²<i>v</i>", "<i>R</i>")} = <b>${u(abs(forca), "N")}</b>, contra o movimento`)}${linha(`<i>P</i> = <i>RI</i>² = <b>${u(R * I * I, "W")}</b> de calor no resistor`)}`, true]
      ];
      if (b && jeito === "puxada") lista.push(["A velocidade", `<p>A barra acelera cada vez menos:</p>${linha(`<i>v</i><sub>limite</sub> = ${fracao("<i>FR</i>", "<i>B</i>²<i>L</i>²")} = <b>${velocidade(vLimite, 4)}</b>, τ = ${fracao("<i>mR</i>", "<i>B</i>²<i>L</i>²")} = <b>${u(tau, "s")}</b>`)}${linha(`<i>v</i> = <i>v</i><sub>limite</sub>(1 − e<sup>−<i>t</i>/τ</sup>) = <b>${velocidade(v, 4)}</b>, em ${u(t, "s")}`)}<p>Com força de ${u(F, "N")} e massa de ${n4(m * 1000)} g.</p>`]);
      if (b && jeito === "empurrao") lista.push(["A velocidade", `${linha(`<i>v</i> = <i>v</i><sub>0</sub> e<sup>−<i>t</i>/τ</sup> = <b>${velocidade(v, 4)}</b>, com τ = ${fracao("<i>mR</i>", "<i>B</i>²<i>L</i>²")} = ${u(tau, "s")}`)}<p>Ao todo, a barra anda <i>v</i><sub>0</sub>τ = ${velocidade(v0, 4)} · ${u(tau, "s")} = <b>${metros(alcance)}</b>.</p>`]);
      lista.push(["O balanço de energia", tabela(["", "Até agora"], [[jeito === "empurrao" ? "O empurrão pôs" : "A mão pôs", u(trabalho, "J")], ["Calor no resistor", u(calor, "J")], ["Movimento da barra", u(movimento, "J")], ["<b>Calor + movimento</b>", `<b>${u(calor + movimento, "J")}</b>`]])]);
      return lista;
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
      imagem3d: (g, w, h) => palco.copiar(g, w, h),
      barra: corrida.barra,
      tira: () => corrida.tira,
      caixas: () => Experimentos.caixas(app, ler().mostrar, mostrar => app.trocar({ mostrar }), vistaInicial),
      editar: () => [{ id: "virar", nome: "Virar o campo", tecla: "I", figura: '<path d="M6 9h20M21 4l5 5-5 5M28 19H8M13 14l-5 5 5 5"/>', clicar: () => app.trocar({ B: -ler().B }) }],
      existe: id => id === "barra" || id === "circuito",
      chaveDaFicha: id => (id === "barra" ? ler().jeito : ""),
      espacoTecla() {
        if (corrida.tocando()) corrida.parar();
        else corrida.continuar();
        app.mostrar();
      },
      selos: () => quais().map(id => ({ id, texto: NOMES[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => `ε = ${u(corrida.agora().eps, "V", 3)}`,
      frase: () => (selo ? frases[selo]() : ""),
      dica: deLenz,
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => "Uma barra que corre em dois trilhos, em 3D. As setas giram a vista.",
      lista: () => [`Barra a ${velocidade(corrida.agora().v, 3)}, a ${metros(corrida.agora().x, 3)} do começo`, `Tensão: ${u(corrida.agora().eps, "V", 3)}`, `Corrente: ${u(corrida.agora().I, "A", 3)}`, `Força contra o movimento: ${u(abs(corrida.agora().forca), "N", 3)}`],
      planilha: () => ["barra-em-trilhos.csv", [["t (s)", "posição (m)", "velocidade (m/s)", "fluxo (Wb)", "tensão (V)", "corrente (A)", "trabalho (J)", "calor (J)", "movimento (J)"], ...corrida.pontos().map(p => [limpo(p.t), p.x, p.v, p.fi, p.eps, p.I, p.trabalho, p.calor, p.movimento])]],
      exemplo(caso) {
        selo = caso.selo ?? null;
        corrida.noRitmo(caso.ritmo ?? 1);
        corrida.comecar();
      }
    };
  }
  return { inicial, serve, montar };
})();

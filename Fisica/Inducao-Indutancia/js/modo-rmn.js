// Experimento 6: a magnetização gira em volta de B₀, dentro de uma bobina deitada. No palco, o raio da bobina é 1 e B₀ é o z.
const ModoRmn = (() => {
  const D = Desenho;
  const { u, n4, campo, escolha, entre, limpo, fracao, linha, tabela } = Comum;
  const { PI, cos, sin, abs, max, min, hypot, exp } = Math;
  const VOLTA = 2; // segundos de tela para a seta dar uma volta
  const [COR1, COR2] = [D.LARANJA, "#ffd2bc"];
  const inicial = () => ({ B0: 11.7433, dv: 60, T2: 0.1, dois: false, dv2: 100, peso2: 0.6, espectro: false, mostrar: { linhas: true, area: true } });
  const serve = e => entre(e.B0, 0.0099, 40) && entre(e.dv, -2000, 2000) && entre(e.dv2, -2000, 2000) && entre(e.T2, 0.999e-3, 10.01) && entre(e.peso2, 0.0099, 10) && typeof e.dois === "boolean" && typeof e.espectro === "boolean" && Boolean(e.mostrar);

  function montar(app, ler) {
    const palco = Palco3D.montar(app);
    const { camera } = palco;
    let selo = null;
    let marca = "";
    let marcaFixos = "";
    let falta = true;
    let fase = 0;
    const nucleos = () => [{ dv: ler().dv, peso: 1 }, ...(ler().dois ? [{ dv: ler().dv2, peso: ler().peso2 }] : [])];
    const total = () => nucleos().reduce((soma, { peso }) => soma + peso, 0);
    // Cada núcleo, visto de quem gira junto com a referência: tamanho e ângulo. De cima, a rotação é horária.
    const setas = t => nucleos().map(({ dv, peso }) => ({ tamanho: peso / total() * exp(-t / ler().T2), angulo: -2 * PI * dv * t }));
    const soma = lista => lista.reduce(([x, y], { tamanho, angulo }) => [x + tamanho * cos(angulo), y + tamanho * sin(angulo)], [0, 0]);
    const andar = (_dt, t) => ({ s: Calculo.fid(nucleos(), ler().T2, t) / total(), cerca: hypot(...soma(setas(t))) });
    const duracao = () => 5 * ler().T2;
    const razao = () => duracao() / 12;
    const corrida = Corrida.criar({
      app, andar, fim: duracao, razao, janela: () => duracao() * 1.04,
      // Umas doze medidas por oscilação, enquanto a página aguenta.
      finura: () => min(12007, max(600, 12 * duracao() * max(...nucleos().map(({ dv }) => abs(dv))))),
      linhas: () => [{ nome: "s", unidade: "", cor: D.LARANJA, valor: ({ s }) => s, guia: ({ cerca }) => cerca }],
      descricao: "Osciloscópio: o sinal, já sem a frequência de referência. As setas movem o cursor."
    });
    function mudou() {
      const { dv, T2, dois, dv2, peso2 } = ler();
      const nova = JSON.stringify([dv, T2, dois, dois ? [dv2, peso2] : 0]);
      if (nova !== marca) {
        marca = nova;
        corrida.comecar();
      }
      if (selo && !quais().includes(selo)) selo = null;
    }

    // ---- Desenho em 3D
    function vistaInicial() {
      Object.assign(camera, { giro: -PI / 2 + 0.5, subida: 0.62 });
      falta = true;
      app.pedir();
    }
    const VOLTAS = [-1.1, -0.66, -0.22, 0.22, 0.66, 1.1];
    const rodaEm = x => Experimentos.roda(1, 0, 56).map(([a, b]) => [x, a, b]);
    function porFixos() {
      palco.tubos("bobina", VOLTAS.map(x => ({ pontos: rodaEm(x), fechado: true, raio: 0.024, cor: Experimentos.METAL })));
      const linhas = ler().mostrar.linhas ? [[-1.5, -1.2], [-1.5, 1.2], [1.5, -1.2], [1.5, 1.2]] : [];
      palco.linhas("campo", linhas.map(([x, y]) => ({ pontos: [[x, y, -1.1], [x, y, 0.95]], cor: "#f1f0ee", opacidade: 0.4 })));
      palco.bicos("campo", linhas.map(([x, y]) => ({ p: [x, y, 1.1], u: [0, 0, 1], raio: 0.05, longo: 0.17, cor: "#a8a49e" })));
      palco.linhas("eixo", [{ pontos: [[0, 0, -0.75], [0, 0, 0.75]], cor: "#f1f0ee", opacidade: 0.35 }, { pontos: [...Experimentos.roda(0.92, 0, 64), [0.92, 0, 0]], cor: "#f1f0ee", opacidade: 0.25 }]);
    }
    const girar = t => -2 * PI * t / razao() / VOLTA;
    function desenhar(g, w, h, dt) {
      const anda = corrida.quadro(dt);
      const { t } = corrida.agora();
      const { mostrar, dois } = ler();
      const nova = JSON.stringify([mostrar.linhas]);
      if (nova !== marcaFixos) {
        marcaFixos = nova;
        porFixos();
      }
      if (falta) {
        falta = false;
        palco.acertar();
        camera.enquadrar([[-1.35, -1, -1], [1.35, -1, -1], [-1.35, 1, 1.15], [1.35, 1, 1.15]], [w - (app.comFicha() ? 268 : 0) - 60, h - 110]);
        app.mostrarAlvos();
      } else palco.acertar();
      // A volta comum é lenta, para se ver; a diferença entre os núcleos segue o tempo de verdade.
      const volta = girar(t);
      const relativo = -2 * PI * ler().dv * t;
      const lista = setas(t).map(({ tamanho, angulo }) => ({ tamanho: 0.92 * tamanho, angulo: volta + (angulo - relativo) }));
      const [mx, my] = soma(lista);
      const peca = (x, y, cor, raio) => {
        const longo = hypot(x, y);
        if (longo < 0.02) return null;
        const lado = [x / longo, y / longo, 0];
        const bico = min(0.26, longo * 0.6);
        return { tubo: { pontos: [[0, 0, 0], [x - lado[0] * bico * 0.8, y - lado[1] * bico * 0.8, 0]], raio, cor }, bico: { p: [x, y, 0], u: lado, raio: raio * 2.5, longo: bico, cor } };
      };
      const pecas = (dois ? [...lista.map(({ tamanho, angulo }, n) => peca(tamanho * cos(angulo), tamanho * sin(angulo), ["#a8a49e", COR2][n], 0.028)), peca(mx, my, COR1, 0.06)] : [peca(mx, my, COR1, 0.06)]).filter(Boolean);
      palco.tubos("setas", pecas.map(({ tubo }) => tubo));
      palco.bicos("setas", pecas.map(({ bico }) => bico));
      // O rastro da ponta.
      const rastro = Array.from({ length: 26 }, (_, k) => {
        const antes = max(0, t - k * razao() * 0.035);
        const comum = girar(antes);
        const base = -2 * PI * ler().dv * antes;
        const [x, y] = soma(setas(antes).map(({ tamanho, angulo }) => ({ tamanho: 0.92 * tamanho, angulo: comum + angulo - base })));
        return [x, y, 0];
      });
      palco.linhas("rastro", rastro.slice(1).map((p, k) => ({ pontos: [rastro[k], p], cor: COR1, opacidade: 0.7 * (1 - k / 25) })));
      palco.folhas("area", mostrar.area ? [{ cantos: rodaEm(0), cor: mx >= 0 ? D.LARANJA : D.AZUL, opacidade: 0.04 + 0.4 * abs(mx) }] : []);
      // A corrente vai e vem na bobina, conforme o fluxo muda.
      if (anda) fase += dt * 5 * my / 0.92;
      palco.bolas("corrente", VOLTAS.flatMap(x => Experimentos.andar({ pontos: rodaEm(x), fechado: true }, 12, fase).map(p => ({ p, raio: 0.034, cor: abs(my) > 0.01 ? D.LARANJA : "#8d5c47" }))));
      palco.pintar();
      const [bx, by] = camera.paraTela([1.5, 1.2, 1.12]);
      if (mostrar.linhas) D.letra(g, `B₀ = ${u(ler().B0, "T", 3)}`, min(bx, w - 56), by - 12, { tamanho: 14, peso: 600 });
      const [px, py] = camera.paraTela([mx, my, 0]);
      if (hypot(mx, my) > 0.15) D.letra(g, "M", px, py - 14, { cor: D.LARANJA, tamanho: 15, peso: 700 });
      return anda;
    }

    // ---- O espectro, no lugar do osciloscópio
    const quadroEspectro = Ficha.criar("div");
    const telaEspectro = Grafico.criar(206, "Espectro: um pico para cada núcleo, com a frequência crescendo para a esquerda.");
    quadroEspectro.append(telaEspectro.canvas);
    const ppm = dv => dv / (Calculo.larmor(ler().B0) / 1e6);
    function faixaDoEspectro() {
      const largo = Calculo.largura(ler().T2);
      const lugares = [0, ...nucleos().map(({ dv }) => dv)];
      const [a, b] = [min(...lugares), max(...lugares)];
      const folga = max(0.12 * (b - a), 5 * largo);
      return [a - folga, b + folga];
    }
    function pontosDoEspectro() {
      const [a, b] = faixaDoEspectro();
      const largo = Calculo.largura(ler().T2);
      // Pontos juntos em cada pico: uma linha fina não pode sumir entre dois pontos.
      const perto = nucleos().flatMap(({ dv }) => Array.from({ length: 161 }, (_, k) => dv + largo * 12 * ((k - 80) / 80) ** 3));
      const todos = [...Array.from({ length: 601 }, (_, k) => a + (b - a) * k / 600), ...perto].filter(f => f >= a && f <= b).sort((p, q) => p - q);
      return todos.map(f => ({ f, s: Calculo.espectro(nucleos(), ler().T2, f) }));
    }
    function pintarEspectro() {
      telaEspectro.pintar((g, largura, altura) => {
        const estreito = largura < 480;
        const area = { x: 20, y: 40, w: largura - 40, h: altura - 82 };
        const [a, b] = faixaDoEspectro();
        const X = f => area.x + area.w * (b - f) / (b - a);
        const pontos = pontosDoEspectro();
        const teto = max(...pontos.map(({ s }) => s));
        const Y = s => area.y + area.h * (1 - s / teto);
        for (const f of Grafico.marcas(a, b, estreito ? 4 : 9)) {
          D.traco(g, [[X(f), area.y], [X(f), area.y + area.h + 4]], "rgb(241 240 238 / .1)", 1);
          D.letra(g, Unidades.paraCampo(abs(f) < 1e-9 * (b - a) ? 0 : f, 5), X(f), area.y + area.h + 15, { cor: D.SUAVE, tamanho: 11.5, contorno: false });
        }
        D.traco(g, [[area.x, Y(0)], [area.x + area.w, Y(0)]], "rgb(241 240 238 / .3)", 1);
        D.letra(g, estreito ? "Δν (Hz), cresce para a esquerda" : "Δν em relação à referência (Hz), cresce para a esquerda", area.x + area.w, altura - 9, { cor: D.SUAVE, tamanho: 11.5, lado: "right", contorno: false });
        D.traco(g, pontos.map(({ f, s }) => [X(f), Y(s)]), D.LARANJA, 2.2);
        // Picos separados levam o nome; juntos, um só.
        const largo = Calculo.largura(ler().T2);
        const separados = nucleos().filter(({ dv }, n, todos) => n === 0 || abs(X(dv) - X(todos[0].dv)) > (estreito ? 72 : 130));
        for (const { dv } of separados) D.letra(g, estreito ? u(dv, "Hz", 3) : `${u(dv, "Hz", 3)} = ${Unidades.paraCampo(ppm(dv), 3)} ppm`, Math.min(area.x + area.w - (estreito ? 28 : 60), Math.max(area.x + (estreito ? 28 : 60), X(dv))), 28, { tamanho: 12.5, peso: 600 });
        if (separados.length === nucleos().length) for (const { dv } of separados) {
          const y = Y(Calculo.espectro(nucleos(), ler().T2, dv) / 2);
          const [p, q] = [X(dv + largo / 2), X(dv - largo / 2)];
          if (dv === separados[0].dv) {
            D.traco(g, [[p, y], [q, y]], D.BRANCO, 1.6);
            const naDireita = q + 100 < area.x + area.w;
            D.letra(g, `largura ${u(largo, "Hz", 3)}`, naDireita ? q + 10 : p - 10, y, { tamanho: 12.5, lado: naDireita ? "left" : "right" });
          }
        }
      });
    }
    const tiraDoEspectro = { caixa: quadroEspectro, atualizar: pintarEspectro };

    // ---- Mouse e teclado
    const lugares = () => ({ seta: camera.paraTela([0, 0, 0]), bobina: camera.paraTela([0.9, -0.7, -0.7]), campo: camera.paraTela([1.5, 1.2, 1.1]) });
    function sob(x, y, folga) {
      const { seta, campo: alto } = lugares();
      if (hypot(x - alto[0], y - alto[1]) < 26 + folga) return { id: "campo" };
      const escala = camera.porMetro([0, 0, 0]);
      if (hypot(x - seta[0], (y - seta[1]) * 1.6) < 0.75 * escala) return { id: "seta" };
      return hypot(x - seta[0], y - seta[1]) < 1.15 * escala ? { id: "bobina", ficha: "seta" } : null;
    }
    function alvos() {
      const { seta, campo: alto } = lugares();
      return [
        { id: "seta", x: seta[0], y: seta[1], rotulo: "Amostra: a magnetização que gira. As setas para os lados movem o tempo.", setas: dx => dx && corrida.irAte(max(0, corrida.agora().t + dx * razao() / 20), true) },
        { id: "campo", x: alto[0], y: alto[1], rotulo: `Campo B₀ de ${u(ler().B0, "T", 3)}` }
      ];
    }
    function ficha(id, quadro) {
      const um = (rotulo, nome, unidade, faixa, texto) => [campo(rotulo, unidade, faixa, texto, ler()[nome], valor => app.trocar({ [nome]: valor })), () => ler()[nome]];
      if (id === "campo") {
        const dito = Ficha.criar("p");
        dito.atualizar = B0 => { dito.textContent = `O ¹H gira a ${u(Calculo.larmor(B0), "Hz", 6)}.`; };
        return Comum.ficha(quadro, "Campo B₀", [um("Campo", "B0", "T", [0.01, 40], "de 10 mT a 40 T"), [dito, () => ler().B0]]);
      }
      // O mesmo deslocamento em Hz e em ppm: mudar um muda o outro.
      const daVez = (nome, sufixo) => {
        const mega = () => Calculo.larmor(ler().B0) / 1e6;
        return [um(`Δν${sufixo}, em Hz`, nome, [["", 1]], [-2000, 2000], "de −2000 a 2000 Hz"),
          [campo(`Δν${sufixo}, em ppm`, [["", 1]], [-1e6, 1e6], "menor", ler()[nome] / mega(), valor => {
            if (abs(valor * mega()) <= 2000) app.trocar({ [nome]: Number((valor * mega()).toPrecision(6)) });
            else app.avisar(`O máximo é 2000 Hz, ou ${Unidades.paraCampo(2000 / mega(), 3)} ppm neste campo.`);
          }), () => Number((ler()[nome] / mega()).toPrecision(6))]];
      };
      const { dois } = ler();
      return Comum.ficha(quadro, "Amostra", [
        ...daVez("dv", ""), um("T₂", "T2", "s", [1e-3, 10], "de 1 ms a 10 s"),
        [escolha("Núcleos", [["1", "Um"], ["2", "Dois, em lugares diferentes"]], dois ? "2" : "1", valor => app.trocar({ dois: valor === "2" })), () => (ler().dois ? "2" : "1")],
        ...(dois ? [...daVez("dv2", " do segundo"), um("Intensidade do segundo", "peso2", [["", 1]], [0.01, 10], "de 0,01 a 10")] : [])
      ]);
    }

    // ---- O que a página diz
    const v0 = () => Calculo.larmor(ler().B0);
    const batimento = () => abs(ler().dv - ler().dv2);
    const quais = () => [ler().dois && batimento() > 0 && "batimento", "largura", "razao", "campo", "referencia"].filter(Boolean);
    const NOMES = {
      batimento: () => `Batimento: ${u(batimento(), "Hz", 3)}`, largura: () => `Largura do pico: ${u(Calculo.largura(ler().T2), "Hz", 3)}`, razao: () => `1 volta na tela = ${muitas()} voltas`,
      campo: () => "Dobrar B₀, sinal 4 vezes maior", referencia: () => "O que foi descontado"
    };
    // Uma volta da seta na tela, em voltas de verdade: 6,25 milhões.
    function muitas() {
      const voltas = v0() * razao() * VOLTA;
      const [fator, um, varios] = [[1e9, "bilhão", "bilhões"], [1e6, "milhão", "milhões"], [1e3, "mil", "mil"], [1, "", ""]].find(([cada]) => voltas >= cada * 0.9995) || [1, "", ""];
      const numero = Unidades.simples(voltas / fator, 3);
      return `${numero}${fator === 1 ? "" : ` ${Number(numero.replace(",", ".")) < 2 ? um : varios}${fator >= 1e6 ? " de" : ""}`}`;
    }
    const frases = {
      batimento: () => `As duas setas ora se somam, ora se cancelam, ${n4(batimento(), 3)} vezes por segundo.`,
      largura: () => `Quanto mais depressa o sinal morre, mais largo o pico: 1/(πT₂), com T₂ = ${u(ler().T2, "s", 3)}.`,
      razao: () => `De verdade, a seta gira ${u(v0(), "Hz", 4).replace(" MHz", " milhões de vezes por segundo").replace(" Hz", " vezes por segundo").replace(" kHz", " mil vezes por segundo")}. A cena mostra ${VOLTA} s por volta.`,
      campo: () => "Com mais campo, há mais magnetização, e ela gira mais depressa. A tensão cresce com B₀².",
      referencia: () => `O osciloscópio desconta ${u(v0(), "Hz", 6)}. Sobra Δν = ${u(ler().dv, "Hz", 3)}, devagar o bastante para se ver.`
    };
    function cartoes() {
      const { B0, dv, T2, dois, dv2, peso2 } = ler();
      const { t, s } = corrida.agora();
      const linhas = [1.5, 7.05, 11.7433, 23.5].map(B => [u(B, "T", 3), u(Calculo.larmor(B), "Hz", 4), `${Unidades.simples((B / B0) ** 2, 3)}×`]);
      return [
        ["O fluxo", `<p>A magnetização dos núcleos aponta para o lado e gira em volta de B₀. A cada volta, ela aponta para um lado da bobina e depois para o outro: o fluxo oscila.</p>${linha(`ν<sub>0</sub> = ${fracao("γ", "2π")} <i>B</i><sub>0</sub> = 42,5775 MHz/T · ${u(B0, "T", 6)} = <b>${u(v0(), "Hz", 6)}</b>`)}`, true],
        ["A lei de Faraday", `<p>Fluxo que oscila cria tensão. O receptor desconta a referência, e fica o sinal que decai, o FID:</p>${linha(`<i>s</i>(<i>t</i>) = e<sup>−<i>t</i>/<i>T</i><sub>2</sub></sup> cos(2πΔν <i>t</i>)${dois ? " + o do segundo núcleo" : ""}`)}<p>Com Δν = ${u(dv, "Hz")}${dois ? ` e ${u(dv2, "Hz")} (intensidade ${n4(peso2, 3)})` : ""}, em <i>t</i> = ${u(t, "s", 3)}: <b>${n4(s, 3)}</b>, contando o começo como 1.</p>`, true],
        ["Do sinal ao espectro", `<p>Cada núcleo vira um pico em Δν. Em ppm, ${u(dv, "Hz")} são ${Unidades.paraCampo(ppm(dv), 4)} ppm.</p>${linha(`largura = ${fracao("1", "π<i>T</i><sub>2</sub>")} = ${fracao("1", `π · ${u(T2, "s")}`)} = <b>${u(Calculo.largura(T2), "Hz")}</b>`)}`, true],
        ["Por que ímãs fortes", `<p>A magnetização cresce com B₀, e a rapidez da volta também. A tensão cresce com B₀². Comparada com a daqui:</p>${tabela(["B₀", "¹H", "Tensão"], linhas)}`]
      ];
    }
    const barra = Ficha.criar("div", "do-modo");
    const troca = Ficha.botao("", () => app.trocar({ espectro: !ler().espectro }));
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
      barra() {
        troca.textContent = ler().espectro ? "Ver o sinal" : "Ver o espectro";
        const dela = corrida.barra();
        if (barra.firstChild !== dela) barra.replaceChildren(dela, troca);
        return barra;
      },
      tira: () => (ler().espectro ? tiraDoEspectro : corrida.tira),
      caixas: () => Experimentos.caixas(app, ler().mostrar, mostrar => app.trocar({ mostrar }), vistaInicial),
      existe: id => ["seta", "campo"].includes(id),
      chaveDaFicha: id => (id === "seta" ? String(ler().dois) : ""),
      espacoTecla() {
        if (corrida.tocando()) corrida.parar();
        else corrida.continuar();
        app.mostrar();
      },
      selos: () => quais().map(id => ({ id, texto: NOMES[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => `¹H: ${u(v0(), "Hz", 4)}`,
      frase: () => (selo ? frases[selo]() : ""),
      dica: () => "A seta laranja gira em volta de B₀. O fluxo na bobina oscila, e a tensão é o sinal.",
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => "A magnetização de uma amostra gira dentro de uma bobina deitada, em 3D. As setas giram a vista.",
      lista: () => [`Campo de ${u(ler().B0, "T", 3)}: o ¹H gira a ${u(v0(), "Hz", 4)}`, ...nucleos().map(({ dv }, n) => `Núcleo ${n + 1}: Δν de ${u(dv, "Hz", 3)}`), `Largura do pico: ${u(Calculo.largura(ler().T2), "Hz", 3)}`],
      planilha: () => (ler().espectro ? ["espectro-rmn.csv", [["Δν (Hz)", "intensidade"], ...pontosDoEspectro().map(({ f, s }) => [f, s])]] : ["fid-rmn.csv", [["t (s)", "sinal"], ...corrida.pontos().map(({ t, s }) => [limpo(t), s])]]),
      exemplo(caso) {
        selo = caso.selo ?? null;
        corrida.noRitmo(caso.ritmo ?? 1);
        corrida.comecar();
      }
    };
  }
  return { inicial, serve, montar };
})();

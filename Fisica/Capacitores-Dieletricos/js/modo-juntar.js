// O modo Juntar cargas: dois tanques e uma torneira. A água total não muda, mas parte da energia some.
const ModoJuntar = (() => {
  const { u, n4, limita, entre, sorteio, fracao, linha } = Comum;
  const { criar, botao } = Ficha;
  const D = Desenho;
  const P = Pecas;
  const { max, min, exp, abs, sin, hypot } = Math;
  const inicial = () => ({ C1: 10e-6, V1: 12, C2: 5e-6, V2: 0, contrario: false, R: 100, aberta: false });
  const C_FAIXA = [1e-15, 1e4];
  const serve = e => entre(e.C1, ...C_FAIXA) && entre(e.C2, ...C_FAIXA) && entre(e.V1, 0, 1e9) && entre(e.V2, 0, 1e9) && entre(e.R, 1e-3, 1e8) && typeof e.contrario === "boolean" && typeof e.aberta === "boolean";

  function montar(app, ler) {
    let r = null;
    let parte = 0; // andamento da torneira, de 0 a 1
    let estava = false;
    let selo = null;
    let tempo = 0;
    let escala = { C: 0, V: 0 };
    let arrastando = false;
    const s = Comum.suaves(0.1);
    const sinal = () => (ler().contrario ? -1 : 1);
    // Em cada instante, os dois níveis andam para V final como e^(−t/τ). A tela mostra 6τ em 1,2 s.
    const resto = () => (parte >= 1 ? 0 : exp(-6 * parte));
    const niveis = () => [r.V + (ler().V1 - r.V) * resto(), r.V + (sinal() * ler().V2 - r.V) * resto()];

    function ajustarEscala(tudo = false) {
      const { C1, C2, V1, V2 } = ler();
      const [C, V] = [max(C1, C2), max(V1, V2)];
      if (tudo || !escala.C || C > escala.C || C < escala.C * 0.35) escala.C = C;
      if (V > 0 && (tudo || !escala.V || V > escala.V || V < escala.V * 0.3)) escala.V = V;
      escala.V ||= 1;
    }
    function mudou() {
      r = Calculo.juntar(ler());
      if (!arrastando) ajustarEscala();
      if (!ler().aberta) parte = 0;
      else if (!estava) parte = Ciclo.parado() ? 1 : 0;
      estava = ler().aberta;
    }
    // Mudar um tanque fecha a torneira: a mistura de antes não vale mais.
    const mudar = (extra, opcoes) => app.trocar({ ...extra, aberta: false }, opcoes);
    function torneira() {
      app.trocar({ aberta: !ler().aberta });
    }

    function lugar() {
      const e = app.espaco();
      const estreito = app.estreito();
      const alto = e.h * (estreito ? 0.42 : 0.58);
      const base = e.y + (estreito ? 34 : 44) + alto;
      const maior = min(250, e.w * 0.36);
      const meio = e.x + e.w / 2;
      const vao = estreito ? 34 : 70;
      const larg = C => max(6, maior * min(1, C / escala.C));
      const [w1, w2] = [larg(ler().C1), larg(ler().C2)];
      return { base, alto, maior, meio, vao, w1, w2, x1: meio - vao - w1, x2: meio + vao, cano: base - 12, barraY: base + (estreito ? 58 : 66), e, estreito, cheio: alto * 0.8 };
    }
    const altura = (l, V) => l.cheio * min(1.22, abs(V) / escala.V);

    function desenhar(g, w, h, dt) {
      tempo += dt;
      const parado = Ciclo.parado();
      s.comecar(dt);
      if (ler().aberta && parte < 1) {
        parte = parado ? 1 : min(1, parte + dt / 1.2);
        if (parte >= 1) app.mostrarNumero();
      }
      const l = lugar();
      const [V1, V2] = niveis();
      const larguras = arrastando ? [l.w1, l.w2] : [s.vai("w1", l.w1, 100), s.vai("w2", l.w2, 100)];
      if (arrastando) larguras.forEach((valor, n) => s.por(`w${n + 1}`, valor));
      const xs = [l.meio - l.vao - larguras[0], l.x2];
      // O cano e a torneira.
      const aberto = ler().aberta;
      D.traco(g, [[l.meio - l.vao, l.cano], [l.meio + l.vao, l.cano]], D.SUAVE, 15);
      D.traco(g, [[l.meio - l.vao - 2, l.cano], [l.meio + l.vao + 2, l.cano]], aberto ? "#8a5238" : D.FUNDO, 10);
      if (aberto && parte < 1) {
        const lado = Math.sign(r.degrau) || 1;
        P.pontosNoFio(g, [[l.meio - l.vao, l.cano], [l.meio + l.vao, l.cano]], tempo * 3 * lado, D.LARANJA, 16);
      }
      const realce = app.sobre === "torneira" || app.escolhida === "torneira";
      D.anel(g, l.meio, l.cano, 14, realce || !aberto ? D.LARANJA : D.SUAVE, 2.4, "#1b1a18");
      const giro = aberto ? 0 : Math.PI / 2;
      D.traco(g, [[l.meio - 9 * Math.cos(giro), l.cano - 9 * sin(giro)], [l.meio + 9 * Math.cos(giro), l.cano + 9 * sin(giro)]], D.LARANJA, 4);
      D.letra(g, aberto ? "aberta" : "abrir", l.meio, l.cano - 27, { cor: aberto ? D.SUAVE : D.LARANJA, tamanho: 13 });

      [V1, V2].forEach((V, n) => {
        const id = `t${n + 1}`;
        const alta = altura(l, V);
        const Q = V * ler()[`C${n + 1}`];
        P.tanque(g, { x: xs[n], base: l.base, altura: l.alto, largura: larguras[n], nivel: alta, cor: V < 0 ? D.AZUL : D.LARANJA, onda: parado ? 0 : tempo, dentro: larguras[n] > 92 && alta > 24 ? `Q${"₁₂"[n]} = ${u(Q, "C", 3)}` : "" });
        const meio = xs[n] + larguras[n] / 2;
        const cor = app.sobre === id || app.escolhida === id ? D.LARANJA : D.BRANCO;
        D.letra(g, `V${"₁₂"[n]} = ${u(V, "V", 3)}`, meio, l.base - l.alto - 16, { tamanho: l.estreito ? 13 : 15, peso: 600, cor });
        D.letra(g, `C${"₁₂"[n]} = ${u(ler()[`C${n + 1}`], "F", 3)}`, meio, l.base + 18, { cor: D.SUAVE, tamanho: 13 });
      });
      if (selo === "carga" || aberto) {
        // O nível final, tracejado nos dois.
        const y = l.base - altura(l, r.V);
        D.traco(g, [[xs[0] - 8, y], [l.x2 + larguras[1] + 8, y]], D.BRANCO, 1.2, [6, 5]);
      }

      // A barra da energia: o que ficou, e o que virou calor.
      const [bx, bw] = [l.e.x + (l.estreito ? 6 : 40), l.e.w - (l.estreito ? 12 : 80)];
      const U = r.antes ? (r.depois + r.perda * resto() ** 2) / r.antes : 0;
      const y = l.barraY;
      g.fillStyle = "rgb(255 155 113 / .13)";
      g.fillRect(bx, y, bw, 22);
      g.fillStyle = D.LARANJA;
      g.fillRect(bx, y, bw * U, 22);
      D.traco(g, [[bx, y], [bx + bw, y], [bx + bw, y + 22], [bx, y + 22], [bx, y]], D.SUAVE, 1.4);
      const agora = r.depois + r.perda * resto() ** 2;
      D.letra(g, `Energia: ${u(agora, "J", 3)}`, bx, y - 12, { lado: "left", tamanho: 13, peso: 600 });
      if (aberto && r.perda > 0) {
        const falta = r.perda * (1 - resto() ** 2);
        D.letra(g, `virou calor: ${u(falta, "J", 3)}`, bx + bw, y - 12, { lado: "right", tamanho: 13, cor: D.LARANJA });
        if (!parado) for (let n = 0; n < 26; n++) {
          const vida = (tempo * (0.35 + 0.3 * sorteio(n, 1)) + sorteio(n, 2)) % 1;
          const x = bx + bw * (U + (1 - U) * sorteio(n, 3));
          P.comAlfa(g, (1 - vida) * (parte < 1 ? 1 : 0.55), () => D.disco(g, x + 4 * sin(tempo * 3 + n), y + 18 - 40 * vida, 2.4, D.LARANJA));
        }
      }
      if (parte < 1 || s.mexendo) grafico();
      return s.mexendo || (aberto && parte < 1) || (!parado && (aberto || ler().V1 + ler().V2 > 0));
    }

    // ---- O gráfico: a corrente e a potência no fio
    const caixa = criar("div");
    const comandos = criar("div", "controles");
    const resistencia = Comum.regua("Resistência do fio", { menor: -3, maior: 8, passo: 0.01, valor: 2, texto: valor => u(ler() ? Number((10 ** valor).toPrecision(3)) : 1, "Ω", 3), aoMudar: valor => app.trocar({ R: Number((10 ** valor).toPrecision(3)) }, { guardar: false }), aoSoltar: () => app.guardar() });
    const dito = criar("span");
    comandos.append(resistencia.caixa, dito);
    const tela = Grafico.criar(190, "Corrente e potência no fio enquanto as cargas se juntam.");
    caixa.append(comandos, tela.canvas);
    function grafico() {
      tela.pintar((g, largura, alta) => {
        const { R } = ler();
        const estreito = largura < 620;
        const fim = 5 * r.tau;
        const w = estreito ? largura - 74 : (largura - 170) / 2;
        const y = { y: 28, h: alta - 70 };
        const desenha = (area, nome, unidade, valor, comparar) => {
          const pico = abs(valor(0)) || 1;
          const [de, ate] = valor(0) < 0 ? [-pico * 1.1, 0] : [0, pico * 1.1];
          const { X, Y } = Grafico.eixos(g, area, { de: 0, ate: fim, nome: "tempo", unidade: "s" }, { de, ate, nome, unidade });
          const pontos = f => Array.from({ length: 81 }, (_, n) => [X(fim * n / 80), Y(f(fim * n / 80))]);
          if (comparar) {
            g.fillStyle = "rgb(255 155 113 / .28)";
            g.beginPath();
            for (const [px, py] of pontos(valor)) g.lineTo(px, py);
            g.lineTo(X(fim), Y(0));
            g.lineTo(X(0), Y(0));
            g.fill();
            Grafico.curva(g, area, pontos(comparar), Grafico.CURVAS[2]);
            D.letra(g, `área: ${u(r.perda, "J", 3)}`, area.x + area.w * 0.62, area.y + area.h * 0.24, { cor: D.LARANJA, tamanho: 14, peso: 600 });
            D.letra(g, "tracejado: com o dobro de R", area.x + area.w * 0.62, area.y + area.h * 0.24 + 19, { cor: D.SUAVE, tamanho: 12 });
          }
          Grafico.curva(g, area, pontos(valor), Grafico.CURVAS[0]);
          if (ler().aberta && parte < 1) D.disco(g, X(fim * min(1, parte * 1.2)), Y(valor(fim * min(1, parte * 1.2))), 5, D.LARANJA);
        };
        const potencia = (quando, vezes = 1) => r.degrau ** 2 / (R * vezes) * exp(-2 * quando / (r.tau * vezes));
        if (!estreito) desenha({ x: 60, w, ...y }, "corrente", "A", quando => r.corrente * exp(-quando / r.tau));
        desenha({ x: estreito ? 60 : largura / 2 + 56, w, ...y }, "potência no fio, RI²", "W", quando => potencia(quando), quando => potencia(quando, 2));
      });
    }
    const tira = { caixa, atualizar() {
      resistencia.atualizar(Math.log10(ler().R));
      dito.textContent = `τ = ${u(r.tau, "s", 3)}`;
      grafico();
    } };

    // ---- Mouse e teclado
    function sob(x, y, folga) {
      const l = lugar();
      if (hypot(x - l.meio, y - l.cano) < 24 + folga) return { id: "torneira", clicar: torneira };
      const e = ler();
      for (const n of [1, 2]) {
        const [x0, w] = [l[`x${n}`], l[`w${n}`]];
        const fora = n === 1 ? x0 : x0 + w; // a parede que se move
        const id = `t${n}`;
        const solta = () => {
          arrastando = false;
          ajustarEscala();
        };
        if (abs(x - fora) < 9 + folga && y > l.base - l.alto && y < l.base) return { id, cursor: "ew-resize", soltar: solta, mover(_, __, dx) {
          arrastando = true;
          mudar({ [`C${n}`]: Comum.limpo(limita(limita(w + (n === 1 ? -dx : dx), l.maior * 0.06, l.maior) / l.maior * escala.C, ...C_FAIXA)) }, { guardar: false });
        } };
        if (x > x0 - 4 && x < x0 + w + 4 && y > l.base - l.alto - 30 && y < l.base + 28) return { id, cursor: "ns-resize", soltar: solta, mover(_, __, ___, dy) {
          arrastando = true;
          const V = limita((altura(l, e[`V${n}`]) - dy) / l.cheio, 0, 1.22) * escala.V;
          mudar({ [`V${n}`]: V < escala.V * 0.012 ? 0 : Number(V.toPrecision(3)) }, { guardar: false });
        } };
      }
      return null;
    }
    function alvos() {
      const l = lugar();
      const [V1, V2] = [ler().V1, ler().V2];
      const passo = n => (dx, dy) => (dy ? mudar({ [`V${n}`]: Comum.limpo(limita(ler()[`V${n}`] - dy * escala.V / 24, 0, 1e9)) }) : mudar({ [`C${n}`]: Comum.limpo(limita(ler()[`C${n}`] * 1.05 ** dx, ...C_FAIXA)) }));
      return [
        { id: "t1", x: l.x1 + l.w1 / 2, y: l.base - l.alto / 2, rotulo: `Tanque 1: ${u(ler().C1, "F", 3)} a ${u(V1, "V", 3)}. Setas para cima e para baixo mudam a tensão; para os lados, a capacitância.`, setas: passo(1) },
        { id: "torneira", x: l.meio, y: l.cano, rotulo: ler().aberta ? "Torneira aberta. Enter fecha e volta ao começo." : "Torneira fechada. Enter abre.", abrir: torneira },
        { id: "t2", x: l.x2 + l.w2 / 2, y: l.base - l.alto / 2, rotulo: `Tanque 2: ${u(ler().C2, "F", 3)} a ${u(V2, "V", 3)}.`, setas: passo(2) }
      ];
    }
    const ligacao = Comum.interruptor([[false, "Ligar + com +"], [true, "Ligar + com −"]], contrario => contrario !== ler().contrario && mudar({ contrario }), "Ligação");
    const abre = botao("Abrir a torneira", torneira);
    const extras = criar("div", "do-exp");
    extras.append(ligacao.caixa, abre);

    const frases = {
      carga: () => `A carga total é a mesma antes e depois: ${u(r.Q, "C", 3)}.${ler().contrario ? " As de sinal contrário se cancelam." : ""}`,
      perda: () => (r.antes ? `De ${u(r.antes, "J", 3)}, sobram ${u(r.depois, "J", 3)}: ${n4(100 * r.perda / r.antes, 3)}% vira calor no fio.` : "Não há energia guardada."),
      resistencia: () => `Com outro R, muda só o tempo. A área sob a curva da potência continua ${u(r.perda, "J", 3)}.`
    };
    return {
      mudou, desenhar, sob, alvos,
      barra() {
        ligacao.atualizar(ler().contrario);
        abre.textContent = ler().aberta ? "Voltar ao começo" : "Abrir a torneira";
        return extras;
      },
      tira: () => tira,
      caixas: () => [],
      espacoTecla: torneira,
      existe: id => ["t1", "t2"].includes(id),
      ficha(id, quadro) {
        const n = id[1];
        return Comum.ficha(quadro, `Tanque ${n}`, [
          [Comum.campo("Capacitância", "F", C_FAIXA, "de 1 fF a 10 000 F", ler()[`C${n}`], C => mudar({ [`C${n}`]: C })), () => ler()[`C${n}`]],
          [Comum.campo("Tensão antes", "V", [0, 1e9], "de 0 V a 1 000 MV", ler()[`V${n}`], V => mudar({ [`V${n}`]: V })), () => ler()[`V${n}`]]
        ]);
      },
      selos: () => [["carga", "A carga total não muda"], ["perda", `Vira calor: ${u(r.perda, "J", 3)}`], ["resistencia", "A perda não depende de R"]].map(([id, texto]) => ({ id, texto, ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => `${ler().aberta ? "" : "<small>Depois de abrir:</small> "}<i>V</i> = ${u(r.V, "V", 3)}`,
      frase: () => (selo ? frases[selo]() : ""),
      dica: () => (ler().aberta ? "Os níveis se igualaram. Repare na barra da energia." : "Clique na torneira. Arraste o nível ou a parede de um tanque."),
      conta() {
        const { C1, C2, V1, V2, R, contrario } = ler();
        const mais = contrario ? "−" : "+";
        const degrau = u(r.degrau, "V");
        return Comum.cartoes([
          ["A carga total", `<p>Ligados assim, os dois formam um condutor de cada lado. A carga só muda de lugar.</p>${linha(`<i>Q</i> = <i>C</i><sub>1</sub><i>V</i><sub>1</sub> ${mais} <i>C</i><sub>2</sub><i>V</i><sub>2</sub> = ${u(abs(r.Q1), "C")} ${mais} ${u(abs(r.Q2), "C")} = <b>${u(r.Q, "C")}</b>`)}`, true],
          ["A tensão final", linha(`<i>V</i> = ${fracao("<i>Q</i>", "<i>C</i><sub>1</sub> + <i>C</i><sub>2</sub>")} = ${fracao(u(r.Q, "C"), u(C1 + C2, "F"))} = <b>${u(r.V, "V")}</b>`) + (r.V < 0 ? "<p>O sinal negativo diz que venceu a carga do segundo tanque.</p>" : ""), true],
          ["A energia, antes e depois", linha(`<i>U</i><sub>antes</sub> = ½<i>C</i><sub>1</sub><i>V</i><sub>1</sub>² + ½<i>C</i><sub>2</sub><i>V</i><sub>2</sub>² = ½ · ${u(C1, "F")} · (${u(V1, "V")})² + ½ · ${u(C2, "F")} · (${u(V2, "V")})² = <b>${u(r.antes, "J")}</b>`) + linha(`<i>U</i><sub>depois</sub> = ½(<i>C</i><sub>1</sub> + <i>C</i><sub>2</sub>)<i>V</i>² = <b>${u(r.depois, "J")}</b>`), true],
          ["Para onde foi a diferença", `<p>Ela esquenta o fio. Só depende das capacitâncias e do degrau entre os níveis${contrario ? ", que aqui é <i>V</i><sub>1</sub> + <i>V</i><sub>2</sub>" : ""}:</p>${linha(`Δ<i>U</i> = ½ · ${fracao("<i>C</i><sub>1</sub><i>C</i><sub>2</sub>", "<i>C</i><sub>1</sub> + <i>C</i><sub>2</sub>")} · (Δ<i>V</i>)² = ½ · ${u(r.serie, "F")} · (${degrau})² = <b>${u(r.perda, "J")}</b>`)}`],
          ["Por que R não importa", `<p>Um fio mais resistente deixa passar menos corrente, por mais tempo. As duas mudanças se compensam:</p>${linha(`τ = <i>R</i> · ${fracao("<i>C</i><sub>1</sub><i>C</i><sub>2</sub>", "<i>C</i><sub>1</sub> + <i>C</i><sub>2</sub>")} = ${u(R, "Ω")} · ${u(r.serie, "F")} = ${u(r.tau, "s")}`)}${linha(`<i>I</i>(<i>t</i>) = ${fracao("Δ<i>V</i>", "<i>R</i>")} e<sup>−<i>t</i>/τ</sup>, começando em ${u(r.corrente, "A")}`)}${linha(`área de <i>RI</i>² = ${fracao("(Δ<i>V</i>)²", "<i>R</i>")} · ${fracao("τ", "2")} = <b>${u(r.perda, "J")}</b>`)}`]
        ]);
      },
      descricao: () => "Dois tanques ligados por uma torneira.",
      lista: () => [`Tanque 1: ${u(ler().C1, "F")} a ${u(ler().V1, "V")}`, `Tanque 2: ${u(ler().C2, "F")} a ${u(ler().V2, "V")}${ler().contrario ? ", com os polos trocados" : ""}`, `Torneira ${ler().aberta ? "aberta" : "fechada"}`, `Tensão final: ${u(r.V, "V")}`, `Energia: ${u(r.antes, "J")} antes, ${u(r.depois, "J")} depois`],
      planilha: () => ["juntar-cargas.csv", [["t (s)", "V1 (V)", "V2 (V)", "I (A)", "RI² (W)"], ...Array.from({ length: 101 }, (_, n) => {
        const quando = 5 * r.tau * n / 100;
        const f = exp(-quando / r.tau);
        return [quando, r.V + (ler().V1 - r.V) * f, r.V + (sinal() * ler().V2 - r.V) * f, r.corrente * f, ler().R * (r.corrente * f) ** 2];
      })]],
      exemplo(caso) {
        selo = caso.selo ?? null;
        s.esquecer();
        ajustarEscala(true);
      },
      voltou() { parte = ler().aberta ? 1 : 0; },
      fechar() { arrastando = false; }
    };
  }
  return { inicial, serve, montar };
})();

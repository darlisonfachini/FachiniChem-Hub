// O modo Força entre fios: dois fios paralelos em 3D. No palco, a distância é a unidade; os números usam metros.
const ModoForca = (() => {
  const D = Desenho;
  const { u, metros, limita, entre, limpo, campo, fracao, linha } = Comum;
  const { soma, vezes } = Vetores;
  const { abs, log10, PI, cos, sin, sign, max } = Math;
  const MEIA = 1.05; // meia altura dos fios no palco
  const inicial = () => ({ I1: 10, I2: 10, d: 0.05, mostrar: { campo1: true, campo2: false, forcas: true } });
  const serve = e => entre(e.I1, -1e4, 1e4) && entre(e.I2, -1e4, 1e4) && entre(e.d, 0.999e-3, 100.1) && Boolean(e.mostrar);
  // 1, 2, 5, 10…: o fundo de escala da distância. O fio anda no palco sem que a vista mude a cada passo.
  function fundoDeEscala(d) {
    const base = 10 ** Math.floor(log10(d) + 1e-9);
    return base * [1, 2, 5, 10].find(n => n * base >= d * 0.9999);
  }

  function montar(app, ler) {
    const palco = Palco3D.montar(app);
    const { camera } = palco;
    let selo = null;
    let fase = 0;
    let falta = true;
    let escala = 0;
    let conta = null;
    let marca = "";
    const anda = Comum.suaves(0.16);

    function mudou() {
      const { I1, I2, d } = ler();
      const F = Calculo.forcaEntreFios(I1, I2, d); // positiva: atraem-se
      conta = { F, B1: Calculo.MU0 * I1 / (2 * PI * d), B2: Calculo.MU0 * I2 / (2 * PI * d) };
      escala = fundoDeEscala(d);
      if (selo && !quais().includes(selo)) selo = null;
    }
    const historico = () => ler().I1 === 1 && ler().I2 === 1 && ler().d === 1;
    const quais = () => [conta.F > 0 && "atraem", conta.F < 0 && "repelem", conta.F && "volta", historico() && "ampere"].filter(Boolean);
    function vistaInicial() {
      Object.assign(camera, { giro: -PI / 2 + 0.5, subida: 0.3 });
      falta = true;
      app.pedir();
    }

    // A curva do fio n (1 ou 2): presa nas pontas, com a barriga para o lado da força.
    const lugar = { x: 1, barriga: 0 };
    const eixo = (n, z) => [(n === 1 ? -1 : 1) * (lugar.x / 2 - lugar.barriga * (1 - (z / MEIA) ** 2)), 0, z];
    const fio = n => Array.from({ length: 25 }, (_, k) => eixo(n, MEIA * (k / 12 - 1)));
    function anel(n, r) {
      const [x] = eixo(n, 0);
      return Array.from({ length: 65 }, (_, k) => [x + r * cos(k * PI / 32), r * sin(k * PI / 32), 0]);
    }
    function desenhar(g, w, h, dt) {
      const { I1, I2, d, mostrar } = ler();
      anda.comecar(dt);
      lugar.x = anda.vai("x", 1.7 * d / escala, 1);
      const forte = conta.F ? limita((log10(abs(conta.F)) + 8) / 9, 0.12, 1) : 0;
      lugar.barriga = anda.vai("barriga", sign(conta.F) * forte * 0.24 * 1.7 * d / escala, 0.2);
      if (falta) {
        falta = false;
        palco.acertar();
        camera.enquadrar([[-1.15, -0.4, -1], [1.15, 0.4, 1], [-1.15, 0.4, 1], [1.15, -0.4, -1]], [w - (app.comFicha() ? 268 : 0) - 60, h - 110]);
        app.mostrarAlvos();
      } else palco.acertar();
      const nova = JSON.stringify([lugar, I1, I2, mostrar, app.sobre, app.escolhida]);
      if (nova !== marca) {
        marca = nova;
        const cor = n => (app.sobre === `fio${n}` || app.escolhida === `fio${n}` ? "#f1f0ee" : "#bcb8b1");
        palco.tubos("fios", [1, 2].map(n => ({ pontos: fio(n), raio: 0.026, cor: cor(n) })));
        const lista = [];
        const bicos = [];
        for (const n of [1, 2]) {
          const I = n === 1 ? I1 : I2;
          if (!mostrar[`campo${n}`] || !I) continue;
          for (const r of [0.3, 0.6, 1].map(parte => parte * lugar.x)) {
            lista.push({ pontos: anel(n, r), cor: n === 1 ? "#ff9b71" : "#ffd2bc", opacidade: 0.75 });
            for (const k of [8, 40]) {
              const [x] = eixo(n, 0);
              const s = sign(I);
              bicos.push({ p: [x + r * cos(k * PI / 32), r * sin(k * PI / 32), 0], u: [-s * sin(k * PI / 32), s * cos(k * PI / 32), 0], raio: 0.03, longo: 0.1, cor: n === 1 ? "#ff9b71" : "#ffd2bc" });
            }
          }
        }
        palco.linhas("campo", lista);
        palco.bicos("campo", bicos);
      }
      const parado = Ciclo.parado();
      if (!parado) fase += dt * 0.25;
      palco.bolas("corrente", [1, 2].flatMap(n => {
        const I = n === 1 ? I1 : I2;
        return I ? Curvas.andar({ pontos: fio(n), fechado: false }, 9, fase * sign(I)).map(p => ({ p, raio: 0.045, cor: D.LARANJA })) : [];
      }));
      palco.pintar();
      setas(g, mostrar, forte);
      return anda.mexendo || (!parado && Boolean(I1 || I2));
    }
    // Uma seta de "longo" unidades do palco, com o nome na ponta.
    function seta(g, p, lado, longo, cor, nome, largura = 4.5) {
      const [a, b] = [camera.paraTela(p), camera.paraTela(soma(p, vezes(lado, longo)))];
      D.seta(g, a[0], a[1], b[0], b[1], D.FUNDO, largura + 4);
      D.seta(g, a[0], a[1], b[0], b[1], cor, largura);
      const longe = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      D.letra(g, nome, b[0] + 17 * (b[0] - a[0]) / longe, b[1] + 15 * (b[1] - a[1]) / longe, { cor, tamanho: 16, peso: 600 });
    }
    function setas(g, mostrar, forte) {
      const { I1, I2, d } = ler();
      const [p1, p2] = [eixo(1, 0), eixo(2, 0)];
      if (mostrar.campo1 && I1) seta(g, p2, [0, sign(I1), 0], 0.55, D.LARANJA, "B₁");
      if (mostrar.campo2 && I2) seta(g, p1, [0, -sign(I2), 0], 0.55, "#ffd2bc", "B₂");
      if (mostrar.forcas && conta.F) {
        const longo = 0.22 + 0.2 * forte;
        // Atraindo, as setas apontam para dentro; elas saem de cima do meio para não cobrir B.
        const dentro = sign(conta.F);
        seta(g, eixo(1, 0.45), [dentro, 0, 0], longo, D.BRANCO, "F");
        seta(g, eixo(2, 0.45), [-dentro, 0, 0], longo, D.BRANCO, "F");
      }
      for (const [n, I] of [[1, I1], [2, I2]]) {
        const [x, y] = camera.paraTela(eixo(n, MEIA));
        D.letra(g, `I${n === 1 ? "₁" : "₂"} = ${u(I, "A", 3)}`, x + (n === 1 ? -10 : 10), y - 14, { lado: "center", tamanho: 14, peso: 600 });
      }
      const [a, b] = [camera.paraTela(eixo(1, -MEIA)), camera.paraTela(eixo(2, -MEIA))];
      const y = max(a[1], b[1]) + 14;
      D.traco(g, [[a[0], y - 5], [a[0], y + 5]], D.SUAVE, 1.4);
      D.traco(g, [[b[0], y - 5], [b[0], y + 5]], D.SUAVE, 1.4);
      D.traco(g, [[a[0], y], [b[0], y]], D.SUAVE, 1.4);
      D.letra(g, `d = ${metros(d, 3)}`, (a[0] + b[0]) / 2, y + 14, { cor: D.SUAVE, tamanho: 14 });
    }

    // ---- Mouse e teclado
    function porDistancia(nova, opcoes) {
      app.trocar({ d: Number(limita(nova, 1e-3, 100).toPrecision(3)) }, opcoes);
    }
    function sob(x, y, folga) {
      for (const n of [1, 2]) {
        const pontos = fio(n).map(p => camera.paraTela(p));
        const perto = pontos.some(([a, b], k) => {
          const [c, e] = pontos[k + 1] || [a, b];
          const t = limita(((x - a) * (c - a) + (y - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2 || 1), 0, 1);
          return Math.hypot(x - a - t * (c - a), y - b - t * (e - b)) < 11 + folga;
        });
        if (!perto) continue;
        // A escala fica a do começo do arraste.
        const { d } = ler();
        const porUnidade = escala / 1.7;
        const { direita } = camera.eixos();
        const anda1 = camera.porMetro(eixo(n, 0)) * direita[0];
        return { id: `fio${n}`, cursor: "ew-resize", mover(px) {
          if (abs(anda1) < 8) return;
          porDistancia(limita(d + (n === 1 ? -2 : 2) * (px - x) / anda1 * porUnidade, 0.15 * escala, 2 * escala), { guardar: false });
        } };
      }
      return null;
    }
    const alvos = () => [1, 2].map(n => {
      const [x, y] = camera.paraTela(eixo(n, -0.4));
      return { id: `fio${n}`, x, y, rotulo: `Fio ${n}, ${u(ler()[`I${n}`], "A", 3)}. Setas para os lados mudam a distância.`, setas: (dx, dy) => porDistancia(ler().d * 1.1 ** ((n === 1 ? -dx : dx) - dy)) };
    });
    const nome = { atraem: () => "Atraem-se", repelem: () => "Repelem-se", volta: () => "Ação e reação", ampere: () => "Era a definição do ampere" };
    const frases = {
      atraem: () => "Correntes no mesmo sentido se atraem. A curva dos fios é ilustrativa.",
      repelem: () => "Correntes contrárias se repelem. A curva dos fios é ilustrativa.",
      volta: () => `Cada fio sente ${u(abs(conta.F), "N/m", 3)}, mesmo com correntes diferentes: as forças são iguais e contrárias.`,
      ampere: () => "Até 2019, 1 A era a corrente que dava 2 × 10⁻⁷ N por metro nestes fios. Hoje ele vem da carga do elétron."
    };
    const ver = (id, titulo, tecla, figura) => ({ id, nome: titulo, tecla, figura, ligada: ler().mostrar[id], clicar: () => app.trocar({ mostrar: { ...ler().mostrar, [id]: !ler().mostrar[id] } }) });
    function cartoes() {
      const { I1, I2, d } = ler();
      const [a, b] = [u(abs(I1), "A"), u(abs(I2), "A")];
      const [B1, B2, F] = [abs(conta.B1), abs(conta.B2), abs(conta.F)].map((valor, n) => u(valor, n < 2 ? "T" : "N/m"));
      if (!conta.F) return [["Sem força", "<p>Um dos fios está sem corrente. Ele não sente força, e o outro também não.</p>", true]];
      return [
        ["O campo do fio 1 no lugar do fio 2", `<p>O fio 1 cria um campo que dá voltas em torno dele. À distância <i>d</i>, onde está o fio 2:</p>${linha(`<i>B</i><sub>1</sub> = ${fracao("μ<sub>0</sub><i>I</i><sub>1</sub>", "2π<i>d</i>")} = ${fracao(`1,257 × 10⁻⁶ T·m/A · ${a}`, `2π · ${metros(d)}`)} = <b>${B1}</b>`)}`, true],
        ["A força no fio 2", `<p>O campo é perpendicular ao fio 2. Em cada metro dele:</p>${linha(`${fracao("<i>F</i>", "<i>L</i>")} = <i>I</i><sub>2</sub><i>B</i><sub>1</sub> = ${b} · ${B1} = <b>${F}</b>`)}<p>As correntes têm ${conta.F > 0 ? "o mesmo sentido, e a força puxa o fio 2 para o fio 1" : "sentidos contrários, e a força empurra o fio 2 para longe"}.</p>`, true],
        ["A volta, igual e contrária", `<p>O fio 2 também cria campo, e o fio 1 sente a mesma força, para o outro lado:</p>${linha(`${fracao("<i>F</i>", "<i>L</i>")} = <i>I</i><sub>1</sub><i>B</i><sub>2</sub> = ${a} · ${B2} = <b>${F}</b>`)}`, true]
      ];
    }
    return {
      camera: { girar: camera.girar, aproximar: camera.aproximar },
      mudou, desenhar, sob, alvos,
      abrir() { palco.mostrar(true); },
      fechar() { palco.mostrar(false); },
      imagem3d: (g, w, h) => palco.copiar(g, w, h),
      caixas: () => [["Mostrar", [
        ver("campo1", "Campo do fio 1", "1", '<ellipse cx="12" cy="13" rx="10" ry="5"/><path d="M12 2v22M27 2v22"/>'), ver("campo2", "Campo do fio 2", "2", '<ellipse cx="22" cy="13" rx="10" ry="5"/><path d="M22 2v22M7 2v22"/>'),
        ver("forcas", "Forças", "F", '<path d="M4 3v20M30 3v20M4 13h9M10 9.500l4 3.500-4 3.500M30 13h-9M24 9.500L20 13l4 3.500"/>'),
        { id: "vista", nome: "Vista inicial", tecla: "V", figura: '<path d="M5 10V5h6M23 5h6v5M29 16v5h-6M11 21H5v-5"/>', clicar: vistaInicial }
      ]]],
      editar: () => [{ id: "inverter", nome: `Inverter a corrente do fio ${app.escolhida === "fio1" ? 1 : 2}`, tecla: "I", figura: '<path d="M6 9h20M21 4l5 5-5 5M28 19H8M13 14l-5 5 5 5"/>', clicar: () => (app.escolhida === "fio1" ? app.trocar({ I1: -ler().I1 }) : app.trocar({ I2: -ler().I2 })) }],
      existe: id => id === "fio1" || id === "fio2",
      ficha(id, quadro) {
        const corrente = (rotulo, qual) => [campo(rotulo, "A", [-1e4, 1e4], "de −10 000 a 10 000 A", ler()[qual], valor => app.trocar({ [qual]: valor })), () => ler()[qual]];
        const lista = [corrente("Corrente do fio 1", "I1"), corrente("Corrente do fio 2", "I2")];
        return Comum.ficha(quadro, "Os dois fios", [...(id === "fio2" ? lista.reverse() : lista), [campo("Distância", "m", [1e-3, 100], "de 1 mm a 100 m", ler().d, d => app.trocar({ d })), () => ler().d]]);
      },
      selos: () => quais().map(id => ({ id, texto: nome[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => `<i>F</i>/<i>L</i> = ${u(abs(conta.F), "N/m", 3)}`,
      frase: () => (selo ? frases[selo]() : ""),
      dica: () => "Arraste um fio para mudar a distância. Clique nele para mudar a corrente.",
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => "Dois fios paralelos em 3D. As setas giram a vista.",
      lista: () => [`Fio 1: ${u(ler().I1, "A")}`, `Fio 2: ${u(ler().I2, "A")}`, `Distância: ${metros(ler().d)}`, `Força por metro: ${u(abs(conta.F), "N/m")}${conta.F > 0 ? ", de atração" : conta.F < 0 ? ", de repulsão" : ""}`],
      planilha: () => ["forca-entre-fios.csv", [["distância (m)", "força por metro (N/m)"], ...Array.from({ length: 100 }, (_, n) => ler().d * (0.2 + 0.05 * n)).map(d => [limpo(d), Calculo.forcaEntreFios(ler().I1, ler().I2, d)])]],
      exemplo(caso) {
        selo = caso.selo ?? null;
        anda.esquecer();
        mudou();
        vistaInicial();
      }
    };
  }
  return { inicial, serve, montar };
})();

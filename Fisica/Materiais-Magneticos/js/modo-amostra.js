// Modo 1: a amostra. Pendurada por um fio entre dois polos desiguais, ou solta no ar em cima de uma bobina.
const ModoAmostra = (() => {
  const D = Desenho;
  const { u, n4, campo, escolha, limita, entre, limpo, fracao, linha } = Comum;
  const { MU0, G } = Calculo;
  const { PI, sin, cos, atan, abs, max, min, sqrt, log, exp, hypot, round } = Math;
  const CAMPO_MAX = 20;
  const inicial = () => ({ tipo: "dia", nome: "Água", chi: -9.1e-6, rho: 997, V: 1e-6, B: 1, grad: 10, cena: "fio", lente: true, mostrar: { lupa: true, linhas: true, setas: true } });
  const TIPOS = ["dia", "para", "ferro", "nada"];
  const serve = e => TIPOS.includes(e.tipo) && (e.nome === "" || AMOSTRAS.some(({ nome }) => nome === e.nome)) && entre(e.chi, -0.01, 0.01) && entre(e.rho, 0.01, 30000) && entre(e.V, 1e-9, 1e-3) && entre(e.B, 0, CAMPO_MAX) && entre(e.grad, 0, 5000) &&
    ["fio", "ar"].includes(e.cena) && typeof e.lente === "boolean" && ["lupa", "linhas", "setas"].every(id => typeof e.mostrar?.[id] === "boolean");
  const T2m = (valor, algarismos = 4) => `${n4(valor, algarismos)} T²/m`;

  function montar(app, ler) {
    const suave = Comum.suaves(0.16);
    const soltos = Lupa.criarSoltos(130);
    const dominios = Lupa.criarDominios();
    let selo = null;
    let tempo = 0;
    let ampliado = 20;
    let segurando = false;
    let conta = null;
    let naTela = null;
    const comChi = () => ["dia", "para"].includes(ler().tipo);
    const daLista = () => AMOSTRAS.find(({ nome }) => nome === ler().nome) || { jeito: "solido", spins: 1, T: 298.15 };
    const produto = () => ler().B * ler().grad;

    function mudou() {
      const { chi, B, grad, rho, V, tipo } = ler();
      conta = comChi() ? { ...Calculo.amostra(chi, B), f: Calculo.forca(chi, B, grad), precisa: Calculo.paraLevitar(chi, rho) } : { ...Calculo.amostra(0, B), f: 0, precisa: Infinity };
      conta.F = conta.f * V;
      conta.angulo = atan(conta.f / (rho * G)); // positivo: para o campo forte
      // O aumento da inclinação é um número redondo. Não muda enquanto a pessoa arrasta.
      if (!segurando) ampliado = abs(conta.angulo) > 1e-12 ? limita(redondo(0.42 / abs(conta.angulo)), 1, 1e6) : 1;
      if (selo && !quais().includes(selo)) selo = null;
      if (tipo === "ferro") conta.dominios = Dominios.levar(Dominios.desmagnetizado(), min(3, B * 6) * 80, Dominios.MATERIAIS.ferro).estado;
    }
    function redondo(valor) {
      const base = 10 ** Math.floor(Math.log10(valor));
      return [5, 2, 1].find(n => n * base <= valor) * base;
    }
    // O quanto a lupa exagera o alinhamento: o real é o de um elétron solto por átomo.
    function lupaDosSoltos() {
      const { spins, T } = daLista();
      const real = Calculo.alinhamento(spins, ler().B, T);
      const vezes = real > 0 ? max(1, redondo(min(200, 0.92 / real))) : 200;
      return { real, vezes, media: min(0.95, real * vezes) };
    }

    // ---- Cena 1: o fio entre os polos. O polo pontudo, à esquerda, tem o campo mais forte.
    function doFio(g, caixa) {
      const { B, tipo, mostrar } = ler();
      const [cx, w] = [caixa.x + caixa.w / 2, caixa.w];
      const y0 = caixa.y + 22;
      const alto = caixa.h - (mostrar.setas ? (app.estreito() ? 118 : 150) : 40);
      const cy = y0 + alto * 0.66;
      const perto = suave.vai("polo", sqrt(B / CAMPO_MAX), 1);
      const folga = min(w * 0.36, 190) - perto * min(w * 0.36, 190) * 0.52; // do meio até a face de cada polo
      const largo = w / 2 - 6;
      const meia = min(58, alto * 0.24);
      if (mostrar.linhas && B > 0) linhasDoFio(g, cx, cy, folga, meia, B);
      polos(g, cx, cy, folga, largo, meia);
      const fio = cy - y0 - 16;
      const grudado = tipo === "ferro" && B > 0;
      const raio = min(26, folga * 0.42);
      const alvo = grudado ? -Math.asin(limita((folga - raio * 0.75) / fio, -0.95, 0.95)) : -limita(conta.angulo * ampliado, -1.2, 1.2);
      const limite = Math.asin(limita((folga - raio * 1.25) / fio, 0, 0.95));
      const angulo = suave.vai("angulo", limita(alvo, -limite, limite), 0.3);
      const [px, py] = [cx + fio * sin(angulo), y0 + 10 + fio * cos(angulo)];
      D.traco(g, [[cx - 40, y0 + 8], [cx + 40, y0 + 8]], D.SUAVE, 3);
      if (tipo !== "nada") {
        D.traco(g, [[cx, y0 + 10], [cx, y0 + 10 + fio]], "rgb(241 240 238 / .25)", 1.2, [4, 6]);
        D.traco(g, [[cx, y0 + 10], [px, py - raio]], D.SUAVE, 1.6);
        peca(g, px, py, raio, angulo);
        if (conta.f) {
          const lado = conta.f > 0 ? -1 : 1;
          const longa = 26 + 26 * min(1, abs(alvo) / 0.42);
          D.seta(g, px + lado * (raio + 3), py, px + lado * (raio + 3 + longa), py, lado < 0 ? D.LARANJA : D.AZUL, 4);
        }
      }
      if (comChi() && conta.f) D.letra(g, abs(alvo) > limite ? "encostou no polo" : ampliado > 1 ? `inclinação ampliada ${Lupa.vezes(ampliado)}` : "inclinação de verdade, sem ampliar", cx, y0 - 8, { cor: D.SUAVE, tamanho: 12.5 });
      naTela = { ...naTela, amostra: [px, py], raio, polos: [[cx - folga - 34, cy], [cx + folga + 34, cy]], folga, cx, cy, meia, passo: min(w * 0.36, 190) };
      return [px, py];
    }
    function polos(g, cx, cy, folga, largo, meia) {
      const aceso = app.sobre === "polo" || app.escolhida === "polo";
      for (const lado of [-1, 1]) {
        const face = cx + lado * folga;
        const fundo = cx + lado * max(largo, folga + 24);
        g.fillStyle = lado < 0 ? "#6d3f2d" : "#2f4d60";
        g.strokeStyle = aceso ? D.LARANJA : lado < 0 ? "#c9805f" : "#6d97b3";
        g.lineWidth = aceso ? 2.6 : 1.8;
        g.beginPath();
        // Um polo pontudo e um reto: é isso que deixa o campo desigual.
        if (lado < 0) for (const [x, y] of [[fundo, cy - meia], [max(fundo, face - meia * 0.8), cy - meia], [face, cy - 7], [face, cy + 7], [max(fundo, face - meia * 0.8), cy + meia], [fundo, cy + meia]]) g.lineTo(x, y);
        else for (const [x, y] of [[fundo, cy - meia * 1.25], [face, cy - meia * 1.25], [face, cy + meia * 1.25], [fundo, cy + meia * 1.25]]) g.lineTo(x, y);
        g.closePath();
        g.fill();
        g.stroke();
        const meio = limita(face + lado * 26, cx - largo + 10, cx + largo - 10);
        D.letra(g, lado < 0 ? "N" : "S", meio, cy, { tamanho: 17, peso: 700, contorno: false });
      }
    }
    function linhasDoFio(g, cx, cy, folga, meia, B) {
      const forca = 0.2 + 0.5 * min(1, B / 3);
      for (let k = -4; k <= 4; k++) {
        const [a, b] = [cy + k * 1.6, cy + k * meia * 0.29];
        const pontos = Array.from({ length: 25 }, (_, n) => {
          const t = n / 24;
          return [cx - folga + 2 * folga * t, a + (b - a) * (1 - (1 - t) ** 2.2) + k * meia * 0.12 * sin(PI * t)];
        });
        D.traco(g, pontos, `rgb(241 240 238 / ${forca})`, 1.3);
        const [p, q] = [pontos[17], pontos[18]];
        D.seta(g, p[0] - 5, p[1] - (q[1] - p[1]) * 0.6, q[0] + 3, q[1], `rgb(241 240 238 / ${forca + 0.15})`, 1.2);
      }
    }
    // A peça: bloco, frasco ou balão. O vidro não entra na conta.
    function peca(g, x, y, raio, giro = 0) {
      const { tipo } = ler();
      const jeito = tipo === "ferro" ? "solido" : daLista().jeito;
      const aceso = app.sobre === "amostra" || app.escolhida === "amostra";
      g.save();
      g.translate(x, y);
      g.rotate(-giro);
      g.strokeStyle = aceso ? D.LARANJA : D.BRANCO;
      g.lineWidth = aceso ? 2.8 : 2;
      g.fillStyle = tipo === "ferro" ? "#5a5550" : ler().chi < 0 ? "rgb(134 182 214 / .45)" : "rgb(255 155 113 / .45)";
      g.beginPath();
      if (ler().cena === "ar" || jeito === "gas") g.arc(0, 0, raio * 0.92, 0, 2 * PI);
      else if (jeito === "liquido") {
        // Frasco com o nível do líquido.
        g.fillRect(-raio * 0.62, -raio * 0.35, raio * 1.24, raio * 1.3);
        g.roundRect(-raio * 0.66, -raio, raio * 1.32, raio * 2, [4, 4, 10, 10]);
        g.stroke();
        g.restore();
        return;
      } else g.roundRect(-raio * 0.78, -raio, raio * 1.56, raio * 2, 4);
      g.fill();
      g.stroke();
      g.restore();
    }

    // ---- Cena 2: a gota em cima de uma bobina. O campo cai com a altura, e a gota acha onde a força segura o peso.
    const subida = () => {
      if (!comChi() || ler().chi >= 0 || !produto()) return 0;
      const parte = produto() / conta.precisa;
      return limita(0.5 + 0.55 * log(parte), 0, 1); // 0,5: o meio do caminho, onde vale o B·dB/dz dos campos
    };
    const parada = () => comChi() && ler().chi < 0 && abs(produto() / conta.precisa - 1) < 0.004;
    function doAr(g, caixa) {
      const { B, mostrar, tipo } = ler();
      const cx = caixa.x + caixa.w / 2;
      const y0 = caixa.y + 20;
      const alto = caixa.h - (mostrar.setas ? (app.estreito() ? 118 : 150) : 40);
      const base = y0 + alto * 0.7;
      const [raioB, altura] = [min(92, caixa.w * 0.25), alto * 0.26];
      if (mostrar.linhas && B > 0) for (const k of [-3, -2, -1, 0, 1, 2, 3]) {
        const pontos = Array.from({ length: 21 }, (_, n) => {
          const t = n / 20;
          return [cx + k * raioB * 0.22 * (1 + 2.1 * t * t), base + altura * 0.8 - (alto * 0.94) * t];
        });
        D.traco(g, pontos, `rgb(241 240 238 / ${0.2 + 0.4 * min(1, B / 16)})`, 1.3);
        D.seta(g, ...pontos[14], ...pontos[15], `rgb(241 240 238 / ${0.35 + 0.4 * min(1, B / 16)})`, 1.2);
      }
      const aceso = app.sobre === "polo" || app.escolhida === "polo";
      for (const lado of [-1, 1]) for (let k = 0; k < 4; k++) Pecas.furo(g, cx + lado * raioB, base + 12 + k * altura / 4, min(11, altura / 9 + 4), lado < 0, aceso ? D.LARANJA : "#d98a68");
      D.traco(g, [[cx - raioB * 0.66, base + 4], [cx + raioB * 0.66, base + 4]], D.SUAVE, 3);
      const raio = 20;
      const nivel = suave.vai("nivel", subida(), 1);
      const treme = nivel > 0.02 && !Ciclo.parado() && subida() > 0 && tipo !== "ferro" ? 1.6 * sin(tempo * 2.3) : 0;
      const topo = y0 + raio + 4;
      const y = base - raio - (base - raio - topo) * nivel + treme;
      if (tipo !== "nada") {
        peca(g, cx, y, raio);
        // Duas setas na mesma escala: o peso e a força para cima.
        const peso = 44;
        const forca = comChi() ? -conta.f / (ler().rho * G) : -2;
        const noLugar = nivel > 0.01 && nivel < 0.99 ? 1 : forca; // parada, a força local é igual ao peso
        D.seta(g, cx - 34, y - peso / 2, cx - 34, y + peso / 2, D.SUAVE, 3.4);
        D.letra(g, "peso", cx - 42, y, { lado: "right", tamanho: 13, cor: D.SUAVE });
        const longa = limita(peso * noLugar, -90, 90);
        if (abs(longa) > 2) D.seta(g, cx + 34, y + longa / 2, cx + 34, y - longa / 2, D.LARANJA, 4);
        D.letra(g, "força do campo", cx + 44, y - 16, { lado: "left", tamanho: 13, cor: D.LARANJA });
      }
      naTela = { ...naTela, amostra: [cx, y], raio, polos: [[cx - raioB, base + altura / 2], [cx + raioB, base + altura / 2]], meia: altura / 2 };
      return [cx, y];
    }

    // ---- As três barras, na mesma escala: B/μ₀, H e M.
    function barras(g, caixa) {
      const { B, lente, chi, tipo } = ler();
      const passo = app.estreito() ? 24 : 34;
      const y = caixa.y + caixa.h - 36 - 2 * passo;
      const [x0, largo] = [caixa.x + 62, caixa.w - 62 - (app.estreito() ? 70 : 96)];
      const vezes = lente && comChi() && chi ? 10 ** Math.floor(-Math.log10(abs(chi)) + 1e-9) : 1;
      const escala = suave.vai("escala", limita(0.25 + 0.75 * B / CAMPO_MAX, 0, 1), 1) * largo * (B > 0 ? 1 : 0) * 0.92;
      const meioM = x0 + (chi < 0 && comChi() ? largo : 0);
      const desenha = (nome, n, x, longa, cor, texto) => {
        const yy = y + n * passo;
        D.letra(g, nome, x0 - 12, yy, { lado: "right", tamanho: 15, peso: 600, cor });
        D.traco(g, [[x0, yy], [x0 + largo, yy]], "rgb(241 240 238 / .12)", 1);
        if (abs(longa) >= 1) D.seta(g, x, yy, x + longa, yy, cor, 7);
        else D.disco(g, x, yy, 2.5, cor);
        D.letra(g, texto, x0 + largo + 8, yy, { lado: "left", tamanho: 12.5, cor: D.SUAVE });
      };
      desenha("B/μ₀", 0, x0, escala, D.BRANCO, u(conta.B / MU0, "A/m", 3));
      if (tipo === "ferro") {
        D.letra(g, app.estreito() ? "H e M: veja na Histerese" : "H e M do ferro dependem do que já aconteceu: clique na peça.", x0, y + 40, { lado: "left", cor: D.SUAVE, tamanho: 13 });
        naTela.lente = null;
        return;
      }
      desenha("H", 1, x0, escala, "#ffd2bc", u(conta.H, "A/m", 3));
      const doM = comChi() ? chi / (1 + chi) * vezes * escala : 0;
      const longa = suave.vai("M", limita(doM, -largo, largo), largo);
      desenha("M", 2, meioM, longa, chi < 0 ? D.AZUL : D.LARANJA, u(conta.M, "A/m", 3));
      if (!comChi()) {
        naTela.lente = null;
        return;
      }
      const texto = vezes > 1 ? `lente: ${Lupa.vezes(vezes)}` : "sem lente";
      const x = x0 + 4;
      naTela.lente = [x + 55, y + 2 * passo + 23];
      D.letra(g, texto, x, y + 2 * passo + 23, { lado: "left", cor: app.sobre === "lente" ? D.LARANJA : D.SUAVE, tamanho: 12.5, peso: 600 });
      g.font = '600 12.5px "IBM Plex Sans", sans-serif';
      const w = g.measureText(texto).width;
      D.traco(g, [[x, y + 2 * passo + 32], [x + w, y + 2 * passo + 32]], D.CINZA, 1);
      naTela.lente = [x + w / 2, y + 2 * passo + 23, w / 2 + 6];
    }
    function desenhar(g, _w, _h, dt) {
      suave.comecar(dt);
      if (!Ciclo.parado()) tempo += dt;
      const { cena, mostrar, tipo, B, chi } = ler();
      const { caixa, lente } = Lupa.lugar(app, mostrar.lupa);
      naTela = {};
      const onde = cena === "fio" ? doFio(g, caixa) : doAr(g, caixa);
      if (mostrar.setas) barras(g, caixa);
      let mexe = suave.mexendo || (cena === "ar" && comChi() && subida() > 0 && !Ciclo.parado());
      if (!lente) return mexe;
      const para = cena === "fio" ? 0 : PI / 2;
      const forca = min(1, sqrt(B / 3)) * min(1, 0.6 + 0.4 * abs(chi) / 1e-5);
      const { vezes, media, real } = lupaDosSoltos();
      const textos = {
        dia: [chi && B ? "lupa: voltas de corrente contra o campo" : "lupa: nenhuma seta própria", "as setas aparecem muito ampliadas"],
        para: ["lupa: o calor sacode, o campo alinha", `alinhamento real: ${n4(100 * real, 2)}%; na lupa, ${Lupa.vezes(vezes)} mais`],
        ferro: ["lupa: domínios inteiros, já virados", "clique na peça para ver a histerese"], nada: ["lupa: nada para ver", "sem material, M = 0 e B = μ₀H"]
      }[tipo];
      Lupa.mostrar(g, lente, () => {
        if (tipo === "dia") Lupa.voltinhas(g, lente, { forca: chi ? forca : 0, contra: para + PI }, tempo);
        else if (tipo === "para") mexe = soltos.pintar(g, lente, { media: chi ? media : 0, calor: 0.55, para }, dt) || mexe;
        else if (tipo === "ferro") mexe = dominios.pintar(g, lente, conta.dominios, dt, cena === "fio") || mexe;
      }, { legenda: textos[0], nota: app.estreito() ? "" : textos[1], ligar: tipo === "nada" || app.estreito() ? null : onde });
      if (tipo === "dia" && B > 0 && !Ciclo.parado()) mexe = true;
      return mexe;
    }

    // ---- Mouse, teclado e fichas
    const deSegurar = extra => ({ ...extra, soltar() { segurando = false; mudou(); } });
    const porB = B => app.trocar({ B: limpo(Number(limita(B, 0, CAMPO_MAX).toPrecision(3))) }, { guardar: false });
    const porProduto = valor => {
      const { precisa } = conta;
      // Perto do valor que segura o peso, o controle encaixa nele.
      const certo = abs(valor / precisa - 1) < 0.012 ? precisa : Number(valor.toPrecision(4));
      const B = ler().B || 1;
      app.trocar({ B, grad: min(5000, certo / B) }, { guardar: false });
    };
    const maiorProduto = () => (comChi() && ler().chi < 0 ? min(2.2 * conta.precisa, 5000 * (ler().B || 1)) : 3000);
    const clicarNaPeca = () => (ler().tipo === "ferro" ? app.irPara("histerese") : app.abrirFicha("amostra", true));
    function sob(x, y, folga) {
      if (!naTela) return null;
      const { amostra: [ax, ay], raio, polos: dois, lente, meia, folga: vao } = naTela;
      if (ler().tipo !== "nada" && hypot(x - ax, y - ay) < raio + 6 + folga) return ler().tipo === "ferro" ? { id: "amostra", clicar: clicarNaPeca } : { id: "amostra" };
      if (lente && abs(x - lente[0]) < lente[2] + folga && abs(y - lente[1]) < 12 + folga) return { id: "lente", clicar: () => app.trocar({ lente: !ler().lente }) };
      for (const [n, [px, py]] of dois.entries()) {
        if (abs(y - py) > meia * 1.3 + folga || abs(x - px) > 46 + folga) continue;
        if (ler().cena === "ar") return { id: "polo" };
        const deLa = vao;
        return deSegurar({ id: "polo", cursor: "ew-resize", mover(_x, _y, dx) {
          segurando = true;
          const { passo } = naTela;
          const novo = limita((passo - (deLa + (n ? dx : -dx))) / (0.52 * passo), 0, 1);
          porB(CAMPO_MAX * novo * novo);
        } });
      }
      return null;
    }
    function alvos() {
      if (!naTela?.amostra) return [];
      const { B, tipo, cena } = ler();
      const saida = [];
      if (tipo !== "nada") saida.push({ id: "amostra", x: naTela.amostra[0], y: naTela.amostra[1], rotulo: tipo === "ferro" ? "Peça de ferro: abre a histerese" : `Amostra: ${ler().nome || "outro material"}`, abrir: clicarNaPeca });
      saida.push({ id: "polo", x: naTela.polos[0][0], y: naTela.polos[0][1], rotulo: `${cena === "fio" ? "Polos do ímã" : "Bobina"}: ${u(B, "T", 3)}. As setas para os lados mudam o campo.`, setas(dx) {
        if (!dx) return;
        porB(B + dx * (B < 1 || (B === 1 && dx < 0) ? 0.1 : 0.5));
        app.guardar();
        app.mostrar();
      } });
      if (naTela.lente && ler().mostrar.setas) saida.push({ id: "lente", x: naTela.lente[0], y: naTela.lente[1], rotulo: ler().lente ? "Tirar a lente de M" : "Pôr a lente em M", abrir: () => app.trocar({ lente: !ler().lente }) });
      return saida;
    }
    const usar = nome => {
      const dela = AMOSTRAS.find(cada => cada.nome === nome);
      return dela ? { nome, chi: dela.chi, rho: dela.rho, tipo: dela.chi < 0 ? "dia" : "para" } : { nome: "" };
    };
    const doChi = chi => ({ chi, nome: "", tipo: chi < 0 ? "dia" : "para" });
    function ficha(id, quadro) {
      if (id === "polo") return Comum.ficha(quadro, ler().cena === "fio" ? "Ímã" : "Bobina", [
        [campo("Campo B na amostra", "T", [0, CAMPO_MAX], "de 0 a 20 T", ler().B, B => app.trocar({ B })), () => ler().B],
        [campo("Quanto B muda por metro", [["T/m", 1]], [0, 5000], "de 0 a 5000 T/m", ler().grad, grad => app.trocar({ grad })), () => limpo(Number(ler().grad.toPrecision(6)))],
        [Ficha.criar("p", "", "A força depende dos dois: do campo e de quanto ele muda. Em um campo igual em todo lugar, ela é zero."), null]
      ]);
      const lista = [["", "Outro material"], ...AMOSTRAS.map(({ nome, chi }) => [nome, `${nome} (${chi < 0 ? "dia" : "para"})`])];
      return Comum.ficha(quadro, () => ler().nome || "Outro material", [
        [escolha("Material", lista, ler().nome, nome => app.trocar(usar(nome))), () => ler().nome],
        [campo("Susceptibilidade χ (de volume, SI)", [["", 1]], [-0.01, 0.01], "de −0,01 a 0,01", ler().chi, chi => app.trocar(doChi(chi))), () => ler().chi],
        [campo("Densidade", [["kg/m³", 1], ["g/cm³", 1000]], [0.01, 30000], "de 0,01 a 30 000 kg/m³", ler().rho, rho => app.trocar({ rho, nome: "" })), () => ler().rho],
        [campo("Volume", [["mm³", 1e-9], ["cm³", 1e-6], ["L", 1e-3]], [1e-9, 1e-3], "de 1 mm³ a 1 L", ler().V, V => app.trocar({ V })), () => ler().V]
      ]);
    }

    // ---- Os controles embaixo do palco
    let controles = null;
    function tira() {
      if (controles) return controles;
      const caixa = Ficha.criar("div", "controles");
      const soltarB = () => { segurando = false; mudou(); app.guardar(); app.mostrar(); };
      const regua = Comum.regua("Campo B", { menor: 0, maior: 1, valor: 0, texto: parte => u(Number((CAMPO_MAX * parte * parte).toPrecision(3)), "T", 3), aoMudar(parte) { segurando = true; porB(CAMPO_MAX * parte * parte); }, aoSoltar: soltarB });
      const forte = Comum.regua("B·dB/dz", { menor: 0, maior: 1, valor: 0, texto: parte => T2m(parte * maiorProduto()), aoMudar: parte => porProduto(parte * maiorProduto()), aoSoltar: soltarB });
      for (const cada of [regua, forte]) cada.caixa.classList.add("larga");
      const cena = Comum.interruptor([["fio", "Pendurada"], ["ar", "Solta no ar"]], valor => (valor === "ar" ? soltar() : app.trocar({ cena: valor, B: 1, grad: 10 })), "Cena");
      caixa.append(regua.caixa, forte.caixa, cena.caixa);
      controles = { caixa, atualizar() {
        const { cena: qual, B } = ler();
        regua.caixa.hidden = qual !== "fio";
        forte.caixa.hidden = qual !== "ar";
        regua.atualizar(sqrt(B / CAMPO_MAX));
        forte.atualizar(limita(produto() / maiorProduto(), 0, 1));
        forte.entrada.setAttribute("aria-valuetext", T2m(produto()));
        forte.caixa.querySelector("span").textContent = `B·dB/dz: ${T2m(produto())}`;
        cena.atualizar(qual);
      } };
      return controles;
    }
    const soltar = () => app.trocar({ cena: "ar", B: 16, grad: comChi() && ler().chi < 0 ? min(5000, conta.precisa / 16) : 80 });

    // ---- O que a página diz
    const quais = () => (comChi() ? [ler().chi && conta.f && "lado", ler().chi && daLista().jeito !== "gas" && "levita", ler().chi && "pouco"].filter(Boolean) : ler().tipo === "ferro" ? ["ferro"] : []);
    const NOMES = {
      lado: () => (conta.f < 0 ? "Foge do campo forte" : "Vai para o campo forte"), pouco: () => `M é ${Lupa.vezes(1 / abs(ler().chi))} menor que H`, ferro: () => "Ver a histerese",
      levita: () => (parada() && ler().cena === "ar" ? "Parada no ar" : "Dá para levitar?")
    };
    const frases = {
      lado: () => (conta.f < 0 ? "Diamagnético: as voltas de corrente apontam contra o campo, e ele empurra a peça para onde é mais fraco." : "Paramagnético: as setas se inclinam para o campo, e ele puxa a peça para onde é mais forte."),
      pouco: () => `Por isso ninguém sente a força de um ímã de geladeira na ${ler().nome === "Água" ? "água" : "amostra"}: aqui, ${u(abs(conta.F), "N", 3)}.`,
      levita() {
        if (ler().chi > 0) return `A força pode segurar o peso com ${T2m(conta.precisa)}, mas a peça não fica parada: qualquer desvio a leva ao campo forte.`;
        if (ler().cena === "fio") return `Sim, com B·dB/dz = ${T2m(conta.precisa)}. Agora são ${T2m(produto())}. Escolha “Solta no ar”.`;
        if (parada()) return `Com ${T2m(produto())}, a força do campo é igual ao peso, e ela para no ar.`;
        const parte = produto() / conta.precisa;
        return subida() <= 0 ? `Falta campo: a força é ${n4(100 * parte, 2)}% do peso.` : `Para ficar no meio do caminho, B·dB/dz = ${T2m(conta.precisa)}. Aqui ela para mais ${parte > 1 ? "alto, onde o campo já é mais fraco" : "baixo, onde o campo é mais forte"}.`;
      }
    };
    function cartoes() {
      const { chi, B, grad, rho, V, tipo, nome } = ler();
      if (tipo === "nada") return [["Só o campo", `<p>Sem material, não há M:</p>${linha(`<i>B</i> = μ₀<i>H</i>, <i>H</i> = ${fracao(u(B, "T"), "μ₀")} = <b>${u(conta.H, "A/m")}</b>`)}`, true]];
      if (tipo === "ferro") return [["O ferro não tem um χ só", "<p>No ferro, M depende do campo de agora e também do que veio antes. Por isso χ não basta, e a conta é outra: a dos domínios. Clique na peça, ou no selo, para ir à Histerese.</p>", true]];
      return [
        ["O que o material responde", `${linha(`<i>H</i> = ${fracao("<i>B</i>", "μ₀(1 + χ)")} = <b>${u(conta.H, "A/m")}</b>`)}${linha(`<i>M</i> = χ<i>H</i> = ${n4(chi)} · ${u(conta.H, "A/m")} = <b>${u(conta.M, "A/m", 5)}</b>`)}<p>${chi < 0 ? "O sinal negativo diz que M aponta contra o campo: diamagnético." : chi > 0 ? "M aponta para o lado do campo: paramagnético." : "Com χ = 0, o material não responde."}</p>`, true],
        ["B, H e M se somam", `${linha(`<i>B</i> = μ₀(<i>H</i> + <i>M</i>) = μ₀(1 + χ)<i>H</i> = <b>${u(conta.B, "T", 5)}</b>`)}<p>Sem ${nome ? "a amostra" : "o material"}, o mesmo H daria um B ${chi < 0 ? "maior" : "menor"} só em ${n4(abs(100 * chi), 3)}%.</p>`],
        ["A força", `<p>Em um campo desigual, por volume:</p>${linha(`<i>f</i> = ${fracao("χ", "μ₀")} <i>B</i> ${fracao("d<i>B</i>", "d<i>z</i>")} = ${fracao(n4(chi), "μ₀")} · ${u(B, "T")} · ${n4(grad)} T/m = <b>${u(conta.f, "N/m³")}</b>`)}<p>Em ${u(V * 1e6, "", 4).trim()} cm³, são <b>${u(conta.F, "N", 6)}</b>. O sinal ${conta.f < 0 ? "negativo leva para o campo fraco" : "positivo leva para o campo forte"}. O peso é ${u(rho * V * G, "N")}, e o fio se inclina ${n4(abs(conta.angulo) * 180 / PI, 3)}°.</p>`, true],
        chi ? ["Levitar", `<p>A força para cima tem de valer o peso, ρ<i>g</i> por volume:</p>${linha(`<i>B</i> ${fracao("d<i>B</i>", "d<i>z</i>")} = ${fracao("μ₀ρ<i>g</i>", "|χ|")} = ${fracao(`μ₀ · ${n4(rho)} · 9,80665`, n4(abs(chi)))} = <b>${T2m(conta.precisa, 6)}</b>`)}<p>${chi < 0 ? "O diamagnético fica parado: se sobe, o campo cai e a força diminui; se desce, ela cresce." : "Com χ positivo não há equilíbrio estável em um campo de ímã parado (teorema de Earnshaw)."}</p>`, true] : null
      ];
    }
    const escolherTipo = tipo => {
      const porTipo = { dia: usar("Água"), para: usar("Alumínio"), ferro: { tipo, nome: "" }, nada: { tipo, nome: "" } }[tipo];
      app.trocar({ ...porTipo, tipo, ...(ler().cena === "ar" && tipo !== "dia" ? { cena: "fio", B: 1, grad: 10 } : {}) });
    };
    const letras = texto => `<text x="17" y="17.5" style="font-size:12.5px">${texto}</text>`;
    const interruptor = (id, nome, tecla, figura) => ({ id, nome, tecla, figura, ligada: ler().mostrar[id], clicar: () => app.trocar({ mostrar: { ...ler().mostrar, [id]: !ler().mostrar[id] } }) });
    const materiais = [["dia", "Diamagnético", letras("χ&lt;0")], ["para", "Paramagnético", letras("χ&gt;0")], ["ferro", "Ferromagnético", letras("Fe")], ["nada", "Sem amostra", '<path d="M8 5h18v16H8z" stroke-dasharray="3 4.5"/>']];
    return {
      mudou, desenhar, sob, alvos, ficha, tira,
      caixas: () => [
        ["Material", materiais.map(([id, nome, figura], n) => ({ id, nome, tecla: String(n + 1), figura, ligada: ler().tipo === id, clicar: () => escolherTipo(id) }))],
        ["Mostrar", [
          interruptor("lupa", "Lupa", "L", '<circle cx="15" cy="11" r="7"/><path d="M20 16l7 7"/>'),
          interruptor("linhas", "Linhas de B", "B", '<path d="M4 6c10 0 16 0 26-3M4 13h26M4 20c10 0 16 0 26 3"/>'),
          interruptor("setas", "Setas de B, H e M", "S", '<path d="M5 5h22M23 2l4 3-4 3M5 13h22M23 10l4 3-4 3M5 21h9M11 18l4 3-4 3"/>')
        ]]
      ],
      existe: id => (id === "amostra" ? comChi() : id === "polo"),
      abrir() { suave.esquecer(); dominios.esquecer(); segurando = false; },
      selos: () => quais().map(id => ({ id, texto: NOMES[id](), ligado: selo === id, clicar() {
        if (id === "ferro") app.irPara("histerese");
        else selo = selo === id ? null : id;
      } })),
      numero() {
        const { tipo, cena } = ler();
        if (tipo === "nada") return `M = 0`;
        if (tipo === "ferro") return "Ferro: χ não é um número só";
        if (cena === "ar") return `B·dB/dz = ${T2m(produto())}`;
        return conta.F ? `Força: ${u(abs(conta.F), "N", 3)}` : "Força: 0 N";
      },
      frase: () => (selo && frases[selo] ? frases[selo]() : ""),
      dica: () => ({ nada: "Só o campo. Escolha um material nas caixinhas.", ferro: "O ferro gruda no polo. Clique na peça para ver os domínios dele." }[ler().tipo] || (ler().cena === "fio" ? "Arraste um polo para perto ou para longe. Clique na amostra para trocar o material." : "Mude B·dB/dz e veja a gota subir, descer ou parar no ar.")),
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => (ler().cena === "fio" ? "Uma amostra pendurada por um fio entre os polos de um ímã, com o campo mais forte à esquerda, e uma lupa." : "Uma amostra solta em cima de uma bobina, com o peso e a força do campo, e uma lupa."),
      lista() {
        const { tipo, nome, B, grad } = ler();
        const base = [`Campo de ${u(B, "T", 3)}, que muda ${n4(grad, 3)} T por metro`];
        if (!comChi()) return [tipo === "ferro" ? "Peça de ferro, grudada no polo" : "Sem amostra", ...base];
        return [`${nome || "Outro material"}: χ = ${n4(ler().chi, 3)}, M = ${u(conta.M, "A/m", 3)}`, ...base, `Força de ${u(abs(conta.F), "N", 3)}, para o campo ${conta.f < 0 ? "fraco" : "forte"}`, `Para levitar: ${T2m(conta.precisa === Infinity ? 0 : conta.precisa)}`];
      },
      planilha() {
        const { chi, rho, grad, V } = ler();
        const x = comChi() ? chi : 0;
        return ["amostra.csv", [["B (T)", "H (A/m)", "M (A/m)", "dB/dz (T/m)", "força (N)", "inclinação real (graus)"], ...Array.from({ length: 41 }, (_, k) => {
          const B = k * CAMPO_MAX / 40;
          const { H, M } = Calculo.amostra(x, B);
          const f = Calculo.forca(x, B, grad);
          return [B, H, M, grad, f * V, atan(f / (rho * G)) * 180 / PI];
        })]];
      },
      exemplo(caso) { selo = caso.selo ?? null; }
    };
  }
  return { inicial, serve, montar };
})();

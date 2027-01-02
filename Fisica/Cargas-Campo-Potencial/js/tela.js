// Liga a página: a mesa, os gestos, as fichas, os selos e a conta. As contas vêm de calculo.js e o desenho de desenho.js.
(() => {
  const achar = seletor => document.querySelector(seletor);
  const palco = achar(".palco");
  const barra = achar(".barra");
  const caixas = achar(".caixas");
  const selos = achar(".selos");
  const contaCaixa = achar("#conta");
  const { suave, parado } = Ciclo;
  const MAXIMO = 12;
  const CARGAS = [["pC", 1e-12], ["nC", 1e-9], ["µC", 1e-6], ["e", Calculo.CARGA_E]];
  const ESCALAS = [["1 pm", 1e-12], ["10 pm", 1e-11], ["100 pm", 1e-10], ["1 nm", 1e-9], ["1 µm", 1e-6], ["1 mm", 1e-3], ["1 cm", 0.01], ["2 cm", 0.02], ["5 cm", 0.05], ["10 cm", 0.1], ["1 m", 1]];

  // ---- Estado. "mesa" vai para o desfazer; o resto é só da tela.
  let mesa = { quadrado: 0.05, cargas: [], estudo: null };
  let historico = null;
  let proximoId = 1;
  const tela = {
    modo: "mapa",
    ver: { mapa: { linhas: true, equi: true }, relevo: { linhas: false, equi: true } },
    forcas: false,
    caixa: null,
    escolhida: null,
    ficha: false,
    selo: null,
    conta: null, // id da carga com a conta aberta
    passo: 0,
    desde: 0, // quando começou o passo da conta
    sonda: { x: 0, y: 0 },
    sondaViva: false,
    regua: null,
    prova: null,
    montagem: null,
    somaDesde: 0,
    exemplo: 0
  };
  const vista = Vista.criar();
  let pronto = null; // tudo o que depende das cargas: malha, linhas, curvas, nulos
  let agora = 0;
  let relogio = 0; // tempo das linhas que correm
  let transicao = null;
  let forma = null;

  const canvas = document.createElement("canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Mesa de cargas. As setas movem a sonda; Enter usa a caixinha escolhida no lugar da sonda.");
  const g = canvas.getContext("2d");
  const fixa = document.createElement("canvas"); // camada que só muda com as cargas
  const gFixa = fixa.getContext("2d");
  const recado = criar("p", "recado");
  recado.setAttribute("role", "status");
  const leitura = criar("p", "dica-palco");
  const ladoRelevo = criar("p", "lado-relevo", "altura = potencial, comprimida perto das cargas");
  const lista = criar("ul", "so-leitor");
  lista.setAttribute("aria-label", "O que há no palco");
  const alvos = criar("div", "");
  const ficha = criar("section", "ficha");
  ficha.hidden = true;
  const nota = criar("p", "nota-palco");
  palco.replaceChildren(canvas, alvos, recado, leitura, ladoRelevo, ficha, lista);
  selos.before(nota);

  function criar(tag, classe, texto = "") {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto) elemento.textContent = texto;
    return elemento;
  }

  let esquecer = 0;
  function avisar(texto) {
    recado.textContent = texto;
    clearTimeout(esquecer);
    esquecer = setTimeout(() => { recado.textContent = ""; }, 5000);
  }

  // ---- Medidas
  const unidadeDaEscala = () => {
    const q = mesa.quadrado;
    return q >= 1 ? ["m", 1] : q >= 0.01 ? ["cm", 0.01] : q >= 1e-3 ? ["mm", 1e-3] : q >= 1e-6 ? ["µm", 1e-6] : q >= 1e-9 ? ["nm", 1e-9] : ["pm", 1e-12];
  };
  const coordenada = valor => Unidades.paraCampo(limpo(valor) / unidadeDaEscala()[1], 4);
  const limpo = valor => (Math.abs(valor) < mesa.quadrado * 1e-9 ? 0 : valor);
  const lugar = (x, y) => `(${coordenada(x)}; ${coordenada(y)}) ${unidadeDaEscala()[0]}`;
  const estreito = () => palco.clientWidth < 620;
  const maiorCarga = () => Math.max(...mesa.cargas.map(carga => Math.abs(carga.q)), 0);
  const raioPx = carga => Desenho.raioDaCarga(carga.q, maiorCarga()) * (estreito() ? 0.82 : 1);
  const daId = id => mesa.cargas.find(carga => carga.id === id);
  const numeroDe = carga => mesa.cargas.indexOf(carga);
  const separacao = () => mesa.quadrado * 0.6;
  // Pontos perto da mesa: décimos de quadrado, para dar números redondos.
  const encaixar = valor => Number((Math.round(valor / mesa.quadrado * 10) / 10 * mesa.quadrado).toPrecision(8));

  // ---- Altura do relevo, de −1 a 1
  const nivel = v => (pronto?.ve ? Math.tanh(v / pronto.ve) : 0);
  const alturaEm = (x, y) => (vista.t === 0 || !mesa.cargas.length ? 0 : nivel(Calculo.potencial(mesa.cargas, x, y)) * vista.relevo);
  const alturaDaCarga = carga => (vista.t === 0 ? 0 : Math.sign(carga.q) * vista.relevo);
  const cargaNaTela = carga => vista.paraTela(carga.x, carga.y, alturaDaCarga(carga));

  // ---- Refazer tudo o que depende das cargas. Durante o arraste, com menos detalhe.
  function preparar(rapido = false) {
    const { cargas } = mesa;
    const limites = vista.limites();
    const maior = maiorCarga();
    const malha = Calculo.grade(cargas, limites, (rapido ? 12 : 6) / vista.px);
    const modulos = malha.valores.map(Math.abs);
    const niveis = cargas.length ? Calculo.niveis(cargas, malha, 30 / vista.px) : [];
    pronto = {
      malha,
      v0: Calculo.percentil(modulos, 0.5) || 1,
      ve: Calculo.percentil(modulos, 0.9) || 1,
      curvas: niveis.map(valor => ({ nivel: valor, linhas: Calculo.curvasDeNivel(malha, valor) })),
      linhas: Calculo.linhasDeCampo(cargas, {
        passo: 5 / vista.px,
        raio: carga => (Desenho.raioDaCarga(carga.q, maior) * (estreito() ? 0.82 : 1) + 2) / vista.px,
        limites,
        porCarga: rapido ? 12 : 24
      }),
      nulos: Calculo.nulos(cargas, limites, 12 / vista.px),
      reconhecidos: Calculo.reconhecer(cargas)
    };
    pronto.mancha = cargas.length ? Desenho.mancha(malha, pronto.v0) : null;
    // Com outro desenho ou outro tamanho de palco, o que o selo mostrava pode ter saído.
    if (tela.selo && !selosDisponiveis().includes(tela.selo)) tela.selo = null;
    pintarFixa();
  }

  function pintarFixa() {
    const d = Math.min(devicePixelRatio || 1, 2);
    fixa.width = Math.round(vista.largura * d);
    fixa.height = Math.round(vista.altura * d);
    gFixa.setTransform(d, 0, 0, d, 0, 0);
    gFixa.fillStyle = Desenho.FUNDO;
    gFixa.fillRect(0, 0, vista.largura, vista.altura);
    if (vista.t < 1 && pronto.mancha) {
      gFixa.globalAlpha = 1 - vista.t;
      if (vista.t === 0) Desenho.pintarMancha(gFixa, vista, pronto.malha, pronto.mancha);
      gFixa.globalAlpha = 1;
    }
    if (vista.t > 0) {
      const chave = `${vista.largura}x${vista.altura}`;
      if (forma?.chave !== chave) forma = { chave, ...Relevo.malha(vista.largura, vista.altura) };
      Relevo.desenhar(gFixa, vista, forma, (x, y) => (mesa.cargas.length ? nivel(Calculo.potencial(mesa.cargas, x, y)) : 0));
    }
    const ver = tela.ver[tela.modo];
    const ocupados = [];
    for (const carga of mesa.cargas) ocupados.push(cargaNaTela(carga));
    const valores = ver.equi ? Desenho.equipotenciais(gFixa, vista, pronto.curvas, v => nivel(v) * vista.relevo, ocupados) : [];
    pronto.naTela = ver.linhas ? Desenho.linhasNaTela(pronto.linhas, vista, vista.t ? alturaEm : null) : [];
    Desenho.linhasDeCampo(gFixa, pronto.naTela);
    Desenho.escreverValores(gFixa, valores);
  }

  // ---- Um quadro
  function quadro(dt, momento) {
    agora = momento / 1000;
    let continua = false;
    const animado = !parado();
    if (mesa.estudo) return quadroDoEstudo();
    if (transicao) {
      const parte = animado ? (momento - transicao.inicio) / 700 : 1;
      vista.t = transicao.de + (transicao.para - transicao.de) * suave(parte);
      if (parte >= 1) {
        vista.t = transicao.para;
        transicao = null;
      }
      pintarFixa();
      posicionarFicha();
      continua = true;
    }
    if (animado) relogio += dt;
    const d = Math.min(devicePixelRatio || 1, 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(fixa, 0, 0);
    g.setTransform(d, 0, 0, d, 0, 0);
    if (animado && pronto.naTela.length) {
      Desenho.correnteza(g, pronto.naTela, relogio);
      continua = true;
    }
    continua = desenharSelo(animado) || continua;
    continua = desenharProva(dt, animado) || continua;
    desenharCargas();
    if (tela.forcas && tela.selo !== "energia" && tela.conta === null) desenharForcas();
    continua = desenharConta(animado) || continua;
    desenharRegua();
    desenharSonda();
    return continua;
  }
  const ciclo = Ciclo.criar(palco, quadro);
  const pedir = ciclo.pede;

  function desenharCargas() {
    const ordem = vista.t ? [...mesa.cargas].sort((a, b) => cargaNaTela(b)[2] - cargaNaTela(a)[2]) : mesa.cargas;
    for (const carga of ordem) {
      const n = numeroDe(carga);
      let [x, y] = cargaNaTela(carga);
      const m = tela.montagem;
      if (m && tela.selo === "energia") {
        const parte = suave((m.t - n) / 0.8);
        if (m.t < n) continue;
        const borda = n % 2 ? vista.largura + 40 : -40;
        x = borda + (x - borda) * parte;
      }
      Desenho.carga(g, x, y, raioPx(carga), {
        q: carga.q,
        presa: carga.presa,
        nome: `q${Conta.indice(n + 1)}`,
        escolhida: carga.id === tela.escolhida,
        equilibrio: tela.selo === "equilibrio" && Calculo.forca(mesa.cargas, n).nula
      });
    }
  }

  // Um vetor da mesa desenhado a partir de um ponto da tela, com o comprimento já em px.
  function vetor(carga, fx, fy, comprimento) {
    const modulo = Math.hypot(fx, fy);
    const h = alturaDaCarga(carga);
    const de = vista.paraTela(carga.x, carga.y, h);
    const ate = vista.paraTela(carga.x + fx / modulo * comprimento / vista.px, carga.y + fy / modulo * comprimento / vista.px, h);
    return [de, ate];
  }

  function desenharForcas() {
    if (mesa.cargas.length < 2) return;
    const todas = mesa.cargas.map((_, j) => Calculo.forca(mesa.cargas, j));
    const maior = Math.max(...todas.map(f => f.modulo));
    mesa.cargas.forEach((carga, j) => {
      const f = todas[j];
      if (f.nula) return;
      const comprimento = raioPx(carga) + 26 + 62 * (f.modulo / maior) ** 0.4;
      const [de, ate] = vetor(carga, f.fx, f.fy, comprimento);
      const [ux, uy] = [ate[0] - de[0], ate[1] - de[1]].map(valor => valor / comprimento);
      const r = raioPx(carga) + 3;
      Desenho.seta(g, de[0] + ux * r, de[1] + uy * r, ate[0], ate[1], Desenho.BRANCO, 7);
      Desenho.seta(g, de[0] + ux * r, de[1] + uy * r, ate[0], ate[1], Desenho.LARANJA, 4);
      const x = Math.min(vista.largura - 46, Math.max(46, ate[0] + ux * 12 - uy * 30));
      // Ao lado da ponta: em duas forças opostas, cada valor cai de um lado.
      const y = Math.min(vista.altura - 16, Math.max(16, ate[1] + uy * 12 + ux * 18));
      Desenho.letra(g, Unidades.formatar(f.modulo, "N"), x, y, { cor: Desenho.LARANJA, peso: 600 });
    });
  }

  // As setas da conta de força aparecem uma a uma e, no último passo, encaixam ponta com cauda.
  function desenharConta(animado) {
    if (tela.conta === null || !tela.passo) return false;
    const j = numeroDe(daId(tela.conta));
    const carga = mesa.cargas[j];
    const f = Calculo.forca(mesa.cargas, j);
    if (!f.partes.length) return false;
    const passado = animado ? agora - tela.desde : 1e9;
    const h = alturaDaCarga(carga);
    const de = vista.paraTela(carga.x, carga.y, h);
    for (const { i, r } of f.partes) {
      const outra = cargaNaTela(mesa.cargas[i]);
      Desenho.traco(g, [de, outra], "rgb(241 240 238 / .55)", 1.4, [4, 6]);
      if (tela.passo === 1) Desenho.letra(g, Unidades.comprimento(r), (de[0] + outra[0]) / 2, (de[1] + outra[1]) / 2 - 12, { peso: 600 });
    }
    if (tela.passo === 1) return false;
    const maior = Math.max(f.modulo, ...f.partes.map(parte => parte.modulo));
    const escala = (estreito() ? 100 : 150) / maior / vista.px;
    const junta = tela.passo === 5 ? suave((passado - 0.2) / 0.7) : 0;
    let [cx, cy] = [0, 0];
    const naMesa = (x, y) => vista.paraTela(carga.x + x * escala, carga.y + y * escala, h);
    f.partes.forEach((parte, n) => {
      const nasce = tela.passo === 2 ? suave((passado - n * 0.35) / 0.35) : 1;
      const cauda = naMesa(cx * junta, cy * junta);
      const ponta = naMesa(cx * junta + parte.fx * nasce, cy * junta + parte.fy * nasce);
      if (tela.passo === 4) {
        const quina = naMesa(parte.fx, 0);
        Desenho.traco(g, [cauda, quina, ponta], Desenho.AZUL, 1.6, [5, 4]);
      }
      Desenho.seta(g, cauda[0], cauda[1], ponta[0], ponta[1], Desenho.BRANCO, 3);
      if (nasce > 0.9 && junta < 0.1) Desenho.letra(g, Unidades.formatar(parte.modulo, "N"), ponta[0] + (ponta[0] < cauda[0] ? -34 : 34), ponta[1] - 12, { peso: 600 });
      cx += parte.fx;
      cy += parte.fy;
    });
    if (tela.passo === 5 && !f.nula) {
      const nasce = suave((passado - 0.9) / 0.4);
      if (nasce > 0) {
        const ponta = naMesa(f.fx * nasce, f.fy * nasce);
        Desenho.seta(g, de[0], de[1], ponta[0], ponta[1], Desenho.LARANJA, 5);
        if (nasce === 1) Desenho.letra(g, `F = ${Unidades.formatar(f.modulo, "N")}`, ponta[0], ponta[1] + (ponta[1] > de[1] ? 20 : -18), { cor: Desenho.LARANJA, tamanho: 15, peso: 600 });
      }
    }
    return passado < f.partes.length * 0.35 + 1.5;
  }

  function desenharSelo(animado) {
    const nomeSelo = tela.selo;
    if (nomeSelo === "nulo") {
      for (const [x, y] of pronto.nulos) {
        const [a, b] = vista.paraTela(x, y, alturaEm(x, y));
        Desenho.anel(g, a, b, agora);
        Desenho.letra(g, "E = 0", a, b - 24, { cor: Desenho.LARANJA, peso: 600 });
      }
      return animado && pronto.nulos.length > 0;
    }
    if (nomeSelo === "circunferencia") {
      const c = Calculo.circunferenciaZero(...mesa.cargas);
      const pontos = Array.from({ length: 121 }, (_, n) => vista.paraTela(c.x + c.raio * Math.cos(n * Math.PI / 60), c.y + c.raio * Math.sin(n * Math.PI / 60), 0));
      for (const trecho of vista.trechos(pontos)) {
        Desenho.traco(g, trecho, "rgb(255 155 113 / .35)", 9);
        Desenho.traco(g, trecho, Desenho.LARANJA, 3);
      }
      const [x, y] = pontos[30];
      Desenho.letra(g, "V = 0", x, y - 16, { cor: Desenho.LARANJA, peso: 600 });
    }
    if (nomeSelo === "dipolo") {
      const p = Calculo.momentoDipolo(...mesa.cargas);
      const [de, ate] = [cargaNaTela(p.menos), cargaNaTela(p.mais)];
      const [dx, dy] = [ate[0] - de[0], ate[1] - de[1]];
      const d = Math.hypot(dx, dy);
      const r = 26 / d;
      if (d > 70) {
        Desenho.seta(g, de[0] + dx * r, de[1] + dy * r, ate[0] - dx * r, ate[1] - dy * r, Desenho.FUNDO, 10);
        Desenho.seta(g, de[0] + dx * r, de[1] + dy * r, ate[0] - dx * r, ate[1] - dy * r, Desenho.LARANJA, 5);
      }
      Desenho.letra(g, "p", (de[0] + ate[0]) / 2 - dy / d * 18, (de[1] + ate[1]) / 2 + (dx ? -20 : 0), { cor: Desenho.LARANJA, tamanho: 18, peso: 600 });
    }
    if (nomeSelo === "energia") {
      for (const { i, j } of Calculo.energia(mesa.cargas).pares) {
        if (tela.montagem && tela.montagem.t < j + 0.8) continue;
        Desenho.traco(g, [cargaNaTela(mesa.cargas[i]), cargaNaTela(mesa.cargas[j])], "rgb(255 155 113 / .75)", 2, [6, 6]);
      }
      if (tela.montagem) {
        tela.montagem.t = animado ? agora - tela.montagem.inicio : Infinity;
        if (tela.montagem.t > mesa.cargas.length + 0.2) tela.montagem = null;
        mostrarNumero();
        return true;
      }
    }
    return false;
  }

  function desenharProva(dt, animado) {
    const p = tela.prova;
    if (!p) return false;
    const { pontos, ritmo, fim } = p.caminho;
    const ultimo = pontos[pontos.length - 1];
    // Um tempo típico do movimento dura 1,6 s na tela.
    p.t = animado ? p.t + dt * ritmo / 1.6 : ultimo.t;
    while (p.n < pontos.length - 1 && pontos[p.n + 1].t <= p.t) p.n++;
    const [a, b] = [pontos[p.n], pontos[Math.min(p.n + 1, pontos.length - 1)]];
    const parte = b.t > a.t ? Math.min(1, (p.t - a.t) / (b.t - a.t)) : 0;
    const [x, y] = [a.x + (b.x - a.x) * parte, a.y + (b.y - a.y) * parte];
    const alto = (px, py) => alturaEm(px, py);
    const rastro = pontos.slice(0, p.n + 1).map(ponto => vista.paraTela(ponto.x, ponto.y, alto(ponto.x, ponto.y)));
    const [sx, sy] = vista.paraTela(x, y, alto(x, y));
    rastro.push([sx, sy]);
    Desenho.traco(g, rastro, "rgb(255 210 188 / .8)", 2, [2, 5]);
    g.fillStyle = Desenho.BRANCO;
    g.strokeStyle = Desenho.LARANJA;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(sx, sy, 6, 0, 7);
    g.fill();
    g.stroke();
    const acabou = p.t >= ultimo.t;
    const v = a.v + (b.v - a.v) * parte;
    const frase = !acabou ? "" : fim === "parada" ? "Aqui E = 0: ela fica parada." : fim === "tocou" ? "Tocou uma carga." : fim === "saiu" ? "Saiu do palco." : "Continua presa no poço.";
    const rapida = v > 0.1 * 299792458 ? " Acima de 10% da velocidade da luz, esta conta clássica já não vale." : "";
    p.texto = `Partícula de prova: v = ${Unidades.formatar(v, "m/s")}. ${acabou ? frase : `Câmera lenta: 1 s aqui são ${Unidades.formatar(ritmo / 1.6, "s", 2)}.`}${rapida}`;
    if (recado.textContent !== p.texto) {
      clearTimeout(esquecer);
      recado.textContent = p.texto;
    }
    return !acabou;
  }

  function desenharRegua() {
    if (!tela.regua) return;
    const { a, b } = tela.regua;
    const [p, q] = [a, b].map(ponto => vista.paraTela(ponto.x, ponto.y, 0));
    Desenho.traco(g, [p, q], Desenho.FUNDO, 6);
    Desenho.traco(g, [p, q], Desenho.BRANCO, 2.2);
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [nx, ny] = [-(q[1] - p[1]) / d * 8, (q[0] - p[0]) / d * 8];
    [[p, "A"], [q, "B"]].forEach(([[x, y], nome], n) => {
      Desenho.traco(g, [[x - nx, y - ny], [x + nx, y + ny]], Desenho.BRANCO, 2.2);
      const lado = n ? 1 : -1;
      Desenho.letra(g, nome, x + lado * (q[0] - p[0]) / d * 14, y + lado * (q[1] - p[1]) / d * 14, { peso: 600 });
    });
    const x = Math.min(vista.largura - 130, Math.max(130, (p[0] + q[0]) / 2));
    const y = Math.max(20, (p[1] + q[1]) / 2 - 24);
    Desenho.letra(g, textoDaRegua(), x, y, { tamanho: 15, peso: 600 });
  }
  function textoDaRegua() {
    const { a, b } = tela.regua;
    const distancia = `d = ${Unidades.comprimento(Math.hypot(b.x - a.x, b.y - a.y))}`;
    if ([a, b].some(ponto => mesa.cargas.some(carga => Math.hypot(carga.x - ponto.x, carga.y - ponto.y) < 4 / vista.px))) return distancia;
    const dV = Calculo.potencial(mesa.cargas, b.x, b.y) - Calculo.potencial(mesa.cargas, a.x, a.y);
    return `${distancia} · V(B) − V(A) = ${Unidades.formatar(Math.abs(dV) < 1e-9 * pronto.v0 ? 0 : dV, "V")}`;
  }

  const cargaSobAPonta = (x, y) => mesa.cargas.find(carga => Math.hypot(carga.x - x, carga.y - y) * vista.px < raioPx(carga));

  function desenharSonda() {
    const { x, y } = tela.sonda;
    if (!mesa.cargas.length || cargaSobAPonta(x, y)) return;
    const [ex, ey] = Calculo.campo(mesa.cargas, x, y);
    const v = Calculo.potencial(mesa.cargas, x, y);
    if (tela.sondaViva && tela.caixa !== "regua") {
      for (const curva of Calculo.curvasDeNivel(pronto.malha, v)) {
        const pontos = curva.map(([a, b]) => vista.paraTela(a, b, nivel(v) * (vista.t ? vista.relevo : 0)));
        // Só a curva que passa pela sonda.
        const [sx, sy] = vista.paraTela(x, y, alturaEm(x, y));
        if (pontos.some(ponto => Math.hypot(ponto[0] - sx, ponto[1] - sy) < 12)) Desenho.traco(g, pontos, "rgb(255 210 188 / .95)", 2.4);
      }
    }
    const h = alturaEm(x, y);
    const [sx, sy] = vista.paraTela(x, y, h);
    const modulo = Math.hypot(ex, ey);
    const tipico = Calculo.K * maiorCarga() / (mesa.quadrado * 5) ** 2;
    const zero = modulo < 1e-7 * tipico;
    const comprimento = zero ? 0 : Math.min(95, Math.max(16, 42 + 16 * Math.log10(modulo / tipico)));
    if (vista.t) {
      const ate = vista.paraTela(x + ex / (modulo || 1) * comprimento / vista.px, y + ey / (modulo || 1) * comprimento / vista.px, h);
      Desenho.sonda(g, sx, sy, ate[0] - sx, sy - ate[1], zero ? 0 : Math.hypot(ate[0] - sx, ate[1] - sy), tela.sondaViva);
    } else {
      Desenho.sonda(g, sx, sy, ex, ey, comprimento, tela.sondaViva);
    }
  }

  function quadroDoEstudo() {
    const d = Math.min(devicePixelRatio || 1, 2);
    g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = Desenho.FUNDO;
    g.fillRect(0, 0, vista.largura, vista.altura);
    const passo = parado() ? Infinity : agora - tela.somaDesde;
    Estudo.desenhar(g, vista.largura, vista.altura, mesa.estudo, passo);
    return passo < Estudo.DURACAO;
  }

  // ---- Leituras em texto
  function mostrarSonda() {
    const { x, y } = tela.sonda;
    let texto = "";
    let detalhe = "";
    if (!mesa.cargas.length) {
      texto = "A mesa está vazia: escolha Carga + ou Carga − e clique aqui.";
    } else if (cargaSobAPonta(x, y)) {
      texto = `Em ${lugar(x, y)}: sobre a carga q${Conta.indice(numeroDe(cargaSobAPonta(x, y)) + 1)}`;
      detalhe = "Sobre a carga pontual, E e V não têm valor definido.";
    } else {
      let [ex, ey] = Calculo.campo(mesa.cargas, x, y);
      let v = Calculo.potencial(mesa.cargas, x, y);
      const soma = mesa.cargas.reduce((total, carga) => total + Calculo.K * Math.abs(carga.q) / Math.hypot(x - carga.x, y - carga.y), 0);
      const somaE = mesa.cargas.reduce((total, carga) => total + Calculo.K * Math.abs(carga.q) / Math.hypot(x - carga.x, y - carga.y) ** 2, 0);
      if (Math.abs(v) < 1e-9 * soma) v = 0;
      if (Math.abs(ex) < 1e-9 * somaE) ex = 0;
      if (Math.abs(ey) < 1e-9 * somaE) ey = 0;
      const modulo = Math.hypot(ex, ey);
      texto = `Em ${lugar(x, y)}: E = ${Unidades.formatar(modulo, "N/C")} · V = ${Unidades.formatar(v, "V")}`;
      detalhe = `<i>E</i> = <b>${Unidades.formatar(modulo, "N/C", 4)}</b>${modulo ? `, ${Conta.sentido(ex, ey)}` : ""} · <i>E</i><sub>x</sub> = ${Unidades.formatar(ex, "N/C", 4)} · <i>E</i><sub>y</sub> = ${Unidades.formatar(ey, "N/C", 4)} · <i>V</i> = <b>${Unidades.formatar(v, "V", 4)}</b>`;
    }
    leitura.textContent = texto;
    sondaConta.valor.innerHTML = detalhe;
    for (const eixo of ["x", "y"]) {
      sondaConta.rotulos[eixo].textContent = `${eixo} (${unidadeDaEscala()[0]})`;
      if (document.activeElement !== sondaConta[eixo]) {
        sondaConta[eixo].value = coordenada(tela.sonda[eixo]);
        sondaConta[eixo].setAttribute("aria-invalid", "false");
      }
    }
  }

  const sondaConta = (() => {
    const caixa = criar("div", "sonda-conta");
    const valor = criar("p", "");
    const feito = { caixa, valor, rotulos: {} };
    const titulo = criar("h3", "", "Sonda");
    titulo.style.margin = "0 0 10px";
    caixa.append(titulo);
    for (const eixo of ["x", "y"]) {
      const rotulo = criar("label", "");
      feito.rotulos[eixo] = criar("span", "");
      feito[eixo] = criar("input", "");
      feito[eixo].autocomplete = "off";
      feito[eixo].inputMode = "decimal";
      feito[eixo].addEventListener("input", () => {
        const lido = Numeros.ler(feito[eixo].value);
        const ruim = lido === null || Math.abs(lido) > 1e6;
        feito[eixo].setAttribute("aria-invalid", String(ruim));
        if (ruim) {
          valor.textContent = `Em ${eixo}, escreva um número entre −1 000 000 e 1 000 000, como 4,5.`;
          leitura.textContent = "";
          return;
        }
        tela.sonda = { ...tela.sonda, [eixo]: lido * unidadeDaEscala()[1] };
        tela.sondaViva = true;
        mostrarSonda();
        pedir();
      });
      rotulo.append(feito.rotulos[eixo], feito[eixo]);
      caixa.append(rotulo);
    }
    caixa.append(valor);
    return feito;
  })();

  // ---- Barra
  const botoes = {};
  function botaoDaBarra(chave, texto, aoClicar) {
    const b = Ficha.botao(texto, aoClicar);
    botoes[chave] = b;
    return b;
  }
  const escala = criar("select", "");
  escala.setAttribute("aria-label", "Quanto vale cada quadrado da grade");
  for (const [texto, valor] of ESCALAS) escala.add(new Option(`Quadrado: ${texto}`, valor));
  escala.addEventListener("change", () => {
    // As cargas ficam no mesmo lugar do desenho; mudam as distâncias de verdade.
    const fator = Number(escala.value) / mesa.quadrado;
    const novas = mesa.cargas.map(carga => ({ ...carga, x: Number((carga.x * fator).toPrecision(12)), y: Number((carga.y * fator).toPrecision(12)) }));
    tela.sonda = { x: tela.sonda.x * fator, y: tela.sonda.y * fator };
    vista.cx *= fator;
    vista.cy *= fator;
    vista.px /= fator;
    mesa = { ...mesa, quadrado: Number(escala.value), cargas: novas };
    tela.regua = null;
    mudou();
  });
  const exemplos = criar("select", "");
  exemplos.setAttribute("aria-label", "Exemplos");
  const solto = new Option("Exemplos", "");
  exemplos.add(solto);
  Exemplos.forEach(({ nome }, n) => exemplos.add(new Option(`Exemplos: ${nome.toLowerCase().replace("na⁺", "Na⁺").replace("cl⁻", "Cl⁻")}`, n)));
  exemplos.addEventListener("change", () => {
    if (exemplos.value === "") return;
    abrirExemplo(Number(exemplos.value));
  });

  const camposEstudo = criar("div", "campos-estudo");
  function montarBarra() {
    const separador = () => criar("span", "separa");
    const fim = criar("span", "fim");
    if (mesa.estudo) {
      barra.replaceChildren(botaoDaBarra("voltar", "Voltar à mesa", voltarAMesa), camposEstudo, botaoDaBarra("rever", "Rever a soma", reverSoma));
      montarCamposDoEstudo();
      return;
    }
    barra.replaceChildren(
      botaoDaBarra("mapa", "Mapa", () => mudarModo("mapa")),
      botaoDaBarra("relevo", "Relevo", () => mudarModo("relevo")),
      separador(),
      botaoDaBarra("linhas", "Linhas", () => alternar("linhas")),
      botaoDaBarra("equi", "Equipotenciais", () => alternar("equi")),
      botaoDaBarra("forcas", "Forças", () => {
        tela.forcas = !tela.forcas;
        if (tela.forcas && mesa.cargas.length < 2) avisar("A força precisa de duas cargas ou mais.");
        mostrarBarra();
        pedir();
      }),
      fim, escala, exemplos
    );
  }
  function mostrarBarra() {
    if (mesa.estudo) return;
    const ver = tela.ver[tela.modo];
    const ligados = { mapa: tela.modo === "mapa", relevo: tela.modo === "relevo", linhas: ver.linhas, equi: ver.equi, forcas: tela.forcas };
    for (const [chave, ligado] of Object.entries(ligados)) botoes[chave].setAttribute("aria-pressed", String(ligado));
    escala.value = String(mesa.quadrado);
    exemplos.value = tela.exemplo === null ? "" : String(tela.exemplo);
    ladoRelevo.hidden = tela.modo !== "relevo";
    nota.textContent = tela.modo === "relevo"
      ? "Arraste o fundo para girar. A intensidade é a da sonda e a da cor; a altura é só o potencial."
      : "A intensidade é a da sonda e a da cor; a distância entre linhas é só uma guia.";
  }
  function alternar(chave) {
    const ver = tela.ver[tela.modo];
    ver[chave] = !ver[chave];
    mostrarBarra();
    pintarFixa();
    pedir();
  }
  function mudarModo(modo) {
    if (tela.modo === modo) return;
    tela.modo = modo;
    if (modo === "relevo") {
      vista.giro = 0;
      vista.tomba = Vista.INCLINACAO;
    }
    transicao = { de: vista.t, para: modo === "relevo" ? 1 : 0, inicio: performance.now() };
    mostrarBarra();
    pintarFixa();
    pedir();
  }

  // ---- Caixinhas
  const DESENHOS = {
    mais: '<circle cx="17" cy="13" r="9"/><path d="M13 13h8M17 9v8"/>',
    menos: '<circle cx="17" cy="13" r="9"/><path d="M13 13h8"/>',
    prova: '<circle cx="14" cy="16" r="5"/><path d="M19 11l8-7M21 4h6v6"/>',
    regua: '<path d="M3 13h28M3 7v12M31 7v12M10 10v3M17 10v3M24 10v3"/>',
    anel: '<ellipse cx="17" cy="13" rx="14" ry="6"/>',
    disco: '<ellipse cx="17" cy="13" rx="14" ry="6" fill="currentColor" fill-opacity=".45"/>',
    fio: '<path stroke-width="5" d="M4 13h26"/>',
    esfera: '<circle cx="17" cy="13" r="10"/><path d="M7 13c3 4 17 4 20 0"/>',
    desfazer: '<path d="M9 5v6h6M9 11a9 9 0 1 1 1 9"/>',
    refazer: '<path d="M25 5v6h-6M25 11a9 9 0 1 0-1 9"/>',
    apagar: '<path d="M10 6l14 14M24 6L10 20"/>'
  };
  const GRUPOS = [
    ["Colocar", [["mais", "Carga +"], ["menos", "Carga −"], ["prova", "Partícula de prova"], ["regua", "Régua"]]],
    ["Corpos", [["anel", "Anel"], ["disco", "Disco"], ["fio", "Fio"], ["esfera", "Esfera"]]],
    ["Editar", [["desfazer", "Desfazer"], ["refazer", "Refazer"], ["apagar", "Apagar tudo"]]]
  ];
  const caixinhas = {};
  for (const [grupo, itens] of GRUPOS) {
    caixas.append(criar("h3", "", grupo));
    for (const [chave, nome] of itens) {
      const b = criar("button", "caixa");
      b.type = "button";
      b.title = nome;
      b.setAttribute("aria-label", nome);
      b.innerHTML = `<svg viewBox="0 0 34 26" aria-hidden="true">${DESENHOS[chave]}</svg>`;
      b.addEventListener("click", () => usarCaixa(chave));
      caixinhas[chave] = b;
      caixas.append(b);
    }
  }
  const DICAS = {
    mais: "Clique no palco para colocar uma carga de +1 nC.",
    menos: "Clique no palco para colocar uma carga de −1 nC.",
    prova: "Clique no palco para soltar uma partícula de carga +e e massa 1 u, do repouso.",
    regua: "Arraste de um ponto a outro para medir a distância e a diferença de potencial."
  };
  function usarCaixa(chave) {
    if (chave === "desfazer" || chave === "refazer") return voltarNoTempo(chave);
    if (chave === "apagar") {
      mesa = { ...mesa, cargas: [], estudo: null };
      limparTela();
      tela.exemplo = null;
      montarBarra();
      mudou();
      return undefined;
    }
    if (chave in Corpos.LISTA) return abrirEstudo(chave);
    if (mesa.estudo) voltarAMesa();
    tela.caixa = tela.caixa === chave ? null : chave;
    if (tela.caixa !== "regua") tela.regua = null;
    if (tela.caixa !== "prova") soltarProva();
    if (tela.caixa) avisar(DICAS[tela.caixa]);
    else recado.textContent = "";
    mostrarCaixas();
    pedir();
    return undefined;
  }
  function mostrarCaixas() {
    for (const chave of ["mais", "menos", "prova", "regua"]) caixinhas[chave].setAttribute("aria-pressed", String(tela.caixa === chave));
    for (const chave of Object.keys(Corpos.LISTA)) caixinhas[chave].setAttribute("aria-pressed", String(mesa.estudo?.tipo === chave));
    caixinhas.desfazer.disabled = !historico.podeDesfazer;
    caixinhas.refazer.disabled = !historico.podeRefazer;
    caixinhas.apagar.disabled = !mesa.cargas.length && !mesa.estudo;
  }
  function soltarProva() {
    if (!tela.prova) return;
    tela.prova = null;
    recado.textContent = "";
  }

  // ---- Mudanças na mesa
  // Chame depois de mudar as cargas. guardar = false durante um arraste.
  function mudou({ guardar = true, rapido = false, manterFicha = false } = {}) {
    soltarProva();
    tela.montagem = null;
    if (guardar) historico.guardar(mesa);
    if (!daId(tela.escolhida)) {
      tela.escolhida = null;
      tela.ficha = false;
    }
    if (tela.conta !== null && !daId(tela.conta)) fecharConta();
    if (mesa.estudo) {
      mostrarTudo(manterFicha);
      return;
    }
    if (guardar && mesa.cargas.some(carga => foraDoPalco(carga))) enquadrarTudo();
    preparar(rapido);
    mostrarTudo(manterFicha);
  }
  function foraDoPalco(carga) {
    const v = vista.limites();
    return carga.x < v.x0 || carga.x > v.x1 || carga.y < v.y0 || carga.y > v.y1;
  }
  function enquadrarTudo(extras = []) {
    vista.enquadrar([...mesa.cargas.map(({ x, y }) => [x, y]), ...extras], mesa.quadrado);
  }
  function mostrarTudo(manterFicha = false) {
    palco.classList.toggle("estudando", Boolean(mesa.estudo));
    if (vista.altura !== palco.clientHeight) medir();
    for (const elemento of [leitura, nota]) elemento.hidden = Boolean(mesa.estudo);
    ladoRelevo.hidden = Boolean(mesa.estudo) || tela.modo !== "relevo";
    mostrarBarra();
    mostrarCaixas();
    mostrarSelos();
    mostrarConta();
    mostrarAlvos();
    if (!manterFicha) montarFicha();
    if (!mesa.estudo) mostrarSonda();
    pedir();
  }
  function limparTela() {
    tela.escolhida = null;
    tela.ficha = false;
    tela.selo = null;
    tela.regua = null;
    tela.forcas = false;
    fecharConta();
    soltarProva();
  }
  function voltarNoTempo(chave) {
    const estado = chave === "desfazer" ? historico.desfazer() : historico.refazer();
    if (!estado) return;
    const tipoAntes = mesa.estudo?.tipo;
    mesa = estado;
    tela.regua = null;
    tela.exemplo = null;
    proximoId = Math.max(proximoId, ...mesa.cargas.map(carga => carga.id + 1));
    if (mesa.estudo?.tipo !== tipoAntes) tela.somaDesde = performance.now() / 1000;
    montarBarra();
    mudou({ guardar: false });
    if (!mesa.estudo && mesa.cargas.some(carga => foraDoPalco(carga))) {
      enquadrarTudo();
      mudou({ guardar: false });
    }
  }

  // Diz se (x, y) está livre. ignorar: a própria carga que se move.
  const vizinhaEm = (x, y, ignorar) => mesa.cargas.find(carga => carga.id !== ignorar && Math.hypot(carga.x - x, carga.y - y) < separacao());

  function colocarCarga(sinal, x, y) {
    if (mesa.cargas.length >= MAXIMO) return avisar(`A mesa aceita até ${MAXIMO} cargas. Apague uma para colocar outra.`);
    const [cx, cy] = [encaixar(x), encaixar(y)];
    if (vizinhaEm(cx, cy)) return avisar("Já há uma carga aí. Duas cargas não ocupam o mesmo ponto.");
    const nova = { id: proximoId++, q: sinal * 1e-9, x: cx, y: cy, unidade: "nC", presa: false };
    mesa = { ...mesa, cargas: [...mesa.cargas, nova] };
    tela.escolhida = nova.id;
    tela.ficha = true;
    tela.exemplo = null;
    recado.textContent = "";
    return mudou();
  }
  function apagarCarga(id) {
    mesa = { ...mesa, cargas: mesa.cargas.filter(carga => carga.id !== id) };
    tela.escolhida = null;
    tela.ficha = false;
    tela.exemplo = null;
    mudou();
    canvas.focus({ preventScroll: true });
  }
  function trocarCarga(id, mudanca, opcoes) {
    mesa = { ...mesa, cargas: mesa.cargas.map(carga => (carga.id === id ? { ...carga, ...mudanca } : carga)) };
    tela.exemplo = null;
    mudou(opcoes);
  }
  // Move sem deixar cair em cima de outra: para na distância mínima.
  function moverCarga(id, x, y, opcoes) {
    const outra = vizinhaEm(x, y, id);
    if (outra) {
      const [dx, dy] = [x - outra.x, y - outra.y];
      const r = Math.hypot(dx, dy);
      const angulo = r ? Math.atan2(dy, dx) : 0;
      [x, y] = [outra.x + separacao() * 1.001 * Math.cos(angulo), outra.y + separacao() * 1.001 * Math.sin(angulo)];
      if (vizinhaEm(x, y, id)) return;
    }
    trocarCarga(id, { x, y }, opcoes);
  }

  function soltarParticula(x, y) {
    if (!mesa.cargas.length) return avisar("Coloque uma carga antes: sem campo, a partícula fica parada.");
    if (cargaSobAPonta(x, y)) return avisar("Solte a partícula fora das cargas.");
    const caminho = Calculo.trajetoria(mesa.cargas, x, y, { raio: carga => raioPx(carga) / vista.px, limites: vista.limites(), duracao: 14 });
    tela.prova = { caminho, t: 0, n: 0, texto: "" };
    if (caminho.desvio > 0.01) avisar("Perto demais de uma carga: a conta do movimento perdeu precisão.");
    return pedir();
  }

  // ---- Ficha da carga
  function posicionarFicha() {
    const carga = daId(tela.escolhida);
    if (ficha.hidden || !carga) return;
    const [x, y] = cargaNaTela(carga);
    const outras = mesa.cargas.filter(outra => outra !== carga).map(cargaNaTela);
    const nulos = tela.selo === "nulo" ? pronto.nulos.map(([a, b]) => vista.paraTela(a, b, alturaEm(a, b))) : [];
    Ficha.posicionar(ficha, palco, x, y, raioPx(carga), [...outras, ...nulos]);
  }
  // Em tela estreita a ficha ocupa a base; o desenho sobe para a carga continuar à vista.
  function abrirEspaco() {
    const carga = daId(tela.escolhida);
    let desce = 0;
    if (estreito() && !ficha.hidden && carga) {
      const livre = vista.altura - ficha.offsetHeight - 16;
      const y = cargaNaTela(carga)[1] - vista.desce;
      desce = Math.min(0, livre / 2 - y);
    }
    if (Math.abs(desce - vista.desce) < 1) return;
    vista.desce = desce;
    preparar();
    mostrarAlvos();
  }
  let camposFicha = null;
  function montarFicha() {
    const carga = daId(tela.escolhida);
    ficha.hidden = !tela.ficha || !carga || Boolean(mesa.estudo);
    if (ficha.hidden) {
      camposFicha = null;
      if (!mesa.estudo) abrirEspaco();
      return;
    }
    if (camposFicha?.id === carga.id) {
      camposFicha.atualizar();
    } else {
      construirFicha(carga);
    }
    posicionarFicha();
    if (!arraste) abrirEspaco();
  }
  function construirFicha(primeira) {
    const { id } = primeira;
    const titulo = criar("h3", "");
    const nome = criar("b", "");
    nome.id = "nome-ficha";
    ficha.setAttribute("aria-labelledby", "nome-ficha");
    const lado = criar("span", "");
    const cadeado = Ficha.botao("", () => trocarCarga(id, { presa: !daId(id).presa }), "icone");
    const fechar = Ficha.botao("×", () => fecharFicha(true), "icone");
    fechar.setAttribute("aria-label", "Fechar");
    lado.append(cadeado, fechar);
    titulo.append(nome, lado);
    const valor = Ficha.campo({
      rotulo: "Carga", base: "C", unidades: CARGAS, unidade: primeira.unidade, valor: primeira.q,
      validar: q => (q === 0 ? "A carga não pode ser zero. Para tirá-la, use Apagar." : Math.abs(q) > 1 || Math.abs(q) < 1e-21 ? "Use um módulo entre 10⁻²¹ C e 1 C." : ""),
      aoMudar: (q, unidade) => trocarCarga(id, { q, unidade }),
      aoErrar: () => { forca.textContent = ""; }
    });
    const rotulo = criar("label", "");
    const posicao = criar("input", "");
    posicao.id = "campo-posicao";
    rotulo.htmlFor = posicao.id;
    posicao.autocomplete = "off";
    const aviso = criar("p", "aviso");
    aviso.setAttribute("role", "status");
    posicao.addEventListener("input", () => {
      const erro = lerPosicao(id, posicao.value);
      aviso.textContent = erro;
      aviso.classList.toggle("ruim", Boolean(erro));
      posicao.setAttribute("aria-invalid", String(Boolean(erro)));
      if (erro) forca.textContent = "";
    });
    const forca = criar("p", "");
    const linha = criar("div", "linha");
    linha.append(Ficha.botao("Ver a conta", () => abrirConta(id)), Ficha.botao("Apagar", () => apagarCarga(id)));
    ficha.replaceChildren(titulo, valor.caixa, rotulo, posicao, aviso, forca, linha);

    camposFicha = {
      id,
      atualizar() {
        const carga = daId(id);
        const n = numeroDe(carga);
        nome.textContent = `Carga q${Conta.indice(n + 1)}`;
        cadeado.setAttribute("aria-pressed", String(carga.presa));
        cadeado.setAttribute("aria-label", carga.presa ? "Soltar a carga" : "Prender a carga no lugar");
        cadeado.title = carga.presa ? "Presa: clique para soltar" : "Prender no lugar";
        cadeado.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v9H5zM8 11V7a4 4 0 0 1 ${carga.presa ? "8 0v4" : "7.5-1.8"}"/></svg>`;
        rotulo.textContent = `Posição x; y (${unidadeDaEscala()[0]})`;
        posicao.disabled = carga.presa;
        if (document.activeElement !== valor.entrada) {
          valor.lista.value = carga.unidade;
          valor.mostrar(carga.q);
        }
        if (document.activeElement !== posicao) {
          posicao.value = `${coordenada(carga.x)}; ${coordenada(carga.y)}`;
          posicao.setAttribute("aria-invalid", "false");
          aviso.textContent = "";
        }
        const f = Calculo.forca(mesa.cargas, n);
        forca.replaceChildren("Força sobre ela: ", criar("b", "", Unidades.formatar(f.modulo, "N")), f.nula ? (mesa.cargas.length > 1 ? ", em equilíbrio." : ", sozinha na mesa.") : `, ${Conta.sentido(f.fx, f.fy)}.`);
      }
    };
    camposFicha.atualizar();
  }
  function lerPosicao(id, texto) {
    const partes = texto.replace(/[()]/g, "").split(";");
    const exemplo = "Escreva x; y com ponto e vírgula, como 30; −5.";
    if (partes.length !== 2) return exemplo;
    const [x, y] = partes.map(Numeros.ler);
    if (x === null || y === null) return exemplo;
    const fator = unidadeDaEscala()[1];
    const limite = 50 * mesa.quadrado;
    if (Math.abs(x * fator) > limite || Math.abs(y * fator) > limite) return `Use de −${coordenada(limite)} a ${coordenada(limite)} nesta escala.`;
    const outra = vizinhaEm(x * fator, y * fator, id);
    if (outra) return `Aí já está q${Conta.indice(numeroDe(outra) + 1)}. Fique a pelo menos ${coordenada(separacao())} ${unidadeDaEscala()[0]}.`;
    trocarCarga(id, { x: x * fator, y: y * fator });
    return "";
  }
  function abrirFicha(id, focar = false) {
    tela.escolhida = id;
    tela.ficha = true;
    if (tela.conta !== null && tela.conta !== id) fecharConta();
    mostrarTudo();
    if (focar) ficha.querySelector("input").focus();
  }
  function fecharFicha(focar = false) {
    const id = tela.escolhida;
    tela.ficha = false;
    tela.escolhida = null;
    fecharConta();
    mostrarTudo();
    if (focar) alvos.querySelector(`[data-id="${id}"]`)?.focus();
  }

  // ---- Selos
  const SELOS = { nulo: "Ponto de campo nulo", circunferencia: "V = 0 em uma circunferência", dipolo: "Dipolo", forcas: "Forças", energia: "Energia do conjunto", equilibrio: "Equilíbrio" };
  const selosDisponiveis = () => [...(pronto.nulos.length ? ["nulo"] : []), ...pronto.reconhecidos];
  const numero = criar("span", "numero");
  function mostrarSelos() {
    const nomes = mesa.estudo ? selosDoEstudo() : selosDisponiveis().map(chave => [chave, SELOS[chave], tela.selo === chave, () => escolherSelo(chave)]);
    const focado = document.activeElement?.dataset?.selo;
    selos.replaceChildren(...nomes.map(([chave, texto, ligado, aoClicar]) => {
      const b = Ficha.botao(texto, aoClicar, "selo");
      b.dataset.selo = chave;
      b.setAttribute("aria-pressed", String(ligado));
      return b;
    }), numero);
    if (focado) selos.querySelector(`[data-selo="${focado}"]`)?.focus();
    mostrarNumero();
  }
  function escolherSelo(chave) {
    const liga = tela.selo !== chave;
    tela.selo = liga ? chave : null;
    fecharConta();
    tela.montagem = null;
    if (chave === "forcas") tela.forcas = liga;
    if (chave === "energia" && liga && !parado()) tela.montagem = { inicio: performance.now() / 1000, t: 0 };
    mostrarTudo();
  }
  function mostrarNumero() {
    const novo = textoDoNumero();
    if (numero.textContent !== novo) numero.textContent = novo;
  }
  function textoDoNumero() {
    if (mesa.estudo) return `E = ${Unidades.formatar(Math.abs(Corpos.LISTA[mesa.estudo.tipo].campo(mesa.estudo.Q, mesa.estudo.tamanho, mesa.estudo.distancia)), "N/C")}`;
    if (tela.selo === "nulo") {
      if (pronto.nulos.length > 1) return `${pronto.nulos.length} pontos com E = 0`;
      const [x, y] = pronto.nulos[0];
      return Math.abs(y) < mesa.quadrado * 1e-6 && Math.abs(x) > mesa.quadrado * 1e-6 ? `E = 0 em x = ${coordenada(x)} ${unidadeDaEscala()[0]}` : `E = 0 em ${lugar(x, y)}`;
    }
    if (tela.selo === "circunferencia") return `raio = ${Unidades.comprimento(Calculo.circunferenciaZero(...mesa.cargas).raio)}`;
    if (tela.selo === "dipolo") return `p = ${Numeros.formatar(Calculo.momentoDipolo(...mesa.cargas).modulo, 3)} C·m`;
    if (tela.selo === "forcas") {
      const j = Math.max(0, numeroDe(daId(tela.escolhida)));
      return `F${Conta.indice(j + 1)} = ${Unidades.formatar(Calculo.forca(mesa.cargas, j).modulo, "N")}`;
    }
    if (tela.selo === "energia") {
      const { pares, total } = Calculo.energia(mesa.cargas);
      const t = tela.montagem ? tela.montagem.t : Infinity;
      const parcial = tela.montagem ? pares.filter(par => t >= par.j + 0.8).reduce((soma, par) => soma + par.u, 0) : total;
      return `U = ${Unidades.formatar(parcial, "J")}`;
    }
    if (tela.selo === "equilibrio") return "F = 0";
    return "";
  }

  // ---- Conta
  const cabeca = criar("div", "cabeca-conta");
  const acoes = criar("div", "");
  const botaoImagem = Ficha.botao("Baixar imagem", () => baixarImagem());
  const botaoCsv = Ficha.botao("Baixar dados (CSV)", () => baixarCsv());
  const corpoConta = criar("div", "");
  achar("#titulo-conta").replaceWith(cabeca);
  const tituloConta = criar("h2", "", "Conta");
  tituloConta.id = "titulo-conta";
  acoes.append(botaoImagem, botaoCsv);
  cabeca.append(tituloConta, acoes);
  contaCaixa.append(sondaConta.caixa, corpoConta);

  function mostrarConta() {
    botaoCsv.hidden = !mesa.estudo;
    sondaConta.caixa.hidden = Boolean(mesa.estudo);
    const abertos = new Set([...corpoConta.querySelectorAll("details")].flatMap((quadro, n) => (quadro.open ? [n] : [])));
    const assunto = mesa.estudo ? `estudo ${mesa.estudo.tipo}` : tela.conta !== null ? `carga ${tela.conta}` : `selo ${tela.selo}`;
    const mesmo = corpoConta.dataset.assunto === assunto;
    corpoConta.dataset.assunto = assunto;
    let partes = [];
    if (mesa.estudo) {
      tituloConta.textContent = `Conta: ${Corpos.LISTA[mesa.estudo.tipo].nome.toLowerCase()}, ${Corpos.LISTA[mesa.estudo.tipo].lugar}`;
      partes = Conta.corpo(mesa.estudo);
    } else if (tela.conta !== null) {
      tituloConta.textContent = "Conta: força na carga";
      partes = Conta.forca(mesa.cargas, numeroDe(daId(tela.conta)));
    } else {
      tituloConta.textContent = tela.selo ? `Conta: ${SELOS[tela.selo][0].toLowerCase() === "v" ? SELOS[tela.selo] : SELOS[tela.selo].toLowerCase()}` : "Conta";
      partes = contaDoSelo();
    }
    corpoConta.replaceChildren(...partes);
    const quadros = [...corpoConta.querySelectorAll("details")];
    if (mesmo) quadros.forEach((quadro, n) => { quadro.open = abertos.has(n); });
    if (!mesa.estudo && tela.conta !== null) {
      quadros.forEach((quadro, n) => {
        if (n + 1 === tela.passo) quadro.open = true;
        quadro.addEventListener("toggle", () => aoAbrirPasso(quadros, n));
      });
    }
  }
  function contaDoSelo() {
    const { cargas } = mesa;
    if (tela.selo === "nulo") return Conta.nulo(cargas, pronto.nulos, lugar);
    if (tela.selo === "circunferencia") return Conta.circunferencia(cargas, lugar);
    if (tela.selo === "dipolo") return Conta.dipolo(cargas);
    if (tela.selo === "forcas") return Conta.todasAsForcas(cargas);
    if (tela.selo === "equilibrio") return Conta.equilibrio(cargas);
    if (tela.selo === "energia") return Conta.energia(cargas);
    const dica = criar("p", "dica", mesa.cargas.length > 1 ? "Clique em um selo, ou em uma carga e em “Ver a conta”, para abrir os passos." : "Coloque duas cargas ou mais para ver forças e energia.");
    return [dica];
  }
  // O passo desenhado no palco é o do último cartão aberto.
  function aoAbrirPasso(quadros, n) {
    if (!quadros[n].isConnected) return;
    if (quadros[n].open) {
      if (tela.passo === n + 1) return;
      tela.passo = n + 1;
    } else {
      const outros = quadros.flatMap((quadro, k) => (quadro.open ? [k + 1] : []));
      const novo = outros.length ? Math.max(...outros) : 0;
      if (novo === tela.passo) return;
      tela.passo = novo;
    }
    tela.desde = performance.now() / 1000;
    pedir();
  }
  function abrirConta(id) {
    tela.conta = id;
    tela.selo = null;
    tela.passo = 1;
    tela.desde = performance.now() / 1000;
    mostrarTudo();
    corpoConta.querySelector("summary")?.focus({ preventScroll: true });
    corpoConta.scrollIntoView({ block: "nearest", behavior: parado() ? "auto" : "smooth" });
  }
  function fecharConta() {
    tela.conta = null;
    tela.passo = 0;
  }

  // ---- Lista para leitores de tela e alvos do teclado
  function mostrarAlvos() {
    const focado = document.activeElement?.dataset?.id;
    if (mesa.estudo) {
      alvos.replaceChildren();
      const { tipo, Q, tamanho, distancia } = mesa.estudo;
      lista.replaceChildren(criar("li", "", `${Corpos.LISTA[tipo].nome} com carga ${Unidades.formatar(Q, "C")} e ${Corpos.LISTA[tipo].medida.toLowerCase()} de ${Unidades.comprimento(tamanho)}. Ponto P a ${Unidades.comprimento(distancia)}. As setas movem o ponto P.`));
      return;
    }
    const velhos = new Map([...alvos.children].map(alvo => [alvo.dataset.id, alvo]));
    const novos = mesa.cargas.map((carga, n) => {
      const alvo = velhos.get(String(carga.id)) || novoAlvo(carga.id);
      const [x, y] = cargaNaTela(carga);
      alvo.style.left = `${x}px`;
      alvo.style.top = `${y}px`;
      alvo.setAttribute("aria-label", descricao(carga, n));
      return alvo;
    });
    if (novos.length !== alvos.children.length || novos.some((alvo, n) => alvo !== alvos.children[n])) {
      alvos.replaceChildren(...novos);
      if (focado) alvos.querySelector(`[data-id="${focado}"]`)?.focus();
    }
    lista.replaceChildren(...mesa.cargas.map((carga, n) => {
      const f = Calculo.forca(mesa.cargas, n);
      return criar("li", "", `${descricao(carga, n)}. Força: ${Unidades.formatar(f.modulo, "N")}${f.nula ? "" : `, ${Conta.sentido(f.fx, f.fy)}`}.`);
    }), ...pronto.nulos.map(([x, y]) => criar("li", "", `Campo nulo em ${lugar(x, y)}.`)));
  }
  const descricao = (carga, n) => `Carga ${n + 1}, ${Conta.valorCarga(carga)}, em ${lugar(carga.x, carga.y)}${carga.presa ? ", presa" : ""}`;
  function novoAlvo(id) {
    const alvo = Ficha.botao("", () => abrirFicha(id, true), "alvo");
    alvo.dataset.id = id;
    alvo.addEventListener("focus", () => {
      if (!alvo.matches(":focus-visible") || tela.escolhida === id) return;
      tela.escolhida = id;
      if (tela.ficha) montarFicha();
      mostrarNumero();
      pedir();
    });
    alvo.addEventListener("keydown", evento => {
      const passo = SETAS[evento.key];
      if (!passo) return;
      evento.preventDefault();
      const carga = daId(id);
      if (carga.presa) return avisar("Esta carga está presa. Abra a ficha e solte o cadeado.");
      const quanto = mesa.quadrado * (evento.shiftKey ? 1 : 0.2);
      return moverCarga(id, Number((carga.x + passo[0] * quanto).toPrecision(10)), Number((carga.y + passo[1] * quanto).toPrecision(10)));
    });
    return alvo;
  }
  const SETAS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

  // ---- Corpos carregados
  function abrirEstudo(tipo) {
    if (mesa.estudo?.tipo === tipo) return voltarAMesa();
    limparTela();
    tela.caixa = null;
    const medidas = { anel: [0.1, 0.07], disco: [0.1, 0.07], fio: [0.2, 0.05], esfera: [0.1, 0.05] }[tipo];
    mesa = { ...mesa, estudo: { tipo, Q: 1e-9, tamanho: medidas[0], distancia: medidas[1] } };
    recado.textContent = "";
    montarBarra();
    mudou();
    return reverSoma();
  }
  function voltarAMesa() {
    mesa = { ...mesa, estudo: null };
    montarBarra();
    palco.classList.remove("estudando");
    medir();
    mudou();
  }
  function reverSoma() {
    tela.somaDesde = performance.now() / 1000;
    pedir();
  }
  const COMPRIMENTOS = [["mm", 1e-3], ["cm", 0.01], ["m", 1]];
  const unidadeBoa = valor => (Math.abs(valor) >= 1 ? "m" : Math.abs(valor) >= 0.01 || valor === 0 ? "cm" : "mm");
  let camposDoEstudo = null;
  function montarCamposDoEstudo() {
    const { tipo, Q, tamanho, distancia } = mesa.estudo;
    const { medida, eixo } = Corpos.LISTA[tipo];
    const doisLados = tipo === "anel" || tipo === "disco";
    const mudarEstudo = mudanca => {
      if (mesa.estudo?.tipo !== tipo) return; // o corpo já saiu da mesa
      mesa = { ...mesa, estudo: { ...mesa.estudo, ...mudanca } };
      tela.somaDesde = -1e9;
      mudou();
    };
    const comum = { classe: "campo-estudo", aoErrar: () => { numero.textContent = ""; } };
    camposDoEstudo = {
      tipo,
      Q: Ficha.campo({ ...comum, rotulo: "Carga Q", base: "C", unidades: CARGAS.slice(0, 3), unidade: "nC", valor: Q, validar: q => (q === 0 || Math.abs(q) > 1 || Math.abs(q) < 1e-18 ? "De 10⁻¹⁸ C a 1 C, com sinal." : ""), aoMudar: q => mudarEstudo({ Q: q }) }),
      tamanho: Ficha.campo({ ...comum, rotulo: medida, base: "m", unidades: COMPRIMENTOS, unidade: unidadeBoa(tamanho), valor: tamanho, validar: t => (t < 1e-4 || t > 100 ? "De 0,1 mm a 100 m." : ""), aoMudar: t => mudarEstudo({ tamanho: t }) }),
      distancia: Ficha.campo({
        ...comum, rotulo: `Distância ${eixo}`, base: "m", unidades: COMPRIMENTOS, unidade: unidadeBoa(distancia), valor: distancia,
        validar: d => (Math.abs(d) > 1000 ? "Até 1000 m." : !doisLados && d < 0 ? "A distância não é negativa." : tipo === "fio" && d < 1e-6 ? "Sobre o fio, E não tem valor." : ""),
        aoMudar: d => mudarEstudo({ distancia: d })
      })
    };
    camposEstudo.replaceChildren(camposDoEstudo.Q.caixa, camposDoEstudo.tamanho.caixa, camposDoEstudo.distancia.caixa);
  }
  function selosDoEstudo() {
    const { tipo, Q, tamanho, distancia } = mesa.estudo;
    const ir = d => () => {
      if (mesa.estudo?.tipo !== tipo) return;
      mesa = { ...mesa, estudo: { ...mesa.estudo, distancia: Number(d.toPrecision(6)) } };
      camposDoEstudo.distancia.lista.value = unidadeBoa(d);
      camposDoEstudo.distancia.mostrar(mesa.estudo.distancia);
      tela.somaDesde = -1e9;
      mudou();
    };
    const perto = (d, tolerancia = 1e-3) => Math.abs(distancia - d) <= tolerancia * tamanho;
    const pontual = 10 * tamanho;
    const longe = Math.abs(distancia) >= pontual * 0.999 && Corpos.diferencaDaPontual(tipo, Q, tamanho, distancia) < 0.02;
    const nomes = [];
    if (tipo === "anel") nomes.push(["maximo", "E máximo em R/√2", perto(Corpos.maximoDoAnel(tamanho)), ir(Corpos.maximoDoAnel(tamanho))], ["centro", "E = 0 no centro", perto(0), ir(0)]);
    if (tipo === "disco") nomes.push(["plano", "De perto, um plano infinito", perto(tamanho / 100, 2e-3), ir(tamanho / 100)]);
    if (tipo === "fio") nomes.push(["infinito", "De perto, um fio infinito", perto(tamanho / 100, 2e-3), ir(tamanho / 100)]);
    if (tipo === "esfera") nomes.push(["centro", "E = 0 no centro", perto(0), ir(0)], ["borda", "E máximo na superfície", perto(tamanho), ir(tamanho)]);
    nomes.push(["longe", "De longe, uma carga pontual", longe, ir(pontual)]);
    return nomes;
  }

  // ---- Gestos no palco
  let arraste = null;
  let espera = 0;
  const lugarDoEvento = evento => {
    const r = canvas.getBoundingClientRect();
    return [evento.clientX - r.left, evento.clientY - r.top];
  };
  function cargaEm(sx, sy) {
    let melhor = null;
    let perto = 14;
    for (const carga of mesa.cargas) {
      const [x, y] = cargaNaTela(carga);
      const d = Math.hypot(sx - x, sy - y) - raioPx(carga);
      if (d < perto) {
        perto = d;
        melhor = carga;
      }
    }
    return melhor;
  }
  // No relevo, procura o ponto da superfície sob o mouse; no mapa, é o próprio ponto.
  function mesaEm(sx, sy) {
    let [x, y] = vista.paraMesa(sx, sy, 0);
    if (vista.t) {
      let h = 0;
      for (let n = 0; n < 8; n++) {
        h += (alturaEm(x, y) - h) * 0.5;
        [x, y] = vista.paraMesa(sx, sy, h);
      }
    }
    return [x, y];
  }
  function moverSonda(sx, sy) {
    const [x, y] = mesaEm(sx, sy);
    tela.sonda = { x, y };
    tela.sondaViva = true;
    if (!mesa.estudo) mostrarSonda();
    pedir();
  }
  const pontaDaRegua = (sx, sy) => {
    const carga = cargaEm(sx, sy);
    if (carga) return { x: carga.x, y: carga.y };
    const [x, y] = vista.paraMesa(sx, sy, 0);
    return { x: encaixar(x), y: encaixar(y) };
  };

  canvas.addEventListener("pointerdown", evento => {
    if (evento.button || arraste) return;
    canvas.setPointerCapture(evento.pointerId);
    canvas.focus({ preventScroll: true });
    const [x, y] = lugarDoEvento(evento);
    const toque = evento.pointerType !== "mouse";
    if (mesa.estudo) {
      arraste = { tipo: "ponto" };
      return moverPonto(x, y);
    }
    if (tela.caixa === "regua") {
      const a = pontaDaRegua(x, y);
      tela.regua = null;
      arraste = { tipo: "regua", a };
      return pedir();
    }
    const carga = cargaEm(x, y);
    arraste = { tipo: carga ? "carga" : "fundo", id: carga?.id, x, y, andou: false, giro: vista.giro, tomba: vista.tomba, toque };
    if (carga) {
      const [cx, cy] = cargaNaTela(carga);
      arraste.dx = cx - x;
      arraste.dy = cy - y;
    } else if (toque) {
      // Segurar o dedo acende a sonda.
      espera = setTimeout(() => {
        if (arraste?.tipo !== "fundo" || arraste.andou) return;
        arraste.tipo = "sonda";
        moverSonda(x, y - 30);
      }, 300);
    }
    return undefined;
  });

  canvas.addEventListener("pointermove", evento => {
    const [x, y] = lugarDoEvento(evento);
    if (!arraste) {
      if (evento.pointerType !== "mouse" || mesa.estudo) return;
      palco.classList.toggle("sobre-carga", Boolean(cargaEm(x, y)) && tela.caixa !== "regua");
      moverSonda(x, y);
      return;
    }
    if (arraste.tipo === "ponto") return mesa.estudo ? void moverPonto(x, y) : undefined;
    if (arraste.tipo === "sonda") return void moverSonda(x, y - 30);
    if (arraste.tipo === "regua") {
      tela.regua = { a: arraste.a, b: pontaDaRegua(x, y) };
      return void pedir();
    }
    if (!arraste.andou && Math.hypot(x - arraste.x, y - arraste.y) < (arraste.toque ? 8 : 4)) return;
    if (!arraste.andou) clearTimeout(espera);
    arraste.andou = true;
    if (arraste.tipo === "carga") {
      const carga = daId(arraste.id);
      if (carga.presa) return void avisar("Esta carga está presa. Abra a ficha e solte o cadeado.");
      palco.classList.add("arrastando");
      const margem = 12;
      const sx = Math.min(vista.largura - margem, Math.max(margem, x + arraste.dx));
      const sy = Math.min(vista.altura - margem, Math.max(margem, y + arraste.dy));
      const [mx, my] = vista.paraMesa(sx, sy, alturaDaCarga(carga));
      moverCarga(arraste.id, encaixar(mx), encaixar(my), { guardar: false, rapido: true });
      return;
    }
    if (tela.modo === "relevo") {
      vista.giro = arraste.giro + (x - arraste.x) * 0.006;
      vista.tomba = Math.min(1.25, Math.max(0.35, arraste.tomba - (y - arraste.y) * 0.005));
      pintarFixa();
      mostrarAlvos();
      posicionarFicha();
      pedir();
    }
  });

  function soltar(evento, cancelado) {
    clearTimeout(espera);
    if (!arraste) return;
    const feito = arraste;
    arraste = null;
    palco.classList.remove("arrastando");
    const [x, y] = lugarDoEvento(evento);
    if (feito.tipo === "ponto") {
      historico.guardar(mesa);
      mostrarCaixas();
      return;
    }
    if (feito.tipo === "carga") {
      if (feito.andou) mudou();
      else if (!cancelado) abrirFicha(feito.id);
      return;
    }
    if (feito.tipo !== "fundo" || feito.andou || cancelado) return;
    const [mx, my] = mesaEm(x, y);
    if (tela.caixa === "mais") colocarCarga(1, mx, my);
    else if (tela.caixa === "menos") colocarCarga(-1, mx, my);
    else if (tela.caixa === "prova") soltarParticula(mx, my);
    else if (tela.ficha || tela.conta !== null) fecharFicha();
  }
  // Sem isto, o toque também viraria um clique no que a ficha acabou de pôr sob o dedo.
  canvas.addEventListener("touchend", evento => evento.preventDefault());
  canvas.addEventListener("pointerup", evento => soltar(evento, false));
  canvas.addEventListener("pointercancel", evento => soltar(evento, true));
  canvas.addEventListener("pointerleave", () => {
    if (arraste) return;
    tela.sondaViva = false;
    pedir();
  });

  function moverPonto(sx, sy) {
    const partes = Estudo.layout(vista.largura, vista.altura, mesa.estudo);
    let distancia = Estudo.distanciaEm(partes, mesa.estudo, sx, sy);
    if (mesa.estudo.tipo === "fio" || mesa.estudo.tipo === "esfera") distancia = Math.max(0, distancia);
    mudarPonto(distancia, false);
  }
  function mudarPonto(distancia, guardar) {
    if (!mesa.estudo) return;
    mesa = { ...mesa, estudo: { ...mesa.estudo, distancia } };
    camposDoEstudo.distancia.lista.value = unidadeBoa(distancia);
    camposDoEstudo.distancia.mostrar(distancia);
    tela.somaDesde = -1e9;
    mudou({ guardar });
  }

  // ---- Teclado
  canvas.addEventListener("keydown", evento => {
    const passo = SETAS[evento.key];
    if (mesa.estudo) {
      if (!passo) return;
      evento.preventDefault();
      const quanto = Estudo.raioDe(mesa.estudo) * (evento.shiftKey ? 0.5 : 0.05);
      const nova = mesa.estudo.distancia + (passo[0] + passo[1]) * quanto;
      const piso = mesa.estudo.tipo === "fio" ? mesa.estudo.tamanho * 0.01 : mesa.estudo.tipo === "esfera" ? 0 : -Infinity;
      mudarPonto(Number(Math.max(piso, nova).toPrecision(6)), true);
      return;
    }
    if (passo) {
      evento.preventDefault();
      const quanto = mesa.quadrado * (evento.shiftKey ? 1 : 0.2);
      const v = vista.limites();
      tela.sonda = {
        x: Math.min(v.x1, Math.max(v.x0, encaixar(tela.sonda.x) + passo[0] * quanto)),
        y: Math.min(v.y1, Math.max(v.y0, encaixar(tela.sonda.y) + passo[1] * quanto))
      };
      tela.sondaViva = true;
      if (tela.regua?.aberta) tela.regua.b = { ...tela.sonda };
      mostrarSonda();
      pedir();
      return;
    }
    if (evento.key !== "Enter" && evento.key !== " ") return;
    evento.preventDefault();
    const { x, y } = tela.sonda;
    if (tela.caixa === "mais") colocarCarga(1, x, y);
    else if (tela.caixa === "menos") colocarCarga(-1, x, y);
    else if (tela.caixa === "prova") soltarParticula(x, y);
    else if (tela.caixa === "regua") {
      if (tela.regua?.aberta) {
        tela.regua = { a: tela.regua.a, b: { x, y } };
        avisar(textoDaRegua());
      } else {
        tela.regua = { a: { x, y }, b: { x, y }, aberta: true };
        avisar("Ponto A marcado. Mova com as setas e tecle Enter no ponto B.");
      }
      pedir();
    }
  });
  addEventListener("keydown", evento => {
    const escrevendo = /^(INPUT|SELECT|TEXTAREA)$/.test(evento.target.tagName);
    const tecla = evento.key.toLowerCase();
    if ((evento.ctrlKey || evento.metaKey) && !escrevendo && (tecla === "z" || tecla === "y")) {
      evento.preventDefault();
      voltarNoTempo(tecla === "y" || evento.shiftKey ? "refazer" : "desfazer");
    } else if (evento.key === "Delete" && !escrevendo && tela.escolhida !== null) {
      evento.preventDefault();
      apagarCarga(tela.escolhida);
    } else if (evento.key === "Escape") {
      if (tela.ficha) fecharFicha(true);
      else if (tela.caixa) usarCaixa(tela.caixa);
      else if (mesa.estudo) voltarAMesa();
    }
  });

  // ---- Baixar
  function baixar(nome, url) {
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function baixarImagem() {
    // Redesenha em 2× em uma tela à parte, já com o fundo.
    const antes = window.devicePixelRatio;
    const copia = document.createElement("canvas");
    copia.width = vista.largura * 2;
    copia.height = vista.altura * 2;
    const c = copia.getContext("2d");
    if (antes >= 2) {
      c.drawImage(canvas, 0, 0, copia.width, copia.height);
    } else {
      Object.defineProperty(window, "devicePixelRatio", { value: 2, configurable: true });
      redimensionar();
      quadro(0, performance.now());
      c.drawImage(canvas, 0, 0, copia.width, copia.height);
      Object.defineProperty(window, "devicePixelRatio", { value: antes, configurable: true, writable: true });
      redimensionar();
      pedir();
    }
    copia.toBlob(blob => baixar(mesa.estudo ? `${mesa.estudo.tipo}.png` : "cargas-campo-potencial.png", URL.createObjectURL(blob)), "image/png");
  }
  function baixarCsv() {
    const texto = valor => String(Number(valor.toPrecision(7))).replace(".", ",");
    const { eixo } = Corpos.LISTA[mesa.estudo.tipo];
    const linhas = [`${eixo} (m);E (N/C);V (V)`, ...Estudo.amostras(mesa.estudo).map(({ x, campo, potencial }) => [x, campo, potencial].map(texto).join(";"))];
    baixar(`${mesa.estudo.tipo}.csv`, URL.createObjectURL(new Blob([`\ufeff${linhas.join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" })));
  }

  // ---- Tamanho
  function redimensionar() {
    const d = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(vista.largura * d);
    canvas.height = Math.round(vista.altura * d);
    if (!mesa.estudo && pronto) pintarFixa();
  }
  function medir() {
    vista.largura = palco.clientWidth;
    vista.altura = palco.clientHeight;
    vista.relevo = Math.min(130, vista.altura * 0.25, vista.largura * 0.25);
    redimensionar();
  }
  let larguraAntes = 0;
  new ResizeObserver(() => {
    if (palco.clientWidth === larguraAntes && palco.clientHeight === vista.altura) return;
    larguraAntes = palco.clientWidth;
    medir();
    if (!historico) return;
    enquadrarTudo(tela.exemplo === null ? [] : Exemplos[tela.exemplo].mostrar);
    if (!mesa.estudo) preparar();
    mostrarTudo();
  }).observe(palco);

  function abrirExemplo(n) {
    const exemplo = Exemplos[n];
    limparTela();
    tela.caixa = null;
    const emE = exemplo.quadrado < 1e-9;
    mesa = {
      quadrado: exemplo.quadrado,
      cargas: exemplo.cargas.map(carga => ({ ...carga, id: proximoId++, unidade: emE ? "e" : Math.abs(carga.q) >= 1e-6 ? "µC" : "nC", presa: false })),
      estudo: null
    };
    tela.exemplo = n;
    tela.sonda = { x: exemplo.sonda[0], y: exemplo.sonda[1] };
    tela.sondaViva = false;
    vista.desce = 0;
    enquadrarTudo(exemplo.mostrar);
    preparar();
    if (selosDisponiveis().includes(exemplo.selo)) tela.selo = exemplo.selo;
    if (exemplo.selo === "forcas") tela.forcas = true;
    if (exemplo.escolhida !== undefined && !estreito()) {
      tela.escolhida = mesa.cargas[exemplo.escolhida].id;
      tela.ficha = true;
    }
    if (historico) historico.guardar(mesa);
    else historico = Historico.criar(mesa);
    montarBarra();
    mostrarTudo();
  }

  addEventListener("movimento", () => { if (historico) pedir(); });
  document.fonts?.ready.then(() => {
    if (!pronto) return;
    pintarFixa();
    pedir();
  });
  medir();
  larguraAntes = palco.clientWidth;
  abrirExemplo(0);
})();

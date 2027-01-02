// A malha infinita: o palco vira uma rede sem fim, e a pessoa escolhe dois nós.
const MalhaTela = (() => {
  const D = Desenho;
  const LADO = 1.95; // comprimento de cada ligação, em quadrados da grade
  const RAIZ3 = Math.sqrt(3);
  const PASSOS = 12;
  const TIPOS = {
    hexagonal: { nome: "Hexagonal (grafeno)", z: 3, vizinho: "2/3", a1: [RAIZ3, 0], a2: [RAIZ3 / 2, 1.5] },
    quadrada: { nome: "Quadrada", z: 4, vizinho: "1/2", a1: [1, 0], a2: [0, 1] },
    triangular: { nome: "Triangular", z: 6, vizinho: "1/3", a1: [1, 0], a2: [0.5, RAIZ3 / 2] }
  };
  // Um nó: { m, n, t }, com t = 1 só no segundo tipo da malha hexagonal.
  function lugar(tipo, { m, n, t }) {
    const { a1, a2 } = TIPOS[tipo];
    const k = t ? 1 / 3 : 0;
    return [0, 1].map(i => LADO * ((m + k) * a1[i] + (n + k) * a2[i]));
  }
  function vizinhos(tipo, { m, n, t }) {
    if (tipo === "quadrada") return [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([i, j]) => ({ m: m + i, n: n + j, t: 0 }));
    if (tipo === "triangular") return [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].map(([i, j]) => ({ m: m + i, n: n + j, t: 0 }));
    return t ? [[0, 0], [1, 0], [0, 1]].map(([i, j]) => ({ m: m + i, n: n + j, t: 0 })) : [[0, 0], [-1, 0], [0, -1]].map(([i, j]) => ({ m: m + i, n: n + j, t: 1 }));
  }
  const igual = (p, q) => p && q && p.m === q.m && p.n === q.n && p.t === q.t;
  const saoVizinhos = (tipo, p, q) => vizinhos(tipo, p).some(no => igual(no, q));
  // Quantas ligações no caminho mais curto.
  function passos(tipo, p, q) {
    const [i, j] = [q.m - p.m, q.n - p.n];
    if (tipo === "quadrada") return Math.abs(i) + Math.abs(j);
    const triangular = (a, b) => Math.max(Math.abs(a), Math.abs(b), Math.abs(a + b));
    if (tipo === "triangular") return triangular(i, j);
    if (p.t === q.t) return 2 * triangular(i, j);
    const s = q.t ? 1 : -1;
    return 1 + 2 * Math.min(triangular(s * i, s * j), triangular(s * i + 1, s * j), triangular(s * i, s * j + 1));
  }
  function resistencia(tipo, p, q) {
    const [i, j] = [q.m - p.m, q.n - p.n];
    if (tipo !== "hexagonal" || p.t === q.t) return Nucleo.malha(tipo, i, j);
    return q.t ? Nucleo.malhaHexagonal(i, j, 1) : Nucleo.malhaHexagonal(-i, -j, 1);
  }

  function nova(tipo = "hexagonal") {
    const a = { m: 0, n: 0, t: 0 };
    return { tipo, a, b: vizinhos(tipo, a)[0], passo: 0 };
  }

  // Os nós que cabem no palco.
  function visiveis(vista, tipo) {
    const [x0, y0] = vista.paraGrade(0, 0);
    const [x1, y1] = vista.paraGrade(vista.largura, vista.altura);
    const { a1, a2 } = TIPOS[tipo];
    const saida = [];
    for (let n = Math.floor(y0 / LADO / a2[1]) - 1; n <= Math.ceil(y1 / LADO / a2[1]) + 1; n++) {
      const desloca = n * a2[0];
      for (let m = Math.floor((x0 / LADO - desloca) / a1[0]) - 1; m <= Math.ceil((x1 / LADO - desloca) / a1[0]) + 1; m++) {
        for (const t of tipo === "hexagonal" ? [0, 1] : [0]) saida.push({ m, n, t });
      }
    }
    return saida;
  }
  // Some perto das bordas: a malha não acaba, só deixa de ser desenhada.
  function forca(vista, [x, y]) {
    const longe = Math.min(x / 90, (vista.largura - x) / 90, y / 80, (vista.altura - y) / 80);
    return Math.max(0, Math.min(1, longe));
  }

  function desenhar(g, vista, malha) {
    const { tipo, a, b, passo } = malha;
    const nos = visiveis(vista, tipo);
    const tela = no => vista.paraTela(...lugar(tipo, no));
    const meia = (no, outro) => outro.t === no.t ? (outro.m > no.m || (outro.m === no.m && outro.n > no.n)) : no.t === 0;
    for (const no of nos) {
      const p = tela(no);
      for (const outro of vizinhos(tipo, no)) {
        if (!meia(no, outro)) continue;
        const q = tela(outro);
        const alfa = forca(vista, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
        if (alfa <= 0) continue;
        const entre = (igual(no, a) && igual(outro, b)) || (igual(no, b) && igual(outro, a));
        g.globalAlpha = entre ? 1 : 0.75 * alfa;
        D.componente(g, "R", p, q, vista.escala * 0.72, { cor: entre ? D.LARANJA : D.SUAVE, largura: entre ? 3.4 : 2 });
      }
    }
    for (const no of nos) {
      const p = tela(no);
      g.globalAlpha = forca(vista, p);
      D.disco(g, ...p, 4.2 * Math.max(0.7, vista.escala), D.BRANCO);
    }
    g.globalAlpha = 1;
    if (malha.sobre && !igual(malha.sobre, a) && !igual(malha.sobre, b)) D.anel(g, ...tela(malha.sobre), 13, D.LARANJA, 2, null, [4, 3]);
    if (malha.cursor && !malha.sobre) D.anel(g, ...tela(malha.cursor), 20, D.BRANCO, 2, null, [4, 3]);
    if (passo && b) setas(g, vista, malha, tela);
    if (a) D.terminal(g, ...tela(a), "A", vista.escala);
    if (b) D.terminal(g, ...tela(b), "B", vista.escala);
  }
  // As correntes do argumento da superposição, para vizinhos.
  function setas(g, vista, { tipo, a, b, passo }, tela) {
    const { z } = TIPOS[tipo];
    const uma = (de, ate, cor, texto, lado = 0) => {
      const [p, q] = [tela(de), tela(ate)];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [ux, uy] = [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
      const s = 13 * lado * vista.escala;
      const [x0, y0, x1, y1] = [p[0] + ux * d * 0.24 - uy * s, p[1] + uy * d * 0.24 + ux * s, p[0] + ux * d * 0.78 - uy * s, p[1] + uy * d * 0.78 + ux * s];
      D.seta(g, x0, y0, x1, y1, D.FUNDO, 8);
      D.seta(g, x0, y0, x1, y1, cor, 4);
      if (texto) {
        // Os rótulos ficam do lado de fora da seta.
        const fora = lado || 1;
        D.letra(g, texto, (x0 + x1) / 2 - uy * 19 * fora, (y0 + y1) / 2 + ux * 19 * fora, { cor, peso: 600, tamanho: 14 });
      }
    };
    if (passo === 1) for (const no of vizinhos(tipo, a)) uma(a, no, D.LARANJA, `I/${z}`);
    if (passo === 2) for (const no of vizinhos(tipo, b)) uma(no, b, D.AZUL, `I/${z}`);
    if (passo === 3) {
      uma(a, b, D.LARANJA, `I/${z}`, 1);
      uma(a, b, D.AZUL, `I/${z}`, -1);
    }
  }

  // O nó mais perto de um ponto da tela, ou null.
  function sob(vista, malha, sx, sy) {
    let melhor = null;
    for (const no of visiveis(vista, malha.tipo)) {
      const [x, y] = vista.paraTela(...lugar(malha.tipo, no));
      const d = Math.hypot(x - sx, y - sy);
      if (d < 30 * Math.max(0.6, vista.escala) && (!melhor || d < melhor.d)) melhor = { d, no };
    }
    return melhor?.no || null;
  }

  function montar(app) {
    const { criar, botao } = Ficha;
    let valor = null;
    const dados = () => app.malha;
    function calcular() {
      const { tipo, a, b } = dados();
      valor = a && b ? resistencia(tipo, a, b) : null;
    }
    // O primeiro clique marca A, o segundo marca B, e o terceiro recomeça.
    function escolher(no) {
      if (!no) return;
      const malha = dados();
      if (!malha.a || malha.b) app.malha = { ...malha, a: no, b: null, passo: 0 };
      else {
        if (igual(malha.a, no)) return app.avisar("Escolha outro nó: entre um nó e ele mesmo, a resistência é zero.");
        if (passos(malha.tipo, malha.a, no) > PASSOS) return app.avisar(`Escolha um nó a até ${PASSOS} passos de A.`);
        app.malha = { ...malha, b: no };
      }
      calcular();
      app.mudouMalha();
    }
    function trocarTipo(tipo) {
      app.malha = nova(tipo);
      calcular();
      app.mudouMalha();
    }
    function mover(dx, dy) {
      const malha = dados();
      const agora = malha.cursor || malha.b || malha.a;
      const [x, y] = lugar(malha.tipo, agora);
      const lista = vizinhos(malha.tipo, agora).map(no => {
        const [nx, ny] = lugar(malha.tipo, no);
        return { no, junto: ((nx - x) * dx + (ny - y) * dy) / Math.hypot(nx - x, ny - y) };
      });
      malha.cursor = lista.sort((p, q) => q.junto - p.junto)[0].no;
      malha.sobre = null;
    }

    function conta(caixa) {
      const { tipo, a, b } = dados();
      const { z, vizinho } = TIPOS[tipo];
      const { linha, cartao, fracao } = Formula;
      if (!a || !b) return caixa.append(criar("p", "", "Clique em outro nó da malha para marcar B."));
      if (!saoVizinhos(tipo, a, b)) {
        caixa.append(cartao(1, "Por que não há uma conta curta", `<p>O atalho da superposição só dá a corrente nas ligações que saem de A e de B. Entre nós que não são vizinhos, falta saber como ela se divide no resto da malha.</p><p>A página soma as ondas de potencial que cabem em uma malha sem fim: uma integral, feita com 4000 pontos. Aqui, B está a ${passos(tipo, a, b)} passos de A.</p>${linha(`<i>R</i><sub>AB</sub> = <b>${Numeros.formatar(valor, 6)} R</b>`)}`, true));
        caixa.append(cartao(2, "Quanto mais longe, mais lento cresce", "<p>Longe de A, a corrente tem cada vez mais caminhos. A resistência continua crescendo, mas cada vez mais devagar: com o logaritmo da distância.</p>"));
        return undefined;
      }
      const passo = (n, titulo, texto) => {
        const feito = cartao(n, titulo, texto, n === 1);
        feito.lastElementChild.append(botao("Ver no palco", () => {
          app.malha = { ...dados(), passo: n };
          app.verPalco();
          app.pedir();
        }, "pequeno"));
        caixa.append(feito);
      };
      passo(1, "Injete uma corrente I em A e tire no infinito", `<p>Cada nó tem ${z} ligações iguais. Por simetria, a corrente se divide por igual entre elas: ${fracao("I", z)} em cada uma. Pela ligação até B passa ${fracao("I", z)}, de A para B.</p>`);
      passo(2, "Agora tire I de B, com ela vindo do infinito", `<p>Pela mesma simetria, chega ${fracao("I", z)} a B por cada uma das ${z} ligações. Pela ligação que vem de A passa ${fracao("I", z)}, também de A para B.</p>`);
      passo(3, "Some as duas situações", `<p>No infinito, o que saía e o que entrava se cancelam: sobra I entrando em A e saindo em B. Na ligação entre eles passa a soma:</p>${linha(`${fracao("I", z)} + ${fracao("I", z)} = ${fracao("2I", z)}`)}${linha(`<i>V</i><sub>AB</sub> = R · ${fracao("2I", z)}, e <i>R</i><sub>AB</sub> = ${fracao("<i>V</i><sub>AB</sub>", "I")} = ${fracao("2", z)} R${`2/${z}` === vizinho ? "" : ` = ${vizinho} R`} = <b>${vizinho} R</b>`.replace(` = ${vizinho} R = <b>`, " = <b>"))}`);
      return undefined;
    }

    return {
      calcular, escolher, trocarTipo, mover, conta,
      desenhar(g) { desenhar(g, app.vista, dados()); },
      selos: () => Object.entries(TIPOS).map(([id, { nome }]) => ({ id, texto: nome, ligado: dados().tipo === id, clicar: () => trocarTipo(id) })),
      numero() {
        const { tipo, a, b } = dados();
        if (valor === null) return "";
        if (saoVizinhos(tipo, a, b)) return `R<sub>AB</sub> = ${TIPOS[tipo].vizinho} R <small>≈ ${Numeros.formatar(valor, 4)} R</small>`;
        return `R<sub>AB</sub> = ${Numeros.formatar(valor, 6)} R`;
      },
      dica: () => (!dados().b ? "Agora clique em B." : "Todo traço é um resistor R, e a malha não tem fim. Clique em dois nós para medir entre eles."),
      sob: (x, y) => sob(app.vista, dados(), x, y)
    };
  }
  return { TIPOS, nova, lugar, vizinhos, passos, resistencia, montar };
})();

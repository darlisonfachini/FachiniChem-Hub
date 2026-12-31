// Desenha os três diagramas em SVG. Recebe as contas prontas.
const Grafico = (() => {
  const ESPACO = "http://www.w3.org/2000/svg";
  const MARGEM = { cima: 30, direita: 16, baixo: 46, esquerda: 54 };
  const LETRA = 12;

  function criar(nome, atributos, pai, texto) {
    const item = document.createElementNS(ESPACO, nome);
    for (const [chave, valor] of Object.entries(atributos)) item.setAttribute(chave, valor);
    if (texto !== undefined) item.textContent = texto;
    pai.append(item);
    return item;
  }

  // As cores vão escritas no SVG, e não como variáveis, para o arquivo exportado abrir fora da página.
  function lerCores() {
    const estilo = getComputedStyle(document.documentElement);
    const cor = nome => estilo.getPropertyValue(nome).trim();
    return { fundo: cor("--fundo"), painel: cor("--painel"), grade: cor("--borda"), borda: cor("--borda-campo"), texto: cor("--texto"), suave: cor("--texto-suave"), destaque: cor("--destaque") };
  }

  // Marcas em números redondos: 1, 2 ou 5 vezes uma potência de 10.
  function passoRedondo(tamanho, marcas) {
    const bruto = tamanho / marcas;
    const potencia = 10 ** Math.floor(Math.log10(bruto));
    return potencia * [1, 2, 5, 10].find(fator => fator * potencia >= bruto * 0.999);
  }

  function base(svg, { titulo, eixoX, eixoY, y: [yMenor, yMaior], quadrado }) {
    const cores = lerCores();
    const largura = Math.max(270, Math.round(svg.parentElement.clientWidth));
    // Um nome comprido de par passa a ocupar duas linhas.
    const linhas = titulo.join(" · ").length * LETRA * 0.55 < largura - MARGEM.esquerda ? [titulo.join(" · ")] : [titulo[0], titulo.slice(1).join(" · ")];
    const cima = MARGEM.cima + (linhas.length - 1) * 16;
    const interno = largura - MARGEM.esquerda - MARGEM.direita;
    const altura = Math.round((quadrado ? interno : Math.min(interno, 460)) + cima + MARGEM.baixo);
    const [x0, x1, y0, y1] = [MARGEM.esquerda, largura - MARGEM.direita, cima, altura - MARGEM.baixo];
    const escala = {
      x: valor => x0 + valor * (x1 - x0),
      y: valor => y1 - (valor - yMenor) / (yMaior - yMenor) * (y1 - y0),
      valorX: pixel => (pixel - x0) / (x1 - x0),
      valorY: pixel => yMenor + (y1 - pixel) / (y1 - y0) * (yMaior - yMenor)
    };
    svg.replaceChildren();
    for (const [chave, valor] of Object.entries({
      viewBox: `0 0 ${largura} ${altura}`, width: largura, height: altura,
      "font-family": "'IBM Plex Sans', 'Segoe UI', sans-serif", "font-size": LETRA
    })) svg.setAttribute(chave, valor);
    criar("rect", { width: largura, height: altura, fill: cores.painel }, svg);
    criar("rect", { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: cores.fundo, stroke: cores.borda }, svg);
    linhas.forEach((texto, i) => criar("text", { x: linhas.length > 1 ? 13 : x0, y: 18 + 16 * i, fill: cores.suave }, svg, texto));

    const marcas = (menor, maior, desenhar) => {
      const passo = passoRedondo(maior - menor, 6);
      const casas = Math.max(0, -Math.floor(Math.log10(passo) + 1e-9));
      for (let i = Math.ceil(menor / passo - 1e-9); i * passo <= maior + 1e-9; i++) {
        desenhar(i * passo, (i * passo).toFixed(casas).replace(".", ",").replace("-", "−"));
      }
    };
    marcas(0, 1, (valor, texto) => {
      const x = escala.x(valor);
      criar("line", { x1: x, x2: x, y1: y0, y2: y1, stroke: cores.grade, "stroke-width": 0.7 }, svg);
      criar("text", { x, y: y1 + 18, fill: cores.suave, "text-anchor": "middle" }, svg, texto);
    });
    marcas(yMenor, yMaior, (valor, texto) => {
      const y = escala.y(valor);
      criar("line", { x1: x0, x2: x1, y1: y, y2: y, stroke: cores.grade, "stroke-width": 0.7 }, svg);
      criar("text", { x: x0 - 8, y: y + 4, fill: cores.suave, "text-anchor": "end" }, svg, texto);
    });
    criar("text", { x: (x0 + x1) / 2, y: y1 + 38, fill: cores.suave, "text-anchor": "middle" }, svg, eixoX);
    const meio = (y0 + y1) / 2;
    criar("text", { x: 13, y: meio, fill: cores.suave, "text-anchor": "middle", transform: `rotate(-90 13 ${meio})` }, svg, eixoY);

    const caminho = pontos => pontos.map(([x, y], i) => `${i ? "L" : "M"}${escala.x(x).toFixed(2)} ${escala.y(y).toFixed(2)}`).join("");
    return {
      cores, escala,
      linha: (pontos, estilo = {}, pai = svg) => criar("path", { d: caminho(pontos), fill: "none", stroke: cores.texto, "stroke-width": 2, "stroke-linejoin": "round", ...estilo }, pai),
      // O contorno da cor do fundo separa o nome das linhas que passam atrás dele.
      nome: (x, y, texto, estilo = {}, pai = svg) => criar("text", {
        x: escala.x(x), y: escala.y(y), fill: cores.texto, stroke: cores.fundo, "stroke-width": 4, "paint-order": "stroke", "text-anchor": "middle", ...estilo
      }, pai, texto),
      marca: (x, y, estilo = {}, pai = svg) => criar("circle", { cx: escala.x(x), cy: escala.y(y), r: 5, fill: cores.destaque, stroke: cores.fundo, "stroke-width": 1.5, ...estilo }, pai),
      camada: () => criar("g", {}, svg)
    };
  }

  function marcarAzeotropo(tela, x, y) {
    tela.marca(x, y, { fill: tela.cores.fundo, stroke: tela.cores.texto, "stroke-width": 2 });
  }

  function temperatura(svg, { curva, azeotropo, titulo, nomeDoPrimeiro }) {
    const temperaturas = curva.map(ponto => ponto.t);
    const [menor, maior] = [Math.min(...temperaturas), Math.max(...temperaturas)];
    const folga = (maior - menor) * 0.15;
    const passo = passoRedondo(maior - menor + 2 * folga, 6);
    const limites = [Math.floor((menor - folga) / passo) * passo, Math.ceil((maior + folga) / passo) * passo];
    const tela = base(svg, { titulo, eixoX: `x, y (fração molar de ${nomeDoPrimeiro})`, eixoY: "Temperatura (°C)", y: limites });
    tela.linha(curva.map(({ x, t }) => [x, t]));
    tela.linha(curva.map(({ y, t }) => [y, t]), { "stroke-dasharray": "8 5" });
    const altura = limites[1] - limites[0];
    tela.nome(0.5, limites[1] - altura * 0.07, "vapor", { fill: tela.cores.suave });
    tela.nome(0.5, limites[0] + altura * 0.04, "líquido", { fill: tela.cores.suave });
    if (azeotropo) marcarAzeotropo(tela, azeotropo.x, azeotropo.t);
    const camada = tela.camada();
    return {
      escala: tela.escala, limites,
      mostrar({ x, y, t, z }) {
        camada.replaceChildren();
        if (t === undefined) return;
        const fina = { stroke: tela.cores.destaque, "stroke-width": 1.5 };
        if (x !== undefined) tela.linha([[x, t], [y, t]], fina, camada);
        if (z !== undefined) {
          tela.linha([[z, limites[0]], [z, t]], { ...fina, "stroke-dasharray": "3 4" }, camada);
          tela.marca(z, t, { fill: tela.cores.fundo, stroke: tela.cores.destaque, "stroke-width": 2 }, camada);
        }
        if (x !== undefined) [x, y].forEach(valor => tela.marca(valor, t, {}, camada));
      }
    };
  }

  function composicao(svg, { curva, azeotropo, titulo, nomeDoPrimeiro }) {
    const tela = base(svg, { titulo, eixoX: `x (${nomeDoPrimeiro} no líquido)`, eixoY: `y (${nomeDoPrimeiro} no vapor)`, y: [0, 1], quadrado: true });
    tela.linha([[0, 0], [1, 1]], { stroke: tela.cores.suave, "stroke-width": 1.2, "stroke-dasharray": "3 4" });
    tela.linha(curva.map(({ x, y }) => [x, y]));
    tela.nome(0.86, 0.76, "y = x", { fill: tela.cores.suave });
    if (azeotropo) marcarAzeotropo(tela, azeotropo.x, azeotropo.x);
    const camada = tela.camada();
    return {
      escala: tela.escala,
      mostrar({ x, y }) {
        camada.replaceChildren();
        if (x === undefined) return;
        tela.linha([[x, 0], [x, y], [0, y]], { stroke: tela.cores.destaque, "stroke-width": 1.5, "stroke-dasharray": "3 4" }, camada);
        tela.marca(x, y, {}, camada);
      }
    };
  }

  function mccabe(svg, { curva, coluna, dados, titulo, nomeDoPrimeiro }) {
    const { cores, escala, linha, nome, marca } = base(svg, { titulo, eixoX: `x (${nomeDoPrimeiro} no líquido)`, eixoY: `y (${nomeDoPrimeiro} no vapor)`, y: [0, 1], quadrado: true });
    const { zF, xD, xB } = dados;
    const { encontro, pontos } = coluna;
    linha([[0, 0], [1, 1]], { stroke: cores.suave, "stroke-width": 1.2, "stroke-dasharray": "3 4" });
    linha(curva.map(({ x, y }) => [x, y]));
    linha([[xD, xD], [encontro.x, encontro.y], [xB, xB]], { stroke: cores.suave, "stroke-width": 1.6 });
    linha([[zF, zF], [encontro.x, encontro.y]], { stroke: cores.suave, "stroke-width": 1.6, "stroke-dasharray": "7 4" });
    linha(pontos.map(({ x, y }) => [x, y]), { stroke: cores.destaque, "stroke-width": 1.6 });
    for (const [valor, texto] of [[xD, "xD"], [zF, "zF"], [xB, "xB"]]) {
      marca(valor, valor, { r: 3.5, fill: cores.texto });
      const x = escala.x(valor);
      nome(valor, valor, texto, { x: x + 8, y: escala.y(valor) + 15, "text-anchor": "start" });
    }
    // O número de cada estágio fica no canto do degrau, se houver espaço desde o último número escrito.
    let ultimo = null;
    pontos.filter((_, i) => i % 2 === 1).forEach(({ x, y }, i) => {
      const lugar = { x: escala.x(x) - 5, y: escala.y(y) - 6 };
      if (ultimo && Math.hypot(lugar.x - ultimo.x, lugar.y - ultimo.y) < 17) return;
      ultimo = lugar;
      nome(x, y, String(i + 1), { ...lugar, "text-anchor": "end", fill: cores.destaque });
    });
  }

  return { temperatura, composicao, mccabe };
})();

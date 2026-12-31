// Desenha os gráficos em SVG. Recebe as contas prontas, já com o sinal da convenção escolhida.
const Grafico = (() => {
  const ESPACO = "http://www.w3.org/2000/svg";
  const MARGEM = { cima: 30, direita: 18, baixo: 46, esquerda: 62 };
  const LETRA = 12;
  // Mais pontos do que isto não aparecem na tela e só engordam o arquivo exportado.
  const PONTOS_NO_DESENHO = 1000;
  // Traços das curvas comparadas; o quinto é contínuo como o primeiro, mas cinza e mais grosso.
  const tracos = cores => [
    { "stroke-width": 1.7 },
    { "stroke-width": 1.7, "stroke-dasharray": "9 4" },
    { "stroke-width": 2, "stroke-dasharray": "1 5", "stroke-linecap": "round" },
    { "stroke-width": 1.7, "stroke-dasharray": "14 4 3 4" },
    { "stroke-width": 2.6, stroke: cores.borda }
  ];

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

  function escreverMarca(valor, passo) {
    if (Math.abs(valor) < passo / 1000) return "0";
    const casas = Math.max(0, -Math.floor(Math.log10(passo) + 1e-9));
    if (casas > 4) return Numeros.formatar(valor, 2);
    return valor.toFixed(casas).replace(".", ",").replace("-", "−");
  }

  function base(svg, { titulo, eixoX, eixoY, x: [xMenor, xMaior], y: [yMenor, yMaior], invertido }) {
    const cores = lerCores();
    const largura = Math.max(270, Math.round(svg.parentElement.clientWidth));
    const altura = Math.round(Math.min(480, Math.max(300, largura * 0.72)));
    const [x0, x1, y0, y1] = [MARGEM.esquerda, largura - MARGEM.direita, MARGEM.cima, altura - MARGEM.baixo];
    const parte = valor => (valor - xMenor) / (xMaior - xMenor);
    const escala = {
      x: valor => x0 + (invertido ? 1 - parte(valor) : parte(valor)) * (x1 - x0),
      y: valor => y1 - (valor - yMenor) / (yMaior - yMenor) * (y1 - y0)
    };
    svg.replaceChildren();
    for (const [chave, valor] of Object.entries({
      viewBox: `0 0 ${largura} ${altura}`, width: largura, height: altura,
      "font-family": "'IBM Plex Sans', 'Segoe UI', sans-serif", "font-size": LETRA
    })) svg.setAttribute(chave, valor);
    criar("rect", { width: largura, height: altura, fill: cores.painel }, svg);
    criar("rect", { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: cores.fundo, stroke: cores.borda }, svg);
    criar("text", { x: x0, y: 18, fill: cores.suave }, svg, titulo);
    const marcas = (menor, maior, quantas, desenhar) => {
      const passo = passoRedondo(maior - menor, quantas);
      for (let i = Math.ceil(menor / passo - 1e-9); i * passo <= maior + passo * 1e-9; i++) desenhar(i * passo, escreverMarca(i * passo, passo));
    };
    const risco = valor => ({ stroke: valor === 0 ? cores.borda : cores.grade, "stroke-width": valor === 0 ? 1.2 : 0.7 });
    marcas(xMenor, xMaior, Math.min(8, Math.floor(largura / 65)), (valor, texto) => {
      const x = escala.x(valor);
      criar("line", { x1: x, x2: x, y1: y0, y2: y1, ...risco(1) }, svg);
      criar("text", { x, y: y1 + 18, fill: cores.suave, "text-anchor": "middle" }, svg, texto);
    });
    marcas(yMenor, yMaior, 6, (valor, texto) => {
      const y = escala.y(valor);
      criar("line", { x1: x0, x2: x1, y1: y, y2: y, ...risco(valor) }, svg);
      criar("text", { x: x0 - 8, y: y + 4, fill: cores.suave, "text-anchor": "end" }, svg, texto);
    });
    criar("text", { x: (x0 + x1) / 2, y: y1 + 38, fill: cores.suave, "text-anchor": "middle" }, svg, eixoX);
    const meio = (y0 + y1) / 2;
    criar("text", { x: 13, y: meio, fill: cores.suave, "text-anchor": "middle", transform: `rotate(-90 13 ${meio})` }, svg, eixoY);

    return {
      cores, escala,
      linha(xs, ys, estilo = {}, pai = svg) {
        const salto = Math.max(1, Math.floor(xs.length / PONTOS_NO_DESENHO));
        let caminho = "";
        for (let i = 0; i < xs.length; i++) {
          if (i % salto && i !== xs.length - 1) continue;
          caminho += `${i ? "L" : "M"}${escala.x(xs[i]).toFixed(1)} ${escala.y(ys[i]).toFixed(1)}`;
        }
        return criar("path", { d: caminho, fill: "none", stroke: cores.texto, "stroke-width": 2, "stroke-linejoin": "round", ...estilo }, pai);
      },
      // O contorno da cor do fundo separa o nome das linhas que passam atrás dele.
      nome: (x, y, texto, estilo = {}, pai = svg) => criar("text", {
        x, y, fill: cores.texto, stroke: cores.fundo, "stroke-width": 4, "paint-order": "stroke", "text-anchor": "middle", ...estilo
      }, pai, texto),
      marca: (x, y, estilo = {}, pai = svg) => criar("circle", { cx: escala.x(x), cy: escala.y(y), r: 5, fill: cores.destaque, stroke: cores.fundo, "stroke-width": 1.5, ...estilo }, pai),
      camada: () => criar("g", {}, svg)
    };
  }

  function limitesDe(curvas) {
    let [menor, maior] = [0, 0];
    for (const { corrente } of curvas) for (const valor of corrente) {
      if (valor < menor) menor = valor;
      if (valor > maior) maior = valor;
    }
    const folga = (maior - menor || 1) * 0.12;
    return [menor - folga, maior + folga];
  }

  const eixosDe = (curvas, { titulo, unidade, invertido }) => ({
    titulo, invertido,
    eixoX: "E (V)", eixoY: `Corrente (${unidade})`,
    x: [Math.min(curvas[0].inversao, curvas[0].inicial), Math.max(curvas[0].inversao, curvas[0].inicial)],
    y: limitesDe(curvas)
  });

  // Ponta de seta no ponto "indice" da curva, virada para onde a varredura vai.
  function seta(svg, { escala, cores }, { potencial, corrente }, indice) {
    const adiante = Math.min(potencial.length - 1, indice + Math.max(2, Math.round(potencial.length / 200)));
    const [x, y] = [escala.x(potencial[indice]), escala.y(corrente[indice])];
    const angulo = Math.atan2(escala.y(corrente[adiante]) - y, escala.x(potencial[adiante]) - x) * 180 / Math.PI;
    criar("path", { d: "M8 0L-5 -6L-2 0L-5 6Z", fill: cores.texto, stroke: cores.fundo, "stroke-width": 1, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angulo.toFixed(1)})` }, svg);
  }

  function voltamograma(svg, curva, opcoes) {
    const tela = base(svg, eixosDe([curva], opcoes));
    const { potencial, corrente, picos } = curva;
    const meio = (potencial.length - 1) / 2;
    tela.linha(potencial.subarray(0, meio + 1), corrente.subarray(0, meio + 1));
    tela.linha(potencial.subarray(meio), corrente.subarray(meio), { "stroke-dasharray": "8 4" });
    seta(svg, tela, curva, Math.round(meio * 0.25));
    seta(svg, tela, curva, Math.round(meio * 1.25));
    for (const [nome, pico] of [["Epc", picos.catodico], ["Epa", picos.anodico]]) {
      if (!pico) continue;
      tela.marca(pico.potencial, pico.corrente);
      const paraCima = pico.corrente > 0;
      tela.nome(tela.escala.x(pico.potencial), tela.escala.y(pico.corrente) + (paraCima ? -11 : 20), nome, { fill: tela.cores.destaque });
    }
    const camada = tela.camada();
    return {
      escala: tela.escala,
      mostrar(ponto) {
        camada.replaceChildren();
        if (ponto) tela.marca(ponto.potencial, ponto.corrente, { fill: tela.cores.fundo, stroke: tela.cores.destaque, "stroke-width": 2 }, camada);
      }
    };
  }

  function curvas(svg, lista, opcoes) {
    const tela = base(svg, eixosDe(lista, opcoes));
    lista.forEach(({ potencial, corrente }, i) => tela.linha(potencial, corrente, tracos(tela.cores)[i]));
    // O número fica sobre a própria curva, no pico de ida; sem pico, na inversão.
    const ocupados = [];
    lista.forEach(({ potencial, corrente, picos }, i) => {
      const meio = (potencial.length - 1) / 2;
      const [E, valor] = picos.catodico ? [picos.catodico.potencial, picos.catodico.corrente] : [potencial[meio], corrente[meio]];
      const lado = valor > 0 ? -1 : 1;
      const x = tela.escala.x(E);
      let y = tela.escala.y(valor) + 4;
      while (ocupados.some(outro => Math.abs(outro.x - x) < 12 && Math.abs(outro.y - y) < 14)) y += lado * 3;
      ocupados.push({ x, y });
      tela.nome(x, y, String(i + 1), { "font-weight": 600 });
    });
  }

  function raiz(svg, pontos, inclinacao, { titulo, unidade }) {
    const maiorX = Math.max(...pontos.map(ponto => ponto.x)) * 1.1;
    const maiorY = Math.max(maiorX * inclinacao, ...pontos.map(ponto => ponto.y)) * 1.05;
    const tela = base(svg, { titulo, eixoX: "√ν, com ν em V/s", eixoY: `|ipc| (${unidade})`, x: [0, maiorX], y: [0, maiorY] });
    tela.linha([0, maiorX], [0, maiorX * inclinacao], { stroke: tela.cores.suave, "stroke-width": 1.5, "stroke-dasharray": "7 4" });
    for (const { x, y, numero } of pontos) {
      tela.marca(x, y);
      tela.nome(tela.escala.x(x) + 4, tela.escala.y(y) + 20, String(numero), { "font-weight": 600 });
    }
  }

  // Amostra do traço de cada curva, para a tabela servir de legenda.
  function amostra(indice) {
    const svg = document.createElementNS(ESPACO, "svg");
    for (const [chave, valor] of Object.entries({ width: 46, height: 10, viewBox: "0 0 46 10", "aria-hidden": "true" })) svg.setAttribute(chave, valor);
    criar("path", { d: "M2 5H44", stroke: "currentColor", ...tracos(lerCores())[indice] }, svg);
    return svg;
  }

  return { voltamograma, curvas, raiz, amostra };
})();

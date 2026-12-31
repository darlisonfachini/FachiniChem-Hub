// Desenha o diagrama em SVG. Recebe as contas prontas e devolve o que a tela precisa para o ponto móvel.
const Grafico = (() => {
  const ESPACO = "http://www.w3.org/2000/svg";
  const LETRA = "'IBM Plex Sans', 'Segoe UI', sans-serif";
  const MARGEM = { cima: 34, direita: 56, baixo: 46, esquerda: 52 };
  const LETRA_REGIAO = 14;
  const LETRA_EIXO = 12;
  const NOMES_CLASSE = { corrosao: "Corrosão", passivacao: "Passivação", imunidade: "Imunidade" };

  function criar(nome, atributos, pai, texto) {
    const item = document.createElementNS(ESPACO, nome);
    for (const [chave, valor] of Object.entries(atributos)) item.setAttribute(chave, valor);
    if (texto !== undefined) item.textContent = texto;
    if (pai) pai.append(item);
    return item;
  }

  // As cores vão escritas no SVG, e não como variáveis, para o arquivo exportado abrir fora da página.
  function lerCores() {
    const estilo = getComputedStyle(document.documentElement);
    const cor = nome => estilo.getPropertyValue(nome).trim();
    return {
      fundo: cor("--fundo"), painel: cor("--painel"), campo: cor("--campo"), realce: cor("--realce"),
      borda: cor("--borda-campo"), texto: cor("--texto"), suave: cor("--texto-suave"), destaque: cor("--destaque")
    };
  }

  function desenhar(svg, { regioes, fronteiras, limites, titulo, porClasse }) {
    const cores = lerCores();
    const largura = Math.max(280, Math.round(svg.parentElement.clientWidth));
    const altura = Math.round(Math.min(620, Math.max(400, largura * 0.78)));
    const quadro = {
      x0: MARGEM.esquerda, x1: largura - MARGEM.direita,
      y0: MARGEM.cima, y1: altura - MARGEM.baixo
    };
    const escala = {
      x: pH => quadro.x0 + (pH - limites.pH[0]) / (limites.pH[1] - limites.pH[0]) * (quadro.x1 - quadro.x0),
      y: E => quadro.y1 - (E - limites.E[0]) / (limites.E[1] - limites.E[0]) * (quadro.y1 - quadro.y0),
      pH: x => limites.pH[0] + (x - quadro.x0) / (quadro.x1 - quadro.x0) * (limites.pH[1] - limites.pH[0]),
      E: y => limites.E[0] + (quadro.y1 - y) / (quadro.y1 - quadro.y0) * (limites.E[1] - limites.E[0])
    };

    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
    svg.setAttribute("width", largura);
    svg.setAttribute("height", altura);
    svg.setAttribute("font-family", LETRA);
    criar("rect", { width: largura, height: altura, fill: cores.painel }, svg);
    criarTexturas(svg, cores);
    criar("text", { x: quadro.x0, y: 20, fill: cores.suave, "font-size": LETRA_EIXO }, svg, titulo);

    const poligonos = regioes.map(({ especie, vertices }) => ({
      especie,
      classe: Calculo.classe(especie),
      pontos: vertices.map(({ pH, E }) => ({ x: escala.x(pH), y: escala.y(E) }))
    }));
    const formas = new Map(poligonos.map(({ especie, classe, pontos }) => [especie, criar("polygon", {
      points: pontos.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" "),
      fill: porClasse ? `url(#${classe})` : cores.fundo
    }, svg)]));

    desenharFronteiras(svg, fronteiras, escala, cores, porClasse);
    const linhas = desenharAgua(svg, limites, escala, quadro, cores);
    desenharEixos(svg, limites, escala, quadro, cores);
    const nomes = porClasse ? nomesDasClasses(poligonos, fronteiras) : poligonos.map(item => ({ texto: item.especie.formula, poligono: item.pontos }));
    escreverNomes(svg, nomes, poligonos, linhas, quadro, cores);

    const ponto = criar("g", { visibility: "hidden" }, svg);
    criar("path", { d: "M-13 0H-6M6 0H13M0 -13V-6M0 6V13", stroke: cores.destaque, "stroke-width": 2 }, ponto);
    criar("circle", { r: 5, fill: cores.destaque, stroke: cores.fundo, "stroke-width": 1.5 }, ponto);

    return {
      escala,
      moverPonto(pH, E, especies) {
        ponto.setAttribute("visibility", "visible");
        ponto.setAttribute("transform", `translate(${escala.x(pH).toFixed(2)} ${escala.y(E).toFixed(2)})`);
        if (!porClasse) formas.forEach((forma, especie) => forma.setAttribute("fill", especies.includes(especie) ? cores.realce : cores.fundo));
      },
      esconderPonto() {
        ponto.setAttribute("visibility", "hidden");
        if (!porClasse) formas.forEach(forma => forma.setAttribute("fill", cores.fundo));
      }
    };
  }

  // Riscas para corrosão, pontos para passivação e liso para imunidade: a cor não é o único sinal.
  function criarTexturas(svg, cores) {
    const base = criar("defs", {}, svg);
    const textura = (id, lado, fundo, extra = {}) => {
      const padrao = criar("pattern", { id, width: lado, height: lado, patternUnits: "userSpaceOnUse", ...extra }, base);
      criar("rect", { width: lado, height: lado, fill: fundo }, padrao);
      return padrao;
    };
    criar("path", { d: "M0 0V9", stroke: cores.borda, "stroke-width": 1.6 }, textura("corrosao", 9, cores.fundo, { patternTransform: "rotate(45)" }));
    criar("circle", { cx: 5, cy: 5, r: 1.2, fill: cores.suave }, textura("passivacao", 10, cores.campo));
    textura("imunidade", 10, cores.realce);
  }

  function desenharFronteiras(svg, fronteiras, escala, cores, porClasse) {
    for (const { uma, outra, inicio, fim } of fronteiras) {
      // No mapa de classes, a linha entre duas espécies da mesma classe não separa nada.
      if (porClasse && Calculo.classe(uma) === Calculo.classe(outra)) continue;
      criar("line", {
        x1: escala.x(inicio.pH), y1: escala.y(inicio.E), x2: escala.x(fim.pH), y2: escala.y(fim.E),
        stroke: cores.texto, "stroke-width": 1.8, "stroke-linecap": "round"
      }, svg);
    }
  }

  function desenharAgua(svg, limites, escala, quadro, cores) {
    return [["O₂/H₂O", Calculo.agua.oxigenio], ["H⁺/H₂", Calculo.agua.hidrogenio]].map(([nome, { a, b }]) => {
      const [comeco, final] = limites.pH.map(pH => ({ x: escala.x(pH), y: escala.y(a - b * pH) }));
      criar("line", { x1: comeco.x, y1: comeco.y, x2: final.x, y2: final.y, stroke: cores.suave, "stroke-width": 1.5, "stroke-dasharray": "7 5" }, svg);
      criar("text", { x: quadro.x1 + 6, y: final.y + 4, fill: cores.suave, "font-size": LETRA_EIXO }, svg, nome);
      return [comeco, final];
    });
  }

  function desenharEixos(svg, limites, escala, quadro, cores) {
    criar("rect", { x: quadro.x0, y: quadro.y0, width: quadro.x1 - quadro.x0, height: quadro.y1 - quadro.y0, fill: "none", stroke: cores.borda }, svg);
    const texto = { fill: cores.suave, "font-size": LETRA_EIXO };
    for (let pH = limites.pH[0]; pH <= limites.pH[1]; pH += 2) {
      const x = escala.x(pH);
      criar("line", { x1: x, x2: x, y1: quadro.y1, y2: quadro.y1 + 5, stroke: cores.borda }, svg);
      criar("text", { ...texto, x, y: quadro.y1 + 19, "text-anchor": "middle" }, svg, String(pH));
    }
    // Conta em décimos de volt, que são inteiros, para as marcas não acumularem erro.
    for (let decimos = Math.round(limites.E[0] * 10); decimos <= Math.round(limites.E[1] * 10); decimos += 4) {
      const y = escala.y(decimos / 10);
      criar("line", { x1: quadro.x0 - 5, x2: quadro.x0, y1: y, y2: y, stroke: cores.borda }, svg);
      criar("text", { ...texto, x: quadro.x0 - 9, y: y + 4, "text-anchor": "end" }, svg, (decimos / 10).toFixed(1).replace(".", ",").replace("-", "−"));
    }
    criar("text", { ...texto, x: (quadro.x0 + quadro.x1) / 2, y: quadro.y1 + 38, "text-anchor": "middle" }, svg, "pH");
    const meio = (quadro.y0 + quadro.y1) / 2;
    criar("text", { ...texto, x: 12, y: meio, "text-anchor": "middle", transform: `rotate(-90 12 ${meio})` }, svg, "E (V, contra o EPH)");
  }

  // Um nome por área contínua da mesma classe, escrito na maior região dela.
  function nomesDasClasses(poligonos, fronteiras) {
    const grupos = poligonos.map(item => [item]);
    const grupoDe = especie => grupos.find(grupo => grupo.some(item => item.especie === especie));
    for (const { uma, outra } of fronteiras) {
      const [primeiro, segundo] = [grupoDe(uma), grupoDe(outra)];
      if (primeiro === segundo || Calculo.classe(uma) !== Calculo.classe(outra)) continue;
      primeiro.push(...segundo);
      grupos.splice(grupos.indexOf(segundo), 1);
    }
    return grupos.map(grupo => {
      const maior = grupo.reduce((x, y) => area(y.pontos) > area(x.pontos) ? y : x);
      return { texto: NOMES_CLASSE[maior.classe], poligono: maior.pontos };
    });
  }

  function escreverNomes(svg, nomes, poligonos, linhas, quadro, cores) {
    const camada = criar("g", { "font-size": LETRA_REGIAO, "font-weight": 600, fill: cores.texto, "text-anchor": "middle" }, svg);
    const ocupados = [];
    const medidos = nomes.map(({ texto, poligono }) => {
      const item = criar("text", {}, camada, texto);
      return { item, poligono, largura: item.getComputedTextLength() + 10, altura: LETRA_REGIAO + 5 };
    });
    // Primeiro os que cabem na própria região; os de fora procuram o espaço que sobrou.
    const semLugar = medidos.filter(nome => {
      // Em uma faixa alta e estreita, o nome vai na vertical.
      const vertical = { ...nome, largura: nome.altura, altura: nome.largura };
      const horizontal = lugarDentro(nome, linhas);
      const lugar = horizontal || lugarDentro(vertical, linhas);
      if (lugar && !horizontal) nome.girado = true;
      if (lugar) colocar(nome, lugar);
      return !lugar;
    });
    for (const nome of semLugar) {
      const alvo = centro(nome.poligono);
      const lugar = lugarFora(nome, alvo, poligonos, linhas, ocupados, quadro);
      const caixa = colocar(nome, lugar);
      const ponta = { x: limitar(alvo.x, caixa.x0, caixa.x1), y: limitar(alvo.y, caixa.y0, caixa.y1) };
      criar("line", { x1: ponta.x, y1: ponta.y, x2: alvo.x, y2: alvo.y, stroke: cores.texto, "stroke-width": 1 }, camada);
      criar("circle", { cx: alvo.x, cy: alvo.y, r: 2.5 }, camada);
    }

    function colocar({ item, largura, altura, girado }, { x, y }) {
      const caixa = girado ? caixaEm(x, y, altura, largura) : caixaEm(x, y, largura, altura);
      const giro = girado ? { transform: `rotate(-90 ${x} ${y})` } : {};
      // Fundo liso atrás do nome, para ele não se misturar com as texturas nem com as linhas.
      const fundo = criar("rect", { ...giro, x: x - largura / 2 + 2, y: y - altura / 2, width: largura - 4, height: altura, rx: 3, fill: cores.fundo, "fill-opacity": 0.75 });
      item.before(fundo);
      if (girado) item.setAttribute("transform", giro.transform);
      item.setAttribute("x", x);
      item.setAttribute("y", y + LETRA_REGIAO * 0.35);
      ocupados.push(caixa);
      return caixa;
    }
  }

  const limitar = (valor, menor, maior) => Math.min(maior, Math.max(menor, valor));
  const caixaEm = (x, y, largura, altura) => ({ x0: x - largura / 2, x1: x + largura / 2, y0: y - altura / 2, y1: y + altura / 2 });
  const cantos = ({ x0, x1, y0, y1 }) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];

  function area(pontos) {
    return Math.abs(pontos.reduce((soma, ponto, i) => {
      const seguinte = pontos[(i + 1) % pontos.length];
      return soma + ponto.x * seguinte.y - seguinte.x * ponto.y;
    }, 0)) / 2;
  }

  function centro(pontos) {
    const media = chave => pontos.reduce((soma, ponto) => soma + ponto[chave], 0) / pontos.length;
    return { x: media("x"), y: media("y") };
  }

  // Menor distância até os lados; negativa se o ponto está fora. Vale porque o polígono é convexo.
  function folga(pontos, { x, y }) {
    const meio = centro(pontos);
    return Math.min(...pontos.map((inicio, i) => {
      const fim = pontos[(i + 1) % pontos.length];
      const tamanho = Math.hypot(fim.x - inicio.x, fim.y - inicio.y);
      if (tamanho < 1e-6) return Infinity;
      const lado = ponto => ((fim.x - inicio.x) * (ponto.y - inicio.y) - (fim.y - inicio.y) * (ponto.x - inicio.x)) / tamanho;
      return lado({ x, y }) * Math.sign(lado(meio));
    }));
  }

  const cabe = (pontos, caixa) => Math.min(...cantos(caixa).map(canto => folga(pontos, canto)));

  function cruzaLinha([comeco, final], { x0, x1, y0, y1 }) {
    const alturaEm = x => comeco.y + (x - comeco.x) / (final.x - comeco.x) * (final.y - comeco.y);
    const [cima, baixo] = [alturaEm(x0), alturaEm(x1)].sort((a, b) => a - b);
    return cima < y1 && baixo > y0;
  }

  // Procura, em uma malha, o lugar com mais folga; um nome sobre a linha da água só se não houver outro.
  function lugarDentro({ poligono, largura, altura }, linhas) {
    const [xs, ys] = [poligono.map(p => p.x), poligono.map(p => p.y)];
    let melhor = null;
    for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) {
      const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * i / 40;
      const y = Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * j / 40;
      const caixa = caixaEm(x, y, largura, altura);
      const espaco = cabe(poligono, caixa);
      if (espaco < 1) continue;
      // Além de certa folga, sobra espaço de qualquer jeito: o que decide é ficar perto do centro.
      const nota = Math.min(espaco, 30) - (linhas.some(linha => cruzaLinha(linha, caixa)) ? 1000 : 0)
        - Math.hypot(x - centro(poligono).x, y - centro(poligono).y) / 20;
      if (!melhor || nota > melhor.nota) melhor = { x, y, nota };
    }
    return melhor;
  }

  function lugarFora({ largura, altura }, alvo, poligonos, linhas, ocupados, quadro) {
    let melhor = null;
    for (let raio = 20; raio <= 220; raio += 8) for (let passo = 0; passo < 24; passo++) {
      const angulo = passo * Math.PI / 12;
      const x = alvo.x + (raio + largura / 2) * Math.cos(angulo);
      const y = alvo.y + raio * Math.sin(angulo);
      const caixa = caixaEm(x, y, largura, altura);
      if (caixa.x0 < quadro.x0 || caixa.x1 > quadro.x1 || caixa.y0 < quadro.y0 || caixa.y1 > quadro.y1) continue;
      const bate = ocupados.some(outro => caixa.x0 < outro.x1 && caixa.x1 > outro.x0 && caixa.y0 < outro.y1 && caixa.y1 > outro.y0);
      const cortaFronteira = !poligonos.some(({ pontos }) => cabe(pontos, caixa) >= 1);
      const cortaAgua = linhas.some(linha => cruzaLinha(linha, caixa));
      const nota = -raio - (bate ? 5000 : 0) - (cortaFronteira ? 300 : 0) - (cortaAgua ? 150 : 0);
      if (!melhor || nota > melhor.nota) melhor = { x, y, nota };
    }
    return melhor || alvo;
  }

  return { desenhar, NOMES_CLASSE };
})();

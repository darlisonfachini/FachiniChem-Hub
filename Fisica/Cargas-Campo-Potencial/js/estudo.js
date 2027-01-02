// O palco de estudo de um corpo carregado: o corpo, o ponto P, a soma dos dE e os gráficos de E e de V. Só desenha e mede.
const Estudo = (() => {
  const { LARANJA, AZUL, BRANCO, SUAVE, FUNDO, letra, traco, seta } = Desenho;
  const { abs, sign, hypot, sqrt, cos, sin, max, min, PI } = Math;
  const PARES = 12;
  const POR_PAR = 0.55; // segundos para cada par de pedacinhos
  const DURACAO = PARES * POR_PAR;

  // O raio do corpo: no fio, meio comprimento.
  const raioDe = estudo => (estudo.tipo === "fio" ? estudo.tamanho / 2 : estudo.tamanho);
  const doisLados = estudo => estudo.tipo === "anel" || estudo.tipo === "disco";

  // De onde até onde o ponto P pode ir, e o que os gráficos mostram.
  function faixa(estudo) {
    const longe = max(3.5 * raioDe(estudo), 1.12 * abs(estudo.distancia));
    return { menor: doisLados(estudo) ? -0.43 * longe : 0, maior: longe };
  }

  function layout(largura, altura, estudo) {
    const estreito = largura < 720;
    const corpo = estreito ? { x: 0, y: 0, l: largura, a: altura * 0.42 } : { x: 0, y: 0, l: largura * 0.56, a: altura };
    const lado = estreito
      ? { x: 0, y: altura * 0.42, l: largura, a: altura * 0.58 }
      : { x: largura * 0.56, y: 0, l: largura * 0.44, a: altura };
    const { menor, maior } = faixa(estudo);
    const px = min((corpo.l - 70) / (maior - menor), 0.33 * corpo.a / raioDe(estudo));
    // A meia largura do corpo também precisa caber à esquerda.
    const sobra = corpo.l - (maior - menor) * px;
    const minimo = estudo.tipo === "esfera" ? raioDe(estudo) * px + 14 : 40;
    const origem = max(minimo, corpo.x + sobra / 2 - menor * px);
    return {
      estreito, corpo, px, ox: origem, oy: corpo.y + corpo.a * 0.5,
      e: { x: lado.x + 62, y: lado.y + 34, l: lado.l - 82, a: lado.a / 2 - 66 },
      v: { x: lado.x + 62, y: lado.y + lado.a / 2 + 30, l: lado.l - 82, a: lado.a / 2 - 66 }
    };
  }

  // A distância apontada em (sx, sy), no corpo ou nos gráficos.
  function distanciaEm(partes, estudo, sx, sy) {
    const { menor, maior } = faixa(estudo);
    const grafico = [partes.e, partes.v].find(({ x, y, l, a }) => sx > x - 14 && sx < x + l + 14 && sy > y - 14 && sy < y + a + 24);
    const bruta = grafico ? menor + (sx - grafico.x) / grafico.l * (maior - menor) : (sx - partes.ox) / partes.px;
    const passo = raioDe(estudo) / 50;
    const redonda = Math.round(bruta / passo) * passo;
    const piso = estudo.tipo === "fio" ? passo * 2 : menor;
    return Number(min(maior / 1.12, max(piso, redonda)).toPrecision(6));
  }

  // Pares de pedacinhos simétricos. Coordenadas: z no eixo, y para cima, w para o fundo.
  function pedacos(estudo) {
    const R = raioDe(estudo);
    return Array.from({ length: PARES }, (_, k) => {
      if (estudo.tipo === "anel") {
        const angulo = (k + 0.5) * PI / PARES;
        return [{ z: 0, y: R * cos(angulo), w: R * sin(angulo) }, { z: 0, y: -R * cos(angulo), w: -R * sin(angulo) }];
      }
      if (estudo.tipo === "disco") {
        const raio = R * sqrt((k + 0.5) / PARES);
        const angulo = k * 2.4;
        return [{ z: 0, y: raio * cos(angulo), w: raio * sin(angulo) }, { z: 0, y: -raio * cos(angulo), w: -raio * sin(angulo) }];
      }
      if (estudo.tipo === "fio") {
        const y = R * (k + 0.5) / PARES;
        return [{ z: 0, y, w: 0 }, { z: 0, y: -y, w: 0 }];
      }
      const raio = R * Math.cbrt((k + 0.5) / PARES);
      const angulo = k * 2.4;
      return [{ z: raio * cos(angulo), y: abs(raio * sin(angulo)), w: 0 }, { z: raio * cos(angulo), y: -abs(raio * sin(angulo)), w: 0 }];
    });
  }

  function desenharCorpo(g, partes, estudo) {
    const { ox, oy, px } = partes;
    const R = raioDe(estudo) * px;
    const cor = estudo.Q > 0 ? LARANJA : AZUL;
    const claro = estudo.Q > 0 ? "255 155 113" : "134 182 214";
    g.strokeStyle = cor;
    g.lineWidth = 5;
    g.lineCap = "round";
    if (estudo.tipo === "fio") {
      traco(g, [[ox, oy - R], [ox, oy + R]], cor, 7);
    } else if (estudo.tipo === "esfera") {
      const brilho = g.createRadialGradient(ox - R * 0.35, oy - R * 0.4, R * 0.1, ox, oy, R);
      brilho.addColorStop(0, `rgb(${claro} / .5)`);
      brilho.addColorStop(1, `rgb(${claro} / .16)`);
      g.fillStyle = brilho;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(ox, oy, R, 0, 7);
      g.fill();
      g.stroke();
      const r = abs(estudo.distancia) * px;
      if (r < R && r > 2) {
        // Só a carga de dentro deste raio cria campo em P.
        g.fillStyle = `rgb(${claro} / .3)`;
        g.lineWidth = 1.5;
        g.setLineDash([5, 5]);
        g.beginPath();
        g.arc(ox, oy, r, 0, 7);
        g.fill();
        g.stroke();
        g.setLineDash([]);
      }
    } else {
      g.save();
      g.beginPath();
      g.ellipse(ox, oy, R * 0.32, R, 0, 0, 7);
      if (estudo.tipo === "disco") {
        g.fillStyle = `rgb(${claro} / .34)`;
        g.fill();
        g.lineWidth = 2;
      }
      g.stroke();
      g.restore();
    }
    // Sinais da carga sobre o corpo: a cor não é o único aviso.
    const sinal = estudo.Q > 0 ? "+" : "−";
    const lugares = estudo.tipo === "fio" ? [[-14, -0.6], [-14, 0], [-14, 0.6]].map(([a, b]) => [ox + a, oy + b * R]) : [[ox, oy - R - 13], [ox, oy + R + 13]];
    for (const [x, y] of lugares) letra(g, sinal, x, y, { cor, tamanho: 18, peso: 600 });
  }

  const naTela = (partes, { z, y, w }) => [partes.ox + z * partes.px + w * partes.px * 0.32, partes.oy - y * partes.px];

  // passo: segundos desde o começo da soma; a partir de DURACAO, a soma está completa.
  function desenharSoma(g, partes, estudo, campo, maximo, passo) {
    const px0 = partes.ox + estudo.distancia * partes.px;
    const py0 = partes.oy;
    const pronta = passo >= DURACAO;
    const atual = pronta ? PARES : Math.floor(passo / POR_PAR);
    const parte = pronta ? 1 : passo / POR_PAR - atual;
    const lado = sign(estudo.Q);
    const TAMANHO = partes.estreito ? 38 : 54;
    // A seta dE de um pedacinho: afasta-se dele se Q é positiva. "junta" tira aos poucos a parte transversal.
    const setinha = (pedaco, junta) => {
      const [dz, dy, dw] = [estudo.distancia - pedaco.z, -pedaco.y, -pedaco.w];
      const r = hypot(dz, dy, dw) || 1;
      const eixo = lado * dz / r * TAMANHO;
      const lateral = 1 - junta;
      return [eixo + lado * dw / r * 0.32 * TAMANHO * lateral, -lado * dy / r * TAMANHO * lateral];
    };
    const pares = pedacos(estudo);
    pares.forEach((par, k) => {
      if (k > atual) return;
      par.forEach((pedaco, qual) => {
        const inicio = qual * 0.32;
        const nasce = k < atual ? 1 : Ciclo.suave((parte - inicio) / 0.25);
        if (nasce <= 0) return;
        const [x, y] = naTela(partes, pedaco);
        const vivo = k === atual;
        g.fillStyle = BRANCO;
        g.globalAlpha = vivo ? 1 : 0.5;
        g.beginPath();
        g.arc(x, y, vivo ? 5.5 : 3, 0, 7);
        g.fill();
        g.globalAlpha = 1;
        const junta = vivo ? Ciclo.suave((parte - 0.68) / 0.28) : 0;
        const [a, b] = setinha(pedaco, junta);
        if (vivo) {
          traco(g, [[x, y], [px0, py0]], "rgb(241 240 238 / .3)", 1, [3, 5]);
          seta(g, px0, py0, px0 + a * nasce, py0 + b * nasce, BRANCO, 2.2);
          if (nasce > 0.6 && junta < 0.3) {
            letra(g, "dq", x - 16, y - 12, { tamanho: 13 });
            letra(g, "dE", px0 + a * 1.32, py0 + b * 1.32, { tamanho: 13 });
          }
        } else {
          g.globalAlpha = pronta ? 0.42 : 0.2;
          seta(g, px0, py0, px0 + a, py0 + b, SUAVE, 1.3);
          g.globalAlpha = 1;
        }
      });
    });
    const feito = pronta ? 1 : (atual + Ciclo.suave((parte - 0.75) / 0.25)) / PARES;
    const comprimento = (partes.estreito ? 90 : 150) * sqrt(min(1, abs(campo) / maximo));
    if (campo !== 0) {
      const fim = px0 + sign(campo) * comprimento * feito;
      seta(g, px0, py0, fim, py0, LARANJA, 5);
      if (pronta) letra(g, "E", (px0 + fim) / 2, py0 - 17, { cor: LARANJA, tamanho: 17, peso: 600 });
    }
    g.fillStyle = FUNDO;
    g.strokeStyle = BRANCO;
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(px0, py0, 7, 0, 7);
    g.fill();
    g.stroke();
    letra(g, "P", px0, py0 + 22, { tamanho: 15, peso: 600 });
  }

  function divisoes(menor, maior, quantas) {
    const bruto = (maior - menor) / quantas;
    const base = 10 ** Math.floor(Math.log10(bruto));
    const passo = [1, 2, 5, 10].map(n => n * base).find(valor => valor >= bruto * 0.999);
    const lista = [];
    for (let n = Math.ceil(menor / passo - 1e-9); n * passo <= maior * (1 + 1e-9) + 1e-300; n++) lista.push(n * passo);
    return lista;
  }

  // Os valores do gráfico, também usados no CSV.
  function amostras(estudo, quantas = 240) {
    const { menor, maior } = faixa(estudo);
    const corpo = Corpos.LISTA[estudo.tipo];
    const inicio = estudo.tipo === "fio" ? maior / 400 : menor;
    return Array.from({ length: quantas + 1 }, (_, n) => {
      const x = inicio + (maior - inicio) * n / quantas;
      const limpo = abs(x) < maior * 1e-12 ? 0 : x;
      return { x: limpo, campo: corpo.campo(estudo.Q, estudo.tamanho, limpo), potencial: corpo.potencial(estudo.Q, estudo.tamanho, limpo) };
    });
  }

  function grafico(g, caixa, estudo, dados, chave, titulo, unidade) {
    const { menor, maior } = faixa(estudo);
    // No fio, E e V crescem sem limite perto dele: a escala vertical começa a valer a 0,1 L.
    const corte = estudo.tipo === "fio" ? estudo.tamanho * 0.1 : -Infinity;
    const vistos = dados.filter(({ x }) => x >= corte).map(ponto => ponto[chave]);
    const [baixo, alto] = [min(0, ...vistos) * 1.08, max(0, ...vistos) * 1.08];
    const X = valor => caixa.x + (valor - menor) / (maior - menor) * caixa.l;
    const Y = valor => caixa.y + caixa.a - (valor - baixo) / (alto - baixo) * caixa.a;
    const [nomeX, fatorX] = maior >= 0.01 && maior < 1 ? ["cm", 0.01] : (([letraX, fator]) => [`${letraX}m`, fator])(Unidades.prefixoDe(maior) || ["", 1]);
    const [prefixo, fator] = Unidades.prefixoDe(max(abs(baixo), abs(alto))) || ["", 1];
    g.lineWidth = 1;
    for (const valor of divisoes(baixo, alto, 4)) {
      traco(g, [[caixa.x, Y(valor)], [caixa.x + caixa.l, Y(valor)]], valor === 0 ? "#76716b" : "#2b2927", 1);
      letra(g, Unidades.paraCampo(valor / fator, 4), caixa.x - 8, Y(valor), { lado: "right", tamanho: 11.5, cor: SUAVE, contorno: false });
    }
    for (const valor of divisoes(menor, maior, 5)) letra(g, Unidades.paraCampo(valor / fatorX, 4), X(valor), caixa.y + caixa.a + 13, { tamanho: 11.5, cor: SUAVE, contorno: false });
    letra(g, `${titulo} (${prefixo}${unidade})`, caixa.x, caixa.y - 14, { lado: "left", tamanho: 13, cor: BRANCO, contorno: false });
    letra(g, `${Corpos.LISTA[estudo.tipo].eixo} (${nomeX})`, caixa.x + caixa.l, caixa.y - 14, { lado: "right", tamanho: 12, cor: SUAVE, contorno: false });
    g.save();
    g.beginPath();
    g.rect(caixa.x, caixa.y - 3, caixa.l, caixa.a + 6);
    g.clip();
    traco(g, dados.map(ponto => [X(ponto.x), Y(ponto[chave])]), chave === "campo" ? LARANJA : BRANCO, 2.4);
    g.restore();
    const aqui = Corpos.LISTA[estudo.tipo][chave](estudo.Q, estudo.tamanho, estudo.distancia);
    const [x, y] = [X(estudo.distancia), min(caixa.y + caixa.a, max(caixa.y, Y(aqui)))];
    traco(g, [[x, caixa.y], [x, caixa.y + caixa.a]], "#76716b", 1.2, [4, 5]);
    g.fillStyle = FUNDO;
    g.strokeStyle = chave === "campo" ? LARANJA : BRANCO;
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(x, y, 5.5, 0, 7);
    g.fill();
    g.stroke();
    const direita = x < caixa.x + caixa.l * 0.6;
    letra(g, Unidades.formatar(aqui, unidade, 3), x + (direita ? 12 : -12), max(caixa.y + 8, y - 12), { lado: direita ? "left" : "right", tamanho: 13, peso: 600 });
  }

  function desenhar(g, largura, altura, estudo, passo) {
    const partes = layout(largura, altura, estudo);
    const { menor, maior } = faixa(estudo);
    const dados = amostras(estudo);
    const corte = estudo.tipo === "fio" ? estudo.tamanho * 0.1 : -Infinity;
    const maximo = max(...dados.filter(({ x }) => x >= corte).map(ponto => abs(ponto.campo)));
    const X = valor => partes.ox + valor * partes.px;
    traco(g, [[X(menor), partes.oy], [X(maior), partes.oy]], "#76716b", 1.2, [2, 6]);
    desenharCorpo(g, partes, estudo);
    const campo = Corpos.LISTA[estudo.tipo].campo(estudo.Q, estudo.tamanho, estudo.distancia);
    desenharSoma(g, partes, estudo, campo, maximo, passo);
    // A cota da distância, embaixo do corpo.
    const chao = partes.corpo.y + partes.corpo.a - (partes.estreito ? 34 : 64);
    const P = X(estudo.distancia);
    if (abs(P - partes.ox) > 8) {
      traco(g, [[partes.ox, chao], [P, chao]], SUAVE, 1.3);
      for (const x of [partes.ox, P]) traco(g, [[x, chao - 5], [x, chao + 5]], SUAVE, 1.3);
      letra(g, `${Corpos.LISTA[estudo.tipo].eixo} = ${Unidades.comprimento(estudo.distancia)}`, (partes.ox + P) / 2, chao - 13, { tamanho: 13 });
    }
    grafico(g, partes.e, estudo, dados, "campo", "E", "N/C");
    grafico(g, partes.v, estudo, dados, "potencial", "V", "V");
    if (!partes.estreito) traco(g, [[partes.corpo.l, 14], [partes.corpo.l, altura - 14]], "#373533", 1);
    return partes;
  }

  return { DURACAO, raioDe, faixa, layout, distanciaEm, amostras, desenhar };
})();

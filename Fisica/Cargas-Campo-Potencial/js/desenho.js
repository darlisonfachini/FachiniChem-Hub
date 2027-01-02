// O que aparece no palco da mesa: mancha do potencial, equipotenciais, linhas, cargas, setas e sonda. Só desenha.
const Desenho = (() => {
  const LARANJA = "#ff9b71";
  const AZUL = "#86b6d6";
  const BRANCO = "#f1f0ee";
  const SUAVE = "#c9c5c0";
  const FUNDO = "#0a0a09";
  const PAINEL = "#141312";
  const { hypot, atan2, cos, sin, PI, max, min, abs } = Math;

  const letra = (g, texto, x, y, { cor = BRANCO, tamanho = 13, lado = "center", peso = 500, contorno = true } = {}) => {
    g.font = `${peso} ${tamanho}px "IBM Plex Sans", sans-serif`;
    g.textAlign = lado;
    g.textBaseline = "middle";
    if (contorno) {
      g.strokeStyle = FUNDO;
      g.lineWidth = 4;
      g.lineJoin = "round";
      g.setLineDash([]);
      g.strokeText(texto, x, y);
    }
    g.fillStyle = cor;
    g.fillText(texto, x, y);
  };

  function traco(g, pontos, cor, largura = 1.5, tracejado = []) {
    g.strokeStyle = cor;
    g.lineWidth = largura;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.setLineDash(tracejado);
    g.beginPath();
    for (const [x, y] of pontos) g.lineTo(x, y);
    g.stroke();
    g.setLineDash([]);
  }

  function seta(g, x0, y0, x1, y1, cor, largura = 3, tracejado = []) {
    const tamanho = hypot(x1 - x0, y1 - y0);
    if (tamanho < 1) return;
    const angulo = atan2(y1 - y0, x1 - x0);
    const ponta = min(12, tamanho * 0.45);
    traco(g, [[x0, y0], [x1 - cos(angulo) * ponta * 0.7, y1 - sin(angulo) * ponta * 0.7]], cor, largura, tracejado);
    g.fillStyle = cor;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 - ponta * cos(angulo - 0.42), y1 - ponta * sin(angulo - 0.42));
    g.lineTo(x1 - ponta * cos(angulo + 0.42), y1 - ponta * sin(angulo + 0.42));
    g.fill();
  }

  // O raio cresce com |q|, de 13 a 24 px.
  const raioDaCarga = (q, maior) => (maior ? 13 + 11 * Math.sqrt(abs(q) / maior) : 16);

  // Mancha do potencial: transparência até 45%, crescendo com log(1 + |V|/V₀).
  function mancha(malha, v0) {
    const tela = document.createElement("canvas");
    tela.width = malha.colunas;
    tela.height = malha.linhas;
    const g = tela.getContext("2d");
    const imagem = g.createImageData(malha.colunas, malha.linhas);
    const laranja = [255, 155, 113];
    const azul = [134, 182, 214];
    malha.valores.forEach((valor, n) => {
      const linha = malha.linhas - 1 - Math.floor(n / malha.colunas);
      const lugar = 4 * (linha * malha.colunas + n % malha.colunas);
      const cor = valor > 0 ? laranja : azul;
      imagem.data[lugar] = cor[0];
      imagem.data[lugar + 1] = cor[1];
      imagem.data[lugar + 2] = cor[2];
      imagem.data[lugar + 3] = 255 * min(0.45, 0.1 * Math.log(1 + abs(valor) / v0));
    });
    g.putImageData(imagem, 0, 0);
    return tela;
  }

  function pintarMancha(g, vista, malha, tela) {
    const passo = malha.passo * vista.px;
    const [x] = vista.paraTela(malha.x0, malha.y0);
    const [, y] = vista.paraTela(malha.x0, malha.y0 + (malha.linhas - 1) * malha.passo);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(tela, x - passo / 2, y - passo / 2, malha.colunas * passo, malha.linhas * passo);
  }

  const corDoNivel = (nivel, forca = 0.62) => (nivel === 0 ? "rgb(241 240 238 / .8)" : nivel > 0 ? `rgb(255 155 113 / ${forca})` : `rgb(134 182 214 / ${forca + 0.1})`);

  // Escolhe onde escrever o valor de cada curva: longe da borda, das cargas e dos outros valores.
  function lugarDoValor(pontos, ocupados, vista) {
    let melhor = null;
    let nota = 34;
    for (let n = 0; n < pontos.length; n += 3) {
      const [x, y] = pontos[n];
      const borda = min(x - 34, vista.largura - x - 34, y - 16, vista.altura - y - 46);
      if (borda < 0) continue;
      const distancia = min(borda + 30, ...ocupados.map(([a, b]) => hypot((x - a) * 0.6, y - b)));
      if (distancia > nota) {
        nota = distancia;
        melhor = [x, y];
      }
    }
    return melhor;
  }

  function textoDoNivel(nivel) {
    if (nivel === 0) return "0 V";
    const [prefixo, fator] = Unidades.prefixoDe(nivel) || ["", 1];
    return `${Unidades.paraCampo(nivel / fator, 3)} ${prefixo}V`;
  }

  function equipotenciais(g, vista, curvas, altura, ocupados) {
    const valores = [];
    for (const { nivel, linhas } of curvas) {
      const h = altura(nivel);
      let maisLonga = null;
      for (const linha of linhas) {
        const pontos = linha.map(([x, y]) => vista.paraTela(x, y, h));
        traco(g, pontos, corDoNivel(nivel), nivel === 0 ? 1.5 : 1.2);
        if (!maisLonga || pontos.length > maisLonga.length) maisLonga = pontos;
      }
      if (maisLonga && maisLonga.length > 12) {
        const lugar = lugarDoValor(maisLonga, ocupados, vista);
        if (lugar) {
          ocupados.push(lugar);
          valores.push([textoDoNivel(nivel), lugar, nivel]);
        }
      }
    }
    return valores;
  }
  function escreverValores(g, valores) {
    for (const [texto, [x, y], nivel] of valores) letra(g, texto, x, y, { tamanho: 12, cor: nivel === 0 ? BRANCO : nivel > 0 ? "#ffc3a8" : "#b4d3e7" });
  }

  // Linhas de campo em px, com o comprimento acumulado, para as setas e os traços que correm.
  function linhasNaTela(linhas, vista, altura) {
    const naTela = linhas.flatMap(linha => vista.trechos(linha.map(([x, y]) => vista.paraTela(x, y, altura ? altura(x, y) : 0))));
    return naTela.map(trecho => {
      const pontos = [];
      const soma = [];
      let total = 0;
      let antes = null;
      for (const ponto of trecho) {
        const passo = antes ? hypot(ponto[0] - antes[0], ponto[1] - antes[1]) : 0;
        if (antes && passo < 1.2) continue;
        total += passo;
        pontos.push(ponto);
        soma.push(total);
        antes = ponto;
      }
      return { pontos, soma, total };
    }).filter(linha => linha.pontos.length > 1);
  }

  function linhasDeCampo(g, linhas) {
    for (const { pontos } of linhas) traco(g, pontos, "rgb(241 240 238 / .74)", 1.5);
    g.strokeStyle = BRANCO;
    g.lineWidth = 1.8;
    g.beginPath();
    for (const { pontos, soma, total } of linhas) {
      for (let alvo = min(62, total / 2); alvo < total - 14; alvo += 165) {
        const n = soma.findIndex(valor => valor >= alvo);
        if (n < 1) continue;
        const angulo = atan2(pontos[n][1] - pontos[n - 1][1], pontos[n][0] - pontos[n - 1][0]);
        const [x, y] = pontos[n];
        g.moveTo(x - 9 * cos(angulo - 0.5), y - 9 * sin(angulo - 0.5));
        g.lineTo(x, y);
        g.lineTo(x - 9 * cos(angulo + 0.5), y - 9 * sin(angulo + 0.5));
      }
    }
    g.stroke();
  }

  // Pequenos traços claros que correm no sentido do campo, a uns 40 px/s.
  function correnteza(g, linhas, tempo) {
    g.strokeStyle = "rgb(255 255 255 / .95)";
    g.lineWidth = 2.3;
    g.lineCap = "round";
    g.setLineDash([9, 101]);
    linhas.forEach(({ pontos }, n) => {
      g.lineDashOffset = -(tempo * 40 + n * 37) % 110;
      g.beginPath();
      for (const [x, y] of pontos) g.lineTo(x, y);
      g.stroke();
    });
    g.setLineDash([]);
    g.lineDashOffset = 0;
  }

  function carga(g, x, y, raio, { q, presa, nome, escolhida, equilibrio, tamanhoNome = 13 }) {
    const positiva = q > 0;
    if (escolhida) {
      g.strokeStyle = positiva ? LARANJA : AZUL;
      g.globalAlpha = 0.55;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, raio + 6, 0, 7);
      g.stroke();
      g.globalAlpha = 1;
    }
    g.beginPath();
    g.arc(x, y, positiva ? raio : raio - 1.5, 0, 7);
    g.fillStyle = positiva ? LARANJA : FUNDO;
    g.fill();
    if (!positiva) {
      g.strokeStyle = AZUL;
      g.lineWidth = 3;
      g.stroke();
    }
    const braco = max(5, raio * 0.36);
    g.strokeStyle = positiva ? PAINEL : AZUL;
    g.lineWidth = 2.6;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x - braco, y);
    g.lineTo(x + braco, y);
    if (positiva) {
      g.moveTo(x, y - braco);
      g.lineTo(x, y + braco);
    }
    g.stroke();
    letra(g, nome, x + raio * 0.72 + 8, y + raio * 0.72 + 9, { tamanho: tamanhoNome });
    if (presa) {
      const [a, b] = [x - raio * 0.72 - 7, y - raio * 0.72 - 6];
      g.fillStyle = FUNDO;
      g.fillRect(a - 8, b - 9, 16, 18);
      g.fillStyle = SUAVE;
      g.fillRect(a - 5, b - 1, 10, 8);
      g.strokeStyle = SUAVE;
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(a, b - 1, 3.4, PI, 0);
      g.stroke();
    }
    if (equilibrio) {
      g.strokeStyle = BRANCO;
      g.lineWidth = 1.8;
      g.setLineDash([5, 5]);
      g.beginPath();
      g.arc(x, y, raio + 11, 0, 7);
      g.stroke();
      g.setLineDash([]);
      letra(g, "F = 0", x, y - raio - 23, { cor: BRANCO });
    }
  }

  function sonda(g, x, y, ex, ey, comprimento, viva) {
    g.strokeStyle = BRANCO;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(x, y, 5, 0, 7);
    g.fillStyle = FUNDO;
    g.fill();
    g.stroke();
    if (!comprimento) return;
    const modulo = hypot(ex, ey);
    const [ux, uy] = [ex / modulo, -ey / modulo];
    g.globalAlpha = viva ? 1 : 0.85;
    seta(g, x + ux * 6, y + uy * 6, x + ux * (6 + comprimento), y + uy * (6 + comprimento), LARANJA, 3.4);
    g.globalAlpha = 1;
  }

  function anel(g, x, y, tempo) {
    const pulso = Ciclo.parado() ? 0.35 : (tempo * 0.7) % 1;
    g.strokeStyle = LARANJA;
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(x, y, 9, 0, 7);
    g.stroke();
    g.globalAlpha = 1 - pulso;
    g.beginPath();
    g.arc(x, y, 9 + 18 * pulso, 0, 7);
    g.stroke();
    g.globalAlpha = 1;
  }

  return {
    LARANJA, AZUL, BRANCO, SUAVE, FUNDO,
    letra, traco, seta, raioDaCarga, mancha, pintarMancha, equipotenciais, escreverValores, linhasNaTela, linhasDeCampo, correnteza, carga, sonda, anel
  };
})();

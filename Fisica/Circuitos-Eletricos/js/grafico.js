// Eixos, curvas e planilhas dos gráficos. Trabalha em pixels, em uma área { x, y, w, h }.
const Grafico = (() => {
  const D = Desenho;
  // As curvas se distinguem pela cor e pelo traço.
  const CURVAS = [{ cor: D.LARANJA, traco: [] }, { cor: D.BRANCO, traco: [] }, { cor: "#ffd2bc", traco: [7, 5] }, { cor: "#a3a09b", traco: [2, 4] }];

  // Cria uma tela que acompanha a largura do lugar onde está. pintar(g, largura, altura).
  function criar(altura, descricao) {
    const canvas = document.createElement("canvas");
    canvas.className = "grafico";
    canvas.style.height = `${altura}px`;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", descricao);
    const g = canvas.getContext("2d");
    return {
      canvas,
      pintar(desenha) {
        const largura = canvas.clientWidth;
        const alta = canvas.clientHeight;
        if (!largura || !alta) return;
        const d = Math.min(devicePixelRatio || 1, 2);
        if (canvas.width !== Math.round(largura * d) || canvas.height !== Math.round(alta * d)) {
          canvas.width = Math.round(largura * d);
          canvas.height = Math.round(alta * d);
        }
        g.setTransform(d, 0, 0, d, 0, 0);
        g.fillStyle = D.FUNDO;
        g.fillRect(0, 0, largura, alta);
        desenha(g, largura, alta);
      }
    };
  }

  function passoRedondo(tamanho, quantos) {
    const bruto = tamanho / quantos;
    const base = 10 ** Math.floor(Math.log10(bruto));
    return [1, 2, 2.5, 5, 10].find(n => n * base >= bruto * 0.999) * base;
  }
  function marcas(de, ate, quantos = 5) {
    const passo = passoRedondo(ate - de, quantos);
    const saida = [];
    for (let n = Math.ceil(de / passo - 1e-9); n * passo <= ate + passo * 1e-9; n++) saida.push(n * passo);
    return saida;
  }
  // O prefixo que serve ao eixo todo: [letra, fator].
  const prefixo = maior => (maior > 0 && Unidades.prefixoDe(maior)) || ["", 1];
  const comum = (valor, fator) => Unidades.paraCampo(Math.abs(valor / fator) < 1e-10 ? 0 : valor / fator, 4);

  // Uma faixa um pouco maior que os dados, com o zero dentro.
  function faixa(valores, folga = 0.08) {
    let [menor, maior] = [0, 0];
    for (const valor of valores) {
      if (valor < menor) menor = valor;
      if (valor > maior) maior = valor;
    }
    if (menor === maior) maior = 1;
    const sobra = (maior - menor) * folga;
    return [menor < 0 ? menor - sobra : 0, maior > 0 ? maior + sobra : 0];
  }

  // eixoX e eixoY: { de, ate, nome, unidade, log }. Devolve X(valor) e Y(valor), em pixels.
  function eixos(g, area, eixoX, eixoY, { semNumerosX = false } = {}) {
    const { x, y, w, h } = area;
    const log = eixoX.log;
    const parteX = log ? valor => Math.log(valor / eixoX.de) / Math.log(eixoX.ate / eixoX.de) : valor => (valor - eixoX.de) / (eixoX.ate - eixoX.de);
    const X = valor => x + w * parteX(valor);
    const Y = valor => y + h * (1 - (valor - eixoY.de) / (eixoY.ate - eixoY.de));
    const [px, fx] = eixoX.inteiro ? ["", 1] : prefixo(log ? 1 : Math.max(Math.abs(eixoX.de), Math.abs(eixoX.ate)));
    const [py, fy] = prefixo(Math.max(Math.abs(eixoY.de), Math.abs(eixoY.ate)));
    const riscos = marcas(eixoY.de, eixoY.ate, Math.max(2, Math.round(h / 45)));
    for (const valor of riscos) {
      D.traco(g, [[x, Y(valor)], [x + w, Y(valor)]], Math.abs(valor) < 1e-12 * fy ? "rgb(241 240 238 / .38)" : "rgb(241 240 238 / .1)", 1);
      D.letra(g, comum(valor, fy), x - 8, Y(valor), { cor: D.SUAVE, tamanho: 11.5, lado: "right", contorno: false });
    }
    const verticais = log ? Array.from({ length: 40 }, (_, n) => 10 ** (n - 15)).filter(valor => valor >= eixoX.de * 0.999 && valor <= eixoX.ate * 1.001) : eixoX.marcas || marcas(eixoX.de, eixoX.ate, Math.max(3, Math.min(8, Math.round(w / 90))));
    for (const valor of verticais) {
      D.traco(g, [[X(valor), y], [X(valor), y + h]], "rgb(241 240 238 / .1)", 1);
      if (!semNumerosX) D.letra(g, log ? Valores.curto(valor, eixoX.unidade, 3) : comum(valor, fx), X(valor), y + h + 13, { cor: D.SUAVE, tamanho: 11.5, contorno: false });
    }
    const unidade = (letra, nome) => (nome === undefined ? "" : ` (${letra}${nome})`);
    D.letra(g, `${eixoY.nome}${unidade(py, eixoY.unidade)}`, x - 46, y - 12, { cor: D.SUAVE, tamanho: 12, lado: "left", contorno: false });
    if (!semNumerosX) D.letra(g, `${eixoX.nome}${log ? "" : unidade(px, eixoX.unidade)}`, x + w, y + h + 29, { cor: D.SUAVE, tamanho: 12, lado: "right", contorno: false });
    const Xinverso = pixel => {
      const parte = Math.min(1, Math.max(0, (pixel - x) / w));
      return log ? eixoX.de * (eixoX.ate / eixoX.de) ** parte : eixoX.de + parte * (eixoX.ate - eixoX.de);
    };
    return { X, Y, Xinverso };
  }
  function curva(g, area, pontos, { cor, traco: tracejado }, largura = 2.2) {
    g.save();
    g.beginPath();
    g.rect(area.x - 1, area.y - 3, area.w + 2, area.h + 6);
    g.clip();
    D.traco(g, pontos, cor, largura, tracejado);
    g.restore();
  }

  // ---- Arquivos
  function baixar(nome, conteudo, tipo) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo }));
    link.download = nome;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  const celula = valor => (typeof valor === "number" ? String(Number(valor.toPrecision(8))).replace(".", ",") : valor);
  const planilha = (nome, linhas) => baixar(nome, `\uFEFF${linhas.map(linha => linha.map(celula).join(";")).join("\r\n")}\r\n`, "text/csv;charset=utf-8");

  return { CURVAS, criar, marcas, faixa, prefixo, eixos, curva, baixar, planilha };
})();

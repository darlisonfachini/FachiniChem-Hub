// Espectros de linhas em SVG: ¹³C desacoplado, DEPT-135 e DEPT-90, no mesmo eixo.
const Espectro = (() => {
  const ALTURA = 100; // linha mais alta do ¹³C
  const ALTURA_DEPT = 40;
  const DEGRAU = 17; // entre duas filas de letras
  const TITULO = 24;
  const EIXO = 28;
  const ENTRE_LINHAS = 3; // px, para δ quase iguais não virarem um traço só
  const MAX_FILAS = 10;
  const TRACOS = [
    ["c13", "¹³C desacoplado", "¹³C desacoplado"],
    ["dept135", "DEPT-135: CH e CH₃ para cima, CH₂ para baixo", "DEPT-135: CH₂ para baixo"],
    ["dept90", "DEPT-90: só CH", "DEPT-90: só CH"],
  ];

  const escrever = (valor) => String(valor).replace("-", "−");

  // 1 para cima, −1 para baixo, 0 se o carbono não aparece no experimento.
  function visivel({ nH }, experimento) {
    if (experimento === "c13") return 1;
    if (experimento === "dept90") return nH === 1 ? 1 : 0;
    if (nH === 2) return -1;
    return nH === 1 || nH === 3 ? 1 : 0;
  }

  // { de, ate } em ppm: de 0 a 180, ou mais se houver sinal fora disso.
  function eixo(sinais) {
    const deltas = sinais.map((s) => s.delta);
    return {
      de: Math.max(180, Math.ceil((Math.max(...deltas) + 8) / 20) * 20),
      ate: Math.min(0, Math.floor((Math.min(...deltas) - 5) / 10) * 10),
    };
  }

  // Afasta posições em ordem crescente até haver `vao(a, b)` entre vizinhas, sem sair de [0, limite].
  // Quem se encosta vira um bloco centrado na média de onde seus itens queriam estar.
  function espalhar(desejadas, vao, limite) {
    const inicio = (b) => Math.max(0, Math.min(limite - b.deslocamentos.at(-1), b.soma / b.deslocamentos.length));
    const blocos = [];
    desejadas.forEach((x, i) => {
      let bloco = { primeiro: i, deslocamentos: [0], soma: x };
      while (blocos.length) {
        const antes = blocos.at(-1);
        const passo = antes.deslocamentos.at(-1) + vao(bloco.primeiro - 1, bloco.primeiro);
        if (inicio(antes) + passo <= inicio(bloco)) break;
        blocos.pop();
        bloco = {
          primeiro: antes.primeiro,
          deslocamentos: [...antes.deslocamentos, ...bloco.deslocamentos.map((d) => d + passo)],
          soma: antes.soma + bloco.soma - passo * bloco.deslocamentos.length,
        };
      }
      blocos.push(bloco);
    });
    return blocos.flatMap((b) => b.deslocamentos.map((d) => inicio(b) + d));
  }

  // Distribui as letras em filas, da de baixo para a de cima, até nenhuma se afastar muito da linha.
  function arrumarLetras(itens, L) {
    const meia = ({ letra }) => 3.5 * letra.length + 3;
    let postas;
    for (let filas = 1; filas <= MAX_FILAS; filas++) {
      postas = [];
      let longe = 0;
      for (let fila = 0; fila < filas; fila++) {
        const daFila = itens.filter((_, k) => k % filas === fila);
        const x = espalhar(daFila.map((i) => i.x - meia(i)),
          (a, b) => meia(daFila[a]) + meia(daFila[b]), L - 2 * meia(daFila.at(-1) ?? { letra: "" }));
        daFila.forEach((item, k) => {
          const centro = x[k] + meia(item);
          longe = Math.max(longe, Math.abs(centro - item.x));
          postas.push({ ...item, centro, fila });
        });
      }
      if (longe <= 30) break;
    }
    return postas;
  }

  // Distância entre marcas do eixo: 1, 2 ou 5 vezes uma potência de 10, com 70 px ou mais entre elas.
  function passo(faixa, largura) {
    const minimo = (faixa * 70) / largura;
    const potencia = 10 ** Math.floor(Math.log10(minimo));
    return Number(([1, 2, 5, 10].find((f) => f * potencia >= minimo * (1 - 1e-9)) * potencia).toPrecision(1));
  }

  // `sinais`: [{ letra, delta, nH, nC }]. Sem `de` e `ate`, o eixo de todos os sinais. Devolve o SVG.
  function svg(sinais, { dept = false, de, ate, largura = 1000 } = {}) {
    if (de === undefined) ({ de, ate } = eixo(sinais));
    const L = largura;
    const xDe = (ppm) => ((ppm - de) / (ate - de)) * L;
    const dentro = sinais.filter((s) => s.delta <= de && s.delta >= ate).sort((a, b) => b.delta - a.delta);
    const x = espalhar(dentro.map((s) => xDe(s.delta)), () => ENTRE_LINHAS, L);
    const maximo = Math.max(2, ...sinais.map((s) => s.nC));
    const itens = dentro.map((s, k) => ({ ...s, x: x[k] }));
    const letras = arrumarLetras(itens, L);
    const filas = Math.max(0, ...letras.map((l) => l.fila)) + 1;

    const partes = [];
    let y = 0;
    for (const [traco, titulo, curto] of dept ? TRACOS : TRACOS.slice(0, 1)) {
      const altura = traco === "c13" ? ALTURA : ALTURA_DEPT;
      const base = y + TITULO + altura + (traco === "c13" ? filas * DEGRAU : 0);
      partes.push(`<text class="titulo-traco" x="0" y="${y + 14}">${L < 420 ? curto : titulo}</text>`, `<path class="linha-eixo" d="M0 ${base}H${L}"/>`);
      for (const item of itens) {
        const sentido = visivel(item, traco);
        if (!sentido) continue;
        const topo = base - (sentido * altura * item.nC) / maximo;
        partes.push(`<path class="curva pico" data-traco="${traco}" data-letras="${item.letra}" data-x="${item.x.toFixed(1)}" d="M${item.x.toFixed(1)} ${base}V${topo.toFixed(1)}"/>`);
      }
      if (traco === "c13") {
        for (const item of letras) {
          const topo = base - (ALTURA * item.nC) / maximo;
          // A letra fica acima da maior linha ao lado, para nenhuma linha a cortar. Com mais de uma fila,
          // todas partem do topo, para uma fila não cair sobre a outra.
          const perto = filas > 1 ? maximo : Math.max(item.nC, ...letras.filter((o) => Math.abs(o.x - item.centro) < 12).map((o) => o.nC));
          const alto = base - (ALTURA * perto) / maximo - 7 - item.fila * DEGRAU;
          if (Math.abs(item.centro - item.x) > 4 || item.fila) {
            partes.push(`<path class="guia" d="M${item.x.toFixed(1)} ${(topo - 1).toFixed(1)}L${item.centro.toFixed(1)} ${(alto + 3).toFixed(1)}"/>`);
          }
          partes.push(`<text class="letra" data-letras="${item.letra}" x="${item.centro.toFixed(1)}" y="${alto.toFixed(1)}" text-anchor="middle" tabindex="0" role="button" aria-label="Sinal ${item.letra}">${item.letra}</text>`);
        }
      }
      y = base + (traco === "dept135" ? ALTURA_DEPT : 0) + 12;
    }

    const intervalo = passo(de - ate, L);
    const casas = Math.max(0, -Math.floor(Math.log10(intervalo) + 1e-9));
    for (let k = Math.ceil(ate / intervalo - 1e-9); k * intervalo <= de + 1e-9; k++) {
      const marca = xDe(k * intervalo);
      if (marca > 14 && marca < L - 44) {
        partes.push(`<text x="${marca.toFixed(1)}" y="${y + 12}" text-anchor="middle">${escrever((k * intervalo).toFixed(casas).replace(".", ","))}</text>`);
      }
    }
    partes.push(`<text x="${L}" y="${y + 12}" text-anchor="end">ppm</text>`);
    const alturaTotal = y + EIXO - 8;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${alturaTotal}" width="${L}" height="${alturaTotal}" role="group" aria-label="Espectro de ¹³C previsto">${partes.join("")}</svg>`;
  }

  return { svg, visivel, eixo };
})();

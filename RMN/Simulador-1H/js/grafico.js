// Desenha um espectro em SVG: curva, eixo em ppm, letras dos sinais, integral e zoom por arrasto.
const Grafico = (() => {
  const EIXO = 30; // altura do eixo
  const TOPO = 24; // espaço para as letras
  const PONTOS_POR_PIXEL = 3;

  const escrever = (valor, casas) => valor.toFixed(casas).replace(".", ",").replace("-", "−");

  // Distância entre marcas do eixo: 1, 2 ou 5 vezes uma potência de 10, com 55 px ou mais entre elas.
  function passo(faixa, largura) {
    const minimo = (faixa * 55) / largura;
    const potencia = 10 ** Math.floor(Math.log10(minimo));
    const fator = [1, 2, 5, 10].find((f) => f * potencia >= minimo * (1 - 1e-9));
    return Number((fator * potencia).toPrecision(1));
  }

  // A faixa em ppm que mostra todos os sinais, com folga dos dois lados.
  function faixaDe(linhas, campo) {
    // Fica de fora 0,05% da área em cada ponta: são linhas de combinação, fracas demais para ver.
    // Não dá para olhar linha a linha, porque um só H muito acoplado se divide em milhares delas.
    const ordenadas = [...linhas].sort((a, b) => a.hz - b.hz);
    const sobra = ordenadas.reduce((soma, l) => soma + l.area, 0) * 5e-4;
    const ponta = (lista) => {
      let soma = 0;
      return lista.find((l) => (soma += l.area) > sobra).hz / campo;
    };
    const [menor, maior] = [ponta(ordenadas), ponta(ordenadas.reverse())];
    const folga = Math.max(0.15, (maior - menor) * 0.06);
    return { de: maior + folga, ate: menor - folga };
  }

  // `aoMudarFaixa` recebe { de, ate } quando a pessoa arrasta, ou null quando volta ao todo.
  // `aoPassar` recebe o ppm sob o cursor e quantos ppm valem um pixel, ou null quando ele sai.
  function criar(elemento, { altura = 280, aoMudarFaixa, aoPassar } = {}) {
    let dados = null;
    let inicio = null; // x em que o arrasto começou
    elemento.classList.add("grafico");

    const largura = () => Math.max(200, Math.round(elemento.clientWidth));
    const ppmEm = (x) => dados.de + ((dados.ate - dados.de) * x) / largura();

    function svg() {
      const { linhas, campo, largura: hz, de, ate, rotulos = [], integral, titulo } = dados;
      const L = largura();
      const base = altura - EIXO;
      const pontos = L * PONTOS_POR_PIXEL;
      const y = Spins.curva(linhas, { campo, largura: hz, de, ate, pontos });
      let topo = 0;
      for (const v of y) topo = Math.max(topo, v);
      topo ||= 1;
      const alturaDe = (v) => base - (v / topo) * (base - TOPO);
      const caminho = (valores) =>
        Array.from(valores, (v, k) => `${k ? "L" : "M"}${((k * L) / (pontos - 1)).toFixed(2)} ${v.toFixed(1)}`).join("");

      const partes = [`<path class="linha-eixo" d="M0 ${base + 1}H${L}"/>`];
      const intervalo = passo(de - ate, L);
      const casas = Math.max(0, -Math.floor(Math.log10(intervalo) + 1e-9));
      for (let k = Math.ceil(ate / intervalo - 1e-9); k * intervalo <= de + 1e-9; k++) {
        const x = ((k * intervalo - de) / (ate - de)) * L;
        partes.push(`<path class="linha-eixo" d="M${x.toFixed(1)} ${base + 1}v5"/>`);
        if (x > 14 && x < L - 44) {
          partes.push(`<text x="${x.toFixed(1)}" y="${base + 20}" text-anchor="middle">${escrever(k * intervalo, casas)}</text>`);
        }
      }
      partes.push(`<text x="${L}" y="${base + 20}" text-anchor="end">ppm</text>`);

      if (integral) {
        let soma = 0;
        const acumulado = y.map((v) => (soma += v));
        partes.push(`<path class="integral" d="${caminho(acumulado.map((v) => base - 6 - (v / (soma || 1)) * (base - TOPO) * 0.9))}"/>`);
      }
      partes.push(`<path class="curva" d="${caminho(y.map(alturaDe))}"/>`);

      // Cada letra fica logo acima do pedaço da curva que pertence ao sinal. Letras juntas sobem um degrau.
      const postas = [];
      for (const { texto, delta, grupos } of [...rotulos].sort((a, b) => b.delta - a.delta)) {
        const x = ((delta - de) / (ate - de)) * L;
        if (x < 0 || x > L) continue;
        let meia = 4;
        for (const l of linhas) {
          if (grupos.includes(l.grupo) && l.area > 0.02) meia = Math.max(meia, Math.abs(((l.hz / campo - delta) / (ate - de)) * L));
        }
        const [k0, k1] = [x - meia, x + meia].map((v) => Math.min(pontos - 1, Math.max(0, Math.round(v * PONTOS_POR_PIXEL))));
        let pico = 0;
        for (let k = k0; k <= k1; k++) pico = Math.max(pico, y[k]);
        let alto = alturaDe(pico) - 7;
        while (postas.some((p) => Math.abs(p.x - x) < 14 && Math.abs(p.alto - alto) < 13) && alto > 12) alto -= 13;
        postas.push({ x, alto });
        partes.push(`<text class="letra" data-letras="${texto.replaceAll(",", "")}" x="${x.toFixed(1)}" y="${alto.toFixed(1)}" text-anchor="middle">${texto}</text>`);
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${altura}" width="${L}" height="${altura}" role="img" aria-label="${titulo ?? "Espectro simulado"}">${partes.join("")}</svg>`;
    }

    function desenhar() {
      if (dados) elemento.innerHTML = svg() + '<div class="selecao" hidden></div>';
    }

    // `rotulos`: [{ texto, delta, grupos }]. Sem de e ate, mostra todos os sinais.
    function mostrar(novos) {
      dados = { ...novos };
      if (dados.de === undefined) Object.assign(dados, faixaDe(dados.linhas, dados.campo));
      desenhar();
    }

    new ResizeObserver(desenhar).observe(elemento);

    if (aoPassar) {
      elemento.addEventListener("pointermove", (evento) => {
        if (dados && inicio === null) aoPassar(ppmEm(evento.clientX - elemento.getBoundingClientRect().left), (dados.de - dados.ate) / largura());
      });
      elemento.addEventListener("pointerleave", () => aoPassar(null));
    }

    if (aoMudarFaixa) {
      const posicao = (evento) => Math.min(largura(), Math.max(0, evento.clientX - elemento.getBoundingClientRect().left));
      const marcar = (x) => {
        const selecao = elemento.querySelector(".selecao");
        selecao.hidden = false;
        selecao.style.left = `${Math.min(inicio, x)}px`;
        selecao.style.width = `${Math.abs(x - inicio)}px`;
      };
      elemento.classList.add("com-zoom");
      elemento.addEventListener("pointerdown", (evento) => {
        if (!dados || evento.button !== 0) return;
        inicio = posicao(evento);
        elemento.setPointerCapture(evento.pointerId);
        evento.preventDefault();
      });
      elemento.addEventListener("pointermove", (evento) => inicio !== null && marcar(posicao(evento)));
      elemento.addEventListener("pointerup", (evento) => {
        if (inicio === null) return;
        const [a, b] = [ppmEm(inicio), ppmEm(posicao(evento))];
        const pixels = Math.abs(posicao(evento) - inicio);
        inicio = null;
        elemento.querySelector(".selecao").hidden = true;
        if (pixels > 8) aoMudarFaixa({ de: Math.max(a, b), ate: Math.min(a, b) });
      });
      elemento.addEventListener("pointercancel", () => {
        inicio = null;
        desenhar();
      });
      elemento.addEventListener("dblclick", () => aoMudarFaixa(null));
    }

    return { mostrar, faixa: () => dados && { de: dados.de, ate: dados.ate }, svg: () => dados && svg() };
  }

  return { criar, passo, faixaDe };
})();

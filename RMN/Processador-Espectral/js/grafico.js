// Gráfico do espectro, com ppm decrescente da esquerda para a direita.
const Grafico = (() => {
  // O uPlot quer x crescente; o eixo é que anda ao contrário. y vai em % do maior |y|.
  function dados(ppm, y) {
    const maior = y.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
    return [ppm.slice().reverse(), y.slice().reverse().map((v) => v / maior * 100)];
  }

  const ARRASTO_MINIMO = 4; // px; menos que isso é um clique
  const ALCANCE_DO_CLIQUE = 8; // px de cada lado, para achar o pico
  const MARCA_MINIMA = 3; // px; no 13C a região é mais fina que um pixel

  // acoes: aoPassar(id), aoMarcar(a, b), aoClicar(ppm, alcance), aoCortar(ppm),
  // limitar(id, lado, ppm) e aoMoverBorda(id, lado, ppm), com os valores em ppm.
  function criar(elemento, acoes) {
    const cores = getComputedStyle(document.documentElement);
    const cor = (nome) => cores.getPropertyValue(nome).trim();
    let grafico = null;
    let x = null;
    let camada = null; // as regiões, por cima da curva: mexer nelas não redesenha o espectro
    let regioes = [];
    let destacado = null;
    let selecionados = [];
    let modo = "zoom"; // "zoom", "marcar" ou "cortar"
    let arrasto = null;

    const pixel = (ppm) => grafico.valToPos(ppm, "x");
    const ppmEm = (px) => grafico.posToVal(px, "x");
    const posicao = (evento) => evento.clientX - grafico.over.getBoundingClientRect().left;

    function caixa(classe, esquerda, direita) {
      const div = document.createElement("div");
      div.className = classe;
      const largura = Math.max(direita - esquerda, MARCA_MINIMA);
      div.style.left = `${(esquerda + direita - largura) / 2}px`;
      div.style.width = `${largura}px`;
      return div;
    }

    // Refaz as marcas dos sinais na posição do zoom atual.
    function marcar() {
      if (!camada) return;
      const largura = grafico.over.clientWidth;
      const fins = Array(4).fill(-Infinity); // onde acaba o número de cada andar
      camada.replaceChildren(...regioes.map((r) => {
        const [esquerda, direita] = [pixel(r.de), pixel(r.ate)];
        const div = caixa("regiao", esquerda, direita);
        div.dataset.id = r.id;
        div.classList.toggle("fora", !r.usar);
        div.classList.toggle("nao-amostra", Boolean(r.tipo));
        // Marca estreita não tem bordas, para não se confundir com os picos.
        div.classList.toggle("fina", direita - esquerda < 12);
        const numero = document.createElement("span");
        numero.textContent = r.tipo ? `${r.numero} ${r.tipo}` : r.numero;
        // Números de sinais próximos descem um andar para não ficarem um sobre o outro.
        const centro = (esquerda + direita) / 2;
        if (centro >= 0 && centro <= largura) {
          const metade = 4 + 3.5 * numero.textContent.length + 3; // largura estimada do texto
          const livre = fins.findIndex((fim) => centro - metade >= fim);
          const andar = livre < 0 ? fins.indexOf(Math.min(...fins)) : livre;
          fins[andar] = centro + metade;
          numero.style.top = `${2 + andar * 17}px`;
        }
        div.append(numero);
        // Sinal estreito demais na tela não tem alças: aproxime para mudar as bordas.
        if (direita - esquerda >= 8) {
          for (const lado of ["de", "ate"]) {
            const alca = document.createElement("i");
            alca.className = `alca ${lado}`;
            alca.style.width = `${Math.min(10, (direita - esquerda) / 3)}px`;
            alca.addEventListener("pointerdown", (evento) => comecar(evento, { tipo: "borda", id: r.id, lado, div }));
            div.append(alca);
          }
        }
        return div;
      }));
      realcar();
    }

    function realcar() {
      for (const div of camada?.children ?? []) {
        div.classList.toggle("destacada", Number(div.dataset.id) === destacado);
        div.classList.toggle("selecionada", selecionados.includes(Number(div.dataset.id)));
      }
    }

    // --- Arrasto: região nova ou borda ---
    function comecar(evento, dados) {
      if (arrasto || !evento.isPrimary || evento.button !== 0) return;
      evento.preventDefault(); // o uPlot não recebe o mousedown e não começa um zoom
      evento.stopPropagation();
      elemento.focus({ preventScroll: true }); // as teclas de zoom continuam valendo
      arrasto = { ...dados, inicio: posicao(evento) };
      grafico.over.setPointerCapture(evento.pointerId);
    }

    function soltar() {
      arrasto?.previa?.remove();
      arrasto = null;
      marcar();
    }

    function passar(evento) {
      const px = posicao(evento);
      if (arrasto?.tipo === "borda") {
        if (Math.abs(px - arrasto.inicio) < ARRASTO_MINIMO && arrasto.ppm === undefined) return;
        const r = regioes.find((s) => s.id === arrasto.id);
        arrasto.ppm = acoes.limitar(r.id, arrasto.lado, ppmEm(px));
        const [esquerda, direita] = arrasto.lado === "de"
          ? [pixel(arrasto.ppm), pixel(r.ate)] : [pixel(r.de), pixel(arrasto.ppm)];
        arrasto.div.style.left = `${esquerda}px`;
        arrasto.div.style.width = `${direita - esquerda}px`;
      } else if (arrasto?.tipo === "nova") {
        arrasto.previa?.remove();
        arrasto.previa = caixa("regiao previa", Math.min(px, arrasto.inicio), Math.max(px, arrasto.inicio));
        grafico.over.append(arrasto.previa);
      } else {
        const id = regioes.find((r) => px >= pixel(r.de) - 2 && px <= pixel(r.ate) + 2)?.id ?? null;
        if (id !== destacado) acoes.aoPassar(id);
      }
    }

    function terminar(evento) {
      if (!arrasto) return;
      const { tipo, id, lado, ppm, inicio } = arrasto;
      const fim = posicao(evento);
      arrasto.previa?.remove();
      arrasto = null;
      if (tipo === "nova" && Math.abs(fim - inicio) < ARRASTO_MINIMO) {
        acoes.aoClicar(ppmEm(fim), Math.abs(ppmEm(fim + ALCANCE_DO_CLIQUE) - ppmEm(fim)));
      } else if (tipo === "nova") {
        const dentro = (px) => ppmEm(Math.min(Math.max(px, 0), grafico.over.clientWidth));
        acoes.aoMarcar(dentro(inicio), dentro(fim));
      } else if (tipo === "cortar") {
        acoes.aoCortar(ppmEm(fim));
      } else if (tipo === "borda" && ppm !== undefined) {
        acoes.aoMoverBorda(id, lado, ppm); // a marca fica onde foi solta até a tabela mudar
      }
    }

    function preparar(u) {
      camada = document.createElement("div");
      camada.className = "regioes";
      u.over.append(camada);
      u.over.addEventListener("pointerdown", (evento) => {
        if (modo !== "zoom") comecar(evento, { tipo: modo === "marcar" ? "nova" : "cortar" });
      });
      u.over.addEventListener("pointermove", passar);
      u.over.addEventListener("pointerup", terminar);
      u.over.addEventListener("pointercancel", soltar);
      u.over.addEventListener("pointerleave", () => {
        if (!arrasto && destacado !== null) acoes.aoPassar(null);
      });
    }

    const limites = () => [x[0], x[x.length - 1]];
    const ver = (min, max) => grafico.setScale("x", { min, max });

    // Zoom (fator < 1 aproxima) e deslocamento, sem sair do espectro.
    function mover(fator, passo = 0) {
      const { min, max } = grafico.scales.x;
      const [primeiro, ultimo] = limites();
      const largura = Math.min((max - min) * fator, ultimo - primeiro);
      const centro = (min + max) / 2 + passo * (max - min);
      const inicio = Math.min(Math.max(centro - largura / 2, primeiro), ultimo - largura);
      ver(inicio, inicio + largura);
    }

    const teclas = {
      "+": () => mover(0.5),
      "=": () => mover(0.5),
      "-": () => mover(2),
      ArrowLeft: () => mover(1, 0.2), // à esquerda ficam os ppm maiores
      ArrowRight: () => mover(1, -0.2),
      0: () => ver(...limites()),
      Home: () => ver(...limites()),
    };
    elemento.addEventListener("keydown", (evento) => {
      if (!grafico || !teclas[evento.key] || evento.ctrlKey || evento.metaKey) return;
      evento.preventDefault();
      teclas[evento.key]();
    });
    new ResizeObserver(() => {
      // A altura vem do CSS: perto de 60% da janela, ou o que sobra em tela cheia.
      if (grafico && elemento.clientWidth) {
        grafico.setSize({ width: elemento.clientWidth, height: elemento.clientHeight });
      }
    }).observe(elemento);

    const numero = (v) => v.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
    const eixo = (label, escrever) => ({
      label,
      stroke: cor("--texto"),
      grid: { stroke: cor("--borda"), width: 1 },
      ticks: { stroke: cor("--texto-suave"), width: 1 },
      border: { show: true, stroke: cor("--texto-suave"), width: 1 },
      values: (u, marcas) => marcas.map(escrever),
    });

    function montar(valores) {
      return new uPlot({
        width: elemento.clientWidth,
        height: elemento.clientHeight,
        legend: { show: false },
        hooks: { ready: [preparar], draw: [marcar] },
        cursor: { y: false, points: { show: false } },
        scales: {
          x: { time: false, dir: -1 },
          y: {
            range: (u, min, max) => {
              const folga = (max - min) || Math.abs(max) || 1;
              return [min - folga * 0.02, max + folga * 0.18]; // em cima ficam os números
            },
          },
        },
        axes: [
          eixo("δ (ppm)", (v) => numero(v)),
          // Acima de 100 só há o espaço dos números dos sinais.
          { ...eixo("Intensidade relativa (%)", (v) => (v > 100 ? "" : numero(v))), size: 56 },
        ],
        series: [{}, { stroke: cor("--texto"), width: 1, points: { show: false } }],
      }, valores, elemento);
    }

    return {
      // Com manterZoom, só troca a curva (ajuste de fase e calibração, que anda "desvio" ppm).
      mostrar(ppm, y, manterZoom = false, desvio = 0) {
        const valores = dados(ppm, y);
        x = valores[0];
        if (grafico && manterZoom) {
          const { min, max } = grafico.scales.x;
          grafico.batch(() => {
            grafico.setData(valores);
            ver(min - desvio, max - desvio);
          });
          return;
        }
        grafico?.destroy();
        camada = arrasto = null;
        grafico = montar(valores);
        elemento.dataset.modo = modo;
      },
      // lista: [{id, numero, de, ate, usar, tipo}]; tipo diz o que não é do composto.
      sinais(lista) {
        regioes = lista;
        marcar();
      },
      destacar(id) {
        destacado = id;
        realcar();
      },
      selecionar(ids) {
        selecionados = ids;
        realcar();
      },
      modo(novo) {
        modo = elemento.dataset.modo = novo;
        if (arrasto) soltar();
      },
      // Depois de ficar escondido (outra aba), as marcas precisam ser refeitas.
      redesenhar: marcar,
      verTudo() {
        if (grafico) ver(...limites());
      },
    };
  }

  return { criar };
})();

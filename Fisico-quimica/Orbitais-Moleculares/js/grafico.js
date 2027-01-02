// Os dois desenhos: o diagrama de níveis, em SVG, e o orbital em 3D, com o 3Dmol.
const Grafico = (() => {
  const ESPACO = "http://www.w3.org/2000/svg";
  const LETRA = 12;
  const ALTURA = 460;
  const MARGEM = { cima: 12, direita: 58, baixo: 14, esquerda: 56 };
  // Os níveis internos ficam centenas de eV abaixo: mostrar todos esmagaria os que interessam.
  const JANELA = { abaixo: 30, acima: 15 }; // eV, a partir do HOMO e do LUMO
  const COLUNAS = 6;
  const FASES = { mais: "#ff9b71", menos: "#7fb2ff" };

  function criar(nome, atributos, pai, texto) {
    const item = document.createElementNS(ESPACO, nome);
    for (const [chave, valor] of Object.entries(atributos)) item.setAttribute(chave, valor);
    if (texto !== undefined) item.textContent = texto;
    pai.append(item);
    return item;
  }

  // "energias" em eV. Chama aoEscolher(indice) no clique. Devolve quantos níveis ficaram fora do desenho.
  function niveis(svg, { energias, ocupados, escolhido, aoEscolher }) {
    const estilo = getComputedStyle(document.documentElement);
    const cor = nome => estilo.getPropertyValue(nome).trim();
    const largura = Math.max(270, Math.round(svg.parentElement.clientWidth));
    const homo = energias[ocupados - 1];
    const lumo = energias[Math.min(ocupados, energias.length - 1)];
    const visiveis = energias.flatMap((energia, indice) => energia >= homo - JANELA.abaixo && energia <= lumo + JANELA.acima ? [{ energia, indice }] : []);
    const folga = 0.05 * (visiveis.at(-1).energia - visiveis[0].energia) + 1;
    const [menor, maior] = [visiveis[0].energia - folga, visiveis.at(-1).energia + folga];
    const [x0, x1, y0, y1] = [MARGEM.esquerda, largura - MARGEM.direita, MARGEM.cima, ALTURA - MARGEM.baixo];
    const alturaDe = energia => y1 - (energia - menor) / (maior - menor) * (y1 - y0);

    svg.replaceChildren();
    for (const [chave, valor] of Object.entries({ viewBox: `0 0 ${largura} ${ALTURA}`, width: largura, height: ALTURA, "font-size": LETRA })) svg.setAttribute(chave, valor);
    criar("path", { d: `M${x0} ${y0}V${y1}`, stroke: cor("--borda-campo") }, svg);
    const passo = [1, 2, 5, 10, 20].find(valor => (maior - menor) / valor <= 9) || 50;
    for (let marca = Math.ceil(menor / passo) * passo; marca <= maior; marca += passo) {
      const y = alturaDe(marca);
      criar("path", { d: `M${x0 - 5} ${y}H${x1}`, stroke: cor("--borda"), "stroke-width": 0.7 }, svg);
      criar("text", { x: x0 - 9, y: y + 4, fill: cor("--texto-suave"), "text-anchor": "end" }, svg, String(marca).replace("-", "−"));
    }
    const meio = (y0 + y1) / 2;
    criar("text", { x: 13, y: meio, fill: cor("--texto-suave"), "text-anchor": "middle", transform: `rotate(-90 13 ${meio})` }, svg, "Energia (eV)");

    for (const grupo of agrupar(visiveis, alturaDe)) {
      const espaco = (x1 - x0 - 16) / Math.max(3, grupo.length);
      const inicio = (x0 + x1 - espaco * grupo.length) / 2;
      grupo.forEach(({ energia, indice }, coluna) => desenharNivel({ energia, indice }, inicio + coluna * espaco + 4, espaco - 8));
    }
    for (const [nome, indice] of [["HOMO", ocupados - 1], ["LUMO", ocupados]]) {
      if (indice < energias.length) criar("text", { x: x1 + 6, y: alturaDe(energias[indice]) + 4, fill: cor("--texto"), "font-weight": 600 }, svg, nome);
    }
    return energias.length - visiveis.length;

    function desenharNivel({ energia, indice }, x, tamanho) {
      const y = alturaDe(energia);
      const ocupado = indice < ocupados;
      const tinta = indice === escolhido ? cor("--destaque") : ocupado ? cor("--texto") : cor("--texto-suave");
      const grupo = criar("g", { class: "nivel" }, svg);
      // Área invisível maior que a linha, para acertar com o dedo.
      criar("rect", { x, y: y - 6, width: tamanho, height: 12, fill: "transparent" }, grupo);
      criar("path", { d: `M${x} ${y}h${tamanho}`, stroke: tinta, "stroke-width": indice === escolhido ? 4 : 2, "stroke-dasharray": ocupado ? "none" : "5 3" }, grupo);
      if (ocupado) {
        const centro = x + tamanho / 2;
        criar("path", { d: `M${centro - 3} ${y + 5}V${y - 6}l-2.5 3M${centro + 3} ${y - 5}V${y + 6}l2.5 -3`, fill: "none", stroke: tinta, "stroke-width": 1.3 }, grupo);
      }
      grupo.addEventListener("click", () => aoEscolher(indice));
    }
  }

  // Níveis que se sobreporiam na tela ficam lado a lado, cada um na sua altura exata.
  function agrupar(lista, alturaDe) {
    const grupos = [];
    for (const nivel of lista) {
      const atual = grupos.at(-1);
      if (atual && atual.length < COLUNAS && alturaDe(atual.at(-1).energia) - alturaDe(nivel.energia) < 13) atual.push(nivel);
      else grupos.push([nivel]);
    }
    return grupos;
  }

  // --- 3D ---

  function criarVista(elemento) {
    // O 3Dmol cria o visor mesmo sem WebGL, e nada aparece: é preciso conferir antes.
    const tela = document.createElement("canvas");
    if (!tela.getContext("webgl2") && !tela.getContext("webgl")) return null;
    let visor = null;
    let volume = null;
    try {
      visor = $3Dmol.createViewer(elemento, { backgroundColor: getComputedStyle(document.documentElement).getPropertyValue("--fundo").trim() });
    } catch {
      visor = null;
    }
    if (!visor) return null;
    // A roda do mouse continua rolando a página; para aproximar há botões.
    elemento.addEventListener("wheel", evento => evento.stopPropagation(), { capture: true });
    return {
      // "raio": do centro ao átomo mais distante, em ångström.
      molecula(xyz, raio) {
        visor.clear();
        volume = null;
        visor.addModel(xyz, "xyz");
        visor.setStyle({}, { stick: { radius: 0.11 }, sphere: { scale: 0.22 } });
        visor.zoomTo();
        // O zoomTo ignora o tamanho do orbital e, abaixo de 5 Å de raio, o da molécula. Aqui sobram 2 Å de cada lado.
        visor.zoom(2.2 * Math.max(raio, 5) / (2 * raio + 4));
        // Um pouco de lado, para nenhuma molécula plana aparecer de perfil.
        visor.rotate(-65, "x");
        visor.rotate(25, "y");
        visor.render();
      },
      orbital(cubo, valor) {
        volume = new $3Dmol.VolumeData(cubo, "cube");
        this.superficie(valor);
      },
      superficie(valor) {
        visor.removeAllShapes();
        if (volume) {
          visor.addIsosurface(volume, { isoval: valor, color: FASES.mais, opacity: 0.8 });
          visor.addIsosurface(volume, { isoval: -valor, color: FASES.menos, opacity: 0.8 });
        }
        visor.render();
      },
      limpar() {
        volume = null;
        visor.removeAllShapes();
        visor.render();
      },
      girar(eixo, graus) {
        visor.rotate(graus, eixo);
        visor.render();
      },
      aproximar(fator) {
        visor.zoom(fator);
        visor.render();
      },
      ajustar() {
        visor.resize();
        visor.render();
      },
      imagem: () => visor.pngURI()
    };
  }

  return { niveis, criarVista };
})();

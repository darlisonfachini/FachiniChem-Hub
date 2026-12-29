// Liga a página ao cálculo.
(() => {
  const CAMPOS = [60, 80, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1200];
  const COMPARADOS = [60, 400, 800];
  const ESPERA = 120; // ms entre a última tecla e o novo cálculo

  const { por, numero, curto, elemento, campoDeTexto } = Pagina;

  let sinais = Sinais.criar(Sinais.EXEMPLOS[0].itens, Sinais.EXEMPLOS[0].J);
  let naMolecula = true; // a aba aberta
  // { de, ate } em ppm, ou null para mostrar tudo. Na aba Molécula, é a região do quadro de zoom.
  let faixa = null;
  let largura = 1;
  let comparando = false;

  const aba = AbaMolecula.criar({
    campo: () => Number(por("campo").value),
    aoMudar(nova) {
      if (!nova) {
        desenharLogo();
        return;
      }
      faixa = null;
      desenhar();
    },
    aoEditar({ itens, J }) {
      sinais = Sinais.criar(itens, J);
      abrirAba(false);
      mudouTudo();
    },
  });

  function mudarFaixa(nova) {
    faixa = nova;
    desenhar();
  }
  const apontar = (ppm, ppmPorPixel) => naMolecula && aba.apontar(ppm, ppmPorPixel);
  const grafico = Grafico.criar(por("grafico"), { aoMudarFaixa: mudarFaixa, aoPassar: apontar });
  const zoom = Grafico.criar(por("grafico-zoom"), { altura: 250, aoMudarFaixa: mudarFaixa, aoPassar: apontar });
  const comparados = COMPARADOS.map((campo) => {
    const razao = elemento("small");
    const area = elemento("div");
    por("graficos").append(elemento("div", {}, elemento("header", {}, elemento("b", { textContent: `${campo} MHz` }), razao), area));
    return { campo, razao, grafico: Grafico.criar(area, { altura: 210 }) };
  });

  // ---- Espectro ----

  const campoAtual = () => Number(por("campo").value);
  const paineis = PainelSaida.criar();
  const sistemaAtual = () => (naMolecula ? aba.sistema() : sinais);

  // O mesmo sistema e o mesmo campo não são calculados de novo quando só o zoom ou a largura mudam.
  let guardados = new Map();
  let chaveGuardada = "";
  function calcular(campo) {
    const { itens, J } = sistemaAtual();
    const chave = JSON.stringify([itens, J]);
    if (chave !== chaveGuardada) [guardados, chaveGuardada] = [new Map(), chave];
    if (!guardados.has(campo)) guardados.set(campo, Spins.linhas(itens, J, campo));
    return guardados.get(campo);
  }

  // Letras de mesmo δ dividem um rótulo: "A, B".
  function rotulos({ itens }) {
    const porDelta = new Map();
    itens.forEach(({ letra, delta }, i) => {
      if (!porDelta.has(delta)) porDelta.set(delta, { delta, letras: [], grupos: [] });
      const { letras, grupos } = porDelta.get(delta);
      if (!letras.includes(letra)) letras.push(letra);
      grupos.push(i);
    });
    return [...porDelta.values()].map(({ delta, letras, grupos }) => ({ delta, grupos, texto: letras.join(", ") }));
  }

  function textoDaSegundaOrdem({ itens }, campo, { a, b, distancia, j, razao }) {
    const [A, B] = [itens[a].letra, itens[b].letra];
    const titulo = elemento("strong", { textContent: `Segunda ordem em ${campo} MHz. ` });
    if (razao === 0) {
      return elemento("p", {}, titulo, `${A === B ? `Os H do sinal ${A}` : `${A} e ${B}`} têm o mesmo δ, mas J diferentes com um vizinho. A regra n + 1 não vale, nem em campo alto.`);
    }
    const medida = `Entre ${A} e ${B} há ${numero(distancia, 1)} Hz, e o J é ${numero(j, 1)} Hz (Δν/J = ${numero(razao, 1)}). `;
    return elemento("p", {}, titulo, medida, razao < 3
      ? "As linhas de dentro crescem, as de fora encolhem, e a regra n + 1 deixa de valer."
      : "As linhas de dentro ficam mais altas que as de fora: é o efeito telhado.");
  }

  function desenhar() {
    if (naMolecula && !aba.temMolecula()) return;
    const sistema = sistemaAtual();
    const vazio = !sistema.itens.length;
    por("listagem").hidden = comparando || vazio;
    por("grafico").hidden = comparando || vazio;
    por("graficos").hidden = !comparando || vazio;
    por("ampliado").hidden = comparando;
    por("ver-tudo").textContent = naMolecula && !comparando ? "Região inicial" : "Ver tudo";
    por("rotulo-de").textContent = naMolecula && !comparando ? "Zoom de" : "De";
    por("rotulo-campo").hidden = comparando;
    por("rotulo-integral").hidden = comparando;
    por("dica-zoom").hidden = comparando || vazio;
    por("um-campo").setAttribute("aria-pressed", String(!comparando));
    por("comparar").setAttribute("aria-pressed", String(comparando));
    por("ver-tudo").disabled = !faixa;
    por("avisos").replaceChildren();
    if (vazio) {
      por("avisos").append(elemento("p", { textContent: "Acrescente um sinal para ver o espectro." }));
      return;
    }

    let aproximado = false;
    let mostrada;
    if (comparando) {
      // Os três quadros mostram a mesma faixa, a do campo mais baixo, que é a mais larga em ppm.
      mostrada = faixa ?? Grafico.faixaDe(calcular(COMPARADOS[0]).linhas, COMPARADOS[0]);
      for (const { campo, razao, grafico: quadro } of comparados) {
        const calculo = calcular(campo);
        aproximado ||= calculo.aproximado;
        const segunda = Sinais.segundaOrdem(sistema.itens, sistema.J, campo);
        razao.textContent = !segunda ? "Δν/J > 10" : segunda.razao ? `Δν/J = ${numero(segunda.razao, 1)}` : "segunda ordem";
        quadro.mostrar({ linhas: calculo.linhas, campo, largura, ...mostrada, titulo: `Espectro a ${campo} MHz` });
      }
      const pior = Sinais.segundaOrdem(sistema.itens, sistema.J, COMPARADOS[0]);
      if (pior) por("avisos").append(textoDaSegundaOrdem(sistema, COMPARADOS[0], pior));
    } else {
      const campo = campoAtual();
      const calculo = calcular(campo);
      aproximado = calculo.aproximado;
      const comum = { linhas: calculo.linhas, campo, largura, rotulos: rotulos(sistema), integral: por("integral").checked };
      const toda = Grafico.faixaDe(calculo.linhas, campo);
      mostrada = faixa ?? (naMolecula ? Molecula.regiaoCheia(sistema) : toda);
      grafico.mostrar({ ...comum, ...(naMolecula ? toda : mostrada) });
      if (naMolecula) {
        por("titulo-zoom").textContent = `Zoom: ${numero(mostrada.de, 2)} a ${numero(mostrada.ate, 2)} ppm`;
        zoom.mostrar({ ...comum, ...mostrada, titulo: "Região ampliada do espectro" });
      }
      paineis.atualizar({
        sinais: naMolecula ? aba.listagem() : Molecula.deSinais(sinais).listagem(campo),
        linhas: calculo.linhas, campo, largura, ...toda, svg: grafico.svg,
      });
      const segunda = Sinais.segundaOrdem(sistema.itens, sistema.J, campo);
      if (segunda) por("avisos").append(textoDaSegundaOrdem(sistema, campo, segunda));
    }
    if (aproximado) {
      por("avisos").append(elemento("p", {}, elemento("strong", { textContent: "Cálculo aproximado. " }),
        "Há mais de 10 núcleos acoplados entre si. Cada sinal foi calculado com os vizinhos que mais o afetam."));
    }
    // Não troca o texto de um campo em que a pessoa está digitando.
    for (const [id, valor] of [["de", mostrada.de], ["ate", mostrada.ate]]) {
      if (document.activeElement !== por(id)) {
        por(id).value = numero(valor, 2);
        por(id).removeAttribute("aria-invalid");
        if (por("largura").getAttribute("aria-invalid") !== "true" && !por("faixa").querySelector('[aria-invalid="true"]')) por("erro-controles").textContent = "";
      }
    }
  }

  let relogio;
  function desenharLogo() {
    clearTimeout(relogio);
    relogio = setTimeout(desenhar, ESPERA);
  }

  // ---- Tabelas ----

  function montarTabelas() {
    por("erro-sinais").textContent = por("erro-j").textContent = "";
    const { itens, J } = sinais;
    por("linhas-sinais").replaceChildren(...itens.map((item, i) => {
      const remover = elemento("button", { type: "button", className: "discreto", textContent: "remover", ariaLabel: `Remover o sinal ${item.letra}` });
      remover.addEventListener("click", () => {
        sinais.remover(i);
        mudouTudo();
      });
      return elemento("tr", {},
        elemento("td", { className: "nome-sinal", textContent: item.letra }),
        elemento("td", {}, campoDeTexto(curto(item.delta), `δ do sinal ${item.letra}`, "erro-sinais", (t) => sinais.mudar(i, "delta", t), desenharLogo)),
        elemento("td", {}, campoDeTexto(String(item.n), `Número de H do sinal ${item.letra}`, "erro-sinais", (t) => sinais.mudar(i, "n", t), desenharLogo)),
        elemento("td", {}, remover));
    }));

    const cabeca = elemento("tr", {}, elemento("th"), ...itens.slice(1).map((item) => elemento("th", { scope: "col", className: "nome-sinal", textContent: item.letra })));
    const corpo = itens.slice(0, -1).map((item, i) => elemento("tr", {},
      elemento("th", { scope: "row", className: "nome-sinal", textContent: item.letra }),
      ...itens.slice(1).map((outro, k) => {
        const j = k + 1;
        if (j <= i) return elemento("td");
        const nome = `J entre ${item.letra} e ${outro.letra}, em Hz`;
        return elemento("td", {}, campoDeTexto(J[i][j] ? curto(J[i][j]) : "", nome, "erro-j", (t) => sinais.mudarJ(i, j, t), desenharLogo));
      })));
    por("tabela-j").replaceChildren(...(itens.length > 1 ? [cabeca, ...corpo] : []));
  }

  // Outro conjunto de sinais: volta a mostrar o espectro inteiro.
  function mudouTudo() {
    faixa = null;
    montarTabelas();
    desenhar();
  }

  // ---- Abas ----

  function abrirAba(molecula) {
    naMolecula = molecula;
    faixa = null;
    for (const [id, aberta] of [["aba-molecula", molecula], ["aba-sinais", !molecula]]) {
      por(id).setAttribute("aria-selected", String(aberta));
      por(id).tabIndex = aberta ? 0 : -1;
    }
    por("painel-molecula").hidden = !molecula;
    por("painel-sinais").hidden = molecula;
    document.body.classList.toggle("em-sinais", !molecula);
    por("dica-zoom").textContent = molecula
      ? "Arraste sobre o espectro para escolher a região do zoom. Dois cliques voltam à inicial."
      : "Arraste sobre o espectro para ampliar. Dois cliques voltam ao todo.";
    desenhar();
  }
  const abas = [por("aba-molecula"), por("aba-sinais")];
  abas.forEach((botao, i) => {
    botao.addEventListener("click", () => abrirAba(i === 0));
    botao.addEventListener("keydown", (evento) => {
      if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
      abas[1 - i].focus();
      abrirAba(i === 1);
    });
  });

  // ---- Controles ----

  por("campo").append(...CAMPOS.map((mhz) => elemento("option", { value: mhz, textContent: `${mhz} MHz`, selected: mhz === 400 })));
  por("campo").addEventListener("change", () => {
    if (aba.temMolecula()) aba.atualizarFormas();
    desenhar();
  });
  por("integral").addEventListener("change", desenhar);
  por("um-campo").addEventListener("click", () => {
    comparando = false;
    desenhar();
  });
  por("comparar").addEventListener("click", () => {
    comparando = true;
    desenhar();
  });
  por("ver-tudo").addEventListener("click", () => {
    faixa = null;
    desenhar();
  });

  por("largura").addEventListener("input", () => {
    const valor = Sinais.lerNumero(por("largura").value);
    const certo = valor !== null && valor >= 0.1 && valor <= 50;
    por("largura").setAttribute("aria-invalid", String(!certo));
    por("erro-controles").textContent = certo ? "" : "A largura precisa ser um número entre 0,1 e 50 Hz.";
    if (!certo) return;
    largura = valor;
    desenharLogo();
  });

  for (const id of ["de", "ate"]) {
    por(id).addEventListener("change", () => {
      const [de, ate] = [Sinais.lerNumero(por("de").value), Sinais.lerNumero(por("ate").value)];
      const certo = de !== null && ate !== null && de - ate >= 0.005 && de <= 100 && ate >= -100;
      for (const campo of ["de", "ate"]) por(campo).setAttribute("aria-invalid", String(!certo));
      por("erro-controles").textContent = certo ? "" : "A faixa vai do maior para o menor ppm, como 7,5 a 6,8.";
      if (!certo) return;
      faixa = { de, ate };
      desenhar();
    });
  }

  por("acrescentar").addEventListener("click", () => {
    sinais.acrescentar();
    mudouTudo();
    por("linhas-sinais").lastElementChild.querySelector("input").select();
  });
  por("exemplos").append(...Sinais.EXEMPLOS.map(({ nome, itens, J }) => {
    const botao = elemento("button", { type: "button", textContent: nome });
    botao.addEventListener("click", () => {
      sinais = Sinais.criar(itens, J);
      mudouTudo();
    });
    return botao;
  }));

  montarTabelas();
  abrirAba(true);
  aba.abrir(AbaMolecula.EXEMPLOS[0][1]);
  const recebida = window.AbrirCom?.recebido();
  if (recebida) aba.abrir(recebida);
})();

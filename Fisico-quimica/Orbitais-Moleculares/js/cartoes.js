// Os cartões de explicação. Um elemento com data-cartao="nome" mostra o resumo com o mouse em cima ou com o foco do
// teclado. O botão "?" ao lado faz o mesmo no toque. "Ver mais" abre a janela com o texto completo.
const Cartoes = (() => {
  const ESPERA = 220; // ms com o mouse parado antes de abrir, para não piscar na passagem
  const FOLGA = 260; // ms para o mouse ir do item até o cartão
  const ESPACO = "http://www.w3.org/2000/svg";

  const criar = (nome, classe, texto) => {
    const item = document.createElement(nome);
    if (classe) item.className = classe;
    if (texto !== undefined) item.textContent = texto;
    return item;
  };

  const cartao = criar("div", "cartao");
  cartao.id = "cartao";
  cartao.hidden = true;
  cartao.setAttribute("role", "group");
  const janela = criar("dialog", "janela");
  janela.setAttribute("aria-labelledby", "janela-titulo");

  let relogio = null;
  let dono = null; // o item que abriu o cartão
  let calado = null; // opção já escolhida com um clique: o cartão dela só volta quando o mouse sair e entrar
  let voltarPara = null; // recebe o foco quando a janela fecha

  function mostrar(item) {
    clearTimeout(relogio);
    if (dono === item && !cartao.hidden) return;
    const { nome, resumo } = Explicacoes.CARTOES[item.dataset.cartao];
    dono = item;
    const mais = criar("button", "", "Ver mais");
    mais.type = "button";
    mais.addEventListener("click", () => abrirJanela(item));
    cartao.setAttribute("aria-label", nome);
    cartao.replaceChildren(criar("strong", "", nome), criar("p", "", resumo), mais);
    cartao.hidden = false;
    // Logo depois do item: o Tab passa dele para o "Ver mais".
    (item.closest("[data-grupo-cartao]") || item).after(cartao);
    posicionar(item);
  }

  function posicionar(item) {
    const alvo = item.getBoundingClientRect();
    const margem = 10;
    const largura = cartao.offsetWidth;
    const altura = cartao.offsetHeight;
    const x = Math.max(margem, Math.min(alvo.left, document.documentElement.clientWidth - largura - margem));
    const cabeEmbaixo = alvo.bottom + 8 + altura <= innerHeight;
    const y = cabeEmbaixo || alvo.top - 8 - altura < 0 ? alvo.bottom + 8 : alvo.top - 8 - altura;
    cartao.style.left = `${x}px`;
    cartao.style.top = `${y}px`;
  }

  function esconder() {
    clearTimeout(relogio);
    cartao.hidden = true;
    dono = null;
  }

  const depois = (funcao, tempo) => {
    clearTimeout(relogio);
    relogio = setTimeout(funcao, tempo);
  };

  // --- Janela ---

  const BLOCOS = {
    titulo: texto => criar("h3", "", texto),
    texto: texto => criar("p", "", texto),
    conta: texto => criar("p", "conta", texto),
    lista: itens => lista("ul", itens),
    passos: itens => lista("ol", itens),
    tabela: ({ cabecalho, linhas }) => {
      const moldura = criar("div", "rolagem");
      const tabela = criar("table");
      const linha = (celulas, nome) => {
        const tr = criar("tr");
        tr.append(...celulas.map((celula, i) => criar(i ? nome : "th", "", celula)));
        return tr;
      };
      const [topo, corpo] = [criar("thead"), criar("tbody")];
      topo.append(linha(cabecalho, "th"));
      corpo.append(...linhas.map(celulas => linha(celulas, "td")));
      tabela.append(topo, corpo);
      moldura.append(tabela);
      return moldura;
    },
    figura: nome => figura(Explicacoes.FIGURAS[nome])
  };

  function lista(nome, itens) {
    const grupo = criar(nome);
    grupo.append(...itens.map(item => criar("li", "", item)));
    return grupo;
  }

  // Curvas do núcleo (r = 0) até 4 raios de Bohr.
  function figura({ curvas, legenda }) {
    const [largura, altura, x0, x1, y0, y1, fim] = [520, 230, 42, 505, 14, 192, 4];
    const svg = document.createElementNS(ESPACO, "svg");
    const por = (nome, atributos, texto) => {
      const item = document.createElementNS(ESPACO, nome);
      for (const [chave, valor] of Object.entries(atributos)) item.setAttribute(chave, valor);
      if (texto) item.textContent = texto;
      svg.append(item);
    };
    svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", legenda);
    const maior = Math.max(...curvas.map(({ funcao }) => funcao(0)));
    const x = r => x0 + r / fim * (x1 - x0);
    const y = valor => y1 - valor / maior * (y1 - y0);
    por("path", { d: `M${x0} ${y0}V${y1}H${x1}`, class: "eixo" });
    for (let r = 0; r <= fim; r++) por("text", { x: x(r), y: y1 + 17, "text-anchor": "middle" }, String(r));
    por("text", { x: (x0 + x1) / 2, y: altura - 4, "text-anchor": "middle" }, "distância ao núcleo (raios de Bohr)");
    por("text", { x: 14, y: (y0 + y1) / 2, "text-anchor": "middle", transform: `rotate(-90 14 ${(y0 + y1) / 2})` }, "valor do orbital");
    let linhaDaLegenda = 0;
    for (const { funcao, tipo, nome } of curvas) {
      const pontos = Array.from({ length: 121 }, (_, i) => i * fim / 120).map(r => `${x(r).toFixed(1)} ${y(funcao(r)).toFixed(1)}`);
      por("path", { d: `M${pontos.join("L")}`, class: `curva ${tipo}` });
      if (!nome) continue;
      const altura = y0 + 16 + 22 * linhaDaLegenda++;
      por("path", { d: `M330 ${altura - 4}h34`, class: `curva ${tipo}` });
      por("text", { x: 372, y: altura }, nome);
    }
    const quadro = criar("figure");
    quadro.append(svg, criar("figcaption", "", legenda));
    return quadro;
  }

  function abrirJanela(item) {
    const { nome, resumo, blocos, fonte } = Explicacoes.CARTOES[item.dataset.cartao];
    voltarPara = item;
    esconder();
    const titulo = criar("h2", "", nome);
    titulo.id = "janela-titulo";
    const fechar = criar("button", "fechar", "Fechar");
    fechar.type = "button";
    fechar.addEventListener("click", () => janela.close());
    const topo = criar("div", "janela-topo");
    topo.append(titulo, fechar);
    const corpo = criar("div", "janela-corpo");
    corpo.append(criar("p", "abertura", resumo), ...blocos.map(bloco => {
      const [[tipo, valor]] = Object.entries(bloco);
      return BLOCOS[tipo](valor);
    }));
    if (fonte) corpo.append(criar("p", "dica", `Referência: ${fonte}`));
    janela.replaceChildren(topo, corpo);
    janela.showModal();
    corpo.scrollTop = 0;
  }

  // --- Ligações ---

  const itemDe = alvo => alvo instanceof Element ? alvo.closest("[data-cartao]") : null;

  function iniciar() {
    document.body.append(cartao, janela);
    // No toque não há "mouse em cima": lá, só o botão "?" abre o cartão.
    document.addEventListener("pointerover", evento => {
      if (evento.pointerType === "touch") return;
      const item = itemDe(evento.target);
      if (item && item === calado) return;
      calado = null;
      if (item) depois(() => mostrar(item), cartao.hidden ? ESPERA : 90);
      else if (cartao.contains(evento.target)) clearTimeout(relogio);
      else if (!cartao.hidden) depois(esconder, FOLGA);
      else clearTimeout(relogio);
    });
    document.addEventListener("focusin", evento => {
      const item = itemDe(evento.target);
      // Só o foco do teclado: um clique já tem o mouse em cima.
      if (item && evento.target.matches(":focus-visible")) mostrar(item);
      else if (!cartao.contains(evento.target)) esconder();
    });
    document.addEventListener("click", evento => {
      const botao = evento.target.closest(".ajuda");
      const opcao = evento.target.closest("label[data-cartao]");
      if (botao) {
        const aberto = dono === botao && !cartao.hidden && evento.detail && matchMedia("(hover: none)").matches;
        if (aberto) esconder();
        else mostrar(botao);
      } else if (opcao && evento.detail) {
        // Escolheu: o cartão sai da frente das outras opções.
        calado = opcao;
        esconder();
      } else if (!cartao.contains(evento.target) && !itemDe(evento.target)) esconder();
    });
    document.addEventListener("keydown", evento => {
      if (evento.key === "Escape" && !janela.open) esconder();
    });
    addEventListener("resize", esconder);
    // O cartão é fixo na janela: rolando a página, ele ficaria longe do item.
    addEventListener("scroll", () => { if (!cartao.hidden) esconder(); }, { passive: true });
    // Clicar fora do quadro, no fundo escurecido, fecha a janela.
    janela.addEventListener("click", evento => {
      if (evento.target === janela) janela.close();
    });
    janela.addEventListener("close", () => {
      if (voltarPara && voltarPara.isConnected) voltarPara.focus({ preventScroll: true });
      esconder();
    });
  }

  return { iniciar };
})();

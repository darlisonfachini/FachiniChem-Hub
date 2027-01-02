// Junta a página: os seis experimentos, a barra, a régua de tempo, os rastros guardados, as caixinhas, a ficha, os selos e a conta.
(() => {
  const achar = seletor => document.querySelector(seletor);
  const { criar, botao } = Ficha;
  const { parado } = Ciclo;
  const D = Desenho;
  const [bancada, lugarPalco, barra, caixas, selos, contaCaixa] = [".bancada", ".palco", ".barra", ".caixas", ".selos", "#conta"].map(achar);
  const GUARDADO = "fachinichem-cargas-em-campos";
  const ANTIGOS = 4; // com o atual, cinco lançamentos
  const CORES_ANTIGAS = [D.BRANCO, "#c9a58f", "#a3a09b", "#e8c9b8"];
  const copia = valor => JSON.parse(JSON.stringify(valor));

  const canvas = criar("canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  const letreiro = criar("canvas", "letreiro");
  letreiro.setAttribute("aria-hidden", "true");
  const palco = Palco3D.criar(canvas) || Palco2D.criar(canvas);

  // ---- O que os experimentos enxergam da página
  const app = {
    exp: "massas", estado: {}, tempo: 0, tocando: false, cima: true, segue: false, palco,
    separar: false, mao: false, escolhida: null, ficha: false
  };
  const escrito = Letreiro.criar(letreiro, lugarPalco, palco, app);
  const exps = {};
  let historico = null;
  let exemplo = null;
  let guardarSempre = false;
  let campos = null;
  let contaDepois = 0;
  let antigos = []; // rastros de lançamentos anteriores deste experimento: { percursos, caixa }
  let lancado = null; // o último lançamento: { chave, percursos, caixa }
  let caixaAtual = null;
  let chaveDaCaixa = "";
  const exp = () => exps[app.exp];

  const recado = criar("p", "recado");
  recado.setAttribute("role", "status");
  const dica = criar("p", "dica-palco");
  const frase = criar("p", "frase-palco");
  frase.setAttribute("aria-live", "polite");
  const ficha = criar("section", "ficha");
  ficha.hidden = true;
  const alvos = criar("div", "alvos");
  const lista = criar("ul", "so-leitor");
  lista.setAttribute("aria-label", "O que há no palco");
  const semPalco3d = criar("p", "sem-3d", palco.tem3d ? "" : "Este navegador não desenhou em 3D. Aqui está a vista de cima, com os mesmos números.");
  const numero = selos.querySelector(".numero");
  lugarPalco.replaceChildren(canvas, letreiro, alvos, recado, semPalco3d, frase, dica, ficha, lista);

  let esquecer = 0;
  app.avisar = texto => {
    recado.textContent = texto;
    clearTimeout(esquecer);
    esquecer = setTimeout(() => { recado.textContent = ""; }, 7000);
  };
  app.estreito = () => lugarPalco.clientWidth < 620;
  const ciclo = Ciclo.criar(lugarPalco, desenhar);
  app.pedir = ciclo.pede;

  // ---- Rastros e câmara
  const total = () => exp().total();
  const chaveDe = () => JSON.stringify(exp().fisica?.() ?? app.estado[app.exp]);
  function refazer() {
    exp().mudou();
    app.tempo = Math.min(app.tempo, total());
    montarCena();
  }
  function montarCena(forcar = false) {
    const mostrados = [...antigos];
    if (lancado && lancado.chave !== chaveDe()) mostrados.push(lancado);
    const minha = exp().caixa();
    const nova = mostrados.length && exp().guardaRastros ? Camara.juntar([minha, ...mostrados.map(({ caixa }) => caixa)]) : minha;
    const chave = JSON.stringify([nova, app.exp, app.cima]);
    caixaAtual = nova;
    palco.arrumar(nova);
    if (chave !== chaveDaCaixa || forcar) {
      chaveDaCaixa = chave;
      medir();
      palco.vistaDeCima(app.cima);
    }
    const fixo = exp().fixos(nova);
    const camara = Camara.montar(nova, { cima: app.cima || !palco.tem3d, eixos: exp().eixos });
    palco.fixos({ ...fixo.cena, tracos: [...camara.tracos, ...(fixo.cena.tracos || [])] });
    escrito.fixos.textos = [...camara.textos, ...(fixo.textos || [])];
    escrito.fixos.campo = fixo.campo || null; // { lugares, sai } para ⊙ e ⊗
    const velhos = exp().guardaRastros ? mostrados.flatMap(({ percursos }, n) => percursos.map(p => ({ ...p, tempos: p.tempos.map(() => -1), cor: CORES_ANTIGAS[n % 4], padrao: n + 1 }))) : [];
    palco.rastros([...velhos, ...exp().percursos()]);
    app.pedir();
  }
  app.refazerCena = montarCena;
  // Começa um lançamento. Se algo mudou desde o último, o rastro dele fica, para comparar.
  app.lancar = () => {
    if (exp().erro()) return;
    const chave = chaveDe();
    if (lancado && lancado.chave !== chave && exp().guardaRastros) antigos = [...antigos, lancado].slice(-ANTIGOS);
    lancado = { chave, percursos: exp().percursos(), caixa: exp().caixa() };
    // Um rastro muito maior ou muito menor que o de agora esconderia um dos dois.
    const cabe = ({ caixa }) => Math.abs(Math.log(Camara.tamanho(caixa) / Camara.tamanho(lancado.caixa))) < Math.log(12);
    const cabem = antigos.filter(cabe);
    if (cabem.length < antigos.length) app.avisar("O caminho mudou muito de tamanho: o rastro anterior saiu.");
    antigos = cabem;
    app.tempo = parado() ? total() : 0;
    app.tocando = !parado();
    montarCena();
    app.mostrar();
  };
  function esquecerRastros() {
    antigos = [];
    lancado = null;
  }

  // ---- Cada quadro
  function desenhar(dt) {
    if (app.tocando) {
      app.tempo += dt * exp().ritmo();
      if (app.tempo >= total()) {
        app.tempo = exp().repete ? app.tempo % total() : total();
        app.tocando = Boolean(exp().repete);
        if (!app.tocando) mostrarBarra();
      }
    }
    const ruim = Boolean(exp().erro());
    const { cena, textos = [], foco } = ruim ? { cena: {} } : exp().quadro(app.tempo);
    palco.moveis(cena);
    palco.crescer(ruim ? -2 : app.tempo, exp().ritmo());
    if (app.segue && foco) palco.seguir(foco);
    palco.pintar();
    escrito.letras(textos);
    mostrarTempo();
    exp().pintarGrafico?.(app.tempo);
    return app.tocando;
  }
  // ---- Mudar o estado
  app.trocar = (extra, { guardar = true } = {}) => {
    app.estado = { ...app.estado, [app.exp]: { ...app.estado[app.exp], ...extra } };
    if (guardar && historico?.guardar({ exp: app.exp, estado: app.estado })) {
      exemplo = null;
      guardarSempre = true;
      gravar();
    }
    refazer();
    if (app.escolhida && !exp().existe(app.escolhida)) {
      app.escolhida = null;
      app.ficha = false;
    }
    app.mostrar();
  };
  function voltarNoTempo(qual) {
    const volta = historico[qual]();
    if (!volta) return;
    if (volta.exp !== app.exp) esquecerRastros();
    app.exp = volta.exp;
    app.estado = volta.estado;
    exemplo = null;
    if (app.escolhida && !exp().existe(app.escolhida)) {
      app.escolhida = null;
      app.ficha = false;
    }
    refazer();
    gravar();
    app.mostrar();
  }
  function abrirExperimento(id) {
    if (id === app.exp) {
      app.abrirFicha(exp().fichaPrincipal);
      return;
    }
    exp().fechar?.();
    app.exp = id;
    app.cima = exp().comecaDeCima;
    comecar();
    if (historico.guardar({ exp: app.exp, estado: app.estado })) {
      exemplo = null;
      guardarSempre = true;
      gravar();
    }
    app.lancar();
  }
  function comecar() {
    esquecerRastros();
    app.segue = false;
    app.separar = false;
    app.mao = false;
    app.escolhida = null;
    app.ficha = false;
    app.tempo = 0;
    recado.textContent = "";
    exp().mudou();
    tira.replaceChildren(regua.caixa, ...(exp().grafico ? [exp().grafico] : []));
    montarCena(true);
  }
  function abrirExemplo(n) {
    const { exp: id, estado, cima, selo, ficha: abre } = Exemplos[n];
    exp().fechar?.();
    app.exp = id;
    app.estado = { ...app.estado, [id]: copia(estado) };
    app.cima = cima;
    comecar();
    if (historico) historico.guardar({ exp: app.exp, estado: app.estado });
    exemplo = n;
    guardarSempre = Boolean(historico);
    if (selo) exp().ligarSelo(selo);
    if (abre && !app.estreito()) {
      app.escolhida = abre;
      app.ficha = true;
      medir();
      palco.vistaInicial();
    }
    app.lancar();
    gravar();
  }

  // ---- Barra
  const botaoLancar = botao("Lançar", () => app.lancar());
  const botaoPausar = botao("Pausar", () => {
    if (app.tocando) app.tocando = false;
    else if (!exp().erro()) {
      if (app.tempo >= total()) app.tempo = 0;
      app.tocando = true;
    }
    app.mostrar();
  });
  const botaoSeguir = botao("Seguir a partícula", () => {
    app.segue = !app.segue;
    if (!app.segue) palco.vistaInicial();
    app.mostrar();
  });
  const botaoCima = botao("Vista de cima", () => {
    app.cima = !app.cima;
    app.segue = false;
    montarCena(true);
    app.mostrar();
  });
  const doExp = criar("div", "do-modo");
  const exemplos = criar("select");
  exemplos.setAttribute("aria-label", "Exemplos");
  exemplos.add(new Option("Exemplos", ""));
  Exemplos.forEach(({ nome }, n) => exemplos.add(new Option(`Exemplos: ${nome[0].toLowerCase()}${nome.slice(1)}`, n)));
  exemplos.addEventListener("change", () => { if (exemplos.value !== "") abrirExemplo(Number(exemplos.value)); });
  const comandos = criar("div", "comandos");
  comandos.append(botaoLancar, botaoPausar, botaoSeguir, botaoCima);
  barra.replaceChildren(comandos, doExp, criar("span", "fim"), exemplos);
  function mostrarBarra() {
    botaoLancar.textContent = exp().nomeLancar || "Lançar";
    botaoPausar.textContent = app.tocando ? "Pausar" : "Continuar";
    botaoLancar.disabled = botaoPausar.disabled = Boolean(exp().erro());
    botaoSeguir.disabled = !exp().segue || Boolean(exp().erro());
    botaoSeguir.setAttribute("aria-pressed", String(app.segue));
    botaoCima.setAttribute("aria-pressed", String(app.cima || !palco.tem3d));
    botaoCima.disabled = !palco.tem3d;
    exemplos.value = exemplo === null ? "" : String(exemplo);
    const extras = exp().barra?.() || null;
    if (doExp.firstElementChild !== extras) doExp.replaceChildren(...(extras ? [extras] : []));
  }

  // ---- Régua de tempo
  const tira = criar("div", "tira");
  lugarPalco.after(tira);
  const regua = (() => {
    const caixa = criar("div", "controles");
    const entrada = criar("input", "regua");
    Object.assign(entrada, { type: "range", min: 0, max: 1000, step: 1 });
    entrada.setAttribute("aria-label", "Tempo do lançamento");
    const quando = criar("span", "quando");
    const lento = criar("span", "lento");
    entrada.addEventListener("input", () => {
      app.tocando = false;
      app.tempo = total() * entrada.value / 1000;
      mostrarBarra();
      app.pedir();
    });
    caixa.append(entrada, quando, lento);
    return { caixa, entrada, quando, lento };
  })();
  function mostrarTempo() {
    const texto = exp().relogio?.(app.tempo) || `t = ${Unidades.formatar(app.tempo, "s")}`;
    if (document.activeElement !== regua.entrada || app.tocando) regua.entrada.value = 1000 * app.tempo / total();
    regua.entrada.setAttribute("aria-valuetext", texto);
    if (regua.quando.textContent !== texto) regua.quando.textContent = texto;
    const lento = exp().lento || `1 s na tela = ${Unidades.formatar(exp().ritmo(), "s")}`;
    if (regua.lento.textContent !== lento) regua.lento.textContent = lento;
  }

  // ---- Caixinhas
  const caixinhas = Caixinhas.montar(caixas, app, exp, {
    experimento: abrirExperimento, particula: escolherParticula, voltar: voltarNoTempo, historico: () => historico,
    vista() {
      app.segue = false;
      palco.vistaInicial();
      app.mostrar();
    },
    limpar() {
      esquecerRastros();
      app.tocando = false;
      app.tempo = 0;
      montarCena();
      app.mostrar();
    }
  });
  function escolherParticula(id) {
    const antes = chaveDe();
    exp().escolherParticula(id);
    if (chaveDe() !== antes) app.lancar();
    const abre = exp().fichaDaParticula;
    if (abre) app.abrirFicha(abre);
  }
  // ---- Ficha
  app.abrirFicha = (id, focar = false) => {
    app.escolhida = id;
    app.ficha = true;
    recado.textContent = "";
    app.mostrar();
    if (focar) ficha.querySelector("input, select, button:not(.icone)")?.focus();
  };
  app.fecharFicha = (focar = false) => {
    const id = app.escolhida;
    app.ficha = false;
    app.escolhida = null;
    app.mostrar();
    if (focar) (alvos.querySelector(`[data-id="${id}"]`) || canvas).focus({ preventScroll: true });
  };
  function mostrarFicha() {
    const aberta = app.ficha && app.escolhida && exp().existe(app.escolhida);
    const mudou = ficha.hidden === Boolean(aberta);
    ficha.hidden = !aberta;
    if (!aberta) {
      campos = null;
      ficha.replaceChildren();
    } else {
      const chave = `${app.exp}:${app.escolhida}`;
      if (campos?.chave !== chave || campos.serve?.() === false) {
        const titulo = criar("h3");
        const nome = criar("span");
        const fechar = botao("×", () => app.fecharFicha(true), "icone");
        fechar.setAttribute("aria-label", "Fechar");
        titulo.append(nome, fechar);
        ficha.replaceChildren(titulo);
        campos = { chave, nome, ...exp().ficha(app.escolhida, ficha) };
        ficha.setAttribute("aria-label", campos.titulo());
      }
      campos.nome.textContent = campos.titulo();
      campos.atualizar();
    }
    if (mudou) {
      medir();
      if (!app.segue) palco.vistaInicial();
    }
  }
  // Em tela larga, o desenho se afasta para a direita quando a ficha está aberta.
  function medir() {
    const [w, h] = [lugarPalco.clientWidth, lugarPalco.clientHeight];
    if (w) palco.medir(w, h, !ficha.hidden && w >= 760 ? 300 : 0);
  }

  // ---- Campos por corrigir: nenhum resultado fica na tela
  const campoRuim = () => bancada.querySelector('[aria-invalid="true"]') !== null;
  const pedeCorrecao = () => contaCaixa.replaceChildren(criar("p", "dica", "Corrija o campo para ver a conta."));
  bancada.addEventListener("input", () => {
    if (!campoRuim()) return;
    numero.textContent = "";
    pedeCorrecao();
  });

  // ---- Mostrar tudo
  const botoesSelo = new Map();
  function mostrarSelos(novos) {
    for (const [id, b] of botoesSelo) {
      if (novos.some(selo => selo.id === id)) continue;
      b.remove();
      botoesSelo.delete(id);
    }
    novos.forEach((selo, n) => {
      let b = botoesSelo.get(selo.id);
      if (!b) {
        b = botao("", () => b.clicar(), "selo");
        botoesSelo.set(selo.id, b);
      }
      b.clicar = () => {
        exp().ligarSelo(selo.id);
        app.mostrar();
      };
      if (b.textContent !== selo.texto) b.textContent = selo.texto;
      b.setAttribute("aria-pressed", String(selo.ligado));
      if (selos.children[n] !== b) selos.insertBefore(b, selos.children[n] || numero);
    });
  }
  function mostrarAlvos() {
    const quais = exp().erro() ? [] : exp().alvos();
    for (const b of [...alvos.children]) if (!quais.some(({ id }) => id === b.dataset.id)) b.remove();
    quais.forEach(({ id, p, rotulo }, n) => {
      let b = alvos.querySelector(`[data-id="${id}"]`);
      if (!b) {
        b = botao("", () => app.abrirFicha(id, true), "alvo");
        b.dataset.id = id;
      }
      if (alvos.children[n] !== b) alvos.insertBefore(b, alvos.children[n] || null);
      const [x, y] = palco.paraTela(p);
      b.style.left = `${x}px`;
      b.style.top = `${y}px`;
      b.setAttribute("aria-label", rotulo);
    });
  }
  app.mostrar = () => {
    mostrarBarra();
    caixinhas.mostrar();
    mostrarSelos(exp().erro() ? [] : exp().selos());
    mostrarFicha();
    mostrarAlvos();
    const [erro, dito] = [exp().erro(), exp().erro() ? "" : exp().frase()];
    numero.innerHTML = campoRuim() || erro ? "" : exp().numero();
    dica.classList.toggle("ruim", Boolean(erro));
    dica.textContent = erro || exp().dica();
    frase.textContent = dito;
    frase.hidden = !dito;
    dica.hidden = !frase.hidden;
    canvas.setAttribute("aria-label", exp().descricao());
    lista.replaceChildren(...exp().lista().map(texto => criar("li", "", texto)));
    clearTimeout(contaDepois);
    contaDepois = setTimeout(mostrarConta, 60);
    app.pedir();
  };
  // Os cartões que a pessoa abriu ou fechou continuam assim quando os números mudam.
  function mostrarConta() {
    if (campoRuim()) return pedeCorrecao();
    if (exp().erro()) return contaCaixa.replaceChildren(criar("p", "dica", exp().erro()));
    const antes = new Map([...contaCaixa.querySelectorAll("details")].map(cartao => [cartao.querySelector("summary span").textContent, cartao.open]));
    const novo = criar("div");
    novo.append(...exp().conta());
    for (const cartao of novo.querySelectorAll("details")) {
      const nome = cartao.querySelector("summary span").textContent;
      if (antes.has(nome)) cartao.open = antes.get(nome);
    }
    return contaCaixa.replaceChildren(...novo.childNodes);
  }

  Gestos.ligar(canvas, palco, app, exp, () => {
    mostrarAlvos();
    app.pedir();
  });

  // ---- Teclado
  canvas.addEventListener("keydown", evento => {
    const giro = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[evento.key];
    if (giro) {
      evento.preventDefault();
      palco.girar(...giro);
    } else if (evento.key === "Enter") {
      evento.preventDefault();
      app.abrirFicha(exp().fichaPrincipal, true);
    }
  });
  document.addEventListener("keydown", evento => {
    const digitando = evento.target.closest?.("input:not([type=range]), select, textarea");
    const tecla = evento.key.toLowerCase();
    if ((evento.ctrlKey || evento.metaKey) && !evento.altKey && !digitando && (tecla === "z" || tecla === "y")) {
      evento.preventDefault();
      voltarNoTempo(tecla === "y" || evento.shiftKey ? "refazer" : "desfazer");
      return;
    }
    if (evento.key === "Escape") {
      if (app.ficha) app.fecharFicha(ficha.contains(document.activeElement));
      return;
    }
    if (digitando || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (evento.key === " " && !evento.target.closest?.("button, summary, a")) {
      evento.preventDefault();
      if (!botaoPausar.disabled) botaoPausar.click();
      return;
    }
    const caixa = caixinhas.todas().flatMap(([, itens]) => itens).find(({ tecla: atalho, presa }) => atalho.toLowerCase() === tecla && !presa);
    caixa?.clicar();
  });

  // ---- Guardar e baixar
  function gravar() {
    if (!guardarSempre) return;
    try {
      localStorage.setItem(GUARDADO, JSON.stringify({ versao: 1, exp: app.exp, cima: app.cima, exemplo, estado: app.estado }));
    } catch {
      // Sem espaço ou sem permissão: a ferramenta funciona igual, só não lembra.
    }
  }
  function lerGuardado() {
    try {
      const dado = JSON.parse(localStorage.getItem(GUARDADO));
      return dado && Guardado.serve(dado) ? dado : null;
    } catch {
      return null;
    }
  }
  function baixarImagem() {
    const imagem = criar("canvas");
    const [largura, altura] = [lugarPalco.clientWidth, lugarPalco.clientHeight];
    imagem.width = largura * 2;
    imagem.height = altura * 2;
    const tela = imagem.getContext("2d");
    tela.scale(2, 2);
    palco.pintar();
    tela.drawImage(canvas, 0, 0, largura, altura);
    escrito.letras(exp().erro() ? [] : exp().quadro(app.tempo).textos || [], tela);
    if (numero.textContent) D.letra(tela, numero.textContent, largura - 20, altura - 24, { cor: D.LARANJA, tamanho: 20, lado: "right", peso: 600 });
    imagem.toBlob(blob => Grafico.baixar("cargas-em-campos.png", blob));
  }
  const cabeca = criar("div", "cabeca-conta");
  const titulo = achar("#titulo-conta");
  titulo.replaceWith(cabeca);
  const acoes = criar("div");
  acoes.append(botao("Baixar CSV", () => { if (!exp().erro()) Grafico.planilha(...exp().planilha()); }), botao("Baixar imagem", baixarImagem));
  cabeca.append(titulo, acoes);

  // ---- Começo
  for (const [id, Exp] of [["livre", ExpLivre], ["seletor", ExpSeletor], ["massas", ExpMassas], ["ciclotron", ExpCiclotron], ["hall", ExpHall], ["fio", ExpFio]]) {
    app.estado[id] = copia(Exemplos.find(({ exp: dele }) => dele === id).estado);
    exps[id] = Exp.montar(app, () => app.estado[id]);
  }
  const guardado = lerGuardado();
  if (guardado && guardado.exemplo !== 0) {
    app.estado = guardado.estado;
    if (Number.isInteger(guardado.exemplo) && Exemplos[guardado.exemplo]) abrirExemplo(guardado.exemplo);
    else {
      app.exp = guardado.exp;
      app.cima = Boolean(guardado.cima);
      comecar();
      app.lancar();
    }
    guardarSempre = true;
  } else abrirExemplo(0);
  historico = Historico.criar({ exp: app.exp, estado: app.estado });
  app.mostrar();
  new ResizeObserver(() => {
    medir();
    palco.vistaInicial();
    app.mostrar();
  }).observe(lugarPalco);
  document.fonts?.ready.then(app.mostrar);
  // Com as animações desligadas, aparece o fim do lançamento.
  addEventListener("movimento", () => {
    if (parado() && app.tocando) {
      app.tocando = false;
      app.tempo = total();
    }
    app.mostrar();
  });
})();

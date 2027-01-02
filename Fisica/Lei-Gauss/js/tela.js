// Junta a página: os dois modos, as caixinhas, a ficha, os selos, a conta, o teclado e o que fica guardado.
(() => {
  const achar = seletor => document.querySelector(seletor);
  const { criar, botao } = Ficha;
  const [bancada, palco, barra, caixas, selos, contaCaixa] = [".bancada", ".palco", ".barra", ".caixas", ".selos", "#conta"].map(achar);
  const GUARDADO = "fachinichem-gauss";
  const copia = valor => JSON.parse(JSON.stringify(valor));
  const primeiro = modo => copia(Exemplos.find(exemplo => exemplo.modo === modo).estado);

  // ---- O que os modos enxergam da página
  const app = {
    modo: "superficie", estado: { superficie: primeiro("superficie"), simetria: primeiro("simetria") },
    caixa: null, escolhida: null, ficha: false
  };
  const modos = {};
  let historico = null;
  let exemplo = null;
  let guardarSempre = false;
  let campos = null; // a ficha aberta: { id, titulo, atualizar }
  let contaDepois = 0;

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
  const numero = selos.querySelector(".numero");

  let esquecer = 0;
  app.avisar = texto => {
    recado.textContent = texto;
    clearTimeout(esquecer);
    esquecer = setTimeout(() => { recado.textContent = ""; }, 6000);
  };
  const ciclo = Ciclo.criar(palco, (dt, agora) => modos[app.modo].desenhar(dt, agora));
  app.pedir = ciclo.pede;
  app.estreito = () => palco.clientWidth < 620;

  // ---- Mudar
  // parte: "superficie" ou "simetria". guardar = false durante um arraste: não entra no desfazer.
  app.trocar = (parte, novo, { guardar = true } = {}) => {
    app.estado = { ...app.estado, [parte]: novo };
    if (app.escolhida && !modos[app.modo].existe(app.escolhida)) {
      app.escolhida = null;
      app.ficha = false;
    }
    if (guardar && historico.guardar(app.estado)) {
      exemplo = null;
      guardarSempre = true;
      gravar();
    }
    modos[app.modo].mudou();
    app.mostrar();
  };
  function voltarNoTempo(qual) {
    const estado = qual === "desfazer" ? historico.desfazer() : historico.refazer();
    if (!estado) return;
    // Volta para o modo em que a mudança foi feita.
    const outro = app.modo === "superficie" ? "simetria" : "superficie";
    if (JSON.stringify(estado[outro]) !== JSON.stringify(app.estado[outro])) mudarModo(outro);
    app.estado = estado;
    exemplo = null;
    app.trocar(app.modo, estado[app.modo], { guardar: false });
    gravar();
  }
  function mudarModo(id) {
    if (app.modo === id) return;
    app.modo = id;
    app.caixa = null;
    app.escolhida = null;
    app.ficha = false;
    recado.textContent = "";
    porCamada();
    modos[id].mudou();
    app.mostrar();
    gravar();
  }
  function porCamada() {
    palco.classList.toggle("alto", app.modo === "simetria");
    palco.replaceChildren(modos[app.modo].camada, alvos, recado, frase, dica, ficha, lista);
    medir();
  }
  function medir() {
    if (palco.clientWidth) modos[app.modo].medir(palco.clientWidth, palco.clientHeight);
  }

  // ---- Barra
  const botoesModo = Object.fromEntries([["superficie", "Superfície em 3D"], ["simetria", "Campo por simetria"]].map(([id, nome]) => [id, botao(nome, () => { mudarModo(id); exemplo = null; app.mostrar(); })]));
  const grupoModos = criar("div", "modos");
  grupoModos.setAttribute("role", "group");
  grupoModos.setAttribute("aria-label", "Modo");
  grupoModos.append(...Object.values(botoesModo));
  const doModo = criar("div", "do-modo");
  const exemplos = criar("select");
  exemplos.setAttribute("aria-label", "Exemplos");
  exemplos.add(new Option("Exemplos", ""));
  for (const [modo, titulo] of [["superficie", "Superfície em 3D"], ["simetria", "Campo por simetria"]]) {
    const grupo = criar("optgroup");
    grupo.label = titulo;
    Exemplos.forEach(({ nome, modo: dele }, n) => { if (dele === modo) grupo.append(new Option(`Exemplos: ${nome[0].toLowerCase()}${nome.slice(1)}`, n)); });
    exemplos.append(grupo);
  }
  exemplos.addEventListener("change", () => { if (exemplos.value !== "") abrirExemplo(Number(exemplos.value)); });
  barra.replaceChildren(grupoModos, doModo, criar("span", "fim"), exemplos);

  function abrirExemplo(n) {
    const { modo, estado } = Exemplos[n];
    modos[modo].fecharTudo();
    app.caixa = null;
    app.escolhida = null;
    app.ficha = false;
    recado.textContent = "";
    if (app.modo !== modo || !modos[modo].camada.isConnected) {
      app.modo = modo;
      porCamada();
    }
    app.estado = { ...app.estado, [modo]: copia(estado) };
    if (historico) historico.guardar(app.estado);
    exemplo = n;
    guardarSempre = Boolean(historico);
    modos[modo].mudou();
    modos[modo].preparar(Exemplos[n]);
    app.mostrar();
    gravar();
  }

  // ---- Caixinhas
  const EDITAR = [
    { id: "desfazer", nome: "Desfazer", tecla: "Ctrl+Z", figura: '<path d="M9 5v6h6M9 11a9 9 0 1 1 1 9"/>' },
    { id: "refazer", nome: "Refazer", tecla: "Ctrl+Y", figura: '<path d="M25 5v6h-6M25 11a9 9 0 1 0-1 9"/>' },
    { id: "limpar", nome: "Apagar tudo", tecla: "", figura: '<path d="M10 6l14 14M24 6L10 20"/>' }
  ];
  const limpar = { superficie: () => ({ ...app.estado.superficie, cargas: [] }), simetria: () => ({ ...app.estado.simetria, geometria: app.estado.simetria.geometria === "placas" ? "plano" : app.estado.simetria.geometria, camadas: [], pontual: 0 }) };
  const botoes = new Map();
  let gruposFeitos = "";
  function todasAsCaixas() {
    const editar = EDITAR.map(caixa => ({ ...caixa, clicar: () => (caixa.id === "limpar" ? app.trocar(app.modo, limpar[app.modo]()) : voltarNoTempo(caixa.id)), presa: caixa.id === "desfazer" ? !historico?.podeDesfazer : caixa.id === "refazer" ? !historico?.podeRefazer : false }));
    return [...modos[app.modo].caixas(), ["Editar", editar]];
  }
  // Só refaz os botões quando o modo muda; senão, troca o estado deles.
  function mostrarCaixas() {
    const grupos = todasAsCaixas();
    if (gruposFeitos !== app.modo) {
      gruposFeitos = app.modo;
      botoes.clear();
      caixas.replaceChildren();
      for (const [titulo, itens] of grupos) {
        caixas.append(criar("h3", "", titulo));
        for (const { id, nome, tecla, figura } of itens) {
          const b = criar("button", "caixa");
          b.type = "button";
          b.title = tecla ? `${nome} (${tecla})` : nome;
          b.setAttribute("aria-label", nome);
          b.innerHTML = `<svg viewBox="0 0 34 26" aria-hidden="true">${figura}</svg>`;
          b.addEventListener("click", () => botoes.get(id).clicar());
          botoes.set(id, { b, clicar: null });
          caixas.append(b);
        }
      }
    }
    for (const [, itens] of grupos) {
      for (const { id, ligada, presa, clicar } of itens) {
        const item = botoes.get(id);
        item.clicar = clicar;
        item.b.disabled = Boolean(presa);
        if (ligada !== undefined) item.b.setAttribute("aria-pressed", String(ligada));
      }
    }
  }
  app.usarCaixa = id => {
    app.caixa = app.caixa === id ? null : id;
    app.escolhida = null;
    app.ficha = false;
    app.mostrar();
  };

  // ---- Ficha
  app.abrirFicha = (id, focar = false) => {
    app.escolhida = id;
    app.ficha = true;
    app.caixa = null;
    recado.textContent = "";
    app.mostrar();
    if (focar) ficha.querySelector("input, select, button")?.focus();
  };
  app.fecharFicha = (focar = false) => {
    const id = app.escolhida;
    app.ficha = false;
    app.escolhida = null;
    modos[app.modo].fechouFicha?.();
    app.mostrar();
    if (focar) (alvos.querySelector(`[data-id="${id}"]`) || palco.querySelector("canvas")).focus({ preventScroll: true });
  };
  app.soltarEscolha = () => {
    if (app.ficha || app.escolhida) app.fecharFicha();
  };
  function mostrarFicha() {
    const aberta = app.ficha && app.escolhida && modos[app.modo].existe(app.escolhida);
    ficha.hidden = !aberta;
    if (!aberta) {
      campos = null;
      ficha.replaceChildren();
      return;
    }
    if (campos?.id !== app.escolhida || campos.serve?.() === false) {
      const titulo = criar("h3");
      const nome = criar("span");
      const fechar = botao("×", () => app.fecharFicha(true), "icone");
      fechar.setAttribute("aria-label", "Fechar");
      titulo.append(nome, fechar);
      ficha.replaceChildren(titulo);
      campos = { id: app.escolhida, nome, ...modos[app.modo].ficha(app.escolhida, ficha) };
      ficha.setAttribute("aria-label", campos.titulo());
    }
    campos.nome.textContent = campos.titulo();
    campos.atualizar();
    posicionarFicha();
  }
  function posicionarFicha() {
    if (ficha.hidden) return;
    const centro = modos[app.modo].centroDe(app.escolhida);
    if (centro) Ficha.posicionar(ficha, palco, ...centro, 24, [centro], modos[app.modo].alvos().map(({ lugar }) => lugar));
    else {
      // Sem um ponto só: fica no canto, longe do desenho.
      ficha.style.left = "14px";
      ficha.style.top = "14px";
    }
  }
  app.andouVista = () => {
    posicionarFicha();
    mostrarAlvos();
  };
  // Com um campo por corrigir, nenhum resultado fica na tela.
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
      b.clicar = selo.clicar;
      if (b.textContent !== selo.texto) b.textContent = selo.texto;
      b.setAttribute("aria-pressed", String(selo.ligado));
      if (selos.children[n] !== b) selos.insertBefore(b, selos.children[n] || numero);
    });
  }
  function mostrarAlvos() {
    const quais = modos[app.modo].alvos();
    for (const b of [...alvos.children]) if (!quais.some(({ id }) => id === b.dataset.id)) b.remove();
    quais.forEach(({ id, lugar, rotulo }, n) => {
      let b = alvos.querySelector(`[data-id="${id}"]`);
      if (!b) {
        b = botao("", () => app.abrirFicha(id, true), "alvo");
        b.dataset.id = id;
        b.addEventListener("keydown", evento => {
          if (evento.key === "Delete" || evento.key === "Backspace") {
            evento.preventDefault();
            evento.stopPropagation();
            modos[app.modo].apagar(id);
            palco.querySelector("canvas").focus({ preventScroll: true });
          } else modos[app.modo].tecla(evento, id);
        });
      }
      if (alvos.children[n] !== b) alvos.insertBefore(b, alvos.children[n] || null);
      b.style.left = `${lugar[0]}px`;
      b.style.top = `${lugar[1]}px`;
      b.setAttribute("aria-label", rotulo);
    });
  }
  app.mostrar = () => {
    const modo = modos[app.modo];
    for (const [id, b] of Object.entries(botoesModo)) b.setAttribute("aria-pressed", String(id === app.modo));
    exemplos.value = exemplo === null ? "" : String(exemplo);
    const extras = modo.barra?.() || null;
    if (doModo.firstElementChild !== extras) doModo.replaceChildren(...(extras ? [extras] : []));
    mostrarCaixas();
    mostrarSelos(modo.selos());
    modo.mostrar();
    mostrarAlvos();
    mostrarFicha();
    numero.innerHTML = campoRuim() ? "" : modo.numero();
    const [erro, dito] = [modo.erro(), modo.frase()];
    dica.classList.toggle("ruim", Boolean(erro));
    dica.textContent = erro || modo.dica();
    frase.textContent = dito;
    frase.hidden = !dito || Boolean(erro);
    dica.hidden = !frase.hidden;
    lista.replaceChildren(...modo.lista().map(texto => criar("li", "", texto)));
    clearTimeout(contaDepois);
    contaDepois = setTimeout(mostrarConta, 60);
    app.pedir();
  };
  // Os cartões que a pessoa abriu ou fechou continuam assim quando os números mudam.
  function mostrarConta() {
    if (campoRuim()) return pedeCorrecao();
    const antes = new Map([...contaCaixa.querySelectorAll("details")].map(cartao => [cartao.querySelector("summary span").textContent, cartao.open]));
    const novo = criar("div");
    modos[app.modo].conta(novo);
    for (const cartao of novo.querySelectorAll("details")) {
      const nome = cartao.querySelector("summary span").textContent;
      if (antes.has(nome)) cartao.open = antes.get(nome);
    }
    return contaCaixa.replaceChildren(...novo.childNodes);
  }

  // ---- Teclado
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
      else if (app.caixa) app.usarCaixa(app.caixa);
      return;
    }
    if (digitando || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (evento.key === "Delete" && app.escolhida) {
      modos[app.modo].apagar(app.escolhida);
      return;
    }
    const caixa = todasAsCaixas().flatMap(([, itens]) => itens).find(({ tecla: atalho }) => atalho.toLowerCase() === tecla);
    caixa?.clicar();
  });

  // ---- Guardar e baixar
  function gravar() {
    if (!guardarSempre) return;
    try {
      localStorage.setItem(GUARDADO, JSON.stringify({ versao: 1, modo: app.modo, exemplo, estado: app.estado }));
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
    const [largura, altura] = [palco.clientWidth, palco.clientHeight];
    imagem.width = largura * 2;
    imagem.height = altura * 2;
    const g = imagem.getContext("2d");
    g.scale(2, 2);
    g.fillStyle = Desenho.FUNDO;
    g.fillRect(0, 0, largura, altura);
    modos[app.modo].imagem(g, largura, altura);
    const texto = numero.textContent;
    if (texto) Desenho.letra(g, texto, largura - 20, altura - 24, { cor: Desenho.LARANJA, tamanho: 20, lado: "right", peso: 600 });
    imagem.toBlob(blob => Grafico.baixar("lei-de-gauss.png", blob));
  }
  const cabeca = criar("div", "cabeca-conta");
  const titulo = achar("#titulo-conta");
  titulo.replaceWith(cabeca);
  const acoes = criar("div");
  acoes.append(botao("Baixar imagem", baixarImagem));
  cabeca.append(titulo, acoes);

  // ---- Começo
  modos.superficie = ModoSuperficie.montar(app);
  modos.simetria = ModoSimetria.montar(app);
  const guardado = lerGuardado();
  if (guardado && guardado.exemplo !== 0) {
    app.estado = guardado.estado;
    app.modo = guardado.modo;
    porCamada();
    if (Number.isInteger(guardado.exemplo) && Exemplos[guardado.exemplo]) abrirExemplo(guardado.exemplo);
    else {
      modos[app.modo].mudou();
      modos[app.modo].preparar({});
      app.mostrar();
    }
    guardarSempre = true;
  } else abrirExemplo(0);
  historico = Historico.criar(app.estado);
  app.mostrar();
  new ResizeObserver(() => {
    medir();
    app.mostrar();
  }).observe(palco);
  document.fonts?.ready.then(app.mostrar);
  addEventListener("movimento", app.mostrar);
})();

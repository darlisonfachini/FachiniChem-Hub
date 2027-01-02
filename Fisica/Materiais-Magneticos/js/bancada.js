// A página comum: barra, caixinhas, palco, ficha, selos, conta, desfazer, teclado e o que fica guardado no navegador.
// Cada modo é um objeto feito por Modo.montar(app, () => estado do modo). O que ele pode ter:
//   mudou()                 refaz as contas depois de uma mudança
//   caixas()                [[grupo, [{ id, nome, tecla, figura ou escrito, ligada, presa, clicar }]]]
//   desenhar(g, w, h, dt)   pinta o palco; devolve true enquanto algo se mexe
//   sob(x, y, folga)        { id, cursor, ficha, clicar, pegar(), mover(x, y), soltar(moveu) } ou null
//   alvos()                 [{ id, x, y, rotulo, setas(dx, dy) }], para o teclado
//   ficha(id, quadro)       { titulo(), atualizar() }
//   camera                  { girar(dx, dy), aproximar(vezes) }, nos modos em 3D
//   selos(), numero(), frase(), dica(), erro(), conta(), lista(), descricao(), barra(), tira(), planilha()
const Bancada = (() => {
  const { criar, botao } = Ficha;
  const D = Desenho;
  const copia = valor => JSON.parse(JSON.stringify(valor));
  const FIGURAS = {
    desfazer: '<path d="M9 5v6h6M9 11a9 9 0 1 1 1 9"/>', refazer: '<path d="M25 5v6h-6M25 11a9 9 0 1 0-1 9"/>',
    recomecar: '<path d="M10 6l14 14M24 6L10 20"/>'
  };

  // modos: [[id, nome, Modo]], com Modo = { inicial(), serve(estado), montar(app, ler) }. comBotoes: os modos aparecem na barra.
  function montar({ chave, arquivo, modos, exemplos: Lista, comBotoes = true, recomecar = "Recomeçar" }) {
    const achar = seletor => document.querySelector(seletor);
    const [bancada, palco, barra, caixas, selos, contaCaixa] = [".bancada", ".palco", ".barra", ".caixas", ".selos", "#conta"].map(achar);
    const numero = selos.querySelector(".numero");
    const canvas = criar("canvas");
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "img");
    const g = canvas.getContext("2d");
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
    const fundo = criar("div", "fundo-palco"); // lugar da tela em 3D, quando há
    palco.replaceChildren(fundo, canvas, alvos, recado, frase, dica, ficha, lista);
    const tira = criar("div", "tira");
    tira.hidden = true;
    palco.after(tira);

    const app = { modo: modos[0][0], estado: {}, escolhida: null, ficha: false, sobre: null, largura: 800, altura: 560, fundo, canvas, palco };
    const feitos = {};
    const modo = () => feitos[app.modo];
    let historico = null;
    let exemplo = null;
    let guardarSempre = false;
    let campos = null;
    let contaDepois = 0;
    let esquecer = 0;
    let desdeAlvos = 1;

    app.avisar = texto => {
      recado.textContent = texto;
      clearTimeout(esquecer);
      esquecer = setTimeout(() => { recado.textContent = ""; }, 7000);
    };
    app.estreito = () => palco.clientWidth < 620;
    app.comFicha = () => !ficha.hidden && palco.clientWidth >= 760;
    // Onde o desenho cabe sem ficar embaixo da ficha.
    app.espaco = () => {
      const x = app.comFicha() ? 282 : 14;
      return { x, y: 14, w: app.largura - x - 14, h: app.altura - 60 };
    };
    const ciclo = Ciclo.criar(palco, dt => {
      const d = Math.min(devicePixelRatio || 1, 2);
      g.setTransform(d, 0, 0, d, 0, 0);
      const mexe = pintar(g, dt);
      // Os lugares do teclado vêm do desenho: acompanham o que ele acabou de fazer.
      desdeAlvos += dt;
      if (!mexe || desdeAlvos > 0.25) {
        desdeAlvos = 0;
        setTimeout(app.mostrarAlvos);
      }
      return mexe;
    });
    app.pedir = ciclo.pede;
    function pintar(tela, dt) {
      tela.clearRect(0, 0, app.largura, app.altura);
      if (modo().erro?.() && modo().semDesenhoNoErro) return false;
      return Boolean(modo().desenhar(tela, app.largura, app.altura, dt));
    }

    // ---- Mudar o estado
    app.trocar = (extra, { guardar = true } = {}) => {
      recado.textContent = "";
      app.estado = { ...app.estado, [app.modo]: { ...app.estado[app.modo], ...extra } };
      modo().mudou();
      if (guardar) app.guardar();
      conferirEscolhida();
      app.mostrar();
    };
    app.guardar = () => {
      if (!historico?.guardar({ modo: app.modo, estado: app.estado })) return;
      exemplo = null;
      guardarSempre = true;
      gravar();
    };
    function conferirEscolhida() {
      if (app.escolhida === null || !modo().existe || modo().existe(app.escolhida)) return;
      app.escolhida = null;
      app.ficha = false;
    }
    function voltarNoTempo(qual) {
      const volta = historico[qual]();
      if (!volta) return;
      const mudou = volta.modo !== app.modo;
      if (mudou) sair();
      app.modo = volta.modo;
      app.estado = volta.estado;
      exemplo = null;
      if (mudou) entrar();
      modo().mudou();
      modo().voltou?.();
      conferirEscolhida();
      gravar();
      app.mostrar();
    }
    function sair() {
      modo().fechar?.();
      app.escolhida = null;
      app.ficha = false;
      app.sobre = null;
      recado.textContent = "";
    }
    function entrar() {
      modo().abrir?.();
      modo().mudou();
    }
    app.irPara = (id, extra = null) => {
      if (app.modo !== id) {
        sair();
        app.modo = id;
        entrar();
      }
      if (extra) app.trocar(extra);
      else {
        app.guardar();
        app.mostrar();
      }
    };
    app.abrirExemplo = n => {
      const caso = Lista[n];
      sair();
      app.modo = caso.modo;
      app.estado = { ...app.estado, [caso.modo]: { ...modos.find(([id]) => id === caso.modo)[2].inicial(), ...copia(caso.estado || {}) } };
      entrar();
      modo().exemplo?.(caso);
      historico?.guardar({ modo: app.modo, estado: app.estado });
      exemplo = n;
      guardarSempre = Boolean(historico);
      if (caso.ficha && !app.estreito()) {
        app.escolhida = caso.ficha;
        app.ficha = true;
      }
      gravar();
      app.mostrar();
    };

    // ---- Barra
    const botoesModo = {};
    const grupoModos = criar("div", "modos");
    grupoModos.setAttribute("role", "group");
    grupoModos.setAttribute("aria-label", "Modo");
    for (const [id, nome] of modos) grupoModos.append(botoesModo[id] = botao(nome, () => app.irPara(id)));
    const doModo = criar("div", "do-modo");
    const exemplos = criar("select");
    exemplos.setAttribute("aria-label", "Exemplos");
    exemplos.add(new Option("Exemplos", ""));
    let grupo = null;
    Lista.forEach(({ nome, grupo: dele }, n) => {
      if (dele && grupo?.label !== dele) {
        grupo = criar("optgroup");
        grupo.label = dele;
        exemplos.append(grupo);
      }
      const minusculo = /^[A-ZÁÉÍÓÚÂÊÔ][a-zà-ú]+(?=[\s:,]|$)/.test(nome) ? `${nome[0].toLowerCase()}${nome.slice(1)}` : nome;
      (grupo || exemplos).append(new Option(`Exemplos: ${minusculo}`, n));
    });
    exemplos.addEventListener("change", () => { if (exemplos.value !== "") app.abrirExemplo(Number(exemplos.value)); });
    barra.replaceChildren(...(comBotoes ? [grupoModos] : []), doModo, criar("span", "fim"), exemplos);

    // ---- Caixinhas
    const botoesCaixa = new Map();
    const itensDeEditar = () => [
      ...(modo().editar?.() || []),
      { id: "desfazer", nome: "Desfazer", tecla: "Ctrl+Z", figura: FIGURAS.desfazer, presa: !historico?.podeDesfazer, clicar: () => voltarNoTempo("desfazer") },
      { id: "refazer", nome: "Refazer", tecla: "Ctrl+Y", figura: FIGURAS.refazer, presa: !historico?.podeRefazer, clicar: () => voltarNoTempo("refazer") },
      { id: "recomecar", nome: recomecar, tecla: "", figura: FIGURAS.recomecar, clicar: recomecarModo }
    ];
    function recomecarModo() {
      app.ficha = false;
      app.escolhida = null;
      modo().fechar?.();
      app.estado = { ...app.estado, [app.modo]: (modo().vazio || modos.find(([id]) => id === app.modo)[2].inicial)() };
      entrar();
      app.guardar();
      app.mostrar();
      app.avisar("Desfazer traz de volta o que estava aqui.");
    }
    const grupos = () => [...(modo().caixas?.() || []), ["Editar", itensDeEditar()]];
    let desenhadas = "";
    function mostrarCaixas() {
      const agora = grupos();
      const marca = JSON.stringify(agora.map(([titulo, itens]) => [titulo, itens.map(({ id }) => id)]));
      if (marca !== desenhadas) {
        desenhadas = marca;
        botoesCaixa.clear();
        caixas.replaceChildren();
        for (const [titulo, itens] of agora) {
          caixas.append(criar("h3", "", titulo));
          for (const { id, nome, tecla, figura, escrito } of itens) {
            const b = criar("button", escrito ? "caixa escrita" : "caixa", escrito);
            b.type = "button";
            b.dataset.caixa = id;
            b.title = tecla ? `${nome} (${tecla})` : nome;
            b.setAttribute("aria-label", nome);
            if (tecla?.length === 1) b.setAttribute("aria-keyshortcuts", tecla);
            if (!escrito) b.innerHTML = `<svg viewBox="0 0 34 26" aria-hidden="true">${figura}</svg>`;
            b.addEventListener("click", () => botoesCaixa.get(id).clicar());
            botoesCaixa.set(id, { b, clicar: null });
            caixas.append(b);
          }
        }
      }
      for (const [, itens] of agora) for (const { id, ligada, presa, clicar, nome } of itens) {
        const item = botoesCaixa.get(id);
        item.clicar = clicar;
        item.b.disabled = Boolean(presa);
        // O nome pode mudar com o motivo de estar apagada.
        if (item.b.getAttribute("aria-label") !== nome) {
          item.b.setAttribute("aria-label", nome);
          item.b.title = nome;
        }
        if (ligada !== undefined) item.b.setAttribute("aria-pressed", String(Boolean(ligada && !presa)));
      }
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
    app.refazerFicha = () => { campos = null; };
    function mostrarFicha() {
      const aberta = app.ficha && app.escolhida !== null && (!modo().existe || modo().existe(app.escolhida));
      ficha.hidden = !aberta;
      if (!aberta) {
        campos = null;
        ficha.replaceChildren();
        return;
      }
      const marca = `${app.modo}:${app.escolhida}:${modo().chaveDaFicha?.(app.escolhida) ?? ""}`;
      if (campos?.marca !== marca) {
        const titulo = criar("h3");
        const nome = criar("span");
        const fechar = botao("×", () => app.fecharFicha(true), "icone");
        fechar.setAttribute("aria-label", "Fechar");
        titulo.append(nome, fechar);
        ficha.replaceChildren(titulo);
        campos = { marca, nome, ...modo().ficha(app.escolhida, ficha) };
      }
      campos.nome.textContent = campos.titulo();
      ficha.setAttribute("aria-label", campos.titulo());
      campos.atualizar();
    }

    // ---- Um campo por corrigir: nenhum resultado fica na tela
    const campoRuim = () => bancada.querySelector('[aria-invalid="true"]') !== null;
    const pedeCorrecao = () => contaCaixa.replaceChildren(criar("p", "dica", "Corrija o campo para ver a conta."));
    bancada.addEventListener("input", () => {
      if (!campoRuim()) return;
      numero.textContent = "";
      pedeCorrecao();
    });

    // ---- Selos, alvos e conta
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
          selo.clicar();
          app.mostrar();
        };
        if (b.textContent !== selo.texto) b.textContent = selo.texto;
        b.setAttribute("aria-pressed", String(Boolean(selo.ligado)));
        if (selos.children[n] !== b) selos.insertBefore(b, selos.children[n] || numero);
      });
    }
    app.mostrarAlvos = () => {
      const quais = modo().alvos?.() || [];
      for (const b of [...alvos.children]) if (!quais.some(({ id }) => id === b.dataset.id)) b.remove();
      quais.forEach(({ id, x, y, rotulo, setas, abrir }, n) => {
        let b = alvos.querySelector(`[data-id="${id}"]`);
        if (!b) {
          b = botao("", () => b.abrir(), "alvo");
          b.dataset.id = id;
          b.addEventListener("keydown", evento => {
            const passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[evento.key];
            if (passo && b.setas) {
              evento.preventDefault();
              evento.stopPropagation();
              b.setas(...passo);
            } else if ((evento.key === "Delete" || evento.key === "Backspace") && modo().apagar) {
              evento.preventDefault();
              evento.stopPropagation();
              modo().apagar(id);
              canvas.focus({ preventScroll: true });
            }
          });
        }
        b.setas = setas;
        b.abrir = abrir || (() => app.abrirFicha(id, true));
        if (alvos.children[n] !== b) alvos.insertBefore(b, alvos.children[n] || null);
        b.style.left = `${Math.min(app.largura - 8, Math.max(8, x))}px`;
        b.style.top = `${Math.min(app.altura - 8, Math.max(8, y))}px`;
        b.setAttribute("aria-label", rotulo);
      });
    };
    app.mexeuCamera = () => {
      app.mostrarAlvos();
      app.pedir();
    };
    let tiraAtual = null;
    function mostrarTira() {
      const nova = modo().tira?.() || null;
      if (tiraAtual !== nova) {
        tiraAtual = nova;
        tira.replaceChildren(...(nova ? [nova.caixa] : []));
        tira.hidden = !nova;
      }
      nova?.atualizar?.();
    }
    app.mostrarNumero = () => { numero.innerHTML = campoRuim() || modo().erro?.() ? "" : modo().numero(); };
    app.mostrar = () => {
      desdeAlvos = 1;
      for (const [id, b] of Object.entries(botoesModo)) b.setAttribute("aria-pressed", String(id === app.modo));
      exemplos.value = exemplo === null ? "" : String(exemplo);
      const extras = modo().barra?.() || null;
      if (doModo.firstElementChild !== extras) doModo.replaceChildren(...(extras ? [extras] : []));
      mostrarCaixas();
      const erro = modo().erro?.() || "";
      mostrarSelos(erro ? [] : modo().selos());
      mostrarFicha();
      mostrarTira();
      app.mostrarAlvos();
      app.mostrarNumero();
      const dito = erro ? "" : modo().frase?.() || "";
      dica.classList.toggle("ruim", Boolean(erro));
      dica.textContent = erro || modo().dica();
      if (frase.textContent !== dito) frase.textContent = dito;
      frase.hidden = !dito;
      dica.hidden = !frase.hidden || !dica.textContent;
      canvas.setAttribute("aria-label", modo().descricao());
      lista.replaceChildren(...modo().lista().map(texto => criar("li", "", texto)));
      clearTimeout(contaDepois);
      contaDepois = setTimeout(mostrarConta, 60);
      app.pedir();
    };
    // Os cartões que a pessoa abriu ou fechou continuam assim quando os números mudam.
    function mostrarConta() {
      if (campoRuim()) return pedeCorrecao();
      const erro = modo().erro?.();
      if (erro) return contaCaixa.replaceChildren(criar("p", "dica", erro));
      const nomeDe = cartao => cartao.querySelector("summary span").textContent;
      const antes = new Map([...contaCaixa.querySelectorAll("details")].map(cartao => [nomeDe(cartao), cartao.open]));
      const novo = criar("div");
      novo.append(...modo().conta());
      for (const cartao of novo.querySelectorAll("details")) if (antes.has(nomeDe(cartao))) cartao.open = antes.get(nomeDe(cartao));
      return contaCaixa.replaceChildren(...novo.childNodes);
    }
    app.mostrarConta = mostrarConta;

    Entrada.ligar({ app, modo, canvas, ficha, grupos, voltarNoTempo });

    // ---- Guardar e baixar
    function gravar() {
      if (!guardarSempre) return;
      try {
        localStorage.setItem(chave, JSON.stringify({ versao: 1, modo: app.modo, exemplo, estado: app.estado }));
      } catch {
        // Sem espaço ou sem permissão: a ferramenta funciona igual, só não lembra.
      }
    }
    function lerGuardado() {
      try {
        const dado = JSON.parse(localStorage.getItem(chave));
        const serve = dado?.versao === 1 && modos.some(([id]) => id === dado.modo) && modos.every(([id, , Modo]) => dado.estado?.[id] && Modo.serve(dado.estado[id]));
        return serve ? dado : null;
      } catch {
        return null;
      }
    }
    function baixarImagem() {
      const imagem = criar("canvas");
      imagem.width = app.largura * 2;
      imagem.height = app.altura * 2;
      const tela = imagem.getContext("2d");
      tela.scale(2, 2);
      pintar(tela, 0);
      // O fundo entra por baixo: o palco limpa a tela antes de pintar.
      tela.globalCompositeOperation = "destination-over";
      modo().imagem3d?.(tela, app.largura, app.altura);
      tela.fillStyle = D.FUNDO;
      tela.fillRect(0, 0, app.largura, app.altura);
      tela.globalCompositeOperation = "source-over";
      if (numero.textContent) D.letra(tela, numero.textContent, app.largura - 20, app.altura - 24, { cor: D.LARANJA, tamanho: 20, lado: "right", peso: 600 });
      imagem.toBlob(blob => Grafico.baixar(`${arquivo}.png`, blob));
      app.pedir();
    }
    const titulo = achar("#titulo-conta");
    const cabeca = criar("div", "cabeca-conta");
    titulo.replaceWith(cabeca);
    const acoes = criar("div");
    const csv = botao("Baixar CSV", () => {
      if (campoRuim() || modo().erro?.()) return app.avisar("Corrija os dados antes de baixar.");
      return Grafico.planilha(...modo().planilha());
    });
    acoes.append(csv, botao("Baixar imagem", baixarImagem));
    cabeca.append(titulo, acoes);

    // ---- Começo
    function medir() {
      const [w, h] = [palco.clientWidth, palco.clientHeight];
      if (!w || !h) return;
      app.largura = w;
      app.altura = h;
      const d = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
    }
    for (const [id, , Modo] of modos) app.estado[id] = Modo.inicial();
    for (const [id, , Modo] of modos) {
      feitos[id] = Modo.montar(app, () => app.estado[id]);
      feitos[id].mudou();
    }
    medir();
    const guardado = lerGuardado();
    if (guardado && guardado.exemplo !== 0) {
      app.estado = guardado.estado;
      for (const [id] of modos) feitos[id].mudou();
      if (Number.isInteger(guardado.exemplo) && Lista[guardado.exemplo]) app.abrirExemplo(guardado.exemplo);
      else {
        app.modo = guardado.modo;
        entrar();
      }
      guardarSempre = true;
    } else app.abrirExemplo(0);
    historico = Historico.criar({ modo: app.modo, estado: app.estado });
    app.mostrar();
    new ResizeObserver(() => {
      medir();
      app.mostrar();
    }).observe(palco);
    document.fonts?.ready.then(app.mostrar);
    addEventListener("movimento", () => setTimeout(app.mostrar)); // o aviso chega antes de MOVIMENTO existir
    return app;
  }
  return { montar, copia };
})();

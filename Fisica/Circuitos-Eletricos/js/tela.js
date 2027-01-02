// Junta a página: a bancada, as contas, as caixinhas, a ficha, os selos, a conta, o teclado e os arquivos.
(() => {
  const achar = seletor => document.querySelector(seletor);
  const { criar, botao } = Ficha;
  const bancada = achar(".bancada");
  const palco = achar(".palco");
  const barra = achar(".barra");
  const caixas = achar(".caixas");
  const selos = achar(".selos");
  const contaCaixa = achar("#conta");
  const GUARDADO = "fachinichem-circuitos";

  // ---- O que os outros arquivos enxergam da página
  const app = {
    desenho: Pecas.vazio(), vista: Vista.criar(), malha: null,
    caixa: null, escolhida: null, ficha: false, sobre: null, previa: null, acesos: null, cursor: { x: 5, y: 5, vivo: false, de: null },
    lida: Ligacoes.ler(Pecas.vazio()), saltos: new Map(),
    daId: id => app.desenho.pecas.find(peca => peca.id === id)
  };
  const { vista } = app;
  let historico = null;
  let exemplo = null; // número do exemplo aberto, enquanto não mudar
  let guardarSempre = false; // só grava no navegador depois que a pessoa muda algo
  let lendo = 0;
  let camposFicha = null;

  const canvas = criar("canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.setAttribute("aria-label", "Bancada. As setas movem a marca; Enter coloca o começo e o fim da peça escolhida, ou abre a ficha da peça sob a marca.");
  const g = canvas.getContext("2d");
  const recado = criar("p", "recado");
  recado.setAttribute("role", "status");
  const dica = criar("p", "dica-palco");
  const frase = criar("div", "frase-palco");
  frase.setAttribute("aria-live", "polite");
  const enquadrar = botao("Enquadrar", () => app.enquadrar(), "enquadrar");
  const ficha = criar("section", "ficha");
  ficha.hidden = true;
  const alvos = criar("div", "alvos");
  const lista = criar("ul", "so-leitor");
  lista.setAttribute("aria-label", "O que há na bancada");
  palco.replaceChildren(canvas, alvos, recado, frase, dica, enquadrar, ficha, lista);
  const tira = criar("div", "tira");
  tira.hidden = true;
  selos.before(tira);
  const numero = selos.querySelector(".numero");

  let esquecer = 0;
  app.avisar = texto => {
    recado.textContent = texto;
    clearTimeout(esquecer);
    esquecer = setTimeout(() => { recado.textContent = ""; }, 6000);
  };

  // ---- As contas do circuito
  let conjunto = null;
  const malha = MalhaTela.montar(app);

  // ---- Um quadro
  const ciclo = Ciclo.criar(palco, quadro);
  app.pedir = ciclo.pede;
  function quadro(dt, agora) {
    const d = Math.min(devicePixelRatio || 1, 2);
    g.setTransform(d, 0, 0, d, 0, 0);
    return pintar(g, dt, agora);
  }
  function pintar(tela, dt, agora, limpa = false) {
    tela.fillStyle = Desenho.FUNDO;
    tela.fillRect(0, 0, vista.largura, vista.altura);
    if (app.malha) {
      malha.desenhar(tela);
      return false;
    }
    Desenho.grade(tela, vista);
    const continua = conjunto.desenhar(tela, dt, agora);
    if (!limpa) {
      Circuito.previa(tela, app);
      Circuito.cursor(tela, app);
    }
    return Boolean(continua);
  }

  // ---- Mudar o desenho
  // guardar = false durante um arraste: não entra no desfazer.
  app.trocar = (desenho, { guardar = true } = {}) => {
    app.desenho = desenho;
    app.lida = Ligacoes.ler(desenho);
    app.saltos = Ligacoes.cruzamentos(desenho.pecas);
    if (!app.daId(app.escolhida)) {
      app.escolhida = null;
      app.ficha = false;
    }
    if (guardar && historico.guardar(desenho)) {
      exemplo = null;
      guardarSempre = true;
      gravar();
    }
    lerDeNovo();
  };
  function lerDeNovo() {
    conjunto.ler();
    // A conta antiga some na hora; a nova vem depois de 250 ms sem mudanças.
    contaCaixa.style.minHeight = `${contaCaixa.offsetHeight}px`;
    contaCaixa.replaceChildren(criar("p", "dica", "Lendo o circuito…"));
    clearTimeout(lendo);
    lendo = setTimeout(reconhecer, 250);
    app.mostrar();
  }
  function reconhecer() {
    if (!app.malha) conjunto.reconhecer();
    app.mostrarConta();
    app.mostrar();
  }
  app.trocarPeca = (id, mudanca) => app.trocar({ ...app.desenho, pecas: app.desenho.pecas.map(peca => (peca.id === id ? { ...peca, ...mudanca } : peca)) });

  // "" se a peça serve; senão, o motivo.
  app.serve = peca => {
    if (!Pecas.cabe(peca)) return peca.tipo === "fio" ? "O fio precisa de pelo menos um quadrado." : "Arraste pelo menos dois quadrados.";
    if (app.desenho.pecas.length >= Ligacoes.PECAS) return `A bancada aceita até ${Ligacoes.PECAS} peças. Apague uma para colocar outra.`;
    if (app.desenho.pecas.some(outra => (Pecas.naPonta(outra, peca.x1, peca.y1) && Pecas.naPonta(outra, peca.x2, peca.y2)))) return "Já há uma peça entre esses dois pontos. Para ligar em paralelo, use outros pontos e fios.";
    return "";
  };
  app.colocar = ({ tipo, x1, y1, x2, y2 }) => {
    const motivo = app.serve({ tipo, x1, y1, x2, y2 });
    if (motivo) return app.avisar(motivo);
    const peca = Pecas.nova(app.desenho, tipo, x1, y1, x2, y2);
    const desenho = { ...app.desenho, pecas: [...app.desenho.pecas, peca] };
    const { nos } = Ligacoes.ler(desenho);
    if (nos > Ligacoes.NOS) return app.avisar(`A bancada aceita até ${Ligacoes.NOS} nós.`);
    app.escolhida = peca.id;
    app.ficha = false;
    app.trocar(desenho);
    return undefined;
  };
  // Outra peça no mesmo lugar, com as mesmas ligações.
  app.trocarTipo = (id, tipo) => {
    const antes = app.daId(id);
    const nova = Pecas.trocarTipo(app.desenho, antes, tipo);
    if (!Pecas.cabe(nova)) return app.avisar("Não cabe aqui: a peça precisa de pelo menos dois quadrados. Estique o fio antes.");
    app.escolhida = id;
    app.ficha = false;
    app.trocar({ ...app.desenho, pecas: app.desenho.pecas.map(peca => (peca.id === id ? nova : peca)) });
    return app.avisar(`${Pecas.tituloDe(antes)} virou ${Pecas.tituloDe(nova)}.`);
  };
  app.porTerminal = (nome, x, y) => {
    const outro = nome === "A" ? "B" : "A";
    const desenho = { ...app.desenho, [nome]: { x, y } };
    // No lugar do outro terminal, eles trocam.
    if (desenho[outro]?.x === x && desenho[outro]?.y === y) desenho[outro] = app.desenho[nome];
    app.trocar(desenho);
  };
  app.apagar = id => {
    app.trocar({ ...app.desenho, pecas: app.desenho.pecas.filter(peca => peca.id !== id) });
    if (!app.caixa) canvas.focus({ preventScroll: true });
  };
  app.girar = id => {
    const peca = app.daId(id);
    app.trocarPeca(id, Pecas.girar(app.desenho, peca));
  };
  app.copiar = id => {
    if (app.desenho.pecas.length >= Ligacoes.PECAS) return app.avisar(`A bancada aceita até ${Ligacoes.PECAS} peças.`);
    const copia = Pecas.copiar(app.desenho, app.daId(id));
    app.escolhida = copia.id;
    app.trocar({ ...app.desenho, pecas: [...app.desenho.pecas, copia] });
    return undefined;
  };

  // ---- Escolher e abrir a ficha
  app.abrirFicha = (id, focar = false) => {
    app.escolhida = id;
    app.ficha = true;
    recado.textContent = "";
    app.mostrar();
    if (focar) (ficha.querySelector("input, .cheio") || ficha.querySelector("button")).focus();
  };
  app.fecharFicha = (focar = false) => {
    const id = app.escolhida;
    app.ficha = false;
    app.mostrar();
    if (focar) (alvos.querySelector(`[data-id="${id}"]`) || canvas).focus({ preventScroll: true });
  };
  app.soltarEscolha = () => {
    app.escolhida = null;
    app.ficha = false;
    app.mostrar();
  };
  app.leituras = peca => conjunto.leituras(peca);
  app.botoesDaFicha = peca => conjunto.botoes(peca);
  app.largarPalco = () => conjunto.largarPalco();
  app.noTempo = () => conjunto.noTempo();
  function mostrarFicha() {
    const peca = app.daId(app.escolhida);
    ficha.hidden = !app.ficha || !peca || app.soOlhar();
    if (ficha.hidden) {
      camposFicha = null;
      if (!campoRuim()) return;
      ficha.replaceChildren();
      app.mostrarNumero();
      app.mostrarConta();
      return;
    }
    if (camposFicha?.id !== peca.id || camposFicha.tipo !== peca.tipo || camposFicha.noTempo !== app.noTempo()) camposFicha = FichaPeca.montar(app, ficha, peca);
    camposFicha.atualizar();
    posicionarFicha();
  }
  function posicionarFicha() {
    const peca = app.daId(app.escolhida);
    if (ficha.hidden || !peca) return;
    const pontas = Circuito.naTela(app, peca);
    const { c } = Circuito.centro(app, peca);
    const outros = app.desenho.pecas.filter(outra => outra !== peca).flatMap(outra => [...Circuito.naTela(app, outra), Circuito.centro(app, outra).c]);
    const entre = [0.25, 0.5, 0.75].map(t => pontas[0].map((valor, k) => valor + (pontas[1][k] - valor) * t));
    Ficha.posicionar(ficha, palco, ...c, 26, [c, ...pontas, ...entre], outros);
    if (estreito()) abrirEspaco(c[1]);
  }
  // No celular a ficha ocupa a base: o desenho sobe até a peça aparecer.
  function abrirEspaco(y) {
    const livre = vista.altura - ficha.offsetHeight - 20;
    if (y > livre - 24) {
      vista.oy -= y - Math.max(40, livre / 2);
      mostrarAlvos();
    } else if (y < 24) {
      vista.oy += 40 - y;
      mostrarAlvos();
    }
  }
  const estreito = () => palco.clientWidth < 620;
  app.soOlhar = () => Boolean(app.malha) || conjunto.soOlhar();

  // ---- Vista
  function mudouVista() {
    posicionarFicha();
    mostrarAlvos();
    app.pedir();
  }
  app.mudouVista = mudouVista;
  function enquadrarTudo() {
    if (app.malha) {
      const { a, b, tipo } = app.malha;
      const pontos = [a, b].filter(Boolean).map(no => MalhaTela.lugar(tipo, no));
      const meio = [0, 1].map(k => pontos.reduce((soma, p) => soma + p[k], 0) / pontos.length);
      vista.enquadrar({ x0: meio[0] - 5, x1: meio[0] + 5, y0: meio[1] - 4, y1: meio[1] + 4 });
      return;
    }
    const caixa = conjunto.limites() || Pecas.limites(app.desenho);
    if (caixa) app.enquadrarCaixa(caixa);
    else Object.assign(vista, { px: 40, ox: 24, oy: 20 });
  }
  app.enquadrar = () => {
    enquadrarTudo();
    mudouVista();
  };
  app.enquadrarCaixa = caixa => {
    if (estreito()) {
      // Com a corrente, lugar para as leituras dos lados.
      const [esquerda, direita] = !conjunto.vivo() ? [30, 30] : caixa.x1 - caixa.x0 > 16 ? [60, 24] : [54, 62];
      vista.enquadrar(caixa, { esquerda, direita, topo: 46, base: 100 });
    }
    // Folga embaixo para a frase, e à direita quando sobra lugar.
    else vista.enquadrar(caixa, { esquerda: 60, direita: 60, topo: 48, base: 128 });
    mudouVista();
  };
  function medir() {
    const [largura, altura] = [palco.clientWidth, palco.clientHeight];
    if (!largura || !altura) return false;
    const mudou = vista.largura !== largura || vista.altura !== altura;
    vista.largura = largura;
    vista.altura = altura;
    const d = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(largura * d);
    canvas.height = Math.round(altura * d);
    return mudou;
  }

  // ---- Barra
  const camposLetras = criar("div", "campos-letras");
  const daConta = criar("div", "da-conta");
  const exemplos = criar("select");
  exemplos.setAttribute("aria-label", "Exemplos");
  exemplos.add(new Option("Exemplos", ""));
  Exemplos.forEach(({ nome }, n) => exemplos.add(new Option(`Exemplos: ${nome[0].toLowerCase()}${nome.slice(1)}`.replace("rLC", "RLC"), n)));
  exemplos.addEventListener("change", () => { if (exemplos.value !== "") abrirExemplo(Number(exemplos.value)); });
  barra.replaceChildren(exemplos, camposLetras, daConta);

  // Com uma fonte, as contas são com números: o valor de cada letra que aparece no desenho.
  let letrasNaBarra = "";
  function mostrarLetras() {
    const usadas = !conjunto.vivo() || app.malha ? [] : ["R", "C", "L"].filter(letra => app.desenho.pecas.some(peca => peca.valor?.letra === letra));
    const chave = usadas.join("");
    if (chave === letrasNaBarra) {
      if (chave && !camposLetras.contains(document.activeElement)) for (const campo of camposLetras.campos) campo.atualizar(Valores.novo(app.desenho.letras[campo.letra]));
      return;
    }
    letrasNaBarra = chave;
    camposLetras.campos = usadas.map(letra => {
      const campo = Ficha.deNumero({
        rotulo: `${letra} =`, base: Valores.UNIDADE[letra], valor: app.desenho.letras[letra],
        unidades: { R: [["Ω", 1], ["kΩ", 1e3], ["MΩ", 1e6]], C: [["pF", 1e-12], ["nF", 1e-9], ["µF", 1e-6], ["mF", 1e-3]], L: [["µH", 1e-6], ["mH", 1e-3], ["H", 1]] }[letra],
        menor: Valores.FAIXA[letra][0], maior: Valores.FAIXA[letra][1], faixa: Valores.FAIXA[letra][2],
        aoMudar: valor => app.trocar({ ...app.desenho, letras: { ...app.desenho.letras, [letra]: valor } })
      });
      const { atualizar } = campo;
      return { ...campo, letra, atualizar: valor => atualizar(Number(valor.n)) };
    });
    camposLetras.replaceChildren(...camposLetras.campos.map(campo => campo.caixa));
  }

  // ---- Caixinhas
  const EXTRAS = {
    desfazer: '<path d="M9 5v6h6M9 11a9 9 0 1 1 1 9"/>', refazer: '<path d="M25 5v6h-6M25 11a9 9 0 1 0-1 9"/>',
    apagar: '<path d="M7 17l11-11 8 8-7 7h-8zM13 11l8 8M11 21h16"/>', limpar: '<path d="M10 6l14 14M24 6L10 20"/>'
  };
  const GRUPOS = [
    ["Colocar", Object.entries(Pecas.TIPOS).map(([tipo, { nome, tecla }]) => [tipo, nome, tecla])],
    ["Terminais", [["terminalA", "Terminal A", "1"], ["terminalB", "Terminal B", "2"]]],
    ["Editar", [["desfazer", "Desfazer", "Ctrl+Z"], ["refazer", "Refazer", "Ctrl+Y"], ["apagar", "Apagar peças", "X"], ["limpar", "Limpar tudo", ""]]]
  ];
  const DICAS = { terminalA: "Clique no ponto do terminal A.", terminalB: "Clique no ponto do terminal B.", apagar: "Clique em uma peça, ou arraste por cima de várias, para apagar." };
  const caixinhas = {};
  function figura(chave) {
    if (EXTRAS[chave]) return EXTRAS[chave];
    if (chave.startsWith("terminal")) return `<circle cx="17" cy="13" r="8.5"/><text x="17" y="17" text-anchor="middle" font-size="11" font-weight="600" fill="currentColor" stroke="none">${chave.at(-1)}</text>`;
    const traços = Simbolos[chave === "chave" ? "chaveAberta" : chave];
    return `<g transform="translate(17 13) scale(${chave === "semFim" ? 0.62 : 0.56})">${traços.map(({ d, cheio, grosso }) => `<path d="${d}" stroke-width="${grosso ? 6 : 3.4}"${cheio ? ' fill="currentColor" stroke="none"' : ""}/>`).join("")}</g>`;
  }
  for (const [grupo, itens] of GRUPOS) {
    caixas.append(criar("h3", "", grupo));
    for (const [chave, nome, tecla] of itens) {
      const b = criar("button", "caixa");
      b.type = "button";
      b.title = tecla ? `${nome} (${tecla})` : nome;
      b.setAttribute("aria-label", nome);
      if (tecla.length === 1) b.setAttribute("aria-keyshortcuts", tecla);
      b.innerHTML = `<svg viewBox="0 0 34 26" aria-hidden="true">${figura(chave)}</svg>`;
      b.addEventListener("click", () => usarCaixa(chave));
      caixinhas[chave] = b;
      caixas.append(b);
    }
  }
  function usarCaixa(chave) {
    if (chave === "desfazer" || chave === "refazer") return voltarNoTempo(chave);
    if (app.malha) sairDaMalha();
    if (conjunto.soOlhar()) conjunto.largarPalco();
    if (chave === "limpar") {
      if (app.desenho.pecas.length || app.desenho.A || app.desenho.B) app.trocar({ ...Pecas.vazio(), letras: app.desenho.letras });
      return app.avisar("Bancada limpa. Desfazer traz o circuito de volta.");
    }
    app.caixa = app.caixa === chave ? null : chave;
    app.cursor.de = null;
    app.ficha = false;
    app.escolhida = null;
    if (app.caixa && DICAS[chave]) app.avisar(DICAS[chave]);
    else recado.textContent = "";
    return app.mostrar();
  }
  function mostrarCaixas() {
    for (const [chave, b] of Object.entries(caixinhas)) if (!["desfazer", "refazer", "limpar"].includes(chave)) b.setAttribute("aria-pressed", String(app.caixa === chave));
    caixinhas.desfazer.disabled = !historico.podeDesfazer || Boolean(app.malha);
    caixinhas.refazer.disabled = !historico.podeRefazer || Boolean(app.malha);
    caixinhas.limpar.disabled = !app.desenho.pecas.length && !app.desenho.A && !app.desenho.B;
  }
  function voltarNoTempo(chave) {
    if (app.malha) return;
    const desenho = chave === "desfazer" ? historico.desfazer() : historico.refazer();
    if (!desenho) return;
    exemplo = null;
    // Em outro circuito, o mesmo código pode ser de uma peça diferente: a ficha dela não serve mais.
    const antes = app.daId(app.escolhida);
    if (antes && desenho.pecas.find(({ id }) => id === antes.id)?.tipo !== antes.tipo) {
      app.escolhida = null;
      app.ficha = false;
    }
    app.trocar(desenho, { guardar: false });
    gravar();
  }

  // ---- Exemplos e malha
  function abrirExemplo(n) {
    const { malha: tipo, desenho, selo, escolhida } = Exemplos[n];
    conjunto.fecharTudo();
    app.caixa = null;
    app.escolhida = null;
    app.ficha = false;
    camposFicha = null;
    exemplo = n;
    recado.textContent = "";
    if (tipo) {
      app.malha = MalhaTela.nova(tipo);
      malha.calcular();
      app.mudouMalha();
      enquadrarTudo();
      mudouVista();
      return;
    }
    app.malha = null;
    conjunto.preparar(Exemplos[n]);
    const novo = { ...Pecas.vazio(), ...desenho, pecas: Pecas.numerar(desenho.pecas) };
    historico.guardar(novo);
    guardarSempre = true;
    app.trocar(novo, { guardar: false });
    gravar();
    clearTimeout(lendo);
    conjunto.reconhecer();
    if (escolhida !== undefined && !estreito()) {
      app.escolhida = novo.pecas[escolhida].id;
      app.ficha = true;
      Object.assign(vista, { px: 40, ox: 24, oy: 20 });
    } else enquadrarTudo();
    if (selo === "simetrico" || selo === "infinito" || selo === "ponte") conjunto.ligar(selo);
    app.mostrarConta();
    app.mostrar();
  }
  app.mudouMalha = () => {
    app.mostrarConta();
    app.mostrar();
  };
  app.clicarNaMalha = (x, y) => malha.escolher(malha.sob(x, y));
  app.passou = (x, y) => {
    if (!app.malha) return;
    const novo = x === null ? null : malha.sob(x, y);
    if (JSON.stringify(novo) !== JSON.stringify(app.malha.sobre)) {
      app.malha.sobre = novo;
      app.pedir();
    }
  };
  function sairDaMalha() {
    app.malha = null;
    exemplo = null;
    enquadrarTudo();
    lerDeNovo();
  }

  // ---- Mostrar tudo
  app.mostrar = () => {
    exemplos.value = exemplo === null ? "" : String(exemplo);
    mostrarLetras();
    const extras = app.malha ? null : conjunto.barra();
    if (daConta.firstElementChild !== (extras || null)) daConta.replaceChildren(...(extras ? [extras] : []));
    mostrarCaixas();
    mostrarSelos(app.malha ? malha.selos() : conjunto.selos());
    app.mostrarNumero();
    mostrarTira(app.malha ? null : conjunto.tira());
    mostrarTextos();
    mostrarAlvos();
    mostrarFicha();
    app.pedir();
  };
  // Com um campo por corrigir, nenhum resultado fica na tela.
  const campoRuim = () => bancada.querySelector('[aria-invalid="true"]') !== null;
  bancada.addEventListener("input", () => {
    if (!campoRuim()) return;
    numero.textContent = "";
    contaCaixa.replaceChildren(criar("p", "dica", "Corrija o campo para ver a conta."));
  });
  app.mostrarNumero = () => {
    numero.innerHTML = campoRuim() ? "" : app.malha ? malha.numero() : conjunto.numero();
    if (!ficha.hidden) camposFicha?.atualizar();
  };
  // Quando muda só uma escolha da conta, e não o desenho.
  app.reler = lerDeNovo;
  // Os selos que continuam são os mesmos botões, para o foco do teclado não se perder.
  const botoesSelo = new Map();
  function mostrarSelos(novos) {
    for (const [id, b] of botoesSelo) {
      if (novos.some(selo => selo.id === id)) continue;
      b.remove();
      botoesSelo.delete(id);
    }
    novos.forEach((selo, n) => {
      if (!botoesSelo.has(selo.id)) botoesSelo.set(selo.id, botao("", () => botoesSelo.get(selo.id).clicar(), "selo"));
      const b = botoesSelo.get(selo.id);
      b.clicar = selo.clicar;
      if (b.textContent !== selo.texto) b.textContent = selo.texto;
      b.setAttribute("aria-pressed", String(selo.ligado));
      if (selos.children[n] !== b) selos.insertBefore(b, selos.children[n] || numero);
    });
  }
  const dicaDaCaixa = () => (Pecas.TIPOS[app.caixa] && app.desenho.pecas.length ? `Arraste de um ponto a outro, ou clique em uma peça para trocá-la por ${Pecas.comArtigo(app.caixa)}.` : "");
  let tiraAtual = null;
  function mostrarTira(nova) {
    if (tiraAtual !== (nova || null)) {
      tiraAtual = nova || null;
      tira.replaceChildren(...(nova ? [nova.caixa] : []));
      tira.hidden = !nova;
    }
    nova?.atualizar();
  }
  function mostrarTextos() {
    const erro = app.malha ? "" : conjunto.erro();
    const dito = app.malha ? null : conjunto.frase();
    dica.classList.toggle("ruim", Boolean(erro) && app.desenho.pecas.length > 0);
    dica.textContent = erro || (app.malha ? malha.dica() : dicaDaCaixa() || conjunto.dica() || "Escolha uma caixinha e arraste de um ponto a outro da grade.");
    frase.hidden = !dito || Boolean(erro);
    dica.hidden = !frase.hidden && estreito();
    if (dito && !erro) {
      frase.replaceChildren(criar("p", "", dito.texto), ...(dito.destaque ? [criar("p", "destaque", dito.destaque)] : []));
      // À direita do desenho, se couber; senão, embaixo.
      const caixa = conjunto.limites() || Pecas.limites(app.desenho);
      const direita = caixa ? vista.paraTela(caixa.x1, 0)[0] : 0;
      frase.classList.toggle("ao-lado", vista.largura - direita > 350);
      if (!frase.classList.contains("ao-lado")) dica.hidden = true;
    }
  }
  app.mostrarConta = () => {
    contaCaixa.replaceChildren();
    if (campoRuim()) return contaCaixa.append(criar("p", "dica", "Corrija o campo para ver a conta."));
    if (app.malha) malha.conta(contaCaixa);
    else conjunto.conta(contaCaixa);
    if (!contaCaixa.childNodes.length) contaCaixa.append(criar("p", "dica", app.desenho.pecas.length ? "Nada para calcular ainda." : "A conta aparece aqui quando houver um circuito."));
    contaCaixa.style.minHeight = "";
    return undefined;
  };
  app.verPalco = () => palco.scrollIntoView({ block: "nearest", behavior: Ciclo.parado() ? "auto" : "smooth" });
  app.mostrarCartao = id => {
    const quadroDaConta = document.getElementById(id);
    if (!quadroDaConta) return;
    quadroDaConta.open = true;
    quadroDaConta.scrollIntoView({ block: "center", behavior: Ciclo.parado() ? "auto" : "smooth" });
    quadroDaConta.querySelector("summary").focus({ preventScroll: true });
  };

  // Um botão invisível sobre cada peça, para o Tab passar por elas, e a lista para leitores de tela.
  function mostrarAlvos() {
    const pecas = app.soOlhar() ? [] : app.desenho.pecas;
    for (const b of [...alvos.children]) if (!pecas.some(peca => peca.id === b.dataset.id)) b.remove();
    pecas.forEach((peca, n) => {
      let b = alvos.querySelector(`[data-id="${peca.id}"]`);
      if (!b) {
        b = botao("", () => app.abrirFicha(peca.id, true), "alvo");
        b.dataset.id = peca.id;
        b.addEventListener("keydown", moverComSetas);
      }
      if (alvos.children[n] !== b) alvos.insertBefore(b, alvos.children[n] || null);
      const { c } = Circuito.centro(app, peca);
      b.style.left = `${c[0]}px`;
      b.style.top = `${c[1]}px`;
      b.setAttribute("aria-label", descrever(peca));
    });
    const linhas = app.malha ? [malha.dica()] : [...app.desenho.pecas.map(descrever), ...["A", "B"].filter(nome => app.desenho[nome]).map(nome => `Terminal ${nome} em (${app.desenho[nome].x}; ${app.desenho[nome].y})`)];
    lista.replaceChildren(...linhas.map(texto => criar("li", "", texto)));
  }
  const descrever = peca => {
    const valor = Circuito.valorEscrito(peca);
    const estado = peca.tipo === "chave" ? (peca.fechada ? ", fechada" : ", aberta") : "";
    return `${Pecas.tituloDe(peca)}${valor ? `, ${valor}` : ""}${estado}, de (${peca.x1}; ${peca.y1}) a (${peca.x2}; ${peca.y2})`;
  };

  // ---- Guardar, abrir, salvar
  function gravar() {
    if (!guardarSempre) return;
    try {
      localStorage.setItem(GUARDADO, JSON.stringify({ exemplo, ...app.desenho }));
    } catch {
      // Sem espaço ou sem permissão: a ferramenta funciona igual, só não lembra do desenho.
    }
  }
  function lerGuardado() {
    try {
      const dado = JSON.parse(localStorage.getItem(GUARDADO));
      if (!dado) return null;
      const { desenho } = Pecas.conferir(dado);
      return desenho?.pecas.length ? { desenho, exemplo: dado.exemplo } : null;
    } catch {
      return null;
    }
  }
  Arquivos.montar(app, {
    titulo: achar("#titulo-conta"),
    pintar: tela => pintar(tela, 0, performance.now(), true),
    resultado: () => numero.textContent.replace(/([RCL])(AB|eq)(?= )/, "$1($2)"),
    aoAbrir(desenho) {
      if (app.malha) sairDaMalha();
      conjunto.preparar({ desenho });
      app.trocar(desenho);
      enquadrarTudo();
      mudouVista();
    }
  });

  // ---- Começo
  conjunto = Conjunto.montar(app);
  const moverComSetas = Teclado.ligar(app, { canvas, ficha, recado, malha, conjunto, atalhos: GRUPOS.flatMap(([, itens]) => itens), usarCaixa, voltarNoTempo });
  Gestos.ligar(app, canvas);
  medir();
  const guardado = lerGuardado();
  historico = Historico.criar(guardado?.desenho || Pecas.vazio());
  if (guardado && !(Exemplos[guardado.exemplo] && guardado.exemplo === 0)) {
    guardarSempre = true;
    app.trocar(guardado.desenho, { guardar: false });
    enquadrarTudo();
    mudouVista();
    if (Number.isInteger(guardado.exemplo) && Exemplos[guardado.exemplo]) abrirExemplo(guardado.exemplo);
  } else {
    abrirExemplo(0);
    historico = Historico.criar(app.desenho);
    guardarSempre = false;
    app.mostrar();
  }
  new ResizeObserver(() => {
    if (!medir()) return app.pedir();
    if (estreito() || vista.largura < 900) enquadrarTudo();
    app.mostrar();
    return mudouVista();
  }).observe(palco);
  document.fonts?.ready.then(app.pedir);
  addEventListener("movimento", () => app.mostrar());
})();

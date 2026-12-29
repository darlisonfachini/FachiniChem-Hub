// A tela. Só este arquivo e o mapa.js mexem na página.
const FRASES = {
  formato: "Formato não reconhecido. A página abre .dx, .jdx, .zip e pasta Bruker.",
  corrompido: "O arquivo está incompleto ou corrompido.",
  zip: "Este .zip usa uma compactação que a página não abre.",
  "sem-dados": "Não há espectro de RMN processado nem FID 2D para abrir aqui.",
  "sem-escala": "Falta a informação para calcular a escala em ppm.",
  nucleo: "O arquivo não diz quais são os núcleos.",
  nus: "É um FID com amostragem não uniforme (NUS). Processe no TopSpin e abra de novo: o espectro pronto abre.",
  modo: "Este FID foi adquirido em um modo que a página não processa. Abra o espectro já processado.",
  fid: "FID deste equipamento não abre. Exporte o espectro já processado em .jdx.",
  pseudo: "É um pseudo-2D (DOSY, T1 ou T2), sem núcleo na segunda dimensão. A página não abre.",
  pasta: "Para pastas, use o botão Abrir pasta Bruker ou um .zip.",
  so1d: "Aqui só há espectros 1D. Abra também um 2D: o 1D aparece ao redor do mapa.",
};
const frase = (motivo) => FRASES[motivo] ?? FRASES.corrompido;

(() => {
  const $ = (id) => document.getElementById(id);
  const MUITOS = 8; // acima disto, a pessoa escolhe o que abrir
  const NIVEL = [0.2, 60]; // % do maior sinal, nas pontas do controle
  const CORES = [
    { escuro: ["#ff9b71", "#ffd84d"], claro: ["#c2410c", "#8a6d00"] },
    { escuro: ["#6fb7ff", "#c9a2ff"], claro: ["#1d5fbf", "#7a3fc4"] },
    { escuro: ["#7ed99a", "#ff9ec4"], claro: ["#1c7a3d", "#b8327a"] },
    { escuro: ["#5fd6c0", "#f2f0a0"], claro: ["#0f766e", "#7a7400"] },
    { escuro: ["#ff8f9c", "#a8c7ff"], claro: ["#b42318", "#3b5bb5"] },
  ];
  const PREFERIDA = { HMBC: 1, COSY: 2, TOCSY: 3, NOESY: 4, ROESY: 4 };

  let abertos = []; // {id, e, cor, visivel, base, curvas, lista, chDois, original}
  let ums = []; // espectros 1D
  let ativo = null;
  let familia = null;
  let escolhida = null; // correlação
  let anterior = null; // {aberto, lista}, para desfazer
  let proximo = 1;
  let vez = 0;
  const tracos = { cima: {}, lado: {} }; // escolha de cada família

  // Vem do Hub. Sem a pasta dele, o botão não aparece. A Busca e o Verificador ficam de fora porque a lista do
  // 2D é incompleta: o HSQC, por exemplo, não mostra os carbonos sem H.
  const levar = window.AbrirCom?.montar($("abrir-com"), "Visualizador de RMN 2D", ["Solventes e impurezas", "Conversor de RMN"]);

  const mapa = Mapa.criar($("mapa"), {
    aoLer: mostrarLeitura,
    aoEscolher: (id) => escolher(id, true),
    aoClicar: marcarEm,
  });
  mapa.modo("zoom");

  const criar = (nome, campos = {}, ...filhos) => {
    const el = Object.assign(document.createElement(nome), campos);
    el.append(...filhos);
    return el;
  };
  const familiaDe = (e) => `${e.f2.nuc}|${e.f1.nuc}`;
  const daFamilia = () => abertos.filter((a) => familiaDe(a.e) === familia);
  const nomes = (chave) => chave.split("|").map((n) => (n === "J" ? "J" : Nucleo.mostrar(n))).join("–");

  function mensagem(texto, erro = false) {
    $("mensagem").textContent = texto;
    $("mensagem").classList.toggle("erro", erro);
  }

  // --- Abrir ---
  const respirar = () => new Promise((ok) => setTimeout(ok, 30)); // deixa a mensagem aparecer

  async function abrir(ler) {
    const minha = ++vez;
    mensagem("Lendo…");
    $("falhas").hidden = true;
    $("escolha").hidden = true;
    await respirar();
    try {
      const arquivos = await ler();
      const { itens, falhas } = await Leitura.examinar(arquivos);
      if (minha !== vez) return;
      const dois = itens.filter((i) => i.dim === 2);
      const outros = itens.filter((i) => i.dim === 1);
      if (dois.length > MUITOS) {
        mostrarEscolha(dois, outros);
        mensagem(`${dois.length} espectros 2D encontrados. Escolha quais abrir.`);
        mostrarFalhas(falhas);
        return;
      }
      await carregar(dois, outros, falhas, minha);
    } catch (erro) {
      if (minha === vez) mensagem(frase(Leitura.motivoDe(erro)), true);
    }
  }

  async function carregar(dois, outros, falhas, minha) {
    const novos = [];
    if (!abertos.length && outros.length) ums = []; // os 1D de antes podem ser de outra amostra
    for (const item of [...dois, ...outros]) {
      mensagem(`Abrindo ${item.titulo || item.id}…`);
      await respirar();
      if (minha !== vez) return;
      try {
        const e = item.abrir();
        if (e.dim === 1) incluirUm(e);
        else novos.push(incluir(e));
      } catch (erro) {
        falhas.push({ id: item.id, motivo: Leitura.motivoDe(erro) });
      }
    }
    mostrarFalhas(falhas);
    if (novos.length) {
      // Começa pelos núcleos com mais espectros, que são os que se comparam.
      const quantos = (a) => novos.filter((b) => familiaDe(b.e) === familiaDe(a.e)).length;
      ativar(novos.reduce((x, a) => (quantos(a) > quantos(x) ? a : x)), true);
      mensagem(novos.length === 1 ? `${novos[0].e.nome} aberto.` : `${novos.length} espectros abertos.`);
    } else if (abertos.length && !falhas.length) {
      mostrarTudo(true);
      mensagem("Espectro 1D aberto: ele aparece ao redor do mapa.");
    } else if (falhas.length) {
      mensagem(falhas.length === 1 ? frase(falhas[0].motivo) : "Nada pôde ser aberto. Veja o motivo de cada um.", true);
      if (falhas.length === 1) $("falhas").hidden = true;
    } else {
      mensagem(frase(ums.length ? "so1d" : "sem-dados"), true);
    }
  }

  function mostrarFalhas(falhas) {
    $("falhas").hidden = !falhas.length;
    $("falhas").replaceChildren(...falhas.map(({ id, motivo }) => criar("li", {}, `${id}: ${frase(motivo)}`)));
  }

  function mostrarEscolha(dois, outros) {
    $("escolha").hidden = false;
    let comUns = false; // os 1D entram com o primeiro 2D
    $("itens").replaceChildren(...dois.map((item) => {
      const botao = criar("button", { type: "button", textContent: item.id });
      botao.addEventListener("click", async () => {
        botao.disabled = true;
        await carregar([item], comUns ? [] : outros.slice(0, MUITOS), [], ++vez);
        comUns = true;
      });
      return criar("li", {}, botao, criar("span", { textContent: item.titulo }));
    }));
  }

  function incluirUm(e) {
    if (!e.f2.nuc) return;
    ums = ums.filter((u) => u.origem !== e.origem || u.f2.nuc !== e.f2.nuc);
    ums.push({ ...e, chave: `um${proximo++}`, original: e.f2.ini });
  }

  function incluir(e) {
    const usadas = new Set(abertos.map((a) => a.cor));
    const cor = [CORES[PREFERIDA[e.nome] ?? 0], ...CORES].find((c) => !usadas.has(c)) ?? CORES[abertos.length % CORES.length];
    // No NOESY e no ROESY, a diagonal é muito mais forte que as correlações.
    const minimo = /^(NO|RO)ESY$/.test(e.nome) ? 1 : 3;
    const base = Math.min(NIVEL[1], Math.max(minimo, 100 * 8 * e.ruido / e.maior));
    const aberto = { id: proximo++, e, cor, visivel: true, base, curvas: null, lista: [], chDois: null, original: [e.f2.ini, e.f1.ini] };
    abertos.push(aberto);
    return aberto;
  }

  // --- Mostrar ---
  function ativar(aberto, novoConjunto = false) {
    ativo = aberto;
    ativo.visivel = true;
    escolhida = null;
    const mudou = familia !== familiaDe(aberto.e);
    familia = familiaDe(aberto.e);
    modoMarcar(false);
    mostrarTudo(novoConjunto || mudou);
  }

  // recomecar: a vista volta ao espectro inteiro.
  function mostrarTudo(recomecar = false) {
    const vazio = !abertos.length;
    for (const id of ["abertos", "quadro", "correlacoes", "pronto", "ajustes"]) $(id).hidden = vazio;
    if (vazio) {
      mapa.mostrar(null);
      return;
    }
    mostrarFichas();
    mostrarTracos();
    desenhar(!recomecar);
    mostrarNivel();
    mostrarLista();
    mostrarAjustes();
  }

  function mostrarFichas() {
    const familias = [...new Set(abertos.map((a) => familiaDe(a.e)))];
    $("familias").hidden = familias.length < 2;
    $("familias").replaceChildren(...familias.map((f) => {
      const botao = criar("button", { type: "button", textContent: nomes(f) });
      botao.setAttribute("aria-pressed", f === familia);
      botao.addEventListener("click", () => {
        if (f !== familia) ativar(abertos.find((a) => familiaDe(a.e) === f));
      });
      return botao;
    }));
    $("fichas").replaceChildren(...daFamilia().map((a) => {
      const caixa = criar("input", { type: "checkbox", checked: a.visivel });
      caixa.setAttribute("aria-label", `Mostrar ${a.e.nome} no mapa`);
      caixa.addEventListener("change", () => {
        a.visivel = caixa.checked;
        desenhar(true);
      });
      const amostras = a.cor.escuro.slice(0, curvasDe(a).menos.some((nivel) => nivel.length) ? 2 : 1).map((c) => {
        const i = criar("i");
        i.style.background = c;
        return i;
      });
      const nome = criar("button", { type: "button", className: "nome" }, ...amostras, a.e.nome,
        criar("small", { textContent: rotuloCurto(a.e) }));
      nome.setAttribute("aria-pressed", a === ativo);
      nome.addEventListener("click", () => ativar(a));
      const fechar = criar("button", { type: "button", className: "fechar", textContent: "×" });
      fechar.setAttribute("aria-label", `Fechar ${a.e.nome}`);
      fechar.addEventListener("click", () => fecharUm(a));
      return criar("div", { className: `ficha${a === ativo ? " ativa" : ""}` }, criar("label", {}, caixa), nome, fechar);
    }));
  }

  function rotuloCurto(e) {
    const nome = e.origem.split("/").slice(-2).join("/");
    return nome.length > 34 ? `…${nome.slice(-33)}` : nome;
  }

  function fecharUm(a) {
    abertos = abertos.filter((b) => b !== a);
    if (anterior?.aberto === a) anterior = null;
    if (a !== ativo) return mostrarTudo();
    ativo = null;
    const outro = daFamilia()[0] ?? abertos[0];
    if (outro) ativar(outro);
    else fecharTodos();
  }

  function fecharTodos() {
    [abertos, ums, ativo, familia, anterior] = [[], [], null, null, null];
    tracos.cima = {};
    tracos.lado = {};
    mensagem("");
    mostrarTudo();
  }

  const corte = (a) => a.base / 100 * a.e.maior;

  function curvasDe(a) {
    a.curvas ??= Contorno.calcular(a.e.y, a.e.f1.n, a.e.f2.n, corte(a));
    return a.curvas;
  }

  function desenhar(manter) {
    const visiveis = daFamilia().filter((a) => a.visivel);
    // O ativo por último, por cima dos outros. Sem nenhum marcado, ficam só os eixos.
    const ordem = [...visiveis.filter((a) => a !== ativo), ...visiveis.filter((a) => a === ativo)];
    const vazias = { mais: [], menos: [] };
    const espectros = (ordem.length ? ordem : [ativo]).map((a) => ({ e: a.e, cor: a.cor, curvas: ordem.length ? curvasDe(a) : vazias }));
    mapa.mostrar({ espectros, cima: traco("cima"), lado: traco("lado"), marcas: marcas() }, manter);
  }

  // --- Traços ---
  function opcoesDeTraco(lado) {
    const nuc = familia.split("|")[lado === "cima" ? 0 : 1];
    const daMesmaPasta = (u) => u.origem.split("/")[0] === ativo.e.origem.split("/")[0];
    const opcoes = ums.filter((u) => u.f2.nuc === nuc).reverse(); // o aberto por último primeiro
    return [...opcoes.filter(daMesmaPasta), ...opcoes.filter((u) => !daMesmaPasta(u))];
  }

  function mostrarTracos() {
    for (const lado of ["cima", "lado"]) {
      const opcoes = opcoesDeTraco(lado);
      const guardada = tracos[lado][familia];
      const valor = guardada && (!guardada.startsWith("um") || opcoes.some((u) => u.chave === guardada)) ? guardada : opcoes[0]?.chave ?? "projecao";
      $(lado).replaceChildren(
        ...opcoes.map((u) => new Option(`${Nucleo.mostrar(u.f2.nuc)} · ${rotuloCurto(u)}`, u.chave)),
        new Option("projeção do 2D", "projecao"), new Option("nada", "nada"));
      $(lado).value = valor;
    }
  }

  function traco(lado) {
    const valor = $(lado).value;
    if (valor === "nada") return null;
    const um = ums.find((u) => u.chave === valor);
    if (um) return { eixo: um.f2, y: um.y };
    return { eixo: lado === "cima" ? ativo.e.f2 : ativo.e.f1, y: projecao(ativo)[lado] };
  }

  // O maior |y| de cada coluna e de cada linha.
  function projecao(a) {
    if (a.projecao) return a.projecao;
    const { y, f1, f2 } = a.e;
    const [cima, lado] = [new Float32Array(f2.n), new Float32Array(f1.n)];
    for (let i = 0, k = 0; i < f1.n; i++) {
      for (let j = 0; j < f2.n; j++, k++) {
        const v = Math.abs(y[k]);
        if (v > cima[j]) cima[j] = v;
        if (v > lado[i]) lado[i] = v;
      }
    }
    return (a.projecao = { cima, lado });
  }

  for (const lado of ["cima", "lado"]) {
    $(lado).addEventListener("change", () => {
      tracos[lado][familia] = $(lado).value;
      desenhar(true);
    });
  }

  function mostrarLeitura(ponto) {
    if (!ponto || !ativo) {
      $("leitura").textContent = "";
      return;
    }
    const { f2, f1 } = ativo.e;
    const segundo = f1.unidade === "Hz" ? `J ${Numero.texto(ponto[1], 1)} Hz` : `${Nucleo.mostrar(f1.nuc)} ${Numero.texto(ponto[1], Nucleo.casas(f1.nuc))}`;
    $("leitura").textContent = `${Nucleo.mostrar(f2.nuc)} ${Numero.texto(ponto[0], Nucleo.casas(f2.nuc))}   ·   ${segundo}`;
  }

  // --- Nível: escala logarítmica ---
  const doControle = (v) => NIVEL[0] * (NIVEL[1] / NIVEL[0]) ** (v / 100);
  const paraControle = (p) => 100 * Math.log(p / NIVEL[0]) / Math.log(NIVEL[1] / NIVEL[0]);

  function mostrarNivel() {
    $("nome-nivel").textContent = ativo.e.nome;
    $("nivel").value = paraControle(ativo.base);
    $("valor-nivel").textContent = `${Numero.texto(ativo.base, ativo.base < 10 ? 1 : 0)}%`;
  }

  let esperando = 0;
  $("nivel").addEventListener("input", () => {
    // Abaixo de 3 vezes o ruído seriam só curvas de ruído, aos milhões.
    ativo.base = Math.max(doControle(Number($("nivel").value)), 100 * 3 * ativo.e.ruido / ativo.e.maior);
    $("valor-nivel").textContent = `${Numero.texto(ativo.base, ativo.base < 10 ? 1 : 0)}%`;
    ativo.curvas = ativo.previa = null;
    cancelAnimationFrame(esperando);
    esperando = requestAnimationFrame(() => desenhar(true));
  });

  // --- Correlações ---
  function contexto(a) {
    if (a.e.nome !== "HMBC") return { chDois: a.chDois };
    // O HSQC aberto junto; sem lista feita, vale a automática dele.
    const par = abertos.find((b) => Experimento.eHsqc(b.e.nome) && familiaDe(b.e) === familiaDe(a.e));
    if (!par) return { hsqc: [] };
    const lista = par.lista.length ? par.lista : (par.previa ??= Picos.listar(par.e, corte(par)));
    return { hsqc: lista.map((c) => Picos.deltas(par.e, c)) };
  }

  function comTipos(a) {
    const c = contexto(a);
    return a.lista.map((linha) => ({ c: linha, tipo: Correlacoes.tipo(a.e, linha, c) }));
  }

  const marcas = () => (ativo.visivel ? ativo.lista : []).map((c, k) => ({
    id: c.id, numero: String(k + 1), escolhida: c.id === escolhida, ...Picos.deltas(ativo.e, c),
  }));

  function trocarLista(nova) {
    anterior = { aberto: ativo, lista: ativo.lista };
    ativo.lista = nova;
    escolhida = null;
    mostrarLista();
    mapa.marcas(marcas());
  }

  function cabecalho(eixo, nome) {
    return eixo.unidade === "Hz" ? "J (Hz)" : `δ ${Nucleo.mostrar(eixo.nuc)} (${nome})`;
  }

  function mostrarLista() {
    const { e, lista } = ativo;
    $("nome-lista").textContent = e.nome;
    $("c-f2").textContent = cabecalho(e.f2, "F2");
    $("c-f1").textContent = cabecalho(e.f1, "F1");
    $("tabela").hidden = !lista.length;
    $("limpar").disabled = !lista.length;
    $("desfazer").hidden = anterior?.aberto !== ativo;
    const [ha, hn] = [lista.some((c) => c.v > 0), lista.some((c) => c.v < 0)];
    $("ch2").hidden = !(e.nome === "HSQC editado" && ha && hn);
    $("tom-mais").style.background = ativo.cor.escuro[0];
    $("tom-menos").style.background = ativo.cor.escuro[1];
    for (const r of document.querySelectorAll('[name="ch2"]')) r.checked = r.value === (ativo.chDois ?? "");
    $("linhas").replaceChildren(...comTipos(ativo).map(({ c, tipo }, k) => {
      const numero = criar("button", { type: "button", textContent: k + 1 });
      numero.setAttribute("aria-label", `Mostrar a correlação ${k + 1} no mapa`);
      numero.addEventListener("click", () => escolher(c.id, false));
      const obs = criar("input", { type: "text", value: c.obs, autocomplete: "off" });
      obs.setAttribute("aria-label", `Observação da correlação ${k + 1}`);
      obs.addEventListener("input", () => (c.obs = obs.value));
      const excluir = criar("button", { type: "button", textContent: "×" });
      excluir.setAttribute("aria-label", `Excluir a correlação ${k + 1}`);
      excluir.addEventListener("click", () => trocarLista(ativo.lista.filter((x) => x !== c)));
      const [d2, d1] = Correlacoes.valores(e, c);
      const linha = criar("tr", { className: [c.id === escolhida && "escolhida", tipo === "¹J provável" && "apagada"].filter(Boolean).join(" ") });
      linha.dataset.id = c.id;
      linha.append(...[numero, d2, d1, tipo, `${Numero.texto(100 * c.v / e.maior, 0)}%`, obs, excluir].map((x) => criar("td", {}, x)));
      return linha;
    }));
    mostrarTexto();
    oferecer();
  }

  // Leva os δ das correlações e, para o Conversor, os da correlação escolhida.
  function oferecer() {
    const { e, lista } = ativo;
    const c = lista.find((x) => x.id === escolhida);
    const { d2, d1 } = c ? Picos.deltas(e, c) : {};
    const posicoes = !c ? [] : e.f1.nuc === e.f2.nuc ? [d2, d1] : [d2];
    levar?.({ ...Correlacoes.deltas(e, comTipos(ativo)), nucleo: e.f2.nuc, mhz: e.f2.mhz, posicoes: posicoes.map((d) => d.toFixed(4).replace(".", ",")) });
  }

  function escolher(id, doMapa) {
    escolhida = id;
    for (const linha of $("linhas").children) linha.classList.toggle("escolhida", Number(linha.dataset.id) === id);
    oferecer();
    const c = ativo.lista.find((x) => x.id === id);
    if (!c) return;
    const { d2, d1 } = Picos.deltas(ativo.e, c);
    if (!doMapa) mapa.mostrarPonto(d2, d1);
    mapa.marcas(marcas());
    if (doMapa && !document.fullscreenElement) document.querySelector("#linhas .escolhida")?.scrollIntoView({ block: "nearest" });
  }

  $("listar").addEventListener("click", () => {
    trocarLista(Correlacoes.listar(ativo.e, corte(ativo), ativo.lista));
    const n = ativo.lista.length;
    $("aviso-lista").textContent = n
      ? `${n} ${n === 1 ? "correlação" : "correlações"} acima do nível mínimo do mapa. Confira cada uma: para mais ou menos sinais, mude o nível e liste de novo.`
      : "Nenhuma correlação acima do nível mínimo do mapa. Abaixe o nível e liste de novo.";
  });
  $("limpar").addEventListener("click", () => {
    trocarLista([]);
    $("aviso-lista").textContent = "";
  });
  $("desfazer").addEventListener("click", () => {
    ativo.lista = anterior.lista;
    anterior = null;
    escolhida = null;
    mostrarLista();
    mapa.marcas(marcas());
  });
  $("marcar").addEventListener("click", () => modoMarcar($("marcar").getAttribute("aria-pressed") !== "true"));

  function modoMarcar(ligado) {
    $("marcar").setAttribute("aria-pressed", ligado);
    mapa.modo(ligado ? "marcar" : "zoom");
    $("aviso-lista").textContent = ligado ? "Clique em um sinal do mapa. Arrastar continua ampliando." : "";
  }

  function marcarEm(d2, d1, r2, r1) {
    const { e } = ativo;
    const topo = Picos.perto(e, Eixo.indice(e.f1, d1), Eixo.indice(e.f2, d2),
      Math.max(1.5, r1 / Math.abs(e.f1.passo)), Math.max(1.5, r2 / Math.abs(e.f2.passo)));
    if (!topo || Math.abs(topo.v) < corte(ativo) / 2) {
      $("aviso-lista").textContent = "Não há sinal nesse ponto. Se ele for fraco, abaixe o nível mínimo.";
      return;
    }
    const nova = Correlacoes.nova(topo, "mao");
    trocarLista(Correlacoes.ordenar([...ativo.lista, nova]));
    escolher(nova.id, true);
  }

  for (const r of document.querySelectorAll('[name="ch2"]')) {
    r.addEventListener("change", () => {
      ativo.chDois = r.value || null;
      mostrarLista();
    });
  }

  // --- Copiar e baixar ---
  const comLista = () => abertos.filter((a) => a.lista.length).map((a) => ({ e: a.e, linhas: comTipos(a) }));

  function mostrarTexto() {
    const texto = comLista().map(({ e, linhas }) => Correlacoes.texto(e, linhas, $("idioma").value)).filter(Boolean).join("\n");
    $("texto").value = texto;
    $("texto").placeholder = "Liste as correlações para montar o texto.";
    $("copiar").disabled = !texto;
    $("csv").disabled = !comLista().length;
    $("aviso-copia").textContent = "";
    $("texto").rows = Math.min(12, Math.max(3, Math.ceil(texto.length / 110) + 1));
  }

  function baixar(blob, nome) {
    const link = criar("a", { href: URL.createObjectURL(blob), download: nome });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const nomeDoArquivo = () => (ativo.e.origem.split("/")[0].replace(/\.(j?dx|zip)$/i, "").replace(/[<>:"|?*\\]/g, "").trim() || "espectro");

  $("idioma").addEventListener("change", mostrarTexto);
  $("copiar").addEventListener("click", async () => {
    let copiou = true;
    try {
      await navigator.clipboard.writeText($("texto").value);
    } catch { // sem permissão
      $("texto").focus();
      $("texto").select();
      copiou = document.execCommand("copy");
    }
    $("aviso-copia").textContent = copiou ? "Copiado." : "Selecione o texto e copie com Ctrl+C.";
  });
  $("csv").addEventListener("click", () => baixar(new Blob([Correlacoes.csv(comLista())], { type: "text/csv;charset=utf-8" }), `${nomeDoArquivo()}-correlacoes.csv`));
  $("imagem").addEventListener("click", async () => {
    baixar(await mapa.imagem($("fundo").value === "claro", $("com-numeros").checked), `${nomeDoArquivo()}-2D.png`);
  });

  // --- Ajustes ---
  $("experimento").replaceChildren(...Experimento.NOMES.map((n) => new Option(n)));
  // O J-resolvido tem outro eixo F1: só vale quando o arquivo já é um.
  [...$("experimento").options].find((o) => o.value === "J-resolvido").disabled = true;

  function mostrarAjustes() {
    const { e } = ativo;
    $("nome-ajustes").textContent = e.nome;
    $("experimento").disabled = e.nome === "J-resolvido";
    $("experimento").value = e.nome;
    $("origem").textContent = [e.titulo, e.origem, `${Math.round(e.f2.mhz)} MHz`, e.solvente,
      e.fid && `processado aqui a partir do FID (${e.fid.nomeDoModo})`].filter(Boolean).join(" · ");
    for (const [lado, eixo] of [["f2", e.f2], ["f1", e.f1]]) {
      $(`cal-${lado}`).textContent = `${lado.toUpperCase()}, ${Nucleo.mostrar(eixo.nuc)}: o sinal em`;
      for (const p of ["de", "para"]) {
        $(`${p}-${lado}`).value = "";
        $(`${p}-${lado}`).disabled = eixo.unidade === "Hz";
      }
    }
    $("aviso-calibrar").textContent = "";
    $("escala-original").hidden = ativo.original[0] === e.f2.ini && ativo.original[1] === e.f1.ini;
    $("fase").hidden = !e.fase;
    if (e.fase) mostrarFase();
  }

  $("experimento").addEventListener("change", () => {
    ativo.e.nome = $("experimento").value;
    ativo.previa = null;
    mostrarTudo();
  });

  function calibrar(eixo, desvio) {
    eixo.ini += desvio;
  }

  $("calibrar").addEventListener("click", () => {
    const { e } = ativo;
    const desvios = [];
    for (const lado of ["f2", "f1"]) {
      const [de, para] = ["de", "para"].map((p) => Numero.ler($(`${p}-${lado}`).value));
      if (de === undefined || para === undefined || (de === null) !== (para === null)) {
        $("aviso-calibrar").textContent = "Preencha os dois valores do eixo, em ppm.";
        return;
      }
      if (de !== null) desvios.push([e[lado], para - de]);
    }
    if (!desvios.length) {
      $("aviso-calibrar").textContent = "Preencha os dois valores de um eixo, em ppm.";
      return;
    }
    const feitos = new Set();
    for (const [eixo, desvio] of desvios) {
      calibrar(eixo, desvio);
      feitos.add(eixo);
    }
    if ($("todos").checked) {
      const eixos = [...abertos.flatMap((a) => [a.e.f2, a.e.f1]), ...ums.map((u) => u.f2)].filter((x) => x.unidade !== "Hz");
      for (const [origem, desvio] of desvios) {
        for (const x of eixos) {
          if (feitos.has(x) || x.nuc !== origem.nuc) continue;
          calibrar(x, desvio);
          feitos.add(x);
        }
      }
    }
    mostrarTudo();
    $("aviso-calibrar").textContent = "Escala corrigida.";
  });

  $("escala-original").addEventListener("click", () => {
    [ativo.e.f2.ini, ativo.e.f1.ini] = ativo.original;
    if ($("todos").checked) {
      for (const a of abertos) [a.e.f2.ini, a.e.f1.ini] = a.original;
      for (const u of ums) u.f2.ini = u.original;
    }
    mostrarTudo();
  });

  // --- Fase ---
  const CONTROLES = [["a0", "F2, ordem 0", 180], ["a1", "F2, ordem 1", 360], ["b0", "F1, ordem 0", 180], ["b1", "F1, ordem 1", 360]];
  $("controles-fase").append(...CONTROLES.map(([nome, rotulo, limite]) => {
    const faixa = criar("input", { type: "range", id: `fase-${nome}`, min: -limite, max: limite, step: 1 });
    const numero = criar("input", { type: "number", id: `fase-${nome}-numero`, min: -limite, max: limite, step: 1 });
    numero.setAttribute("aria-label", `${rotulo}, em graus`);
    faixa.addEventListener("input", () => mudarFase(nome, Number(faixa.value)));
    numero.addEventListener("change", () => mudarFase(nome, Math.max(-limite, Math.min(limite, Number(numero.value) || 0))));
    return criar("div", { className: "controle" }, criar("label", { htmlFor: faixa.id, textContent: rotulo }), faixa, numero);
  }));

  function mostrarFase() {
    for (const [nome] of CONTROLES) {
      $(`fase-${nome}`).value = ativo.e.fase[nome];
      $(`fase-${nome}-numero`).value = Math.round(ativo.e.fase[nome]);
    }
  }

  let esperandoFase = 0;
  function mudarFase(nome, valor) {
    ativo.e.fase[nome] = valor;
    mostrarFase();
    cancelAnimationFrame(esperandoFase);
    esperandoFase = requestAnimationFrame(refazerFase);
  }

  function refazerFase() {
    const { e } = ativo;
    e.y = Fid.aplicar(e.fid, e.fase);
    Object.assign(e, Contorno.medir(e.y), { ruidosPorLinha: null });
    for (const c of ativo.lista) c.v = e.y[Math.round(c.i) * e.f2.n + Math.round(c.j)];
    Object.assign(ativo, { curvas: null, projecao: null, previa: null });
    desenhar(true);
    mostrarLista();
  }
  $("fase-automatica").addEventListener("click", () => {
    ativo.e.fase = { ...ativo.e.fid.automatica };
    mostrarFase();
    refazerFase();
  });

  // --- Mapa: botões ---
  $("ver-tudo").addEventListener("click", mapa.verTudo);
  $("aproximar").addEventListener("click", () => mapa.aproximar(0.6));
  $("afastar").addEventListener("click", () => mapa.aproximar(1 / 0.6));
  $("tela-cheia").addEventListener("click", () => (document.fullscreenElement ? document.exitFullscreen() : $("quadro").requestFullscreen()));
  document.addEventListener("fullscreenchange", () => {
    $("tela-cheia").textContent = document.fullscreenElement ? "Sair da tela cheia" : "Tela cheia";
  });
  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && !document.fullscreenElement) modoMarcar(false);
  });
  $("fechar-todos").addEventListener("click", fecharTodos);

  // --- Entradas ---
  const bytes = async (arquivo) => new Uint8Array(await arquivo.arrayBuffer());
  const ler = (lista, nome) => async () => Object.fromEntries(await Promise.all(lista.map(async (a) => [nome(a), await bytes(a)])));
  for (const [botao, campo, nome] of [["abrir-arquivo", "arquivo", (a) => a.name], ["abrir-pasta", "pasta", (a) => a.webkitRelativePath]]) {
    $(botao).addEventListener("click", () => $(campo).click());
    $(campo).addEventListener("change", () => {
      const todos = [...$(campo).files];
      $(campo).value = ""; // permite escolher o mesmo de novo
      if (!todos.length) return;
      // Da pasta, só o que o leitor usa: ela pode ter centenas de arquivos.
      const lista = campo === "pasta" ? todos.filter((a) => Bruker.serve(a.webkitRelativePath) || /\.(j?dx|zip)$/i.test(a.name)) : todos;
      abrir(ler(lista, nome));
    });
  }

  // O exemplo só é carregado quando pedido: são alguns megabytes.
  $("abrir-exemplo").addEventListener("click", () => abrir(async () => {
    if (typeof EXEMPLO === "undefined") {
      await new Promise((ok, falha) => {
        document.head.append(criar("script", { src: "dados/exemplo.js", onload: ok, onerror: () => falha(new ErroDeLeitura("sem-dados")) }));
      });
    }
    return { "ibuprofeno.zip": Uint8Array.from(atob(EXEMPLO), (c) => c.charCodeAt(0)) };
  }));

  // Soltar vale na página toda; sem isto o navegador sairia da página para abrir o arquivo.
  const temArquivos = (evento) => evento.dataTransfer.types.includes("Files");
  const realcar = (ligado) => $("soltar").classList.toggle("sobre", ligado);
  document.addEventListener("dragover", (evento) => {
    if (!temArquivos(evento)) return;
    evento.preventDefault();
    realcar(true);
  });
  document.addEventListener("dragleave", (evento) => {
    if (!evento.relatedTarget) realcar(false);
  });
  document.addEventListener("drop", (evento) => {
    if (!temArquivos(evento)) return;
    evento.preventDefault();
    realcar(false);
    // Aberta com dois cliques, a página não consegue ler uma pasta solta.
    if ([...evento.dataTransfer.items].some((i) => i.webkitGetAsEntry?.()?.isDirectory)) mensagem(frase("pasta"), true);
    else abrir(ler([...evento.dataTransfer.files], (a) => a.name));
  });

  window.VISUALIZADOR = { mapa, estado: () => ({ abertos, ums, ativo, familia }) }; // para os testes da página
})();

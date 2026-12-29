// Liga a página ao cálculo.
(() => {
  const BENZOCAINA = "CCOC(=O)c1ccc(N)cc1";
  const AMINO3 = "CCOC(=O)c1cccc(N)c1";
  const C13 = "166,8; 146,5; 131,4; 129,1; 119,5; 119,2; 115,7; 60,8; 14,3";
  const EXEMPLOS = [
    { rotulo: "benzocaína (não combina)", nome: "benzocaína", smiles: BENZOCAINA, c: C13, h: "" },
    { rotulo: "3-aminobenzoato de etila (combina)", nome: "3-aminobenzoato de etila", smiles: AMINO3, c: C13,
      h: "7,41 (1H), 7,33 (1H), 7,18 (1H), 6,83 (1H), 4,32 (q, 2H), 1,35 (t, 3H)" },
  ];
  const MAX_OUTRAS = 5;
  const ISOMERO = "Isômero de posição";
  const PRIMEIROS = 6; // cartões à vista antes de "Mostrar as outras"
  const LOTE_MS = 80; // de cálculo antes de devolver a vez ao navegador
  const CLASSES = { combina: "ok", duvidoso: "sem", "não combina": "fora" };
  const FRASES = {
    combina: "Os sinais medidos não contradizem essa estrutura.",
    duvidoso: "Há sinais que não batem bem com essa estrutura.",
    "não combina": "Os sinais medidos não são os esperados para essa estrutura.",
  };
  const NUCLEOS = ["c", "h"];
  const OUTRO = { c: "h", h: "c" };

  const { por, elemento } = Pagina;
  const { numero, comSinal, NIVEIS, CASAS } = Relatorio;

  let rodada = 0; // cada Verificar invalida o anterior
  let itens = []; // { nome, smiles, proposta, comparacao, cartao }
  let pedido = null; // { c, h, solvente }
  let textos = {}; // as listagens do pedido, como a pessoa escreveu
  let escolhido = null; // o item mostrado no sinal por sinal
  let aba = "c";
  let todas = false;
  let falta = null; // { feitos, total } dos isômeros
  let cortada = false;
  let procurando = false; // esperando o OPSIN ou o PubChem
  let avisos = []; // vão também para o relatório
  let apontadas = [];
  let fixada = null;
  // Vem do Hub. Sem a pasta dele, o botão não aparece.
  const levar = window.AbrirCom?.montar(por("abrir-com"), "Verificador de Estrutura");

  const paragrafo = (texto, classe = "") => elemento("p", { textContent: texto, className: classe });

  // ---- Entrada ----

  const lerCaixa = (n) => Leitura.ler(por(`sinais-${n}`).value, n);

  // Texto colado com os dois núcleos preenche as duas caixas; texto do outro núcleo muda de caixa.
  function separar(n) {
    const caixa = por(`sinais-${n}`), outra = por(`sinais-${OUTRO[n]}`);
    if (!caixa.value.trim() || outra.value.trim()) return;
    const lido = lerCaixa(n);
    if (lido.outro === OUTRO[n]) outra.value = caixa.value;
    else if (lido.nucleo === OUTRO[n]) [outra.value, caixa.value] = [caixa.value, ""];
    mostrarLido(OUTRO[n]);
    mostrarLido(n);
  }

  // O solvente do texto só entra quando a pessoa cola; depois vale o que ela escolher.
  function mostrarLido(n, comSolvente = false) {
    let texto = "";
    if (por(`sinais-${n}`).value.trim()) {
      const { sinais, ignorados, estranho, solvente } = lerCaixa(n);
      texto = sinais.length ? `Li ${sinais.length} ${sinais.length === 1 ? "sinal" : "sinais"}.` : "Não achei sinais aqui.";
      if (ignorados.length) texto += ` Não li: ${ignorados.join("; ")}.`;
      if (estranho) texto += ` Não reconheci o solvente "${estranho}".`;
      if (solvente && comSolvente) por("solvente").value = solvente;
    }
    por(`lido-${n}`).textContent = texto;
  }

  const campos = () => [...document.querySelectorAll(".estrutura-campo")];

  // Um campo com a busca dele: aviso de arquivo MOL e opções do PubChem ficam logo abaixo.
  function ligarCampo(bloco, principal) {
    const campo = bloco.querySelector("input");
    const aviso = bloco.querySelector(".achado");
    campo.addEventListener("input", () => {
      campo.removeAttribute("aria-invalid");
      aviso.textContent = "";
      bloco.querySelector(".opcoes").replaceChildren();
    });
    // Arrastar um arquivo até a página vai para o primeiro campo.
    Busca.aceitarMol(campo, (texto) => (aviso.textContent = `Li o arquivo MOL. ${texto}`), (erro) => recusar(erro.message, campo), () => principal);
  }

  function novaOutra() {
    const n = campos().length;
    const campo = elemento("input", { type: "text", id: `busca-${n}`, autocomplete: "off", spellcheck: false, placeholder: "Nome, SMILES, InChI, InChIKey ou CAS" });
    const tirar = elemento("button", { type: "button", textContent: "Tirar", ariaLabel: `Tirar a outra estrutura ${n}` });
    const bloco = elemento("div", { className: "estrutura-campo" },
      elemento("label", { htmlFor: campo.id, textContent: "Outra estrutura para comparar" }),
      elemento("div", { className: "linha" }, campo, tirar),
      elemento("p", { className: "dica achado", role: "status" }),
      elemento("div", { className: "opcoes" }));
    tirar.addEventListener("click", () => {
      bloco.remove();
      por("mais").disabled = false;
      por("mais").focus();
    });
    por("outras").append(bloco);
    ligarCampo(bloco, false);
    por("mais").disabled = campos().length > MAX_OUTRAS;
    return campo;
  }

  // ---- Verificar ----

  function recusar(motivo, campo) {
    por("erro").textContent = motivo;
    campo?.setAttribute("aria-invalid", "true");
  }

  function limpar() {
    rodada++;
    por("erro").textContent = "";
    por("resultados").hidden = true;
    for (const e of document.querySelectorAll("[aria-invalid]")) e.removeAttribute("aria-invalid");
    for (const e of document.querySelectorAll(".opcoes")) e.replaceChildren();
  }

  // Devolve o SMILES do campo, ou null se a pessoa ainda precisa escolher ou corrigir.
  async function resolver(bloco, minha) {
    const campo = bloco.querySelector("input");
    const aviso = bloco.querySelector(".achado");
    const texto = campo.value.trim();
    if (Busca.precisaDaRede(texto)) aviso.textContent = "Procurando...";
    try {
      const { formato, nome, fonte, estruturas } = await Busca.buscar(texto);
      if (minha !== rodada) return null;
      if (estruturas.length === 1) {
        const [{ smiles }] = estruturas;
        aviso.textContent = formato === "smiles" ? "" : `Li como ${Busca.FORMATOS[formato]}${fonte ? ` "${nome}" (${fonte})` : ""}: ${smiles}`;
        return { smiles, nome: formato === "nome" || formato === "cas" ? texto : null };
      }
      aviso.textContent = `O PubChem tem ${estruturas.length} estruturas para "${nome}". Escolha uma:`;
      Busca.mostrarOpcoes(bloco.querySelector(".opcoes"), estruturas, (smiles) => {
        campo.value = smiles;
        aviso.textContent = "";
        verificar();
      });
    } catch (erro) {
      if (minha !== rodada) return null;
      if (!(erro instanceof Busca.ErroDeBusca)) console.error(erro);
      aviso.textContent = "";
      recusar(erro instanceof Busca.ErroDeBusca ? erro.message : "Não consegui ler essa estrutura.", campo);
    }
    return null;
  }

  const codigo = (smiles) => {
    const mol = OCL.Molecule.fromSmiles(smiles);
    mol.stripStereoInformation();
    return mol.getIDCode();
  };

  function comparar(smiles) {
    try {
      return Veredito.comparar(smiles, pedido);
    } catch (erro) {
      console.error(erro);
      return { motivo: "Não consegui calcular essa estrutura." };
    }
  }

  async function verificar() {
    limpar();
    const minha = rodada;
    const principal = por("busca");
    if (!principal.value.trim()) return recusar("Escreva a estrutura proposta.", principal);
    NUCLEOS.forEach(separar);
    const lidos = Object.fromEntries(NUCLEOS.map((n) => [n, lerCaixa(n).sinais]));
    if (!lidos.c.length && !lidos.h.length) return recusar("Cole os sinais de ¹³C ou de ¹H que você mediu.", por("sinais-c"));

    const resolvidos = [];
    for (const [k, bloco] of campos().entries()) {
      if (!bloco.querySelector("input").value.trim()) continue;
      procurando = true;
      const achado = await resolver(bloco, minha);
      if (minha === rodada) procurando = false;
      if (!achado || minha !== rodada) return;
      const padrao = k ? `Outra estrutura ${k}` : "Proposta";
      const exemplo = EXEMPLOS.find((e) => e.smiles === achado.smiles);
      resolvidos.push({ smiles: achado.smiles, nome: achado.nome ?? exemplo?.nome ?? padrao, campo: bloco.querySelector("input"), proposta: k === 0 });
    }

    textos = Object.fromEntries(NUCLEOS.map((n) => [n, lidos[n].length ? por(`sinais-${n}`).value.trim() : ""]));
    pedido = { c: lidos.c.length ? lidos.c : null, h: lidos.h.length ? lidos.h : null, solvente: por("solvente").value || null };
    const [proposta, ...demais] = resolvidos;
    const comparacao = comparar(proposta.smiles);
    if (comparacao.motivo) return recusar(comparacao.motivo, proposta.campo);
    // Todas são comparadas com os mesmos núcleos, senão as notas não se comparam.
    for (const n of NUCLEOS) if (!comparacao[n]) pedido[n] = null;

    const vistos = new Set([codigo(proposta.smiles)]);
    const notas = [];
    itens = [{ ...proposta, comparacao }];
    for (const outra of demais) {
      const resultado = comparar(outra.smiles);
      const motivo = resultado.motivo ?? resultado.semNucleo[0];
      if (motivo) notas.push(`${outra.nome} ficou fora da classificação: ${motivo}`);
      else if (vistos.has(codigo(outra.smiles))) notas.push(`${outra.nome} é a mesma estrutura de outro campo.`);
      else {
        vistos.add(codigo(outra.smiles));
        itens.push({ ...outra, comparacao: resultado });
      }
    }

    [escolhido, todas, fixada, apontadas, cortada] = [itens[0], false, null, [], false];
    aba = comparacao.c ? "c" : "h";
    falta = { feitos: 0, total: 0 };
    por("resultados").hidden = false;
    mostrarVeredito(notas);
    mostrarClassificacao();
    mostrarSinais();
    // Os isômeros vêm depois, para o veredito aparecer logo.
    setTimeout(() => montarIsomeros(minha, vistos), 0);
  }

  function montarIsomeros(minha, vistos) {
    if (minha !== rodada) return;
    let fila = [];
    try {
      const isomeros = Isomeros.deposicao(itens[0].smiles);
      cortada = isomeros.cortada;
      fila = isomeros.lista.filter((smiles) => !vistos.has(codigo(smiles)));
    } catch (erro) {
      console.error(erro);
    }
    falta = { feitos: 0, total: fila.length };
    (function lote() {
      if (minha !== rodada) return;
      const inicio = Date.now();
      while (falta.feitos < fila.length && Date.now() - inicio < LOTE_MS) {
        const smiles = fila[falta.feitos++];
        const comparacao = comparar(smiles);
        if (!comparacao.motivo && !comparacao.semNucleo.length) itens.push({ smiles, nome: ISOMERO, comparacao });
      }
      mostrarClassificacao();
      if (falta.feitos < fila.length) setTimeout(lote, 0);
    })();
  }

  // ---- Veredito ----

  const desenho = (mol, sinais = []) => {
    const svg = Estrutura.svg(mol, sinais);
    return sinais.length ? svg : svg.replace("Estrutura com a letra de cada sinal", "Desenho da estrutura");
  };

  function mostrarVeredito(notas) {
    const { nome, smiles, comparacao: { nivel, mol, motivos, semNucleo } } = itens[0];
    por("desenho-proposta").innerHTML = desenho(mol);
    por("titulo-veredito").textContent = NIVEIS[nivel];
    por("titulo-veredito").className = `selo ${CLASSES[nivel]}`;
    por("frase").textContent = FRASES[nivel];
    por("motivos").replaceChildren(...motivos.map((m) => elemento("li", { textContent: m })));
    let previsao = [];
    if (itens[0].comparacao.c) previsao = PrevisaoC.prever(smiles).avisos;
    const estereo = previsao.some((a) => a.startsWith("A estereoquímica")) ? [] : ["A estereoquímica não entra no cálculo."];
    avisos = [...notas, ...previsao, ...estereo];
    por("avisos").replaceChildren(
      ...[...semNucleo, ...notas].map((t) => paragrafo(t, "cuidado")),
      ...[...previsao, ...estereo].map((t) => paragrafo(t, "dica")));
    por("veredito").setAttribute("aria-label", `Veredito para ${nome}`);
  }

  // ---- Classificação ----

  function cartaoDe(item) {
    if (!item.cartao) {
      const figura = elemento("span", { className: "figura" });
      figura.innerHTML = desenho(item.comparacao.mol);
      const { nivel } = item.comparacao;
      item.cartao = elemento("button", { type: "button", className: "cartao" },
        elemento("span", { className: "ordem" }), figura,
        elemento("b", { textContent: item.proposta && item.nome !== "Proposta" ? `${item.nome} (proposta)` : item.nome }),
        elemento("span", { className: CLASSES[nivel], textContent: NIVEIS[nivel] }),
        elemento("small", { textContent: Relatorio.resumo(item.comparacao) }),
        elemento("small", { className: "empate sem" }));
      item.cartao.addEventListener("click", () => {
        escolhido = item;
        fixada = null;
        apontadas = [];
        if (!item.comparacao[aba]) aba = OUTRO[aba];
        mostrarClassificacao();
        mostrarSinais();
      });
    }
    return item.cartao;
  }

  const classificacao = () => Isomeros.classificar(itens.map((item) => ({ ...item.comparacao, item })))
    .map(({ item, posicao, empate }) => ({ ...item, item, posicao, empate }));

  function mostrarClassificacao() {
    const ordem = classificacao();
    const vistos = ordem.filter((c, k) => todas || k < PRIMEIROS || c.proposta || c.item === escolhido);
    const foco = document.activeElement;
    const cartoes = vistos.map(({ item, posicao, empate }) => {
      const cartao = cartaoDe(item);
      cartao.querySelector(".ordem").textContent = `${posicao}º`;
      cartao.querySelector(".empate").textContent = empate ? "praticamente empatada com a 1ª" : "";
      cartao.classList.toggle("melhor", posicao === 1);
      cartao.setAttribute("aria-pressed", String(item === escolhido));
      return cartao;
    });
    // Só mexe na lista quando ela muda, para o foco e o mouse não pularem.
    const lista = por("cartoes");
    if (cartoes.length !== lista.children.length || cartoes.some((c, k) => lista.children[k] !== c)) {
      lista.replaceChildren(...cartoes);
      if (cartoes.includes(foco)) foco.focus({ preventScroll: true });
    }
    const escondidos = ordem.length - cartoes.length;
    por("ver-todas").hidden = !escondidos;
    por("ver-todas").textContent = escondidos === 1 ? "Mostrar mais 1" : `Mostrar as outras ${escondidos}`;
    const andando = falta.feitos < falta.total;
    por("andamento").textContent = andando ? `Comparando ${falta.feitos} de ${falta.total}` : "";
    por("sobre-isomeros").textContent = andando || falta.total
      ? `A página monta sozinha os isômeros de posição da sua estrutura, movendo um grupo por vez.${cortada ? " Há mais isômeros: ela compara só 40." : ""}`
      : "Movendo um grupo por vez, não há outros isômeros de posição para montar.";
    escreverRelatorio(ordem);
  }

  // ---- Sinal por sinal ----

  function mostrarSinais() {
    const { comparacao, nome, smiles, proposta } = escolhido;
    for (const n of NUCLEOS) {
      por(`aba-${n}`).hidden = !comparacao[n];
      por(`aba-${n}`).setAttribute("aria-pressed", String(n === aba));
    }
    const linhas = Relatorio.linhas(comparacao, aba);
    const casas = CASAS[aba];
    por("previsto-para").textContent = `Previsto para ${proposta && nome === "Proposta" ? "a estrutura proposta" : nome === ISOMERO ? "o isômero de posição" : nome}`;
    por("coluna-grupo").textContent = aba === "c" ? "Carbono" : "Hidrogênio";
    levar?.({ smiles, ...textos, solvente: pedido.solvente ?? "" });

    por("linhas").replaceChildren(...linhas.map((linha) => {
      const { chave, letra, grupo, previsto, faixa, medidos, diferencas } = linha;
      const celulas = [
        ["Previsto (ppm)", previsto ? numero(previsto.delta, casas) : "–"],
        ["Faixa provável", faixa ? faixa.map((v) => numero(v, casas)).join(" a ") : "–"],
        ["Medido (ppm)", medidos.join(", ") || "–"],
        ["Diferença", diferencas.map((d) => comSinal(d, casas)).join(", ") || "–"],
      ].map(([rotulo, texto]) => {
        const td = elemento("td", { textContent: texto });
        td.dataset.rotulo = rotulo;
        return td;
      });
      const cor = { fora: "fora", tipo: "fora", ok: "ok", sem: "sem", faltam: "sem", sobrou: "sem", divide: "sem" }[linha.estado] ?? "fraco";
      const tr = elemento("tr", {},
        elemento("th", { scope: "row" }, elemento("button", { type: "button", textContent: letra || "·", ariaLabel: letra ? `Sinal ${letra}` : "Sinal medido sem par" })),
        elemento("td", { textContent: grupo, className: "grupo" }),
        ...celulas,
        elemento("td", { textContent: Relatorio.rotulo(linha, comparacao, aba), className: `situacao ${cor}` }));
      tr.dataset.letras = chave;
      return tr;
    }));
    por("molecula").innerHTML = desenho(comparacao.mol, linhas.filter((l) => l.previsto).map((l) => ({ letra: l.letra, atomos: l.previsto.atomos })));
    // Molécula grande precisa da largura toda para as letras não se apertarem.
    por("molecula").parentElement.classList.toggle("grande", comparacao.mol.getAllAtoms() > 18);
    desenharEspelho();
  }

  function desenharEspelho() {
    if (!escolhido || por("resultados").hidden) return;
    const { comparacao } = escolhido;
    const largura = Math.max(240, por("espelho").clientWidth);
    por("espelho").innerHTML = Espelho.svg(Relatorio.linhas(comparacao, aba), comparacao[aba].medidos, { nucleo: aba, largura });
    destacar();
  }

  // ---- Destaque ----

  // Acende o sinal no espelho, na tabela e na molécula.
  function destacar() {
    const acesas = apontadas.length ? apontadas : fixada?.split(" ") ?? [];
    for (const alvo of document.querySelectorAll("#sinais [data-letras]")) {
      alvo.classList.toggle("aceso", alvo.dataset.letras.split(" ").some((l) => acesas.includes(l)));
    }
  }

  function ligarDestaque() {
    const painel = por("sinais");
    const letrasDe = (alvo) => alvo?.closest?.("[data-letras]")?.dataset.letras ?? null;
    const apontar = (letras) => {
      apontadas = letras?.split(" ") ?? [];
      destacar();
    };
    painel.addEventListener("pointerover", (evento) => apontar(letrasDe(evento.target)));
    painel.addEventListener("pointerleave", () => apontar(null));
    painel.addEventListener("focusin", (evento) => apontar(letrasDe(evento.target)));
    painel.addEventListener("focusout", () => apontar(null));
    painel.addEventListener("click", (evento) => {
      const letras = letrasDe(evento.target);
      if (!letras) return;
      fixada = letras === fixada ? null : letras;
      apontadas = [];
      destacar();
    });
    document.addEventListener("keydown", (evento) => {
      if (evento.key !== "Escape") return;
      fixada = null;
      apontadas = [];
      destacar();
    });
    new ResizeObserver(desenharEspelho).observe(por("espelho"));
  }

  // ---- Relatório ----

  let relatorio = null;

  function escreverRelatorio(ordem) {
    const [{ nome, smiles, comparacao }] = itens;
    relatorio = { nome, smiles, comparacao, solvente: pedido.solvente, classificacao: ordem, avisos,
      lista: falta.feitos < falta.total ? `Classificação parcial: comparados ${falta.feitos} de ${falta.total} isômeros.` : cortada ? "Há mais isômeros de posição: só 40 foram comparados." : "" };
    por("texto").value = Relatorio.texto(relatorio);
    por("aviso-copia").textContent = "";
  }

  function ligarRelatorio() {
    por("copiar").addEventListener("click", async () => {
      let copiou = true;
      try {
        await navigator.clipboard.writeText(por("texto").value);
      } catch { // sem permissão para a área de transferência
        por("texto").select();
        copiou = document.execCommand("copy");
      }
      por("aviso-copia").textContent = copiou ? "Copiado." : "O navegador não deixou copiar. Selecione o texto e use Ctrl+C.";
    });
    por("baixar-csv").addEventListener("click", () => {
      const endereco = URL.createObjectURL(new Blob([Relatorio.csv(relatorio)], { type: "text/csv" }));
      const link = elemento("a", { href: endereco, download: "verificacao.csv" });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(endereco), 10000);
    });
  }

  // ---- Início ----

  por("solvente").append(...Object.entries(TABELA.solventes).map(([id, { nome }]) => new Option(nome, id)));
  por("solvente").value = "cdcl3";
  // Mudar a entrada durante a busca na internet cancela o pedido: a resposta seria de outra estrutura.
  por("form").addEventListener("input", () => {
    if (!procurando) return;
    procurando = false;
    rodada++;
    for (const aviso of document.querySelectorAll(".achado")) aviso.textContent = "";
  });
  por("form").addEventListener("submit", (evento) => {
    evento.preventDefault();
    verificar();
  });
  for (const n of NUCLEOS) {
    por(`sinais-${n}`).addEventListener("input", () => mostrarLido(n, true));
    por(`sinais-${n}`).addEventListener("change", () => separar(n));
    por(`aba-${n}`).addEventListener("click", () => {
      aba = n;
      fixada = null;
      mostrarSinais();
    });
  }
  ligarCampo(campos()[0], true);
  por("mais").addEventListener("click", () => novaOutra().focus());
  por("ver-todas").addEventListener("click", () => {
    todas = true;
    mostrarClassificacao();
    por("cartoes").children[PRIMEIROS]?.focus();
  });
  por("exemplos").append(...EXEMPLOS.map(({ rotulo, smiles, c, h }) => {
    const botao = elemento("button", { type: "button", textContent: rotulo });
    botao.addEventListener("click", () => {
      por("outras").replaceChildren();
      por("mais").disabled = false;
      campos()[0].querySelector(".achado").textContent = "";
      [por("busca").value, por("sinais-c").value, por("sinais-h").value, por("solvente").value] = [smiles, c, h, "cdcl3"];
      NUCLEOS.forEach(mostrarLido);
      verificar();
    });
    return botao;
  }));
  ligarDestaque();
  ligarRelatorio();
  // O que vem do botão "Abrir com" de outra ferramenta do Hub: a estrutura, os sinais ou os dois.
  const recebidos = window.AbrirCom?.recebidos();
  if (recebidos?.smiles || recebidos?.c || recebidos?.h) {
    const { smiles = "", c = "", h = "", solvente } = recebidos;
    const comSinais = Boolean(c || h);
    [por("busca").value, por("sinais-c").value, por("sinais-h").value] = [smiles, c, h];
    if (comSinais) por("solvente").value = solvente ?? "";
    NUCLEOS.forEach((n) => mostrarLido(n, solvente === undefined));
    if (smiles && comSinais) verificar();
    else {
      campos()[0].querySelector(".achado").textContent = smiles
        ? "Recebi a estrutura. Cole os sinais medidos e clique em Verificar."
        : "Recebi os sinais. Escreva a estrutura proposta e clique em Verificar.";
      por(smiles ? "sinais-c" : "busca").focus();
    }
  }
})();

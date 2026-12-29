// Liga a página à busca.
(() => {
  const NUCLEOS = ["c", "h"];
  const OUTRO = { c: "h", h: "c" };
  const EXEMPLOS = [
    { rotulo: "benzocaína (¹³C)", c: "166,8; 150,8; 131,5; 119,9; 113,7; 60,3; 14,4", h: "" },
    { rotulo: "ibuprofeno (¹H com integral)", c: "", h: "7,22 (d, 2H), 7,10 (d, 2H), 3,71 (q, 1H), 2,45 (d, 2H), 1,85 (m, 1H), 1,50 (d, 3H), 0,90 (d, 6H)" },
    { rotulo: "vanilina (¹³C e ¹H)", c: "191,1; 151,9; 147,3; 129,8; 127,6; 114,5; 108,9; 56,1", h: "9,82 (s, 1H), 7,42 (m, 2H), 7,04 (d, 1H), 6,36 (s, 1H), 3,96 (s, 3H)" },
  ];
  const PRIMEIROS = 12; // cartões à vista antes de "Mostrar mais"
  const FONTES = 8; // artigos à vista
  const FATIA_MS = 40; // de conta antes de devolver a vez ao navegador

  const { por, elemento } = Pagina;
  const { marcarSolvente } = Comparacao;
  const { numero, comSinal, plural, CASAS } = Relatorio;

  let repartido = null; // o texto com os dois núcleos que a página pôs nas duas caixas
  let rodada = 0; // cada Buscar invalida o anterior
  let itens = []; // { posicao, smiles, mol, formas, formula, nota, comparacoes: { c, h }, resumos, artigos, cartao }
  let pedido = null; // { sinais: { c, h }, consultas, solvente, formula }
  let total = ""; // "Comparado com..."
  let escolhido = null;
  let aba = "c";
  let todas = false;
  let apontadas = [];
  let fixada = null;
  // Vem do Hub. Sem a pasta dele, o botão não aparece.
  const levar = window.AbrirCom?.montar(por("abrir-com"), "Busca de Espectros");

  const milhar = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ".");

  // ---- Entrada ----

  const lerCaixa = (n) => Leitura.ler(por(`sinais-${n}`).value, n);

  // Texto colado com os dois núcleos preenche as duas caixas; texto do outro núcleo muda de caixa.
  function separar(n) {
    const caixa = por(`sinais-${n}`), outra = por(`sinais-${OUTRO[n]}`);
    if (!caixa.value.trim()) return;
    const lido = lerCaixa(n);
    // O que a página pôs na outra caixa sai quando chega o texto de outro composto.
    if (outra.value.trim() && !(outra.value === repartido && caixa.value !== repartido && (lido.outro || lido.nucleo === OUTRO[n]))) return;
    if (lido.outro === OUTRO[n]) outra.value = repartido = caixa.value;
    else if (lido.nucleo === OUTRO[n]) [outra.value, caixa.value] = [caixa.value, ""];
    NUCLEOS.forEach((x) => mostrarLido(x));
  }

  // O solvente do texto só entra quando a pessoa cola; depois vale o que ela escolher.
  function mostrarLido(n, comSolvente = false) {
    const partes = [];
    if (por(`sinais-${n}`).value.trim()) {
      const { sinais, ignorados, estranho, solvente, nucleo, outro } = lerCaixa(n);
      const daOutra = por(`sinais-${OUTRO[n]}`).value;
      if (nucleo === OUTRO[n]) partes.push(`Este texto é de ${Relatorio.NUCLEOS[OUTRO[n]]}: ponha na outra caixa.`);
      else if (outro && daOutra.trim() && daOutra !== por(`sinais-${n}`).value) partes.push(`Este texto também tem ${Relatorio.NUCLEOS[outro]}, mas a outra caixa já tem outros sinais. Confira se são do mesmo composto.`);
      if (solvente && comSolvente) por("solvente").value = solvente;
      partes.push(sinais.length ? `Li ${plural(sinais.length, "sinal", "sinais")}.` : "Não achei sinais aqui.");
      if (ignorados.length) partes.push(`Não li: ${ignorados.join("; ")}.`);
      if (estranho) partes.push(`Não reconheci o solvente "${estranho}".`);
      const marcados = marcarSolvente(sinais, n, TABELA.solventes[por("solvente").value]);
      const opcionais = marcados.filter((s) => s.opcional);
      if (opcionais.length) partes.push(`${opcionais.map((s) => numero(s.d, CASAS[n])).join(" e ")}: pode ser do solvente ou da água, não conta contra ninguém.`);
      if (n === "h" && sinais.length) {
        if (sinais.some((s) => s.quebrada)) partes.push("Arredondei as integrais quebradas.");
        const sem = marcados.filter((s) => !s.nH && !s.opcional).length;
        if (sem === sinais.length - opcionais.length) partes.push("Sem as integrais a busca acerta menos.");
        else if (sem) partes.push(`Falta a integral de ${plural(sem, "sinal", "sinais")}: assim, só os δ são comparados.`);
      }
    }
    por(`lido-${n}`).textContent = partes.join(" ");
  }

  function recusar(motivo, campo) {
    por("erro").textContent = motivo;
    campo.setAttribute("aria-invalid", "true");
    campo.focus();
  }

  // ---- Buscar ----

  // Devolve a vez ao navegador de tempo em tempo. Responde false se outra busca começou.
  function andamento(minha) {
    let desde = performance.now();
    return async (fracao) => {
      if (performance.now() - desde > FATIA_MS) {
        por("barra").value = fracao;
        por("etapa").textContent = "Comparando os espectros";
        await new Promise((pronto) => setTimeout(pronto, 0));
        desde = performance.now();
      }
      return minha === rodada;
    };
  }

  // A mesma molécula pode vir das duas coleções e em várias formas estereoquímicas, que o ¹³C mal
  // distingue: fica um cartão só, com o melhor espectro e todos os artigos. Com mais de uma forma, o desenho
  // sai sem estereoquímica, para a página não parecer escolher uma delas.
  async function agrupar({ resultados }, formula) {
    const grupos = new Map();
    for (const r of resultados) {
      const smiles = await (await Base.abrir(r.colecao, "m")).smiles(r.m);
      let mol;
      try {
        mol = OCL.Molecule.fromSmiles(smiles);
      } catch { // estrutura que o OpenChemLib não lê: não dá para mostrar nem conferir
        continue;
      }
      const daMolecula = Formula.hill(mol.getMolecularFormula().formula);
      // A base guarda só um resumo da fórmula, e duas fórmulas podem ter o mesmo.
      if (formula && daMolecula !== formula) continue;
      const plana = mol.getCompactCopy();
      plana.stripStereoInformation();
      const chave = plana.getIDCode();
      const grupo = grupos.get(chave);
      if (grupo) {
        grupo.fontes.push(r);
        grupo.formas.add(mol.getIDCode());
      } else grupos.set(chave, { smiles, mol, plana, formula: daMolecula, nota: r.nota, melhor: r, fontes: [r], formas: new Set([mol.getIDCode()]) });
    }
    return [...grupos.values()].map((g) => (g.formas.size > 1 ? { ...g, mol: g.plana, smiles: g.plana.toSmiles() } : g));
  }

  async function completar(grupo, posicao, consultas, sinais) {
    const { melhor, fontes } = grupo;
    const comparacoes = {}, resumos = {}, artigos = new Set();
    for (const n of NUCLEOS) {
      if (!melhor[n]) continue;
      const espectro = await Busca.espectro(melhor.colecao, n, melhor[n].e);
      const linhas = Relatorio.linhas(consultas[n], sinais[n], espectro.sinais, n);
      comparacoes[n] = { ...espectro, linhas };
      resumos[n] = Relatorio.resumo(linhas, n);
      artigos.add(espectro.artigo); // o do espectro mostrado vem primeiro
    }
    for (const { colecao, m } of fontes) for (const a of await Busca.artigosDe(colecao, m, Object.keys(consultas))) artigos.add(a);
    return { ...grupo, posicao, comparacoes, resumos, artigos: [...artigos] };
  }

  function ocupar(sim) {
    por("andamento").hidden = !sim;
    por("barra").value = 0;
  }

  async function buscar() {
    const minha = ++rodada;
    por("erro").textContent = "";
    por("resultados").hidden = true;
    ocupar(false);
    for (const e of document.querySelectorAll("[aria-invalid]")) e.removeAttribute("aria-invalid");
    NUCLEOS.forEach(separar);
    const solvente = por("solvente").value;
    const sinais = Object.fromEntries(NUCLEOS.map((n) => [n, marcarSolvente(lerCaixa(n).sinais, n, TABELA.solventes[solvente])])
      .map(([n, lista]) => [n, lista.some((s) => !s.opcional) ? lista : null]));
    if (!sinais.c && !sinais.h) return recusar("Cole os sinais de ¹³C ou de ¹H que você mediu.", por("sinais-c").value || !por("sinais-h").value ? por("sinais-c") : por("sinais-h"));
    for (const n of NUCLEOS) {
      if (lerCaixa(n).nucleo === OUTRO[n]) return recusar(`O texto na caixa de ${Relatorio.NUCLEOS[n]} é de ${Relatorio.NUCLEOS[OUTRO[n]]}. Troque de caixa.`, por(`sinais-${n}`));
    }
    const textos = Object.fromEntries(NUCLEOS.map((n) => [n, sinais[n] ? por(`sinais-${n}`).value.trim() : ""]));
    const digitada = por("formula").value.trim();
    const formula = digitada ? Formula.hill(digitada) : null;
    if (digitada && !formula) return recusar("Não entendi a fórmula. Escreva como C9H11NO2.", por("formula"));

    ocupar(true);
    por("etapa").textContent = "Abrindo a base (demora só na primeira busca)";
    const nucleos = NUCLEOS.filter((n) => sinais[n]);
    const arquivos = Base.colecoes().flatMap((c) => [...nucleos, "m"].map((t) => `${c}-${t}`)).reduce((s, p) => s + INDICE.pacotes[p].arquivos, 0);
    let abertos = 0;
    try {
      // Um respiro para a página mostrar o andamento antes do trabalho pesado.
      await new Promise((pronto) => setTimeout(pronto, 20));
      let inicio = null;
      const esperar = andamento(minha);
      const achado = await Busca.procurar({ sinais, formula,
        esperar: (fracao) => {
          if (fracao > 0) inicio ??= performance.now();
          return esperar(fracao);
        },
        aoCarregar: () => { if (minha === rodada) por("barra").value = ++abertos / arquivos; } });
      if (!achado || minha !== rodada) return;
      const segundos = (performance.now() - (inicio ?? performance.now())) / 1000;
      const grupos = await agrupar(achado, formula);
      const prontos = await Promise.all(grupos.map((g, k) => completar(g, k + 1, achado.consultas, sinais)));
      if (minha !== rodada) return;
      ocupar(false);
      const quantas = Base.colecoes().reduce((s, c) => s + Math.max(...nucleos.map((n) => INDICE.pacotes[`${c}-${n}`].moleculas)), 0);
      total = `${formula ? `Comparado só com as moléculas ${Formula.bonita(formula)}, entre ${milhar(quantas)}` : `Comparado com ${milhar(quantas)} moléculas`}, em ${numero(Math.max(0.1, segundos), 1)} s.`;
      if (!prontos.length) {
        por("erro").textContent = formula ? `A base não tem molécula ${Formula.bonita(formula)} com sinais parecidos. Tente sem a fórmula.` : "Não achei nenhum espectro parecido na base.";
        return;
      }
      itens = prontos;
      pedido = { sinais, consultas: achado.consultas, solvente, formula, textos };
      [escolhido, todas, fixada, apontadas] = [itens[0], false, null, []];
      aba = escolhido.comparacoes[aba] ? aba : OUTRO[aba];
      por("resultados").hidden = false;
      por("sobre").textContent = total;
      mostrarLista();
      mostrarSinais();
      escreverRelatorio();
    } catch (erro) {
      if (minha !== rodada) return;
      console.error(erro);
      ocupar(false);
      por("erro").textContent = /Não consegui abrir/.test(erro.message)
        ? `${erro.message} Confira se a pasta dados está junto com a página.`
        : "A busca parou no meio. Se o computador estiver com pouca memória, feche outras abas e tente de novo.";
    }
  }

  // ---- Lista ----

  const desenho = (mol) => Estrutura.svg(mol, []).replace("Estrutura com a letra de cada sinal", "Desenho da estrutura");

  function cartaoDe(item) {
    if (item.cartao) return item.cartao;
    const figura = elemento("span", { className: "figura" });
    figura.innerHTML = desenho(item.mol);
    const nivel = Relatorio.nivel(item.nota);
    const varios = Object.keys(pedido.consultas).length > 1;
    const solventes = [...new Set(Object.values(item.comparacoes).map((c) => c.solvente).filter(Boolean))];
    item.cartao = elemento("button", { type: "button", className: `cartao${item.posicao === 1 ? " melhor" : ""}` },
      elemento("span", { className: "ordem", textContent: `${item.posicao}º` }), figura,
      elemento("b", { textContent: Formula.bonita(item.formula) }),
      elemento("span", { className: nivel.classe, textContent: nivel.nome }),
      ...Object.keys(pedido.consultas).map((n) => elemento("small", {
        textContent: (varios ? `${Relatorio.NUCLEOS[n]}: ` : "") + (item.resumos[n] ?? "a base não tem este espectro") })),
      elemento("small", { textContent: [plural(item.artigos.length, "fonte", "fontes"), ...solventes].join(" · ") }),
      elemento("small", { textContent: item.formas.size > 1 ? `${item.formas.size} formas estereoquímicas juntas` : "" }));
    item.cartao.addEventListener("click", () => {
      escolhido = item;
      [fixada, apontadas] = [null, []];
      if (!item.comparacoes[aba]) aba = OUTRO[aba];
      mostrarLista();
      mostrarSinais();
    });
    return item.cartao;
  }

  function mostrarLista() {
    const vistos = todas ? itens : itens.slice(0, PRIMEIROS);
    const cartoes = vistos.map((item) => {
      const cartao = cartaoDe(item);
      cartao.setAttribute("aria-pressed", String(item === escolhido));
      return cartao;
    });
    const lista = por("cartoes");
    if (cartoes.length !== lista.children.length || cartoes.some((c, k) => lista.children[k] !== c)) lista.replaceChildren(...cartoes);
    const escondidos = itens.length - vistos.length;
    por("ver-todas").hidden = !escondidos;
    por("ver-todas").textContent = `Mostrar mais ${escondidos}`;
  }

  // ---- Sinal por sinal ----

  function mostrarSinais() {
    const { comparacoes, smiles, mol, formula, posicao, artigos } = escolhido;
    for (const n of NUCLEOS) {
      por(`aba-${n}`).hidden = !comparacoes[n];
      por(`aba-${n}`).setAttribute("aria-pressed", String(n === aba));
    }
    const { linhas, artigo, solvente } = comparacoes[aba];
    por("qual").textContent = `${posicao}º da lista, ${Formula.bonita(formula)}. Espectro de ${Relatorio.NUCLEOS[aba]} em ${solvente || "solvente não informado"}, de ${Relatorio.fonte(artigo).nome}.`;
    levar?.({ smiles, ...pedido.textos, solvente: pedido.solvente });
    const casas = CASAS[aba];
    por("linhas").replaceChildren(...linhas.map((l, i) => {
      const celulas = [["Na base (ppm)", l.base || "–"], ["Diferença", l.diferencas.map((d) => comSinal(d, casas)).join("; ") || "–"]].map(([rotulo, texto]) => {
        const td = elemento("td", { textContent: texto });
        td.dataset.rotulo = rotulo;
        return td;
      });
      const tr = elemento("tr", { className: l.k === null ? "so-base" : "" },
        elemento("th", { scope: "row" }, elemento("button", { type: "button", textContent: l.meu || "–", ariaLabel: l.meu ? `Seu sinal ${l.meu}` : `Sinal ${l.base}, só na base` })),
        ...celulas, elemento("td", { textContent: l.situacao, className: `situacao ${l.classe}` }));
      tr.dataset.linhas = String(i);
      return tr;
    }));
    por("molecula").innerHTML = desenho(mol);
    por("fontes").replaceChildren(...artigos.slice(0, FONTES).map((a) => {
      const { nome, link } = Relatorio.fonte(a);
      return elemento("li", {}, !link ? nome : elemento("a", { href: link, target: "_blank", rel: "noreferrer", textContent: nome }));
    }));
    por("mais-fontes").textContent = artigos.length > FONTES ? `E mais ${artigos.length - FONTES}, na tabela CSV.` : "";
    desenharEspelho();
  }

  function desenharEspelho() {
    if (!escolhido || por("resultados").hidden) return;
    const { linhas, sinais } = escolhido.comparacoes[aba];
    const largura = Math.max(240, por("espelho").clientWidth);
    por("espelho").innerHTML = Espelho.svg(linhas, pedido.sinais[aba], sinais, { nucleo: aba, largura });
    destacar();
  }

  // ---- Destaque ----

  // Acende o sinal no espelho e na tabela.
  function destacar() {
    const acesas = apontadas.length ? apontadas : fixada?.split(" ") ?? [];
    for (const alvo of document.querySelectorAll("#sinais [data-linhas]")) {
      alvo.classList.toggle("aceso", alvo.dataset.linhas.split(" ").some((l) => acesas.includes(l)));
    }
  }

  function ligarDestaque() {
    const painel = por("sinais");
    const linhasDe = (alvo) => alvo?.closest?.("[data-linhas]")?.dataset.linhas ?? null;
    const apontar = (linhas) => {
      apontadas = linhas?.split(" ") ?? [];
      destacar();
    };
    painel.addEventListener("pointerover", (evento) => apontar(linhasDe(evento.target)));
    painel.addEventListener("pointerleave", () => apontar(null));
    painel.addEventListener("focusin", (evento) => apontar(linhasDe(evento.target)));
    painel.addEventListener("focusout", () => apontar(null));
    painel.addEventListener("click", (evento) => {
      const linhas = linhasDe(evento.target);
      if (!linhas) return;
      fixada = linhas === fixada ? null : linhas;
      apontadas = [];
      destacar();
    });
    document.addEventListener("keydown", (evento) => {
      if (evento.key !== "Escape") return;
      [fixada, apontadas] = [null, []];
      destacar();
    });
    new ResizeObserver(desenharEspelho).observe(por("espelho"));
  }

  // ---- Lista em texto ----

  function escreverRelatorio() {
    por("texto").value = Relatorio.texto(pedido, itens.slice(0, PRIMEIROS), total);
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
      const endereco = URL.createObjectURL(new Blob([Relatorio.csv(pedido, itens)], { type: "text/csv" }));
      const link = elemento("a", { href: endereco, download: "espectros-parecidos.csv" });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(endereco), 10000);
    });
  }

  // ---- Início ----

  por("solvente").append(...Object.entries(TABELA.solventes).map(([id, { nome }]) => new Option(nome, id)));
  por("solvente").value = "cdcl3";
  por("solvente").addEventListener("change", () => NUCLEOS.forEach((n) => mostrarLido(n)));
  por("form").addEventListener("submit", (evento) => {
    evento.preventDefault();
    buscar();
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
  por("ver-todas").addEventListener("click", () => {
    todas = true;
    mostrarLista();
    por("cartoes").children[PRIMEIROS]?.focus();
  });
  por("exemplos").append(...EXEMPLOS.map(({ rotulo, c, h }) => {
    const botao = elemento("button", { type: "button", textContent: rotulo });
    botao.addEventListener("click", () => {
      [por("sinais-c").value, por("sinais-h").value, por("solvente").value, por("formula").value] = [c, h, "cdcl3", ""];
      NUCLEOS.forEach((n) => mostrarLido(n));
      buscar();
    });
    return botao;
  }));
  ligarDestaque();
  ligarRelatorio();
  // Os sinais que vêm do botão "Abrir com" de outra ferramenta do Hub.
  const recebidos = window.AbrirCom?.recebidos();
  if (recebidos?.c || recebidos?.h) {
    [por("sinais-c").value, por("sinais-h").value, por("solvente").value] = [recebidos.c ?? "", recebidos.h ?? "", recebidos.solvente ?? ""];
    NUCLEOS.forEach((n) => mostrarLido(n, recebidos.solvente === undefined));
    buscar();
  }
})();

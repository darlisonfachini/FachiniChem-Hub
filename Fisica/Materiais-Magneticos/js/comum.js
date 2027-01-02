// Peças que os modos dividem: campos com unidade, listas, valores que andam com calma e cartões.
const Comum = (() => {
  const { criar, deNumero } = Ficha;
  const { fracao, raiz, linha, tabela, cartao } = Formula;
  const { formatar } = Unidades;
  const UNIDADES = {
    m: [["nm", 1e-9], ["µm", 1e-6], ["mm", 1e-3], ["cm", 0.01], ["m", 1], ["km", 1e3]],
    V: [["mV", 1e-3], ["V", 1], ["kV", 1e3], ["MV", 1e6]],
    A: [["µA", 1e-6], ["mA", 1e-3], ["A", 1], ["kA", 1e3]],
    F: [["fF", 1e-15], ["pF", 1e-12], ["nF", 1e-9], ["µF", 1e-6], ["mF", 1e-3], ["F", 1]],
    C: [["fC", 1e-15], ["pC", 1e-12], ["nC", 1e-9], ["µC", 1e-6], ["mC", 1e-3], ["C", 1]],
    Ω: [["mΩ", 1e-3], ["Ω", 1], ["kΩ", 1e3], ["MΩ", 1e6]],
    T: [["µT", 1e-6], ["mT", 1e-3], ["T", 1]],
    s: [["µs", 1e-6], ["ms", 1e-3], ["s", 1]],
    Hz: [["Hz", 1], ["kHz", 1e3], ["MHz", 1e6]]
  };
  const limpo = valor => Number(valor.toPrecision(10));
  // Arredonda para um milésimo da potência de dez do tamanho.
  function emPassos(valor, tamanho) {
    const passo = 10 ** (Math.floor(Math.log10(tamanho)) - 3);
    return limpo(Math.round(valor / passo) * passo);
  }

  // Um campo com unidade. unidades: um nome da lista acima, ou [[nome, fator]].
  function campo(rotulo, unidade, [menor, maior], faixa, valor, aoMudar, extras = {}) {
    const lista = typeof unidade === "string" ? (UNIDADES[unidade] || [[unidade, 1]]) : unidade;
    const base = typeof unidade === "string" ? unidade : (lista.find(([, fator]) => fator === 1) || lista[0])[0];
    return deNumero({ rotulo, base, unidades: lista, menor, maior, faixa, valor, aoMudar: novo => aoMudar(novo === "" ? "" : limpo(novo)), ...extras });
  }
  // Área e outras unidades sem prefixo comum: "cm²" não é um prefixo de "m²".
  function comLista(rotulo, lista, [menor, maior], faixa, valor, aoMudar) {
    const feito = deNumero({ rotulo, base: "", unidades: lista, menor, maior, faixa, valor, aoMudar: novo => aoMudar(limpo(novo)) });
    return feito;
  }
  function escolha(rotulo, opcoes, valor, aoMudar) {
    const caixa = criar("div");
    const nome = criar("label", "", rotulo);
    const lista = criar("select");
    for (const [chave, texto] of opcoes) lista.add(new Option(texto, chave));
    lista.value = String(valor);
    lista.addEventListener("change", () => aoMudar(lista.value));
    lista.id = `escolha-${++contador}`;
    nome.htmlFor = lista.id;
    caixa.append(nome, lista);
    return { caixa, lista, atualizar(novo) { lista.value = String(novo); } };
  }
  let contador = 0;
  // Dois ou mais botões, um só ligado. opcoes: [[valor, nome]].
  function interruptor(opcoes, aoMudar, rotulo = "") {
    const caixa = criar("div", "interruptor");
    caixa.setAttribute("role", "group");
    if (rotulo) caixa.setAttribute("aria-label", rotulo);
    const botoes = opcoes.map(([valor, nome]) => [valor, Ficha.botao(nome, () => aoMudar(valor))]);
    caixa.append(...botoes.map(([, b]) => b));
    return { caixa, atualizar(atual) { for (const [valor, b] of botoes) b.setAttribute("aria-pressed", String(valor === atual)); } };
  }
  // Uma régua com o nome e o valor ao lado.
  function regua(rotulo, { menor, maior, passo = "any", valor, aoMudar, aoSoltar, texto }) {
    const caixa = criar("label", "com-regua");
    const nome = criar("span");
    const entrada = criar("input", "regua curta");
    Object.assign(entrada, { type: "range", min: menor, max: maior, step: passo, value: valor });
    entrada.setAttribute("aria-label", rotulo);
    const dizer = agora => {
      nome.textContent = `${rotulo}: ${texto(agora)}`;
      entrada.setAttribute("aria-valuetext", texto(agora));
    };
    entrada.addEventListener("input", () => { dizer(Number(entrada.value)); aoMudar(Number(entrada.value)); });
    entrada.addEventListener("change", () => aoSoltar?.(Number(entrada.value)));
    dizer(valor);
    caixa.append(nome, entrada);
    return { caixa, entrada, atualizar(novo) { entrada.value = novo; dizer(novo); } };
  }
  // Junta campos em uma ficha. lista: [[campo, () => valor atual]].
  function ficha(quadro, titulo, lista) {
    quadro.append(...lista.map(([cada]) => cada.caixa || cada));
    return { titulo: typeof titulo === "function" ? titulo : () => titulo, atualizar() { for (const [cada, ler] of lista) if (ler) cada.atualizar(ler()); } };
  }

  // Valores que andam até o alvo. vai(nome, alvo) devolve o de agora; mexendo diz se algum ainda anda.
  function suaves(demora = 0.13) {
    const valores = new Map();
    let passo = 0;
    const eles = {
      mexendo: false,
      comecar(dt) { passo = dt; eles.mexendo = false; },
      vai(nome, alvo, escala = Math.abs(alvo) || 1) {
        const antes = valores.get(nome);
        if (antes === undefined || !Number.isFinite(antes) || Ciclo.parado()) {
          valores.set(nome, alvo);
          return alvo;
        }
        const agora = antes + (alvo - antes) * (1 - Math.exp(-passo / demora));
        const chegou = Math.abs(agora - alvo) < 1e-3 * escala;
        valores.set(nome, chegou ? alvo : agora);
        if (!chegou) eles.mexendo = true;
        return chegou ? alvo : agora;
      },
      por(nome, valor) { valores.set(nome, valor); },
      esquecer() { valores.clear(); }
    };
    return eles;
  }
  // Números espalhados, sempre os mesmos.
  const sorteio = (n, k = 1) => Math.abs(Math.sin(12.9898 * (n + 1) + 78.233 * k) * 43758.5453) % 1;

  // [[título, html, aberto?]] em cartões numerados.
  const cartoes = lista => lista.filter(Boolean).map(([titulo, conteudo, aberto], n) => cartao(n + 1, titulo, conteudo, aberto));
  const metros = (valor, algarismos = 4) => Unidades.comprimento(valor, algarismos);
  const u = (valor, unidade, algarismos = 4) => formatar(valor, unidade, algarismos);
  const n4 = (valor, algarismos = 4) => Numeros.formatar(valor, algarismos);
  const limita = (valor, menor, maior) => Math.min(maior, Math.max(menor, valor));
  const entre = (valor, menor, maior) => typeof valor === "number" && valor >= menor && valor <= maior;

  return { UNIDADES, limpo, emPassos, campo, comLista, escolha, interruptor, regua, ficha, suaves, sorteio, cartoes, metros, u, n4, limita, entre, fracao, raiz, linha, tabela };
})();

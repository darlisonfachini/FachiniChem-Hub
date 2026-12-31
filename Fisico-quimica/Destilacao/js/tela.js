// Lê os campos, chama o cálculo e mostra o resultado. Tudo é refeito a cada mudança, sem botão de calcular.
(() => {
  const pegar = id => document.getElementById(id);
  const valorDe = id => pegar(id).value;
  // Diferença, em kPa, a partir da qual a página avisa que o NRTL está fora da pressão do ajuste.
  const PERTO_DO_AJUSTE = 0.5;
  const FASES = { minimo: "de mínimo: ferve abaixo dos dois componentes", maximo: "de máximo: ferve acima dos dois componentes" };

  let sistema = null;
  let equilibrio = null; // curva, azeótropo e os dois diagramas
  let resultadoColuna = null;
  let colunaEditada = false; // depois que a pessoa mexe na coluna, o exemplo de cada par não entra mais
  const MEU = "meu"; // valor da opção "Outro líquido"

  const fixo = (numero, casas) => {
    const texto = numero.toFixed(casas);
    return (Number(texto) === 0 ? texto.replace("-", "") : texto).replace(".", ",").replace("-", "−");
  };
  // Sem o que vem entre parênteses, para caber nos eixos. Só vira minúscula o que não é sigla: "MTBE" fica como está.
  const curto = nome => nome.replace(/ \(.*\)$/, "") || nome;
  const minuscula = nome => /^[A-ZÀ-Ý][a-zà-ÿ]/.test(nome) ? nome[0].toLowerCase() + nome.slice(1) : nome;
  const primeiro = () => minuscula(curto(sistema.um.nome));
  const segundo = () => minuscula(curto(sistema.dois.nome));
  const nomeModelo = () => sistema.modelo === "ideal" ? "ideal" : sistema.par.laar ? "van Laar" : "NRTL";
  const titulo = () => [
    `${curto(sistema.um.nome)} / ${segundo()}`,
    `${Numeros.formatar(sistema.pressao, 6).replace(/,?0+$/, "")} kPa`,
    nomeModelo()
  ];

  // --- Campos ---

  function avisar(id, texto, ruim) {
    const aviso = pegar(`aviso-${id}`);
    aviso.textContent = texto;
    aviso.classList.toggle("ruim", ruim);
    pegar(id).setAttribute("aria-invalid", String(ruim));
  }

  // "aceita" recebe o número; "faixa" é o texto que explica o que é aceito. Com "calmo", um campo ainda vazio não
  // aparece como erro.
  function lerCampo(id, faixa, aceita, calmo = false) {
    const texto = valorDe(id).trim();
    const valor = Numeros.ler(texto);
    if (texto === "" && calmo) avisar(id, "", false);
    else if (texto === "") avisar(id, `Preencha com ${faixa}.`, true);
    else if (valor === null) avisar(id, `Isto não é um número. Use ${faixa}.`, true);
    else if (!aceita(valor)) avisar(id, `Fora da faixa. Use ${faixa}.`, true);
    else {
      avisar(id, /^[^.,]*\.\d{3}$/.test(texto) ? `Lido como ${fixo(valor, 3)}: o ponto vale como vírgula.` : "", false);
      return valor;
    }
    return null;
  }

  // --- Escolha dos líquidos e dados do usuário ---

  const nomeDoPar = () => `${valorDe("liquido-1")}/${valorDe("liquido-2")}`;
  const listaDeLiquidos = Object.entries(Dados.componentes)
    .map(([id, { nome }]) => ({ id, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  function grupo(nome, itens) {
    const caixa = document.createElement("optgroup");
    caixa.label = nome;
    caixa.append(...itens.map(({ id, nome: texto }) => new Option(texto, id)));
    return caixa;
  }
  const foraDaLista = () => grupo("Fora da lista", [{ id: MEU, nome: "Outro líquido (você informa)" }]);

  // A segunda lista mostra primeiro o que já tem dados com o líquido 1.
  function preencherSegundo() {
    const um = valorDe("liquido-1");
    const antes = valorDe("liquido-2");
    const grupos = { direto: [], baixo: [], sem: [] };
    for (const liquido of listaDeLiquidos) {
      if (liquido.id === um) continue;
      const par = Calculo.parDaLista(um, liquido.id);
      if (!par) grupos.sem.push(liquido);
      else if (Calculo.dentroDaFaixa(Calculo.montar(`${um}/${liquido.id}`, Calculo.PRESSAO.ajuste, "nrtl"))) grupos.direto.push(liquido);
      else grupos.baixo.push(liquido);
    }
    const partes = [["Com dados do par", grupos.direto], ["Com dados do par, só abaixo de 1 atm", grupos.baixo], ["Sem dados do par", grupos.sem]];
    pegar("liquido-2").replaceChildren(...partes.filter(([, itens]) => itens.length).map(([nome, itens]) => grupo(nome, itens)), foraDaLista());
    if (antes && antes !== um || antes === MEU) pegar("liquido-2").value = antes;
  }

  // Os dados digitados valem para um par só; ao trocar de par, eles saem.
  function trocarPar() {
    for (const id of ["az-t", "az-composicao", "b12", "b21"]) pegar(id).value = "";
    pegar("az-pressao").value = "101,325";
    pegar("alfa").value = "0,3";
    ajustarModelo();
  }

  function ajustarModelo() {
    const par = Calculo.parDaLista(valorDe("liquido-1"), valorDe("liquido-2"));
    const opcao = pegar("modelo").options[0];
    opcao.disabled = !par;
    opcao.textContent = !par ? "Da lista: não há" : par.azeotropo ? "Da lista: azeótropo tabelado" : "Da lista: NRTL";
    if (par && valorDe("modelo") !== "ideal") pegar("modelo").value = "lista";
    if (!par && valorDe("modelo") === "lista") pegar("modelo").value = "azeotropo";
  }

  function mostrarFormularios() {
    for (const n of [1, 2]) {
      pegar(`meu-${n}`).hidden = valorDe(`liquido-${n}`) !== MEU;
      document.querySelectorAll(`[data-forma-${n}]`).forEach(item => {
        item.hidden = item.getAttribute(`data-forma-${n}`) !== valorDe(`forma-${n}`);
      });
    }
    const modelo = valorDe("modelo");
    pegar("meu-azeotropo").hidden = modelo !== "azeotropo";
    pegar("meu-nrtl").hidden = modelo !== "nrtl";
    pegar("falta-par").hidden = modelo === "ideal" || !pegar("modelo").options[0].disabled;
    pegar("aviso-local").hidden = !document.querySelector(".meu:not([hidden])");
  }

  const qualquer = () => true;
  const entre = (menor, maior) => valor => valor >= menor && valor <= maior;

  // Devolve o líquido, ou null se falta algum dado ou se ele não serve.
  function lerLiquido(n) {
    const id = valorDe(`liquido-${n}`);
    if (id !== MEU) return Dados.componentes[id];
    const ler = (nome, faixa, aceita) => lerCampo(`${nome}-${n}`, faixa, aceita, true);
    const resumo = pegar(`resumo-${n}`);
    resumo.textContent = "";
    resumo.classList.remove("erro");
    const nome = valorDe(`nome-${n}`).trim() || `Líquido ${n}`;
    const massaMolar = ler("massaMolar", "um valor de 2 a 2000 g/mol", entre(2, 2000));
    const porAntoine = valorDe(`forma-${n}`) === "antoine";
    const unidade = valorDe(`unidade-t-${n}`) === "K" ? "K" : "°C";
    const dados = porAntoine ? {
      A: ler("A", "o número da tabela", qualquer), B: ler("B", "um número maior que 0", valor => valor > 0), C: ler("C", "o número da tabela", qualquer),
      minima: ler("minima", `uma temperatura em ${unidade}`, qualquer), maxima: ler("maxima", `uma temperatura em ${unidade}`, qualquer)
    } : {
      fervura: ler("fervura", "um valor de −20 a 300 °C", entre(-20, 300)), entalpia: ler("entalpia", "um valor de 5 a 200 kJ/mol", entre(5, 200))
    };
    if (massaMolar === null || Object.values(dados).includes(null)) return null;
    try {
      const liquido = porAntoine
        ? Calculo.liquidoPorAntoine({ nome, massaMolar, ...dados, logaritmo: valorDe(`logaritmo-${n}`), pressao: valorDe(`unidade-p-${n}`), temperatura: valorDe(`unidade-t-${n}`) })
        : Calculo.liquidoPorEntalpia({ nome, massaMolar, ...dados });
      resumo.textContent = porAntoine
        ? `Com estes dados, ferve a ${fixo(liquido.fervura, 1)} °C a 1 atm. Confira com o valor que você conhece.`
        : `A conta vale de ${fixo(liquido.minima, 0)} a ${fixo(liquido.maxima, 0)} °C.`;
      return liquido;
    } catch (erro) {
      resumo.textContent = erro.message;
      resumo.classList.add("erro");
      return null;
    }
  }

  // Devolve undefined quando vale o par da lista, e null se falta algum dado.
  function lerPar(um, dois) {
    const modelo = valorDe("modelo");
    pegar("aviso-azeotropo").textContent = "";
    if (modelo === "azeotropo") {
      const temperatura = lerCampo("az-t", "um valor de −50 a 300 °C", entre(-50, 300), true);
      const parte = lerCampo("az-composicao", "um valor entre 0 e 100%", valor => valor > 0 && valor < 100, true);
      const pressao = lerCampo("az-pressao", "um valor de 1 a 1000 kPa", entre(1, 1000));
      if (temperatura === null || parte === null || pressao === null || !um || !dois) return null;
      const azeotropo = { temperatura, pressao, ...(valorDe("az-unidade") === "massa" ? { massa: parte } : { fracao: parte / 100 }) };
      try {
        const foraDaFaixa = [um, dois].find(({ minima, maxima }) => temperatura < minima || temperatura > maxima);
        if (foraDaFaixa) throw new Error(`Nesta temperatura, a pressão de vapor de ${minuscula(curto(foraDaFaixa.nome))} não é conhecida: ela vale de ${fixo(foraDaFaixa.minima, 0)} a ${fixo(foraDaFaixa.maxima, 0)} °C.`);
        return { azeotropo, laar: Calculo.vanLaar({ um, dois }, azeotropo), meu: true };
      } catch (erro) {
        pegar("aviso-azeotropo").textContent = erro.message;
        return null;
      }
    }
    if (modelo === "nrtl") {
      const unidade = valorDe("b-unidade");
      const cabe = valor => Math.abs(Calculo.parPorNrtl({ b12: valor, b21: 0, alfa: 0.3, unidade }).b12) <= 5000;
      const faixa = `um número em ${unidade} que, dividido por R, não passe de 5000 K`;
      const b12 = lerCampo("b12", faixa, cabe, true);
      const b21 = lerCampo("b21", faixa, cabe, true);
      const alfa = lerCampo("alfa", "um valor de 0,01 a 1", entre(0.01, 1));
      return b12 === null || b21 === null || alfa === null ? null : { ...Calculo.parPorNrtl({ b12, b21, alfa, unidade }), meu: true };
    }
    return undefined;
  }

  // O que era do líquido 1 passa a ser do 2, inclusive o que foi digitado.
  function inverterLiquidos() {
    const [um, dois] = [valorDe("liquido-1"), valorDe("liquido-2")];
    const modelo = valorDe("modelo");
    pegar("meu-1").querySelectorAll("input, select").forEach(campo => {
      const outro = pegar(campo.id.replace(/1$/, "2"));
      [campo.value, outro.value] = [outro.value, campo.value];
    });
    pegar("liquido-1").value = dois;
    preencherSegundo();
    pegar("liquido-2").value = um;
    ajustarModelo();
    pegar("modelo").value = modelo;
    [pegar("b12").value, pegar("b21").value] = [valorDe("b21"), valorDe("b12")];
    const parte = Numeros.ler(valorDe("az-composicao"));
    if (parte !== null) pegar("az-composicao").value = String(Number((100 - parte).toFixed(6))).replace(".", ",");
    colunaEditada = false;
    refazerTudo();
  }

  // --- Equilíbrio ---

  function montarSistema() {
    const { minima, maxima } = Calculo.PRESSAO;
    const pressao = lerCampo("pressao", `um valor de ${minima} a ${maxima} kPa`, entre(minima, maxima));
    const [um, dois] = [1, 2].map(lerLiquido);
    const par = lerPar(um, dois);
    if (!um || !dois) return `Preencha os dados do líquido ${um ? 2 : 1} para ver o equilíbrio.`;
    if (par === null) return "Preencha os dados do par, ou escolha o modelo ideal, para ver o equilíbrio.";
    if (pressao === null) return "Corrija a pressão para ver o equilíbrio.";
    // Um nome para cada líquido, mesmo que os dois sejam do usuário.
    const liquidos = { "liquido-1": um, "liquido-2": dois };
    const doUsuario = nomeDoPar().split("/").includes(MEU);
    try {
      sistema = Calculo.criarSistema(doUsuario ? "liquido-1/liquido-2" : nomeDoPar(), pressao, valorDe("modelo") === "ideal" ? "ideal" : "nrtl", { liquidos, par });
      return "";
    } catch (erro) {
      if (erro.campo) avisar(erro.campo, erro.message, true);
      else pegar("erro-dados").textContent = erro.message;
      return erro.campo ? "Corrija a pressão para ver o equilíbrio." : "Corrija os dados para ver o equilíbrio.";
    }
  }

  function refazerTudo() {
    sistema = null;
    equilibrio = null;
    pegar("erro-dados").textContent = "";
    mostrarFormularios();
    const falta = montarSistema();
    pegar("equilibrio").hidden = !sistema;
    if (!sistema) {
      pegar("azeotropo").textContent = "";
      pegar("azeotropo-detalhe").textContent = falta;
      pegar("aviso-fases").hidden = true;
      pegar("aviso-modelo").hidden = true;
      refazerColuna();
      return;
    }
    equilibrio = {
      curva: Calculo.curva(sistema, 200),
      azeotropo: Calculo.azeotropo(sistema),
      trecho: Calculo.duasFasesLiquidas(sistema)
    };
    mostrarAvisoDoModelo();
    mostrarAzeotropo();
    if (!colunaEditada) preencherExemplo();
    desenharEquilibrio();
    refazerColuna();
  }

  function mostrarAvisoDoModelo() {
    const { par, modelo, pressao, um, dois } = sistema;
    const recados = [];
    const pressaoDoAjuste = par && par.azeotropo ? par.azeotropo.pressao : Calculo.PRESSAO.ajuste;
    if (modelo === "ideal") {
      recados.push("O modelo ideal ignora as interações entre os componentes e nunca mostra azeótropo. "
        + (par ? "Use-o só para comparar." : "Este par não está na lista: ele pode ter um azeótropo que não aparece aqui."));
    } else {
      if (par.laar) recados.push(`Curva montada só com o azeótropo ${par.meu ? "que você informou" : "tabelado"}, pela equação de van Laar. Perto dele, ela é boa; longe, é uma estimativa. Em 22 pares em que foi possível comparar com o NRTL, a diferença chegou a 5 °C na ebulição e a 0,10 em y.`);
      if (!(par.meu && !par.laar) && Math.abs(pressao - pressaoDoAjuste) > PERTO_DO_AJUSTE) {
        recados.push(`Os parâmetros do modelo ${par.laar ? "saíram de uma medida" : "foram ajustados"} a ${Numeros.formatar(pressaoDoAjuste, 6).replace(/,?0+$/, "")} kPa. Nesta pressão, o resultado é uma extrapolação.`);
      }
    }
    for (const liquido of [um, dois]) {
      if (liquido.aproximado) recados.push(`A pressão de vapor de ${minuscula(curto(liquido.nome))} vem só da entalpia de vaporização. Na mesma conta com os líquidos da lista, o erro chegou a 10% no fim da faixa.`);
    }
    pegar("aviso-modelo").hidden = !recados.length;
    pegar("aviso-modelo").textContent = recados.join(" ");
  }

  const porCento = valor => `${fixo(valor, Math.abs(valor - Math.round(valor)) > 1e-6 ? 1 : 0)}%`;

  // Compara o azeótropo previsto com o tabelado. Devolve o texto e se o previsto merece desconfiança.
  function compararComTabela(azeotropo) {
    const { par, pressao, modelo, um, dois } = sistema;
    if (modelo === "ideal" || par.meu) return { texto: "", duvida: false };
    const noAjuste = Math.abs(pressao - Calculo.PRESSAO.ajuste) <= 0.01;
    if (par.azeotropo) return { texto: noAjuste ? " É o valor tabelado, de onde a curva foi montada." : "", duvida: false };
    const { literatura } = par;
    if (literatura && literatura.nenhum) {
      return azeotropo
        ? { texto: " As compilações não registram azeótropo neste par: o previsto deve ser só imprecisão do modelo.", duvida: true }
        : { texto: " As compilações também não registram azeótropo.", duvida: false };
    }
    if (literatura && noAjuste) {
      const valor = `${fixo(literatura.temperatura, 1)} °C e ${porCento(literatura.massa)} em massa`;
      if (!azeotropo) return { texto: ` Mas a literatura registra um azeótropo, a ${valor}, que este modelo não prevê.`, duvida: true };
      const longe = Math.abs(literatura.temperatura - azeotropo.t) > 1.5 || Math.abs(literatura.massa - 100 * azeotropo.massa) > 6;
      return { texto: ` Na literatura: ${valor}.${longe ? " A diferença é grande: prefira o valor medido." : ""}`, duvida: longe };
    }
    const pertoDoPuro = azeotropo && Math.min(...[um, dois].map(liquido => Math.abs(Calculo.ebulicao(liquido, pressao) - azeotropo.t))) < 0.3;
    return pertoDoPuro && !literatura
      ? { texto: " Ele ferve a menos de 0,3 °C de um dos líquidos puros: pode ser só imprecisão do modelo.", duvida: true }
      : { texto: "", duvida: false };
  }

  function mostrarAzeotropo() {
    const { azeotropo, trecho } = equilibrio;
    const { texto, duvida } = compararComTabela(azeotropo);
    if (!azeotropo) {
      pegar("azeotropo").textContent = "Sem azeótropo";
      pegar("azeotropo-detalhe").textContent = (sistema.modelo === "ideal"
        ? "É o que o modelo ideal diz sempre, mesmo quando o par real tem um."
        : "O vapor é sempre mais rico no componente mais volátil do que o líquido.") + texto;
    } else {
      pegar("azeotropo").textContent = `Azeótropo em x = ${fixo(azeotropo.x, 4)}, a ${fixo(azeotropo.t, 2)} °C`;
      pegar("azeotropo-detalhe").textContent = `${fixo(100 * azeotropo.massa, 1)}% de ${primeiro()} em massa. Azeótropo ${FASES[azeotropo.tipo]}.${texto}`;
    }
    pegar("aviso-fases").hidden = !trecho;
    pegar("azeotropo").classList.toggle("duvidoso", duvida || Boolean(trecho && azeotropo));
    if (trecho) {
      const dentro = azeotropo && azeotropo.x > trecho.inicio && azeotropo.x < trecho.fim;
      pegar("aviso-fases").textContent = `Entre x = ${fixo(trecho.inicio, 2)} e ${fixo(trecho.fim, 2)}, este modelo fica ambíguo: em parte do trecho, ele prevê duas fases líquidas, que a ferramenta não calcula. `
        + (dentro ? "O azeótropo cai nesse trecho: use os valores dali com cautela." : "Use os valores desse trecho com cautela.");
    }
  }

  function desenharEquilibrio() {
    const dados = { ...equilibrio, titulo: titulo(), nomeDoPrimeiro: primeiro() };
    equilibrio.txy = Grafico.temperatura(pegar("txy"), dados);
    equilibrio.yx = Grafico.composicao(pegar("yx"), dados);
    mostrarPonto();
  }

  function mostrarPonto() {
    const porTemperatura = valorDe("modo") === "t";
    document.querySelectorAll("[data-modo]").forEach(item => { item.hidden = !porTemperatura; });
    pegar("x").parentElement.hidden = porTemperatura;
    const { texto, ponto } = porTemperatura ? pontoPorTemperatura() : pontoPorComposicao();
    pegar("resposta-ponto").textContent = texto;
    equilibrio.txy.mostrar(ponto);
    equilibrio.yx.mostrar(ponto);
  }

  function pontoPorComposicao() {
    const x = lerCampo("x", "um valor de 0 a 1", valor => valor >= 0 && valor <= 1);
    if (x === null) return { texto: "", ponto: {} };
    const { t, y } = Calculo.bolha(sistema, x);
    return { texto: `O líquido começa a ferver a ${fixo(t, 2)} °C, e o primeiro vapor tem y = ${fixo(y, 4)}.`, ponto: { x, y, t } };
  }

  function pontoPorTemperatura() {
    const z = lerCampo("z", "um valor entre 0 e 1", valor => valor > 0 && valor < 1);
    const [menor, maior] = equilibrio.txy.limites;
    const t = lerCampo("t", `uma temperatura de ${fixo(menor, 0)} a ${fixo(maior, 0)} °C`, valor => valor >= menor && valor <= maior);
    if (z === null || t === null) return { texto: "", ponto: {} };
    const estado = Calculo.separar(sistema, z, t);
    const faixa = `Esta mistura ferve de ${fixo(Calculo.bolha(sistema, z).t, 2)} a ${fixo(Calculo.orvalho(sistema, z).t, 2)} °C.`;
    const textos = {
      liquido: `Tudo líquido. ${faixa}`,
      vapor: `Tudo vapor. ${faixa}`,
      indefinida: "Sem resultado: o ponto cai no trecho em que o modelo fica ambíguo, por prever duas fases líquidas."
    };
    if (estado.fase !== "duas") return { texto: textos[estado.fase], ponto: { t, z } };
    return {
      texto: `Duas fases: líquido com x = ${fixo(estado.x, 4)} e vapor com y = ${fixo(estado.y, 4)}. ${fixo(100 * estado.vapor, 1)}% dos mols estão no vapor. ${faixa}`,
      ponto: { ...estado, t, z }
    };
  }

  function clicar(svg, diagrama, evento) {
    const caixa = svg.getBoundingClientRect();
    const preso = (valor, menor, maior) => Math.min(maior, Math.max(menor, valor));
    const { escala, limites } = equilibrio[diagrama];
    const x = escala.valorX(evento.clientX - caixa.left);
    if (valorDe("modo") === "t" && diagrama === "txy") {
      pegar("z").value = fixo(preso(x, 0.001, 0.999), 3);
      pegar("t").value = fixo(preso(escala.valorY(evento.clientY - caixa.top), ...limites), 2);
    } else {
      pegar("modo").value = "x";
      pegar("x").value = fixo(preso(x, 0, 1), 3);
    }
    mostrarPonto();
  }

  // --- Coluna ---

  // Uma separação possível para cada par, para a primeira vista não ser uma recusa.
  function preencherExemplo() {
    const { azeotropo, trecho } = equilibrio;
    let exemplo = { zF: 0.5, xD: 0.95, xB: 0.05 };
    if (trecho || azeotropo && azeotropo.tipo === "minimo") {
      const teto = Math.min(azeotropo ? azeotropo.x : 1, trecho ? trecho.yMenor : 1);
      const xD = teto < 0.3 ? teto * 0.92 : Math.floor(teto * 0.92 * 20) / 20;
      exemplo = teto < 0.3 ? { zF: xD * 0.4, xD, xB: xD * 0.05 } : { zF: Math.round(xD * 25) / 100, xD, xB: 0.02 };
    } else if (azeotropo) {
      const xB = Math.ceil(azeotropo.x * 20 + 1) / 20;
      const resto = 1 - azeotropo.x;
      exemplo = xB > 0.85
        ? { zF: 1 - resto * 0.5, xD: 1 - resto * 0.08, xB: 1 - resto * 0.85 }
        : { zF: Math.round((xB + 0.95) * 50) / 100, xD: 0.95, xB };
    }
    // Onde o vapor é muito mais rico que o líquido, a alimentação precisa ser mais pobre, para a coluna ter o que fazer.
    const curva = Calculo.curvaDe(sistema);
    if (!(azeotropo && azeotropo.tipo === "maximo") && curva.y(exemplo.zF) > 0.9 * exemplo.xD) {
      const zF = curva.x(0.7 * exemplo.xD);
      if (zF > 0.0005) exemplo = { ...exemplo, zF, xB: zF / 10 };
    }
    const casas = valor => Math.abs(valor * 100 - Math.round(valor * 100)) < 1e-9 ? 2 : 4;
    for (const [id, valor] of Object.entries(exemplo)) pegar(id).value = fixo(valor, casas(valor));
  }

  function lerColuna() {
    const fracao = id => lerCampo(id, "uma fração entre 0 e 1", valor => valor > 0 && valor < 1);
    const multiplo = valorDe("tipo-refluxo") === "multiplo";
    const dados = {
      zF: fracao("zF"), xD: fracao("xD"), xB: fracao("xB"),
      q: lerCampo("q", "um valor de 0 a 1", valor => valor >= 0 && valor <= 1),
      [multiplo ? "multiplo" : "R"]: multiplo
        ? lerCampo("refluxo", "um valor maior que 1, até 100", valor => valor > 1 && valor <= 100)
        : lerCampo("refluxo", "um valor maior que 0, até 1000", valor => valor > 0 && valor <= 1000)
    };
    return Object.values(dados).includes(null) ? null : dados;
  }

  function refazerColuna() {
    resultadoColuna = null;
    let recado = "";
    const dados = lerColuna();
    if (!sistema) recado = "Complete os dados do par, acima, para calcular a coluna.";
    else if (!dados) recado = "Corrija os campos da coluna.";
    else {
      try {
        resultadoColuna = { dados, ...Calculo.coluna(sistema, dados) };
      } catch (erro) {
        recado = erro.message;
      }
    }
    pegar("erro-coluna").textContent = recado;
    pegar("coluna").hidden = !resultadoColuna;
    pegar("estagios").textContent = resultadoColuna ? `${resultadoColuna.estagios} estágios teóricos` : "";
    if (resultadoColuna) mostrarColuna();
  }

  function mostrarColuna() {
    const { estagios, comFracao, alimentacao, minimo, R, total, pontos } = resultadoColuna;
    const itens = [
      ["Pratos, sem o refervedor", String(estagios - 1)],
      ["Estágios, com a fração", fixo(comFracao, 2)],
      ["Alimentação no estágio", `${alimentacao}, a partir do topo`],
      ["Refluxo mínimo", Numeros.formatar(minimo)],
      ["Refluxo usado", Numeros.formatar(R)],
      ["Estágios em refluxo total", String(total)]
    ];
    pegar("numeros-coluna").replaceChildren(...itens.map(([nome, valor]) => {
      const grupo = document.createElement("div");
      grupo.append(elemento("dt", nome), elemento("dd", valor));
      return grupo;
    }));
    const cantos = pontos.filter((_, i) => i % 2 === 1);
    pegar("lista-estagios").replaceChildren(...cantos.map(({ x, y }, i) => {
      const linha = document.createElement("tr");
      const nome = i + 1 === estagios ? `${i + 1} (refervedor)` : String(i + 1);
      linha.append(elemento("td", nome), elemento("td", fixo(x, 4)), elemento("td", fixo(y, 4)));
      return linha;
    }));
    desenharColuna();
  }

  function desenharColuna() {
    Grafico.mccabe(pegar("mccabe"), {
      curva: equilibrio.curva, coluna: resultadoColuna, dados: resultadoColuna.dados,
      titulo: titulo(), nomeDoPrimeiro: primeiro()
    });
  }

  function elemento(nome, texto) {
    const item = document.createElement(nome);
    item.textContent = texto;
    return item;
  }

  // --- Exportação ---

  function baixar(nome, tipo, texto) {
    const endereco = URL.createObjectURL(new Blob([texto], { type: tipo }));
    const link = document.createElement("a");
    link.href = endereco;
    link.download = nome;
    document.body.append(link);
    link.click();
    link.remove();
    // Um tempo antes de soltar o endereço: alguns navegadores ainda estão lendo o arquivo.
    setTimeout(() => URL.revokeObjectURL(endereco), 10000);
  }

  const semAcento = texto => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const nomeDoArquivo = final => `${[primeiro(), segundo()].map(semAcento).join("-")}-${sistema.pressao}kPa-${semAcento(nomeModelo())}-${final}`;

  function baixarSvg(id, final) {
    const copia = pegar(id).cloneNode(true);
    copia.removeAttribute("aria-labelledby");
    baixar(nomeDoArquivo(final), "image/svg+xml", new XMLSerializer().serializeToString(copia));
  }

  function baixarCurva() {
    const numero = valor => String(Number(valor.toPrecision(10))).replace(".", ",");
    const linhas = equilibrio.curva.map(({ x, y, t }) => [x, y, t].map(numero).join(";"));
    const nome = primeiro().replace(/;/g, ",");
    const cabecalho = `x de ${nome} no líquido;y de ${nome} no vapor;Temperatura (°C)`;
    const origem = `${[primeiro(), segundo()].join(" / ").replace(/;/g, ",")};${numero(sistema.pressao)} kPa;${nomeModelo()}`;
    baixar(nomeDoArquivo("curva.csv"), "text/csv", "\uFEFF" + [origem, cabecalho, ...linhas].join("\r\n") + "\r\n");
  }

  // --- Ligações ---

  pegar("liquido-1").append(grupo("Da lista", listaDeLiquidos), foraDaLista());
  pegar("liquido-1").value = "etanol";
  preencherSegundo();
  pegar("liquido-2").value = "agua";
  trocarPar();
  document.querySelectorAll("form").forEach(form => form.addEventListener("submit", evento => evento.preventDefault()));
  pegar("dados").addEventListener("input", evento => {
    if (evento.target.id === "liquido-1") preencherSegundo();
    if (/^liquido-/.test(evento.target.id)) trocarPar();
    refazerTudo();
  });
  pegar("inverter").addEventListener("click", inverterLiquidos);
  // Ao sair do campo, o número passa para a escrita comum: 1e-3 vira 1 × 10⁻³.
  document.querySelectorAll("input[aria-describedby]").forEach(campo => campo.addEventListener("change", () => {
    campo.value = Numeros.escrever(campo.value.trim());
  }));
  pegar("ponto").addEventListener("input", mostrarPonto);
  pegar("dados-coluna").addEventListener("input", () => {
    colunaEditada = true;
    refazerColuna();
  });
  // Ao trocar o tipo de refluxo, o número passa para o equivalente, para a coluna continuar a mesma.
  pegar("tipo-refluxo").addEventListener("input", evento => {
    if (!resultadoColuna) return;
    const { R, minimo } = resultadoColuna;
    pegar("refluxo").value = fixo(evento.target.value === "R" ? R : R / minimo, 3);
  });
  ["txy", "yx"].forEach(id => pegar(id).addEventListener("click", evento => clicar(pegar(id), id, evento)));
  pegar("baixar-txy").addEventListener("click", () => baixarSvg("txy", "T-x-y.svg"));
  pegar("baixar-yx").addEventListener("click", () => baixarSvg("yx", "y-x.svg"));
  pegar("baixar-mccabe").addEventListener("click", () => baixarSvg("mccabe", "mccabe-thiele.svg"));
  pegar("baixar-csv").addEventListener("click", baixarCurva);

  refazerTudo();
  let larguraAnterior = document.body.clientWidth;
  new ResizeObserver(() => {
    if (document.body.clientWidth === larguraAnterior) return;
    larguraAnterior = document.body.clientWidth;
    if (equilibrio) desenharEquilibrio();
    if (resultadoColuna) desenharColuna();
  }).observe(document.body);
})();

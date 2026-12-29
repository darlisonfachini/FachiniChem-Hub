// Liga a página aos módulos de química.
(() => {
  const { criar, escrita, formula } = Tela;
  const EXEMPLOS = [
    "KMnO4 + HCl = KCl + MnCl2 + H2O + Cl2",
    "Zn + CuSO4",
    "MnO4- + SO3^2- = MnO2 + SO4^2-",
    "propano + oxigênio",
    "Cu + HCl",
  ];
  const el = (id) => document.getElementById(id);
  const campo = el("equacao");
  const resultado = el("resultado");
  let meioEscolhido = "acido"; // só vale quando a equação não traz ácido nem base

  const semCoeficientes = ({ reagentes, produtos }) => ({ esquerda: reagentes.map((especie) => ({ especie })), direita: produtos?.map((especie) => ({ especie })) });
  function comCoeficientes({ reagentes, produtos }, coeficientes) {
    const com = (especies, inicio) => especies.map((especie, i) => ({ especie, n: coeficientes[inicio + i] })).filter(({ n }) => n);
    return { esquerda: com(reagentes, 0), direita: com(produtos, reagentes.length) };
  }

  function linhaDaEquacao(equacao) {
    const linha = criar("div", "linha");
    const copiar = criar("button", "", "Copiar");
    copiar.type = "button";
    copiar.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(escrita(equacao, false));
        copiar.textContent = "Copiado";
      } catch {
        copiar.textContent = "Não deu para copiar";
      }
      setTimeout(() => { copiar.textContent = "Copiar"; }, 1800);
    });
    linha.append(formula(equacao), copiar);
    return linha;
  }

  const NOME_DO_MEIO = { acido: "Meio ácido", basico: "Meio básico" };
  const de = ({ s, de: a, para }) => `${s} de ${Redox.escreverNox(a)} para ${Redox.escreverNox(para)}`;

  function botoesDeMeio({ meio, travado }) {
    const grupo = criar("div", "meio");
    grupo.setAttribute("role", "group");
    grupo.setAttribute("aria-label", "Meio da reação");
    for (const [valor, nome] of Object.entries(NOME_DO_MEIO)) {
      const b = criar("button", "", nome);
      b.type = "button";
      b.dataset.meio = valor;
      b.setAttribute("aria-pressed", valor === meio);
      b.disabled = travado;
      b.addEventListener("click", () => {
        meioEscolhido = valor;
        balancear();
        resultado.querySelector(`[data-meio="${valor}"]`)?.focus();
      });
      grupo.append(b);
    }
    return grupo;
  }

  function metade(nome, s) {
    const caixa = criar("div");
    const conta = s.vezes > 1n ? ` (× ${s.vezes})` : "";
    const passos = criar("details");
    const lista = criar("ol");
    for (const p of s.passos) {
      const item = criar("li", "", p.texto);
      item.append(formula(p, "equacao menor"));
      lista.append(item);
    }
    passos.append(criar("summary", "", "Passo a passo"), lista);
    caixa.append(criar("p", "suave", `${nome}: ${s.pares.map(de).join("; ")}${conta}`), formula(s, "equacao menor"), passos);
    return caixa;
  }

  // Semirreações quando há água; fora dela, só a mudança dos números de oxidação.
  function painelRedox(equacao) {
    const mudancas = Redox.mudancas(equacao);
    if (!mudancas?.length) return [];
    const s = Redox.semirreacoes(equacao, meioEscolhido);
    const topo = criar("div", "linha separada");
    if (!s) {
      topo.append(criar("h2", "", "Oxirredução"));
      return [topo, criar("p", "suave", `Número de oxidação: ${mudancas.map(de).join("; ")}.`)];
    }
    topo.append(criar("h2", "", "Semirreações"), ...(s.usaMeio ? [botoesDeMeio(s)] : []));
    const metades = criar("div", "metades");
    metades.append(metade("Oxidação", s.oxidacao), metade("Redução", s.reducao));
    const nos = [topo, metades, criar("p", "suave", `Elétrons: ${s.oxidacao.vezes} × ${s.oxidacao.eletrons} cedidos = ${s.reducao.vezes} × ${s.reducao.eletrons} recebidos.`)];
    if (s.usaMeio && s.travado) nos.push(criar("p", "suave", "O meio vem do ácido ou da base que está na equação."));
    if (s.usaMeio && !s.travado) nos.push(criar("p", "suave", "Ao trocar o meio, as substâncias continuam as que você escreveu. Confira se elas existem nesse meio."));
    return nos;
  }

  // Com os estados, quando todos são conhecidos. Fora de água, só a equação com os estados.
  function painelIonico(reacao) {
    const comEstados = Estados.dar(reacao);
    if (!comEstados) return [];
    const topo = criar("div", "linha separada");
    const ionicas = Estados.ionicas(reacao);
    topo.append(criar("h2", "", ionicas ? "Equações iônicas" : "Com os estados"));
    if (!ionicas) return [topo, formula(comEstados, "equacao menor")];
    const { completa, liquida, espectadores } = ionicas;
    const nos = [topo, criar("p", "suave", "Molecular"), formula(comEstados, "equacao menor"), criar("p", "suave", "Completa"), formula(completa, "equacao menor"), criar("p", "suave", "Líquida")];
    if (!liquida) return [...nos, criar("p", "", "Todos os íons são espectadores: nada muda na solução.")];
    nos.push(formula(liquida, "equacao menor"));
    if (espectadores.length) nos.push(criar("p", "suave", `Íons espectadores: ${espectadores.map((e) => Formulas.unicode(Tela.semEstado(e))).join(", ")}.`));
    return nos;
  }

  function mostrar(...nos) {
    resultado.replaceChildren(...nos);
    resultado.hidden = !nos.length;
    el("tabela").hidden = true;
  }

  // A resposta completa de uma equação que fecha.
  function mostrarReacao(titulo, reacao, equacao, nota) {
    mostrar(criar("h2", "", titulo), linhaDaEquacao(reacao), ...(nota ? [criar("p", "suave", nota)] : []), ...painelRedox(equacao), ...painelIonico(reacao));
    if (![...reacao.esquerda, ...reacao.direita].some((t) => t.especie.formula === "e")) TelaTabela.montar(reacao, el("tabela"));
  }

  // Só os reagentes: uma reação possível é aceita; com várias, a pessoa escolhe.
  function semProdutos(reagentes) {
    const r = Sugestoes.daMistura(reagentes);
    if (r.reacoes.length === 1) return escolher(r.reacoes[0].texto);
    if (!r.reacoes.length) return mostrar(TelaSugestoes.mensagemDe(r));
    mostrar(criar("h2", "", "Mais de uma reação é possível"), ...r.reacoes.map((x) => {
      const b = criar("button", "sugestao");
      b.type = "button";
      b.append(...TelaSugestoes.linhaDe(x));
      b.addEventListener("click", () => escolher(x.texto));
      return b;
    }));
  }

  const preencher = (texto) => Notacao.escrever(campo, Notacao.formatar(texto, true));

  function escolher(texto) {
    preencher(texto);
    mostrarLeitura();
    balancear();
  }

  function balancear() {
    lista.fechar();
    preencher(campo.value);
    let equacao;
    try {
      equacao = Formulas.lerEquacao(campo.value);
    } catch (erro) {
      const pareceNome = /[a-zà-ÿ]{4,}/i.test(campo.value);
      return mostrar(criar("p", "erro", erro.message + (pareceNome ? " Se for o nome de uma substância, pesquise em “Não sabe a fórmula?”." : "")));
    }
    if (!equacao.produtos) return semProdutos(equacao.reagentes);
    const r = Balanceia.resolver(equacao);
    const escolhidos = r.tipo === "infinitas" ? Redox.escolher(equacao) : null;
    if (r.tipo === "unica" || escolhidos) {
      const nota = escolhidos && "Só pelos átomos haveria infinitas respostas. Esta é a que também iguala os elétrons cedidos e recebidos.";
      return mostrarReacao("Equação balanceada", comCoeficientes(equacao, escolhidos ?? r.coeficientes), equacao, nota);
    }
    if (r.tipo === "nenhuma") {
      const completa = Redox.completar(equacao, meioEscolhido);
      if (!completa) return mostrar(criar("h2", "", "Esta equação não fecha"), criar("p", "", r.motivo));
      return mostrarReacao("Equação completada e balanceada", completa, equacao, "Faltavam H₂O, H⁺ ou OH⁻. Eles entraram pelas semirreações.");
    }
    mostrar(
      criar("h2", "", "Há infinitas respostas"),
      criar("p", "explica", `Todos os átomos fecham de muitas maneiras, porque a equação mistura ${r.reacoes.length} reações que podem ocorrer em qualquer proporção:`),
      ...r.reacoes.map((c) => linhaDaEquacao(comCoeficientes(equacao, c))),
    );
  }

  // Enquanto se digita, mostra como as fórmulas foram entendidas. Erros só aparecem ao balancear.
  function mostrarLeitura() {
    const leitura = el("leitura");
    leitura.replaceChildren();
    try {
      leitura.innerHTML = `Li como: ${escrita(semCoeficientes(Formulas.lerEquacao(campo.value)), true)}`;
    } catch { /* ainda incompleta */ }
  }

  Notacao.ligar(campo);
  const lista = TelaSugestoes.ligar(campo, el("sugestoes"), (texto, completa) => {
    if (completa) return escolher(texto);
    preencher(texto);
    mostrarLeitura();
    lista.mostrar();
  });
  el("formulario").addEventListener("submit", (e) => { e.preventDefault(); balancear(); });
  campo.addEventListener("input", () => { mostrarLeitura(); mostrar(); });
  const busca = TelaBusca.ligar({
    campo: el("busca"), formulario: el("form-busca"), achado: el("achado"), opcoes: el("opcoes-busca"),
    aoAchar(especie) {
      const antes = campo.value.trimEnd();
      // Depois de um "+" ou da seta, já se espera uma substância.
      preencher(antes + (!antes ? "" : /(\s\+|[=>→⟶⇌⇄])$/.test(antes) ? " " : " + ") + Sugestoes.digitavel(especie));
      mostrarLeitura();
      mostrar();
    },
  });
  el("limpar").addEventListener("click", () => { campo.value = ""; mostrarLeitura(); mostrar(); lista.fechar(); campo.focus(); });
  for (const exemplo of EXEMPLOS) {
    const botao = criar("button", "", exemplo);
    botao.type = "button";
    try {
      if (/\d/.test(exemplo)) botao.innerHTML = escrita(semCoeficientes(Formulas.lerEquacao(exemplo)), true);
    } catch { /* fica o texto */ }
    botao.addEventListener("click", () => escolher(exemplo));
    el("exemplos").append(botao);
  }
  // A molécula que vem do botão "Abrir com" de outra ferramenta do Hub.
  const recebida = window.AbrirCom?.recebido();
  if (recebida) busca.receber(recebida);
})();

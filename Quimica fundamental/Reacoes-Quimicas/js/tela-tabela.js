// Desenha a tabela de reação e refaz as contas enquanto se digita.
const TelaTabela = (() => {
  const { criar, semEstado } = Tela;
  const MODOS = { massa: "g", mol: "mol", volume: "mL", excesso: "em excesso" };
  const guardadas = new Map(); // o que já foi digitado para cada fórmula, para não se perder ao balancear de novo
  const entradaDe = ({ especie }) => {
    const chave = `${especie.formula} ${especie.carga}`;
    if (!guardadas.has(chave)) guardadas.set(chave, { modo: "massa", valor: "", concentracao: "", pureza: "" });
    return guardadas.get(chave);
  };

  function montar(reacao, painel) {
    const nomeDe = (t) => Formulas.unicode(semEstado(t.especie));
    const entradas = reacao.esquerda.map(entradaDe);
    const tabela = criar("table");
    const cabeca = criar("tr");
    const titulos = ["Substância", "Quantidade", "Início", "Variação", "Final", "Massa final"].map((t) => criar("th", "", t));
    for (const t of titulos) t.scope = "col";
    cabeca.append(...titulos);
    tabela.append(criar("thead"), criar("tbody"));
    tabela.tHead.append(cabeca);

    const campo = (e, chave, rotulo, dica) => {
      const c = criar("input");
      c.type = "text";
      c.inputMode = "decimal";
      c.autocomplete = "off";
      c.value = e[chave];
      c.placeholder = dica;
      c.setAttribute("aria-label", rotulo);
      c.addEventListener("input", () => { e[chave] = c.value; atualizar(); });
      return c;
    };

    const linhas = [...reacao.esquerda, ...reacao.direita].map((t, i) => {
      const tr = criar("tr");
      const substancia = criar("th");
      substancia.scope = "row";
      substancia.innerHTML = Formulas.html(semEstado(t.especie)); // só símbolos e números já lidos
      const m = Massas.molar(t.especie);
      const marca = criar("span", "limitante", "limitante");
      substancia.append(marca, criar("small", "", m === null ? "sem massa padrão" : `${m.toFixed(2).replace(".", ",")} g/mol`));
      const quantidade = criar("td");
      const e = entradas[i];
      if (e) {
        const nome = nomeDe(t);
        const caixa = criar("div", "quantidade");
        const valor = campo(e, "valor", `Quantidade de ${nome}`, "0,00");
        valor.dataset.quantidade = t.especie.formula;
        const modo = criar("select");
        modo.setAttribute("aria-label", `Unidade de ${nome}`);
        for (const [v, texto] of Object.entries(MODOS)) modo.add(new Option(texto, v, false, v === e.modo));
        const concentracao = criar("label", "", "de ");
        concentracao.append(campo(e, "concentracao", `Concentração de ${nome} em mol/L`, "0,10"), " mol/L");
        const pureza = criar("label", "", "pureza ");
        pureza.append(campo(e, "pureza", `Pureza de ${nome} em %`, "100"), " %");
        const ajustar = () => {
          valor.hidden = e.modo === "excesso";
          concentracao.hidden = e.modo !== "volume";
          pureza.hidden = e.modo !== "massa";
        };
        modo.addEventListener("change", () => { e.modo = modo.value; ajustar(); atualizar(); });
        ajustar();
        caixa.append(valor, modo, concentracao, pureza);
        quantidade.append(caixa);
      }
      const saidas = [0, 1, 2, 3].map(() => criar("td", "numero"));
      tr.append(substancia, quantidade, ...saidas);
      tabela.tBodies[0].append(tr);
      return { tr, marca, saidas };
    });

    const aviso = criar("p", "suave");
    aviso.setAttribute("role", "status");
    const produto = criar("select");
    produto.setAttribute("aria-label", "Produto do rendimento");
    reacao.direita.forEach((t, i) => produto.add(new Option(nomeDe(t), i)));
    // O primeiro produto que não é água costuma ser o de interesse.
    produto.value = Math.max(0, reacao.direita.findIndex((t) => t.especie.formula !== "H2O"));
    const obtida = criar("input");
    Object.assign(obtida, { type: "text", inputMode: "decimal", autocomplete: "off", placeholder: "0,00" });
    obtida.setAttribute("aria-label", "Massa obtida, em g");
    const resposta = criar("span");
    resposta.id = "rendimento";
    const linhaRendimento = criar("div", "rendimento");
    linhaRendimento.append("Rendimento de ", produto, " com massa obtida de ", obtida, " g ", resposta);

    function atualizar() {
      let r = null;
      aviso.className = "suave";
      try {
        r = Tabela.calcular(reacao, entradas);
        const semValor = r?.semQuantidade.map(nomeDe) ?? [];
        aviso.textContent = !r ? "Preencha a quantidade de pelo menos um reagente."
          : semValor.length ? `Sem quantidade, considerei em excesso: ${semValor.join(", ")}.` : "";
      } catch (erro) {
        aviso.className = "erro";
        aviso.textContent = erro.message;
      }
      const todas = r ? [...r.reagentes, ...r.produtos] : [];
      const maior = Math.max(0, ...todas.flatMap((l) => [l.inicio ?? 0, Math.abs(l.variacao)]));
      const [fator, unidade] = maior >= 1 ? [1, "mol"] : [1000, "mmol"];
      ["Início", "Variação", "Final"].forEach((t, i) => { titulos[i + 2].textContent = `${t} (${unidade})`; });
      linhas.forEach(({ tr, marca, saidas }, i) => {
        const l = todas[i];
        tr.classList.toggle("eh-limitante", Boolean(l?.limitante));
        marca.hidden = !l?.limitante;
        const mol = (x) => (x === null ? "excesso" : Tabela.escrever(x * fator));
        const textos = l ? [mol(l.inicio), (l.variacao > 0 ? "+" : "") + mol(l.variacao), mol(l.final), l.massaFinal === null ? "" : `${Tabela.escrever(l.massaFinal)} g`] : ["", "", "", ""];
        saidas.forEach((td, j) => { td.textContent = textos[j]; });
      });
      linhaRendimento.hidden = !r;
      if (r) renderRendimento(r.produtos[produto.value]);
    }

    function renderRendimento(p) {
      resposta.className = "";
      try {
        const x = Tabela.rendimento(p, obtida.value);
        const teorica = p.massaFinal === null ? "Falta a massa padrão deste produto." : `(teórica: ${Tabela.escrever(p.massaFinal)} g)`;
        resposta.textContent = x === null ? teorica : `${teorica} = ${x.toFixed(1).replace(".", ",")}%${x > 100 ? ". Passou de 100%: confira a secagem, a pureza e as massas." : ""}`;
      } catch (erro) {
        resposta.className = "erro";
        resposta.textContent = erro.message;
      }
    }
    produto.addEventListener("change", atualizar);
    obtida.addEventListener("input", atualizar);

    const rolagem = criar("div", "rolagem");
    rolagem.append(tabela);
    painel.replaceChildren(criar("h2", "", "Tabela de reação"), rolagem, aviso, linhaRendimento);
    painel.hidden = false;
    atualizar();
  }

  return { montar };
})();

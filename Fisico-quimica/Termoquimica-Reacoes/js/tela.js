const Tela = (() => {
  const buscar = id => document.getElementById(id);
  const campo = buscar("equacao");
  const painel = buscar("valores");
  const campoT = buscar("temperatura");
  const passos = buscar("passos");
  const simbolos = ["ΔH°", "ΔS°", "ΔG°", "K"];
  const unidades = ["kJ/mol", "J/(mol·K)", "kJ/mol", "sem unidade"];
  const chaves = ["h", "s", "g"];
  const formula = Equacao.bonita;
  const vezes = item => Equacao.numero(item.coeficiente); // 1/3 aparece como fração
  const potencia = n => String(n).replace(/[0-9-]/g, d => d === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
  function numero(n, precisao = 12) {
    return n.toLocaleString("pt-BR", { maximumSignificantDigits: precisao, useGrouping: false }).replace("-", "−");
  }
  function criar(pai, tipo, texto = "") {
    const elemento = document.createElement(tipo);
    elemento.textContent = texto;
    pai.append(elemento);
    return elemento;
  }
  function limpar() {
    passos.replaceChildren();
    painel.replaceChildren();
    buscar("conta").hidden = true;
    buscar("erro").textContent = "";
    campo.removeAttribute("aria-invalid");
    campoT.removeAttribute("aria-invalid");
    buscar("condicoes").textContent = "1 bar";
  }
  function tabela(lados) {
    criar(passos, "h3", "1. " + Equacao.escrever(lados.map(lado => lado.map(item => ({ nome: item.especie, coeficiente: item.coeficiente })))));
    criar(passos, "p", "Dados a 25 °C. ΔfH° e ΔfG° em kJ/mol, S° em J/(mol·K).");
    const grade = criar(passos, "table");
    const topo = criar(grade, "tr");
    for (const nome of ["Espécie", "Coef.", "ΔfH°", "S°", "ΔfG°"]) criar(topo, "th", nome);
    const itens = lados.flat();
    // As mesmas casas em cada coluna.
    const colunas = chaves.map(chave => {
      const prontos = Numeros.alinhar(itens.filter(item => item.dados[chave] !== null).map(item => item.dados[chave]), 4);
      return itens.map(item => item.dados[chave] === null ? "falta" : prontos.shift());
    });
    itens.forEach((item, i) => {
      const linha = criar(grade, "tr");
      criar(linha, "td", formula(item.especie));
      criar(linha, "td", vezes(item));
      for (const coluna of colunas) criar(linha, "td", coluna[i]);
    });
    const origens = [...new Set(itens.map(item => formula(item.especie) + ": " + Catalogo.origem(item.especie)))];
    criar(passos, "p", "Origem · " + origens.join(" · ") + ".");
  }
  function mostrar(r) {
    const kelvin = numero(r.T) + " K";
    buscar("condicoes").textContent = kelvin + " · 1 bar";
    const valores = [r.h, r.s, r.g].map(valor => valor === null ? null : Numeros.fixar(valor, 2));
    if (r.g !== null) {
      const curto = Calculo.cientifica(r.log, 3);
      valores.push(Numeros.fixar(curto.mantissa, 2) + " × 10" + potencia(curto.expoente));
    } else valores.push(null);
    valores.forEach((texto, i) => {
      const bloco = criar(painel, "div", simbolos[i] + " · " + unidades[i]);
      criar(bloco, "b", texto ?? "sem dados").className = texto === null ? "falta" : "";
    });
    if (r.g === null) {
      criar(painel, "p", "Só ΔH° pôde ser calculado: a lista não tem S° ou ΔfG° de " + r.semDados.map(formula).join(", ") + ". Para ter os outros valores, informe S° em “Minhas espécies”.");
    } else criar(painel, "p", "O último algarismo de K é incerto: um erro de 0,1 kJ/mol em ΔG° muda K em 4%.");
    if (!r.tabelada) {
      criar(painel, "p", "ΔH° e ΔS° são os de 25 °C, tratados como constantes. Quanto mais longe de 25 °C, menos exato. Confira se nenhuma espécie funde, ferve ou muda de forma até " + kelvin + ".");
      for (const [antes, depois] of r.mudancas) {
        criar(painel, "p", `A ${kelvin}, ${formula(antes)} já teria virado ${formula(depois)}, pela estimativa com os dados da lista. O resultado vale só para as fases escritas.`).className = "aviso";
      }
    }
    const leitura = criar(painel, "ul");
    leitura.className = "leitura";
    leitura.style.gridColumn = "1/-1";
    for (const frase of Calculo.leitura(r)) criar(leitura, "li", frase);
    tabela(r.lados);
    if (automatico) mostrarFormacoes(r);
    const inteiro = r.lados.flat().every(item => 1000000n % item.coeficiente.d === 0n);
    chaves.forEach((chave, i) => {
      if (r[chave] === null) return;
      if (chave === "g" && !r.tabelada) {
        criar(passos, "h3", "4. ΔG° a " + kelvin + " · ΔH° − TΔS°");
        criar(passos, "p", numero(r.h) + " kJ/mol − " + kelvin + " × (" + numero(r.s) + " J/(mol·K)) / 1000 " + (inteiro ? "= " : "≈ ") + numero(r.g, inteiro ? 12 : 8) + " kJ/mol");
        return;
      }
      const parcelas = r.lados.map(lado => lado.map(item =>
        vezes(item) + " × (" + numero(item.dados[chave]) + ")").join(" + "));
      criar(passos, "h3", (i + 2) + ". " + simbolos[i] + " · produtos − reagentes");
      criar(passos, "p", "[" + parcelas[1] + "] − [" + parcelas[0] + "] " + (inteiro ? "= " : "≈ ") + numero(r[chave], inteiro ? 12 : 8) + " " + unidades[i]);
    });
    if (r.g !== null) {
      const { mantissa, expoente } = Calculo.cientifica(r.log);
      criar(passos, "h3", "5. Constante de equilíbrio");
      criar(passos, "p", numero(r.g) + " kJ/mol × 1000 J/kJ = " + numero(r.joules) + " J/mol");
      criar(passos, "p", "ln K = −ΔG°/(RT) = −(" + numero(r.joules) + " J/mol) / (" +
        numero(Calculo.constante) + " J/(mol·K) × " + kelvin + ") ≈ " + numero(r.ln, 9));
      criar(passos, "p", "log₁₀ K = ln K / ln 10 ≈ " + numero(r.log, 10) + "   ·   K ≈ " + numero(mantissa, 4) + " × 10" + potencia(expoente));
    }
    if (/\d+\.\d{3}\b/.test(campo.value)) criar(painel, "p", "O ponto foi interpretado como separador decimal.");
    buscar("conta").hidden = false;
  }
  let automatico = false;
  let proposta;
  let manual;
  let ultimoAlvo;
  const calcular = campo.form.querySelector("[type=submit]");
  function invalidar() {
    limpar();
    proposta = null;
    buscar("proposta").replaceChildren();
    buscar("alteracao").replaceChildren();
    calcular.disabled = automatico;
  }
  function alternar(ativo) {
    if (ativo === automatico) return;
    if (ativo) {
      manual = campo.value;
      campo.value = ultimoAlvo ?? manual;
    } else {
      ultimoAlvo = campo.value;
      campo.value = manual;
    }
    automatico = ativo;
    buscar("manual").setAttribute("aria-pressed", String(!ativo));
    buscar("automatico").setAttribute("aria-pressed", String(ativo));
    buscar("assistente").hidden = !ativo;
    buscar("ajuda").hidden = ativo;
    exemplo.value = "";
    campo.labels[0].textContent = ativo ? "Reação desejada" : "Equação balanceada";
    invalidar();
  }
  function recusar(erro) {
    buscar("erro").textContent = erro.message;
    if (erro.campo) {
      campoT.setAttribute("aria-invalid", "true");
      campoT.focus();
      return;
    }
    campo.setAttribute("aria-invalid", "true");
    if (erro.falta) minhas.pedir(erro.falta);
    campo.focus();
  }
  const minhas = Especies.montar({
    completo: true,
    mudou: invalidar,
    inserir(nome) {
      const texto = campo.value.trimEnd();
      campo.value = texto + (!texto || /(?:->|→|⇌|=|\+)$/.test(texto) ? " " : " + ") + Equacao.bonita(nome);
      campo.value = campo.value.trimStart();
      exemplo.value = "";
      invalidar();
    }
  });
  const exemplo = buscar("exemplo");
  for (const [grupo, lista] of Object.entries(Exemplos)) {
    const pai = criar(exemplo, "optgroup");
    pai.label = grupo;
    for (const [nome, equacao] of lista) criar(pai, "option", nome).value = equacao;
  }
  exemplo.onchange = () => {
    if (!exemplo.value) return;
    const lados = Equacao.ler(exemplo.value);
    // No automático, os coeficientes ficam para a página achar.
    campo.value = automatico
      ? lados.map(lado => lado.map(item => formula(item.nome)).join(" + ")).join(" → ")
      : Equacao.escrever(lados);
    invalidar();
    if (automatico) buscar("sugerir").click();
    else campo.form.requestSubmit();
  };
  buscar("manual").onclick = () => alternar(false);
  buscar("automatico").onclick = () => alternar(true);
  campo.addEventListener("input", () => { exemplo.value = ""; invalidar(); });
  campo.addEventListener("change", () => { campo.value = Equacao.reescrever(campo.value); });
  const lerT = () => Numeros.ler(Numeros.semUnidade(campoT.value, "K"));
  campoT.addEventListener("input", limpar);
  campoT.addEventListener("change", () => { campoT.value = Numeros.escrever(Numeros.semUnidade(campoT.value, "K")); });
  buscar("sugerir").onclick = () => {
    invalidar();
    try {
      proposta = Automatico.sugerir(campo.value);
      const r = Calculo.resolver(proposta.alvo);
      buscar("proposta").textContent = "Proposta · " + Equacao.escrever(Equacao.ler(proposta.alvo));
      const lista = buscar("alteracao");
      criar(lista, "b", "Formações por mol · ΔfH°");
      for (const [equacao, calor] of proposta.etapas) {
        criar(lista, "p", Equacao.escrever(Equacao.ler(equacao)) + "  ·  " + calor.replace("-", "−") + " kJ/mol");
      }
      calcular.disabled = false;
    } catch (erro) {
      recusar(erro);
    }
  };
  function mostrarFormacoes(r) {
    criar(passos, "h3", "Contribuições das reações de formação");
    proposta.produtos.forEach((nome, indice) => {
      const item = r.lados.flat().find(termo => termo.especie === nome);
      const reagente = r.lados[0].includes(item);
      const fator = reagente ? -item.quantidade : item.quantidade;
      criar(passos, "p", (reagente ? "Inverter" : "Manter") + " a formação de " + formula(nome) +
        " e multiplicar por " + vezes(item) + ".");
      criar(passos, "b", Equacao.escrever(Equacao.ler(proposta.etapas[indice][0])));
      const terminado = 1000000n % item.coeficiente.d === 0n;
      criar(passos, "p", (reagente ? "−" : "") + vezes(item) + " × (" + numero(item.dados.h) + ") " + (terminado ? "= " : "≈ ") +
        numero(fator * item.dados.h, terminado ? 12 : 8) + " kJ/mol");
    });
  }
  campo.form.addEventListener("submit", evento => {
    evento.preventDefault();
    limpar();
    try {
      mostrar(Calculo.resolver(automatico ? proposta.alvo : campo.value, lerT()));
    } catch (erro) {
      limpar();
      recusar(erro);
    }
  });
})();

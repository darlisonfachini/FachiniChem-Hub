const Tela = (() => {
  const buscar = id => document.getElementById(id);
  const linhas = buscar("linhas");
  const resumo = buscar("resultado");
  const passos = buscar("passos");
  const formulario = document.querySelector("form");
  const { letra, energia, casasComuns, negativo } = Calculo;
  const modulo = valor => valor.n < 0n ? negativo(valor) : valor;
  const sinal = (valor, casas) => (valor.n > 0n ? "+" : "") + energia(valor, casas).texto;
  const igual = (valor, casas) => energia(valor, casas).exato ? " = " : " ≈ ";
  const FOLGA = Calculo.numero("0,5"); // diferença aceita entre caminhos, em kJ/mol
  const fracao = valor => valor.toString().replace("-", "−");
  function criar(pai, tipo, texto = "") {
    const item = document.createElement(tipo);
    item.textContent = texto;
    pai.append(item);
    return item;
  }
  function limpar() {
    resumo.replaceChildren();
    passos.replaceChildren();
    buscar("conta").hidden = true;
    buscar("erro").textContent = "";
    for (const campo of formulario.querySelectorAll("[aria-invalid]")) campo.removeAttribute("aria-invalid");
    buscar("adicionar").disabled = linhas.childElementCount >= 10;
    buscar("remover").disabled = linhas.childElementCount <= 1;
  }
  function adicionar(equacao, calor) {
    const i = linhas.childElementCount;
    const linha = criar(linhas, "div");
    linha.className = "linha";
    for (const [id, titulo, valor] of [["reacao", "Reação " + letra(i), equacao], ["calor", "ΔH (kJ/mol)", calor]]) {
      const rotulo = criar(linha, "label", titulo);
      const campo = criar(rotulo, id === "reacao" ? "textarea" : "input");
      campo.id = id + i;
      campo.spellcheck = false;
      campo.value = valor;
      campo.setAttribute("aria-label", titulo + (id === "calor" ? " de " + letra(i) : ""));
      if (id === "reacao") campo.rows = 2;
      // LaTeX e 1e-3 voltam em escrita comum ao sair do campo.
      campo.addEventListener("change", () => {
        campo.value = id === "reacao" ? Equacao.reescrever(campo.value) : Numeros.escrever(semUnidade(campo.value));
      });
    }
  }
  const semUnidade = texto => Numeros.semUnidade(texto, "kJ/mol", "kJ mol⁻¹", "kJ·mol⁻¹");
  function especie(nome, valor) {
    const quantidade = modulo(valor);
    return (quantidade.n === quantidade.d ? "" : Equacao.numero(quantidade) + " ") + Equacao.bonita(nome);
  }
  function equacao(termos) {
    const lados = [[], []];
    for (const [nome, valor] of termos) lados[valor.n < 0n ? 0 : 1].push(especie(nome, valor));
    return lados.map(lado => lado.join(" + ")).join(" → ");
  }
  function mostrar(r) {
    // As mesmas casas nas entradas, nas parcelas e no total. A conta usa os valores exatos.
    const casas = casasComuns(...r.reacoes.map(reacao => reacao.calor), ...r.etapas.map(etapa => etapa.calor), r.total);
    const total = sinal(r.total, casas) + " kJ/mol";
    criar(resumo, "strong", "ΔH" + (r.faixa ? " ≈ " : igual(r.total, casas)) + total);
    criar(resumo, "p", r.total.n < 0n ? "Exotérmica: libera calor no sentido escrito." : r.total.n > 0n ? "Endotérmica: absorve calor no sentido escrito." : "Não libera nem absorve calor.");
    criar(resumo, "p", equacao(r.alvo)).className = "equacao";
    criar(resumo, "p", "Combinação   " + Calculo.combinacao(r.fatores));
    if (r.faixa) {
      const [menor, maior] = [r.faixa.menor, r.faixa.maior].map(valor => sinal(valor, Math.max(casas, casasComuns(r.faixa.menor, r.faixa.maior))));
      criar(resumo, "p", `Os valores informados não fecham exatamente: conforme o caminho, ΔH vai de ${menor} a ${maior} kJ/mol. Diferenças de até 0,5 kJ/mol costumam ser arredondamento. Este é o resultado da combinação acima.`).className = "aviso";
    } else if (r.desviam) {
      criar(resumo, "p", "Algumas reações informadas não fecham exatamente entre si, por até 0,5 kJ/mol. Isso não muda este ΔH.").className = "aviso";
    } else if (r.multipla) criar(resumo, "p", "Há várias combinações possíveis. Todas fornecem o mesmo ΔH.");
    if ([...formulario.elements].some(campo => /\d+\.\d{3}\b/.test(campo.value))) {
      criar(resumo, "p", "O ponto foi interpretado como separador decimal.");
    }
    criar(passos, "h3", "1. Ajustar as reações e seus valores de ΔH");
    const soma = [];
    r.fatores.forEach((fator, i) => {
      if (!fator.n) {
        criar(passos, "p", letra(i) + " não entra nesta combinação.");
        return;
      }
      const etapa = r.etapas[i];
      const acao = fator.n < 0n ? "inverter" : "manter o sentido";
      const parcela = "(" + fracao(fator) + ") × (" + energia(r.reacoes[i].calor, casas).texto + ")";
      soma.push(parcela);
      criar(passos, "p", letra(i) + " · " + acao + " e multiplicar por " + modulo(fator));
      criar(passos, "b", equacao(etapa.termos));
      criar(passos, "p", "ΔH = " + parcela + igual(etapa.calor, casas) + sinal(etapa.calor, casas) + " kJ/mol");
    });
    criar(passos, "h3", "2. Cancelar quantidades iguais nos dois lados");
    const comuns = [...r.cancelados].map(([nome, valor]) => especie(nome, valor));
    criar(passos, "p", comuns.length ? "Cancelar em cada lado " + comuns.join(" e ") + "." : "Nenhuma espécie em comum.");
    criar(passos, "b", equacao(r.alvo));
    criar(passos, "h3", "3. Somar as entalpias");
    criar(passos, "p", "ΔH = " + soma.join(" + ") + igual(r.total, casas) + total);
    buscar("conta").hidden = false;
  }
  const alvo = buscar("alvo");
  const calcular = formulario.querySelector("[type=submit]");
  let automatico = false;
  let proposta;
  let manual;
  let ultimoAlvo;
  function invalidar() {
    proposta = null;
    linhas.replaceChildren();
    buscar("proposta").textContent = "";
    buscar("alteracao").textContent = "";
    buscar("etapas").hidden = true;
    calcular.disabled = true;
  }
  function alternar(ativo) {
    if (automatico === ativo) return;
    automatico = ativo;
    buscar("manual").setAttribute("aria-pressed", String(!ativo));
    buscar("automatico").setAttribute("aria-pressed", String(ativo));
    buscar("assistente").hidden = !ativo;
    buscar("listas").hidden = !ativo;
    exemplo.value = "";
    if (ativo) {
      manual = { alvo: alvo.value, linhas: [...linhas.children] };
      alvo.value = ultimoAlvo ?? alvo.value;
      invalidar();
    } else {
      ultimoAlvo = alvo.value;
      alvo.value = manual.alvo;
      linhas.replaceChildren(...manual.linhas);
      buscar("etapas").hidden = false;
      calcular.disabled = false;
    }
    limpar();
  }
  const minhas = Especies.montar({
    completo: false,
    mudou() { if (automatico) { invalidar(); limpar(); } },
    inserir(nome) {
      const texto = alvo.value.trimEnd();
      alvo.value = (texto + (!texto || /(?:->|→|⇌|=|\+)$/.test(texto) ? " " : " + ") + Equacao.bonita(nome)).trimStart();
      exemplo.value = "";
      invalidar();
      limpar();
    }
  });
  const exemplo = buscar("exemplo");
  criar(exemplo, "option", "Escolha um problema ou escreva abaixo").value = "";
  Exemplos.forEach(({ nome }, i) => { criar(exemplo, "option", nome).value = String(i); });
  function abrir({ alvo: desejada, reacoes }) {
    alvo.value = Equacao.escrever(Equacao.ler(desejada));
    if (automatico) {
      buscar("sugerir").click();
      return;
    }
    linhas.replaceChildren();
    for (const [equacao, calor] of reacoes()) adicionar(Equacao.escrever(Equacao.ler(equacao)), calor);
    limpar();
  }
  exemplo.onchange = () => {
    if (!exemplo.value) return;
    abrir(Exemplos[Number(exemplo.value)]);
    if (!calcular.disabled) formulario.requestSubmit();
  };
  alvo.addEventListener("change", () => { alvo.value = Equacao.reescrever(alvo.value); });
  buscar("manual").onclick = () => alternar(false);
  buscar("automatico").onclick = () => alternar(true);
  buscar("sugerir").onclick = () => {
    invalidar();
    limpar();
    try {
      proposta = Automatico.sugerir(alvo.value);
      for (const [reacao, calor] of proposta.etapas) adicionar(reacao, calor);
      buscar("proposta").textContent = "Proposta · " + equacao(Calculo.ler(proposta.alvo));
      buscar("alteracao").textContent = proposta.etapas.length === 1
        ? "Uma formação tabelada direta, ajustada ao sentido e à escala do alvo."
        : "Etapas de formação NBS. Você pode editar os valores antes de calcular.";
      buscar("etapas").hidden = false;
      calcular.disabled = false;
      limpar();
    } catch (erro) {
      buscar("erro").textContent = erro.message;
      if (erro.falta) minhas.pedir(erro.falta);
      alvo.setAttribute("aria-invalid", "true");
      alvo.focus();
    }
  };
  function marcar() {
    if (automatico) buscar("alteracao").textContent = "Etapas alteradas manualmente. Confira as equações e os valores de ΔH.";
  }
  formulario.addEventListener("input", evento => {
    if (evento.target === exemplo || evento.target.closest("details")) return; // a busca não muda o problema
    exemplo.value = "";
    if (automatico && evento.target === alvo) invalidar();
    else marcar();
    limpar();
  });
  buscar("adicionar").onclick = () => {
    marcar();
    exemplo.value = "";
    adicionar("", "");
    limpar();
    linhas.lastElementChild.querySelector("textarea").focus();
  };
  buscar("remover").onclick = () => {
    marcar();
    exemplo.value = "";
    linhas.lastElementChild.remove();
    limpar();
    buscar("adicionar").focus();
  };
  formulario.onsubmit = evento => {
    evento.preventDefault();
    limpar();
    const dados = [...linhas.children].map((linha, i) => [buscar("reacao" + i).value, semUnidade(buscar("calor" + i).value)]);
    try {
      mostrar(Calculo.resolver(automatico ? proposta.alvo : alvo.value, dados, FOLGA));
    } catch (erro) {
      limpar();
      const campo = buscar(erro.campo);
      const nome = campo?.getAttribute("aria-label") || (campo ? "Reação desejada" : "");
      buscar("erro").textContent = (nome ? nome + " · " : "") + erro.message;
      if (campo) {
        campo.setAttribute("aria-invalid", "true");
        campo.setAttribute("aria-describedby", "erro");
        campo.focus();
      }
    }
  };
  exemplo.value = "0";
  abrir(Exemplos[0]);
})();

// A busca de espécies e as espécies informadas pelo usuário. Igual em Termoquimica-Reacoes e Lei-Hess.
// montar({ inserir, mudou, completo }): inserir(nome) escreve a espécie na equação; mudou() apaga o resultado velho.
const Especies = (() => {
  const buscar = id => document.getElementById(id);
  function criar(pai, tipo, texto = "") {
    const elemento = document.createElement(tipo);
    elemento.textContent = texto;
    pai.append(elemento);
    return elemento;
  }
  function montar({ inserir, mudou, completo }) {
    const lista = buscar("achadas");
    const procura = buscar("procura");
    const MAXIMO = 40;
    function mostrar() {
      lista.replaceChildren();
      const nomes = Catalogo.procurar(procura.value);
      buscar("quantas").textContent = !procura.value.trim() ? `${Catalogo.total} espécies na lista. Escreva uma fórmula ou um nome.`
        : !nomes.length ? "Nenhuma espécie encontrada. Informe os dados dela em “Minhas espécies”."
          : nomes.length > MAXIMO ? `${nomes.length} espécies. Aqui estão as ${MAXIMO} primeiras.` : `${nomes.length} ${nomes.length === 1 ? "espécie" : "espécies"}.`;
      for (const nome of nomes.slice(0, MAXIMO)) {
        const { h } = Catalogo.buscar(nome);
        const linha = criar(lista, "li");
        const botao = criar(linha, "button");
        botao.type = "button";
        criar(botao, "b", Equacao.bonita(nome));
        if (Catalogo.apelido(nome)) criar(botao, "span", Catalogo.apelido(nome));
        criar(botao, "small", `ΔfH° ${Numeros.alinhar([h])[0]} kJ/mol · ${Catalogo.origem(nome)}`);
        botao.onclick = () => inserir(nome);
      }
    }
    procura.addEventListener("input", mostrar);

    const campos = { formula: buscar("minha-formula"), h: buscar("minha-h"), s: buscar("minha-s"), g: buscar("minha-g") };
    const erro = buscar("minha-erro");
    function falhar(campo, mensagem) {
      erro.textContent = mensagem;
      campo.setAttribute("aria-invalid", "true");
      campo.focus();
    }
    function limpar() {
      erro.textContent = "";
      for (const campo of Object.values(campos)) campo?.removeAttribute("aria-invalid");
    }
    function proprias() {
      const pai = buscar("minhas");
      pai.replaceChildren();
      for (const [nome, { h, s, g, calculado }] of Catalogo.proprias) {
        const linha = criar(pai, "li");
        const dados = [`ΔfH° ${Numeros.alinhar([h])[0]}`];
        if (completo) dados.push(s === null ? "sem S°" : `S° ${Numeros.alinhar([s])[0]}`,
          g === null ? "sem ΔfG°" : `ΔfG° ${Numeros.alinhar([g])[0]}${calculado ? ", calculado de ΔfH° e S°" : ""}`);
        criar(linha, "span", `${Equacao.bonita(nome)} · ${dados.join(" · ")}`);
        const botao = criar(linha, "button", "Tirar");
        botao.type = "button";
        botao.setAttribute("aria-label", `Tirar ${nome}`);
        botao.onclick = () => {
          Catalogo.tirar(nome);
          proprias();
          mostrar();
          mudou();
          campos.formula.focus();
        };
      }
    }
    for (const [chave, campo] of Object.entries(campos)) {
      if (!campo) continue;
      campo.addEventListener("input", limpar);
      campo.addEventListener("change", () => {
        if (chave !== "formula") campo.value = Numeros.escrever(campo.value);
      });
      campo.addEventListener("keydown", evento => {
        if (evento.key !== "Enter") return;
        evento.preventDefault(); // Enter aqui guarda a espécie, sem calcular a reação
        buscar("guardar").click();
      });
    }
    buscar("guardar").onclick = () => {
      limpar();
      let nome;
      try {
        const lados = Equacao.ler(`${campos.formula.value} -> ${campos.formula.value}`);
        if (lados[0].length > 1 || lados[0][0].explicito) throw Error("Escreva só uma fórmula com a fase, como C3H8(g).");
        nome = lados[0][0].nome;
        if (/\(aq\)$/.test(nome)) throw Error("Esta lista só guarda espécies com fase (s), (l) ou (g).");
      } catch (motivo) {
        return falhar(campos.formula, campos.formula.value.trim() ? motivo.message : "Escreva a fórmula com a fase, como C3H8(g).");
      }
      const valores = { h: null, s: null, g: null };
      for (const [chave, unidade] of [["h", "kJ/mol"], ["s", "J/(mol·K)"], ["g", "kJ/mol"]]) {
        const campo = campos[chave];
        if (!campo || (chave !== "h" && !campo.value.trim())) continue;
        const valor = Numeros.ler(Numeros.semUnidade(campo.value, unidade, "J/(mol K)", "J/mol·K", "J mol⁻¹ K⁻¹", "kJ mol⁻¹"));
        if (valor === null) return falhar(campo, campo.value.trim() ? "Digite um número, em " + unidade + "." : "Informe ΔfH°, em kJ/mol.");
        if (Math.abs(valor) > 1e5) return falhar(campo, "Use um valor de até 100000, para mais ou para menos.");
        if (chave === "s" && valor <= 0) return falhar(campo, "S° absoluto é sempre positivo.");
        if (valor && Math.abs(valor) < 0.0001) return falhar(campo, "Use um valor de pelo menos 0,0001, ou zero.");
        valores[chave] = valor;
      }
      Catalogo.guardar(nome, valores);
      proprias();
      mostrar();
      mudou();
      for (const campo of Object.values(campos)) if (campo) campo.value = "";
      campos.formula.focus();
    };
    mostrar();
    proprias();
    // Chamada quando a equação usa uma espécie que a lista não tem.
    return { pedir(nome) {
      buscar("minhas-especies").open = true;
      campos.formula.value = nome;
    } };
  }
  return { montar };
})();

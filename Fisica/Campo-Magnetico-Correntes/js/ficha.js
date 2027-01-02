// Campos com unidade e o quadro que abre ao lado do objeto clicado.
const Ficha = (() => {
  let contador = 0;
  const criar = (tag, classe = "", texto = "") => {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    if (texto) elemento.textContent = texto;
    return elemento;
  };

  // Um campo com uma lista ao lado. ler(texto, daLista) → { valor, daLista } ou { erro }. escrever(valor) → [texto, daLista].
  // aoMudar só é chamado com um valor que serve.
  function campo({ rotulo, lista, valor, ler, escrever, aoMudar, aoErrar, dica = "" }) {
    const caixa = criar("div");
    const nome = criar("label", "", rotulo);
    nome.htmlFor = `campo-${++contador}`;
    const linha = criar("span", "valor");
    const entrada = criar("input");
    entrada.id = nome.htmlFor;
    entrada.autocomplete = "off";
    entrada.spellcheck = false;
    const escolha = criar("select");
    escolha.setAttribute("aria-label", `Unidade de ${rotulo}`);
    for (const texto of lista) escolha.add(new Option(texto, texto));
    escolha.disabled = lista.length < 2;
    const aviso = criar("p", "aviso");
    aviso.id = `${entrada.id}-aviso`;
    aviso.setAttribute("role", "status");
    entrada.setAttribute("aria-describedby", aviso.id);
    linha.append(entrada, escolha);
    caixa.append(nome, linha, aviso);

    const avisar = (texto, ruim) => {
      aviso.textContent = texto || dica;
      aviso.classList.toggle("ruim", ruim);
      entrada.setAttribute("aria-invalid", String(ruim));
    };
    const mostrar = novo => { [entrada.value, escolha.value] = escrever(novo); };
    let ultimo = valor;
    function mudar() {
      const lido = ler(entrada.value, escolha.value);
      if (lido.erro) {
        avisar(lido.erro, true);
        aoErrar?.();
        return;
      }
      ultimo = lido.valor;
      if (lido.daLista) escolha.value = lido.daLista;
      avisar(lido.ambiguo ? "Lido com o ponto como vírgula decimal." : "", false);
      aoMudar(lido.valor);
    }
    entrada.addEventListener("input", mudar);
    escolha.addEventListener("change", mudar);
    entrada.addEventListener("change", () => { if (entrada.getAttribute("aria-invalid") !== "true") mostrar(ultimo); });
    mostrar(valor);
    avisar("", false);
    return {
      caixa, entrada,
      atualizar(novo) {
        ultimo = novo;
        if (document.activeElement === entrada || document.activeElement === escolha) return;
        mostrar(novo);
        avisar("", false);
      }
    };
  }

  // Um número com sinal, guardado em texto no SI. unidades: [[nome, fator]].
  // vazio: o campo pode ficar em branco, e aí o valor é "".
  function deNumero({ base, unidades, menor, maior, faixa, valor, vazio = false, piso = 1, ...opcoes }) {
    const fatorDe = nome => unidades.find(([texto]) => texto === nome)[1];
    const melhor = numero => ([...unidades].reverse().find(([, fator]) => Math.abs(numero) >= piso * fator * (1 - 1e-9)) || (numero ? unidades[0] : unidades.find(([, fator]) => fator === 1) || unidades[0]))[0];
    return campo({
      lista: unidades.map(([nome]) => nome),
      valor: vazio && valor === "" ? "" : Number(valor),
      ...opcoes,
      ler(texto, daLista) {
        if (vazio && !texto.trim()) return { valor: "" };
        if (!texto.trim()) return { erro: "Escreva um valor. Pode ser 0." };
        const lido = base === "°" ? { valor: Numeros.ler(texto.replace(/°\s*$/, "")) } : Unidades.ler(texto, base, fatorDe(daLista));
        if (!lido || lido.valor === null) return { erro: "Não entendi este número. Exemplo: 2,5." };
        if (!(lido.valor >= menor && lido.valor <= maior)) return { erro: `Use um valor ${faixa}.` };
        return { ...lido, daLista: lido.digitou ? melhor(lido.valor) : daLista };
      },
      escrever(numero) {
        if (numero === "") return ["", (unidades.find(([, fator]) => fator === 1e-6) || unidades[0])[0]];
        const nome = melhor(numero);
        return [Unidades.paraCampo(numero / fatorDe(nome), 9), nome];
      }
    });
  }

  function botao(texto, aoClicar, classe = "") {
    const b = criar("button", classe, texto);
    b.type = "button";
    b.addEventListener("click", aoClicar);
    return b;
  }

  // Ao lado do objeto, sem cobri-lo e sem sair do palco. proibidos: pontos do próprio objeto; evitar: os outros.
  // Em tela estreita, o CSS a põe na base.
  function posicionar(quadro, palco, x, y, raio, proibidos, evitar) {
    const [largura, altura] = [quadro.offsetWidth, quadro.offsetHeight];
    const [maisX, maisY] = [palco.clientWidth - largura - 12, palco.clientHeight - altura - 12];
    const folga = raio + 20;
    const meio = palco.clientHeight / 2 - altura / 2;
    const lados = [[x + folga, y - altura / 2], [x - folga - largura, y - altura / 2], [x + folga, y + folga], [x + folga, y - folga - altura], [x - folga - largura, y + folga], [x - folga - largura, y - folga - altura], [x - largura / 2, y + folga], [x - largura / 2, y - folga - altura], [maisX - 50, meio], [maisX, 12], [maisX, meio], [maisX, maisY], [12, 12], [12, meio], [12, maisY]];
    let melhor = null;
    lados.forEach(([bruto, topo], ordem) => {
      const a = Math.max(12, Math.min(maisX, bruto));
      const b = Math.max(12, Math.min(maisY, topo));
      const cobre = ([px, py], margem) => px > a - margem && px < a + largura + margem && py > b - margem && py < b + altura + margem;
      const custo = 1000 * proibidos.filter(ponto => cobre(ponto, 14)).length + 20 * evitar.filter(ponto => cobre(ponto, 20)).length + ordem;
      if (!melhor || custo < melhor.custo) melhor = { a, b, custo };
    });
    quadro.style.left = `${melhor.a}px`;
    quadro.style.top = `${melhor.b}px`;
  }

  return { criar, deNumero, botao, posicionar };
})();

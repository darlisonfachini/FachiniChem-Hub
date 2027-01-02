// Campos com unidade e o quadro que abre ao lado do objeto clicado.
const Ficha = (() => {
  // Um campo com lista de unidades. aoMudar(valor em SI, unidade) só é chamado com um valor válido.
  // unidades: [[nome, fator]]. validar(valor) devolve um texto de erro ou "".
  function campo({ rotulo, base, unidades, unidade, valor, validar, aoMudar, aoErrar, classe = "" }) {
    const caixa = document.createElement("div");
    if (classe) caixa.className = classe;
    const nome = document.createElement("label");
    nome.textContent = rotulo;
    nome.htmlFor = `campo-${++campo.contador}`;
    const linha = document.createElement("span");
    linha.className = "valor";
    const entrada = document.createElement("input");
    entrada.id = nome.htmlFor;
    entrada.autocomplete = "off";
    entrada.spellcheck = false;
    const lista = document.createElement("select");
    lista.setAttribute("aria-label", `Unidade de ${rotulo}`);
    for (const [texto] of unidades) lista.add(new Option(texto, texto));
    lista.value = unidade;
    const aviso = document.createElement("p");
    aviso.className = "aviso";
    aviso.id = `${entrada.id}-aviso`;
    aviso.setAttribute("role", "status");
    entrada.setAttribute("aria-describedby", aviso.id);
    linha.append(entrada, lista);
    caixa.append(nome, linha, aviso);

    const fator = () => unidades.find(([texto]) => texto === lista.value)[1];
    const mostrar = novo => { entrada.value = Unidades.paraCampo(novo / fator()); };
    const avisar = (texto, ruim) => {
      aviso.textContent = texto;
      aviso.classList.toggle("ruim", ruim);
      entrada.setAttribute("aria-invalid", String(ruim));
    };
    mostrar(valor);
    let ultimo = valor;
    function ler() {
      const escrito = entrada.value.trim();
      // "2 e" conta em cargas elementares; o resto passa pelos prefixos.
      const emE = base === "C" && escrito.match(/^(.*[\d.,])\s*e$/);
      const lido = emE && Numeros.ler(emE[1]) !== null
        ? { valor: Numeros.ler(emE[1]) * Calculo.CARGA_E, digitou: true, ambiguo: false }
        : lerComprimento(escrito, base, fator());
      if (!lido) {
        avisar(escrito ? "Não entendi este número. Exemplo: 2,5." : "Escreva um valor.", true);
        aoErrar?.();
        return;
      }
      const erro = validar(lido.valor);
      if (erro) {
        avisar(erro, true);
        aoErrar?.();
        return;
      }
      ultimo = lido.valor;
      if (emE) lista.value = "e";
      else if (lido.digitou) {
        const certo = unidades.find(([texto, f]) => texto !== "e" && Math.abs(lido.valor) >= f && Math.abs(lido.valor) < 1000 * f);
        if (certo) lista.value = certo[0];
      }
      avisar(lido.ambiguo ? "Lido com o ponto como vírgula decimal." : "", false);
      aoMudar(lido.valor, lista.value);
    }
    entrada.addEventListener("input", ler);
    entrada.addEventListener("change", () => {
      if (entrada.getAttribute("aria-invalid") !== "true") mostrar(ultimo);
    });
    // Trocar a unidade troca o valor: 2 nC vira 2 µC, como a pessoa lê na tela.
    lista.addEventListener("change", ler);
    return { caixa, entrada, lista, mostrar(novo) { ultimo = novo; if (document.activeElement !== entrada) { avisar("", false); mostrar(novo); } } };
  }
  campo.contador = 0;

  // Aceita "30 cm" além dos prefixos comuns.
  const lerComprimento = (texto, base, fator) => (texto ? Unidades.ler(texto, base, fator) : null);

  function botao(texto, aoClicar, classe = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    if (classe) b.className = classe;
    b.addEventListener("click", aoClicar);
    return b;
  }

  // Ao lado do objeto, sem cobri-lo e sem sair do palco. "evitar" são outros pontos que é melhor deixar à vista.
  // Em tela estreita, o CSS a põe na base.
  function posicionar(quadro, palco, x, y, raio, evitar = []) {
    const [largura, altura] = [quadro.offsetWidth, quadro.offsetHeight];
    const [maisX, maisY] = [palco.clientWidth - largura - 8, palco.clientHeight - altura - 8];
    const folga = raio + 26;
    const lados = [[x + folga, y - altura / 2], [x - folga - largura, y - altura / 2], [x + folga, y + folga], [x + folga, y - folga - altura], [x - folga - largura, y + folga], [x - folga - largura, y - folga - altura], [x - largura / 2, y + folga], [x - largura / 2, y - folga - altura], [maisX, 8], [maisX, maisY], [8, 8], [8, maisY]];
    let melhor = null;
    lados.forEach(([bruto, topo], ordem) => {
      const a = Math.max(8, Math.min(maisX, bruto));
      const b = Math.max(8, Math.min(maisY, topo));
      const cobre = (px, py, margem) => px > a - margem && px < a + largura + margem && py > b - margem && py < b + altura + margem;
      const custo = (cobre(x, y, raio + 6) ? 1000 : 0) + 20 * evitar.filter(([px, py]) => cobre(px, py, 18)).length + ordem;
      if (!melhor || custo < melhor.custo) melhor = { a, b, custo };
    });
    quadro.style.left = `${melhor.a}px`;
    quadro.style.top = `${melhor.b}px`;
  }

  return { campo, botao, posicionar };
})();

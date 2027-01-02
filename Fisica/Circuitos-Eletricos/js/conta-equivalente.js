// Os cartões do equivalente: cada quadro do filme com a miniatura e a conta com números.
const ContaEquivalente = (() => {
  const { fracao, linha, cartao, letra } = Formula;
  const F = Nucleo.Fracao;
  const UM = F.de(1);
  const TITULOS = {
    inicio: "O circuito, só com os nós", sobra: "Tirar o que sobra", simetria: "Juntar os nós iguais", equilibrio: "Juntar os nós da ponte equilibrada", laco: "Tirar o que está em um nó só",
    paralelo: "Paralelo", serie: "Série", triangulo: "Triângulo em estrela", malha: "Estrela em malha"
  };

  const escrever = (f, info) => {
    const { exato, perto } = Valores.mostrar(f, info.tipo, info.letra);
    return exato || perto;
  };
  const simbolo = info => letra(info.tipo, "eq");

  function soma(valores, total, info) {
    const iguais = valores.length > 1 && valores.every(valor => valor.igual(valores[0]));
    const curta = iguais && valores.length > 2 ? `${valores.length} × ${escrever(valores[0], info)}` : valores.map(valor => escrever(valor, info)).join(" + ");
    return linha(`${simbolo(info)} = ${curta} = <b>${escrever(total, info)}</b>`);
  }
  function inversos(valores, total, info) {
    const parcelas = valores.map(valor => fracao("1", escrever(valor, info))).join(" + ");
    return linha(`${fracao("1", simbolo(info))} = ${parcelas}, então ${simbolo(info)} = <b>${escrever(total, info)}</b>`);
  }

  function formula(quadro, info) {
    const { regra, partes, depois, novos } = quadro;
    const valor = e => FilmeTela.valorDe(e, info);
    const novo = depois.elementos.filter(e => novos.includes(e.id));
    const capacitor = info.tipo === "C";
    if (regra === "serie") return (capacitor ? inversos : soma)(partes.map(valor), valor(novo[0]), info);
    if (regra === "paralelo") return (capacitor ? soma : inversos)(partes.map(valor), valor(novo[0]), info);
    if (regra === "triangulo") {
      const total = partes.reduce((acumula, e) => acumula.mais(e.z), F.de(0));
      const texto = capacitor ? "<p>Com capacitores, a troca é feita com 1/C, que soma como uma resistência.</p>" : "";
      return texto + novo.map(e => {
        const [x, y] = partes.filter(lado => lado.a === e.a || lado.b === e.a);
        const nome = e.a === info.a ? "A" : e.a === info.b ? "B" : "";
        const cima = capacitor ? `1/${escrever(valor(x), info)} · 1/${escrever(valor(y), info)}` : `${escrever(x.z, info)} · ${escrever(y.z, info)}`;
        const baixo = partes.map(lado => (capacitor ? `1/${escrever(valor(lado), info)}` : escrever(lado.z, info))).join(" + ");
        return linha(`${nome ? `Do lado de ${nome}: ` : ""}${fracao(cima, baixo)} = ${capacitor ? `1/(<b>${escrever(valor(e), info)}</b>)` : `<b>${escrever(x.z.vezes(y.z).sobre(total), info)}</b>`}`);
      }).join("");
    }
    if (regra === "malha") {
      return `<p>Entre as pontas <i>i</i> e <i>j</i>: ${capacitor ? "com <i>Z</i> = 1/<i>C</i>, " : ""}<i>Z<sub>ij</sub></i> = <i>Z<sub>i</sub></i> · <i>Z<sub>j</sub></i> · (1/<i>Z</i><sub>1</sub> + 1/<i>Z</i><sub>2</sub> + …).</p>${linha(novo.map(e => `<b>${escrever(valor(e), info)}</b>`).join(" · "))}`;
    }
    return "";
  }

  function montar(caixa, filme, info, aoVer) {
    filme.quadros.forEach((quadro, n) => {
      const cartaoFeito = cartao(n || null, TITULOS[quadro.regra], `<p>${quadro.frase}</p>${formula(quadro, info)}`, n === 1);
      const dentro = cartaoFeito.lastElementChild;
      dentro.classList.add("com-miniatura");
      const texto = Ficha.criar("div");
      texto.append(...dentro.childNodes);
      if (n) texto.append(Ficha.botao("Ver no palco", () => aoVer(n), "pequeno"));
      dentro.append(texto);
      // A miniatura só é desenhada quando o cartão abre.
      const por = () => { if (cartaoFeito.open && !dentro.querySelector("canvas")) dentro.prepend(FilmeTela.miniatura(quadro, info)); };
      cartaoFeito.addEventListener("toggle", por);
      por();
      caixa.append(cartaoFeito);
    });
  }

  return { montar, escrever, UM };
})();

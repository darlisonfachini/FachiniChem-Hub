// Os cartões da rede sem fim: a célula, o X, a equação com números, as duas raízes, a entrada e o número de ouro.
const ContaInfinito = (() => {
  const { linha, cartao, fracao, raiz } = Formula;
  const F = Nucleo.Fracao;
  const [ZERO, UM, DOIS, QUATRO] = [0, 1, 2, 4].map(n => F.de(n));
  const X = "<i>X</i>";

  // Tudo com os números da primeira célula: a última desenhada, dividida por k tantas vezes quantas forem precisas.
  function numeros({ achado, forma }) {
    const k = achado.razao;
    let escala = UM;
    for (let n = 1; n < achado.celulas.length; n++) escala = escala.sobre(k);
    const { z11, z22, z12 } = achado.porta;
    const [a, b, c] = [z11, z22, z12].map(z => z.vezes(escala));
    return {
      k, z11: a, z22: b, z12: c,
      serie: forma?.serie.vezes(escala), paralelo: forma?.paralelo.vezes(escala), ordem: forma?.ordem,
      // k·X² + B·X − D = 0
      B: b.menos(k.vezes(a)), D: a.vezes(b).menos(c.vezes(c))
    };
  }

  function escritor(info) {
    const base = info.letra ? (info.tipo === "C" ? `1/${info.letra}` : info.letra) : "";
    // Uma grandeza: 2R, 1/C, ou só o número, em ohms.
    const valor = f => {
      if (!base) return texto(f);
      if (info.tipo === "C") return f.igual(UM) ? base : `${f.cima}/${f.baixo === 1n ? "" : `${f.baixo}`}${info.letra}`;
      return Valores.comLetra(f, info.letra);
    };
    const texto = f => (Math.abs(f.numero) < 1e6 && F.de(String(Number(f.numero.toPrecision(5)))).igual(f) ? Unidades.paraCampo(f.numero, 5) : String(f).replace("-", "−"));
    // O coeficiente de um termo da equação, com o sinal na frente. grau: potência da letra.
    const termo = (f, grau, depois, primeiro = false) => {
      if (f.zero) return "";
      const modulo = f.numero < 0 ? ZERO.menos(f) : f;
      const unidade = grau && base ? (info.tipo === "C" ? (grau === 2 ? `/${info.letra}²` : `/${info.letra}`) : grau === 2 ? `${info.letra}²` : info.letra) : "";
      const numero = modulo.igual(UM) && (unidade || depois) && !unidade.startsWith("/") ? "" : texto(modulo);
      const partes = [`${numero}${unidade}`, depois].filter(Boolean).join("·");
      return `${f.numero < 0 ? (primeiro ? "−" : " − ") : primeiro ? "" : " + "}${partes}`;
    };
    return { valor, termo };
  }

  function montar(caixa, analise, info, app) {
    const { valor: exato } = analise;
    if (analise.diverge || analise.isolada || analise.nula) {
      const frase = analise.diverge ? "Cada célula acrescenta mais um pedaço em série, sem nenhum outro caminho: a soma cresce sem parar." : analise.isolada ? "O que vem depois não chega à entrada: a corrente não encontra um caminho de volta por aquelas células." : "Cada célula abre mais um caminho em paralelo, sem nada em série: com infinitos caminhos, a resistência vai a zero.";
      caixa.append(cartao(1, "O que acontece com infinitas células", `<p>${frase}</p>`, true));
      return;
    }
    const n = numeros(analise);
    const { valor, termo } = escritor(info);
    const capacitor = info.tipo === "C";
    const cresce = !n.k.igual(UM);
    const kX = cresce ? `${n.k.baixo === 1n ? n.k : `(${n.k})·`}${X}` : X;
    const unidade = info.letra ? "" : ` (em ${capacitor ? "1/F" : Valores.UNIDADE[info.tipo]})`;

    const um = cartao(1, "Tirar a primeira célula não muda nada", `<p>O que sobra ainda é infinito. A rede sem a primeira célula é igual à rede inteira${cresce ? `, com todos os valores multiplicados por ${n.k}` : ""}.</p>`, true);
    um.lastElementChild.append(Ficha.botao("Ver a célula se afastar", app.afastarCelula, "pequeno"));
    caixa.append(um);
    caixa.append(cartao(2, `Chame de ${X} o que se vê da entrada da célula`, `<p>${capacitor ? `Capacitores somam pelo inverso: aqui, ${X} é 1/<i>C</i>, e cada capacitor entra como 1/<i>C</i>. ` : ""}Visto da entrada da primeira célula, tudo vale ${X}. Visto da entrada da segunda, o resto vale ${cresce ? `${kX}, porque cada célula é ${n.k} vezes a anterior` : `${X} também`}.</p>`));

    let montagem = "";
    if (n.ordem === "serie") montagem = linha(`${X} = ${valor(n.serie)} + ${fracao(`${valor(n.paralelo)} · ${kX}`, `${valor(n.paralelo)} + ${kX}`)}`);
    else if (n.ordem === "paralelo") montagem = linha(`${X} = ${fracao(`${valor(n.paralelo)} · (${valor(n.serie)} + ${kX})`, `${valor(n.paralelo)} + ${valor(n.serie)} + ${kX}`)}`);
    else montagem = `<p>A célula tem mais de duas peças. Medida pelas duas portas: aberta na saída, a entrada vale ${valor(n.z11)}; aberta na entrada, a saída vale ${valor(n.z22)}; e a ligação entre as duas vale ${valor(n.z12)}.</p>${linha(`${X} = ${valor(n.z11)} − ${fracao(`(${valor(n.z12)})²`, `${valor(n.z22)} + ${kX}`)}`)}`;
    const explica = n.ordem === "serie" ? "A célula tem um componente em série, e depois dele o outro fica em paralelo com o resto." : n.ordem === "paralelo" ? "A célula começa com um componente em paralelo com tudo o que vem depois." : "";
    const equacao = `${termo(n.k, 0, `${X}²`, true)}${termo(n.B, 1, X)}${termo(ZERO.menos(n.D), 2, "")} = 0`;
    caixa.append(cartao(3, "A equação da célula", `${explica ? `<p>${explica}</p>` : ""}${montagem}<p>Multiplicando pelo denominador e juntando os termos${unidade}:</p>${linha(`<b>${equacao}</b>`)}`));

    const delta = n.B.vezes(n.B).mais(QUATRO.vezes(n.k).vezes(n.D));
    const raizDelta = Math.sqrt(delta.numero);
    const [boa, ruim] = [1, -1].map(sinal => (-n.B.numero + sinal * raizDelta) / (2 * n.k.numero));
    const decimal = numero => (info.letra ? `${Numeros.formatar(numero, 4)}${capacitor ? `/${info.letra}` : `\u00a0${info.letra}`}` : `${Numeros.formatar(numero, 4)}${capacitor ? "" : `\u00a0${Valores.UNIDADE[info.tipo]}`}`);
    const semEntrada = analise.semEntrada;
    const resposta = Valores.comRaiz(exato, info.tipo, info.letra);
    const nomeAB = `${Formula.letra(info.tipo, "AB")}`;
    const fecho = semEntrada
      ? linha(`${nomeAB} = ${capacitor ? `1/${X}` : X} = <b>${resposta.exato || resposta.perto}</b>${resposta.exato && resposta.perto ? ` ≈ ${resposta.perto}` : ""}`)
      : "";
    caixa.append(cartao(4, "As duas raízes, e por que só uma serve",
      `${linha(`${X} = ${fracao(`${n.B.zero ? "" : `${termo(ZERO.menos(n.B), 1, "", true)} `}± ${raiz(`${termo(delta, 2, "", true)}`)}`, String(DOIS.vezes(n.k)))}`)}
      <p>Uma dá ${X} = <b>${decimal(boa)}</b>. A outra dá ${decimal(ruim)}: negativa, e ${capacitor ? "capacitores ligados entre si nunca somam um valor negativo" : info.tipo === "L" ? "indutores ligados entre si nunca somam um valor negativo" : "resistores ligados entre si nunca somam uma resistência negativa"}. Só a positiva serve.</p>${fecho}`));
    if (!semEntrada) {
      caixa.append(cartao(5, "O trecho da entrada", `<p>Antes da primeira célula há um trecho diferente. A página põe ${X} no lugar de toda a rede sem fim e resolve o que sobra, entre A e B.</p>${linha(`${nomeAB} = <b>${resposta.exato || resposta.perto}</b>${resposta.exato && resposta.perto ? ` ≈ ${resposta.perto}` : ""}`)}`));
    }
    if (Infinito.ehPhi(exato)) {
      const termos = Infinito.fibonacci(6);
      const ouro = cartao(null, "φ, o número de ouro", `<p>O valor é φ = (1 + √5)/2 = 1,618…, o mesmo número das razões entre termos vizinhos da sequência de Fibonacci: 1, 1, 2, 3, 5, 8, 13, 21, 34…</p><p>Não é coincidência. A escada com 1, 2, 3… células vale</p>${linha(`${termos.join(", ")}…`)}<p>e cada uma é uma razão de números de Fibonacci. Quanto mais células, mais perto de φ.</p>`);
      ouro.id = "cartao-phi";
      caixa.append(ouro);
    }
  }
  return { montar, numeros };
})();

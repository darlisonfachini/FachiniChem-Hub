const Automatico = (() => {
  const { fracao, dividir } = Fracoes;
  const contar = nome => Formulas.contar(Equacao.formula(nome), nome);
  const ehReferencia = nome => [...Catalogo.referencias.values()].includes(nome);

  function formacao(nome) {
    const termos = [];
    for (const [simbolo, n] of Object.entries(contar(nome))) {
      const elemento = Catalogo.referencias.get(simbolo);
      if (!elemento) throw Error("Falta referência para " + simbolo + ". Use o modo manual.");
      const fator = String(dividir(fracao(BigInt(2 * n), 2n), fracao(BigInt(contar(elemento)[simbolo]))));
      termos.push((fator === "1" ? "" : fator + " ") + elemento);
    }
    return [termos.join(" + ") + " -> " + nome, String(Catalogo.buscar(nome).h).replace(".", ",")];
  }
  function balancear(nomes, corte) {
    const composicoes = nomes.map(contar);
    const elementos = new Set(composicoes.flatMap(atomos => Object.keys(atomos)));
    // O dobro de cada índice, para o meio H2O de alguns hidratos também ser inteiro.
    const matriz = [...elementos].map(simbolo => composicoes.map((atomos, i) =>
      BigInt(2 * (atomos[simbolo] || 0)) * (i < corte ? 1n : -1n)));
    const base = Balanceia.solucoes(matriz, nomes.length);
    if (base.length > 1) throw Error("Proporção ambígua. Informe os coeficientes da reação desejada.");
    const vetor = base.length && Balanceia.positivo(base[0]);
    if (!vetor || vetor.includes(0n)) throw Error("Não há balanceamento positivo. Confira os dois lados.");
    const termos = vetor.map((n, i) => (n === 1n ? "" : n + " ") + nomes[i]);
    return termos.slice(0, corte).join(" + ") + " -> " + termos.slice(corte).join(" + ");
  }
  function sugerir(texto) {
    const lados = Equacao.ler(texto).map(lado => lado.map(item => ({ ...item, nome: Catalogo.achar(item.nome) })));
    const nomes = lados.flat().map(item => item.nome);
    if (new Set(nomes).size !== nomes.length) throw Error("Simplifique as espécies repetidas antes de sugerir.");
    const explicito = lados.flat().some(item => item.explicito);
    const alvo = explicito
      ? lados.map(lado => lado.map(item => (String(item.coeficiente) === "1" ? "" : item.coeficiente + " ") + item.nome).join(" + ")).join(" -> ")
      : balancear(nomes, lados[0].length);
    if (Calculo.ler) Calculo.ler(alvo);
    else Calculo.resolver(alvo);
    const produtos = nomes.filter(nome => !ehReferencia(nome));
    if (Calculo.ler && produtos.length > 10) throw Error("Mais de dez etapas. Agrupe reações no modo manual.");
    return { alvo, etapas: produtos.map(formacao), produtos };
  }
  return { sugerir, formacao };
})();

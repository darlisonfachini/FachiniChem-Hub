const Calculo = (() => {
  const ligacoes = { ...Dados.ligacoes, ...MaisDados.ligacoes };
  const atomos = { ...Dados.atomos, ...MaisDados.atomos };
  // As treze reações de dados.js e as de mais-dados.js, na mesma forma.
  const reacoes = {};
  for (const [id, lados] of Object.entries(Dados.reacoes)) reacoes[id] = { lados };
  for (const [grupo, itens] of Object.entries(MaisDados.reacoes)) {
    for (const [titulo, reagentes, produtos, nota] of itens) reacoes[titulo] = { titulo, grupo, nota, lados:[reagentes, produtos] };
  }
  function energia(id) {
    const molecula = ligacoes[id];
    // Somar em J/mol preserva as três casas da tabela antes de dividir.
    let soma = -Math.round(molecula.h * 1000);
    for (const [,simbolo,indice] of id.matchAll(/([A-Z][a-z]?)(\d*)/g)) {
      soma += Number(indice || 1) * Math.round(atomos[simbolo][1] * 1000);
    }
    // Uma ligação que não está sozinha na molécula: desconta as outras com o valor de referência delas.
    for (const [outra, n] of Object.entries(molecula.menos || {})) soma -= 1000 * n * energia(outra);
    return soma / (1000 * molecula.quantidade);
  }
  // As ligações de uma molécula, como { referência: quantidade }.
  function composicao(id) {
    if (Object.hasOwn(MaisDados.moleculas, id)) return MaisDados.moleculas[id][2];
    const { quantidade, menos } = ligacoes[id];
    return { [id]:quantidade, ...menos };
  }
  function exemplo(id) {
    return reacoes[id].lados.map(lado => {
      const total = new Map();
      for (const [molecula, coeficiente] of Object.entries(lado)) {
        for (const [referencia, n] of Object.entries(composicao(molecula))) total.set(referencia, (total.get(referencia) || 0) + coeficiente * n);
      }
      return [...total].map(([referencia, n]) => ({ referencia, nome:ligacoes[referencia].nome, n, d:energia(referencia) }));
    });
  }
  // ΔH° pelas entalpias de formação tabeladas, para comparar com a estimativa.
  function tabelado(id) {
    const h = molecula => Math.round(1000 * (Object.hasOwn(MaisDados.moleculas, molecula) ? MaisDados.moleculas[molecula][1] : ligacoes[molecula].h));
    const [reagentes, produtos] = reacoes[id].lados.map(lado => Object.entries(lado).reduce((soma, [molecula, n]) => soma + n * h(molecula), 0));
    return (produtos - reagentes) / 1000;
  }
  function numero(texto) {
    const inteiro = Numeros.ler(texto);
    const partes = inteiro === null ? texto.split("/").map(Numeros.ler) : [inteiro];
    const valor = partes[0] / (partes[1] ?? 1);
    if (partes.length > 2 || partes.some(parte => parte === null || parte < 0) || !(valor >= 1e-9 && valor <= 1e9)) {
      throw Error("Use um número positivo entre 10⁻⁹ e 10⁹, sem unidade.");
    }
    return valor;
  }
  // C-C, C \\equiv N, \\ce{C#N} e C=O viram C–C, C≡N, C≡N e C=O.
  function ligacao(texto) {
    return Numeros.limpar(texto).replace(/\\ce\s*/g, "").replace(/\\equiv(?![a-z])|#/g, "≡").replace(/[{}$]/g, "")
      .replace(/\s*([=≡])\s*/g, "$1").replace(/\s*[-–—]\s*/g, "–").trim();
  }
  function comuns(lados) {
    const grupos = new Map();
    lados.forEach((lado,i) => {
      for (const {nome,d,n} of lado) {
        const chave = JSON.stringify([nome,d]);
        if (!grupos.has(chave)) grupos.set(chave,{nome,d,quantidades:[0,0]});
        grupos.get(chave).quantidades[i] += n;
      }
    });
    return [...grupos.values()].map(({nome,d,quantidades}) =>
      ({nome,d,n:Math.min(...quantidades)})).filter(item => item.n > 0);
  }
  function resolver(lados) {
    const totais = lados.map(lado => lado.reduce((soma,item) => soma + item.n * item.d,0));
    const diferenca = totais[0] - totais[1];
    const delta = Math.abs(diferenca) <= 16 * Number.EPSILON * Math.max(...totais) ? 0 : diferenca;
    return { totais, delta, canceladas:comuns(lados) };
  }
  return { ligacoes, reacoes, energia, composicao, exemplo, tabelado, numero, ligacao, resolver };
})();

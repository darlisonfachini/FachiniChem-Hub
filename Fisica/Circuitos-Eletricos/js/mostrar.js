// O que cada peça mostra ao lado dela quando há corrente: a escolha na barra e os textos.
const Mostrar = (() => {
  const OPCOES = [["ambos", "corrente e tensão"], ["i", "só a corrente"], ["v", "só a tensão"], ["p", "a potência"], ["nada", "só os valores"]];
  // Uma escolha só, que vale para todas as contas.
  function criar(app) {
    if (app.aoLado) return app.aoLado;
    const caixa = Ficha.criar("label", "", "Mostrar:");
    const lista = Ficha.criar("select");
    for (const [valor, texto] of OPCOES) lista.add(new Option(texto, valor));
    lista.addEventListener("change", app.pedir);
    caixa.append(lista);
    const formatar = { i: m => Unidades.formatar(Math.abs(m.i), "A"), v: m => Unidades.formatar(Math.abs(m.v), "V"), p: m => Unidades.formatar(Math.abs(m.p), "W") };
    // m: { i, v, p }.
    function linhas(peca, m) {
      if (peca.tipo === "fio" || peca.tipo === "semFim") return [];
      if (peca.tipo === "amperimetro") return [formatar.i(m)];
      if (peca.tipo === "voltimetro") return [Unidades.formatar(m.v, "V")];
      if (peca.tipo === "chave" || lista.value === "nada") return [];
      return lista.value === "ambos" ? [formatar.i(m), formatar.v(m)] : [formatar[lista.value](m)];
    }
    app.aoLado = { caixa, linhas };
    return app.aoLado;
  }
  // Nome e valor: R₁ 2 Ω.
  const rotulo = (peca, letras) => (peca.tipo === "fio" || peca.tipo === "semFim" ? [] : [`${Pecas.nomeDe(peca)} ${Circuito.valorEscrito(peca, letras)}`.trim()]);
  return { criar, rotulo };
})();

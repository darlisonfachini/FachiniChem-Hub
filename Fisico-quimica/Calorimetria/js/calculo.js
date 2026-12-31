const Calculo = (() => {
  const minimo = -273.15;
  function erro(campo, mensagem) {
    throw Object.assign(new Error(mensagem), { campo });
  }
  function numero(texto, campo) {
    const valor = Numeros.ler(texto);
    // Um número pequeno demais para o computador viraria zero sem aviso.
    if (valor === null || (valor === 0 && /[1-9]/.test(Numeros.partes(texto)?.numero || ""))) erro(campo, "Digite um número finito, sem unidade.");
    return valor;
  }
  function validar(dados, positivos, temperaturas, livres) {
    for (const campo of [...positivos, ...temperaturas, ...livres]) {
      const valor = dados[campo];
      if (valor === null) continue; // propriedade em branco: só faz falta se a curva passar por ela
      if (!Number.isFinite(valor) || Math.abs(valor) > 1e15 || (valor && Math.abs(valor) < 1e-15)) {
        erro(campo, "Fora da faixa numérica. Use zero quando permitido ou módulo entre 10⁻¹⁵ e 10¹⁵.");
      }
      if (positivos.includes(campo) && valor <= 0) erro(campo, "Informe um valor positivo.");
      if (temperaturas.includes(campo) && valor <= minimo) erro(campo, "Use uma temperatura maior que −273,15 °C.");
    }
  }
  // Amostras a, b e, se houver, 3 a 6. Cada uma tem massa (m), temperatura (t) e calor específico (c).
  const LETRAS = ["a", "b", "3", "4", "5", "6"];
  function mistura(dados) {
    const { capacidade, tc } = dados;
    const amostras = LETRAS.filter(id => dados["m" + id] !== undefined);
    validar(dados, amostras.flatMap(id => ["m" + id, "c" + id]), [...amostras.map(id => "t" + id), ...(capacidade ? ["tc"] : [])], ["capacidade"]);
    if (capacidade < 0) erro("capacidade", "A capacidade não pode ser negativa.");
    const pesos = [...amostras.map(id => dados["m" + id] * dados["c" + id]), capacidade];
    const temperaturas = [...amostras.map(id => dados["t" + id]), capacidade ? tc : 0];
    const soma = pesos.reduce((a, b) => a + b);
    const numerador = pesos.reduce((total, peso, i) => total + peso * temperaturas[i], 0);
    const primeira = temperaturas[0];
    const iguais = temperaturas.every((t, i) => t === primeira || !pesos[i]);
    const final = iguais ? primeira : numerador / soma;
    const calores = pesos.map((peso, i) => peso * (final - temperaturas[i]));
    // O balanço de verdade: a soma dos calores. Só sobra o resíduo de arredondamento do computador.
    const saldo = calores.reduce((a, b) => a + b);
    if (Math.abs(saldo) > 1e-8 * Math.max(...calores.map(Math.abs))) {
      erro(null, "A precisão numérica é insuficiente para fechar o balanço. Confira os dados.");
    }
    return { pesos, temperaturas, soma, numerador, final, calores, saldo };
  }
  // O estado final em palavras, a partir das massas de sólido, líquido e vapor.
  function estado({ massas, final }, { fusao, ebulicao }) {
    const presentes = massas.map((massa, i) => massa > 0 ? i : -1).filter(i => i >= 0);
    const nomes = ["sólido", "líquido", "vapor"];
    if (presentes.length > 1) return presentes.map(i => nomes[i]).join(" e ") + " em equilíbrio";
    const [unica] = presentes;
    if (final === fusao) return `tudo ${nomes[unica]}, no ponto de fusão`;
    if (final === ebulicao) return `tudo ${nomes[unica]}, no ponto de ebulição`;
    return "tudo " + nomes[unica];
  }
  function curva(dados) {
    validar(dados, ["massa","cs","cl","cv","lf","lv"], ["inicial","fusao","ebulicao"], ["q"]);
    const { massa, inicial, fase, q, fusao, ebulicao, cs, cl, cv, lf, lv } = dados;
    if (fusao >= ebulicao) erro("ebulicao","A ebulição deve ser maior que a fusão.");
    const limites = [-Infinity, fusao, ebulicao, Infinity];
    if (![0,1,2].includes(fase) || inicial < limites[fase] || inicial > limites[fase + 1]) {
      erro("fase","Escolha uma fase compatível com a temperatura inicial e os pontos de transição.");
    }
    const sentido = Math.sign(q);
    const etapas = [];
    const massas = [0,0,0];
    let indice = fase;
    let temperatura = inicial;
    let restante = Math.abs(q);
    massas[indice] = massa;
    // Cada passagem alcança a próxima fase ou consome todo o calor disponível.
    while (restante > 0) {
      const fronteira = sentido > 0 ? indice + 1 : indice;
      const limite = limites[fronteira];
      const c = [cs,cl,cv][indice];
      if (c === null && limite !== temperatura) erro(["cs","cl","cv"][indice], `A curva passa pelo ${["sólido","líquido","vapor"][indice]}. Informe este calor específico.`);
      const ateLimite = limite === temperatura ? 0 : massa * c * Math.abs(limite - temperatura);
      const sensivel = Math.min(restante, ateLimite);
      if (sensivel > 0) {
        const anterior = temperatura;
        temperatura = sensivel === ateLimite ? limite : anterior + sentido * sensivel / (massa * c);
        if (temperatura <= minimo) erro("q", "Este resfriamento atingiria ou ultrapassaria o zero absoluto.");
        if (temperatura === anterior || Math.abs(temperatura) > 1e15) erro("q","Variação fora da faixa numérica.");
        etapas.push({ nome:["Sólido","Líquido","Vapor"][indice], anterior, temperatura, c, q:sentido * sensivel });
        restante -= sensivel;
      }
      if (restante <= 16 * Number.EPSILON * Math.abs(q)) break;
      const latente = fronteira === 1 ? lf : lv;
      if (latente === null) erro(fronteira === 1 ? "lf" : "lv", "A curva passa por esta mudança de fase. Informe o calor latente.");
      const necessario = massa * latente;
      const usado = Math.min(restante, necessario);
      const completa = necessario - usado <= 16 * Number.EPSILON * necessario;
      const transformada = completa ? massa : usado / latente;
      const nomes = sentido > 0 ? ["Fusão","Vaporização"] : ["Solidificação","Condensação"];
      etapas.push({ nome:nomes[fronteira-1], temperatura, latente, transformada, q:sentido * usado });
      massas[indice] = massa - transformada;
      indice += sentido;
      massas[indice] = transformada;
      restante -= usado;
      if (restante <= 16 * Number.EPSILON * Math.abs(q)) break;
    }
    return { final:temperatura, massas, etapas };
  }
  return { numero, mistura, curva, estado, LETRAS };
})();

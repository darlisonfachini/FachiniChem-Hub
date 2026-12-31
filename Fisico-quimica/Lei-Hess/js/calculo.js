const Calculo = (() => {
  Equacao.opcoes.agua = true; // aqui o usuário informa o ΔH, então íons e (aq) podem entrar
  const { zero, um, negativo, somar, vezes, dividir, numero } = Fracoes;
  function acumular(mapa, chave, valor) {
    const saldo = somar(mapa.get(chave) || zero, valor);
    if (saldo.n) mapa.set(chave, saldo);
    else mapa.delete(chave);
  }
  function ler(texto) {
    const lados = Equacao.ler(texto);
    const faltam = Equacao.desequilibrio(lados);
    if (faltam.length) throw Error("Confira o balanceamento de " + faltam.join(", ") + ".");
    const especies = new Map();
    lados.forEach((lado, indice) => {
      for (const item of lado) acumular(especies, item.nome, indice ? item.coeficiente : negativo(item.coeficiente));
    });
    if (!especies.size) throw Error("A equação não tem transformação líquida.");
    return especies;
  }
  function decimal(valor) {
    const sinal = valor.n < 0n ? "−" : "";
    const absoluto = valor.n < 0n ? -valor.n : valor.n;
    let resto = absoluto % valor.d;
    let casas = "";
    while (resto && casas.length < 12) {
      resto *= 10n;
      casas += resto / valor.d;
      resto %= valor.d;
    }
    if (resto) return valor.toString().replace("-", "−");
    return sinal + (absoluto / valor.d) + (casas ? "," + casas : "");
  }
  // Quantas casas o decimal exato tem. Devolve null se ele não termina em seis casas.
  function casas(valor) {
    for (let n = 0; n <= 6; n++) if (10n ** BigInt(n) % valor.d === 0n) return n;
    return null;
  }
  // Energia sempre em decimal: { texto, exato }. A conta interna continua em fração.
  function energia(valor, n = 2) {
    const escala = 10n ** BigInt(n);
    const modulo = valor.n < 0n ? -valor.n : valor.n;
    const inteiro = (2n * modulo * escala + valor.d) / (2n * valor.d);
    const texto = String(inteiro).padStart(n + 1, "0");
    const sinal = valor.n < 0n && inteiro ? "−" : "";
    const exato = casas(valor) !== null && casas(valor) <= n;
    if (!exato && inteiro < 1000n && n < 12) return energia(valor, n + 1); // valor pequeno: mostra ao menos três algarismos
    return { texto: sinal + (n ? texto.slice(0, -n) + "," + texto.slice(-n) : texto), exato };
  }
  // As mesmas casas para todos os valores de uma conta.
  function casasComuns(...valores) {
    const lista = valores.map(casas);
    return Math.max(lista.includes(null) ? 2 : 0, ...lista.filter(n => n !== null));
  }
  const letra = indice => "ABCDEFGHIJ"[indice];
  function combinacao(fatores) {
    return fatores.map((fator, i) => {
      if (!fator.n) return "";
      const modulo = fator.n < 0n ? negativo(fator) : fator;
      return (fator.n < 0n ? " − " : " + ") + (modulo.n === modulo.d ? "" : modulo + " ") + letra(i);
    }).join("").trim().replace(/^\+ /, "").replace(/^− /, "−");
  }
  function reduzir(matriz, quantidade) {
    const pivos = [];
    const livres = [];
    for (let coluna = 0; coluna < quantidade; coluna++) {
      const linha = pivos.length;
      const indice = matriz.findIndex((itens, i) => i >= linha && itens[coluna].n);
      if (indice < 0) {
        livres.push(coluna);
        continue;
      }
      [matriz[linha], matriz[indice]] = [matriz[indice], matriz[linha]];
      const divisor = matriz[linha][coluna];
      const base = matriz[linha].map(valor => dividir(valor, divisor));
      matriz[linha] = base;
      matriz.forEach((itens, i) => {
        if (i === linha || !itens[coluna].n) return;
        const fator = negativo(itens[coluna]);
        matriz[i] = itens.map((valor, j) => somar(valor, vezes(fator, base[j])));
      });
      pivos.push(coluna);
    }
    return { pivos, livres };
  }
  function entrada(funcao, texto, campo) {
    try {
      return funcao(texto);
    } catch (erro) {
      erro.campo = campo;
      throw erro;
    }
  }
  // Todos os caminhos até o alvo que usam só reações independentes entre si. Devolve o menor e o maior ΔH.
  function rotas(matriz, quantidade, posto, entalpia) {
    let faixa = null;
    const maior = (a, b) => a.n * b.d > b.n * a.d;
    function testar(escolhidas) {
      const parte = matriz.map(linha => [...escolhidas.map(i => linha[i]), linha.at(-1)]);
      const { pivos } = reduzir(parte, posto);
      if (pivos.length < posto || parte.slice(posto).some(linha => linha.at(-1).n)) return;
      const fatores = Array(quantidade).fill(zero);
      escolhidas.forEach((i, j) => { fatores[i] = parte[j].at(-1); });
      const total = entalpia(fatores);
      if (!faixa) faixa = { menor: total, maior: total };
      if (maior(total, faixa.maior)) faixa.maior = total;
      if (maior(faixa.menor, total)) faixa.menor = total;
    }
    (function escolher(inicio, escolhidas) {
      if (escolhidas.length === posto) return testar(escolhidas);
      for (let i = inicio; i < quantidade; i++) escolher(i + 1, [...escolhidas, i]);
    })(0, []);
    return faixa;
  }
  // folga: quanto os caminhos podem diferir, em kJ/mol, por arredondamento dos dados. Sem ela, qualquer diferença é recusada.
  function resolver(texto, dados, folga = zero) {
    if (!dados.length || dados.length > 10) throw Error("Informe de 1 a 10 reações.");
    const alvo = entrada(ler, texto, "alvo");
    const reacoes = dados.map(([equacao, valor], i) => ({
      termos: entrada(ler, equacao, "reacao" + i),
      calor: entrada(numero, valor, "calor" + i)
    }));
    const colunas = [...reacoes.map(item => item.termos), alvo];
    const nomes = new Set(colunas.flatMap(coluna => [...coluna.keys()]));
    const matriz = [...nomes].map(nome => colunas.map(coluna => coluna.get(nome) || zero));
    const original = matriz.map(linha => [...linha]);
    const { pivos, livres } = reduzir(matriz, dados.length);
    const passa = valor => (valor.n < 0n ? -valor.n : valor.n) * folga.d > folga.n * valor.d;
    let diferem = false;
    const entalpia = fatores => fatores.reduce((soma, fator, i) =>
      somar(soma, vezes(fator, reacoes[i].calor)), zero);
    // Cada variável livre gera um ciclo independente. Todos devem ter entalpia nula.
    for (const livre of livres) {
      const ciclo = dados.map(() => zero);
      ciclo[livre] = um;
      pivos.forEach((coluna, i) => { ciclo[coluna] = negativo(matriz[i][livre]); });
      const desvio = entalpia(ciclo);
      if (desvio.n) diferem = true;
      if (passa(desvio)) throw Error("O ciclo " + combinacao(ciclo) + " soma " + decimal(desvio) +
        " kJ/mol em vez de zero. Confira os valores e possíveis arredondamentos.");
    }
    if (matriz.slice(pivos.length).some(linha => linha.at(-1).n)) {
      throw Error("Não é possível obter a reação desejada. Confira fases, grafia e etapas ausentes.");
    }
    const fatores = dados.map(() => zero);
    pivos.forEach((coluna, i) => { fatores[coluna] = matriz[i].at(-1); });
    const faixa = diferem ? rotas(original, dados.length, pivos.length, entalpia) : null;
    const diferenca = faixa ? somar(faixa.maior, negativo(faixa.menor)) : zero;
    if (passa(diferenca)) throw Error("Conforme o caminho, o ΔH desejado muda " + decimal(diferenca) + " kJ/mol. Confira os valores e possíveis arredondamentos.");
    const lados = [new Map(), new Map()];
    const etapas = reacoes.map((reacao, i) => {
      const termos = new Map();
      for (const [nome, valor] of reacao.termos) {
        const saldo = vezes(valor, fatores[i]);
        if (!saldo.n) continue;
        termos.set(nome, saldo);
        if (saldo.n < 0n) acumular(lados[0], nome, negativo(saldo));
        else acumular(lados[1], nome, saldo);
      }
      return { termos, calor: vezes(reacao.calor, fatores[i]) };
    });
    const cancelados = new Map();
    for (const [nome, antes] of lados[0]) {
      const depois = lados[1].get(nome);
      if (depois) cancelados.set(nome, antes.n * depois.d < depois.n * antes.d ? antes : depois);
    }
    return { alvo, reacoes, fatores, etapas, cancelados, total: entalpia(fatores), multipla: livres.length > 0, faixa: diferenca.n ? faixa : null, desviam: diferem };
  }
  return { ler, numero, resolver, decimal, energia, casasComuns, letra, combinacao, negativo };
})();

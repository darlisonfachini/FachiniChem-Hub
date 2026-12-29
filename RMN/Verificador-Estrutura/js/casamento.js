// Liga os sinais medidos aos previstos pela atribuição de menor custo.
const Casamento = (() => {
  const TETO = 6; // maior custo da distância, e o custo de tipo errado, de sobra e de H sem par
  const PERTO = 3; // desvios
  const PARTIDO = 3, METADES = 1; // custo de separar em sinais diferentes um sinal previsto
  const DESEMPATE = 1.001; // entre dois arranjos de mesmo custo, fica o que casa com o previsto mais perto
  const PROIBIDO = 1e6;

  // Húngaro, O(n³), matriz quadrada. Devolve a coluna de cada linha.
  function atribuir(matriz) {
    const n = matriz.length;
    const u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), linhaDe = Array(n + 1).fill(0), antes = Array(n + 1);
    for (let i = 1; i <= n; i++) {
      linhaDe[0] = i;
      let j0 = 0;
      const menor = Array(n + 1).fill(Infinity), usada = Array(n + 1).fill(false);
      do {
        usada[j0] = true;
        const i0 = linhaDe[j0];
        let passo = Infinity, j1;
        for (let j = 1; j <= n; j++) {
          if (usada[j]) continue;
          const reduzido = matriz[i0 - 1][j - 1] - u[i0] - v[j];
          if (reduzido < menor[j]) [menor[j], antes[j]] = [reduzido, j0];
          if (menor[j] < passo) [passo, j1] = [menor[j], j];
        }
        for (let j = 0; j <= n; j++) {
          if (usada[j]) {
            u[linhaDe[j]] += passo;
            v[j] -= passo;
          } else menor[j] -= passo;
        }
        j0 = j1;
      } while (linhaDe[j0]);
      for (; j0; j0 = antes[j0]) linhaDe[j0] = linhaDe[antes[j0]];
    }
    const colunas = Array(n);
    for (let j = 1; j <= n; j++) colunas[linhaDe[j] - 1] = j - 1;
    return colunas;
  }

  // Distância do previsto ao medido: zero dentro da faixa medida.
  const distancia = (p, m) => Math.max(0, (m.de ?? m.d) - p.delta, p.delta - (m.ate ?? m.d));

  // O H trocável aparece em qualquer lugar de −1 a 16 ppm.
  function custoDoPar(p, m) {
    if (p.trocavel) return m.d >= -1 && m.d <= 16 ? 1 : PROIBIDO;
    // O solvente só casa com quem fica perto dele; senão, esconderia um sinal que falta.
    if (m.opcional && distancia(p, m) > PERTO * p.desvio) return PROIBIDO;
    const tipoErrado = m.tipo !== undefined && m.tipo !== p.nH;
    return Math.min(distancia(p, m) / p.desvio, TETO) + (tipoErrado ? TETO : 0);
  }

  // Coluna de cada linha, ou -1. Cada linha e cada coluna pode ficar sem par, pelo custo dela.
  function casar(custos, semLinha, semColuna) {
    const [n, m] = [semLinha.length, semColuna.length];
    const matriz = Array.from({ length: n + m }, (_, i) => Array.from({ length: n + m }, (_, j) =>
      (i < n ? (j < m ? DESEMPATE * custos(i, j) : semLinha[i]) : j < m ? semColuna[j] : 0)));
    return atribuir(matriz).slice(0, n).map((j) => (j < m ? j : -1));
  }

  // Junta as unidades (um sinal ou um H) em pares de sinais e calcula o custo. Os trocáveis não entram na média.
  function resumir(previstos, medidos, linhas, colunas, coluna, custos, semLinha, semColuna) {
    const pares = new Map(), semPar = new Set(), sobras = new Set(), usadas = new Set();
    let custo = 0, naMedia = 0; // somado à parte, para o trocável não deixar resto de arredondamento
    linhas.forEach((p, i) => {
      const j = coluna[i];
      const valor = j < 0 ? semLinha[i] : custos(i, j);
      custo += valor;
      if (!previstos[p].trocavel) naMedia += valor;
      if (j < 0) return semPar.add(p);
      usadas.add(j);
      const m = colunas[j];
      const par = pares.get(`${p} ${m}`) ?? { p, m, custo: 0 };
      par.custo += valor;
      if (linhas.length > previstos.length || colunas.length > medidos.length) par.n = (par.n ?? 0) + 1;
      pares.set(`${p} ${m}`, par);
    });
    colunas.forEach((m, j) => {
      if (usadas.has(j) || medidos[m].opcional) return;
      sobras.add(m);
      custo += semColuna[j];
      naMedia += semColuna[j];
    });
    const lista = [...pares.values()];
    const soTrocavel = (m) => !sobras.has(m) && lista.some((par) => par.m === m) && lista.every((par) => par.m !== m || previstos[par.p].trocavel);
    const nPrevistos = previstos.filter((p) => !p.trocavel).length;
    const nMedidos = medidos.filter((x, m) => !x.opcional && !soTrocavel(m)).length;
    // Onde o previsto sem par aparece: o sinal medido mais perto, que ele divide.
    const junto = [...semPar].map((p) => (previstos[p].trocavel || !medidos.length ? -1 :
      medidos.map((m) => custoDoPar(previstos[p], m)).reduce((melhor, c, m, todos) => (c < todos[melhor] ? m : melhor), 0)));
    return { pares: lista, semPar: [...semPar], junto, sobras: [...sobras], custo, contam: Math.max(nPrevistos, nMedidos, 1), media: naMedia / Math.max(nPrevistos, nMedidos, 1) };
  }

  // Um sinal para um sinal: ¹³C, e ¹H sem integral.
  function sinais(previstos, medidos) {
    const tabela = previstos.map((p) => medidos.map((m) => custoDoPar(p, m)));
    // O sinal que pode aparecer dobrado (amida) ganha uma segunda linha, que não custa nada se sobrar.
    const linhas = [...previstos.keys(), ...previstos.flatMap((p, i) => (p.dobra ? [i] : []))];
    const custos = (i, j) => tabela[linhas[i]][j] + (i < previstos.length ? 0 : METADES);
    const maisPerto = (linha) => {
      const possiveis = linha.filter((c) => c < PROIBIDO);
      return possiveis.length ? Math.min(...possiveis) : TETO;
    };
    const semLinha = linhas.map((p, i) => (previstos[p].trocavel || i >= previstos.length ? 0 : maisPerto(tabela[p]) + 1 + (previstos[p].par ? 0.2 : 0)));
    const semColuna = medidos.map((m) => (m.opcional ? 0 : TETO));
    const coluna = casar(custos, semLinha, semColuna);
    const usadas = [...linhas.keys()].filter((i) => i < previstos.length || coluna[i] >= 0);
    return resumir(previstos, medidos, usadas.map((i) => linhas[i]), [...medidos.keys()], usadas.map((i) => coluna[i]),
      (i, j) => custos(usadas[i], j), usadas.map((i) => semLinha[i]), semColuna);
  }

  // Um H para um H, quando todos os medidos têm integral. Cada sinal inteiro pesa como um.
  function protons(previstos, medidos) {
    const unidades = (lista) => lista.flatMap((sinal, k) => Array(sinal.nH).fill(k));
    const [linhas, colunas] = [unidades(previstos), unidades(medidos)];
    const custos = (i, j) => custoDoPar(previstos[linhas[i]], medidos[colunas[j]]) / previstos[linhas[i]].nH;
    const semLinha = linhas.map((p) => (previstos[p].trocavel ? 0 : TETO / previstos[p].nH));
    const semColuna = colunas.map((m) => (medidos[m].opcional ? 0 : TETO / medidos[m].nH));
    const coluna = casar(custos, semLinha, semColuna);
    const r = resumir(previstos, medidos, linhas, colunas, coluna, custos, semLinha, semColuna);
    // H de um mesmo sinal previsto em sinais medidos diferentes: só é comum nos dois H de um CH₂ e nos dois grupos de uma amida.
    let partidos = 0;
    previstos.forEach((p, k) => {
      if (p.trocavel) return;
      const pedacos = r.pares.filter((par) => par.p === k);
      if (pedacos.length > 1) partidos += (pedacos.length - 1) * ((pedacos.every((par) => par.n === 1) && p.nH === 2) || (p.dobra && pedacos.length === 2) ? METADES : PARTIDO);
    });
    return { ...r, custo: r.custo + partidos, media: r.media + partidos / r.contam };
  }

  return { atribuir, distancia, sinais, protons, TETO };
})();

// A tabela sinal por sinal e o que a pessoa leva da página: texto e CSV. Sem tela.
const Relatorio = (() => {
  const NIVEIS = { combina: "Combina", duvidoso: "Duvidoso", "não combina": "Não combina" };
  const NUCLEOS = { c: "¹³C", h: "¹H" };
  const CASAS = { c: 1, h: 2 };
  const PROVA = "Combinar não prova a estrutura: mostra que os sinais não a contradizem.";
  const COLUNAS = ["nucleo", "sinal", "grupo", "previsto_ppm", "faixa_de_ppm", "faixa_ate_ppm", "medido_ppm", "diferenca_ppm", "situacao"];

  const numero = (valor, casas) => valor.toFixed(casas).replace(/^-(?=[0.]+$)/, "").replace(".", ",").replace("-", "−");
  const comSinal = (valor, casas) => (Number(valor.toFixed(casas)) > 0 ? "+" : "") + numero(valor, casas);
  const medido = (m, casas) => (m.de === undefined ? numero(m.d, casas) : `${numero(m.de, casas)} a ${numero(m.ate, casas)}`);
  const letraDe = (k) => String.fromCharCode(65 + (k % 26)) + (k < 26 ? "" : Math.floor(k / 26) + 1);

  // Do medido ao previsto, com sinal. Numa faixa medida, conta a partir da ponta mais próxima.
  function diferenca(previsto, m) {
    const d = Casamento.distancia(previsto, m);
    if (m.de === undefined) return m.d - previsto.delta;
    return m.de > previsto.delta ? d : -d;
  }

  function situacao(nucleo, previsto, pares, semPar, medidos) {
    if (previsto.trocavel) return "movel";
    if (semPar) return pares.length ? "faltam" : "sem";
    const fator = nucleo === "c" ? REDE.fatorFaixa : CORTES.fatorH;
    if (pares.some((m) => Casamento.distancia(previsto, medidos[m]) > fator * previsto.desvio)) return "fora";
    return pares.some((m) => medidos[m].tipo !== undefined && medidos[m].tipo !== previsto.nH) ? "tipo" : "ok";
  }

  // Uma linha por sinal previsto, do maior δ para o menor, e uma por medido que ficou sem par.
  // `chave`: a letra do sinal, ou "_3" para o medido 3 sem par.
  function linhas(comparacao, nucleo) {
    const { previstos, medidos, casamento } = comparacao[nucleo];
    const casas = CASAS[nucleo];
    const usados = new Set();
    const saida = previstos.map((previsto, p) => {
      const pares = casamento.pares.filter((par) => par.p === p).map((par) => par.m);
      pares.forEach((m) => usados.add(m));
      const k = casamento.semPar.indexOf(p);
      const estado = situacao(nucleo, previsto, pares, k >= 0, medidos);
      const junto = estado === "sem" && casamento.junto[k] >= 0 ? casamento.junto[k] : null;
      const n = nucleo === "c" ? previsto.nC : previsto.nH;
      const letra = previsto.letra ?? letraDe(p);
      return {
        chave: letra, letra, pares, junto, previsto,
        estado: junto === null ? estado : "divide",
        grupo: nucleo === "c" ? `${previsto.tipo}${n > 1 ? ` (${n} C)` : ""}` : `${previsto.tipo} (${n} H)`,
        faixa: previsto.trocavel ? null : nucleo === "c" ? previsto.faixa
          : [-1, 1].map((s) => previsto.delta + s * CORTES.fatorH * previsto.desvio),
        medidos: pares.map((m) => medido(medidos[m], casas)),
        diferencas: previsto.trocavel ? [] : pares.map((m) => diferenca(previsto, medidos[m])),
      };
    });
    const sobras = medidos.flatMap((x, m) => (casamento.sobras.includes(m) || (x.opcional && !usados.has(m))
      ? [{ chave: `_${m}`, letra: "", pares: [m], junto: null, previsto: null, estado: x.opcional ? "solvente" : "sobrou",
        grupo: "sem par", faixa: null, medidos: [medido(x, casas)], diferencas: [] }] : []));
    return [...saida, ...sobras];
  }

  function rotulo({ estado, junto }, comparacao, nucleo) {
    if (estado === "divide") return `divide o sinal de ${numero(comparacao[nucleo].medidos[junto].d, CASAS[nucleo])} ppm`;
    return { ok: "na faixa", fora: "fora da faixa", tipo: "tipo trocado", sem: "sem par", faltam: "faltam H",
      movel: "móvel, não conta", sobrou: "sobrou", solvente: "solvente ou água" }[estado];
  }

  // "¹³C: 5 de 9 sinais na faixa · 2 sem par". Conta sinais medidos; solvente e OH, NH e SH ficam de fora.
  function resumo(comparacao) {
    return ["c", "h"].filter((n) => comparacao[n]).map((nucleo) => {
      const { previstos, medidos, casamento } = comparacao[nucleo];
      const tabela = linhas(comparacao, nucleo);
      const contam = [], certos = [], distancias = [];
      medidos.forEach((x, m) => {
        const donas = tabela.filter((l) => l.previsto && l.pares.includes(m));
        const fixas = donas.filter((l) => !l.previsto.trocavel);
        if ((x.opcional && !fixas.length) || (donas.length && !fixas.length)) return;
        contam.push(m);
        if (fixas.length && fixas.every((l) => l.estado !== "fora" && l.estado !== "tipo")) certos.push(m);
      });
      for (const { p, m } of casamento.pares) if (!previstos[p].trocavel) distancias.push(Math.abs(diferenca(previstos[p], medidos[m])));
      const media = distancias.reduce((a, b) => a + b, 0) / (distancias.length || 1);
      const sem = casamento.sobras.length;
      return `${NUCLEOS[nucleo]}: ${certos.length} de ${contam.length} ${contam.length === 1 ? "sinal" : "sinais"} na faixa` +
        (sem ? ` · ${sem} sem par` : distancias.length ? ` · diferença média ${numero(media, CASAS[nucleo])} ppm` : "");
    }).join("; ");
  }

  const versaoDosDados = () => `Dados do nmrshiftdb2: rede de ¹³C treinada com ${REDE.moleculas} moléculas, ` +
    `tabela de ¹H de ${DESLOCAMENTOS.moleculas} moléculas.`;

  // `avisos`: textos que acompanham o veredito; `lista`: o que falta na classificação, se faltar.
  // `resultado`: { nome, smiles, solvente, comparacao, classificacao: [{ nome, smiles, posicao, empate, comparacao }] }.
  function texto({ nome, smiles, solvente, comparacao, classificacao, avisos = [], lista = "" }) {
    const saida = [
      "Verificação de estrutura",
      nome === "Proposta" ? `Estrutura proposta: ${smiles}` : `Estrutura proposta: ${nome} (${smiles})`,
      `Solvente: ${TABELA.solventes[solvente]?.nome ?? "não informado"}`,
      `Veredito: ${NIVEIS[comparacao.nivel]}`,
      ...comparacao.motivos.map((m) => `- ${m}`),
      ...comparacao.semNucleo.map((m) => `- ${m}`),
      ...avisos.map((m) => `Aviso: ${m}`),
    ];
    for (const nucleo of ["c", "h"].filter((n) => comparacao[n])) {
      const casas = CASAS[nucleo];
      saida.push("", `Sinais de ${NUCLEOS[nucleo]} (previsto; faixa provável; medido; diferença; situação)`);
      for (const linha of linhas(comparacao, nucleo)) {
        const { previsto, faixa, medidos, diferencas } = linha;
        saida.push([
          `${linha.letra ? `${linha.letra} ` : ""}${linha.grupo}: ${previsto ? numero(previsto.delta, casas) : "–"}`,
          faixa ? faixa.map((v) => numero(v, casas)).join(" a ") : "–",
          medidos.join(", ") || "–",
          diferencas.map((d) => comSinal(d, casas)).join(", ") || "–",
          rotulo(linha, comparacao, nucleo),
        ].join("; "));
      }
    }
    saida.push("", "Classificação", ...(lista ? [lista] : []),
      ...classificacao.map((c) => `${c.posicao}º ${c.nome} (${c.smiles}): ${NIVEIS[c.comparacao.nivel]}. ${resumo(c.comparacao)}` +
        (c.empate ? ". Praticamente empatada com a 1ª" : "")),
      "", versaoDosDados(), PROVA);
    return saida.join("\n");
  }

  // Para o Excel em português. Nenhuma célula começa como fórmula: "=CH" vira "CH=".
  function celula(valor) {
    let t = String(valor).replace(/^=(.+)/, "$1=");
    if (/^[=+@]|^-(?!\d+(?:,\d+)?(?: \/ -?\d+(?:,\d+)?| a -?\d+(?:,\d+)?|, -?\d+(?:,\d+)?)*$)/.test(t)) t = `'${t}`;
    return /[;"\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  }

  function csv({ nome, smiles, solvente, comparacao, classificacao, avisos = [], lista = "" }) {
    const plano = (t) => t.replaceAll("−", "-");
    const tabela = [
      ["estrutura", nome, smiles],
      ["solvente", TABELA.solventes[solvente]?.nome ?? "não informado"],
      ["veredito", NIVEIS[comparacao.nivel]],
      ...[...comparacao.motivos, ...comparacao.semNucleo].map((m) => ["motivo", m]),
      ...[...avisos, ...(lista ? [lista] : [])].map((m) => ["aviso", m]),
      [],
      COLUNAS,
    ];
    for (const nucleo of ["c", "h"].filter((n) => comparacao[n])) {
      const casas = CASAS[nucleo];
      const n = (v) => plano(numero(v, casas));
      for (const linha of linhas(comparacao, nucleo)) {
        const { previsto, faixa, medidos, diferencas } = linha;
        tabela.push([NUCLEOS[nucleo], linha.letra, linha.grupo, previsto ? n(previsto.delta) : "",
          ...(faixa ? faixa.map(n) : ["", ""]), plano(medidos.join(", ")),
          diferencas.map(n).join(" / "), rotulo(linha, comparacao, nucleo)]);
      }
    }
    tabela.push([], ["posicao", "estrutura", "smiles", "veredito", "resumo", "empate"],
      ...classificacao.map((c) => [c.posicao, c.nome, c.smiles, NIVEIS[c.comparacao.nivel], resumo(c.comparacao), c.empate ? "sim" : ""]),
      [], ["dados", versaoDosDados()]);
    return `\uFEFF${tabela.map((l) => l.map(celula).join(";")).join("\r\n")}\r\n`;
  }

  return { linhas, rotulo, resumo, texto, csv, numero, comSinal, NIVEIS, NUCLEOS, CASAS, PROVA };
})();

// A comparação sinal por sinal em palavras, e o que a pessoa leva da página: texto e CSV. Sem tela.
const Relatorio = (() => {
  const NUCLEOS = { c: "¹³C", h: "¹H" };
  const CASAS = { c: 1, h: 2 };
  const PERTO = { c: 1, h: 0.1 }; // ppm: até aqui o par aparece como próximo
  // Nota mais alta de cada nível. O último vale para o resto.
  const NIVEIS = [{ ate: 0.05, nome: "Quase idêntico", classe: "ok" }, { ate: 0.2, nome: "Parecido", classe: "sem" }, { ate: 1, nome: "Distante", classe: "fraco" }];
  const PROVA = "Espectro parecido não prova a estrutura.";

  const numero = (valor, casas) => valor.toFixed(casas).replace(/^-(?=[0.]+$)/, "").replace(".", ",").replace("-", "−");
  const comSinal = (valor, casas) => (Number(valor.toFixed(casas)) > 0 ? "+" : "") + numero(valor, casas);
  const nivel = (nota) => NIVEIS.find((n) => nota <= n.ate);
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  // Uma linha por sinal da pessoa e uma por sinal da base sem par, do maior δ para o menor.
  // { k, ms, meu, base, diferencas, situacao, classe }: `k` é o índice do sinal da pessoa, `ms` os da base.
  function linhas(consulta, sinais, base, nucleo) {
    const casas = CASAS[nucleo];
    const { pares, sobras, semPar } = Comparacao.parear(consulta, base);
    const h = (s) => (s.nH ? ` (${s.nH}H)` : "");
    const daPessoa = sinais.map((s, k) => {
      const ms = pares.filter((p) => p[0] === k).map((p) => p[1]);
      const diferencas = ms.map((m) => s.d - base[m].d);
      const longe = diferencas.some((d) => Math.abs(d) > PERTO[nucleo] + 1e-9);
      const [situacao, classe] = ms.length ? (longe ? ["par distante", "sem"] : ["par", "ok"])
        : s.opcional ? ["solvente ou água", "fraco"] : ["só no seu", "fora"];
      return { k, ms, d: s.d, meu: (s.de === undefined ? numero(s.d, casas) : `${numero(s.ate, casas)} a ${numero(s.de, casas)}`) + h(s),
        base: ms.map((m) => numero(base[m].d, casas) + h(base[m])).join("; "), diferencas, situacao, classe };
    });
    const daBase = semPar.map((m) => ({ k: null, ms: [m], d: base[m].d, meu: "", base: numero(base[m].d, casas) + h(base[m]), diferencas: [], situacao: "só na base", classe: "sem" }));
    return [...daPessoa, ...daBase].sort((a, b) => b.d - a.d);
  }

  // "7 de 8 sinais com par · 1 a mais na base · diferença média 0,3 ppm"
  function resumo(tabela, nucleo) {
    const meus = tabela.filter((l) => l.k !== null && l.situacao !== "solvente ou água");
    const comPar = meus.filter((l) => l.ms.length), daBase = tabela.filter((l) => l.k === null).length;
    const distancias = comPar.flatMap((l) => l.diferencas.map(Math.abs));
    const media = distancias.reduce((a, b) => a + b, 0) / (distancias.length || 1);
    return [`${comPar.length} de ${plural(meus.length, "sinal", "sinais")} com par`,
      ...(daBase ? [`${daBase} a mais na base`] : []),
      ...(distancias.length ? [`diferença média ${numero(media, CASAS[nucleo])} ppm`] : [])].join(" · ");
  }

  // O registro do nmrshiftdb2 ou o DOI do artigo.
  function fonte(artigo) {
    const registro = /^nmrshiftdb2:(\d+)$/.exec(artigo)?.[1];
    return registro ? { nome: `nmrshiftdb2, registro ${registro}`, link: `https://nmrshiftdb.nmr.uni-koeln.de/molecule/${registro}` }
      : { nome: artigo, link: artigo.startsWith("10.") ? `https://doi.org/${artigo}` : null }; // sem DOI, só o nome
  }

  const endereco = (artigo) => fonte(artigo).link ?? artigo;

  // `itens`: [{ posicao, smiles, formula, nota, resumos: { c, h }, artigos }]. `pedido`: { sinais, solvente, formula }.
  const cabecalho = ({ sinais, solvente, formula }) => [
    ...["c", "h"].filter((n) => sinais[n]).map((n) => [`sinais de ${NUCLEOS[n]}`, sinais[n].map((s) => numero(s.d, CASAS[n]) + (s.nH ? ` (${s.nH}H)` : "")).join("; ")]),
    ["solvente", TABELA.solventes[solvente]?.nome ?? "não informado"],
    ...(formula ? [["fórmula", formula]] : []),
  ];

  function texto(pedido, itens, total) {
    return ["Busca de espectros parecidos", ...cabecalho(pedido).map(([a, b]) => `${a[0].toUpperCase()}${a.slice(1)}: ${b}`), total, "",
      ...itens.flatMap((i) => [`${i.posicao}º ${i.formula}: ${nivel(i.nota).nome}`, `   ${i.smiles}`,
        ...Object.entries(i.resumos).map(([n, r]) => `   ${NUCLEOS[n]}: ${r}`),
        `   ${i.artigos.slice(0, 3).map(endereco).join(" ; ")}${i.artigos.length > 3 ? ` e mais ${i.artigos.length - 3}` : ""}`]),
      "", "Dados: NMRexp (10.5281/zenodo.17296666, CC BY 4.0) e nmrshiftdb2.", PROVA].join("\n");
  }

  // Para o Excel em português. Nenhuma célula começa como fórmula: "=CH" vira "CH=".
  function celula(valor) {
    let t = String(valor).replace(/^=(.+)/, "$1=");
    if (/^[=+@-]/.test(t)) t = `'${t}`;
    return /[;"\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  }

  function csv(pedido, itens) {
    const tabela = [...cabecalho(pedido), [],
      ["posicao", "formula", "smiles", "nivel", "nota", "comparacao_13C", "comparacao_1H", "artigos", "fontes"],
      ...itens.map((i) => [i.posicao, i.formula, i.smiles, nivel(i.nota).nome, numero(i.nota, 3), i.resumos.c ?? "", i.resumos.h ?? "", i.artigos.length, i.artigos.map(endereco).join(" ")]),
      [], ["dados", "NMRexp (10.5281/zenodo.17296666, CC BY 4.0) e nmrshiftdb2"]];
    return `\uFEFF${tabela.map((l) => l.map(celula).join(";")).join("\r\n")}\r\n`;
  }

  return { linhas, resumo, nivel, fonte, texto, csv, numero, comSinal, plural, NUCLEOS, CASAS };
})();

// Busca e lista os valores da tabela.
const Consulta = (() => {
  const limpar = (texto) => Leitura.simples(texto).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
  const NOMES = new Map(TABELA.compostos.map((c) => [c.id, [c.nome, ...c.sinonimos, c.cas].filter(Boolean).map(limpar)]));

  // 0 é o nome inteiro, 1 o começo, 2 o começo de uma palavra, 3 o meio.
  function posicao(nomes, texto) {
    return Math.min(...nomes.map((n) => {
      const i = n.indexOf(texto);
      return i < 0 ? 9 : n === texto ? 0 : i === 0 ? 1 : /[\p{L}\d]/u.test(n[i - 1]) ? 3 : 2;
    }));
  }

  function buscar(texto) {
    const procurado = limpar(texto);
    if (!procurado) return [];
    return TABELA.compostos.map((c) => [posicao(NOMES.get(c.id), procurado), c]).filter(([p]) => p < 9)
      .sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  }

  // Uma linha por sinal, do maior δ ao menor. `ids` limita os compostos; solvente null é "todos".
  function listar(solvente, nucleo, ids = null) {
    const linhas = [];
    for (const c of TABELA.compostos) {
      if (ids && !ids.includes(c.id)) continue;
      for (const [s, nucleos] of Object.entries(c.sinais)) {
        if (solvente && s !== solvente) continue;
        const dado = nucleos[nucleo];
        for (const sinal of dado?.sinais ?? []) linhas.push({ composto: c, solvente: s, nucleo, fonte: dado.fonte, escala: dado.escala, ...sinal });
      }
    }
    return linhas.sort((a, b) => b.de + b.ate - a.de - a.ate);
  }

  const numero = (valor, casas = 2) => valor.toFixed(casas).replace(".", ",");
  const COLUNAS = ["Composto", "CAS", "Solvente", "Núcleo", "Grupo", "δ (ppm)", "δ final da faixa", "Multiplicidade", "J (Hz)", "Observação", "Fonte", "DOI"];

  // Para o Excel em português: ponto e vírgula, vírgula decimal e a marca de UTF-8.
  function csv(linhas) {
    const celula = (valor) => {
      const texto = String(valor ?? "").replace(/^=(.*)/, "$1="); // "=CH₂" seria lido como fórmula
      return /[;"\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
    };
    const corpo = linhas.map((l) => [l.composto.nome, l.composto.cas, TABELA.solventes[l.solvente].nome, l.nucleo === "h" ? "¹H" : "¹³C", l.grupo,
      numero(l.ate), l.de === l.ate ? "" : numero(l.de), l.mult, (l.j ?? []).map((j) => String(j).replace(".", ",")).join(" e "),
      [l.nota, l.escala ? `Escala cerca de ${numero(l.escala, 1)} ppm acima da dos outros artigos` : ""].filter(Boolean).join(" "),
      TABELA.fontes[l.fonte].nome, TABELA.fontes[l.fonte].doi]);
    return `\uFEFF${[COLUNAS, ...corpo].map((l) => l.map(celula).join(";")).join("\r\n")}\r\n`;
  }

  return { buscar, listar, csv };
})();

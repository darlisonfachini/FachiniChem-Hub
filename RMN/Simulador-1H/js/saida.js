// O que a pessoa leva da página: texto para artigo, CSV, JCAMP-DX e imagem. Sem tela.
const Saida = (() => {
  const COLUNAS = ["sinal", "tipo", "delta_ppm", "faixa_de_ppm", "faixa_ate_ppm", "confianca", "exemplos", "multiplicidade", "J_Hz", "H"];
  const PONTOS_POR_LINHA = 10; // no JCAMP-DX, da XYDATA
  const MAX_PONTOS = 262144;

  const numero = (valor, casas, virgula = true) => {
    const texto = valor.toFixed(casas).replace(/^-(?=[0.]+$)/, "");
    return virgula ? texto.replace(".", ",") : texto;
  };

  // A posição do multipleto: { de, ate } em ppm, sem o 1% da área em cada ponta.
  function extensao(linhas, grupos, campo) {
    const minhas = linhas.filter((l) => grupos.includes(l.grupo)).sort((a, b) => b.hz - a.hz);
    const total = minhas.reduce((soma, l) => soma + l.area, 0);
    const ponta = (lista) => {
      let soma = 0;
      return lista.find((l) => (soma += l.area) > total * 0.01).hz / campo;
    };
    return { de: ponta(minhas), ate: ponta([...minhas].reverse()) };
  }

  // Do que está na tela à listagem: multipletos que se sobrepõem viram um só, como em um artigo.
  // `sinais`: [{ delta, n, mult, j, grupos }]; `grupos` são os índices usados em `linhas`.
  function listar(sinais, linhas, campo) {
    const lista = [];
    for (const { delta, n, mult, j, grupos } of [...sinais].sort((a, b) => b.delta - a.delta)) {
      if (mult !== "m") {
        lista.push({ delta, n, mult, j });
        continue;
      }
      const novo = { delta, n, mult, j: [], ...extensao(linhas, grupos, campo) };
      // Juntar dois pode fazer o resultado alcançar um terceiro.
      for (let k; (k = lista.findIndex((s) => s.mult === "m" && s.ate <= novo.de && s.de >= novo.ate)) >= 0;) {
        const [outro] = lista.splice(k, 1);
        Object.assign(novo, { delta: Math.max(novo.delta, outro.delta), de: Math.max(outro.de, novo.de), ate: Math.min(outro.ate, novo.ate), n: outro.n + novo.n });
      }
      lista.push(novo);
    }
    return lista.sort((a, b) => b.delta - a.delta);
  }

  // Igual ao texto do Processador Espectral, com o aviso de que o espectro é simulado.
  function texto(lista, { campo, idioma }) {
    if (!lista.length) return "";
    const virgula = idioma === "pt";
    const partes = lista.map(({ delta, de, ate, mult, j, n }) => {
      const extremos = mult === "m" ? [...new Set([numero(de, 2, virgula), numero(ate, 2, virgula)])] : [numero(delta, 2, virgula)];
      const detalhes = [!virgula && mult === "sl" ? "br s" : mult];
      if (j.length) detalhes.push(`J = ${j.map((v) => numero(v, 1, virgula)).join(virgula ? "; " : ", ")} Hz`);
      return `${extremos.join("–")} (${[...detalhes, `${n}H`].join(", ")})`;
    });
    return `${virgula ? "RMN de ¹H simulado" : "Simulated ¹H NMR"} (${campo} MHz) δ ${partes.join(", ")}.`;
  }

  // Uma linha por sinal, para o Excel em português.
  function csv(sinais) {
    const linhas = sinais.map(({ letra, tipo = "", delta, faixa, confianca = "", exemplos = "", corrigido, mult, j, n }) => [
      letra, tipo.replace(/^=/, "'="), numero(delta, 3), ...(faixa && !corrigido ? [numero(faixa[0], 2), numero(faixa[1], 2), confianca, exemplos] : ["", "", confianca, ""]),
      mult, j.map((v) => numero(v, 1)).join(" "), n,
    ]);
    return `\uFEFF${[COLUNAS, ...linhas].map((l) => l.join(";")).join("\r\n")}\r\n`;
  }

  // Espectro inteiro em JCAMP-DX 5.01, com a escala que o TopSpin escreve ($OFFSET, $SWP e $SF).
  function jcamp(linhas, { campo, largura, de, ate }) {
    const janela = (de - ate) * campo;
    // Pelo menos 10 pontos na largura de uma linha, até o limite do arquivo.
    let n = 16384;
    while (n < MAX_PONTOS && janela / n > largura / 10) n *= 2;
    const passo = janela / n;
    const y = Spins.curva(linhas, { campo, largura, de, ate: ate + passo / campo, pontos: n });
    const topo = y.reduce((maior, v) => Math.max(maior, v), 0) || 1;
    const inteiros = Array.from(y, (v) => Math.round((v / topo) * 1e7));
    const primeiro = de * campo;
    const dados = [];
    for (let k = 0; k < n; k += PONTOS_POR_LINHA) {
      dados.push(`${(primeiro - k * passo).toFixed(5)} ${inteiros.slice(k, k + PONTOS_POR_LINHA).join(" ")}`);
    }
    return [
      "##TITLE= Espectro de 1H simulado",
      "##JCAMP-DX= 5.01",
      "##DATA TYPE= NMR SPECTRUM",
      "##DATA CLASS= XYDATA",
      "##ORIGIN= Simulador de 1H, FachiniChem Hub",
      "##OWNER= ",
      `##.OBSERVE FREQUENCY= ${campo}`,
      "##.OBSERVE NUCLEUS= ^1H",
      "##XUNITS= HZ",
      "##YUNITS= ARBITRARY UNITS",
      "##XFACTOR= 1",
      "##YFACTOR= 1",
      `##FIRSTX= ${primeiro.toFixed(5)}`,
      `##LASTX= ${(primeiro - (n - 1) * passo).toFixed(5)}`,
      `##FIRSTY= ${inteiros[0]}`,
      `##MAXY= 10000000`,
      `##MINY= ${inteiros.reduce((menor, v) => Math.min(menor, v))}`,
      `##NPOINTS= ${n}`,
      `##$OFFSET= ${de}`,
      `##$SWP= ${janela}`,
      `##$SF= ${campo}`,
      "##XYDATA= (X++(Y..Y))",
      ...dados,
      "##END=",
      "",
    ].join("\r\n");
  }

  // O SVG da tela com fundo branco e linhas pretas, para papel.
  function imagem(svg) {
    const estilo = "text{fill:#444;font:13px Arial,sans-serif}.letra{fill:#b3420f;font-weight:700}.linha-eixo{fill:none;stroke:#666}" +
      ".curva{fill:none;stroke:#000;stroke-width:1.2;stroke-linejoin:round}.integral{fill:none;stroke:#1d5fc4;stroke-width:1.2}";
    return svg.replace(/<svg [^>]*>/, (inicio) => `${inicio}<style>${estilo}</style><rect width="100%" height="100%" fill="#fff"/>`);
  }

  return { listar, texto, csv, jcamp, imagem };
})();

// O que a pessoa leva da página: listagem para artigo, CSV e imagem. Sem tela.
const Saida = (() => {
  const COLUNAS = ["sinal", "carbono", "delta_ppm", "faixa_de_ppm", "faixa_ate_ppm", "confianca", "n_de_C", "parecidos", "parecidos_de_ppm", "parecidos_ate_ppm"];
  const CARBONO = ["C", "CH", "CH₂", "CH₃", "CH₄"];
  const MARGEM = 16; // em volta da imagem

  const numero = (valor, virgula = true) => {
    const texto = valor.toFixed(1).replace(/^-(?=0\.0$)/, "");
    return virgula ? texto.replace(".", ",") : texto;
  };

  // "RMN de ¹³C previsto δ 167,3 (C), 128,8 (2CH), ..."; `idioma` é "pt" ou "en".
  function texto(sinais, idioma) {
    const pt = idioma === "pt";
    const partes = [...sinais].sort((a, b) => b.delta - a.delta)
      .map(({ delta, nH, nC }) => `${numero(delta, pt).replace("-", "−")} (${nC > 1 ? nC : ""}${CARBONO[nH]})`);
    return `${pt ? "RMN de ¹³C previsto" : "Predicted ¹³C NMR"} δ ${partes.join(", ")}.`;
  }

  // Uma linha por sinal, para o Excel em português. "=CH" vira "CH=": um "=" no começo seria fórmula.
  function csv(sinais) {
    const linhas = sinais.map(({ letra, tipo, delta, faixa, confianca, corrigido, nC, parecidos }) => [
      letra, tipo.replace(/^=(.*)/, "$1="), numero(delta),
      ...(corrigido ? ["", "", "corrigido"] : [...faixa.map((v) => numero(v)), confianca]), nC,
      ...(parecidos ? [parecidos.n, ...parecidos.faixa.map((v) => numero(v))] : [0, "", ""]),
    ]);
    return `\uFEFF${[COLUNAS, ...linhas].map((l) => l.join(";")).join("\r\n")}\r\n`;
  }

  // O SVG da tela com fundo branco, linhas pretas e margem, para papel.
  function imagem(svg) {
    const estilo = "text{fill:#444;font:13px Arial,sans-serif}.letra{fill:#b3420f;font-weight:700}.linha-eixo,.guia{fill:none;stroke:#888}" +
      ".pico{fill:none;stroke:#000;stroke-width:1.4}";
    const [largura, altura] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map((v) => Number(v) + 2 * MARGEM);
    const quadro = `x="-${MARGEM}" y="-${MARGEM}" width="${largura}" height="${altura}"`;
    return svg.replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"([^>]*)>/,
      (_, resto) => `viewBox="-${MARGEM} -${MARGEM} ${largura} ${altura}" width="${largura}" height="${altura}"${resto}><style>${estilo}</style><rect ${quadro} fill="#fff"/>`);
  }

  return { texto, csv, imagem };
})();

// Texto pronto para artigo e CSV, a partir da tabela de sinais. Sem tela.
const Texto = (() => {
  const SOLVENTES = {
    "CDCl3": "CDCl₃", "DMSO-d6": "DMSO-d₆", "CD3OD": "CD₃OD", "D2O": "D₂O", "Acetona-d6": "acetona-d₆",
    "C6D6": "C₆D₆", "CD3CN": "CD₃CN", "CD2Cl2": "CD₂Cl₂",
  };
  const COLUNAS = ["usar", "delta_ppm", "de_ppm", "ate_ppm", "multiplicidade", "J_Hz", "integral", "H",
    "observacao", "corrigido", "solvente", "frequencia_MHz", "origem"];
  const SEM_J = ["", "s", "sl", "m"];

  // Nome do solvente como se escreve; o que não está na lista sai como está.
  const solvente = (nome, idioma) =>
    (idioma === "en" && nome === "Acetona-d6" ? "acetone-d₆" : SOLVENTES[nome] ?? nome);

  // "-0,00" vira "0,00". Sem valor, célula vazia.
  const numero = (v, casas, virgula = true) => {
    if (v === null || v === undefined) return "";
    const texto = v.toFixed(casas).replace(/^-(?=[0.]+$)/, "");
    return virgula ? texto.replace(".", ",") : texto;
  };

  function sinalDeH(l, virgula) {
    const delta = (v) => numero(v, 2, virgula);
    const { mult } = Tabela.mostrada(l);
    let posicao = delta(l.delta);
    if (mult === "m" && !l.corrigidos.includes("delta")) { // faixa, do primeiro ao último pico
      const [de, ate] = l.picos.length ? [l.picos[0].ppm, l.picos.at(-1).ppm] : [l.de, l.ate];
      posicao = delta(de) === delta(ate) ? delta(de) : `${delta(de)}–${delta(ate)}`;
    }
    const detalhes = [];
    if (mult) detalhes.push(!virgula && mult === "sl" ? "br s" : mult);
    if (!SEM_J.includes(mult) && l.j.length) {
      detalhes.push(`J = ${l.j.map((j) => numero(j, 1, virgula)).join(virgula ? "; " : ", ")} Hz`);
    }
    if (l.h !== null) detalhes.push(`${l.h}H`);
    return detalhes.length ? `${posicao} (${detalhes.join(", ")})` : posicao;
  }

  // No ¹³C, uma casa; os valores que ficariam iguais saem com duas.
  function deltasDeC(linhas, virgula) {
    const curtos = linhas.map((l) => numero(l.delta, 1, virgula));
    return linhas.map((l, i) =>
      (curtos.indexOf(curtos[i]) === curtos.lastIndexOf(curtos[i]) ? curtos[i] : numero(l.delta, 2, virgula)));
  }

  // idioma: "pt" ou "en". Vazio quando nenhuma linha serve.
  function gerar(tabela, { mhz, solvente: nome }, idioma) {
    const linhas = tabela.linhas.filter((l) => l.usar && !Tabela.fora(l.mult));
    if (!linhas.length) return "";
    const c13 = tabela.nucleo === "13C";
    const virgula = idioma === "pt";
    const nucleo = c13 ? "¹³C" : "¹H";
    const condicoes = [mhz ? `${Math.round(mhz)} MHz` : "", nome ? solvente(nome, idioma) : ""].filter(Boolean);
    const inicio = [virgula ? `RMN de ${nucleo}` : `${nucleo} NMR`,
      condicoes.length ? `(${condicoes.join(", ")})` : "", "δ"].filter(Boolean).join(" ");
    const sinais = c13 ? deltasDeC(linhas, virgula) : linhas.map((l) => sinalDeH(l, virgula));
    return `${inicio} ${sinais.join(c13 && virgula ? "; " : ", ")}.`;
  }

  // Todos os sinais da tabela, com os de solvente e de impureza e os que a pessoa tirou do texto.
  const gerarTudo = (tabela, condicoes) => gerar({ ...tabela, linhas: tabela.linhas.map((l) =>
    (Tabela.fora(l.mult) ? { ...l, usar: true, mult: "", conferir: false } : { ...l, usar: true })) }, condicoes, "pt");

  const sugestao = (l) => l.mult + (l.j.length ? `, J = ${l.j.map((j) => numero(j, 1)).join("; ")} Hz` : "");

  // Texto de fora não pode virar fórmula no Excel.
  const seguro = (texto) => (/^[=+\-@]/.test(texto ?? "") ? `'${texto}` : texto ?? "");
  const celula = (texto) => (/[;"\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto);

  // Todas as linhas, para o Excel em português.
  function csv(tabela, { mhz, solvente: nome, origem }) {
    const c13 = tabela.nucleo === "13C";
    const linhas = tabela.linhas.map((l) => [
      l.usar ? "sim" : "não",
      numero(l.delta, 3), numero(l.de, 3), numero(l.ate, 3),
      Tabela.mostrada(l).mult,
      c13 || Tabela.fora(l.mult) || SEM_J.includes(Tabela.mostrada(l).mult) ? "" : l.j.map((j) => numero(j, 1)).join(" "),
      c13 ? "" : numero(l.integral, 2),
      c13 ? "" : l.h ?? "",
      [seguro(l.observacao), l.conferir ? `conferir: parece ${sugestao(l)}` : ""].filter(Boolean).join(" "),
      l.corrigidos.join(" "),
      seguro(nome),
      numero(mhz, 2),
      seguro(origem),
    ]);
    return `\uFEFF${[COLUNAS, ...linhas].map((l) => l.map((v) => celula(String(v))).join(";")).join("\r\n")}\r\n`;
  }

  function nomeDoCsv(origem, nucleo) {
    const nome = (origem ?? "").split(/[/\\]/).at(-1)
      .replace(/\.(dx|jdx|zip)$/i, "")
      .replace(/[<>:"|?*\u0000-\u001f]/g, "")
      .replace(/[. ]+$/, "");
    return `${nome || "espectro"}-${nucleo}.csv`;
  }

  return { solvente, sugestao, gerar, gerarTudo, csv, nomeDoCsv };
})();

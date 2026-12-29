// A lista de correlações de um espectro, com tipo, texto e CSV. Sem tela.
const Correlacoes = (() => {
  let proximo = 1;
  const nova = (g, origem) => ({ id: proximo++, i: g.i, j: g.j, v: g.v, simetrico: g.simetrico, origem, obs: "" });

  // Lista de novo: ficam as marcadas à mão e as que têm observação.
  function listar(e, corte, atuais) {
    const ficam = atuais.filter((c) => c.origem === "mao" || c.obs);
    const [r1, r2] = [2.5, Math.max(2.5, 22 / (Math.abs(e.f2.passo) * e.f2.mhz))];
    const novas = Picos.listar(e, corte)
      .filter((g) => !ficam.some((c) => Math.abs(c.i - g.i) <= r1 && Math.abs(c.j - g.j) <= r2))
      .map((g) => nova(g, "auto"));
    return ordenar([...ficam, ...novas]);
  }

  const ordenar = (lista) => [...lista].sort((a, b) => a.j - b.j || a.i - b.i);

  // hsqc: [{d2, d1}] do HSQC aberto junto, ou [].
  // chDois: "mais" ou "menos", o sinal dos CH₂ no HSQC editado; null enquanto a pessoa não diz.
  function tipo(e, c, { hsqc = [], chDois = null } = {}) {
    if (e.nome === "HSQC editado") {
      if (!chDois) return c.v > 0 ? "positivo" : "negativo";
      return c.v > 0 === (chDois === "mais") ? "CH₂" : "CH ou CH₃";
    }
    if (e.nome === "HSQC") return "ligação direta";
    if (e.nome === "HMBC" && e.f1.nuc === "13C") return Picos.umaLigacao(e, c, hsqc) ? "¹J provável" : "longa distância";
    if (Experimento.homonuclear(e) && c.simetrico === false) return "sem par simétrico: conferir";
    return "";
  }

  const EN = { "CH ou CH₃": "CH or CH₃" };
  const LETRA = { "1H": "H", "13C": "C", "15N": "N", "19F": "F", "31P": "P" };

  function valores(e, c, virgula = true) {
    const { d2, d1 } = Picos.deltas(e, c);
    return [Numero.texto(d2, Nucleo.casas(e.f2.nuc), virgula), Numero.texto(d1, Nucleo.casas(e.f1.nuc), virgula)];
  }

  const SOLVENTES = { CDCL3: "CDCl₃", DMSO: "DMSO-d₆", "DMSO-D6": "DMSO-d₆", MEOD: "CD₃OD", CD3OD: "CD₃OD", D2O: "D₂O", C6D6: "C₆D₆", CD2CL2: "CD₂Cl₂", CD3CN: "CD₃CN" };
  const solvente = (nome) => SOLVENTES[nome.toUpperCase()] ?? nome;

  // Uma frase por espectro. linhas: [{c, tipo}]. O ¹J provável não entra.
  function texto(e, linhas, idioma) {
    const virgula = idioma === "pt";
    const boas = linhas.filter((l) => l.tipo !== "¹J provável");
    if (!boas.length) return "";
    const nome = e.nome === "Outro" ? (virgula ? "RMN 2D" : "2D NMR") : e.nome === "HSQC editado" ? "HSQC" : e.nome;
    const nucleos = `${Nucleo.mostrar(e.f2.nuc)}–${Nucleo.mostrar(e.f1.nuc)}`;
    const eixos = e.f1.nuc === "J" ? "δH/J (Hz)"
      : e.f1.nuc === e.f2.nuc ? `δ${LETRA[e.f2.nuc] ?? ""}/δ${LETRA[e.f1.nuc] ?? ""}`
        : `δ${LETRA[e.f2.nuc] ?? ""}/δ${LETRA[e.f1.nuc] ?? ""}`;
    const condicoes = [`${Math.round(e.f2.mhz)} MHz`, solvente(e.solvente ?? "")].filter(Boolean).join(", ");
    const sinais = boas.map(({ c, tipo: t }) => {
      const par = valores(e, c, virgula).join("/");
      return /^CH/.test(t) ? `${par} (${virgula ? t : EN[t] ?? t})` : par;
    });
    const titulo = e.f1.nuc === "J" ? nome : `${nome} ${nucleos}`;
    return `${titulo} (${condicoes}) ${eixos} ${sinais.join("; ")}.`;
  }

  // Os δ de ¹H e de ¹³C que aparecem nas correlações, um por sinal, em texto: { h, c }. O ¹J provável não entra.
  const JUNTAR = { "1H": 0.02, "13C": 0.3 }; // ppm
  function deltas(e, linhas) {
    const boas = linhas.filter((l) => l.tipo !== "¹J provável").map(({ c }) => Picos.deltas(e, c));
    const saida = {};
    for (const [n, nuc] of [["h", "1H"], ["c", "13C"]]) {
      const eixos = [[e.f2, "d2"], [e.f1, "d1"]].filter(([eixo]) => eixo.nuc === nuc);
      const valores = boas.flatMap((d) => eixos.map(([, k]) => d[k])).sort((a, b) => b - a);
      if (!valores.length) continue;
      // O mesmo sinal cai em pontos vizinhos de uma correlação para outra.
      const folga = Math.max(JUNTAR[nuc], ...eixos.map(([eixo]) => 1.5 * Math.abs(eixo.passo)));
      const grupos = [];
      for (const v of valores) {
        if (grupos.length && grupos.at(-1)[0] - v <= folga) grupos.at(-1).push(v);
        else grupos.push([v]);
      }
      const condicoes = [`${Math.round(eixos[0][0].mhz)} MHz`, solvente(e.solvente ?? "")].filter(Boolean).join(", ");
      saida[n] = `RMN de ${Nucleo.mostrar(nuc)} (${condicoes}) δ ${grupos.map((g) => Numero.texto(g.reduce((s, v) => s + v, 0) / g.length, Nucleo.casas(nuc))).join("; ")}.`;
    }
    return saida;
  }

  const COLUNAS = ["espectro", "nucleo_F2", "delta_F2_ppm", "nucleo_F1", "F1", "unidade_F1", "tipo", "intensidade_%", "marcada", "observacao", "arquivo"];
  // Texto de fora não pode virar fórmula no Excel.
  const seguro = (t) => (/^[=+\-@\t]/.test(t ?? "") ? `'${t}` : t ?? "");
  const celula = (t) => (/[;"\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t);
  const numero = (v, casas) => Numero.texto(v, casas).replace("−", "-"); // o Excel não lê o "−"

  // grupos: [{e, linhas: [{c, tipo}]}], para o Excel em português.
  function csv(grupos) {
    const linhas = grupos.flatMap(({ e, linhas: l }) => l.map(({ c, tipo: t }) => {
      const { d2, d1 } = Picos.deltas(e, c);
      return [e.nome, e.f2.nuc, numero(d2, 3), e.f1.nuc, numero(d1, e.f1.nuc === "1H" ? 3 : 2), e.f1.unidade ?? "ppm", t,
        numero(100 * c.v / e.maior, 1), c.origem === "mao" ? "à mão" : "automática", seguro(c.obs), seguro(e.origem)];
    }));
    return `\uFEFF${[COLUNAS, ...linhas].map((l) => l.map((v) => celula(String(v))).join(";")).join("\r\n")}\r\n`;
  }

  return { nova, listar, ordenar, tipo, valores, texto, deltas, csv };
})();

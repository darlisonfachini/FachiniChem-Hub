// A aba "Consultar tabela".
(() => {
  const { por, delta, numero, elemento, opcoesDeSolvente, ligarNucleo } = Pagina;
  const MAXIMO = 6; // compostos abertos de uma vez
  const TIPO = { h: "¹H", c: "¹³C" };
  let nucleo = "h";
  let mostradas = []; // as linhas que vão para o CSV

  ligarNucleo(por("form-consulta"), (novo) => {
    nucleo = novo;
    mostrar();
  });
  por("solvente-consulta").append(elemento("option", { value: "", textContent: "Todos" }), ...opcoesDeSolvente());
  por("nomes").append(...TABELA.compostos.map((c) => elemento("option", { value: c.nome })));

  const acoplamento = ({ mult, j }) => [mult, j?.length ? `${j.map((v) => String(v).replace(".", ",")).join("; ")} Hz` : ""].filter(Boolean).join(", ");
  const celula = (texto, classe = "") => elemento("td", { textContent: texto, className: classe });
  const tabela = (titulos, linhas) => elemento("div", { className: "rolagem" }, elemento("table", {},
    elemento("thead", {}, elemento("tr", {}, ...titulos.map((t) => elemento("th", { scope: "col", textContent: t })))), elemento("tbody", {}, ...linhas)));
  const paragrafo = (texto, className = "dica") => elemento("p", { textContent: texto, className });

  // As observações vão numeradas embaixo da tabela.
  function anotador() {
    const notas = [];
    const marcar = (texto) => {
      if (!texto) return "";
      if (!notas.includes(texto)) notas.push(texto);
      return ` [${notas.indexOf(texto) + 1}]`;
    };
    return { marcar, paragrafos: () => notas.map((n, i) => paragrafo(`[${i + 1}] ${n}`)) };
  }
  const daEscala = (escala) => (escala ? `Neste artigo, a escala do ¹³C em D₂O fica cerca de ${numero(escala, 1)} ppm acima da dos outros dois, porque a referência é outra.` : "");

  function painelDoComposto(c, solvente) {
    const linhas = Object.keys(TABELA.solventes).filter((s) => !solvente || s === solvente).map((s) => [s, c.sinais[s]?.[nucleo]]);
    const com = linhas.filter(([, d]) => d);
    const { marcar, paragrafos } = anotador();
    // Uma coluna por grupo quando os nomes não se repetem; senão, os sinais em sequência.
    const grupos = [...new Set(com.flatMap(([, d]) => d.sinais.map((s) => s.grupo)))];
    const cabe = grupos.length <= 5 && com.every(([, d]) => new Set(d.sinais.map((s) => s.grupo)).size === d.sinais.length);
    const comum = (grupo) => {
      const vistos = new Set(com.flatMap(([, d]) => d.sinais.filter((s) => s.grupo === grupo).map(acoplamento)));
      return vistos.size === 1 ? [...vistos][0] : null;
    };
    const titulos = cabe ? grupos.map((g) => (comum(g) ? `${g} (${comum(g)})` : g)) : ["Sinais"];
    const corpo = linhas.map(([s, dado]) => {
      const nome = elemento("th", { scope: "row", textContent: TABELA.solventes[s].nome });
      if (!dado) return elemento("tr", {}, nome, elemento("td", { colSpan: titulos.length + 1, className: "suave", textContent: "sem valor nas fontes" }));
      const valor = (sinal, extra) => `${delta(sinal)}${extra ? ` ${extra}` : ""}${marcar(sinal.nota)}`;
      const celulas = cabe
        ? grupos.map((g) => {
          const sinal = dado.sinais.find((x) => x.grupo === g);
          return celula(sinal ? valor(sinal, comum(g) === null ? acoplamento(sinal) : "") : "–", "num");
        })
        : [elemento("td", {}, ...dado.sinais.flatMap((x) => [elemento("span", { className: "sinal" }, elemento("b", { textContent: valor(x, acoplamento(x)) }), elemento("span", { className: "suave", textContent: ` ${x.grupo}` })), " "]))];
      return elemento("tr", {}, nome, ...celulas, celula(TABELA.fontes[dado.fonte].nome + marcar(daEscala(dado.escala)), "suave"));
    });
    const sobre = [c.sinonimos.join("; "), c.formula.replace(/\d/g, (n) => "₀₁₂₃₄₅₆₇₈₉"[n]), c.cas && `CAS ${c.cas}`].filter(Boolean).join(" · ");
    return elemento("section", { className: "painel" }, elemento("h2", { textContent: `${c.nome}, ${TIPO[nucleo]}` }), paragrafo(sobre, "sub"),
      tabela(["Solvente", ...titulos, "Fonte"], corpo), ...(c.nota ? [paragrafo(c.nota)] : []), ...paragrafos());
  }

  function painelDoSolvente(id) {
    const s = TABELA.solventes[id];
    const { marcar, paragrafos } = anotador();
    const proprios = [s[nucleo].length ? `Residual: ${s[nucleo].map(({ d }) => numero(d)).join("; ")}.` : "", nucleo === "h" && s.agua !== null && id !== "d2o" ? `Água: ${numero(s.agua)}.` : ""].filter(Boolean).join(" ");
    const corpo = mostradas.map((l) => {
      const abrir = elemento("button", { type: "button", className: "como-link", textContent: l.composto.nome });
      abrir.addEventListener("click", () => {
        por("busca").value = l.composto.nome;
        por("solvente-consulta").value = "";
        mostrar();
        por("busca").focus();
      });
      return elemento("tr", {}, celula(delta(l) + marcar(l.nota), "num"), elemento("td", {}, abrir), celula(l.grupo),
        ...(nucleo === "h" ? [celula(acoplamento(l))] : []), celula(TABELA.fontes[l.fonte].nome + marcar(daEscala(l.escala)), "suave"));
    });
    const titulos = ["δ (ppm)", "Composto", "Grupo", ...(nucleo === "h" ? ["Multiplicidade"] : []), "Fonte"];
    return elemento("section", { className: "painel" }, elemento("h2", { textContent: `Impurezas em ${s.nome}, ${TIPO[nucleo]}` }), ...(proprios ? [paragrafo(`${proprios} Fulmer 2010.`, "sub")] : []), tabela(titulos, corpo), ...paragrafos());
  }

  function mostrar() {
    const texto = por("busca").value.trim();
    const solvente = por("solvente-consulta").value;
    // O nome escrito por inteiro abre só o composto dele.
    let achados = Consulta.buscar(texto);
    if (achados[0]?.nome === texto) achados = achados.slice(0, 1);
    const abertos = achados.slice(0, MAXIMO);
    mostradas = texto ? Consulta.listar(solvente || null, nucleo, abertos.map((c) => c.id)) : solvente ? Consulta.listar(solvente, nucleo) : [];
    const recado = (t) => elemento("p", { className: "painel", textContent: t });
    por("achados").replaceChildren(...(!texto && !solvente ? [recado("Escreva o nome de uma impureza, ou deixe a busca vazia e escolha um solvente para ver todas as impurezas nele, ordenadas por δ.")]
      : !texto ? [painelDoSolvente(solvente)]
      : !achados.length ? [recado(`Não achei "${texto}" na tabela. Tente outro nome, a sigla ou o número CAS.`)]
      : abertos.map((c) => painelDoComposto(c, solvente))));
    por("contagem").textContent = texto && achados.length > MAXIMO ? `${achados.length} compostos com esse texto; estes são os ${MAXIMO} primeiros. Escreva mais para reduzir.`
      : !texto && solvente ? `${mostradas.length} sinais de ${new Set(mostradas.map((l) => l.composto.id)).size} compostos.` : "";
    por("baixar").disabled = !mostradas.length;
  }

  por("baixar").addEventListener("click", () => {
    const endereco = URL.createObjectURL(new Blob([Consulta.csv(mostradas)], { type: "text/csv" }));
    const link = elemento("a", { href: endereco, download: `solventes-e-impurezas-${nucleo === "h" ? "1H" : "13C"}.csv` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(endereco), 10000);
  });
  por("form-consulta").addEventListener("submit", (evento) => evento.preventDefault());
  por("busca").addEventListener("input", mostrar);
  por("solvente-consulta").addEventListener("change", mostrar);
  por("busca").value = "Acetato de etila";
  mostrar();
})();

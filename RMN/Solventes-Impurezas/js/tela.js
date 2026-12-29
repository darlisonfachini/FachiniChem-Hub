// A aba "Identificar sinais".
(() => {
  const { por, composto, numero, delta, lista, elemento, opcoesDeSolvente, ligarNucleo } = Pagina;
  const EXEMPLO = "7,26 (s); 5,30 (s); 4,12 (q); 3,90; 2,05 (s); 1,56 (s); 1,26 (t)";
  const MAXIMO_DE_POUCOS = 40;
  const TIPO = { h: "¹H", c: "¹³C" };

  let nucleo = "h";
  let correcao = 0; // ppm somados a todos os sinais, quando a pessoa aceita
  let sinais = [];
  let resultado = null;
  let fixados = null; // índices dos sinais acesos por um clique
  // Vem do Hub. Sem a pasta dele, o botão não aparece.
  const levar = window.AbrirCom?.montar(por("abrir-com"), "Solventes e impurezas");

  const mudarBotoes = ligarNucleo(por("form-sinais"), (novo) => trocarNucleo(novo) || refazer());
  por("solvente").append(...opcoesDeSolvente());

  // Trocar o núcleo volta a tolerância ao padrão dele.
  function trocarNucleo(novo) {
    if (novo !== nucleo) {
      por("tolerancia").value = numero(Identificar.TOLERANCIA[novo], 2);
      correcao = 0;
    }
    nucleo = novo;
    mudarBotoes(novo);
  }

  // ---- Nomes ----

  const formula = (texto) => texto.replace(/\d/g, (n) => "₀₁₂₃₄₅₆₇₈₉"[n]);

  // Um nome que caiba sobre a linha: a sigla, a fórmula curta ou o começo do nome.
  function curto(id) {
    if (id === "residual") return "solvente";
    if (id === "agua") return "H₂O";
    const { nome, sinonimos, formula: f } = composto.get(id);
    const sigla = [nome, ...sinonimos].find((s) => /^(?=(?:.*[A-Z]){2})[\w,.-]{2,9}$/.test(s));
    if (sigla) return /^[A-Z][A-Za-z]*\d/.test(sigla) && !sigla.includes("-") ? formula(sigla) : sigla;
    if (nome.length <= 12) return nome;
    return f && f.length <= 6 ? formula(f) : `${nome.slice(0, 11)}…`;
  }
  const nomeDe = (id) => resultado.solventes.find((s) => s.id === id)?.nome ?? composto.get(id).nome;
  const maiuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);

  // ---- Destaque ----

  function acender(indices) {
    const acesos = new Set(indices ?? fixados ?? []);
    por("grafico").querySelector("svg")?.classList.toggle("com-destaque", acesos.size > 0);
    for (const alvo of document.querySelectorAll("#grafico [data-i], #linhas [data-i]")) alvo.classList.toggle("aceso", acesos.has(Number(alvo.dataset.i)));
  }

  function aoApontar(alvo, indices) {
    for (const evento of ["pointerenter", "focus"]) alvo.addEventListener(evento, () => acender(indices));
    for (const evento of ["pointerleave", "blur"]) alvo.addEventListener(evento, () => acender(null));
  }

  function cartao(titulo, situacao, classe, indices, ...linhas) {
    const botao = elemento("button", { type: "button", className: "origem", ariaPressed: "false" },
      elemento("span", { className: "cabeca" }, elemento("b", { textContent: titulo }), elemento("span", { className: `situacao ${classe}`, textContent: situacao })),
      ...linhas.filter(Boolean));
    aoApontar(botao, indices);
    botao.addEventListener("click", () => {
      const ligar = botao.ariaPressed !== "true";
      for (const b of document.querySelectorAll(".origem")) b.ariaPressed = "false";
      botao.ariaPressed = String(ligar);
      fixados = ligar ? indices : null;
      acender(null);
    });
    return botao;
  }

  // ---- Compostos ----

  const posicao = (s) => (s.de === undefined ? numero(s.d) : delta(s));
  const visto = (i) => `${posicao(sinais[i])}${sinais[i].mult ? ` ${sinais[i].mult}` : ""}`;
  const pequeno = (texto) => texto && elemento("small", { textContent: texto });

  // Todo sinal achado já tem uma origem mais provável que este composto.
  const coberto = (c) => c.situacao === "possivel" && c.achados.every((a) => !resultado.porSinal[a.i].melhor.includes(c.id));

  function motivo(c) {
    const quantos = c.achados.filter((a) => !a.tabela.labil).length;
    if (c.situacao === "combina") return `combina bem: ${quantos} de ${c.total} sinais`;
    if (c.noSolvente) return "possível, mas coincide com o solvente";
    if (coberto(c)) return "possível, mas há origem melhor para os sinais";
    if (c.faltam.length) return `possível: falta 1 de ${c.total} sinais`;
    if (c.total === 1) return "possível: tem um sinal só";
    if (c.semH.length) return "possível: só um sinal achado";
    return "possível: os sinais caem no mesmo lugar";
  }

  // Onde olhar no outro núcleo para confirmar um composto com poucos sinais.
  function confirmar(c) {
    const outro = nucleo === "h" ? "c" : "h";
    const dado = composto.get(c.id).sinais[por("solvente").value]?.[outro];
    const uteis = dado?.sinais.filter((s) => !s.labil && !s.semH) ?? [];
    if (c.situacao === "combina" || !uteis.length || uteis.length > 3) return "";
    return ` Confirme pelo ${TIPO[outro]}, em ${lista(uteis.map(delta))}.`;
  }

  function cartaoDoComposto(c) {
    const { nome, nota, sinais: dados } = composto.get(c.id);
    const dado = dados[por("solvente").value][nucleo];
    const indices = [...new Set(c.achados.map((a) => a.i))];
    const notas = [nota, ...new Set(c.achados.map((a) => a.tabela.nota).filter(Boolean))].filter(Boolean);
    if (c.semH.length) notas.push(`Não apareceu: ${lista(c.semH.map((s) => `${delta(s)} (${s.grupo})`))}. Carbono sem H costuma ser fraco.`);
    if (c.faltam.length) notas.push(`Falta: ${lista(c.faltam.map((s) => `${delta(s)} (${s.grupo})`))}.`);
    if (c.ajuste) notas.push(`Comparado com ${numero(Math.abs(c.ajuste), 1)} ppm a ${c.ajuste > 0 ? "mais" : "menos"}, porque o artigo usa outra referência.`);
    return cartao(nome, motivo(c), c.situacao, indices,
      elemento("span", { textContent: indices.map(visto).join(" · ") }),
      pequeno(`Tabela: ${dado.sinais.map(delta).join(" · ")}. ${TABELA.fontes[dado.fonte].nome}.${confirmar(c)}`),
      ...notas.map(pequeno));
  }

  function porQuePouco({ contradicoes, faltam }) {
    const partes = contradicoes.map(({ tabela, i }) => `${delta(tabela)} é ${tabela.mult}, o seu é ${sinais[i].mult}`);
    if (faltam.length) {
      const nomes = faltam.slice(0, 4).map(delta);
      partes.push(`${faltam.length === 1 ? "falta" : "faltam"} ${faltam.length > 4 ? `${nomes.join(", ")} e mais ${faltam.length - 4}` : lista(nomes)}`);
    }
    return partes.join("; ");
  }

  // Sem candidato, oferece uma folga maior: a calibração e a concentração mudam de um laboratório para outro.
  function semResposta() {
    const aviso = elemento("p", { className: "suave", textContent: "Nenhum composto da tabela explica sinais que não são do solvente. " });
    const dobro = 2 * Identificar.TOLERANCIA[nucleo];
    if (tolerancia() < dobro) {
      const botao = elemento("button", { type: "button", className: "como-link", textContent: `Tentar com ± ${numero(dobro)} ppm` });
      botao.addEventListener("click", () => {
        por("tolerancia").value = numero(dobro);
        refazer();
      });
      aviso.append(botao);
    }
    return [aviso];
  }

  function mostrarOrigens() {
    const todos = resultado.compostos.filter((c) => c.situacao !== "pouco");
    const primeiros = todos.filter((c) => !c.noSolvente && !coberto(c));
    const provaveis = [...primeiros, ...todos.filter((c) => !primeiros.includes(c))];
    const poucos = resultado.compostos.filter((c) => c.situacao === "pouco");
    const cartoes = provaveis.map(cartaoDoComposto);
    if (resultado.solventes.length) {
      const nomes = [...new Set(resultado.solventes.map((s) => s.nome))];
      const indices = [...new Set(resultado.solventes.map((s) => s.i))];
      cartoes.splice(primeiros.length, 0, cartao(maiuscula(lista(nomes)), "do próprio solvente", "solvente", indices,
        elemento("span", { textContent: indices.map(visto).join(" · ") }), pequeno(`Tabela: ${[...new Set(resultado.solventes.map((s) => delta(s.tabela)))].join(" · ")}.`)));
    }
    por("origens").replaceChildren(...cartoes, ...(primeiros.length ? [] : semResposta()));

    por("poucos").hidden = !poucos.length;
    por("poucos").querySelector("summary").textContent = `Pouco prováveis (${poucos.length}): falta sinal ou a multiplicidade não bate`;
    por("poucos").querySelector("ul").replaceChildren(
      ...poucos.slice(0, MAXIMO_DE_POUCOS).map((c) => elemento("li", {}, elemento("b", { textContent: composto.get(c.id).nome }), `: ${porQuePouco(c)}.`)),
      ...(poucos.length > MAXIMO_DE_POUCOS ? [elemento("li", { textContent: `E mais ${poucos.length - MAXIMO_DE_POUCOS}.` })] : []));

    const n = resultado.semDado.length;
    const { nome } = TABELA.solventes[por("solvente").value];
    por("sem-dado").replaceChildren(...(n ? [elemento("details", {}, elemento("summary", { textContent: `${n} compostos da tabela não têm ${TIPO[nucleo]} medido em ${nome} e não foram comparados` }),
      elemento("span", { textContent: `${resultado.semDado.map((id) => composto.get(id).nome).join("; ")}.` }))] : []));
  }

  // ---- Sinais ----

  const classeDe = ({ solvente, melhor }) => (solvente ? "solvente" : melhor.length ? resultado.compostos.find((c) => c.id === melhor[0]).situacao : "nada");

  function mostrarSinais() {
    por("linhas").replaceChildren(...resultado.porSinal.map((s, i) => {
      const outras = s.outros.length
        ? elemento("details", {}, elemento("summary", { textContent: `ver ${s.outros.length}` }), elemento("ul", {}, ...s.outros.map((id) => elemento("li", { textContent: nomeDe(id) }))))
        : elemento("span", { className: "suave", textContent: "nenhuma" });
      const linha = elemento("tr", {},
        elemento("td", { className: "num", textContent: posicao(sinais[i]) }),
        elemento("td", { className: "num", textContent: s.mult || "–" }),
        elemento("td", s.melhor.length ? { textContent: maiuscula(s.melhor.map(nomeDe).join(" ou ")) } : { className: "falta", textContent: "Sem explicação na tabela" }),
        elemento("td", {}, outras));
      linha.dataset.i = i;
      aoApontar(linha, [i]);
      return linha;
    }));
  }

  function desenhar() {
    if (!resultado) return;
    const dados = resultado.porSinal.map((s) => ({ d: s.d, classe: classeDe(s), rotulo: s.melhor.length ? curto(s.melhor[0]) + (s.melhor.length > 1 ? ` +${s.melhor.length - 1}` : "") : "?" }));
    por("grafico").innerHTML = Grafico.svg(dados, { nucleo, largura: Math.max(260, por("grafico").clientWidth) });
    for (const g of por("grafico").querySelectorAll("[data-i]")) aoApontar(g, [Number(g.dataset.i)]);
    acender(null);
  }

  function mostrarCalibracao() {
    const caixa = por("calibracao");
    const sinal = (v) => `${v > 0 ? "+" : "−"}${numero(Math.abs(v))}`;
    const botao = (texto, valor) => {
      const b = elemento("button", { type: "button", textContent: texto });
      b.addEventListener("click", () => {
        correcao = valor;
        refazer();
      });
      return b;
    };
    const falta = resultado.deslocamento;
    caixa.hidden = !correcao && falta === null;
    if (correcao) caixa.replaceChildren(elemento("span", { textContent: `Todos os sinais estão corrigidos em ${sinal(correcao)} ppm.` }), botao("Desfazer", 0));
    else if (falta !== null) {
      caixa.replaceChildren(elemento("span", { textContent: `O sinal do solvente parece estar a ${numero(Math.abs(falta))} ppm do valor da tabela. O espectro pode estar mal calibrado.` }),
        botao(`Corrigir tudo em ${sinal(falta)} ppm`, falta));
    }
  }

  // ---- Contas ----

  function tolerancia() {
    const texto = por("tolerancia").value.trim().replace(",", ".");
    return /^\d*\.?\d+$/.test(texto) && Number(texto) > 0 && Number(texto) <= 5 ? Number(texto) : null;
  }

  const somar = (s) => Object.fromEntries(["d", "de", "ate"].filter((k) => k in s).map((k) => [k, Number((s[k] + correcao).toFixed(4))]));

  // `novoTexto`: o núcleo e o solvente escritos na lista valem mais que os campos.
  function refazer(novoTexto = false) {
    const lido = Leitura.ler(por("sinais").value, novoTexto ? null : nucleo);
    if (novoTexto) {
      correcao = 0;
      if (lido.nucleo) trocarNucleo(lido.nucleo);
      if (lido.solvente) por("solvente").value = lido.solvente;
    }
    const emD2o = por("solvente").value === "d2o" && nucleo === "c";
    por("campo-referencia").hidden = !emD2o;
    const folga = tolerancia();
    por("tolerancia").ariaInvalid = String(folga === null);
    por("sinais").ariaInvalid = String(!lido.sinais.length);
    por("erro").textContent = !lido.sinais.length ? "Escreva pelo menos um δ, como 2,05 ou 4,12 (q)."
      : folga === null ? "A tolerância precisa ser um número maior que 0 e até 5 ppm." : "";
    const informou = novoTexto ? [lido.nucleo && TIPO[lido.nucleo], lido.solvente && TABELA.solventes[lido.solvente].nome].filter(Boolean) : [];
    por("lido").textContent = [informou.length ? `Li ${lista(informou)} no texto.` : "",
      lido.estranho ? `Não reconheci o solvente "${lido.estranho}". Confira o campo Solvente.` : "",
      lido.outro ? `O texto traz também o ${TIPO[lido.outro]}: mude o núcleo para ver.` : "", lido.ignorados.length ? `Não usei: ${lido.ignorados.slice(0, 6).join("; ")}.` : ""].filter(Boolean).join(" ");
    const certo = lido.sinais.length > 0 && folga !== null;
    for (const painel of document.querySelectorAll(".resultado")) painel.hidden = !certo;
    fixados = null;
    if (!certo) {
      resultado = null;
      levar?.(null);
      por("calibracao").hidden = true;
      return;
    }
    sinais = lido.sinais.map((s) => ({ ...s, ...somar(s) })).sort((a, b) => b.d - a.d);
    resultado = Identificar.rodar(sinais, { solvente: por("solvente").value, nucleo, tolerancia: folga, tsp: emD2o && por("referencia").value === "tsp" });
    mostrarCalibracao();
    mostrarOrigens();
    mostrarSinais();
    desenhar();
    levar?.({ ...listagens(lido), solvente: por("solvente").value });
  }

  // O texto como a pessoa escreveu, com J e integrais. Se ela aceitou a correção da escala, vão os valores
  // corrigidos, a não ser que isso custe as integrais.
  function listagens({ outro }) {
    const escrito = por("sinais").value.trim();
    if (outro) return { h: escrito, c: escrito };
    const corrigido = correcao && !/\d\s*H\b/.test(escrito);
    return { [nucleo]: corrigido ? `RMN de ${TIPO[nucleo]} δ ${sinais.map((s) => posicao(s) + (s.mult ? ` (${s.mult})` : "")).join("; ")}` : escrito };
  }

  // Os sinais que vêm do botão "Abrir com" de outra ferramenta do Hub.
  function receber({ c, h, solvente }) {
    const comNucleo = (texto, n) => (Leitura.ler(texto).nucleo ? texto : `RMN de ${TIPO[n]} δ ${texto}`);
    por("sinais").value = c && h && c !== h ? `${comNucleo(h, "h")}\n${comNucleo(c, "c")}` : h || c;
    trocarNucleo(h ? "h" : "c");
    por("tolerancia").value = numero(Identificar.TOLERANCIA[nucleo], 2);
    refazer(true);
    if (solvente) {
      por("solvente").value = solvente;
      refazer();
    } else if (!Leitura.ler(por("sinais").value).solvente) por("lido").textContent += " O solvente não veio com os sinais: confira o campo Solvente.";
  }

  por("form-sinais").addEventListener("submit", (evento) => {
    evento.preventDefault();
    refazer(true);
  });
  por("sinais").addEventListener("keydown", (evento) => {
    if (evento.key !== "Enter" || evento.shiftKey) return;
    evento.preventDefault();
    refazer(true);
  });
  // Colar já mostra o resultado.
  por("sinais").addEventListener("paste", () => setTimeout(() => refazer(true)));
  por("solvente").addEventListener("change", () => {
    correcao = 0;
    refazer();
  });
  por("tolerancia").addEventListener("input", () => refazer());
  por("referencia").addEventListener("change", () => refazer());
  function exemplo() {
    por("sinais").value = EXEMPLO;
    por("solvente").value = "cdcl3";
    trocarNucleo("h");
    por("tolerancia").value = numero(Identificar.TOLERANCIA.h);
    refazer(true);
  }
  por("exemplo").addEventListener("click", exemplo);
  new ResizeObserver(desenhar).observe(por("grafico"));
  const recebidos = window.AbrirCom?.recebidos();
  if (recebidos?.c || recebidos?.h) receber(recebidos);
  else exemplo();
})();

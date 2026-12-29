// A lista que aparece embaixo do campo enquanto se digita. Setas escolhem, Enter aceita, Esc fecha.
const TelaSugestoes = (() => {
  const { criar, escrita } = Tela;
  const TITULO = { nao: "Não reage.", naosei: "Não sei prever." };

  const linhaDe = (r) => {
    const equacao = criar("span", "equacao menor");
    const com = (l) => l.map((especie) => ({ especie }));
    equacao.innerHTML = escrita({ esquerda: com(r.equacao.reagentes), direita: com(r.equacao.produtos) }, true); // só símbolos já lidos
    const nota = criar("span", "nota", [r.familia, r.condicao].filter(Boolean).join(": "));
    if (r.aviso) nota.append(". ", criar("b", "", r.aviso));
    if (r.duvida) nota.append(". Podem sair outros produtos");
    return [equacao, nota];
  };
  const mensagemDe = ({ tipo, motivo }) => {
    const p = criar("p", "mensagem");
    p.append(criar("b", "", TITULO[tipo]), ` ${motivo}`, tipo === "naosei" ? " Escreva = e os produtos, e eu balanceio." : "");
    return p;
  };

  // aoEscolher(texto, completa): completa é false quando só um reagente foi preenchido.
  function ligar(campo, caixa, aoEscolher) {
    let opcoes = [];
    let atual = -1;

    function marcar(i) {
      atual = i;
      opcoes.forEach((o, j) => o.no.setAttribute("aria-selected", j === i));
      if (i < 0) campo.removeAttribute("aria-activedescendant");
      else {
        campo.setAttribute("aria-activedescendant", opcoes[i].no.id);
        opcoes[i].no.scrollIntoView({ block: "nearest" });
      }
    }
    function fechar() {
      caixa.hidden = true;
      campo.setAttribute("aria-expanded", "false");
      opcoes = [];
      marcar(-1);
    }
    function opcao(no, texto, completa) {
      no.id = `sugestao-${opcoes.length}`;
      no.setAttribute("role", "option");
      // mousedown, e não click: o campo não perde o foco.
      no.addEventListener("mousedown", (e) => { e.preventDefault(); escolher(texto, completa); });
      opcoes.push({ no, texto, completa });
      return no;
    }
    function escolher(texto, completa) {
      fechar();
      aoEscolher(texto, completa);
    }

    function mostrar() {
      const s = Sugestoes.para(campo.value);
      fechar();
      if (!s) return;
      const nos = [];
      if (s.mensagem) nos.push(mensagemDe(s.mensagem));
      for (const r of s.reacoes) {
        const no = criar("div", "sugestao");
        no.append(...linhaDe(r));
        nos.push(opcao(no, r.texto, true));
      }
      if (s.completar.length) {
        const linha = criar("div", "completar");
        linha.append(criar("span", "suave", "Completar com"));
        for (const c of s.completar) {
          const no = criar("span", "ficha");
          no.innerHTML = Formulas.html(c.especie); // só símbolos já lidos
          no.title = c.nome;
          no.setAttribute("aria-label", `${c.especie.formula}, ${c.nome}`);
          linha.append(opcao(no, c.texto, false));
        }
        nos.push(linha);
      }
      const nota = s.reacoes.find((r) => r.nota)?.nota;
      if (nota) nos.push(criar("p", "mensagem suave", nota));
      caixa.replaceChildren(...nos);
      caixa.hidden = false;
      campo.setAttribute("aria-expanded", "true");
      marcar(-1);
    }

    campo.addEventListener("input", mostrar);
    campo.addEventListener("focus", () => { if (campo.value) mostrar(); });
    campo.addEventListener("blur", fechar);
    campo.addEventListener("keydown", (e) => {
      const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (passo && caixa.hidden) mostrar();
      if (passo && opcoes.length) {
        e.preventDefault();
        marcar(atual < 0 ? (passo > 0 ? 0 : opcoes.length - 1) : (atual + passo + opcoes.length) % opcoes.length);
      } else if (e.key === "Enter" && atual >= 0) {
        e.preventDefault();
        escolher(opcoes[atual].texto, opcoes[atual].completa);
      } else if (e.key === "Escape") fechar();
    });
    return { mostrar, fechar };
  }

  return { ligar, linhaDe, mensagemDe };
})();

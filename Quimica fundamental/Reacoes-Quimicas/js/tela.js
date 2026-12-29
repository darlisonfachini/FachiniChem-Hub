// Peças usadas por mais de uma parte da página.
const Tela = (() => {
  const criar = (nome, classe, texto = "") => {
    const no = document.createElement(nome);
    if (classe) no.className = classe;
    no.textContent = texto;
    return no;
  };

  // Listas de { especie, n }. Sem n, é a equação como foi digitada.
  function escrita({ esquerda, direita }, html) {
    const termo = ({ especie, n }) => {
      const c = n === undefined || n === 1n ? "" : String(n);
      if (html) return `<span>${c && `<b>${c}</b> `}${Formulas.html(especie)}</span>`;
      return c ? `${c} ${Formulas.unicode(especie)}` : Formulas.unicode(especie);
    };
    const lados = [esquerda, direita].filter(Boolean).map((l) => l.map(termo).join(" + "));
    return lados.join(html ? " <i>→</i> " : " → ");
  }

  function formula(equacao, classe = "equacao") {
    const p = criar("p", classe);
    p.innerHTML = escrita(equacao, true); // só símbolos e números já lidos
    return p;
  }

  const semEstado = (especie) => ({ ...especie, estado: null });

  return { criar, escrita, formula, semEstado };
})();

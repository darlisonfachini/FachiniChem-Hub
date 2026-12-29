// O que as duas abas usam para montar a tela.
const Pagina = (() => {
  const por = (id) => document.getElementById(id);
  const composto = new Map(TABELA.compostos.map((c) => [c.id, c]));

  const numero = (valor, casas = 2) => valor.toFixed(casas).replace(".", ",").replace("-", "−");
  // Um δ ou uma faixa, do maior para o menor, como nos artigos.
  const delta = ({ de, ate }) => (de === ate ? numero(de) : `${numero(ate)}–${numero(de)}`);
  const lista = (itens) => (itens.length < 2 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`);

  function elemento(tag, propriedades = {}, ...filhos) {
    const novo = Object.assign(document.createElement(tag), propriedades);
    novo.append(...filhos);
    return novo;
  }

  const opcoesDeSolvente = () => Object.entries(TABELA.solventes).map(([id, { nome }]) => elemento("option", { value: id, textContent: nome }));

  // O par de botões ¹H e ¹³C de um formulário.
  function ligarNucleo(formulario, aoMudar) {
    const botoes = [...formulario.querySelectorAll("[data-nucleo]")];
    const mudar = (nucleo) => botoes.forEach((b) => (b.ariaPressed = String(b.dataset.nucleo === nucleo)));
    for (const b of botoes) b.addEventListener("click", () => {
      mudar(b.dataset.nucleo);
      aoMudar(b.dataset.nucleo);
    });
    return mudar;
  }

  // As abas, com a escolha no endereço para o botão voltar funcionar.
  function abrirAba() {
    const consultar = location.hash === "#consultar";
    por("identificar").hidden = consultar;
    por("consultar").hidden = !consultar;
    por("aba-identificar").ariaPressed = String(!consultar);
    por("aba-consultar").ariaPressed = String(consultar);
  }
  por("aba-identificar").addEventListener("click", () => (location.hash = "identificar"));
  por("aba-consultar").addEventListener("click", () => (location.hash = "consultar"));
  addEventListener("hashchange", abrirAba);
  // O navegador rolaria até a aba aberta pelo endereço.
  abrirAba();

  por("fontes").append(...Object.values(TABELA.fontes).map(({ citacao, doi, licenca }) =>
    elemento("li", {}, `${citacao}. `, elemento("a", { href: `https://doi.org/${doi}`, rel: "noreferrer", textContent: doi }), `. ${licenca}.`)));

  return { por, composto, numero, delta, lista, elemento, opcoesDeSolvente, ligarNucleo };
})();

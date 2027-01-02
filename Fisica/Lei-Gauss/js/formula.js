// Pedaços de HTML para as contas. Só recebem textos do próprio programa e números já formatados, nunca o que a pessoa digitou.
const Formula = (() => {
  const fracao = (cima, baixo) => `<span class="fracao"><span>${cima}</span><span>${baixo}</span></span>`;
  const raiz = dentro => `<span class="raiz">√<span>${dentro}</span></span>`;
  const letra = (nome, indice = "") => `<i>${nome}</i>${indice === "" ? "" : `<sub>${indice}</sub>`}`;
  const linha = conteudo => `<p class="formula">${conteudo}</p>`;

  function tabela(cabecalho, linhas) {
    const cima = cabecalho.map(texto => `<th scope="col">${texto}</th>`).join("");
    const corpo = linhas.map(celulas => `<tr>${celulas.map(texto => `<td>${texto}</td>`).join("")}</tr>`).join("");
    return `<div class="rolagem"><table><thead><tr>${cima}</tr></thead><tbody>${corpo}</tbody></table></div>`;
  }

  // Um passo da conta, em um cartão que abre.
  function cartao(numero, titulo, conteudo, aberto = false) {
    const quadro = document.createElement("details");
    quadro.className = "cartao";
    quadro.open = aberto;
    const cima = document.createElement("summary");
    cima.innerHTML = `${numero === null ? "" : `<b class="passo">${numero}</b>`}<span>${titulo}</span>`;
    const dentro = document.createElement("div");
    dentro.innerHTML = conteudo;
    quadro.append(cima, dentro);
    return quadro;
  }
  return { fracao, raiz, letra, linha, tabela, cartao };
})();

// O que as duas abas usam para montar a tela.
const Pagina = (() => {
  const por = (id) => document.getElementById(id);

  const numero = (valor, casas) => valor.toFixed(casas).replace(".", ",").replace("-", "−");
  // Mostra o número como a pessoa escreveria, sem zeros sobrando.
  const curto = (valor) => String(Number(valor.toFixed(4))).replace(".", ",");

  function elemento(tag, propriedades = {}, ...filhos) {
    const novo = Object.assign(document.createElement(tag), propriedades);
    novo.append(...filhos);
    return novo;
  }

  // Um campo que aplica o valor enquanto a pessoa digita. `mudar` devolve o motivo da recusa ou null.
  function campoDeTexto(valor, nome, erro, mudar, aoMudar) {
    const campo = elemento("input", { value: valor, inputMode: "decimal", autocomplete: "off", ariaLabel: nome });
    campo.addEventListener("input", () => {
      const motivo = mudar(campo.value);
      if (motivo) campo.setAttribute("aria-invalid", "true");
      else campo.removeAttribute("aria-invalid");
      if (motivo) por(erro).textContent = `${motivo} O espectro mostra o último valor válido.`;
      else if (!campo.closest("table").querySelector('[aria-invalid="true"]')) por(erro).textContent = "";
      if (!motivo) aoMudar();
    });
    return campo;
  }

  return { por, numero, curto, elemento, campoDeTexto };
})();

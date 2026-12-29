
const Calculo = (() => {
  // Aceita vírgula ou ponto decimal. Devolve null se não for um número.
  function lerNumero(texto) {
    const limpo = texto.trim();
    if (!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i.test(limpo)) return null;
    const numero = Number(limpo.replace(",", "."));
    return Number.isFinite(numero) ? numero : null;
  }

  return { lerNumero };
})();


// Ler e mostrar números em português. Já testado: use em toda a ferramenta.
const Numeros = (() => {
  // Aceita vírgula, ponto, sinal "−", 1e-3 e 2 x 10^3. Devolve null se não for um número.
  function ler(texto) {
    const limpo = texto.trim()
      .replace(/−/g, "-")
      .replace(/\s*[x×*·]\s*10\s*\^?\s*([+-]?\d+)$/i, "e$1");
    if (!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i.test(limpo)) return null;
    const numero = Number(limpo.replace(",", "."));
    return Number.isFinite(numero) ? numero : null;
  }

  // Só para mostrar na tela. As contas usam sempre o valor completo.
  function formatar(numero, algarismos = 4) {
    if (!Number.isFinite(numero)) throw new Error("Só números finitos podem ir para a tela.");
    if (numero === 0) return "0";
    const [parte, expoente] = numero.toExponential(algarismos - 1).split("e");
    const potencia = Number(expoente);
    const cientifica = potencia < -3 || potencia >= Math.max(algarismos, 4);
    const texto = cientifica
      ? `${parte} × 10${sobrescrito(potencia)}`
      : numero.toFixed(Math.max(0, algarismos - 1 - potencia));
    return texto.replace(".", ",").replace("-", "−");
  }

  function sobrescrito(inteiro) {
    const sinais = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
    return [...String(inteiro)].map(sinal => sinais[sinal]).join("");
  }

  return { ler, formatar };
})();

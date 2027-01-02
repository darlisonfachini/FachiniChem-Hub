// Frações exatas, com inteiros de qualquer tamanho. Sem tela.
const Fracoes = (() => {
  // Reduzir após cada operação mantém os ciclos exatos, inclusive com decimais.
  function fracao(n, d = 1n) {
    if (!d) throw Error("O denominador não pode ser zero.");
    let a = n < 0n ? -n : n;
    let b = d < 0n ? -d : d;
    while (b) [a, b] = [b, a % b];
    const divisor = d < 0n ? -a : a;
    return {
      n: n / divisor, d: d / divisor,
      toString() { return this.d === 1n ? String(this.n) : this.n + "/" + this.d; }
    };
  }
  const zero = fracao(0n);
  const um = fracao(1n);
  const negativo = x => fracao(-x.n, x.d);
  const somar = (x, y) => fracao(x.n * y.d + y.n * x.d, x.d * y.d);
  const vezes = (x, y) => fracao(x.n * y.n, x.d * y.d);
  const dividir = (x, y) => fracao(x.n * y.d, x.d * y.n);

  // Lê vírgula, ponto, 1e-3, 2 × 10^3 e LaTeX sem perder algarismos.
  function numero(texto) {
    const partes = Numeros.partes(texto);
    if (!partes || Numeros.limpar(texto).trim().length > 40 || Math.abs(partes.expoente || 0) > 30) {
      throw Error("Use um número com até 40 caracteres e expoente de −30 a 30, sem unidade.");
    }
    const [inteira, decimais = ""] = partes.numero.replace("+", "").replace(",", ".").split(".");
    const escala = (partes.expoente || 0) - decimais.length;
    return fracao(BigInt(inteira.replace(/^-?$/, "$&0") + decimais) * 10n ** BigInt(Math.max(0, escala)), 10n ** BigInt(Math.max(0, -escala)));
  }

  // Valor aproximado. Divide antes de converter, para não perder números muito grandes.
  function real(x) {
    const sinal = x.n < 0n ? -1 : 1;
    const modulo = x.n < 0n ? -x.n : x.n;
    const resto = (modulo % x.d) * 10n ** 25n / x.d;
    return sinal * Number(`${modulo / x.d}.${String(resto).padStart(25, "0")}`);
  }
  return { fracao, zero, um, negativo, somar, vezes, dividir, numero, real };
})();

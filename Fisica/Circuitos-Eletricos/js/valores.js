// Valores dos componentes: número com prefixo ou letra (R, 2R, R/3). Guardados como { n, letra }, com n em texto exato.
const Valores = (() => {
  const { Fracao } = Nucleo;
  const EXPOENTE = { G: 9, M: 6, k: 3, K: 3, "": 0, m: -3, "µ": -6, "μ": -6, u: -6, n: -9, p: -12, f: -15 };
  const UNIDADE = { R: "Ω", C: "F", L: "H", V: "V", I: "A", Hz: "Hz", graus: "°" };
  const FAIXA = { R: [1e-3, 1e9, "de 1 mΩ a 1 GΩ"], C: [1e-15, 1e2, "de 1 fF a 100 F"], L: [1e-12, 1e4, "de 1 pH a 10 kH"], V: [1e-6, 1e6, "de 1 µV a 1 MV"], I: [1e-9, 1e6, "de 1 nA a 1 MA"], Hz: [1e-3, 1e9, "de 1 mHz a 1 GHz"] };
  const EXEMPLO = { R: "4,7 kΩ, 10 Ω, 2R ou R/3", C: "10 µF, 47n, 2C ou C/3", L: "10 mH, 2L ou L/3", V: "12 ou 1,5 V", I: "2 ou 20 mA", Hz: "60 ou 1 kHz" };

  // O número escrito, em texto que Nucleo.Fracao.de entende, sem perder algarismos.
  function exatoDe(texto) {
    const lido = Numeros.partes(texto);
    if (!lido || Numeros.ler(texto) === null || Math.abs(lido.expoente || 0) > 40) return null;
    return `${lido.numero.replace(",", ".").replace(/^\+/, "")}${lido.expoente ? `e${lido.expoente}` : ""}`;
  }

  // tipo: R, C, L, V, I ou Hz. naLista: o que está escolhido ao lado do campo, "R" (letra) ou um expoente de dez.
  // Devolve { valor: { n, letra } } ou { erro }. "digitou": a unidade veio no texto.
  function ler(texto, tipo, naLista = 0) {
    const limpo = Numeros.limpar(texto).trim().replace(/\s+/g, " ");
    if (!limpo) return { erro: "Escreva um valor." };
    const naoEntendi = { erro: `Não entendi. Aceita ${EXEMPLO[tipo]}.` };
    if ("RCL".includes(tipo) && tipo.length === 1) {
      const comLetra = limpo.match(new RegExp(`^(.*?)\\s*[·*]?\\s*${tipo}\\s*(?:/\\s*(\\d+(?:[.,]\\d+)?))?$`));
      const soCoeficiente = !comLetra && naLista === tipo && !/[a-zA-ZΩµμ]/.test(limpo.replace(/e[+-]?\d+$/i, ""));
      if (comLetra || soCoeficiente) {
        const [cima, baixo] = comLetra ? [comLetra[1] || "1", comLetra[2] || "1"] : [limpo, "1"];
        const partes = [...cima.split("/"), baixo].map(parte => exatoDe(parte.trim()));
        if (partes.length > 3 || partes.some(parte => parte === null)) return naoEntendi;
        const [a, b, c] = partes.length === 3 ? partes : [partes[0], "1", partes[1]];
        const divisor = Fracao.de(b).vezes(Fracao.de(c));
        if (divisor.zero) return { erro: "Não dá para dividir por zero." };
        const valor = Fracao.de(a).sobre(divisor);
        if (valor.numero < 1e-6 || valor.numero > 1e6) return { erro: "Use um múltiplo positivo, de 10⁻⁶ a 10⁶." };
        return { valor: { n: String(valor), letra: tipo }, digitou: Boolean(comLetra) };
      }
    }
    const unidade = UNIDADE[tipo];
    let resto = limpo.replace(/Ω|ohms?$/i, "Ω");
    const trouxe = resto.endsWith(unidade);
    if (trouxe) resto = resto.slice(0, -unidade.length).trim();
    const achado = resto.match(/^(.*?[\d.,⁰¹²³⁴⁵⁶⁷⁸⁹}])\s*([GMkKmµμunpf]?)$/);
    if (!achado) return naoEntendi;
    const exato = exatoDe(achado[1]);
    if (exato === null) return naoEntendi;
    const digitou = trouxe || achado[2] !== "";
    const expoente = digitou ? EXPOENTE[achado[2]] : Number(naLista) || 0;
    const valor = Fracao.de(exato).vezes(Fracao.de(`1e${expoente}`));
    const [menor, maior, faixa] = FAIXA[tipo];
    if (!(valor.numero >= menor * (1 - 1e-9) && valor.numero <= maior * (1 + 1e-9))) return { erro: `Use um valor positivo, ${faixa}.` };
    return { valor: { n: String(valor), letra: null }, digitou, ambiguo: /^\d{1,3}\.\d{3}$/.test(achado[1].trim()) };
  }

  const novo = (n, letra = null) => ({ n: String(n), letra });
  const fracao = valor => Fracao.de(valor.n);
  // Em número, trocando a letra pelo valor dado a ela.
  const numero = (valor, letras) => fracao(valor).numero * (valor.letra ? letras[valor.letra] : 1);

  const algarismos = f => `${f.cima}${f.baixo}`.replace("-", "").length;
  // Um decimal que termina em até 5 algarismos não precisa de fração.
  function decimalCurto(f) {
    const texto = f.numero.toPrecision(5);
    return Math.abs(f.numero) < 1e15 && Number.isFinite(f.numero) && Fracao.de(String(Number(texto))).igual(f);
  }

  // A fração em letras: R, 2R, R/3, 5/6 R.
  function comLetra(f, letra) {
    if (f.baixo === 1n) return f.cima === 1n ? letra : `${f.cima}${letra}`;
    return f.cima === 1n ? `${letra}/${f.baixo}` : `${f}\u00a0${letra}`;
  }

  // { exato, perto }: o valor exato, se couber, e o decimal, se fizer falta.
  function mostrar(f, tipo, letra = null) {
    const unidade = letra || UNIDADE[tipo];
    const longa = algarismos(f) > 60;
    if (letra) {
      const decimal = `${Numeros.formatar(f.numero, longa ? 6 : 4)}\u00a0${letra}`;
      if (longa) return { exato: null, perto: decimal };
      return { exato: comLetra(f, letra), perto: f.baixo === 1n ? null : decimal };
    }
    if (decimalCurto(f)) return { exato: curto(f.numero, unidade), perto: null };
    return { exato: longa ? null : `${f}\u00a0${unidade}`, perto: Unidades.formatar(f.numero, unidade, longa ? 6 : 4) };
  }
  // Sem zeros sobrando: 12 V, e não 12,00 V.
  function curto(numeroPuro, unidade, casas = 5) {
    if (numeroPuro === 0) return `0\u00a0${unidade}`;
    const prefixo = Unidades.prefixoDe(numeroPuro, casas) || (Math.abs(numeroPuro) < 1e-12 ? ["f", 1e-15] : ["", 1]);
    return `${Unidades.paraCampo(numeroPuro / prefixo[1], casas)}\u00a0${prefixo[0]}${unidade}`;
  }
  // Um texto só, para o rótulo no desenho.
  function rotulo(f, tipo, letra = null) {
    const { exato, perto } = mostrar(f, tipo, letra);
    return exato && exato.length <= 9 ? exato : perto || exato;
  }
  const rotuloDe = (valor, tipo) => rotulo(fracao(valor), tipo, valor.letra);

  // Valor com raiz: x + y√d, em exato. Põe tudo sobre o mesmo denominador.
  function comRaiz({ x, y, d }, tipo, letra = null) {
    const unidade = letra || UNIDADE[tipo];
    const decimal = Nucleo.numero({ x, y, d });
    if (d === 1n) return mostrar(x.mais(y), tipo, letra);
    const perto = letra ? `${Numeros.formatar(decimal, 4)}\u00a0${letra}` : Unidades.formatar(decimal, unidade, 4);
    const baixo = x.baixo * y.baixo / mdc(x.baixo, y.baixo);
    const [a, b] = [x.cima * (baixo / x.baixo), y.cima * (baixo / y.baixo)];
    const modulo = b < 0n ? -b : b;
    const raiz = `${modulo === 1n ? "" : modulo}√${d}`;
    let cima = raiz;
    if (a !== 0n) cima = a > 0n || b < 0n ? `${a} ${b < 0n ? "−" : "+"} ${raiz}` : `${raiz} − ${-a}`;
    else if (b < 0n) cima = `−${raiz}`;
    const exato = baixo === 1n ? (a === 0n ? cima : `(${cima})`) : `(${cima})/${baixo}`;
    if (exato.length > 60) return { exato: null, perto: letra ? `${Numeros.formatar(decimal, 6)}\u00a0${letra}` : Unidades.formatar(decimal, unidade, 6) };
    return { exato: `${exato}\u00a0${unidade}`.replace("-", "−"), perto };
  }
  const mdc = (a, b) => {
    while (b) [a, b] = [b, a % b];
    return a < 0n ? -a : a;
  };

  return { UNIDADE, FAIXA, EXEMPLO, ler, novo, fracao, numero, mostrar, rotulo, rotuloDe, curto, comRaiz, comLetra };
})();

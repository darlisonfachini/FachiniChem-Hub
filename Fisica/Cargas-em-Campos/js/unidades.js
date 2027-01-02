// Números com unidade e prefixo: 0,000047 F vira 47 µF, e "4,7k" vira 4700.
const Unidades = (() => {
  const PREFIXOS = [["G", 1e9], ["M", 1e6], ["k", 1e3], ["", 1], ["m", 1e-3], ["µ", 1e-6], ["n", 1e-9], ["p", 1e-12]];
  const FATORES = { G: 1e9, M: 1e6, k: 1e3, K: 1e3, "": 1, c: 1e-2, m: 1e-3, "µ": 1e-6, "μ": 1e-6, u: 1e-6, n: 1e-9, p: 1e-12, f: 1e-15 };

  // Arredonda para os algarismos pedidos antes de escolher o prefixo: 999,96 vira 1,000 k, e não 1000.
  const arredondar = (valor, algarismos) => Number(valor.toPrecision(algarismos));

  function prefixoDe(valor, algarismos = 3) {
    const modulo = Math.abs(arredondar(valor, algarismos));
    return PREFIXOS.find(([, fator]) => modulo >= fator * (1 - 1e-12)) || null;
  }

  // Fora da faixa dos prefixos (abaixo de pico, de giga para cima), usa potência de dez.
  function formatar(valor, unidade, algarismos = 3) {
    if (!Number.isFinite(valor)) throw new Error("Só números finitos podem ir para a tela.");
    if (valor === 0) return `0 ${unidade}`;
    const prefixo = prefixoDe(valor, algarismos);
    if (!prefixo || Math.abs(valor) >= 1e12) return `${Numeros.formatar(valor, algarismos)} ${unidade}`;
    const [letra, fator] = prefixo;
    return `${simples(valor / fator, algarismos)} ${letra}${unidade}`;
  }

  // Comprimentos do dia a dia em centímetros: 0,3 m vira 30,0 cm. O resto segue os prefixos comuns.
  function comprimento(metros, algarismos = 3) {
    const modulo = Math.abs(arredondar(metros, algarismos));
    return modulo >= 0.01 && modulo < 1 ? `${simples(metros * 100, algarismos)} cm` : formatar(metros, "m", algarismos);
  }

  // O número sem potência de dez, para valores entre 1 e 1000.
  function simples(valor, algarismos = 3) {
    const redondo = arredondar(valor, algarismos);
    if (redondo === 0) return "0";
    const antes = Math.floor(Math.log10(Math.abs(redondo)) + 1e-12) + 1;
    return redondo.toFixed(Math.min(20, Math.max(0, algarismos - antes))).replace(".", ",").replace("-", "−");
  }

  // Escreve um valor em um campo: sem zeros sobrando.
  function paraCampo(valor, algarismos = 6) {
    const redondo = arredondar(valor, algarismos);
    if (redondo !== 0 && (Math.abs(redondo) < 1e-4 || Math.abs(redondo) >= 1e7)) {
      const [numero, expoente] = redondo.toExponential().split("e");
      return Numeros.escrever(`${numero}e${Number(expoente)}`);
    }
    return String(redondo).replace(".", ",").replace("-", "−");
  }

  // Lê "4,7k", "4,7 kΩ" ou "10u". Sem prefixo nem unidade no texto, vale o fator da lista ao lado.
  // Devolve { valor, digitou, ambiguo } ou null. "digitou" diz se o prefixo veio no texto.
  function ler(texto, unidade, fatorDaLista = 1) {
    let limpo = Numeros.limpar(texto).trim();
    if (!limpo) return null;
    let trouxeUnidade = false;
    const nomes = unidade === "Ω" ? ["Ω", "Ω", "ohms", "ohm"] : [unidade];
    for (const nome of nomes) {
      if (nome && limpo.endsWith(nome)) {
        limpo = limpo.slice(0, -nome.length).trim();
        trouxeUnidade = true;
        break;
      }
    }
    const achado = limpo.match(/^(.*?[\d.,⁰¹²³⁴⁵⁶⁷⁸⁹}])\s*([GMkKcmµμunpf]?)$/);
    if (!achado) return null;
    const numero = Numeros.ler(achado[1]);
    if (numero === null) return null;
    const digitou = trouxeUnidade || achado[2] !== "";
    return { valor: numero * (digitou ? FATORES[achado[2]] : fatorDaLista), digitou, ambiguo: /^[+-]?\d{1,3}\.\d{3}$/.test(achado[1].trim()) };
  }

  return { PREFIXOS, FATORES, prefixoDe, formatar, comprimento, simples, paraCampo, ler };
})();

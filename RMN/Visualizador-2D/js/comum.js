// O que todos os módulos usam: erro com motivo, núcleos, eixos e números.
class ErroDeLeitura extends Error {
  constructor(motivo) {
    super(motivo);
    this.motivo = motivo;
  }
}

const Nucleo = (() => {
  // Frequência relativa à do ¹H (IUPAC 2008), para quando o arquivo só traz a do ¹H.
  const RAZAO = { "1H": 1, "2H": 0.15350609, "13C": 0.25145020, "15N": 0.10136767, "19F": 0.94094011, "31P": 0.40480742 };
  const SOBRE = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };

  // "^13C", "<13C>" e "C13" viram "13C".
  function limpar(texto) {
    const t = (texto ?? "").replace(/[<>^\s]/g, "");
    const troca = t.match(/^([A-Z][a-z]?)(\d+)$/);
    if (troca) return troca[2] + troca[1];
    return /^\d+[A-Z][a-z]?$/.test(t) ? t : null;
  }
  const mostrar = (n) => (n ? n.replace(/\d/g, (d) => SOBRE[d]) : "?");
  const casas = (n) => (n === "1H" || n === "2H" ? 2 : 1);
  return { RAZAO, limpar, mostrar, casas };
})();

// Eixo: ini é o ppm do primeiro ponto; passo é negativo. As posições nos dados são índices.
const Eixo = {
  ppm: (e, i) => e.ini + i * e.passo,
  indice: (e, ppm) => (ppm - e.ini) / e.passo,
  fim: (e) => e.ini + (e.n - 1) * e.passo,
};

const Numero = {
  // Vírgula decimal e sinal de menos de verdade; "-0,00" vira "0,00".
  texto(v, casas, virgula = true) {
    const t = v.toFixed(casas).replace(/^-(?=[0.]+$)/, "").replace("-", "−");
    return virgula ? t.replace(".", ",") : t;
  },
  // null em branco, undefined quando não é um número.
  ler(texto) {
    const t = texto.trim().replace("−", "-").replace(",", ".");
    if (!t) return null;
    return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : undefined;
  },
};

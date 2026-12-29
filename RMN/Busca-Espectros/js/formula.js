// Fórmula molecular digitada pela pessoa: leitura, forma única e o resumo de 16 bits usado na base.
const Formula = (() => {
  // "C9H11NO2", "c₉h₁₁no₂" ou "C9 H11 N O2" vira { C: 9, H: 11, N: 1, O: 2 }; o que não é fórmula vira null.
  // Deutério conta como H. A carga no fim não conta.
  function contar(texto) {
    const limpo = Leitura.simples(texto).replace(/\s/g, "").replace(/[+\-−]\d*$/, "");
    if (!/^(?:[A-Z][a-z]?\d*)+$/.test(limpo)) return null;
    const conta = {};
    for (const [, simbolo, n] of limpo.matchAll(/([A-Z][a-z]?)(\d*)/g)) {
      const e = simbolo === "D" || simbolo === "T" ? "H" : simbolo;
      if (!ELEMENTOS.has(e) || n === "0") return null;
      conta[e] = (conta[e] ?? 0) + Number(n || 1);
    }
    return conta;
  }

  const ELEMENTOS = new Set(("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr " +
    "Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir " +
    "Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu").split(" "));

  // Ordem de Hill: C, H e o resto em ordem alfabética; sem C, tudo em ordem alfabética.
  function hill(texto) {
    const conta = contar(texto);
    if (!conta) return null;
    const resto = Object.keys(conta).filter((e) => !(conta.C && (e === "C" || e === "H"))).sort();
    return [...(conta.C ? ["C", "H"] : []), ...resto].filter((e) => conta[e]).map((e) => e + (conta[e] > 1 ? conta[e] : "")).join("");
  }

  // FNV-1a de 32 bits dobrado em 16. O mesmo cálculo está em montar/montar.py.
  function resumo(formula) {
    let h = 0x811c9dc5;
    for (let i = 0; i < formula.length; i++) h = Math.imul(h ^ formula.charCodeAt(i), 0x01000193) >>> 0;
    return (h ^ (h >>> 16)) & 0xffff;
  }

  const bonita = (formula) => formula.replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]);

  return { hill, resumo, bonita };
})();

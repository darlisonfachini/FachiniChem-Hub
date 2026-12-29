// Separa em íons os ácidos fortes, as bases fortes e os sais solúveis, pelas regras de solubilidade clássicas. Sem tela.
const Ions = (() => {
  const GRUPO_1 = ["Li", "Na", "K", "Rb", "Cs"];
  const GRUPO_2 = ["Be", "Mg", "Ca", "Sr", "Ba", "Ra"];
  // Metais com uma só carga comum. Nos outros, a carga sai da conta com o ânion.
  const CARGA_FIXA = { H: 1, NH4: 1, Ag: 1, Zn: 2, Cd: 2, Al: 3, Ga: 3, Sc: 3, Y: 3, La: 3 };
  for (const s of GRUPO_1) CARGA_FIXA[s] = 1;
  for (const s of GRUPO_2) CARGA_FIXA[s] = 2;

  // Ânions e carga, dos mais longos para os mais curtos: HCO3 tem de ser achado antes de CO3.
  const ANIONS = Object.entries({
    CH3COO: 1, C2H3O2: 1, HCOO: 1, H2PO4: 1, H2PO2: 1, HPO4: 2, PO4: 3, HCO3: 1, CO3: 2, HSO4: 1, HSO3: 1, HS: 1, S2O8: 2, S4O6: 2, S2O3: 2,
    SO4: 2, SO3: 2, HC2O4: 1, C2O4: 2, Cr2O7: 2, CrO4: 2, CrO2: 1, MnO4: 1, ClO4: 1, ClO3: 1, ClO2: 1, ClO: 1, OCl: 1, BrO3: 1, BrO: 1, IO4: 1, IO3: 1, IO: 1,
    NO3: 1, NO2: 1, SCN: 1, CN: 1, OH: 1, AlO2: 1, ZnO2: 2, BiO3: 1, SiO3: 2, AsO4: 3, AsO3: 3, BO3: 3, F: 1, Cl: 1, Br: 1, I: 1, S: 2, Se: 2,
  }).concat([["MnO4", 2]]).sort((a, b) => b[0].length - a[0].length); // MnO4 com carga 2 é o manganato
  const ACIDOS_FORTES = ["Cl", "Br", "I", "NO3", "ClO4", "ClO3", "BrO3", "MnO4", "SO4", "Cr2O7", "CrO4"];
  const SEMPRE_SOLUVEIS = ["NO3", "NO2", "CH3COO", "C2H3O2", "HCOO", "ClO4", "ClO3", "ClO2", "ClO", "OCl", "H2PO2", "MnO4", "HCO3", "HSO4", "HSO3", "HS", "H2PO4", "S2O8", "BrO3"];

  function soluvel(cations, anion) {
    const ha = (...ss) => cations.some((c) => ss.includes(c));
    if (cations.includes("H")) return ACIDOS_FORTES.includes(anion);
    if (cations.every((c) => GRUPO_1.includes(c) || c === "NH4")) return true;
    if (SEMPRE_SOLUVEIS.includes(anion)) return true;
    if (["Cl", "Br", "I"].includes(anion)) return !ha("Ag", "Pb", "Hg2", "Cu1") && !(anion !== "Cl" && ha("Hg"));
    if (anion === "SO4") return !ha("Ba", "Sr", "Ca", "Pb", "Ra", "Ag", "Hg2");
    if (anion === "OH") return ha("Ca", "Sr", "Ba");
    if (anion === "S") return ha(...GRUPO_2);
    if (anion === "F") return !ha("Mg", "Ca", "Sr", "Ba", "Pb");
    if (anion === "CrO4") return ha("Mg", "Ca");
    if (anion === "SCN") return !ha("Ag", "Pb", "Cu1", "Hg2");
    return false;
  }

  const especie = (formula, carga) => {
    const { atomos } = Formulas.ler(formula);
    return { formula, atomos, carga, estado: null };
  };

  // "K", "Fe2", "(NH4)2" ou "KAl": lista de cátions e quantos de cada, ou null.
  function lerCations(texto) {
    const cations = [];
    const resto = texto.replace(/\((NH4)\)(\d*)|(NH4)|([A-Z][a-z]?)(\d*)/g, (_, grupo, a, solto, simbolo, b) => {
      cations.push({ nome: grupo ?? solto ?? simbolo, n: Number(a || b || 1) });
      return "";
    });
    const naoMetais = ["C", "N", "O", "F", "P", "S", "Cl", "Br", "I", "B", "Si", "Se", "As"];
    return resto || !cations.length || cations.some((c) => naoMetais.includes(c.nome)) ? null : cations;
  }

  // Dá a carga de cada cátion. O total tem de anular o ânion.
  function comCargas(cations, total) {
    if (cations.length > 1 && cations.some((c) => c.nome === "H")) return null; // HAuCl4 não é HCl com AuCl3
    const semCarga = cations.filter((c) => !(c.nome in CARGA_FIXA));
    const conhecida = cations.reduce((t, c) => t + (CARGA_FIXA[c.nome] ?? 0) * c.n, 0);
    if (semCarga.length > 1) return null;
    const falta = semCarga.length ? (total - conhecida) / semCarga[0].n : 0;
    if (semCarga.length ? !Number.isInteger(falta) || falta < 1 || falta > 4 : total !== conhecida) {
      return null;
    }
    return cations.map((c) => ({ ...c, carga: CARGA_FIXA[c.nome] ?? falta }));
  }

  // Sal, ácido ou base como cátions e ânion, solúvel ou não. Null quando não é um deles.
  function partes({ formula, carga }) {
    if (carga) return null;
    const [seca, ...aguas] = formula.split("·");
    const hidrato = aguas.length === 1 && /^\d*H2O$/.test(aguas[0]) ? Number(aguas[0].slice(0, -3) || 1) : 0;
    if (aguas.length && !hidrato) return null;
    const montar = (cations, anion, nAnion, cargaAnion) => {
      const c = cations && comCargas(cations, nAnion * cargaAnion);
      return c && { cations: c, anion, nAnion, cargaAnion, hidrato };
    };
    const acetato = /^(CH3COO|HCOO)(H|Li|Na|K|NH4)$/.exec(seca);
    if (acetato) return montar(lerCations(acetato[2]), acetato[1], 1, 1);
    // Complexos: a carga do colchete vem do outro íon.
    const anionico = /^([^[]+)(\[[^\]]+\]|Fe\(CN\)6)$/.exec(seca);
    if (anionico) {
      const cations = lerCations(anionico[1]);
      if (!cations?.every((c) => c.nome in CARGA_FIXA)) return null;
      return montar(cations, anionico[2], 1, cations.reduce((t, c) => t + CARGA_FIXA[c.nome] * c.n, 0));
    }
    for (const [anion, z] of ANIONS) {
      const simples = /^[A-Z][a-z]?$/.test(anion);
      const m = new RegExp(`^(.+?)(?:\\(${anion}\\)(\\d+)|${anion}${simples ? "(\\d*)" : ""})$`).exec(seca);
      if (!m) continue;
      const n = Number(m[2] || m[3] || 1);
      const complexo = /^(\[.+\])(\d*)$/.exec(m[1]);
      if (complexo) {
        const nc = Number(complexo[2] || 1);
        return Number.isInteger(n * z / nc) ? { cations: [{ nome: complexo[1], n: nc, carga: n * z / nc }], anion, nAnion: n, cargaAnion: z, hidrato } : null;
      }
      const r = montar(lerCations(m[1]), anion, n, z);
      if (r) return r;
    }
    return null;
  }

  function dissociar(e) {
    const p = e.estado === "aq" || !e.estado ? partes(e) : null;
    if (!p) return null;
    const complexo = p.anion.startsWith("[") || p.anion.startsWith("Fe") || p.cations[0].nome.startsWith("[");
    const nomes = p.cations.map((c) => (c.nome === "Cu" && c.carga === 1 ? "Cu1" : c.nome === "Hg" && c.carga === 1 ? "Hg2" : c.nome));
    if (complexo ? p.cations.some((c) => c.nome === "H" || !(c.nome in CARGA_FIXA || c.nome.startsWith("["))) : !soluvel(nomes, p.anion)) return null;
    return [
      ...p.cations.map((c) => ({ especie: especie(c.nome, c.carga), n: c.n })),
      { especie: especie(p.anion, -p.cargaAnion), n: p.nAnion },
      ...(p.hidrato ? [{ especie: especie("H2O", 0), n: p.hidrato }] : []),
    ];
  }

  const ehAcido = (e) => (e.carga === 1 && ["H", "H3O"].includes(e.formula)) || partes(e)?.cations.every((c) => c.nome === "H") === true;
  const ehBase = (e) => (e.carga === -1 && e.formula === "OH") || ["NH3", "NH4OH"].includes(e.formula)
    || partes(e)?.anion === "OH" || /^[A-Z][a-z]?\[[A-Z][a-z]?\(OH\)\d\]$/.test(e.formula);

  return { dissociar, partes, ehAcido, ehBase, GRUPO_1, GRUPO_2, CARGA_FIXA };
})();

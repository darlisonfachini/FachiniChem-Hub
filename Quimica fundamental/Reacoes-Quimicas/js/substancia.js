// Acha a fórmula de uma substância escrita como nome, SMILES, InChI, InChIKey, CAS ou arquivo MOL. Sem tela.
const Substancia = (() => {
  // A mesma composição serve para outras moléculas: C2H6O também é éter dimetílico. Para estas,
  // a fórmula usual, que as regras de reação conhecem, só vale com a estrutura certa.
  const ESTRUTURAS = { C2H5OH: "CCO", CH3COOH: "CC(=O)O", CH3COONa: "CC(=O)[O-].[Na+]", "CO(NH2)2": "NC(N)=O" };
  const IONS = "NH4+ H3O+ OH- NO3- NO2- SO4^2- SO3^2- HSO4- CO3^2- HCO3- PO4^3- MnO4- Cr2O7^2- CrO4^2- ClO- ClO3- S2O3^2- C2O4^2- SCN- CN-".split(" ");
  const conhecidas = [...new Set([...REAGENTES.map((r) => r.formula), ...Object.values(NOMES), ...IONS])].map(Formulas.ler);
  const composicao = ({ atomos, carga }) => `${Object.keys(atomos).sort().map((s) => s + atomos[s]).join(" ")} ${carga}`;
  const mol = (smiles) => OCL.Molecule.fromSmiles(smiles);

  // Carbono e hidrogênio primeiro, como em C7H6O2. Sem carbono, o cátion vem antes: LiBr.
  function escrever(molecula) {
    const partes = molecula.getFragments();
    const cargaDe = (m) => Array.from({ length: m.getAllAtoms() }, (_, i) => m.getAtomCharge(i)).reduce((a, b) => a + b, 0);
    const formulaDe = (m) => m.getMolecularFormula().formula;
    const inteira = formulaDe(molecula);
    if (partes.length < 2 || /C(?![a-z])/.test(inteira)) return inteira;
    const grupos = new Map(); // fórmula de cada parte, com a carga e quantas vezes aparece
    for (const m of partes) {
      const f = formulaDe(m);
      const grupo = grupos.get(f) ?? { f, carga: cargaDe(m), n: 0 };
      grupo.n++;
      grupos.set(f, grupo);
    }
    return [...grupos.values()].sort((a, b) => b.carga - a.carga)
      .map(({ f, n }) => (n === 1 ? f : /^[A-Z][a-z]?$/.test(f) ? f + n : `(${f})${n}`)).join("");
  }

  function deEstrutura(smiles) {
    const molecula = mol(smiles);
    const carga = Array.from({ length: molecula.getAllAtoms() }, (_, i) => molecula.getAtomCharge(i)).reduce((a, b) => a + b, 0);
    let marcada = false;
    for (let i = 0; i < molecula.getAllAtoms(); i++) marcada ||= molecula.getAtomMass(i) > 0;
    if (marcada) throw new Error("Esta substância tem um isótopo marcado, que a equação não distingue. Escreva a fórmula comum.");
    const n = Math.abs(carga);
    const lida = Formulas.ler(escrever(molecula) + (carga ? `^${n > 1 ? n : ""}${carga > 0 ? "+" : "-"}` : ""));
    const usual = conhecidas.find((c) => composicao(c) === composicao(lida)
      && (!ESTRUTURAS[c.formula] || mol(ESTRUTURAS[c.formula]).getIDCode() === molecula.getIDCode()));
    return usual ?? lida;
  }

  // Um nome da lista ou uma fórmula, sem internet. Um texto que também é SMILES, como "CCO", só vale
  // como fórmula se ela for de um reagente comum, como "CO".
  function local(texto) {
    const t = texto.trim();
    if (Object.hasOwn(NOMES, Formulas.semAcento(t))) return Formulas.ler(t);
    let lida = null;
    try {
      lida = t ? Formulas.ler(t) : null;
    } catch { /* não é fórmula */ }
    if (!lida || lida.formula === "e") return null;
    return !Busca.ehSmiles(t) || conhecidas.some((c) => Formulas.mesma(c, lida)) ? lida : null;
  }

  // Devolve [{ especie, smiles, sistematico, fonte, nome }], uma por fórmula diferente.
  async function buscar(texto, opcoes) {
    const especie = local(texto);
    if (especie) return [{ especie, smiles: "", sistematico: "", fonte: "", nome: "" }];
    const { nome, fonte, estruturas } = await Busca.buscar(texto, opcoes);
    const achadas = [];
    for (const { smiles, sistematico } of estruturas) {
      const daVez = deEstrutura(smiles);
      if (!achadas.some((a) => Formulas.mesma(a.especie, daVez))) achadas.push({ especie: daVez, smiles, sistematico, fonte, nome });
    }
    return achadas;
  }

  return { buscar, deEstrutura, local };
})();

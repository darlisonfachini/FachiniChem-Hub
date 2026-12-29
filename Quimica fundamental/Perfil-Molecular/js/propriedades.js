// Calcula as propriedades da molécula a partir do MOL.
const Propriedades = (() => {
  const HALOGENIOS = ["F", "Cl", "Br", "I"];
  const ELEMENTOS = ["C", "Si", "N", "P", "H", "D", "T", "O", "S", ...HALOGENIOS];

  // Anéis mais ligações duplas, pela fórmula. Devolve null quando a conta não vale.
  function insaturacoes(molfile, OCL) {
    const mol = OCL.Molecule.fromMolfile(molfile);
    const carga = Array.from({ length: mol.getAllAtoms() }, (_, i) => mol.getAtomCharge(i)).reduce((a, b) => a + b, 0);
    const atomos = {};
    for (const [, elemento, numero] of mol.getMolecularFormula().formula.matchAll(/([A-Z][a-z]?)(\d*)/g)) {
      atomos[elemento] = Number(numero || 1);
    }
    if (carga !== 0 || !Object.keys(atomos).every((e) => ELEMENTOS.includes(e))) return null;
    const soma = (...elementos) => elementos.reduce((total, e) => total + (atomos[e] ?? 0), 0);
    // Si conta como C, P como N, D e T como H. O e S não entram.
    const n = (2 * soma("C", "Si") + 2 + soma("N", "P") - soma("H", "D", "T", ...HALOGENIOS)) / 2;
    return Number.isInteger(n) && n >= 0 ? n : null;
  }

  // Conta pela OpenChemLib, definidos ou não. O RDKit dá zero em anéis simétricos (inositol).
  function contarEstereocentros(molfile, OCL) {
    const mol = OCL.Molecule.fromMolfile(molfile);
    mol.ensureHelperArrays(OCL.Molecule.cHelperParities);
    return Array.from({ length: mol.getAllAtoms() }, (_, i) => mol.getAtomParity(i))
      .filter((paridade) => paridade !== OCL.Molecule.cAtomParityNone).length;
  }

  // Devolve null se o RDKit não ler o MOL.
  function calcular(molfile, bibliotecas) {
    return Leitura.comRDKit(bibliotecas, molfile, (mol) => {
      const d = JSON.parse(mol.get_descriptors());
      return {
        massaExata: d.exactmw,
        logP: d.CrippenClogP,
        tpsa: d.tpsa,
        doadores: d.lipinskiHBD,
        aceptores: d.lipinskiHBA,
        giraveis: d.NumRotatableBonds,
        aneis: d.NumRings,
        estereocentros: contarEstereocentros(molfile, bibliotecas.OCL),
        // A fórmula junta os fragmentos, então a conta só vale para uma molécula só.
        insaturacoes: mol.get_smiles().includes(".") ? null : insaturacoes(molfile, bibliotecas.OCL),
      };
    });
  }

  return { calcular };
})();

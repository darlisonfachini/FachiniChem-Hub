// Transforma a molécula na entrada da rede. O mesmo arquivo serve ao treino e à página.
const Grafo = (() => {
  // Só átomos pesados; os H, escritos ou não, entram em nH. `indice` é -1 nos H.
  // A OpenChemLib pode levar os H escritos para o fim da `mol`: `indice` vale para a ordem depois da chamada.
  function de(mol, OCL) {
    mol.ensureHelperArrays(OCL.Molecule.cHelperRings);
    const atomos = [];
    const indice = [];
    for (let i = 0; i < mol.getAllAtoms(); i++) {
      const z = mol.getAtomicNo(i);
      indice.push(z === 1 ? -1 : atomos.length);
      if (z === 1) continue;
      atomos.push([z, mol.getAllHydrogens(i), mol.getAtomCharge(i), mol.isAromaticAtom(i) ? 1 : 0,
        Math.min(mol.getAtomRingSize(i), 8)]);
    }
    const ligacoes = [];
    for (let b = 0; b < mol.getAllBonds(); b++) {
      const [u, v] = [indice[mol.getBondAtom(0, b)], indice[mol.getBondAtom(1, b)]];
      if (u < 0 || v < 0) continue;
      // Ligação de coordenação a metal tem ordem 0.
      const tipo = mol.isAromaticBond(b) ? 4 : Math.min(mol.getBondOrder(b), 3);
      ligacoes.push([u, v, tipo, mol.isRingBond(b) ? 1 : 0]);
    }
    return { atomos, ligacoes, indice };
  }

  return { de };
})();

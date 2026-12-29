// Monta os isômeros de posição de uma estrutura e classifica as candidatas.
const Isomeros = (() => {
  const MAXIMO = 40;
  const EMPATE = 3; // diferença de nota abaixo da qual não dá para escolher

  const vizinhos = (mol, i) => Array.from({ length: mol.getAllConnAtoms(i) }, (_, k) =>
    ({ atomo: mol.getConnAtom(i, k), ligacao: mol.getConnBond(i, k) }));

  // Ligações de `inicio` a cada átomo, passando só pelas ligações aceitas.
  function distancias(mol, inicio, aceita = () => true) {
    const d = new Map([[inicio, 0]]);
    for (const a of d.keys()) {
      for (const { atomo, ligacao } of vizinhos(mol, a)) {
        if (!d.has(atomo) && aceita(ligacao, atomo)) d.set(atomo, d.get(a) + 1);
      }
    }
    return d;
  }

  const codigo = (mol) => {
    const plana = mol.getCompactCopy();
    plana.stripStereoInformation();
    return plana.getIDCode();
  };

  // Para onde pode ir o grupo de x, hoje preso em a: o sistema de anéis de a e o carbono vizinho na cadeia.
  function destinos(mol, a, x, grupo) {
    const anel = distancias(mol, a, (ligacao) => mol.isRingBond(ligacao));
    const lista = new Set([...anel.keys(), ...vizinhos(mol, a).map((v) => v.atomo)]);
    return [...lista].filter((v) => {
      const z = mol.getAtomicNo(v);
      // Na cadeia só vale o carbono.
      return v !== a && v !== x && !grupo.has(v) && mol.getImplicitHydrogens(v) > 0 && (z === 6 || (z === 7 && anel.has(v)));
    });
  }

  // Devolve { lista: [smiles], cortada }, os de mudança mais curta primeiro.
  function deposicao(smiles) {
    const vazio = { lista: [], cortada: false };
    if (!Busca.ehSmiles(smiles.trim())) return vazio;
    const base = OCL.Molecule.fromSmiles(smiles.trim());
    base.removeExplicitHydrogens();
    base.stripStereoInformation();
    base.ensureHelperArrays(OCL.Molecule.cHelperRings);
    if (base.getFragmentNumbers([], false, false) > 1) return vazio;
    const formula = base.getMolecularFormula().formula;

    const mudancas = [];
    for (let b = 0; b < base.getAllBonds(); b++) {
      if (base.getBondOrder(b) !== 1 || base.isRingBond(b) || base.isAromaticBond(b)) continue;
      const pontas = [base.getBondAtom(0, b), base.getBondAtom(1, b)];
      for (const [a, x] of [pontas, [...pontas].reverse()]) {
        // Sai de um carbono ou do N de um anel aromático. O OH, OR ou N de uma carbonila fica: sem ele, o ácido viraria aldeído.
        const z = base.getAtomicNo(a);
        if (z !== 6 && !(z === 7 && base.isAromaticAtom(a))) continue;
        if (base.getAtomicNo(x) !== 6 && vizinhos(base, a).some((v) => base.getAtomicNo(v.atomo) === 8 && base.getBondOrder(v.ligacao) === 2)) continue;
        const grupo = distancias(base, x, (ligacao) => ligacao !== b);
        const d = distancias(base, a);
        for (const v of destinos(base, a, x, grupo)) mudancas.push({ b, x, v, longe: d.get(v) });
      }
    }
    mudancas.sort((p, q) => p.longe - q.longe);

    const vistos = new Set([codigo(base)]), lista = [];
    for (const { b, x, v } of mudancas) {
      const nova = base.getCompactCopy();
      nova.setBondAtom(0, b, v);
      nova.setBondAtom(1, b, x);
      const texto = nova.toSmiles();
      const lida = OCL.Molecule.fromSmiles(texto);
      const chave = codigo(lida);
      if (vistos.has(chave) || lida.getMolecularFormula().formula !== formula) continue;
      vistos.add(chave);
      if (lista.length === MAXIMO) return { lista, cortada: true };
      lista.push(texto);
    }
    return { lista, cortada: false };
  }

  // `comparacoes`: saídas de Veredito.comparar sem motivo.
  function classificar(comparacoes) {
    const ordem = [...comparacoes].sort((a, b) => a.nota - b.nota);
    return ordem.map((c, k) => ({ ...c, posicao: k + 1, empate: k > 0 && c.nota - ordem[0].nota < EMPATE }));
  }

  return { deposicao, classificar };
})();

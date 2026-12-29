// Lista os estereoisômeros que cabem numa estrutura com centros ou duplas por definir.
const Isomeros = (() => {
  const MAX_CANDIDATOS = 64; // antes de retirar as combinações impossíveis
  const ligacoesDe = (mol) => Array.from({ length: mol.getAllBonds() }, (_, i) => i);

  function ler(smiles) {
    const mol = Validacao.ler(smiles);
    mol.ensureHelperArrays(OCL.Molecule.cHelperCIP);
    return mol;
  }

  function indefinidos(mol) {
    const { cAtomParityUnknown, cBondParityUnknown } = OCL.Molecule;
    return {
      centros: Validacao.centrosDe(mol).filter((i) => mol.getAtomParity(i) === cAtomParityUnknown),
      duplas: ligacoesDe(mol).filter((i) => mol.getBondParity(i) === cBondParityUnknown),
    };
  }

  // Copia a molécula com outras paridades. `centros` e `duplas` são listas [índice, 1 ou 2].
  function comParidades(mol, centros, duplas) {
    const copia = mol.getCompactCopy();
    copia.ensureHelperArrays(OCL.Molecule.cHelperParities);
    for (const [i, paridade] of centros) copia.setAtomParity(i, paridade, false);
    for (const [i, paridade] of duplas) copia.setBondParity(i, paridade, false);
    copia.setParitiesValid(0);
    return copia.toIsomericSmiles();
  }

  // O espelho troca todos os centros e mantém as duplas.
  function espelhar(smiles) {
    const mol = ler(smiles);
    const definidos = Validacao.centrosDe(mol).filter((i) => [1, 2].includes(mol.getAtomParity(i)));
    return comParidades(mol, definidos.map((i) => [i, 3 - mol.getAtomParity(i)]), []);
  }

  const codigo = (smiles) => ler(smiles).getIDCode();

  // Definir uns centros pode criar outros, como o C3 do pentano-2,3,4-triol. Por isso repete.
  function completar(smiles) {
    const mol = ler(smiles);
    const { centros, duplas } = indefinidos(mol);
    const total = centros.length + duplas.length;
    if (total === 0) return [smiles];
    if (total > 8) throw new Validacao.MoleculaRecusada("isomeros-demais");
    const lista = [];
    for (let k = 0; k < 2 ** total; k++) {
      const paridade = (posicao) => ((k >> posicao) & 1) + 1;
      const novo = comParidades(
        mol,
        centros.map((i, p) => [i, paridade(p)]),
        duplas.map((i, p) => [i, paridade(centros.length + p)])
      );
      const restantes = indefinidos(ler(novo));
      if (restantes.centros.length + restantes.duplas.length < total) lista.push(...completar(novo));
    }
    return lista;
  }

  // "R,S" ou "E": centros e duplas na ordem alfabética, sem dizer a que átomo pertencem.
  // O desenho mostra a letra ao lado de cada átomo.
  function descrever(mol) {
    const { cAtomCIPParityRorM, cAtomCIPParitySorP, cBondCIPParityEorP, cBondCIPParityZorM } = OCL.Molecule;
    const letra = (valor, um, dois, [a, b]) => (valor === um ? a : valor === dois ? b : "");
    return [
      ...Validacao.centrosDe(mol).map((i) => letra(mol.getAtomCIPParity(i), cAtomCIPParityRorM, cAtomCIPParitySorP, "RS")),
      ...ligacoesDe(mol).map((i) => letra(mol.getBondCIPParity(i), cBondCIPParityEorP, cBondCIPParityZorM, "EZ")),
    ].filter(Boolean).sort().join(",");
  }

  // Devolve [{ smiles, descricao, igualAoEspelho, par }]. `par` indica que a opção vale
  // também para o enantiômero, que tem o mesmo ³J e não aparece na lista.
  async function listar(smiles, { cancelado = () => false } = {}) {
    const mol = ler(smiles);
    Validacao.conferirModelo(mol);
    const jaDefinidos = Validacao.centrosDe(mol).some((i) => [1, 2].includes(mol.getAtomParity(i)));
    const unicos = new Map();
    for (const opcao of completar(smiles)) {
      const [direto, inverso] = [codigo(opcao), codigo(espelhar(opcao))];
      const chave = [direto, inverso].sort().join(" ");
      if (!unicos.has(chave)) unicos.set(chave, { smiles: opcao, igualAoEspelho: direto === inverso });
    }
    let opcoes = [...unicos.values()];
    if (opcoes.length > MAX_CANDIDATOS) throw new Validacao.MoleculaRecusada("isomeros-demais");
    // Só anéis podem ter combinações impossíveis.
    if (opcoes.length > 1 && mol.getRingSet().getSize() > 0) {
      const possiveis = [];
      for (const opcao of opcoes) {
        if (cancelado()) return [];
        if (Conformeros.podeMontar(opcao.smiles)) possiveis.push(opcao);
        await Conformeros.pausa();
      }
      opcoes = possiveis;
    }
    if (opcoes.length === 0) throw new Validacao.MoleculaRecusada("montagem");
    if (opcoes.length > Validacao.MAX_ISOMEROS) throw new Validacao.MoleculaRecusada("isomeros-demais");
    return opcoes.map((o) => ({
      ...o,
      descricao: descrever(ler(o.smiles)),
      par: !o.igualAoEspelho && !jaDefinidos,
    }));
  }

  return { listar };
})();

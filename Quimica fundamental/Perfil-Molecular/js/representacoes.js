// Gera todas as representações a partir do MOL, a forma única da molécula na página.
const Representacoes = (() => {
  // Devolve null se o desenho não for uma molécula possível (carbono com cinco ligações, por exemplo).
  function gerar(molfile, bibliotecas) {
    const { RDKit, OCL } = bibliotecas;
    return Leitura.comRDKit(bibliotecas, molfile, (mol) => {
      const inchi = mol.get_inchi();
      const { formula } = OCL.Molecule.fromMolfile(molfile).getMolecularFormula();
      return {
        smiles: mol.get_smiles(),
        inchi,
        inchikey: inchi ? RDKit.get_inchikey_for_inchi(inchi) : "",
        mol: molfile,
        svg: mol.get_svg(600, 450),
        formula,
        massa: JSON.parse(mol.get_descriptors()).amw,
      };
    });
  }

  return { gerar };
})();

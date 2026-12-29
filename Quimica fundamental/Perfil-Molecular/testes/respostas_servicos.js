// Respostas reais dos serviços, conferidas em 27/12/2026, só com os campos que a página usa.
(() => {
  const opsin = (nome) => `https://www.ebi.ac.uk/opsin/ws/${nome}.json`;
  const pubchem = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound";
  const porNome = (nome) => `${pubchem}/name/${nome}/property/SMILES/JSON`;
  const porChave = (chave) => `${pubchem}/inchikey/${chave}/property/SMILES,IUPACName,Title/JSON`;
  const casDe = (cid) => `https://pubchem.ncbi.nlm.nih.gov/rest/pug_view/data/compound/${cid}/JSON?heading=CAS`;
  // A ficha do PubChem, com um item por fonte: { número: quantas fontes o citam }.
  const fichaDeCas = (citacoes) => ({
    Record: {
      Section: [{ Section: [{ Section: [{
        TOCHeading: "CAS",
        Information: Object.entries(citacoes).flatMap(([cas, n]) =>
          Array.from({ length: n }, () => ({ Value: { StringWithMarkup: [{ String: cas }] } }))
        ),
      }] }] }],
    },
  });
  const propriedades = (...lista) => ({ PropertyTable: { Properties: lista } });
  const naoAchou = (detalhe) => ({
    status: 404,
    corpo: { Fault: { Code: "PUGREST.NotFound", Message: "No CID found", Details: [detalhe] } },
  });
  const ok = (corpo) => ({ status: 200, corpo });

  window.RESPOSTAS = {
    opsin,
    porNome,
    porChave,
    casDe,
    fichaDeCas,
    propriedades,
    ok,
    semNome: naoAchou("No CID found that matches the given name"),
    semChave: naoAchou("No CID found that matches the given InChI key"),
    opsinNaoEntende: {
      status: 404,
      corpo: { status: "FAILURE", message: "xyzzyqwerty was uninterpretable" },
    },
    ocupado: {
      status: 503,
      corpo: { Fault: { Code: "PUGREST.ServerBusy", Message: "Too many requests or server too busy" } },
    },
    opsinPropanol: ok({
      status: "SUCCESS",
      message: "",
      smiles: "CC(C)O",
      stdinchi: "InChI=1S/C3H8O/c1-3(2)4/h3-4H,1-2H3",
      stdinchikey: "KFZMGEQAYNKOFK-UHFFFAOYSA-N",
    }),
    etanol: ok(propriedades({ CID: 702, SMILES: "CCO" })),
    mentol: ok(propriedades({ CID: 1254, SMILES: "CC1CCC(C(C1)O)C(C)C" })),
    // "(-)-menthol": o OPSIN avisa que não usou o (-).
    opsinMenos: ok({
      status: "WARNING",
      message:
        "STEREOCHEMISTRY_IGNORED: Optical rotation cannot be algorithmically used to assign stereochemistry. This term was ignored: (-)-",
      smiles: "C1(CC(C(CC1)C(C)C)O)C",
    }),
    mentolMenos: ok(propriedades({ CID: 16666, SMILES: "C[C@@H]1CC[C@H]([C@@H](C1)O)C(C)C" })),
    chaves: {
      "RYYVLZVUVIJVGH-UHFFFAOYSA-N": ok(
        propriedades({ CID: 2519, SMILES: "CN1C=NC2=C1C(=O)N(C(=O)N2C)C", IUPACName: "1,3,7-trimethylpurine-2,6-dione", Title: "Caffeine" })
      ),
      "NOOLISFMXDJSKH-KXUCPTDWSA-N": ok(
        propriedades({
          CID: 16666,
          SMILES: "C[C@@H]1CC[C@H]([C@@H](C1)O)C(C)C",
          IUPACName: "(1R,2S,5R)-5-methyl-2-propan-2-ylcyclohexan-1-ol",
          Title: "(-)-Menthol",
        })
      ),
      "OWBTYPJTUOEWEK-UHFFFAOYSA-N": ok(
        propriedades({ CID: 262, SMILES: "CC(C(C)O)O", IUPACName: "butane-2,3-diol", Title: "2,3-Butanediol" })
      ),
    },
  };
})();

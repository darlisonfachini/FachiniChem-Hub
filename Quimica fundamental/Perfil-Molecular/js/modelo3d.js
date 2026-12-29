// Monta um modelo 3D da molécula: a OpenChemLib gera alguns confôrmeros, o MMFF94 os otimiza,
// e fica o de menor energia. Os átomos saem na ordem da OpenChemLib, que é a do MOL recebido
// (com os H que faltam no fim), a não ser que o MOL tenha H escritos entre os outros átomos.
const Modelo3D = (() => {
  const SEMENTE = 42; // a mesma entrada dá sempre o mesmo modelo
  const TENTATIVAS = 10; // confôrmeros experimentados
  const TENTATIVAS_NA_GRANDE = 4; // cada um leva quase meio segundo numa molécula grande
  const MOLECULA_MEDIA = 50; // átomos, contando os H
  const MAX_ATOMOS = 100; // contando os H
  const COBERTOS = [1, 6, 7, 8, 9, 14, 15, 16, 17, 35, 53]; // H C N O F Si P S Cl Br I
  const MENSAGENS = {
    varias: "O modelo 3D vale para uma molécula só. Esta estrutura tem mais de uma, ou é um sal.",
    atomo: "Esta molécula tem um átomo que o campo de força MMFF94 não cobre, como boro ou um metal.",
    grande: `Molécula grande demais para o modelo 3D. O limite é de ${MAX_ATOMOS} átomos, contando os H.`,
    montagem: "Não foi possível montar em 3D esta estrutura. Ela pode ser tensa demais para existir.",
  };

  const numeros = (quantos) => Array.from({ length: quantos }, (_, i) => i);

  // O que o RDKit entende de um MOL.
  const ficha = (molfile, bibliotecas) =>
    Leitura.comRDKit(bibliotecas, molfile, (mol) => {
      const inchi = mol.get_inchi();
      const { CIP_atoms, CIP_bonds } = JSON.parse(mol.get_stereo_tags());
      const camadas = inchi.match(/\/[bt][^/]*/g) ?? [];
      return {
        chave: bibliotecas.RDKit.get_inchikey_for_inchi(inchi),
        esqueleto: inchi.replace(/\/[btms][^/]*/g, ""),
        definidos: camadas.join().match(/[+-](?=[,;/]|$)/g)?.length ?? 0, // centros e duplas com configuração
        // Ex.: "[1,\"(S)\"]". "(?)" é o que não está definido.
        letras: [...CIP_atoms, ...CIP_bonds].map((item) => JSON.stringify(item)).filter((item) => !item.includes("(?)")),
      };
    });

  // Confere se os centros e as duplas definidos na entrada continuam iguais no modelo.
  function mantemODefinido(entrada, molfile, { OCL }) {
    const modelo = OCL.Molecule.fromMolfile(molfile);
    modelo.ensureHelperArrays(OCL.Molecule.cHelperCIP);
    const definida = (paridade) => paridade === 1 || paridade === 2;
    const centros = numeros(entrada.getAllAtoms()).every(
      (i) => !definida(entrada.getAtomParity(i)) || modelo.getAtomParity(i) === entrada.getAtomParity(i)
    );
    return centros && numeros(entrada.getAllBonds()).every((i) => {
      if (entrada.getBondOrder(i) !== 2 || !definida(entrada.getBondParity(i))) return true;
      const mesma = modelo.getBond(entrada.getBondAtom(0, i), entrada.getBondAtom(1, i));
      return modelo.getBondParity(mesma) === entrada.getBondParity(i);
    });
  }

  // O modelo tem de ter a InChIKey da entrada. A exceção é quando ele define mais do que ela:
  // um isômero do que ficou livre, ou o que só o 3D mostra (cabeças de ponte, C=N-H). Aí o que
  // a entrada define tem de continuar igual.
  function ehAMesma(esperada, entrada, mol3d, bibliotecas) {
    const modelo = ficha(mol3d, bibliotecas);
    if (modelo?.chave === esperada.chave) return true;
    return (
      modelo?.esqueleto === esperada.esqueleto &&
      modelo.definidos > esperada.definidos &&
      esperada.letras.every((letra) => modelo.letras.includes(letra)) &&
      mantemODefinido(entrada, mol3d, bibliotecas)
    );
  }

  // Experimenta alguns confôrmeros e devolve o de menor energia que é a molécula pedida.
  // `entrada` é a molécula lida do MOL, e `comH` a mesma com todos os H.
  // É um gerador, que para antes de cada confôrmero: quem chama decide se cede a vez à página.
  function* otimizar(absoluto, entrada, comH, bibliotecas, { tentativas, bastaUm }) {
    const { OCL } = bibliotecas;
    const esperada = ficha(absoluto, bibliotecas);
    const gerador = new OCL.ConformerGenerator(SEMENTE);
    if (!gerador.initializeConformers(comH)) return { motivo: "montagem" };
    let melhor = null;
    for (let tentativa = 0; tentativa < tentativas && !(bastaUm && melhor); tentativa++) {
      yield;
      const conformero = gerador.getNextConformerAsMolecule();
      if (!conformero) break;
      let campo;
      try {
        campo = new OCL.ForceFieldMMFF94(conformero, "MMFF94");
      } catch (erro) {
        console.info("MMFF94:", erro.message); // a biblioteca não reconheceu o tipo de algum átomo
        return { motivo: "atomo" };
      }
      campo.minimise({ maxIts: 10000 });
      const energia = campo.getTotalEnergy();
      if (melhor && energia >= melhor.energia) continue;
      conformero.setName("");
      const mol = Leitura.marcarAbsoluta(conformero.toMolfile());
      if (ehAMesma(esperada, entrada, mol, bibliotecas)) melhor = { energia, conformero, mol };
    }
    return melhor ?? { motivo: "montagem" };
  }

  // Lê o MOL, recusa o que o modelo não cobre e monta a molécula.
  function* montar(molfile, bibliotecas, opcoes) {
    const { OCL } = bibliotecas;
    // Sem a marca de absoluta, a OpenChemLib poderia montar o enantiômero.
    const absoluto = Leitura.marcarAbsoluta(molfile);
    const entrada = OCL.Molecule.fromMolfile(absoluto);
    entrada.ensureHelperArrays(OCL.Molecule.cHelperCIP);
    if (entrada.getFragments().length > 1) return { motivo: "varias" };
    const comH = OCL.Molecule.fromMolfile(absoluto);
    comH.addImplicitHydrogens();
    const total = comH.getAllAtoms();
    if (numeros(total).some((i) => !COBERTOS.includes(comH.getAtomicNo(i)))) return { motivo: "atomo" };
    if (total > MAX_ATOMOS) return { motivo: "grande" };
    const tentativas = total > MOLECULA_MEDIA ? TENTATIVAS_NA_GRANDE : TENTATIVAS;
    return { entrada, ...(yield* otimizar(absoluto, entrada, comH, bibliotecas, { tentativas, ...opcoes })) };
  }

  // Num anel com ponte, a OpenChemLib marca como livres cabeças de ponte que só existem de um jeito.
  function soUmIsomero(molfile, bibliotecas) {
    if (!Estereo.temPonte(molfile, bibliotecas)) return false;
    try {
      return Estereo.listar(molfile, bibliotecas).length === 1;
    } catch (erro) {
      if (erro instanceof Estereo.ErroDeEstereo) return false;
      throw erro;
    }
  }

  // Devolve { atomos, ligacoes, xyz, mol, indefinida } ou { motivo }.
  // Cede a vez ao navegador entre os confôrmeros; se `cancelado()`, para e devolve null.
  async function gerar(molfile, bibliotecas, cancelado = () => false) {
    const passos = montar(molfile, bibliotecas);
    let passo = passos.next();
    while (!passo.done) {
      await new Promise((continuar) => setTimeout(continuar));
      if (cancelado()) return null;
      passo = passos.next();
    }
    const { motivo, entrada, conformero, mol } = passo.value;
    if (motivo) return { motivo };
    const { centros, duplas } = Estereo.indefinidos(entrada, bibliotecas.OCL);
    const atomos = numeros(conformero.getAllAtoms());
    return {
      atomos: atomos.map((i) => (conformero.getAtomicNo(i) === 1 ? "H" : conformero.getAtomLabel(i))),
      ligacoes: numeros(conformero.getAllBonds()).map((i) => [
        conformero.getBondAtom(0, i),
        conformero.getBondAtom(1, i),
        conformero.getBondOrder(i),
      ]),
      xyz: atomos.map((i) => [conformero.getAtomX(i), conformero.getAtomY(i), conformero.getAtomZ(i)]),
      mol,
      indefinida: centros.length + duplas.length > 0 && !soUmIsomero(molfile, bibliotecas),
    };
  }

  // Basta um confôrmero certo; o que não sai em poucas tentativas é dado como impossível.
  function podeMontar(molfile, bibliotecas) {
    const passos = montar(molfile, bibliotecas, { tentativas: TENTATIVAS_NA_GRANDE, bastaUm: true });
    let passo = passos.next();
    while (!passo.done) passo = passos.next();
    return !passo.value.motivo;
  }

  return { gerar, podeMontar, MENSAGENS };
})();

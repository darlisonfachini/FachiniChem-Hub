// Decide se o modelo cobre a molécula, antes de gastar tempo com o cálculo.
const Validacao = (() => {
  const MAX_ATOMOS_PESADOS = 30;
  const MAX_GIRAVEIS = 8;
  const MAX_ANEL = 7; // a biblioteca só lista anéis até este tamanho
  const MAX_ISOMEROS = 16;
  const COBERTOS = ["H", "C", "N", "O", "F", "Si", "P", "S", "Cl", "Br", "I"];

  const MENSAGENS = {
    invalido: "Não foi possível ler este SMILES. Confira parênteses, números de anel e maiúsculas.",
    varias: "Este nome ou SMILES tem mais de uma molécula, ou é um sal. Escreva só uma molécula neutra.",
    carga: "O modelo não vale para íons: as energias são de fase gasosa, sem solvente. Escreva a forma neutra.",
    radical: "Este SMILES tem um radical. Confira se falta algum H entre colchetes.",
    isotopo: "Deutério e trítio não entram: a página calcula só o acoplamento entre ¹H. Escreva H comum.",
    atomo: "Esta molécula tem um átomo que o campo de força MMFF94 não cobre.",
    tamanho:
      `Molécula grande demais para calcular no navegador. O limite é de ${MAX_ATOMOS_PESADOS} átomos além dos H ` +
      `e ${MAX_GIRAVEIS} ligações giráveis.`,
    "sem-par":
      "Esta molécula não tem um par H-C-C-H entre carbonos sp³, então não há ³J a calcular com esta equação.",
    estereo:
      "Falta definir a estereoquímica, e isômeros diferentes têm ³J diferentes. " +
      "Use @ ou @@ nos centros (como em C[C@H](O)...) e / ou \\ nas ligações duplas (como em C/C=C/C).",
    // Avisos: a molécula é calculada mesmo assim.
    aleno: "Alenos (C=C=C) ainda não são calculados: a quiralidade deles é axial, e esta página não a trata.",
    montagem:
      "Não foi possível montar em 3D o isômero escrito. Ele pode ser tenso demais; confira os @ e @@ do SMILES.",
    carregando: "A página ainda está carregando a biblioteca de química. Tente de novo em alguns segundos.",
    centro:
      "A estereoquímica não foi definida. O cálculo usou um dos enantiômeros; o outro tem o mesmo ³J.",
    "anel-de-3":
      "Em anéis de três átomos, os ângulos são muito diferentes dos usuais, e esta equação de Karplus é pouco confiável.",
    "anel-grande": `Anel com mais de ${MAX_ANEL} átomos: pode faltar algum confôrmero.`,
    busca:
      "Esta molécula tem combinações demais para testar todas. O cálculo usou uma amostra delas, e pode faltar algum confôrmero.",
  };

  // Motivo ligado à escolha do isômero.
  Object.assign(MENSAGENS, {
    "isomeros-demais":
      `Esta estrutura tem mais de ${MAX_ISOMEROS} estereoisômeros possíveis. Escreva um nome ou SMILES que defina os centros.`,
  });

  class MoleculaRecusada extends Error {
    constructor(motivo) {
      super(MENSAGENS[motivo]);
      this.motivo = motivo;
    }
  }

  function ler(smiles) {
    if (!window.OCL) throw new MoleculaRecusada("carregando");
    // Depois de um espaço, a biblioteca ignoraria o resto sem avisar.
    if (/\s/.test(smiles)) throw new MoleculaRecusada("invalido");
    try {
      const mol = OCL.Molecule.fromSmiles(smiles);
      mol.ensureHelperArrays(OCL.Molecule.cHelperParities);
      // isFragment: tem curinga (*) ou outra sintaxe de busca, então não é uma molécula.
      if (mol.getAllAtoms() > 0 && !mol.isFragment()) return mol;
    } catch (erro) {
      console.info("SMILES recusado pela biblioteca:", erro.message);
    }
    throw new MoleculaRecusada("invalido");
  }

  function listarAneis(mol) {
    const conjunto = mol.getRingSet();
    return Array.from({ length: conjunto.getSize() }, (_, i) => [...conjunto.getRingAtoms(i)]);
  }

  // Num biciclo com ponte (norbornano), as duas cabeças de ponte só podem ter uma
  // configuração relativa. Por isso contam como um centro só. São cabeças de ponte os dois
  // extremos do trecho comum a dois anéis, se esse trecho tiver mais de dois átomos.
  function saoCabecasDePonte(mol, aneis, a, b) {
    const ligados = (i, j) => mol.getBond(i, j) !== -1;
    if (ligados(a, b)) return false; // anéis fundidos: podem ser cis ou trans
    return aneis.some((x, i) =>
      aneis.slice(i + 1).some((y) => {
        const comum = x.filter((c) => y.includes(c));
        const extremo = (c) => comum.includes(c) && x.some((v) => !comum.includes(v) && ligados(c, v));
        return comum.length > 2 && extremo(a) && extremo(b);
      })
    );
  }

  // Átomos que podem ser centros estereogênicos. Ficam de fora os que têm duas ligações
  // duplas (N=C=N) e o N de amina: ele inverte ou, numa ponte (quinuclidina), tem a posição
  // fixada pelo anel, assim como a outra cabeça da mesma ponte, enquanto não for definida.
  function centrosDe(mol) {
    const { cAtomParityNone, cAtomParityUnknown } = OCL.Molecule;
    const aneis = listarAneis(mol);
    const atomos = Array.from({ length: mol.getAllAtoms() }, (_, i) => i);
    const ehAmina = (i) => mol.getAtomicNo(i) === 7 && mol.getAtomCharge(i) === 0;
    const aminas = atomos.filter((i) => ehAmina(i) && mol.isRingAtom(i));
    return atomos.filter(
      (i) =>
        mol.getAtomParity(i) !== cAtomParityNone &&
        mol.getAtomPi(i) < 2 &&
        !ehAmina(i) &&
        !(mol.getAtomParity(i) === cAtomParityUnknown && aminas.some((n) => saoCabecasDePonte(mol, aneis, i, n)))
    );
  }

  // Devolve a lista de avisos de estereoquímica, ou recusa a molécula.
  function conferirEstereo(mol, aneis) {
    const { cAtomParityUnknown, cBondParityUnknown } = OCL.Molecule;
    for (let i = 0; i < mol.getAllBonds(); i++) {
      if (mol.getBondParity(i) === cBondParityUnknown) throw new MoleculaRecusada("estereo");
    }
    const centros = centrosDe(mol);
    const indefinidos = centros.filter((i) => mol.getAtomParity(i) === cAtomParityUnknown);
    if (indefinidos.length === 0) return [];
    const independentes = indefinidos.filter(
      (b, i) => !indefinidos.slice(0, i).some((a) => saoCabecasDePonte(mol, aneis, a, b))
    );
    // Com outro centro na molécula, trocar um deles dá um diastereômero, com outro ³J.
    const definidos = centros.length - indefinidos.length;
    if (independentes.length > 1 || definidos > 0) throw new MoleculaRecusada("estereo");
    return ["centro"];
  }

  // Carbono sp3 com pelo menos um H.
  function temHidrogenioSp3(mol, atomo) {
    return mol.getAtomicNo(atomo) === 6 && mol.getAtomPi(atomo) === 0 &&
      !mol.isAromaticAtom(atomo) && mol.getAllHydrogens(atomo) > 0;
  }

  // Recusa o que o modelo não cobre, sem olhar a estereoquímica.
  function conferirModelo(mol) {
    const atomos = Array.from({ length: mol.getAllAtoms() }, (_, i) => i);
    const ligacoes = Array.from({ length: mol.getAllBonds() }, (_, i) => [mol.getBondAtom(0, i), mol.getBondAtom(1, i)]);
    const recusarSe = (condicao, motivo) => {
      if (condicao) throw new MoleculaRecusada(motivo);
    };

    recusarSe(mol.getFragments().length > 1, "varias");
    // Cargas opostas em átomos vizinhos (nitro) são só um modo de escrever a molécula neutra.
    const carga = (i) => mol.getAtomCharge(i);
    const compensada = (i) => ligacoes.some(([a, b]) => (a === i || b === i) && carga(a) + carga(b) === 0);
    recusarSe(atomos.some((i) => carga(i) !== 0 && !compensada(i)), "carga");
    recusarSe(atomos.some((i) => mol.getAtomRadical(i) !== 0), "radical");
    recusarSe(atomos.some((i) => !COBERTOS.includes(mol.getAtomLabel(i))), "atomo");
    recusarSe(atomos.some((i) => mol.getAtomicNo(i) === 1 && mol.getAtomMass(i) > 1), "isotopo");
    const pesados = atomos.filter((i) => mol.getAtomicNo(i) > 1);
    recusarSe(pesados.length > MAX_ATOMOS_PESADOS || mol.getRotatableBondCount() > MAX_GIRAVEIS, "tamanho");
    recusarSe(!ligacoes.some((par) => par.every((i) => temHidrogenioSp3(mol, i))), "sem-par");

    const duplasDe = (i) => ligacoes.filter(([a, b], k) => mol.getBondOrder(k) === 2 && (a === i || b === i));
    const ehCarbono = (i) => mol.getAtomicNo(i) === 6;
    recusarSe(atomos.some((i) => duplasDe(i).length === 2 && duplasDe(i).flat().every(ehCarbono)), "aleno");
  }

  // Devolve os códigos dos avisos, ou lança MoleculaRecusada.
  function validar(smiles) {
    const mol = ler(smiles);
    conferirModelo(mol);
    const aneis = listarAneis(mol);
    const atomos = Array.from({ length: mol.getAllAtoms() }, (_, i) => i);
    return [
      ...conferirEstereo(mol, aneis),
      ...(aneis.some((anel) => anel.length === 3) ? ["anel-de-3"] : []),
      ...(atomos.some((i) => mol.isRingAtom(i) && !aneis.some((anel) => anel.includes(i))) ? ["anel-grande"] : []),
    ];
  }

  return { validar, conferirModelo, centrosDe, ler, MoleculaRecusada, MENSAGENS, MAX_ISOMEROS };
})();

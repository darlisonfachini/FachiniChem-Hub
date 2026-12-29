// Descobre em que formato a molécula foi escrita e a transforma em MOL com coordenadas 2D.
// O MOL é a forma única que o resto da página usa.
const Leitura = (() => {
  const MENSAGENS = {
    vazio: "Escreva, cole ou desenhe uma molécula.",
    smiles: "Não foi possível ler este SMILES. Confira parênteses, números de anel, maiúsculas e o número de ligações de cada átomo.",
    inchi: "Não foi possível ler este InChI. Confira se ele foi copiado inteiro, desde InChI= até o fim.",
    "inchi-detalhe":
      "Este InChI tem um detalhe que a página ainda não consegue reproduzir com segurança, como deutério ou muitas ligações duplas E/Z. Use o SMILES ou o arquivo MOL.",
    mol: "Não foi possível ler este arquivo MOL. Ele pode estar incompleto ou ter um átomo com ligações demais.",
    inchikey: "Isto é uma InChIKey.", // não contém a estrutura: a tela oferece a busca
    nome: "Isto parece um nome.",
    cas: "Isto é um número CAS.",
    "cas-invalido": "Este número CAS tem um erro: o último algarismo não confere com os outros. Confira se ele foi copiado certo.",
  };
  const NOMES_DOS_FORMATOS = { smiles: "SMILES", inchi: "InChI", inchikey: "InChIKey", mol: "arquivo MOL", nome: "nome", cas: "número CAS" };
  const MAX_DUPLAS = 6; // até 64 combinações E/Z a experimentar num InChI

  class ErroDeLeitura extends Error {
    constructor(motivo) {
      super(MENSAGENS[motivo]);
      this.motivo = motivo;
    }
  }

  // Lê com o RDKit, passa a molécula para `usar` e libera a memória dela no fim.
  function comRDKit({ RDKit }, texto, usar) {
    let mol = null;
    try {
      mol = RDKit.get_mol(texto);
    } catch {
      return null;
    }
    if (!mol) return null;
    try {
      return mol.is_valid?.() === false || mol.get_num_atoms() === 0 ? null : usar(mol);
    } finally {
      mol.delete();
    }
  }

  // O número CAS de um texto como "50-78-2" ou "CAS: 50-78-2", ou null. Aceita o travessão que
  // alguns PDFs põem no lugar do hífen.
  function numeroCas(texto) {
    const partes = texto.trim().match(/^(?:CAS\b[\s:.]*(?:RN|n[º°o.]*)?[\s:.]*)?(\d{2,7})[-‐‑–](\d{2})[-‐‑–](\d)$/i);
    return partes && partes.slice(1).join("-");
  }

  // O último algarismo confere os outros: cada um vezes sua posição, contada da direita.
  function casConfere(cas) {
    const algarismos = cas.replace(/-/g, "").split("").map(Number);
    const controle = algarismos.pop();
    return algarismos.reverse().reduce((soma, algarismo, i) => soma + algarismo * (i + 1), 0) % 10 === controle;
  }

  // Verdadeiro para um SMILES com erro: só tem símbolos de SMILES, ou sinais que não
  // aparecem em nomes.
  function pareceSmiles(texto) {
    const soSimbolos = /^(Cl|Br|[BCNOPSFI]|[bcnops]|\[[^\]]*\]?|[\d()=#.+\-%@/\\])+$/.test(texto);
    return (soSimbolos && /[A-Z\d]/.test(texto)) || /[=#@\\/]/.test(texto);
  }

  function detectar(texto, bibliotecas) {
    const limpo = texto.trim();
    if (!limpo) return "vazio";
    if (/^M {2}END/m.test(texto) || /V[23]000\s*$/m.test(texto)) return "mol";
    if (/^InChI=/i.test(limpo)) return "inchi";
    if (/^[A-Z]{14}-[A-Z]{10}-[A-Z]$/.test(limpo)) return "inchikey";
    if (numeroCas(limpo)) return "cas";
    if (!/\s/.test(limpo) && comRDKit(bibliotecas, limpo, () => true)) return "smiles";
    return pareceSmiles(limpo) ? "smiles" : "nome";
  }

  // Marca a estereoquímica desenhada como absoluta. Sem isto, o editor a trataria como racemato.
  function marcarAbsoluta(molfile) {
    const linhas = molfile.split("\n");
    if (/V2000/.test(linhas[3])) linhas[3] = `${linhas[3].slice(0, 12)}  1${linhas[3].slice(15)}`;
    return linhas.join("\n");
  }

  function paraMolfile(mol) {
    if (mol.has_coords() !== 2) mol.set_new_coords();
    return marcarAbsoluta(mol.get_molblock());
  }

  // --- InChI ---
  // A biblioteca acerta os centros R/S, mas deixa as duplas E/Z por definir e perde isótopos.
  // A página experimenta as combinações E/Z e só aceita a que gera de volta o mesmo InChI.
  function duplasIndefinidas(mol, OCL) {
    mol.ensureHelperArrays(OCL.Molecule.cHelperParities);
    return Array.from({ length: mol.getAllBonds() }, (_, i) => i)
      .filter((i) => mol.getBondParity(i) === OCL.Molecule.cBondParityUnknown);
  }

  function comDuplas(mol, OCL, duplas, combinacao) {
    const copia = mol.getCompactCopy();
    copia.ensureHelperArrays(OCL.Molecule.cHelperParities);
    duplas.forEach((ligacao, posicao) => copia.setBondParity(ligacao, ((combinacao >> posicao) & 1) + 1, false));
    copia.setParitiesValid(0);
    // O SMILES da OpenChemLib volta para ela mesma, que o entrega em MOL. O RDKit não serve
    // para lê-lo: em duplas com três substituintes, ele vê / e \ contraditórios.
    return OCL.Molecule.fromSmiles(copia.toIsomericSmiles()).toMolfile();
  }

  async function lerInchi(inchi, bibliotecas) {
    const { InChI, OCL } = bibliotecas;
    const { molecule } = await InChI.oclMoleculeFromInchi(inchi, OCL);
    if (!molecule || molecule.getAllAtoms() === 0) throw new ErroDeLeitura("inchi");
    // O InChI é conferido a partir do MOL: direto do SMILES, o RDKit às vezes omite o E/Z.
    const conferir = (texto) => {
      const molfile = comRDKit(bibliotecas, texto, paraMolfile);
      return molfile && comRDKit(bibliotecas, molfile, (mol) => mol.get_inchi()) === inchi ? molfile : null;
    };

    const smiles = molecule.toIsomericSmiles();
    const direto = conferir(smiles);
    if (direto) return direto;
    const semDuplas = OCL.Molecule.fromSmiles(smiles);
    const duplas = duplasIndefinidas(semDuplas, OCL);
    if (duplas.length > 0 && duplas.length <= MAX_DUPLAS) {
      for (let k = 0; k < 2 ** duplas.length; k++) {
        const achado = conferir(comDuplas(semDuplas, OCL, duplas, k));
        if (achado) return achado;
      }
    }
    // Este caminho guarda isótopos, mas perde a estereoquímica. A conferência decide se serve.
    const { molfile } = await InChI.molfileFromInchi(inchi);
    const porMolfile = conferir(molfile);
    if (porMolfile) return porMolfile;
    throw new ErroDeLeitura("inchi-detalhe");
  }

  // --- MOL e SDF ---
  // A linha com o número de átomos tem de ser a quarta. Ao colar, é comum perder ou ganhar
  // linhas vazias no começo.
  function alinharCabecalho(molfile) {
    const linhas = molfile.split("\n");
    const contagem = linhas.findIndex((linha) => /V[23]000\s*$/.test(linha));
    if (contagem < 0) return molfile;
    const cabecalho = ["", "", "", ...linhas.slice(0, contagem)].slice(-3);
    return [...cabecalho, ...linhas.slice(contagem)].join("\n");
  }

  // Um arquivo SDF junta várias moléculas separadas por $$$$. A página usa a primeira.
  function lerMol(texto, bibliotecas) {
    const partes = texto.replace(/\r\n?/g, "\n").split(/^\$\$\$\$.*$/m).filter((parte) => /\S/.test(parte));
    const primeira = alinharCabecalho(partes[0]);
    const molfile = comRDKit(bibliotecas, primeira, paraMolfile);
    if (!molfile) throw new ErroDeLeitura("mol");
    const aviso = partes.length > 1 ? `O arquivo tem ${partes.length} moléculas. Esta é a primeira.` : "";
    return { molfile, aviso };
  }

  // Devolve { formato, molfile, aviso } ou lança ErroDeLeitura.
  async function ler(texto, bibliotecas) {
    const formato = detectar(texto, bibliotecas);
    const limpo = texto.trim();
    if (formato === "mol") return { formato, ...lerMol(texto, bibliotecas) };
    if (formato === "inchi") return { formato, molfile: await lerInchi(limpo, bibliotecas), aviso: "" };
    if (formato === "cas" && !casConfere(numeroCas(limpo))) throw new ErroDeLeitura("cas-invalido");
    if (formato !== "smiles") throw new ErroDeLeitura(formato);
    const molfile = comRDKit(bibliotecas, limpo, paraMolfile);
    if (!molfile) throw new ErroDeLeitura("smiles");
    return { formato, molfile, aviso: "" };
  }

  return { detectar, ler, numeroCas, casConfere, comRDKit, marcarAbsoluta, ErroDeLeitura, NOMES_DOS_FORMATOS };
})();

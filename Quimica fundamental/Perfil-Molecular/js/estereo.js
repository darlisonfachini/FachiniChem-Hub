// Lista os estereoisômeros que cabem numa estrutura com centros ou duplas por definir.
// A OpenChemLib monta as opções; o RDKit dá as letras e diz quais são iguais entre si.
const Estereo = (() => {
  const MAX_OPCOES = 16;
  const MAX_INDEFINIDOS = 8; // até 256 combinações a experimentar
  const MENSAGENS = {
    demais: `Esta estrutura tem mais de ${MAX_OPCOES} estereoisômeros possíveis. Defina alguns centros ou ligações duplas para ver as opções.`,
    falha: "Não foi possível montar os estereoisômeros desta estrutura.",
  };

  class ErroDeEstereo extends Error {
    constructor(motivo) {
      super(MENSAGENS[motivo]);
      this.motivo = motivo;
    }
  }

  const numeros = (quantos) => Array.from({ length: quantos }, (_, i) => i);

  function lerSmiles(smiles, OCL) {
    const mol = OCL.Molecule.fromSmiles(smiles);
    mol.ensureHelperArrays(OCL.Molecule.cHelperCIP);
    return mol;
  }

  // O MOL sai sempre da OpenChemLib: o RDKit não lê o SMILES dela em duplas com três substituintes.
  const paraMolfile = (smiles, OCL) => Leitura.marcarAbsoluta(OCL.Molecule.fromSmiles(smiles).toMolfile());

  function indefinidos(mol, OCL) {
    const { cAtomParityUnknown, cBondParityUnknown } = OCL.Molecule;
    return {
      centros: numeros(mol.getAllAtoms()).filter((i) => mol.getAtomParity(i) === cAtomParityUnknown),
      // Só duplas: a OpenChemLib também marca ligações simples com rotação impedida.
      duplas: numeros(mol.getAllBonds()).filter(
        (i) => mol.getBondOrder(i) === 2 && mol.getBondParity(i) === cBondParityUnknown
      ),
    };
  }

  // Copia a molécula com outras paridades. `centros` e `duplas` são listas [índice, 1 ou 2].
  function comParidades(mol, centros, duplas, OCL) {
    const copia = mol.getCompactCopy();
    copia.ensureHelperArrays(OCL.Molecule.cHelperParities);
    for (const [i, paridade] of centros) copia.setAtomParity(i, paridade, false);
    for (const [i, paridade] of duplas) copia.setBondParity(i, paridade, false);
    copia.setParitiesValid(0);
    return copia.toIsomericSmiles();
  }

  // Definir uns centros pode criar outros, como o C3 do pentano-2,3,4-triol. Por isso repete.
  function completar(smiles, OCL) {
    const mol = lerSmiles(smiles, OCL);
    const { centros, duplas } = indefinidos(mol, OCL);
    const total = centros.length + duplas.length;
    if (total === 0) return [smiles];
    if (total > MAX_INDEFINIDOS) throw new ErroDeEstereo("demais");
    return numeros(2 ** total).flatMap((k) => {
      const paridade = (posicao) => ((k >> posicao) & 1) + 1;
      const novo = comParidades(
        mol,
        centros.map((i, p) => [i, paridade(p)]),
        duplas.map((i, p) => [i, paridade(centros.length + p)]),
        OCL
      );
      const restantes = indefinidos(lerSmiles(novo, OCL), OCL);
      return restantes.centros.length + restantes.duplas.length < total ? completar(novo, OCL) : [];
    });
  }

  // O espelho troca todos os centros e mantém as duplas.
  function espelhar(molfile, OCL) {
    const mol = lerSmiles(OCL.Molecule.fromMolfile(molfile).toIsomericSmiles(), OCL);
    const definidos = numeros(mol.getAllAtoms()).filter((i) => [1, 2].includes(mol.getAtomParity(i)));
    return comParidades(mol, definidos.map((i) => [i, 3 - mol.getAtomParity(i)]), [], OCL);
  }

  // O que o RDKit enxerga num MOL.
  function ficha(molfile, bibliotecas) {
    return Leitura.comRDKit(bibliotecas, molfile, (mol) => {
      const inchi = mol.get_inchi();
      const { CIP_atoms, CIP_bonds } = JSON.parse(mol.get_stereo_tags());
      // Cada item termina com a letra entre parênteses; "(?)" é o que não está definido.
      const letras = [...CIP_atoms, ...CIP_bonds].map((item) => item.at(-1).slice(1, -1)).filter((l) => l !== "?");
      return {
        chave: bibliotecas.RDKit.get_inchikey_for_inchi(inchi),
        esqueleto: inchi.replace(/\/[btms][^/]*/g, ""), // o InChI sem as camadas de estereoquímica
        descricao: letras.sort().join(","),
      };
    });
  }

  // Meso pede centros R ou S. Os r e s do 1,4-ciclo-hexanodiol (cis e trans) não contam.
  function ehMeso(molfile, dados, bibliotecas) {
    const { OCL } = bibliotecas;
    return /[RS]/.test(dados.descricao) && ficha(paraMolfile(espelhar(molfile, OCL), OCL), bibliotecas)?.chave === dados.chave;
  }

  // Letras repetidas ou ausentes ganham um número, para as opções não terem o mesmo nome.
  function numerar(opcoes) {
    const total = (descricao) => opcoes.filter((o) => o.descricao === descricao).length;
    const vistas = {};
    return opcoes.map((o) => {
      if (o.descricao && total(o.descricao) === 1) return o;
      const n = (vistas[o.descricao] = (vistas[o.descricao] ?? 0) + 1);
      return { ...o, descricao: o.descricao ? `${o.descricao} (opção ${n})` : `opção ${n}` };
    });
  }

  // A tela, o modelo 3D e os sinais pedem a lista da mesma molécula: guarda a última.
  let ultima = {};

  // Devolve [{ molfile, descricao, meso }]. Quando não há o que escolher, o MOL é o recebido.
  // `ponteNaoConferida` avisa que, num anel com ponte, alguma opção pode ser impossível.
  function listar(molfile, bibliotecas) {
    if (ultima.molfile !== molfile) ultima = { molfile, lista: montarLista(molfile, bibliotecas) };
    return ultima.lista;
  }

  function montarLista(molfile, bibliotecas) {
    const { OCL } = bibliotecas;
    const original = ficha(molfile, bibliotecas);
    const base = OCL.Molecule.fromMolfile(Leitura.marcarAbsoluta(molfile)).toIsomericSmiles();
    let unicas = new Map();
    for (const smiles of completar(base, OCL)) {
      const opcao = paraMolfile(smiles, OCL);
      const dados = ficha(opcao, bibliotecas);
      // Uma opção que não é a mesma molécula nunca é mostrada.
      if (dados?.esqueleto !== original.esqueleto) continue;
      unicas.set(dados.chave, { molfile: opcao, ...dados });
      if (unicas.size > MAX_OPCOES) throw new ErroDeEstereo("demais");
    }
    if (unicas.size === 0) throw new ErroDeEstereo("falha");
    // Com ponte, ficam só as opções que se montam em 3D. Se nenhuma se monta, ficam todas.
    let ponteNaoConferida = false;
    if (unicas.size > 1 && temPonte(molfile, bibliotecas)) {
      const montaveis = [...unicas].filter(([, opcao]) => Modelo3D.podeMontar(opcao.molfile, bibliotecas));
      if (montaveis.length) unicas = new Map(montaveis);
      else ponteNaoConferida = true;
    }
    const opcoes = unicas.size === 1 ? [{ molfile, ...original }] : [...unicas.values()];
    const lista = numerar(opcoes.sort((a, b) => a.descricao.localeCompare(b.descricao))).map((o) => ({
      molfile: o.molfile,
      descricao: o.descricao,
      meso: ehMeso(o.molfile, o, bibliotecas),
    }));
    return Object.assign(lista, { ponteNaoConferida });
  }

  // --- Anéis com ponte ---
  // Num biciclo com ponte (norbornano, cânfora), nem toda combinação pode existir. São cabeças
  // de ponte os dois extremos do trecho comum a dois anéis, se ele tiver mais de dois átomos.
  function temPonte(molfile, { OCL }) {
    const mol = OCL.Molecule.fromMolfile(molfile);
    mol.ensureHelperArrays(OCL.Molecule.cHelperRings);
    const conjunto = mol.getRingSet();
    const aneis = numeros(conjunto.getSize()).map((i) => [...conjunto.getRingAtoms(i)]);
    const ligados = (i, j) => mol.getBond(i, j) !== -1;
    return aneis.some((x, i) =>
      aneis.slice(i + 1).some((y) => {
        const comum = x.filter((atomo) => y.includes(atomo));
        const extremos = comum.filter((c) => x.some((v) => !comum.includes(v) && ligados(c, v)));
        return comum.length > 2 && extremos.length === 2 && !ligados(...extremos);
      })
    );
  }

  return { listar, indefinidos, temPonte, ErroDeEstereo };
})();

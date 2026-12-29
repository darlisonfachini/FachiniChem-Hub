// Descreve a vizinhança de cada átomo com H, para achar na base átomos parecidos.
// O mesmo arquivo gera a tabela (scripts/gerar_deslocamentos.js) e lê a molécula da pessoa.
const Ambiente = (() => {
  const RAIOS = 5; // de 0 a 4 ligações de distância
  const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

  // 42 bits em 7 letras: duas somas FNV-1a de 32 bits, das quais entram 21 de cada.
  function resumir(texto) {
    let [a, b] = [0x811c9dc5, 0x1000193];
    for (let i = 0; i < texto.length; i++) {
      const c = texto.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ (c + 0x9d), 0x01000193) ^ (b >>> 15);
    }
    let chave = "";
    let valor = ((a ^ (a >>> 13)) >>> 11) * 2 ** 21 + ((b ^ (b >>> 13)) >>> 11);
    for (let k = 0; k < 7; k++) {
      chave += LETRAS[valor % 64];
      valor = Math.floor(valor / 64);
    }
    return chave;
  }

  // Devolve, para cada átomo pesado, as chaves do raio 0 ao 4. Os H escritos não contam como vizinhos.
  // Não separa isômeros E/Z nem estereocentros.
  function chaves(mol, OCL) {
    mol.ensureHelperArrays(OCL.Molecule.cHelperRings);
    const pesados = [];
    for (let i = 0; i < mol.getAllAtoms(); i++) if (mol.getAtomicNo(i) !== 1) pesados.push(i);
    const vizinhos = new Map(pesados.map((i) => {
      const lista = [];
      for (let k = 0; k < mol.getAllConnAtoms(i); k++) {
        const outro = mol.getConnAtom(i, k);
        const ligacao = mol.getConnBond(i, k);
        if (mol.getAtomicNo(outro) !== 1) lista.push([outro, mol.isAromaticBond(ligacao) ? "a" : mol.getBondOrder(ligacao)]);
      }
      return [i, lista];
    }));
    let atual = new Map(pesados.map((i) => [i, resumir([
      mol.getAtomicNo(i), mol.isAromaticAtom(i), mol.getAllHydrogens(i), mol.getAtomCharge(i),
      vizinhos.get(i).length, mol.getAtomRingSize(i),
    ].join())]));
    const saida = new Map(pesados.map((i) => [i, [atual.get(i)]]));
    for (let raio = 1; raio < RAIOS; raio++) {
      const anterior = atual;
      atual = new Map(pesados.map((i) => [i, resumir(
        anterior.get(i) + "|" + vizinhos.get(i).map(([j, tipo]) => tipo + anterior.get(j)).sort().join()
      )]));
      for (const i of pesados) saida.get(i).push(atual.get(i));
    }
    return saida;
  }

  // O carbono de um =CH₂.
  function eMetileno(mol, i) {
    if (mol.getAtomicNo(i) !== 6 || mol.getAllHydrogens(i) !== 2) return false;
    for (let k = 0; k < mol.getAllConnAtoms(i); k++) if (mol.getConnBondOrder(i, k) === 2) return true;
    return false;
  }

  // Chaves próprias para um dos H do =CH₂: "+" para o de maior δ, "-" para o outro.
  const marcar = (chaves, sinal) => chaves.map((chave) => chave + sinal);

  return { chaves, eMetileno, marcar, RAIOS };
})();

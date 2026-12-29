// Molécula vira sinais de ¹H, um por classe de átomos iguais, sem J. Vem do Simulador de ¹H.
const PrevisaoH = (() => {
  const MAX_ATOMOS = 60; // sem contar os H

  let tabela;
  const abrirTabela = () => (tabela ??= Deslocamento.abrir(DESLOCAMENTOS));

  function ler(smiles) {
    const texto = smiles.trim();
    if (!texto) return { motivo: "Escreva o SMILES de uma molécula, como CCOC(C)=O." };
    if (!Busca.ehSmiles(texto)) return { motivo: "Não consegui ler esse SMILES. Confira parênteses, números de anel e símbolos." };
    const mol = OCL.Molecule.fromSmiles(texto);
    if (mol.isFragment()) return { motivo: "O SMILES tem um átomo indefinido, como *. Troque por um elemento." };
    mol.ensureHelperArrays(OCL.Molecule.cHelperParities);
    const pesados = [...Array(mol.getAllAtoms()).keys()].filter((i) => mol.getAtomicNo(i) !== 1);
    if (pesados.length > MAX_ATOMOS) return { motivo: `A molécula tem ${pesados.length} átomos sem contar os H. O limite é ${MAX_ATOMOS}.` };
    if (mol.getFragmentNumbers([], false, false) > 1) {
      return { motivo: "Há mais de uma substância aqui, como em um sal ou em um hidrato. Verifique uma por vez." };
    }
    return { mol, pesados };
  }

  const hidrogenios = (mol, i) => {
    let n = mol.getAllHydrogens(i);
    for (let k = 0; k < mol.getAllConnAtoms(i); k++) {
      const v = mol.getConnAtom(i, k);
      if (mol.getAtomicNo(v) === 1 && mol.getAtomMass(v) === 2) n--;
    }
    return n;
  };

  // O que a tabela da página mostra: "CH₃", "CH arom.", "CHO"...
  function tipoDe(mol, i, n) {
    const z = mol.getAtomicNo(i);
    const nome = (mol.getAtomLabel(i) + "H" + (n > 1 ? "₀₁₂₃₄"[n] : ""));
    if (z !== 6) return nome;
    if (mol.isAromaticAtom(i)) return "CH arom.";
    for (let k = 0; k < mol.getAllConnAtoms(i); k++) {
      const outro = mol.getAtomicNo(mol.getConnAtom(i, k));
      const ordem = mol.getConnBondOrder(i, k);
      if (ordem === 2 && outro === 8 && n === 1) return "CHO";
      if (ordem === 2) return `=${nome}`;
      if (ordem === 3) return "≡CH";
    }
    return nome;
  }

  // Ordem canônica sem estereoquímica: átomos equivalentes pela ligação têm o mesmo número.
  function classesDe(mol) {
    const plana = mol.getCompactCopy();
    plana.stripStereoInformation();
    plana.ensureHelperArrays(OCL.Molecule.cHelperSymmetrySimple);
    return (i) => plana.getSymmetryRank(i);
  }

  // Os dois H de um =CH₂ só são diferentes se a outra ponta da ligação dupla tem dois lados diferentes.
  function ladosDiferentes(mol, i, classe) {
    const ligacoes = Array.from({ length: mol.getAllConnAtoms(i) }, (_, k) => k);
    const outro = mol.getConnAtom(i, ligacoes.find((k) => mol.getConnBondOrder(i, k) === 2));
    const lados = [];
    for (let k = 0; k < mol.getAllConnAtoms(outro); k++) {
      const v = mol.getConnAtom(outro, k);
      if (v === i || mol.getAtomicNo(v) === 1) continue;
      if (mol.getConnBondOrder(outro, k) === 2) return false; // aleno, ceteno, diazo
      lados.push(classe(v));
    }
    if (lados.length === 2) return lados[0] !== lados[1];
    return lados.length === 1; // o outro lado é um H ou um par de elétrons
  }

  // Um núcleo por carbono com H. O =CH₂ tem dois quando os H dele têm δ e J diferentes.
  function nucleosDe(mol, pesados) {
    const chaves = Ambiente.chaves(mol, OCL);
    const classe = classesDe(mol);
    const nucleos = [];
    const semExemplo = [];
    for (const i of pesados) {
      const n = hidrogenios(mol, i);
      if (n < 1) continue;
      const z = mol.getAtomicNo(i);
      const procurar = (c) => {
        const achado = Deslocamento.procurar(c, abrirTabela(), z);
        return achado;
      };
      const geral = procurar(chaves.get(i));
      if (!geral) {
        semExemplo.push(tipoDe(mol, i, n));
        continue;
      }
      const base = { atomo: i, tipo: tipoDe(mol, i, n), trocavel: z === 7 || z === 8 || z === 16 };
      if (n === 2 && Ambiente.eMetileno(mol, i) && ladosDiferentes(mol, i, classe)) {
        for (const lado of ["+", "-"]) {
          const achado = procurar(Ambiente.marcar(chaves.get(i), lado)) ?? geral;
          nucleos.push({ ...base, ...achado, n: 1, classe: `${classe(i)}${lado}`, lado });
        }
      } else nucleos.push({ ...base, ...geral, n, classe: `${classe(i)}` });
    }
    return { nucleos, semExemplo };
  }

  // Desvio esperado da mediana da tabela, ajustado sobre a largura da faixa, os exemplos e o raio.
  function desvioDe({ faixa: [baixo, alto], n, raio, trocavel }) {
    const fatores = [1, Math.min(alto - baixo, 2), n < 4, raio === 0, raio === 1, raio === 2];
    const soma = fatores.reduce((total, x, k) => total + x * CORTES.desvioH[k], 0);
    return Math.max(trocavel ? 0.6 : 0.05, soma);
  }

  // Devolve { mol, sinais } ou { motivo }. Cada sinal, do maior δ para o menor:
  // { tipo, nH, delta, desvio, faixa, trocavel, atomos, dobra }.
  function prever(smiles) {
    const lido = ler(smiles);
    if (lido.motivo) return lido;
    const { mol, pesados } = lido;
    const { nucleos, semExemplo } = nucleosDe(mol, pesados);
    if (!nucleos.length) {
      return { mol, semH: !semExemplo.length, motivo: semExemplo.length ? "A base não tem exemplos dos H dessa molécula." : "Essa molécula não tem H ligado a outro átomo, então não dá sinal em ¹H." };
    }
    const porClasse = new Map();
    for (const nucleo of nucleos) {
      if (!porClasse.has(nucleo.classe)) {
        const { tipo, delta, faixa, trocavel } = nucleo;
        porClasse.set(nucleo.classe, { tipo, nH: 0, delta, desvio: desvioDe(nucleo), faixa, trocavel, atomos: [] });
      }
      const sinal = porClasse.get(nucleo.classe);
      sinal.nH += nucleo.n;
      sinal.atomos.push(nucleo.atomo);
    }
    const dobram = PrevisaoC.amidaDissubstituida(mol, pesados);
    for (const sinal of porClasse.values()) sinal.dobra = sinal.atomos.length > 1 && sinal.atomos.every((i) => dobram.has(i));
    return { mol, sinais: [...porClasse.values()].sort((a, b) => b.delta - a.delta) };
  }

  return { prever };
})();

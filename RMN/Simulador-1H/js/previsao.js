// Transforma um SMILES em núcleos com δ (da tabela) e J (valores típicos).
const Previsao = (() => {
  const MAX_ATOMOS = 60;
  const DUKE = "Duke NMR Center, Coupling constants";
  const REICH = "H. J. Reich, Notes on NMR, 5-HMR";
  const CLAYDEN = "Clayden, Organic Chemistry, 2ª ed., cap. 32";
  const PRETSCH = "tabela de heterociclos (Essentials, 2009)";
  // [valor em Hz, fonte]. Sem fonte, o valor é de uso comum e sai como incerto.
  // Dentro de uma faixa, o valor escolhido é o de cadeias e anéis comuns.
  const TIPICOS = {
    alifatico: [7, `${DUKE}: 6 a 8`],
    aldeido: [2.5, `${DUKE}: 2 a 3`],
    aldeidoConjugado: [7.8, null],
    trans: [16, `${DUKE}: 12 a 18`],
    cis: [10.5, `${DUKE}: 6 a 12`],
    transVinila: [17, `${REICH}: cerca de 17`],
    dieno: [10, `${REICH}: cerca de 10`],
    geminal: [1.5, `${DUKE}: 0 a 3`],
    alilico: [1.5, `${REICH}: −3 a 3`],
    propargilico: [2.6, null],
    alenico: [6.5, null],
    orto: [7.8, `${DUKE}: 6 a 10`],
    meta: [1.8, `${DUKE}: 1 a 3`],
    para: [0.5, `${REICH}: menor que 1`],
    anelSaturado: [7, null],
    anelComAlceno: [4, null],
    anelAromaticoOutro: [3, null],
    diazina: [5, null],
    anelAromaticoDeSete: [10, null],
  };
  // cis dentro do anel, pelo tamanho dele.
  const CIS_NO_ANEL = { 3: 1, 4: 3.2, 5: 6, 6: 9.8, 7: 10.8 };
  // Anéis com um só heteroátomo. As posições contam a partir dele: 1 é a vizinha.
  const HETEROCICLOS = {
    "O5": { "1,2": 1.75, "2,3": 3.3, "1,3": 0.85, "1,4": 1.4 },
    "S5": { "1,2": 5.2, "2,3": 3.8, "1,3": 1.4, "1,4": 3.3 },
    "N5": { "1,2": 2.66, "2,3": 3.36, "1,3": 1.49, "1,4": 1.85 },
    "N6": { "1,2": 4.93, "2,3": 7.66, "1,3": 1.8, "2,4": 1.44, "1,4": 1, "1,5": 0 },
  };
  const SIMBOLO = { 8: "O", 16: "S", 7: "N" };

  let tabela;
  const abrirTabela = () => (tabela ??= Deslocamento.abrir(DESLOCAMENTOS));

  // ---- Leitura ----

  function ler(smiles) {
    const texto = smiles.trim();
    if (!texto) return { motivo: "Escreva o SMILES de uma molécula, como CCOC(C)=O." };
    let mol;
    try {
      mol = OCL.Molecule.fromSmiles(texto);
    } catch {
      return { motivo: "Não consegui ler esse SMILES. Confira parênteses, números de anel e símbolos." };
    }
    if (mol.isFragment()) return { motivo: "O SMILES tem um átomo indefinido, como *. Troque por um elemento." };
    mol.ensureHelperArrays(OCL.Molecule.cHelperParities);
    const pesados = [];
    let deuterio = false;
    for (let i = 0; i < mol.getAllAtoms(); i++) {
      const z = mol.getAtomicNo(i);
      if (z !== 1) pesados.push(i);
      else if (mol.getAtomMass(i) === 2) deuterio = true;
    }
    if (pesados.length > MAX_ATOMOS) return { motivo: `A molécula tem ${pesados.length} átomos sem contar os H. O limite é ${MAX_ATOMOS}.` };
    const doAtomo = [];
    const partes = mol.getFragmentNumbers(doAtomo, false, false);
    if (partes > 1) return { motivo: "Há mais de uma substância aqui, como em um sal ou em um hidrato. Simule uma por vez." };
    return { mol, pesados, deuterio };
  }

  // ---- Núcleos ----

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
        return achado && { ...achado, exemplos: achado.n };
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

  // ---- J típicos ----

  function acoplamentosDe(mol) {
    const aneis = mol.getRingSet();
    const quantos = aneis.getSize();
    const sp3 = (i) => mol.getAtomicNo(i) === 6 && mol.getAtomPi(i) === 0;
    const dupla = (i) => mol.getAtomicNo(i) === 6 && mol.getAtomPi(i) === 1 && !mol.isAromaticAtom(i);
    const aldeido = (i) => dupla(i) && ligacoes(i).some(([v, b]) => mol.getAtomicNo(v) === 8 && mol.getBondOrder(b) === 2);
    const ligacoes = (i) => Array.from({ length: mol.getAllConnAtoms(i) }, (_, k) => [mol.getConnAtom(i, k), mol.getConnBond(i, k)]);
    const tipico = (nome) => ({ hz: TIPICOS[nome][0], tipo: nome, fonte: TIPICOS[nome][1] });

    // O J entre duas posições do mesmo anel aromático.
    function noAnelAromatico(i, j) {
      let melhor = null;
      for (let a = 0; a < quantos; a++) {
        const anel = Array.from(aneis.getRingAtoms(a));
        const [p, q] = [anel.indexOf(i), anel.indexOf(j)];
        if (!aneis.isAromatic(a) || p < 0 || q < 0) continue;
        const L = anel.length;
        const salto = Math.min((p - q + L) % L, (q - p + L) % L);
        const hetero = anel.flatMap((x, k) => (mol.getAtomicNo(x) === 6 ? [] : [k]));
        const conhecido = hetero.length === 1 && HETEROCICLOS[SIMBOLO[mol.getAtomicNo(anel[hetero[0]])] + L];
        if (conhecido) {
          const conta = (sentido) => [p, q].map((x) => (sentido * (x - hetero[0]) + 2 * L) % L).sort((x, y) => x - y).join();
          const hz = conhecido[conta(1)] ?? conhecido[conta(-1)];
          if (hz !== undefined) return { hz, tipo: "heterociclo", fonte: PRETSCH };
        }
        if (L === 6 && hetero.length > 1 && salto === 1) return tipico("diazina");
        if (L === 6) return tipico(["", "orto", "meta", "para"][salto]);
        if (salto === 1) melhor = tipico(L === 7 ? "anelAromaticoDeSete" : "anelAromaticoOutro");
      }
      return melhor;
    }

    function porTresLigacoes(a, b, ligacao) {
      const [i, j] = [a.atomo, b.atomo];
      const noAnel = mol.isRingBond(ligacao);
      if (mol.getBondOrder(ligacao) === 2) {
        // O H de maior δ do =CH₂ costuma ser o que fica trans ao H vizinho.
        const lado = a.lado ?? b.lado;
        if (lado) return tipico(lado === "+" ? "transVinila" : "cis");
        const doAnel = noAnel && CIS_NO_ANEL[mol.getBondRingSize(ligacao)];
        if (doAnel) return { hz: doAnel, tipo: "cis", fonte: CLAYDEN };
        const paridade = mol.getBondParity(ligacao);
        const cis = paridade === OCL.Molecule.cBondParityZor2 || (noAnel && paridade !== OCL.Molecule.cBondParityEor1);
        const j = tipico(cis ? "cis" : "trans");
        const definida = paridade === OCL.Molecule.cBondParityZor2 || paridade === OCL.Molecule.cBondParityEor1;
        // Sem indicação no SMILES, a página avisa qual isômero o cálculo supôs.
        return definida || a.n > 1 || b.n > 1 ? j : { ...j, suposto: cis ? "Z" : "E" };
      }
      if (sp3(i) && sp3(j)) return tipico(noAnel ? "anelSaturado" : "alifatico");
      if (aldeido(i) || aldeido(j)) return tipico(sp3(i) || sp3(j) ? "aldeido" : "aldeidoConjugado");
      if (noAnel) return tipico("anelComAlceno");
      if (dupla(i) && dupla(j)) return tipico("dieno");
      return tipico("alifatico");
    }

    // Devolve { hz, tipo, fonte } ou null se os dois núcleos não se acoplam de forma visível.
    return function entre(a, b) {
      if (a.trocavel || b.trocavel) return null;
      const [i, j] = [a.atomo, b.atomo];
      if (i === j) return a.lado ? tipico("geminal") : null;
      if (mol.isAromaticAtom(i) && mol.isAromaticAtom(j)) return noAnelAromatico(i, j);
      const direta = ligacoes(i).find(([v]) => v === j);
      if (direta) return porTresLigacoes(a, b, direta[1]);
      for (const [meio, b1] of ligacoes(i)) {
        const outra = ligacoes(meio).find(([v]) => v === j);
        if (!outra || mol.isAromaticAtom(meio)) continue;
        const ordens = [mol.getBondOrder(b1), mol.getBondOrder(outra[1])];
        const emCarbono = mol.getAtomicNo(meio) === 6;
        if (emCarbono && ordens.every((o) => o === 2) && dupla(i) && dupla(j)) return tipico("alenico");
        if (emCarbono && ordens.includes(2) && (sp3(i) || sp3(j)) && (dupla(i) || dupla(j))) return tipico("alilico");
        if (emCarbono && ordens.includes(3) && (sp3(i) || sp3(j))) return tipico("propargilico");
      }
      return null;
    };
  }

  // ---- Sistema ----

  // Núcleos da mesma classe com o mesmo J com todos os outros valem por um só, como as duas CH₃ da isopropila.
  function juntarIguais(nucleos, J) {
    const vivos = nucleos.map((_, k) => k);
    const n = nucleos.map((x) => x.n);
    const atomos = nucleos.map((x) => [x.atomo]);
    const hz = (a, b) => J[a][b]?.hz ?? 0;
    for (let a = 0; a < vivos.length; a++) {
      for (let b = vivos.length - 1; b > a; b--) {
        const [x, y] = [vivos[a], vivos[b]];
        if (nucleos[x].classe !== nucleos[y].classe) continue;
        if (!vivos.every((c) => c === x || c === y || hz(x, c) === hz(y, c))) continue;
        n[x] += n[y];
        atomos[x].push(...atomos[y]);
        vivos.splice(b, 1);
      }
    }
    return {
      grupos: vivos.map((k) => ({ ...nucleos[k], n: n[k], atomos: atomos[k] })),
      J: vivos.map((a) => vivos.map((b) => J[a][b])),
    };
  }

  // O que a pessoa precisa saber antes de confiar no espectro.
  function avisosDe(mol, pesados, { deuterio, semExemplo, J }) {
    const avisos = [];
    const zs = new Set(pesados.map((i) => mol.getAtomicNo(i)));
    const nucleos = [[9, "¹⁹F"], [15, "³¹P"]].filter(([z]) => zs.has(z)).map(([, nome]) => nome);
    if (nucleos.length) avisos.push(`O acoplamento com ${nucleos.join(" e ")} não entra no cálculo. No espectro real, os H próximos se desdobram mais.`);
    if (deuterio) avisos.push("Os deutérios não aparecem no espectro, e o acoplamento com eles não entra no cálculo.");
    if (semExemplo.length) avisos.push(`A base não tem exemplos de ${[...new Set(semExemplo)].join(", ")}. Esses H ficaram de fora.`);

    const tipos = new Set(J.flat().filter(Boolean).map((j) => j.tipo));
    if (tipos.has("anelSaturado")) {
      avisos.push("Em anel saturado, o J depende da conformação, e os H axiais e equatoriais têm δ diferentes. Aqui os dois H de cada CH₂ aparecem juntos, com J de 7 Hz.");
    }
    if (temParDiastereotopico(mol, pesados)) {
      avisos.push("Perto de um estereocentro, os dois H de um CH₂ ou os dois CH₃ de uma isopropila podem ter δ diferentes. A previsão não os separa.");
    }
    const supostos = [...new Set(J.flat().map((j) => j?.suposto).filter(Boolean))].sort();
    if (supostos.length) avisos.push(`O SMILES não diz se a ligação dupla é E ou Z. O cálculo usou ${supostos.join(" fora do anel e ")}${supostos.length > 1 ? " dentro dele" : ""}.`);
    return avisos;
  }

  // Um carbono é estereocentro mesmo que o SMILES não diga a configuração.
  function temParDiastereotopico(mol, pesados) {
    let centro = false;
    for (const i of pesados) centro ||= mol.getAtomicNo(i) === 6 && mol.getAtomParity(i) !== OCL.Molecule.cAtomParityNone;
    if (!centro) return false;
    const classe = classesDe(mol);
    return pesados.some((i) => {
      if (mol.getAtomicNo(i) !== 6 || mol.getAtomPi(i) || mol.isRingAtom(i)) return false;
      if (hidrogenios(mol, i) === 2) return true;
      const metilas = Array.from({ length: mol.getAllConnAtoms(i) }, (_, k) => mol.getConnAtom(i, k))
        .filter((v) => mol.getAtomicNo(v) === 6 && hidrogenios(mol, v) === 3).map(classe);
      return hidrogenios(mol, i) === 1 && new Set(metilas).size < metilas.length;
    });
  }

  // Devolve { mol, sinais, grupos, J, avisos } ou { motivo }.
  // sinais: [{ delta, n, faixa, confianca, raio, exemplos, tipo, trocavel, atomos, grupos }], do maior δ para o menor.
  // grupos: [{ n, sinal }], os núcleos do cálculo. J: { hz, tipo, fonte } ou null, por par de grupos.
  function prever(smiles) {
    const lido = ler(smiles);
    if (lido.motivo) return lido;
    const { mol, pesados, deuterio } = lido;
    const { nucleos, semExemplo } = nucleosDe(mol, pesados);
    if (!nucleos.length) {
      return { motivo: semExemplo.length ? "A base não tem exemplos dos H dessa molécula." : "Essa molécula não tem H ligado a outro átomo, então não dá sinal em ¹H." };
    }
    const entre = acoplamentosDe(mol);
    const completa = nucleos.map(() => Array(nucleos.length).fill(null));
    for (let a = 0; a < nucleos.length; a++) {
      for (let b = a + 1; b < nucleos.length; b++) completa[a][b] = completa[b][a] = entre(nucleos[a], nucleos[b]);
    }
    const { grupos, J } = juntarIguais(nucleos, completa);

    const porClasse = new Map();
    grupos.forEach((g, k) => {
      if (!porClasse.has(g.classe)) {
        const { delta, faixa, confianca, raio, exemplos, tipo, trocavel } = g;
        porClasse.set(g.classe, { delta, faixa, confianca, raio, exemplos, tipo, trocavel, n: 0, atomos: [], grupos: [] });
      }
      const sinal = porClasse.get(g.classe);
      sinal.n += g.n;
      sinal.atomos.push(...g.atomos);
      sinal.grupos.push(k);
    });
    const sinais = [...porClasse.values()].sort((a, b) => b.delta - a.delta);
    return {
      mol, sinais, J,
      grupos: grupos.map(({ n }, k) => ({ n, sinal: sinais.findIndex((s) => s.grupos.includes(k)) })),
      avisos: avisosDe(mol, pesados, { deuterio, semExemplo, J }),
    };
  }

  return { prever, TIPICOS };
})();

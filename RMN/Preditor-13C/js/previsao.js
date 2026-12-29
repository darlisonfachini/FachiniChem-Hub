// Molécula vira sinais de ¹³C: δ e faixa da rede, carbonos parecidos da base e avisos.
const Previsao = (() => {
  const MAX_ATOMOS = 100; // sem contar os H
  // Os diaID custam cerca de 20 ms por átomo nas moléculas grandes.
  const MAX_SEPARAR = 90;
  const DISCORDA = 2; // ppm entre a mediana dos parecidos e a previsão
  const RAIO_QUE_PESA = 3; // parecidos até menos ligações que isso não contestam a rede

  let modelo, tabela;

  function ler(smiles) {
    const texto = smiles.trim();
    if (!texto) return { motivo: "Escreva o SMILES de uma molécula, como CCOC(C)=O." };
    if (!Busca.ehSmiles(texto)) return { motivo: "Não consegui ler esse SMILES. Confira parênteses, números de anel e símbolos." };
    const mol = OCL.Molecule.fromSmiles(texto);
    if (mol.isFragment()) return { motivo: "O SMILES tem um átomo indefinido, como *. Troque por um elemento." };
    mol.ensureHelperArrays(OCL.Molecule.cHelperCIP);
    const atomos = [...Array(mol.getAllAtoms()).keys()];
    // Os números de mapa ([CH3:1]) não mudam a molécula e atrapalham o desenho e a simetria.
    for (const i of atomos) mol.setAtomMapNo(i, 0, false);
    const pesados = atomos.filter((i) => mol.getAtomicNo(i) !== 1);
    if (pesados.length > MAX_ATOMOS) {
      return { motivo: `A molécula tem ${pesados.length} átomos sem contar os H. O limite é ${MAX_ATOMOS}.` };
    }
    if (mol.getFragmentNumbers([], false, false) > 1) {
      return { motivo: "Há mais de uma substância aqui, como em um sal ou em um hidrato. Preveja uma por vez." };
    }
    const carbonos = pesados.filter((i) => mol.getAtomicNo(i) === 6);
    if (!carbonos.length) return { motivo: "Essa molécula não tem carbono, então não dá sinal de ¹³C." };
    const demais = pesados.find((i) => mol.getOccupiedValence(i) > mol.getMaxValence(i));
    if (demais !== undefined || carbonos.some((i) => mol.getAllHydrogens(i) > 4)) return { motivo: `Um átomo de ${mol.getAtomLabel(demais ?? carbonos[0])} tem ligações demais. Confira as ligações e as cargas.` };
    if (atomos.some((i) => mol.getAtomRadical(i))) {
      return { motivo: "Há um radical ou carbeno na molécula. A rede só aprendeu moléculas sem elétrons desemparelhados." };
    }
    return { mol, pesados, carbonos };
  }

  // O nome que a tabela da página mostra para o carbono.
  function tipoDe(mol, i) {
    const nH = mol.getAllHydrogens(i);
    const H = nH ? `H${nH > 1 ? "₀₁₂₃₄"[nH] : ""}` : "";
    const ligacoes = Array.from({ length: mol.getAllConnAtoms(i) }, (_, k) =>
      [mol.getAtomicNo(mol.getConnAtom(i, k)), mol.getConnBondOrder(i, k)]);
    const com = (ordem, z) => ligacoes.some(([v, o]) => o === ordem && (!z || v === z));
    if (com(2, 8) && nH < 2) return nH ? "CHO" : "C=O";
    if (mol.isAromaticAtom(i)) return `C${H} arom.`;
    if (com(3)) return !nH && com(3, 7) ? "C≡N" : `≡C${H}`;
    if (com(2)) return `=C${H}`;
    return `C${H}`;
  }

  // Interpola o erro médio medido na validação em cada nível de desvio. O último nível não entra na
  // reta: o desvio máximo dele é de um carbono isolado, muito longe dos demais.
  function confiancaDe(desvio) {
    const niveis = REDE.erro.porDesvio;
    const ultimo = niveis.length - 1;
    let k = niveis.findIndex(([maximo]) => desvio <= maximo);
    if (k < 0 || k === ultimo) return classificar(niveis[ultimo][1]);
    if (k === 0) return classificar(niveis[0][1]);
    const [[x0, y0], [x1, y1]] = [niveis[k - 1], niveis[k]];
    return classificar(y0 + ((y1 - y0) * (desvio - x0)) / (x1 - x0));
  }
  const classificar = (erro) => (erro < 1 ? "boa" : erro < 2.5 ? "média" : "baixa");

  const media = (lista) => lista.reduce((a, b) => a + b) / lista.length;
  const letraDe = (k) => String.fromCharCode(65 + (k % 26)) + (k < 26 ? "" : Math.floor(k / 26) + 1);

  // Ordem canônica: átomos equivalentes pelas ligações têm o mesmo número. Sem os estereocentros, porque
  // a OpenChemLib separaria até carbonos iguais por rotação; os lados E e Z só contam na ajuda que os lê.
  function classesDe(mol, ajuda) {
    const plana = mol.getCompactCopy();
    if (ajuda === OCL.Molecule.cHelperSymmetrySimple) plana.stripStereoInformation();
    for (let b = 0; b < plana.getAllBonds(); b++) if (plana.isStereoBond(b)) plana.setBondType(b, OCL.Molecule.cBondTypeSingle);
    plana.ensureHelperArrays(ajuda);
    return Array.from({ length: mol.getAllAtoms() }, (_, i) => plana.getSymmetryRank(i));
  }

  // Os átomos do lado de `inicio` na ligação centro–inicio, que não é de anel.
  function ramoDe(mol, centro, inicio) {
    const ramo = new Set([inicio]);
    for (const a of ramo) {
      for (let k = 0; k < mol.getAllConnAtoms(a); k++) if (mol.getConnAtom(a, k) !== centro) ramo.add(mol.getConnAtom(a, k));
    }
    return ramo;
  }

  // Dois ramos iguais presos ao mesmo átomo são diastereotópicos quando marcar um deles torna esse átomo
  // um estereocentro e a molécula tem outro elemento de quiralidade: um estereocentro fora dos dois ramos,
  // ou ramos com a mesma quiralidade (arabinitol, e não xilitol). Três ramos iguais trocam de lugar girando.
  function paresDiastereotopicos(mol, pesados, classes) {
    const [CIP_R, CIP_S] = [OCL.Molecule.cAtomCIPParityRorM, OCL.Molecule.cAtomCIPParitySorP];
    const pares = [];
    for (const centro of pesados) {
      const porClasse = new Map();
      for (let k = 0; k < mol.getAllConnAtoms(centro); k++) {
        const v = mol.getConnAtom(centro, k);
        if (mol.getAtomicNo(v) === 1 || mol.isRingBond(mol.getConnBond(centro, k))) continue;
        porClasse.set(classes[v], [...(porClasse.get(classes[v]) ?? []), v]);
      }
      const [par] = [...porClasse.values()].filter((lista) => lista.length === 2);
      if (!par || mol.getAtomPi(centro)) continue;
      const ramos = par.map((v) => ramoDe(mol, centro, v));
      const marcada = mol.getCompactCopy();
      marcada.setAtomMass(par[0], 2 * mol.getAtomicNo(par[0]) + 5);
      marcada.ensureHelperArrays(OCL.Molecule.cHelperParities);
      const estereo = (a) => marcada.getAtomParity(a) !== OCL.Molecule.cAtomParityNone;
      if (!estereo(centro)) continue;
      const mesmaMao = [...ramos[0]].some((a) => [CIP_R, CIP_S].includes(mol.getAtomCIPParity(a)) &&
        [...ramos[1]].some((b) => classes[a] === classes[b] && mol.getAtomCIPParity(a) === mol.getAtomCIPParity(b)));
      if (mesmaMao || pesados.some((a) => a !== centro && !ramos[0].has(a) && !ramos[1].has(a) && estereo(a))) pares.push({ centro, ramos });
    }
    return pares;
  }

  // Anéis em ponte (dois anéis com mais de 2 átomos em comum) ou um átomo em 3 anéis.
  function emGaiola(mol) {
    const conjunto = mol.getRingSet();
    const aneis = Array.from({ length: conjunto.getSize() }, (_, k) => new Set(conjunto.getRingAtoms(k)));
    const vezes = new Map();
    for (const anel of aneis) for (const a of anel) vezes.set(a, (vezes.get(a) ?? 0) + 1);
    return [...vezes.values()].some((n) => n > 2) ||
      aneis.some((a, k) => aneis.slice(k + 1).some((b) => [...a].filter((atomo) => b.has(atomo)).length > 2));
  }

  // Um rótulo por átomo: carbonos com o mesmo rótulo dão um sinal só. Os diaID da OpenChemLib separam os
  // diastereotópicos, mas em gaiolas (adamantano, cucurbiturila) erram a conta ou levam minutos. Ali, e
  // nas moléculas grandes, vale a simetria das ligações com os ramos diastereotópicos separados à parte.
  function equivalentes(mol, pesados, carbonos, classes) {
    if (new Set(carbonos.map((i) => classes[i])).size === carbonos.length) return classes;
    if (pesados.length <= MAX_SEPARAR && !emGaiola(mol)) return mol.getDiastereotopicAtomIDs();
    const simetria = classesDe(mol, OCL.Molecule.cHelperSymmetryStereoHeterotopicity);
    const rotulos = simetria.map(String);
    for (const { centro, ramos } of paresDiastereotopicos(mol, pesados, simetria)) {
      ramos.forEach((ramo, lado) => ramo.forEach((a) => (rotulos[a] += `|${simetria[centro]}:${lado}`)));
    }
    return rotulos;
  }

  // Moléculas de 1 ou 2 átomos sem contar os H, ou de 3 com ligação múltipla (CO₂, CS₂): são raras na
  // base, e o δ delas foge da regra. O etanol e outras de 3 átomos saem bem.
  const muitoPequena = (mol, pesados) =>
    pesados.length <= 2 || (pesados.length === 3 && pesados.some((i) => mol.getAtomPi(i) > 0));

  // Dois ou mais Br ou I no mesmo carbono baixam o δ dezenas de ppm, com poucos exemplos na base.
  function halogeniosPesados(mol, i) {
    let n = 0;
    for (let k = 0; k < mol.getAllConnAtoms(i); k++) if ([35, 53].includes(mol.getAtomicNo(mol.getConnAtom(i, k)))) n++;
    return mol.getAtomPi(i) === 0 && n >= 2;
  }

  const carbocation = (mol, i) => mol.getAtomicNo(i) === 6 && mol.getAtomCharge(i) > 0;

  // Um sinal por grupo de carbonos equivalentes.
  function sinaisDe(mol, pesados, carbonos, rotulos) {
    modelo ??= Rede.abrir(REDE);
    tabela ??= Vizinhanca.abrir(VIZINHANCAS);
    const grafo = Grafo.de(mol, OCL);
    const previstos = Rede.prever(modelo, grafo);
    const chaves = Ambiente.chaves(mol, OCL);
    const grupos = new Map();
    for (const i of carbonos) grupos.set(rotulos[i], [...(grupos.get(rotulos[i]) ?? []), i]);

    const sinais = [...grupos].map(([id, atomos]) => {
      const lista = atomos.map((i) => previstos[grafo.indice[i]]);
      const [delta, desvio] = ["delta", "desvio"].map((campo) => media(lista.map((p) => p[campo])));
      // O grupo usa o átomo com os parecidos de maior raio.
      const [parecidos = null] = atomos.map((i) => Vizinhanca.procurar(chaves.get(i), tabela)).filter(Boolean)
        .sort((a, b) => b.raio - a.raio || a.mediana - b.mediana);
      const discorda = Boolean(parecidos) && parecidos.raio >= RAIO_QUE_PESA && Math.abs(parecidos.mediana - delta) > DISCORDA;
      const foraDaRegra = muitoPequena(mol, pesados) || halogeniosPesados(mol, atomos[0]) || carbocation(mol, atomos[0]) || lista.some((p) => p.raro);
      let confianca = foraDaRegra ? "baixa" : confiancaDe(desvio);
      if (discorda && confianca === "boa") confianca = "média";
      const meia = REDE.fatorFaixa * desvio;
      return {
        id, tipo: tipoDe(mol, atomos[0]), nH: mol.getAllHydrogens(atomos[0]), nC: atomos.length,
        delta, desvio, faixa: [delta - meia, delta + meia], confianca, atomos, parecidos, discorda,
      };
    });
    // Arredonda para a ordem não depender do ruído de soma, que muda com a numeração dos átomos.
    sinais.sort((a, b) => b.delta.toFixed(4) - a.delta.toFixed(4) || (a.id < b.id ? -1 : 1));
    return sinais.map(({ id, ...sinal }, k) => ({ letra: letraDe(k), ...sinal }));
  }

  // Carbonos iguais pelas ligações que saíram em sinais separados: [[letra, letra], ...].
  function diastereotopicos(classes, sinais) {
    const porClasse = new Map();
    for (const { letra, atomos } of sinais) porClasse.set(classes[atomos[0]], [...(porClasse.get(classes[atomos[0]]) ?? []), letra]);
    return [...porClasse.values()].filter((letras) => letras.length > 1);
  }

  // Dois ou mais estereocentros (também os de cis/trans em anel) ou uma ligação dupla que pode ser E ou Z.
  function estereoImporta(mol, pesados) {
    if (pesados.filter((i) => mol.getAtomParity(i) !== OCL.Molecule.cAtomParityNone).length >= 2) return true;
    for (let b = 0; b < mol.getAllBonds(); b++) {
      if (mol.getBondOrder(b) !== 2 || mol.isAromaticBond(b) || mol.getBondParity(b) === OCL.Molecule.cBondParityNone) continue;
      if (!mol.isRingBond(b) || mol.getBondRingSize(b) >= 8) return true;
    }
    return false;
  }

  const vizinhosDe = (mol, i) => Array.from({ length: mol.getAllConnAtoms(i) }, (_, k) => mol.getConnAtom(i, k));
  const carbonila = (mol, c) => mol.getAtomicNo(c) === 6 &&
    vizinhosDe(mol, c).some((o, k) => mol.getAtomicNo(o) === 8 && mol.getConnBondOrder(c, k) === 2);

  // N de amida, fora de anel, com dois carbonos iguais além da carbonila.
  function amidaDissubstituida(mol, pesados) {
    const classes = classesDe(mol, OCL.Molecule.cHelperSymmetrySimple);
    return pesados.some((n) => {
      if (mol.getAtomicNo(n) !== 7 || mol.getAtomCharge(n) || mol.isAromaticAtom(n)) return false;
      const lados = vizinhosDe(mol, n).filter((v) => mol.getAtomicNo(v) === 6);
      const grupos = lados.filter((v) => !carbonila(mol, v));
      return lados.length === 3 && grupos.length === 2 && classes[grupos[0]] === classes[grupos[1]];
    });
  }

  // Carga conjugada com uma ligação dupla. Nitro, N-óxido e carboxilato não entram: ali ela não muda a conta.
  function cargaDeslocalizada(mol, pesados) {
    return pesados.some((i) => {
      const carga = mol.getAtomCharge(i);
      if (!carga) return false;
      const vizinhos = vizinhosDe(mol, i);
      if (vizinhos.some((v) => mol.getAtomCharge(v) * carga < 0)) return false;
      if (mol.getAtomicNo(i) === 8 && vizinhos.some((v) => carbonila(mol, v))) return false;
      return mol.isAromaticAtom(i) || vizinhos.some((v) => mol.getAtomPi(v) > 0);
    });
  }

  const juntar = (lista) => (lista.length < 2 ? lista.join("") : `${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}`);

  // O que a pessoa precisa saber antes de confiar nos valores.
  function avisosDe(mol, pesados, classes, sinais) {
    const avisos = [];
    const zs = new Set(pesados.map((i) => mol.getAtomicNo(i)));
    const raros = [...new Set(pesados.filter((i) => !REDE.elementos.includes(mol.getAtomicNo(i))).map((i) => mol.getAtomLabel(i)))];
    if (raros.length) avisos.push(`A base quase não tem exemplos de ${juntar(raros)}. Os carbonos a até 3 ligações têm confiança baixa.`);
    if (muitoPequena(mol, pesados)) avisos.push("Molécula muito pequena: a base quase não tem exemplos assim, e o erro pode passar muito da faixa provável.");
    const pesadosNoC = sinais.filter(({ atomos }) => halogeniosPesados(mol, atomos[0])).map(({ letra }) => letra);
    if (pesadosNoC.length) avisos.push(`Carbono com dois ou mais Br ou I (${juntar(pesadosNoC)}): o erro pode passar muito da faixa provável.`);
    if (pesados.some((i) => carbocation(mol, i))) avisos.push("Carbono com carga positiva: a base quase não tem exemplos, e o δ real pode ser mais de 100 ppm maior.");
    const divide = [[9, "¹⁹F"], [15, "³¹P"]].filter(([z]) => zs.has(z)).map(([, nome]) => nome);
    if (divide.length) avisos.push(`No espectro real, o acoplamento com ${juntar(divide)} divide os sinais dos carbonos próximos. A página não mostra essa divisão.`);
    if (mol.getAllAtoms() > pesados.length && [...Array(mol.getAllAtoms()).keys()].some((i) => mol.getAtomicNo(i) === 1 && mol.getAtomMass(i) === 2)) {
      avisos.push("O deutério entra como hidrogênio comum: o acoplamento C–D e o efeito dele no DEPT não aparecem.");
    }
    if (estereoImporta(mol, pesados)) {
      avisos.push("A estereoquímica não entra no cálculo: isômeros E/Z, cis/trans e diastereoisômeros recebem os mesmos δ.");
    }
    if (amidaDissubstituida(mol, pesados)) {
      avisos.push("Amida com dois grupos iguais no N: a ligação C–N gira devagar, e no espectro real eles costumam dar sinais separados. Aqui aparecem juntos.");
    }
    if (cargaDeslocalizada(mol, pesados)) {
      avisos.push("Carga deslocalizada: carbonos que a ressonância torna iguais podem aparecer aqui como sinais separados.");
    }
    const pares = diastereotopicos(classes, sinais);
    if (pares.length) {
      avisos.push(`Sinais ${pares.map(juntar).join("; ")}: carbonos ligados do mesmo jeito, mas diferentes no espaço (diastereotópicos ou dos lados E e Z). No espectro real costumam ter δ diferentes, mas a previsão pode dar o mesmo valor.`);
    }
    return avisos;
  }

  // Devolve { mol, sinais, avisos } ou { motivo }. Cada sinal, do maior δ para o menor:
  // { letra, tipo, nH, nC, delta, desvio, faixa, confianca, atomos, parecidos, discorda }.
  function prever(smiles) {
    const lido = ler(smiles);
    if (lido.motivo) return lido;
    const { mol, pesados, carbonos } = lido;
    const classes = classesDe(mol, OCL.Molecule.cHelperSymmetrySimple);
    const sinais = sinaisDe(mol, pesados, carbonos, equivalentes(mol, pesados, carbonos, classes));
    return { mol, sinais, avisos: avisosDe(mol, pesados, classes, sinais) };
  }

  return { prever, confiancaDe };
})();

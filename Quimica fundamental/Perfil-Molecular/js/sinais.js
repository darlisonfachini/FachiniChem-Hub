// Conta os sinais esperados de RMN pelo teste de substituição: trocar um H por D, ou um
// carbono por outro isótopo, e comparar as moléculas obtidas. Se são iguais (átomos
// homotópicos) ou imagens no espelho (enantiotópicos), os átomos dão o mesmo sinal.
// Diastereotópicos e constitucionalmente diferentes dão moléculas diferentes.
const Sinais = (() => {
  const TROCAVEIS = ["O", "N", "S"]; // o H preso neles pode trocar
  const ISOTOPOS_DE_C = [13, 14, 11];
  // Amida com carbono no N e ligação C-N fora de anel.
  const AMIDA_LENTA = "[$([CX3H1]=[OX1,SX1]),$([CX3](=[OX1,SX1])[#6])](=[OX1,SX1])-!@[NX3]-[#6]";
  const AVISOS = {
    amida:
      "Amida: a ligação C–N gira devagar. Os grupos presos no N podem dar mais sinais do que os contados.",
    estereo: "Estereoquímica não definida: a contagem vale para um dos isômeros possíveis.",
  };

  // Massas marcadas no MOL, por índice de átomo.
  function isotopos(molfile) {
    const massas = [];
    for (const linha of molfile.split("\n").filter((l) => l.startsWith("M  ISO"))) {
      const numeros = linha.slice(9).trim().split(/\s+/).map(Number);
      for (let k = 0; k < numeros.length; k += 2) massas[numeros[k] - 1] = numeros[k + 1];
    }
    return massas;
  }

  // Uma segunda linha M  ISO para o mesmo átomo vale no lugar da primeira.
  const comIsotopo = (mol, i, massa) =>
    mol.replace("M  END", `M  ISO  1 ${String(i + 1).padStart(3)} ${String(massa).padStart(3)}\nM  END`);

  // Troca o sinal de z nas linhas de átomos.
  const espelhar = (mol) =>
    mol.replace(/^([ \d.-]{20})([ \d.-]{10})(?= [A-Z])/gm, (_, xy, z) => xy + (-z).toFixed(4).padStart(10));

  // Igual para duas moléculas que são a mesma ou imagens no espelho.
  function assinatura(mol, opcoes, bibliotecas) {
    const inchiDe = (texto) => {
      const inchi = Leitura.comRDKit(bibliotecas, texto, (m) => (opcoes ? m.get_inchi(opcoes) : m.get_inchi()));
      if (!inchi) throw new Error("o RDKit não gerou o InChI de um átomo trocado");
      return inchi;
    };
    const direta = inchiDe(mol);
    if (!direta.includes("/t")) return direta; // sem centros, o espelho é igual
    const espelho = inchiDe(espelhar(mol));
    return direta < espelho ? direta : espelho;
  }

  // Junta os átomos de mesma chave. Os grupos saem na ordem do primeiro átomo de cada um.
  function agrupar(atomos, chaveDe) {
    const grupos = new Map();
    for (const i of atomos) {
      const chave = chaveDe(i);
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(i);
    }
    return [...grupos.values()];
  }

  function grupos({ atomos, ligacoes, mol }, bibliotecas) {
    const massas = isotopos(mol);
    const vizinhos = atomos.map(() => []);
    for (const [i, j] of ligacoes) {
      vizinhos[i].push(j);
      vizinhos[j].push(i);
    }
    const todos = atomos.map((_, i) => i);
    // D e T não aparecem no espectro de ¹H.
    const ehProtio = (i) => atomos[i] === "H" && !(massas[i] > 1);
    // Ex.: CH3, NH, CD3.
    const tipo = (i) => {
      const hs = vizinhos[i].filter((v) => atomos[v] === "H");
      const parte = (simbolo, n) => (n ? simbolo + (n > 1 ? n : "") : "");
      return atomos[i] + parte("H", hs.filter(ehProtio).length) + parte("D", hs.filter((h) => !ehProtio(h)).length);
    };

    const porCarbono = new Map(); // os três H de um CH3 são iguais: basta calcular um
    function chaveDoH(h) {
      const [portador] = vizinhos[h];
      const tresIguais = vizinhos[portador].filter(ehProtio).length === 3;
      if (tresIguais && porCarbono.has(portador)) return porCarbono.get(portador);
      // O InChI padrão não guarda em qual O, N ou S está o D. A opção FixedH guarda.
      const opcoes = TROCAVEIS.includes(atomos[portador]) ? "/FixedH" : "";
      const chave = assinatura(comIsotopo(mol, h, 2), opcoes, bibliotecas);
      if (tresIguais) porCarbono.set(portador, chave);
      return chave;
    }

    const carbonos = todos.filter((i) => atomos[i] === "C");
    const massaNova = ISOTOPOS_DE_C.find((massa) => !carbonos.some((i) => massas[i] === massa));

    const h = agrupar(todos.filter(ehProtio), chaveDoH).map((grupo) => {
      const portadores = [...new Set(grupo.map((i) => vizinhos[i][0]))].sort((a, b) => a - b);
      return {
        atomos: grupo,
        emHeteroatomo: TROCAVEIS.includes(atomos[portadores[0]]),
        portadores,
        tipo: tipo(portadores[0]),
      };
    });
    const c = agrupar(carbonos, (i) => assinatura(comIsotopo(mol, i, massaNova), "", bibliotecas)).map((grupo) => ({
      atomos: grupo,
      tipo: tipo(grupo[0]),
    }));
    return { h, c };
  }

  // Falso quando não há ¹H nem carbono, como em NaCl: não existe sinal para contar.
  const temNucleos = (molfile, bibliotecas) =>
    Leitura.comRDKit(bibliotecas, molfile, (mol) => {
      const { defaults, molecules } = JSON.parse(mol.get_json());
      return molecules[0].atoms.some((atomo) => {
        const { z, impHs, isotope } = { ...defaults.atom, ...atomo };
        return z === 6 || impHs > 0 || (z === 1 && !(isotope > 1));
      });
    });

  function temAmidaLenta(molfile, bibliotecas) {
    const consulta = bibliotecas.RDKit.get_qmol(AMIDA_LENTA);
    try {
      return Leitura.comRDKit(bibliotecas, molfile, (mol) => mol.get_substruct_match(consulta) !== "{}");
    } finally {
      consulta.delete();
    }
  }

  // A estereoquímica livre só muda a contagem entre diastereômeros ou entre E e Z.
  function temDiastereomeros(molfile, bibliotecas) {
    let opcoes;
    try {
      opcoes = Estereo.listar(molfile, bibliotecas);
    } catch (erro) {
      if (erro instanceof Estereo.ErroDeEstereo) return true; // opções demais para listar
      throw erro;
    }
    // Sem as camadas /m e /s, os dois enantiômeros têm o mesmo InChI.
    const semEspelho = opcoes.map(({ molfile }) =>
      Leitura.comRDKit(bibliotecas, molfile, (mol) => mol.get_inchi().replace(/\/[ms][^/]*/g, ""))
    );
    return new Set(semEspelho).size > 1;
  }

  // A OpenChemLib muda de lugar os H escritos no MOL, e os índices do modelo 3D seguem a ordem
  // dela. O desenho sai do MOL recebido: devolve os índices que os mesmos átomos têm nele.
  function noDesenho(molfile, { OCL }, indices) {
    const linhas = molfile.split("\n");
    // Numera cada átomo nas colunas de mapeamento do MOL, que o acompanham na mudança.
    for (let i = 0; i < Number(linhas[3].slice(0, 3)); i++) {
      const linha = linhas[4 + i].padEnd(63);
      linhas[4 + i] = linha.slice(0, 60) + String(i + 1).padStart(3) + linha.slice(63);
    }
    const mol = OCL.Molecule.fromMolfile(linhas.join("\n"));
    return indices.map((i) => mol.getAtomMapNo(i) - 1);
  }

  // O que um carbono, como "CH2", mostra em cada DEPT: 1 é para cima, -1 para baixo e 0 não
  // aparece. O sinal vem do H preso no carbono: sem H, ou só com D, não há sinal.
  function dept(tipo) {
    const hs = Number(tipo.match(/H(\d?)/)?.[1] || tipo.includes("H"));
    return { dept135: hs === 0 ? 0 : hs === 2 ? -1 : 1, dept90: hs === 1 ? 1 : 0 };
  }

  // Devolve { h, c, avisos } ou { motivo }. O motivo "sem-nucleos" quer dizer que não há sinais. Os índices são os do modelo 3D (ver `noDesenho`).
  // `modelo` evita calcular o 3D outra vez.
  async function contar(molfile, bibliotecas, modelo) {
    if (!temNucleos(molfile, bibliotecas)) return { motivo: "sem-nucleos" };
    modelo ??= await Modelo3D.gerar(molfile, bibliotecas);
    if (modelo.motivo) return { motivo: modelo.motivo };
    const avisos = [];
    if (temAmidaLenta(molfile, bibliotecas)) avisos.push(AVISOS.amida);
    if (modelo.indefinida && temDiastereomeros(molfile, bibliotecas)) avisos.push(AVISOS.estereo);
    return { ...grupos(modelo, bibliotecas), avisos };
  }

  return { contar, dept, noDesenho };
})();

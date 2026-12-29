// Gera os confôrmeros de uma molécula a partir do SMILES, no próprio navegador.
// Usa a OpenChemLib (window.OCL) para as geometrias e para o campo de força MMFF94.
const Conformeros = (() => {
  const SEMENTE = 42;
  const MAX_GEOMETRIAS = 600; // minimizações por molécula
  const MIN_COM_ANEL = 120; // com anel, repete o plano até aqui: cada vez dobra outros cantos
  const JANELA_ENERGIA = 6; // kcal/mol acima do mínimo
  const EMPURRAO = 0.04; // angstrom
  const DOBRA_MINIMA = 0.6; // radianos: um canto quase plano também sai do plano
  const PIRAMIDAL_MINIMO = 0.3; // radianos: abaixo disso o N é considerado plano
  const DUPLICATA_ENERGIA = 0.02; // kcal/mol
  const DUPLICATA_DISTANCIA = 0.15; // angstrom
  const FORMA_SIMETRICA = 1e-5; // abaixo disso, a forma é igual ao próprio espelho

  const subtrair = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vetorial = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const norma = (a) => Math.sqrt(escalar(a, a));

  // Números pseudoaleatórios com semente fixa: o mesmo SMILES dá sempre o mesmo resultado.
  function sorteador(semente) {
    let estado = semente;
    return () => {
      estado = (estado * 1103515245 + 12345) % 2147483648;
      return estado / 2147483648;
    };
  }

  function lerXyz(mol) {
    return Array.from({ length: mol.getAllAtoms() }, (_, i) => [mol.getAtomX(i), mol.getAtomY(i), mol.getAtomZ(i)]);
  }

  function gravarXyz(mol, xyz) {
    xyz.forEach(([x, y, z], i) => {
      mol.setAtomX(i, x);
      mol.setAtomY(i, y);
      mol.setAtomZ(i, z);
    });
  }

  // Gira o ponto em torno do eixo que passa por `origem` (fórmula de Rodrigues).
  function girar(ponto, origem, eixo, angulo) {
    const u = eixo.map((v) => v / norma(eixo));
    const r = subtrair(ponto, origem);
    const cruz = vetorial(u, r);
    const paralelo = escalar(u, r) * (1 - Math.cos(angulo));
    return origem.map((o, i) => o + r[i] * Math.cos(angulo) + cruz[i] * Math.sin(angulo) + u[i] * paralelo);
  }

  // Grupos OH e NH2: a OpenChemLib não gira esses H, então nós giramos.
  function gruposGiraveis(atomos, ligacoes) {
    const vizinhos = atomos.map(() => []);
    for (const [a, b] of ligacoes) {
      vizinhos[a].push(b);
      vizinhos[b].push(a);
    }
    return atomos.flatMap((elemento, centro) => {
      if (!["O", "N", "S"].includes(elemento)) return [];
      const hs = vizinhos[centro].filter((v) => atomos[v] === "H");
      const outros = vizinhos[centro].filter((v) => atomos[v] !== "H");
      return hs.length > 0 && outros.length === 1 ? [{ centro, vizinho: outros[0], hs }] : [];
    });
  }

  // Anéis que podem mudar de forma, com os átomos em ordem. `cantos` são as posições
  // que podem dobrar: as que não estão numa ligação dupla do anel.
  function aneisFlexiveis(mol, ligacoes) {
    const conjunto = mol.getRingSet();
    const aneis = [];
    for (let r = 0; r < conjunto.getSize(); r++) {
      const atomos = [...conjunto.getRingAtoms(r)];
      const naDupla = new Set(
        ligacoes.filter(([a, b, ordem]) => ordem > 1 && atomos.includes(a) && atomos.includes(b)).flatMap(([a, b]) => [a, b])
      );
      const cantos = atomos.map((_, i) => i).filter((i) => !naDupla.has(atomos[i]));
      if (atomos.length > 3 && cantos.length > 1) aneis.push({ atomos, cantos });
    }
    return aneis;
  }

  // Átomos que acompanham `atomo` quando ele se move: os ramos fora de qualquer anel.
  function ramosDe(atomo, vizinhos, emAnel) {
    const levados = [atomo];
    for (const atual of levados) {
      for (const v of vizinhos[atual]) if (!emAnel.has(v) && !levados.includes(v)) levados.push(v);
    }
    return levados;
  }

  // Ângulo, em torno de `eixo`, entre a direção que sai de `dentro` e a posição do ponto.
  // Zero quer dizer que o ponto está no plano; o sinal diz de que lado ele está.
  function desvioDoPlano(ponto, origem, eixo, dentro) {
    const n1 = vetorial(eixo, subtrair(origem, dentro));
    const n2 = vetorial(eixo, subtrair(ponto, origem));
    return Math.atan2(escalar(vetorial(n1, n2), eixo) / norma(eixo), escalar(n1, n2));
  }

  const media = (pontos) => [0, 1, 2].map((k) => pontos.reduce((s, p) => s + p[k], 0) / pontos.length);

  // Dobra um canto do anel para o outro lado do plano, girando-o em torno da linha entre
  // os seus dois vizinhos. Três cantos alternados levam uma cadeira à outra.
  function dobrarCanto(xyz, anel, i, vizinhos, emAnel) {
    const n = anel.length;
    const [antes, canto, depois] = [anel[(i + n - 1) % n], anel[i], anel[(i + 1) % n]];
    const eixo = subtrair(xyz[depois], xyz[antes]);
    const dentro = media(anel.filter((a) => a !== canto).map((a) => xyz[a]));
    const desvio = desvioDoPlano(xyz[canto], xyz[antes], eixo, dentro);
    const novo = -Math.sign(desvio) * Math.max(Math.abs(desvio), DOBRA_MINIMA);
    for (const a of ramosDe(canto, vizinhos, emAnel)) {
      xyz[a] = girar(xyz[a], xyz[antes], eixo, novo - desvio);
    }
  }

  // Aminas secundárias e terciárias: o N inverte rápido, e a OpenChemLib não amostra isso.
  // Em NH2 basta girar os H. Em amidas o N é plano, então não há o que inverter.
  function nitrogeniosInversiveis(atomos, vizinhos, emAnel, xyz) {
    return atomos.flatMap((elemento, centro) => {
      const v = vizinhos[centro];
      if (elemento !== "N" || v.length !== 3 || v.filter((a) => atomos[a] === "H").length > 1) return [];
      // O ramo que muda de lado: o H, se houver; senão, um ramo fora do anel.
      const ramo = v.find((a) => atomos[a] === "H") ?? v.find((a) => !emAnel.has(a));
      if (ramo === undefined) return [];
      const nitrogenio = { centro, ramo, outros: v.filter((a) => a !== ramo) };
      return Math.abs(desvioDoN(xyz, nitrogenio)) > PIRAMIDAL_MINIMO ? [nitrogenio] : [];
    });
  }

  function desvioDoN(xyz, { centro, ramo, outros: [a, b] }) {
    return desvioDoPlano(xyz[ramo], xyz[centro], subtrair(xyz[b], xyz[a]), media([xyz[a], xyz[b]]));
  }

  function inverterN(xyz, nitrogenio, vizinhos) {
    const { centro, ramo, outros: [a, b] } = nitrogenio;
    const desvio = desvioDoN(xyz, nitrogenio);
    const eixo = subtrair(xyz[b], xyz[a]);
    for (const i of ramosDe(ramo, vizinhos, new Set([centro]))) {
      xyz[i] = girar(xyz[i], xyz[centro], eixo, -2 * desvio);
    }
  }

  // Uma molécula grande demora mais por geometria. Reduzir o número delas mantém o
  // cálculo perto de um minuto no pior caso (colesterol, 74 átomos: 111 geometrias).
  const maximoDeGeometrias = (nAtomos) => Math.round(Math.min(MAX_GEOMETRIAS, 300 * (45 / nAtomos) ** 2));

  // Combina cada partida com três formas de cada anel (como veio, cantos alternados
  // dobrados, cantos sorteados), dois lados de cada N e três posições de cada grupo girável.
  // Se passar do limite, sorteia combinações sem repetir.
  function planejar(maximo, nPartidas, nAneis, nNitrogenios, nGrupos) {
    const combinacoes = nPartidas * 3 ** (nAneis + nGrupos) * 2 ** nNitrogenios;
    const repeticoes = nAneis > 0 ? Math.ceil(MIN_COM_ANEL / combinacoes) : 1;
    const total = combinacoes * repeticoes;
    const parcial = total > maximo;
    const sortear = sorteador(SEMENTE);
    const numeros = new Set();
    if (parcial) {
      // Metade das vagas vai para as partidas como vieram: as primeiras são as mais prováveis.
      for (let n = 0; n < Math.min(nPartidas, maximo / 2); n++) numeros.add(n);
      while (numeros.size < maximo) numeros.add(Math.floor(sortear() * total));
    } else {
      for (let n = 0; n < total; n++) numeros.add(n);
    }
    const tarefas = [...numeros].map((n) => {
      let resto = Math.floor(n / nPartidas);
      const escolher = (opcoes) => {
        const escolha = resto % opcoes;
        resto = Math.floor(resto / opcoes);
        return escolha;
      };
      const formasDosAneis = Array.from({ length: nAneis }, () => escolher(3));
      const inversoes = Array.from({ length: nNitrogenios }, () => escolher(2) === 1);
      const giros = Array.from({ length: nGrupos }, () => (escolher(3) * 2 * Math.PI) / 3);
      return { partida: n % nPartidas, formasDosAneis, inversoes, giros };
    });
    return { tarefas, parcial };
  }

  // Todas as distâncias, em ordem e separadas por par de elementos: não dependem do
  // giro da molécula nem de quais átomos equivalentes estão trocados.
  function distancias(atomos, xyz) {
    const grupos = {};
    for (let i = 0; i < xyz.length; i++) {
      for (let j = i + 1; j < xyz.length; j++) {
        const chave = [atomos[i], atomos[j]].sort().join("-");
        (grupos[chave] ??= []).push(norma(subtrair(xyz[i], xyz[j])));
      }
    }
    return Object.keys(grupos).sort().flatMap((chave) => grupos[chave].sort((a, b) => a - b));
  }

  // Índice de quiralidade da forma (Osipov, Pickup e Dunmur, Mol. Phys. 1995, 84, 1193):
  // troca de sinal na imagem espelhada e vale zero numa forma igual ao próprio espelho.
  // Vai de -1 a 1. Usa os átomos pesados e os H que não estão em carbono.
  function lado(atomos, xyz, polares) {
    const usados = atomos.map((e, i) => (e !== "H" || polares.has(i) ? i : -1)).filter((i) => i >= 0);
    const pesos = { H: 1, C: 2, N: 3, O: 4, F: 5, S: 6, Cl: 7, Br: 8 };
    const peso = usados.map((i) => pesos[atomos[i]] ?? 9);
    const n = usados.length;
    const r = usados.map((i) => usados.map((j) => subtrair(xyz[i], xyz[j])));
    const d = r.map((linha) => linha.map(norma));
    let soma = 0;
    let total = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        for (let k = 0; k < n; k++) {
          if (k === i || k === j) continue;
          const ijk = escalar(r[i][j], r[j][k]);
          for (let l = 0; l < n; l++) {
            if (l === i || l === j || l === k) continue;
            const triplo = escalar(vetorial(r[i][j], r[k][l]), r[i][l]);
            const pesos4 = peso[i] * peso[j] * peso[k] * peso[l];
            soma +=
              (pesos4 * triplo * ijk * escalar(r[j][k], r[k][l])) /
              ((d[i][j] * d[j][k] * d[k][l]) ** 2 * d[i][l]);
            total += pesos4;
          }
        }
      }
    }
    return total === 0 ? 0 : soma / total;
  }

  function mesmaForma(a, b) {
    if (Math.abs(a.energia - b.energia) > DUPLICATA_ENERGIA) return false;
    if (a.distancias.some((d, i) => Math.abs(d - b.distancias[i]) > DUPLICATA_DISTANCIA)) return false;
    // Mesmas distâncias: ou é a mesma forma, ou é a imagem no espelho.
    const [ladoA, ladoB] = [a.lado(), b.lado()];
    return Math.abs(ladoA) < FORMA_SIMETRICA || ladoA * ladoB > 0;
  }

  function lerLigacoes(mol) {
    return Array.from({ length: mol.getAllBonds() }, (_, i) => [
      mol.getBondAtom(0, i),
      mol.getBondAtom(1, i),
      mol.getBondOrder(i),
    ]);
  }

  // Geometrias iniciais do esqueleto, sem repetir combinações de torções. Se houver mais
  // que o máximo, a primeira metade são as mais prováveis e a segunda, um sorteio.
  function gerarPartidas(smiles, maximo) {
    const { STRATEGY_PURE_RANDOM, STRATEGY_LIKELY_SYSTEMATIC } = OCL.ConformerGenerator;
    const listar = (limite, strategy, use60degreeSteps) => {
      const gerador = new OCL.ConformerGenerator(SEMENTE);
      gerador.initializeConformers(OCL.Molecule.fromSmiles(smiles), { strategy, use60degreeSteps });
      const lista = [];
      while (lista.length < limite) {
        const partida = gerador.getNextConformerAsMolecule();
        if (!partida) break;
        lista.push(partida);
      }
      return lista;
    };
    const todas = listar(maximo + 1, STRATEGY_PURE_RANDOM, true);
    if (todas.length <= maximo) return { partidas: todas, incompletas: false };
    const provaveis = listar(Math.floor(maximo / 2), STRATEGY_LIKELY_SYSTEMATIC, false);
    return { partidas: [...provaveis, ...todas].slice(0, maximo), incompletas: true };
  }

  // Confere se a geometria é do isômero escrito. Em esqueletos muito tensos, a biblioteca
  // às vezes monta outro. Só compara os centros e as duplas definidos no SMILES.
  function ehOIsomeroEscrito(smiles, molecula) {
    const { cHelperParities, cAtomParity1, cAtomParity2, cBondParityEor1, cBondParityZor2 } = OCL.Molecule;
    const [escrita, montada] = [OCL.Molecule.fromSmiles(smiles), OCL.Molecule.fromMolfile(molfile(molecula, 0))];
    for (const mol of [escrita, montada]) mol.ensureHelperArrays(cHelperParities);
    // Em anéis simétricos (inositol), inverter todos os centros dá a mesma molécula, e a
    // comparação centro a centro falharia. O código da biblioteca é igual nesse caso.
    if (escrita.getIDCode() === montada.getIDCode()) return true;
    for (let i = 0; i < escrita.getAllAtoms(); i++) {
      const paridade = escrita.getAtomParity(i);
      if ([cAtomParity1, cAtomParity2].includes(paridade) && montada.getAtomParity(i) !== paridade) return false;
    }
    for (let i = 0; i < escrita.getAllBonds(); i++) {
      const paridade = escrita.getBondParity(i);
      if (![cBondParityEor1, cBondParityZor2].includes(paridade)) continue;
      const mesma = montada.getBond(escrita.getBondAtom(0, i), escrita.getBondAtom(1, i));
      if (montada.getBondParity(mesma) !== paridade) return false;
    }
    return true;
  }

  // Falso para combinações impossíveis, como certas cabeças de ponte. Monta uma geometria só
  // e não a otimiza: leva uns 20 ms.
  function podeMontar(smiles) {
    const gerador = new OCL.ConformerGenerator(SEMENTE);
    const partida = gerador.getOneConformerAsMolecule(OCL.Molecule.fromSmiles(smiles));
    if (!partida) return false;
    const atomos = Array.from({ length: partida.getAllAtoms() }, (_, i) => partida.getAtomLabel(i));
    const molecula = { atomos, ligacoes: lerLigacoes(partida), conformeros: [{ xyz: lerXyz(partida) }] };
    return ehOIsomeroEscrito(smiles, molecula);
  }

  // Devolve o controle à página por um instante. Não usa setTimeout porque o navegador
  // o atrasa para 1 s quando a aba está em segundo plano.
  function pausa() {
    return new Promise((resolver) => {
      const canal = new MessageChannel();
      canal.port1.onmessage = () => {
        canal.port1.close();
        resolver();
      };
      canal.port2.postMessage(null);
    });
  }

  // A biblioteca dá erro quando não reconhece o tipo de algum átomo.
  function criarCampo(mol) {
    try {
      return new OCL.ForceFieldMMFF94(mol, "MMFF94");
    } catch (erro) {
      console.info("MMFF94:", erro.message);
      throw new Validacao.MoleculaRecusada("atomo");
    }
  }

  // Devolve a molécula no mesmo formato de dados/moleculas.js.
  // Uma minimização por vez, com pausas, para a página continuar respondendo.
  async function gerar(smiles, { aoProgredir = () => {}, cancelado = () => false } = {}) {
    const avisos = Validacao.validar(smiles); // lança MoleculaRecusada se o modelo não cobre
    const comHidrogenios = OCL.Molecule.fromSmiles(smiles);
    comHidrogenios.addImplicitHydrogens();
    const maximo = maximoDeGeometrias(comHidrogenios.getAllAtoms());
    const { partidas, incompletas } = gerarPartidas(smiles, maximo);
    const atomos = Array.from({ length: comHidrogenios.getAllAtoms() }, (_, i) => partidas[0].getAtomLabel(i));
    const ligacoes = lerLigacoes(partidas[0]);
    const modelo = partidas.find((partida) =>
      ehOIsomeroEscrito(smiles, { atomos, ligacoes, conformeros: [{ xyz: lerXyz(partida) }] })
    );
    if (!modelo) throw new Validacao.MoleculaRecusada("montagem");
    const grupos = gruposGiraveis(atomos, ligacoes);
    const aneis = aneisFlexiveis(modelo, ligacoes);
    const emAnel = new Set(atomos.map((_, i) => i).filter((i) => modelo.isRingAtom(i)));
    const vizinhos = atomos.map((_, i) => Calculo.vizinhos({ ligacoes }, i));
    const polares = new Set(atomos.map((_, i) => i).filter((i) => atomos[i] === "H" && atomos[vizinhos[i][0]] !== "C"));
    const xyzModelo = lerXyz(modelo);
    const nitrogenios = nitrogeniosInversiveis(atomos, vizinhos, emAnel, xyzModelo);
    const { tarefas, parcial } = planejar(
      maximo, partidas.length, aneis.length, nitrogenios.length, grupos.length
    );
    const sortear = sorteador(SEMENTE);

    const formas = [];
    let trocadas = 0; // geometrias descartadas porque viraram outro isômero
    for (const [feitas, { partida, formasDosAneis, inversoes, giros }] of tarefas.entries()) {
      if (cancelado()) return null;
      const mol = partidas[partida].getCompactCopy();
      const xyz = lerXyz(mol);
      aneis.forEach((anel, r) => {
        const dobrar = [() => false, (i) => i % 2 === 0, () => sortear() < 0.5][formasDosAneis[r]];
        for (const i of anel.cantos.filter(dobrar)) dobrarCanto(xyz, anel.atomos, i, vizinhos, emAnel);
      });
      nitrogenios.filter((_, i) => inversoes[i]).forEach((n) => inverterN(xyz, n, vizinhos));
      grupos.forEach(({ centro, vizinho, hs }, g) => {
        const eixo = subtrair(xyz[centro], xyz[vizinho]);
        for (const h of hs) xyz[h] = girar(xyz[h], xyz[centro], eixo, giros[g]);
      });
      // Um empurrão mínimo evita que a otimização pare num ponto de sela, por simetria.
      gravarXyz(mol, xyz.map((ponto) => ponto.map((v) => v + (sortear() - 0.5) * EMPURRAO)));
      const campo = criarCampo(mol);
      const convergiu = campo.minimise({ maxIts: 10000 }) === 0;
      // null se a dobra inverteu um centro estereogênico: essa geometria é descartada.
      const final = convergiu ? Simetria.uniformizar({ atomos, ligacoes }, xyzModelo, lerXyz(mol)) : null;
      // Num centro muito achatado, só esta segunda conferência percebe a troca de isômero.
      const certa = final && ehOIsomeroEscrito(smiles, { atomos, ligacoes, conformeros: [{ xyz: final }] });
      if (convergiu && !certa) trocadas += 1;
      if (certa) {
        let valor;
        formas.push({
          energia: campo.getTotalEnergy(),
          xyz: final,
          distancias: distancias(atomos, final),
          lado: () => (valor ??= lado(atomos, final, polares)), // caro: só se for preciso
        });
      }
      aoProgredir((feitas + 1) / tarefas.length);
      await pausa();
    }
    if (formas.length === 0 && trocadas > 0) throw new Validacao.MoleculaRecusada("montagem");
    if (formas.length === 0) throw new Error("Nenhuma geometria válida depois da otimização.");

    formas.sort((a, b) => a.energia - b.energia);
    const minimo = formas[0].energia;
    const unicas = [];
    for (const forma of formas) {
      if (forma.energia - minimo > JANELA_ENERGIA) break;
      if (!unicas.some((outra) => mesmaForma(forma, outra))) unicas.push(forma);
    }
    const conformeros = unicas.map(({ energia, xyz }) => ({
      energia: energia - minimo,
      peso: 1 / Simetria.numeroDeSimetria(atomos, xyz),
      xyz,
    }));
    const molecula = {
      id: `smiles:${smiles}`,
      nome: smiles,
      smiles,
      atomos,
      ligacoes,
      conformeros,
      paresSemMedia: [],
      nomes: {},
      referencia: null,
      // Uma molécula igual ao seu espelho não tem enantiômero: o aviso não se aplica.
      avisos: [
        ...avisos.filter((a) => a !== "centro" || !Simetria.igualAoEspelho({ atomos, ligacoes }, xyzModelo)),
        ...(parcial || incompletas ? ["busca"] : []),
      ],
    };
    Object.assign(molecula, Simetria.analisar(molecula));
    return { ...molecula, parInicial: Calculo.primeiroPar(molecula) };
  }

  // Arquivo molfile (formato padrão de estruturas) com as coordenadas 3D de um confôrmero.
  function molfile({ atomos, ligacoes, conformeros }, conformero) {
    const campo = (valor, largura) => String(valor).padStart(largura);
    const linhas = conformeros[conformero].xyz.map(
      (ponto, i) => `${ponto.map((v) => campo(v.toFixed(4), 10)).join("")} ${atomos[i].padEnd(3)} 0  0  0  0  0  0`
    );
    const uniao = ligacoes.map(([a, b, ordem]) => `${campo(a + 1, 3)}${campo(b + 1, 3)}${campo(ordem, 3)}  0`);
    return [
      "", "  calculadora          3D", "",
      `${campo(atomos.length, 3)}${campo(ligacoes.length, 3)}  0  0  1  0  0  0  0  0999 V2000`,
      ...linhas, ...uniao, "M  END", "",
    ].join("\n");
  }

  // Identificador da estrutura, com a estereoquímica lida nas coordenadas 3D.
  const idDaGeometria = (mol, conformero) => OCL.Molecule.fromMolfile(molfile(mol, conformero)).getIDCode();
  const idDoSmiles = (smiles) => OCL.Molecule.fromSmiles(smiles).getIDCode();

  return { gerar, podeMontar, pausa, idDaGeometria, idDoSmiles };
})();

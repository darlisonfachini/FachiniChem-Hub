// Lê e escreve XYZ e monta a geometria aproximada de um SMILES. Usa o OpenChemLib (OCL) só para o SMILES.
const Geometria = (() => {
  const TENTATIVAS = 10;
  const MUITOS_ATOMOS = 40; // acima disto, cada tentativa leva perto de um segundo
  const SEMENTE = 42; // fixa, para o mesmo SMILES dar sempre a mesma geometria

  // Aceita o formato XYZ completo ou só as linhas dos átomos.
  function lerXyz(texto) {
    const linhas = texto.split(/\r?\n/).map(linha => linha.trim());
    const primeira = linhas.findIndex(Boolean);
    if (primeira < 0) throw new Error("O XYZ está vazio. Cole uma linha por átomo: símbolo, x, y e z.");
    const comCabecalho = /^\d+$/.test(linhas[primeira]);
    const inicio = comCabecalho ? primeira + 2 : primeira;
    const atomos = [];
    for (let i = inicio; i < linhas.length; i++) {
      if (linhas[i]) atomos.push(lerLinha(linhas[i], i + 1));
    }
    if (comCabecalho && atomos.length !== Number(linhas[primeira])) {
      throw new Error(`O XYZ anuncia ${linhas[primeira]} átomos, mas tem ${atomos.length}.`);
    }
    return atomos;
  }

  function lerLinha(linha, numero) {
    const [nome, ...valores] = linha.split(/\s+/);
    const [x, y, z] = valores.slice(0, 3).map(Numeros.ler);
    if (!/^[a-z]{1,2}$/i.test(nome) || [x, y, z].some(valor => valor === null || valor === undefined)) {
      throw new Error(`Não entendi a linha ${numero} do XYZ. Ela precisa ter o símbolo do elemento e três coordenadas.`);
    }
    return { simbolo: nome[0].toUpperCase() + nome.slice(1).toLowerCase(), x, y, z };
  }

  function escreverXyz(atomos, comentario = "") {
    const linhas = atomos.map(({ simbolo, x, y, z }) => [simbolo, ...[x, y, z].map(valor => valor.toFixed(6))].join(" "));
    return `${atomos.length}\n${comentario}\n${linhas.join("\n")}\n`;
  }

  // Lê o SMILES e recusa o que a conta não aceita, antes do trabalho de montar em 3D.
  function lerSmiles(smiles) {
    const limpo = smiles.trim();
    if (!limpo) throw new Error("Escreva um SMILES, como CCO para o etanol.");
    if (limpo.includes(".")) throw new Error("Use só uma molécula por vez. Em um sal, escolha só um dos íons: o ponto separa as partes no SMILES.");
    if (!Busca.ehSmiles(limpo)) throw new Error("Não entendi este SMILES. Confira parênteses, anéis e símbolos.");
    const molecula = OCL.Molecule.fromSmiles(limpo);
    if (molecula.isFragment()) throw new Error("O SMILES tem um átomo indefinido, como *. Troque por um elemento.");
    molecula.addImplicitHydrogens();
    const indices = Array.from({ length: molecula.getAllAtoms() }, (_, i) => i);
    const carga = indices.reduce((soma, i) => soma + molecula.getAtomCharge(i), 0);
    const atomos = indices.map(i => ({ simbolo: molecula.getAtomLabel(i) }));
    const cheio = indices.find(i => molecula.getFreeValence(i) < 0);
    if (cheio !== undefined) throw new Error(`Há um átomo de ${atomos[cheio].simbolo} com ligações demais. Confira a estrutura.`);
    if (indices.some(i => molecula.getAtomRadical(i))) throw new Error("A molécula tem elétrons desemparelhados. A conta só trabalha com elétrons em pares.");
    Calculo.conferirComposicao(atomos, carga);
    return { molecula, atomos, carga };
  }

  const respirar = () => new Promise(certo => setTimeout(certo, 0));

  // Devolve { atomos, carga, modo }. "modo" diz como a geometria foi feita: "campo" (MMFF94), "dados" (dois átomos,
  // distância experimental) ou "sem-campo" (só o gerador, quando o MMFF94 não tem parâmetros).
  // "seguir()" falso interrompe: montar uma molécula grande leva alguns segundos.
  async function deSmiles(smiles, seguir = () => true) {
    const { molecula, atomos, carga } = lerSmiles(smiles);
    if (atomos.length === 1) return { atomos: [{ simbolo: atomos[0].simbolo, x: 0, y: 0, z: 0 }], carga, modo: "dados" };
    if (atomos.length === 2) {
      const distancia = Dados.DIATOMICAS[Calculo.chave(atomos, carga)];
      if (!distancia) throw new Error("Não tenho a distância desta molécula de dois átomos. Use as coordenadas XYZ.");
      return { atomos: atomos.map(({ simbolo }, i) => ({ simbolo, x: 0, y: 0, z: i * distancia })), carga, modo: "dados" };
    }
    let melhor = null;
    try {
      const gerador = new OCL.ConformerGenerator(SEMENTE);
      if (gerador.initializeConformers(molecula)) melhor = await procurarMelhor(gerador, atomos.length > MUITOS_ATOMOS ? 3 : TENTATIVAS, seguir);
    } catch {
      melhor = null;
    }
    if (!melhor) throw new Error("Não consegui montar esta molécula em 3D. Use as coordenadas XYZ, feitas em outro programa.");
    const { conformero, modo } = melhor;
    return {
      carga, modo,
      atomos: deitar(Array.from({ length: conformero.getAllAtoms() }, (_, i) => ({
        simbolo: conformero.getAtomLabel(i),
        x: conformero.getAtomX(i), y: conformero.getAtomY(i), z: conformero.getAtomZ(i)
      })))
    };
  }

  // Gira a molécula para o comprimento ficar em x e a espessura em z. Em diagonal, a caixa do desenho dos orbitais
  // ficaria com muito mais pontos vazios. Os três eixos formam um giro puro: a quiralidade não muda.
  function deitar(atomos) {
    const pontos = atomos.map(({ x, y, z }) => [x, y, z]);
    const centro = [0, 1, 2].map(i => pontos.reduce((soma, ponto) => soma + ponto[i], 0) / pontos.length);
    const soltos = pontos.map(ponto => ponto.map((valor, i) => valor - centro[i]));
    const projetar = (ponto, eixo) => ponto.reduce((soma, valor, i) => soma + valor * eixo[i], 0);
    const unitario = eixo => { const tamanho = Math.hypot(...eixo); return eixo.map(valor => valor / tamanho); };
    const cruzar = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
    // Direção de maior espalhamento, pelo método da potência, sem a parte que fica sobre "fora".
    const maior = fora => {
      const limpar = eixo => fora ? eixo.map((valor, i) => valor - projetar(eixo, fora) * fora[i]) : eixo;
      const partidas = [[1, 0.3, 0.2], [0.2, 1, 0.3], [0.3, 0.2, 1]].map(eixo => unitario(limpar(eixo)));
      const espalhamento = eixo => soltos.reduce((soma, ponto) => soma + projetar(ponto, eixo) ** 2, 0);
      let eixo = partidas.reduce((a, b) => espalhamento(b) > espalhamento(a) ? b : a);
      for (let volta = 0; volta < 200; volta++) {
        const novo = limpar([0, 1, 2].map(i => soltos.reduce((soma, ponto) => soma + projetar(ponto, eixo) * ponto[i], 0)));
        if (Math.hypot(...novo) < 1e-9) break; // molécula linear: não há segunda direção
        eixo = unitario(novo);
      }
      return eixo;
    };
    const x = maior(null);
    const y = maior(x);
    const eixos = [x, y, cruzar(x, y)];
    return atomos.map(({ simbolo }, i) => {
      const [novoX, novoY, novoZ] = eixos.map(eixo => projetar(soltos[i], eixo));
      return { simbolo, x: novoX, y: novoY, z: novoZ };
    });
  }

  // O confôrmero de menor energia MMFF94 entre alguns. É uma geometria aproximada.
  async function procurarMelhor(gerador, tentativas, seguir) {
    let melhor = null;
    for (let i = 0; i < tentativas && seguir(); i++) {
      const conformero = gerador.getNextConformerAsMolecule();
      if (!conformero) break;
      const energia = relaxar(conformero);
      if (energia === null) return { conformero, modo: "sem-campo" };
      if (!melhor || energia < melhor.energia) melhor = { energia, conformero, modo: "campo" };
      await respirar();
    }
    return melhor;
  }

  // null: o campo de força não tem parâmetros para esta molécula.
  function relaxar(conformero) {
    try {
      const campo = new OCL.ForceFieldMMFF94(conformero, "MMFF94");
      campo.minimise({ maxIts: 10000 });
      const energia = campo.getTotalEnergy();
      return Number.isFinite(energia) ? energia : null;
    } catch {
      return null;
    }
  }

  return { lerXyz, escreverXyz, lerSmiles, deSmiles, deitar };
})();

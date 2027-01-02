// Contas em volta do OCC: o que pode ser calculado, quanto demora e como ler a resposta. Não toca na página.
// "atomos" é uma lista de { simbolo, x, y, z }, em ångström.
const Calculo = (() => {
  const EV_POR_HARTREE = 27.211386;
  // Limites medidos em 01/01/2027: com 306 funções, B3LYP/6-31G no modo rápido levou 16 minutos.
  const MAXIMO_DE_FUNCOES = 300;
  const CARGA_MAXIMA = 2;
  const DISTANCIA_MINIMA = 0.5; // Å; a ligação mais curta que existe, a do H₂, tem 0,74
  const DISTANCIA_SOLTA = 3; // Å; mais longe que isto do vizinho, o átomo não está ligado
  const TAMANHO_MAXIMO = 25; // Å
  const MESMA_ENERGIA = 1e-4; // hartree
  const DIFERENCA_SUSPEITA = 0.02; // hartree entre HOMO e LUMO

  const BASES = { "sto-3g": "STO-3G", "6-31g": "6-31G", "6-31g(d,p)": "6-31G(d,p)", "def2-svp": "def2-SVP" };
  // Quando a conta para: mudança relativa da energia e erro do campo. "normal" é o padrão da biblioteca.
  // No modo rápido, a cafeína (HF/STO-3G) mudou 0,00001 hartree na energia e 0,002 eV nos orbitais.
  const PRECISAO = { normal: { energia: 1e-6, erro: 1e-5 }, rapido: { energia: 1e-5, erro: 1e-3 } };

  // Funções de base por átomo. Nas 6-31G, cada camada d tem 6 funções; na STO-3G e na def2-SVP, 5.
  const ELEMENTOS = {
    H: { numero: 1, funcoes: { "sto-3g": 1, "6-31g": 2, "6-31g(d,p)": 5, "def2-svp": 5 } },
    C: { numero: 6, funcoes: { "sto-3g": 5, "6-31g": 9, "6-31g(d,p)": 15, "def2-svp": 14 } },
    N: { numero: 7, funcoes: { "sto-3g": 5, "6-31g": 9, "6-31g(d,p)": 15, "def2-svp": 14 } },
    O: { numero: 8, funcoes: { "sto-3g": 5, "6-31g": 9, "6-31g(d,p)": 15, "def2-svp": 14 } },
    F: { numero: 9, funcoes: { "sto-3g": 5, "6-31g": 9, "6-31g(d,p)": 15, "def2-svp": 14 } },
    P: { numero: 15, funcoes: { "sto-3g": 9, "6-31g": 13, "6-31g(d,p)": 19, "def2-svp": 18 } },
    S: { numero: 16, funcoes: { "sto-3g": 9, "6-31g": 13, "6-31g(d,p)": 19, "def2-svp": 18 } },
    Cl: { numero: 17, funcoes: { "sto-3g": 9, "6-31g": 13, "6-31g(d,p)": 19, "def2-svp": 18 } },
    Br: { numero: 35, funcoes: { "sto-3g": 18, "6-31g": 29, "6-31g(d,p)": 35, "def2-svp": 32 } },
    // Na def2-SVP, os 28 elétrons internos do iodo viram um potencial. Não há 6-31G para ele.
    I: { numero: 53, internos: { "def2-svp": 28 }, funcoes: { "sto-3g": 27, "def2-svp": 26 } }
  };

  // Têm número par de elétrons, mas dois ficam desemparelhados no estado fundamental.
  // A conta, que só trabalha com pares, daria um resultado errado sem aviso.
  // A chave é a fórmula de Hill e a carga.
  const DESEMPARELHADAS = new Set([
    ...["C", "O", "S", "O2", "S2", "OS", "CH2", "HN", "HP", "FN", "FP", "ClN", "ClP", "BrN", "BrP", "IN", "IP"].map(formula => `${formula}:0`),
    ...["N", "P", "F", "Cl", "Br", "I", "HO", "HS", "FO", "ClO", "BrO", "IO", "H2N"].map(formula => `${formula}:1`),
    ...["N", "P", "NO", "NS", "CH"].map(formula => `${formula}:-1`)
  ]);

  const somar = (atomos, valorDe) => atomos.reduce((soma, { simbolo }) => soma + valorDe(ELEMENTOS[simbolo]), 0);
  const contarEletrons = (atomos, carga = 0) => somar(atomos, elemento => elemento.numero) - carga;
  const contarFuncoes = (atomos, base) => somar(atomos, elemento => elemento.funcoes[base]);
  // Elétrons que a base troca por um potencial: não entram na conta.
  const eletronsInternos = (atomos, base) => somar(atomos, elemento => (elemento.internos && elemento.internos[base]) || 0);
  const paraEV = hartree => hartree * EV_POR_HARTREE;

  // Ordem de Hill: C e H primeiro, se há carbono; o resto em ordem alfabética.
  function contagem(atomos) {
    const quantos = {};
    for (const { simbolo } of atomos) quantos[simbolo] = (quantos[simbolo] || 0) + 1;
    const posicao = simbolo => quantos.C ? { C: "0", H: "1" }[simbolo] || simbolo : simbolo;
    return Object.keys(quantos).sort((a, b) => posicao(a) < posicao(b) ? -1 : 1).map(simbolo => [simbolo, quantos[simbolo]]);
  }

  function formula(atomos, carga = 0) {
    const trocar = (numero, sinais) => [...String(numero)].map(digito => sinais[digito]).join("");
    const emCima = (Math.abs(carga) > 1 ? trocar(Math.abs(carga), "⁰¹²³⁴⁵⁶⁷⁸⁹") : "") + (carga > 0 ? "⁺" : "⁻");
    return contagem(atomos).map(([simbolo, numero]) => simbolo + (numero > 1 ? trocar(numero, "₀₁₂₃₄₅₆₇₈₉") : "")).join("") + (carga ? emCima : "");
  }

  const chave = (atomos, carga) => `${contagem(atomos).map(([simbolo, numero]) => simbolo + (numero > 1 ? numero : "")).join("")}:${carga}`;

  // Só o que depende da composição. Serve antes de existir uma geometria.
  function conferirComposicao(atomos, carga = 0) {
    const estranho = atomos.find(({ simbolo }) => !Object.hasOwn(ELEMENTOS, simbolo));
    if (estranho) throw new Error(`${estranho.simbolo} não está entre os elementos aceitos: ${Object.keys(ELEMENTOS).join(", ")}.`);
    if (!Number.isInteger(carga) || Math.abs(carga) > CARGA_MAXIMA) throw new Error("A carga total precisa ser um número inteiro de −2 a +2.");
    const eletrons = contarEletrons(atomos, carga);
    if (eletrons < 2) throw new Error("Esta espécie não tem elétrons suficientes para a conta. São precisos pelo menos 2.");
    if (eletrons % 2) throw new Error(`${formula(atomos, carga)} tem um número ímpar de elétrons (${eletrons}). A conta só trabalha com todos os elétrons em pares. Confira a carga.`);
    if (DESEMPARELHADAS.has(chave(atomos, carga))) throw new Error(`${formula(atomos, carga)} tem dois elétrons desemparelhados. A conta só trabalha com elétrons em pares e daria um resultado errado.`);
  }

  // O que também depende da base: se ela existe para os elementos e se a conta cabe no navegador.
  function conferirBase(atomos, base) {
    const sem = atomos.find(({ simbolo }) => !ELEMENTOS[simbolo].funcoes[base]);
    if (sem) throw new Error(`A base ${BASES[base]} não existe para ${sem.simbolo}. Use STO-3G ou def2-SVP.`);
    const funcoes = contarFuncoes(atomos, base);
    if (funcoes <= MAXIMO_DE_FUNCOES) return;
    const menor = contarFuncoes(atomos, "sto-3g");
    throw new Error(`Esta conta teria ${funcoes} funções de base, e o limite no navegador é ${MAXIMO_DE_FUNCOES}. `
      + (menor <= MAXIMO_DE_FUNCOES ? `Com a STO-3G seriam ${menor}, e cabe.` : "A molécula é grande demais até para a menor base."));
  }

  function conferir(atomos, carga = 0) {
    conferirComposicao(atomos, carga);
    for (let i = 0; i < atomos.length; i++) for (let j = 0; j < i; j++) {
      if (distancia(atomos[i], atomos[j]) < DISTANCIA_MINIMA) {
        throw new Error(`Os átomos ${j + 1} e ${i + 1} estão perto demais (menos de 0,5 Å). Confira as coordenadas, que precisam estar em ångström.`);
      }
    }
    for (const eixo of ["x", "y", "z"]) {
      const valores = atomos.map(atomo => atomo[eixo]);
      if (Math.max(...valores) - Math.min(...valores) > TAMANHO_MAXIMO) throw new Error("A molécula está espalhada por mais de 25 Å. Confira as coordenadas, que precisam estar em ångström.");
    }
  }

  const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

  // Coordenadas em outra unidade costumam aparecer assim: átomos longe de todos os outros.
  function temAtomoSolto(atomos) {
    return atomos.length > 1 && atomos.some(atomo => atomos.every(outro => outro === atomo || distancia(atomo, outro) > DISTANCIA_SOLTA));
  }

  // Segundos por etapa, para 100 funções, medidos no Chromium em 02/01/2027: uma parte cresce com o
  // cubo do número de funções; a outra, só da DFT, é a grade de pontos e cresce com o quadrado.
  const CUSTO = {
    "sto-3g": { campo: 5.8, grade: 1.3 },
    "6-31g": { campo: 3.0, grade: 0.7 },
    "6-31g(d,p)": { campo: 1.24, grade: 0.48 },
    "def2-svp": { campo: 1.14, grade: 0.3 }
  };
  const ETAPAS = { normal: 10, rapido: 7 };

  function estimarSegundos(atomos, metodo, base, rapido = false) {
    const centenas = contarFuncoes(atomos, base) / 100;
    const { campo, grade } = CUSTO[base];
    const etapa = campo * centenas ** 3 + (metodo === "hf" ? 0 : grade * centenas ** 2);
    return etapa * ETAPAS[rapido ? "rapido" : "normal"];
  }

  // Quanto falta, de 0 a 1, pelo erro da etapa: ele cai em potências de 10 até o limite.
  function avanco(primeiro, erro, limite) {
    const caminho = Math.log(primeiro / limite);
    return caminho > 0 && erro > 0 ? Math.min(0.99, Math.max(0, Math.log(primeiro / erro) / caminho)) : 0;
  }

  function fronteira({ orbitais, ocupados }) {
    const homo = orbitais[ocupados - 1];
    // Uma base pequena pode não deixar nenhum orbital vazio.
    const lumo = ocupados < orbitais.length ? orbitais[ocupados] : null;
    const diferenca = lumo === null ? null : lumo - homo;
    return { homo, lumo, diferenca, suspeita: diferenca !== null && diferenca < DIFERENCA_SUSPEITA };
  }

  function mesmaEnergia({ orbitais }, indice) {
    return orbitais.flatMap((energia, i) => Math.abs(energia - orbitais[indice]) < MESMA_ENERGIA ? [i] : []);
  }

  function nomeDoOrbital(indice, ocupados) {
    const passo = indice - (ocupados - 1);
    if (passo <= 0) return passo === 0 ? "HOMO" : `HOMO−${-passo}`;
    return passo === 1 ? "LUMO" : `LUMO+${passo - 1}`;
  }

  return {
    MAXIMO_DE_FUNCOES, BASES, PRECISAO, ELEMENTOS, chave, conferirBase, eletronsInternos, contarEletrons, contarFuncoes, paraEV, formula, conferirComposicao, conferir, temAtomoSolto,
    estimarSegundos, avanco, fronteira, mesmaEnergia, nomeDoOrbital
  };
})();

// Composição em massa, padrão isotópico e estados de oxidação, a partir do MOL. Também calcula a
// fórmula empírica a partir das porcentagens. Precisa de isotopos.js.
const Composicao = (() => {
  class ErroDeAnalise extends Error {
    constructor(mensagem, falta = null) {
      super(mensagem);
      this.falta = falta; // porcentagem que falta para 100, quando pode ser oxigênio
    }
  }

  const SIMBOLO = Object.fromEntries(Object.entries(ELEMENTOS).map(([simbolo, { z }]) => [z, simbolo]));
  const ELETRON = 0.000548579909; // u

  // Eletronegatividades de Pauling, a escala dos livros de química geral.
  const PAULING = {
    H: 2.2, Li: 0.98, Be: 1.57, B: 2.04, C: 2.55, N: 3.04, O: 3.44, F: 3.98, Na: 0.93, Mg: 1.31, Al: 1.61, Si: 1.9,
    P: 2.19, S: 2.58, Cl: 3.16, K: 0.82, Ca: 1, Sc: 1.36, Ti: 1.54, V: 1.63, Cr: 1.66, Mn: 1.55, Fe: 1.83, Co: 1.88,
    Ni: 1.91, Cu: 1.9, Zn: 1.65, Ga: 1.81, Ge: 2.01, As: 2.18, Se: 2.55, Br: 2.96, Kr: 3, Rb: 0.82, Sr: 0.95, Y: 1.22,
    Zr: 1.33, Nb: 1.6, Mo: 2.16, Tc: 1.9, Ru: 2.2, Rh: 2.28, Pd: 2.2, Ag: 1.93, Cd: 1.69, In: 1.78, Sn: 1.96, Sb: 2.05,
    Te: 2.1, I: 2.66, Xe: 2.6, Cs: 0.79, Ba: 0.89, La: 1.1, Ce: 1.12, Hf: 1.3, Ta: 1.5, W: 2.36, Re: 1.9, Os: 2.2,
    Ir: 2.2, Pt: 2.28, Au: 2.54, Hg: 2, Tl: 1.62, Pb: 2.33, Bi: 2.02, U: 1.38,
  };

  // Ordem de Hill: C, H e o resto em ordem alfabética. Sem carbono, tudo em ordem alfabética.
  function emOrdemDeHill(simbolos) {
    const primeiros = simbolos.includes("C") ? ["C", "H"] : [];
    const posicao = (s) => (primeiros.includes(s) ? primeiros.indexOf(s) : primeiros.length);
    return [...simbolos].sort((a, b) => posicao(a) - posicao(b) || (a < b ? -1 : 1));
  }

  // Átomos e ligações do RDKit, com as ligações aromáticas já em simples e duplas.
  function estrutura(molfile, bibliotecas) {
    return Leitura.comRDKit(bibliotecas, molfile, (mol) => {
      const { defaults, molecules } = JSON.parse(mol.get_json());
      const { atoms, bonds = [] } = molecules[0];
      return {
        atomos: atoms.map((a) => {
          const { z, impHs, chg, isotope } = { ...defaults.atom, ...a };
          return { elemento: SIMBOLO[z], hidrogenios: impHs, carga: chg, isotopo: isotope };
        }),
        ligacoes: bonds.map((b) => ({ ...defaults.bond, ...b })).map(({ bo, atoms: [a, b] }) => ({ ordem: bo, a, b })),
      };
    });
  }

  // Quantos átomos de cada espécie, como "C" ou "C 13" (isótopo marcado).
  function contarEspecies(atomos) {
    const especies = new Map();
    const somar = (elemento, isotopo, n) => {
      const chave = `${elemento} ${isotopo}`;
      const especie = especies.get(chave) ?? { elemento, isotopo, n: 0 };
      especie.n += n;
      if (especie.n) especies.set(chave, especie);
    };
    for (const { elemento, isotopo, hidrogenios } of atomos) {
      somar(elemento, isotopo, 1);
      somar("H", 0, hidrogenios);
    }
    return [...especies.values()];
  }

  const isotopo = (elemento, a) => ELEMENTOS[elemento].isotopos.find(([numero]) => numero === a);

  // Devolve [{ elemento, n, porcentagem }] ou null se faltar a massa de um isótopo.
  function elementar(especies) {
    const porElemento = {};
    let total = 0;
    for (const { elemento, isotopo: a, n } of especies) {
      const massa = n * (a ? isotopo(elemento, a)?.[1] : ELEMENTOS[elemento].massa);
      if (!massa) return null;
      total += massa;
      porElemento[elemento] ??= { elemento, n: 0, massa: 0 };
      porElemento[elemento].n += n;
      porElemento[elemento].massa += massa;
    }
    return emOrdemDeHill(Object.keys(porElemento)).map((e) => {
      const { elemento, n, massa } = porElemento[e];
      return { elemento, n, porcentagem: (100 * massa) / total };
    });
  }

  // Uma distribuição é um Map: número de massa -> [probabilidade, soma de probabilidade x massa].
  // As combinações de mesmo número de massa se somam, como num espectro de baixa resolução.
  function combinar(p, q) {
    const soma = new Map();
    for (const [a, [pa, ma]] of p) {
      for (const [b, [pb, mb]] of q) {
        const prob = pa * pb;
        if (prob < 1e-12) continue;
        const pico = soma.get(a + b) ?? [0, 0];
        soma.set(a + b, [pico[0] + prob, pico[1] + ma * pb + mb * pa]);
      }
    }
    return soma;
  }

  function elevar(base, n) {
    let resultado = new Map([[0, [1, 0]]]);
    for (let quadrado = base; n; n >>= 1) {
      if (n & 1) resultado = combinar(resultado, quadrado);
      if (n > 1) quadrado = combinar(quadrado, quadrado);
    }
    return resultado;
  }

  // Devolve { picos: [{ delta, massa, intensidade }], carga } ou null se um elemento não tiver
  // isótopos naturais. delta: distância até o pico M, o dos isótopos mais comuns (ou marcados).
  // massa: em u; num íon, é a razão m/z. intensidade: em % do pico mais alto.
  function padraoIsotopico(especies, carga) {
    let distribuicao = new Map([[0, [1, 0]]]);
    let m = 0;
    for (const { elemento, isotopo: a, n } of especies) {
      const usados = a ? [isotopo(elemento, a)].filter(Boolean) : ELEMENTOS[elemento].isotopos.filter(([, , p]) => p > 0);
      if (!usados.length) return null;
      const total = usados.reduce((s, [, , p]) => s + p, 0);
      const base = new Map(usados.map(([numero, massa, p]) => {
        const prob = a ? 1 : p / total;
        return [numero, [prob, prob * massa]];
      }));
      m += n * usados.reduce((maior, i) => (i[2] > maior[2] ? i : maior))[0];
      distribuicao = combinar(distribuicao, elevar(base, n));
    }
    const maior = Math.max(...[...distribuicao.values()].map(([p]) => p));
    const picos = [...distribuicao]
      .map(([numero, [p, soma]]) => ({
        delta: numero - m,
        massa: (soma / p - carga * ELETRON) / Math.max(1, Math.abs(carga)),
        intensidade: (100 * p) / maior,
      }))
      .filter(({ intensidade }) => intensidade >= 0.1)
      .sort((a, b) => a.delta - b.delta);
    return { picos, carga };
  }

  // Os elétrons de cada ligação vão para o átomo mais eletronegativo; entre iguais, um para cada.
  // Devolve [{ elemento, nox, n, atomos }] ou null se faltar uma eletronegatividade.
  // atomos: índices no MOL; no H, os dos átomos que o carregam.
  function estadosDeOxidacao({ atomos, ligacoes }) {
    if (!atomos.every(({ elemento }) => elemento in PAULING)) return null;
    const puxa = (a, b) => Math.sign(PAULING[a] - PAULING[b]); // 1 quando `a` fica com os elétrons
    const nox = atomos.map(({ elemento, carga, hidrogenios }) => carga - hidrogenios * puxa(elemento, "H"));
    for (const { ordem, a, b } of ligacoes) {
      if (ordem > 4) continue; // ligação dativa: o par já é do doador
      const lado = puxa(atomos[a].elemento, atomos[b].elemento);
      nox[a] -= ordem * lado;
      nox[b] += ordem * lado;
    }
    const grupos = new Map();
    const somar = (elemento, valor, n, atomo) => {
      const chave = `${elemento} ${valor}`;
      const grupo = grupos.get(chave) ?? { elemento, nox: valor, n: 0, atomos: [] };
      grupo.n += n;
      if (!grupo.atomos.includes(atomo)) grupo.atomos.push(atomo);
      grupos.set(chave, grupo);
    };
    atomos.forEach(({ elemento, hidrogenios }, i) => {
      somar(elemento, nox[i] + 0, 1, i);
      if (hidrogenios) somar("H", puxa(elemento, "H") + 0, hidrogenios, i);
    });
    const ordem = emOrdemDeHill([...new Set([...grupos.values()].map((g) => g.elemento))]);
    return [...grupos.values()].sort((a, b) => ordem.indexOf(a.elemento) - ordem.indexOf(b.elemento) || a.nox - b.nox);
  }

  // Devolve null se o RDKit não ler o MOL.
  function calcular(molfile, bibliotecas) {
    const lida = estrutura(molfile, bibliotecas);
    if (!lida) return null;
    const especies = contarEspecies(lida.atomos);
    const carga = lida.atomos.reduce((soma, a) => soma + a.carga, 0);
    return {
      elementar: elementar(especies),
      padrao: padraoIsotopico(especies, carga),
      oxidacao: estadosDeOxidacao(lida),
    };
  }

  // --- Fórmula empírica ---
  const LIMITE = 0.4; // diferença aceita em análise elementar, em pontos de porcentagem
  const MAIOR_FATOR = 12;

  // "C 40,0; H 6,7; O 53,3" -> { C: 40, H: 6.7, O: 53.3 }
  function lerAnalise(texto) {
    const analise = {};
    const resto = texto.replace(/([A-Za-z]{1,2})\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*%?/g, (_, lido, numero) => {
      const simbolo = lido[0].toUpperCase() + lido.slice(1).toLowerCase();
      if (!Object.hasOwn(ELEMENTOS, simbolo)) throw new ErroDeAnalise(`Não conheço o elemento "${lido}".`);
      if (Object.hasOwn(analise, simbolo)) throw new ErroDeAnalise(`O elemento ${simbolo} aparece duas vezes.`);
      analise[simbolo] = Number(numero.replace(",", "."));
      if (!analise[simbolo]) throw new ErroDeAnalise(`A porcentagem de ${simbolo} precisa ser maior que zero.`);
      return "";
    });
    if (!Object.keys(analise).length || /[^\s;,.|/]/.test(resto)) {
      throw new ErroDeAnalise("Escreva cada elemento com a sua porcentagem, como C 40,0; H 6,7; O 53,3.");
    }
    return analise;
  }

  const massaDe = (atomos) => Object.entries(atomos).reduce((soma, [e, n]) => soma + n * ELEMENTOS[e].massa, 0);
  const escrever = (atomos) => emOrdemDeHill(Object.keys(atomos)).map((e) => e + (atomos[e] > 1 ? atomos[e] : "")).join("");
  const vezes = (atomos, k) => Object.fromEntries(Object.entries(atomos).map(([e, n]) => [e, n * k]));

  // massaMolar é opcional. Devolve { empirica, massa, linhas, aproximada, molecular }.
  function formulaEmpirica(texto, massaMolar = null) {
    const analise = lerAnalise(texto);
    const elementos = emOrdemDeHill(Object.keys(analise));
    const soma = elementos.reduce((s, e) => s + analise[e], 0);
    const comUma = (n) => n.toFixed(1).replace(".", ",");
    if (soma > 101) throw new ErroDeAnalise(`As porcentagens somam ${comUma(soma)}%, mais que 100%.`);
    if (soma < 99) {
      const falta = "O" in analise ? null : 100 - soma;
      throw new ErroDeAnalise(`As porcentagens somam ${comUma(soma)}%. Faltam ${comUma(100 - soma)}%.`, falta);
    }
    const mols = Object.fromEntries(elementos.map((e) => [e, analise[e] / ELEMENTOS[e].massa]));
    const menor = Math.min(...Object.values(mols));
    // Primeiro exige proporções quase inteiras. Se nenhuma servir, aceita a mais simples dentro do limite.
    for (const folga of [0.1, 0.5]) {
      for (let fator = 1; fator <= MAIOR_FATOR; fator++) {
        const proporcoes = elementos.map((e) => (mols[e] / menor) * fator);
        if (proporcoes.some((r) => Math.abs(r - Math.round(r)) > folga)) continue;
        const atomos = Object.fromEntries(elementos.map((e, i) => [e, Math.round(proporcoes[i])]));
        const massa = massaDe(atomos);
        const calculada = (e) => (100 * atomos[e] * ELEMENTOS[e].massa) / massa;
        if (!elementos.every((e) => Math.abs(calculada(e) - analise[e]) <= LIMITE)) continue;
        const linhas = elementos.map((e) => ({
          elemento: e, medida: analise[e], mols: mols[e], razao: mols[e] / menor, atomos: atomos[e], calculada: calculada(e),
        }));
        return { empirica: escrever(atomos), massa, linhas, aproximada: folga > 0.1, molecular: molecular(atomos, massa, massaMolar) };
      }
    }
    throw new ErroDeAnalise(`Nenhuma fórmula simples fica a menos de ${comUma(LIMITE)} ponto dessas porcentagens. Confira os valores.`);
  }

  function molecular(atomos, massa, massaMolar) {
    if (massaMolar === null) return null;
    const k = Math.round(massaMolar / massa);
    // A massa molar costuma vir de uma medida: aceita 5% de diferença.
    if (k < 1 || Math.abs(k * massa - massaMolar) > 0.05 * massaMolar) return { erro: true };
    return { formula: escrever(vezes(atomos, k)), vezes: k, massa: k * massa };
  }

  return { calcular, formulaEmpirica, ErroDeAnalise };
})();

// Junta as listas de dados.js e de mais-dados.js com as espécies que o usuário informar. Sem tela.
const Catalogo = (() => {
  const base = new Map(Object.entries(Dados).map(([nome, item]) => [nome, { ...item, origem: item.linha }]));
  for (const { formula, fase, forma, h, s, g, origem, nome } of MaisDados.especies) {
    base.set(`${formula}(${fase}${forma ? ", " + forma : ""})`, { h, s, g, origem, apelido: nome });
  }
  const proprias = new Map();
  // Outras escritas comuns da mesma substância.
  const OUTRAS = {
    HCOOH: "HCO2H", CH2O2: "HCO2H", CH3CO2H: "CH3COOH", CH3CH2OH: "C2H5OH", CH3CH3: "C2H6", CH2CH2: "C2H4", CHCH: "C2H2", HCCH: "C2H2",
    CH2O: "HCHO", H2CO: "HCHO", CH3OCH3: "(CH3)2O", "(NH2)2CO": "CO(NH2)2", NH2CONH2: "CO(NH2)2", KSCN: "KCNS", CH3CH2CH3: "C3H8",
    HCOOCH3: "HCO2CH3", C6H5CH3: "C7H8", CH3COCH3: "C3H6O", CH3COONa: "NaCH3CO2", NaCH3COO: "NaCH3CO2", HOCH2CH2OH: "(CH2OH)2",
    "CaMg(CO3)2": "CaCO3·MgCO3", NH2NH2: "N2H4"
  };
  const separar = nome => nome.match(/^(.*)\((s|l|g)(?:, ([^()]*))?\)$/).slice(1);

  function todos() {
    return new Map([...base, ...proprias]);
  }
  const buscar = nome => proprias.get(nome) || base.get(nome) || null;
  function formas(nome) {
    const [formula, fase] = separar(nome);
    const inicio = `${formula}(${fase}, `;
    return [...todos().keys()].filter(chave => chave.startsWith(inicio)).map(chave => chave.slice(inicio.length, -1));
  }
  const fases = formula => ["s", "l", "g"].filter(fase => buscar(`${formula}(${fase})`) || formas(`${formula}(${fase})`).length);
  // As outras fases e formas da mesma fórmula.
  const irmas = nome => [...todos().keys()].filter(chave => chave !== nome && Equacao.formula(chave) === Equacao.formula(nome));
  const mesmosAtomos = (a, b) => {
    const [x, y] = [Formulas.contar(a, a), Formulas.contar(b, b)];
    return Object.keys(x).length === Object.keys(y).length && Object.keys(x).every(simbolo => x[simbolo] === y[simbolo]);
  };

  // O nome guardado para o que foi escrito, ou um erro que diz o que fazer.
  function achar(nome) {
    if (/\(aq\)$/.test(nome)) throw Error("A lista não tem espécies em água, como " + nome + ". Com elas, use o modo manual e digite o ΔH de cada reação.");
    if (buscar(nome)) return nome;
    const [formula, fase, forma] = separar(nome);
    const outra = OUTRAS[formula];
    if (outra && buscar(`${outra}(${fase}${forma ? ", " + forma : ""})`)) return `${outra}(${fase}${forma ? ", " + forma : ""})`;
    const opcoes = formas(nome);
    if (opcoes.length) {
      throw Error(`${formula}(${fase}) tem mais de uma forma nos dados: escreva ` +
        opcoes.map(opcao => `${formula}(${fase}, ${opcao})`).join(" ou ") + ".");
    }
    const parecidas = [...todos().keys()].filter(chave => mesmosAtomos(Equacao.formula(chave), formula));
    const falta = Object.assign(Error(`${nome} não está na lista.` + (parecidas.length
      ? ` Com os mesmos átomos há ${parecidas.slice(0, 4).join(", ")}: confira a fórmula e a fase.`
      : " Confira a fórmula e a fase, ou informe os dados dela em “Minhas espécies”.")), { falta: nome });
    throw falta;
  }

  // O elemento no estado padrão, com ΔfH° = 0: H2(g), Fe(s), Hg(l).
  const referencias = new Map();
  for (const [nome, item] of base) {
    if (item.h !== 0 || item.g !== 0) continue;
    const atomos = Object.keys(Formulas.contar(Equacao.formula(nome), nome));
    if (atomos.length === 1 && !referencias.has(atomos[0])) referencias.set(atomos[0], nome);
  }

  // Dados do usuário. ΔG° pode ficar em branco: sai de ΔH° e S°, com o S° dos elementos.
  function guardar(nome, { h, s, g }) {
    const calculado = g === null && s !== null;
    if (calculado) {
      let soma = 0;
      for (const [simbolo, n] of Object.entries(Formulas.contar(Equacao.formula(nome), nome))) {
        const elemento = referencias.get(simbolo);
        if (!elemento) { soma = null; break; }
        soma += n / Formulas.contar(Equacao.formula(elemento), elemento)[simbolo] * base.get(elemento).s;
      }
      if (soma !== null) g = Math.round((h - 298.15 * (s - soma) / 1000) * 1000) / 1000;
    }
    proprias.set(nome, { h, s, g, origem: "usuario", calculado });
    return proprias.get(nome);
  }
  const tirar = nome => proprias.delete(nome);

  const apelido = nome => buscar(nome)?.apelido || MaisDados.nomes[Equacao.formula(nome)] || "";
  function origem(nome) {
    const item = buscar(nome);
    if (item.origem === "usuario") return "informado por você";
    return item.origem === "ATcT" ? "ATcT 1.112" : "NBS, linha " + item.origem;
  }
  // Procura por fórmula ou por nome. Primeiro as que começam com o que foi escrito.
  function procurar(texto) {
    const plano = palavra => palavra.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const procura = plano(Equacao.normalizar(texto));
    if (!procura) return [];
    const nomes = [...todos().keys()];
    const comeco = nomes.filter(nome => plano(nome).startsWith(procura));
    const resto = nomes.filter(nome => !comeco.includes(nome) && (plano(nome).includes(procura) || plano(apelido(nome)).includes(procura)));
    return [...comeco.sort((a, b) => a.length - b.length), ...resto.sort((a, b) => Number(!apelido(a)) - Number(!apelido(b)) || a.length - b.length)];
  }
  return { achar, buscar, irmas, formas, fases, referencias, guardar, tirar, proprias, apelido, origem, procurar, total: base.size };
})();

// Números de oxidação e semirreações. Sem tela.
const Redox = (() => {
  // O número de oxidação é guardado multiplicado por UNIDADE, para frações como +8/3 e −8/7 serem inteiras.
  const UNIDADE = 720720;
  const METAIS_NAO = ["H", "B", "C", "N", "O", "F", "Si", "P", "S", "Cl", "Ge", "As", "Se", "Br", "Te", "I", "At", "He", "Ne", "Ar", "Kr", "Xe", "Rn"];
  const ehMetal = (s) => !METAIS_NAO.includes(s);
  const { GRUPO_1, GRUPO_2 } = Ions;

  // Grupos em que dois elementos seriam incógnitas: já se sabe o número de oxidação de cada átomo.
  const GRUPOS = [
    ["S2O8", { S: [[2, 6]], O: [[6, -2], [2, -1]] }],
    ["CH3COO", { C: [[2, 0]], H: [[3, 1]], O: [[2, -2]] }], ["C2H3O2", { C: [[2, 0]], H: [[3, 1]], O: [[2, -2]] }],
    ["Cr2O7", { Cr: [[2, 6]], O: [[7, -2]] }], ["C2O4", { C: [[2, 3]], O: [[4, -2]] }], ["S2O3", { S: [[2, 2]], O: [[3, -2]] }],
    ["ClO4", { Cl: [[1, 7]], O: [[4, -2]] }], ["ClO3", { Cl: [[1, 5]], O: [[3, -2]] }], ["IO3", { I: [[1, 5]], O: [[3, -2]] }], ["BrO3", { Br: [[1, 5]], O: [[3, -2]] }],
    ["MnO4", { Mn: [[1, 7]], O: [[4, -2]] }], ["CrO4", { Cr: [[1, 6]], O: [[4, -2]] }],
    ["SO4", { S: [[1, 6]], O: [[4, -2]] }], ["SO3", { S: [[1, 4]], O: [[3, -2]] }], ["PO4", { P: [[1, 5]], O: [[4, -2]] }],
    ["NO3", { N: [[1, 5]], O: [[3, -2]] }], ["NO2", { N: [[1, 3]], O: [[2, -2]] }], ["CO3", { C: [[1, 4]], O: [[3, -2]] }],
    ["SCN", { S: [[1, -2]], C: [[1, 4]], N: [[1, -3]] }], ["CN", { C: [[1, 2]], N: [[1, -3]] }], ["NH3", { N: [[1, -3]], H: [[3, 1]] }], ["CO", { C: [[1, 2]], O: [[1, -2]] }],
  ];
  const AMONIO = ["NH4", { N: [[1, -3]], H: [[4, 1]] }];

  // Resolve um pedaço sem grupos: fixa o que é seguro e tira o último pela soma.
  function resolver(atomos, carga) {
    const simbolos = Object.keys(atomos).filter((s) => atomos[s] > 0);
    const tem = (s) => atomos[s] > 0;
    const niveis = {};
    if (!simbolos.length) return carga ? null : niveis;
    if (simbolos.length === 1) return { [simbolos[0]]: carga / atomos[simbolos[0]] };
    const so = (lista) => simbolos.every((s) => lista.includes(s));
    const hidreto = tem("H") && simbolos.every((s) => s === "H" || s === "B" || ehMetal(s));
    if (hidreto) { niveis.H = -1; if (tem("B")) niveis.B = 3; }
    if (tem("F")) niveis.F = -1;
    for (const s of simbolos) {
      if (GRUPO_1.includes(s)) niveis[s] = 1;
      else if (GRUPO_2.includes(s)) niveis[s] = 2;
      else if (["Al", "Zn", "Cd", "Sc", "Y"].includes(s)) niveis[s] = Ions.CARGA_FIXA[s];
      else if (s === "H" && !hidreto) niveis.H = 1;
    }
    // Só com H e metais dos grupos 1 e 2, o oxigênio pode ser peróxido ou superóxido: sai da soma.
    if (tem("O") && !so(["H", "O", ...GRUPO_1, ...GRUPO_2]) && !so(["O", "F"])) niveis.O = -2;
    const faltam = () => simbolos.filter((s) => !(s in niveis));
    if (faltam().length > 1 && atomos.Fe === 1 && atomos.S === 2 && simbolos.length === 2) niveis.S = -1; // pirita
    const semO = !tem("O");
    const ureia = atomos.C === 1 && atomos.N === 2 && atomos.O === 1 && atomos.H === 4;
    for (const [s, n, vale] of [["Cl", -1, true], ["Br", -1, true], ["I", -1, true], ["S", -2, semO], ["Se", -2, semO], ["N", -3, semO || ureia], ["P", -3, semO]]) {
      if (faltam().length > 1 && tem(s) && !(s in niveis) && vale) niveis[s] = n;
    }
    const soma = simbolos.reduce((t, s) => t + (niveis[s] ?? 0) * atomos[s], 0);
    const [ultimo, ...outros] = faltam();
    if (outros.length || (!ultimo && soma !== carga)) return null;
    if (ultimo) niveis[ultimo] = (carga - soma) / atomos[ultimo];
    // Dois não metais sem regra, como SiC, não têm resposta segura.
    return simbolos.length === 2 && so(["C", "Si", "B", "P", "As"]) ? null : niveis;
  }

  // Tira um grupo da fórmula, contando quantas vezes aparece. Devolve o resto e a contagem.
  function tirar(formula, nome) {
    let vezes = 0;
    const resto = formula.replace(new RegExp(`\\(${nome}\\)(\\d*)|${nome}(?![\\da-z])`, "g"), (_, n) => { vezes += Number(n || 1); return ""; });
    return [resto, vezes];
  }

  const contarAtomos = (formula) => (formula.replace(/[[\]()]/g, "") ? Formulas.ler(formula.replace(/\[\]\d*|\(\)\d*/g, "")).atomos : {});

  // [{ s, nivel, n }]: n átomos do elemento s com aquele número de oxidação. Null quando não há regra segura.
  function sitios(e) {
    if (e.formula === "e") return [];
    const total = {};
    const somar = (s, nox, n) => { const k = `${s} ${Math.round(nox * UNIDADE)}`; total[k] = (total[k] ?? 0) + n; };
    const [seca, ...aguas] = e.formula.split("·");
    for (const agua of aguas) {
      const m = /^(\d*)H2O$/.exec(agua);
      if (!m) return null;
      somar("H", 1, 2 * Number(m[1] || 1));
      somar("O", -2, Number(m[1] || 1));
    }
    const usar = (grupo, vezes) => {
      let carga = 0;
      for (const [s, lista] of Object.entries(grupo)) for (const [n, nox] of lista) { somar(s, nox, n * vezes); carga += n * nox * vezes; }
      return carga;
    };
    const fechar = (atomos, carga) => {
      const r = resolver(atomos, carga);
      if (r) for (const [s, nox] of Object.entries(r)) somar(s, nox, atomos[s]);
      return r;
    };
    // O amônio sai sempre: em NH4NO3 os dois N são diferentes.
    let [formula, vezes] = seca === "NH4OH" ? [seca, 0] : tirar(seca, AMONIO[0]);
    let carga = e.carga - (vezes ? usar(AMONIO[1], vezes) : 0);
    const persulfato = tirar(formula, "S2O8");
    if (persulfato[1]) { formula = persulfato[0]; carga -= usar(GRUPOS[0][1], persulfato[1]); }
    let ok = fechar(contarAtomos(formula), carga);
    for (const [nome, grupo] of ok ? [] : GRUPOS) {
      const [resto, n] = tirar(formula, nome);
      if (!n) continue;
      formula = resto;
      carga -= usar(grupo, n);
      ok = fechar(contarAtomos(formula), carga);
      if (ok) break;
    }
    if (!ok) return null;
    return Object.entries(total).map(([k, n]) => { const [s, nivel] = k.split(" "); return { s, nivel: Number(nivel), n }; });
  }

  function escreverNox(nivel) {
    if (!nivel) return "0";
    const a = Math.abs(nivel);
    const d = Number(Balanceia.mdc(BigInt(a), BigInt(UNIDADE)));
    return `${nivel < 0 ? "−" : "+"}${a / d}${UNIDADE === d ? "" : `/${UNIDADE / d}`}`;
  }

  const unicos = (l) => [...new Set(l)];

  // Para cada elemento, de que nível para que nível os átomos passam. Níveis que existem dos dois lados
  // podem também só atravessar a reação. Null quando falta o número de oxidação de alguma substância.
  function fluxos({ reagentes, produtos }) {
    const [antes, depois] = [reagentes, produtos].map((l) => l.map(sitios));
    if ([...antes, ...depois].includes(null)) return null;
    const niveis = (l, s) => unicos(l.flat().filter((x) => x.s === s).map((x) => x.nivel)).sort((a, b) => a - b);
    const NORMAL = { O: -2 * UNIDADE, H: UNIDADE }; // na água e no H⁺, que a equação iônica pode ter omitido
    const lista = unicos([...antes, ...depois].flat().map((x) => x.s)).map((s) => {
      const [r, p] = [antes, depois].map((l) => niveis(l, s)).map((l) => (!l.length && s in NORMAL ? [NORMAL[s]] : l));
      const ficam = r.filter((n) => p.includes(n));
      return { s, ficam, saem: r.filter((n) => !p.includes(n)), chegam: p.filter((n) => !r.includes(n)), pares: [] };
    }).filter((f) => f.saem.length || f.chegam.length);
    const perto = (n, opcoes) => opcoes.reduce((m, x) => (m === null || Math.abs(x - n) < Math.abs(m - n) ? x : m), null);
    for (const f of lista) {
      if (f.saem.length > 1 && f.saem.length === f.chegam.length) f.pares = f.saem.map((n, i) => [n, f.chegam[i]]); // estados não se cruzam
      else if (f.saem.length && f.chegam.length) f.pares = f.saem.flatMap((a) => f.chegam.map((b) => [a, b]));
      else if (f.saem.length) f.pares = f.saem.map((a) => [a, perto(a, f.ficam)]);
      else f.pares = f.chegam.map((b) => [perto(b, f.ficam), b]);
      if (f.pares.some((par) => par.includes(null))) return null;
    }
    // Se só há oxidação ou só há redução, um nível que fica dos dois lados fornece a metade que falta:
    // o Cl⁻ do HCl vira Cl2 enquanto o ClO3⁻ vira ClO2.
    for (const sinal of [1, -1]) {
      if (!lista.length || lista.some((f) => f.pares.some(([a, b]) => Math.sign(b - a) === sinal))) continue;
      const f = lista.find((x) => x.ficam.length && x.chegam.some((b) => x.ficam.some((a) => Math.sign(b - a) === sinal)));
      if (!f) continue;
      const chega = f.chegam.find((b) => f.ficam.some((a) => Math.sign(b - a) === sinal));
      const sai = perto(chega, f.ficam.filter((a) => Math.sign(chega - a) === sinal));
      f.pares = f.pares.filter(([a, b]) => b !== chega || !f.pares.some(([c, d]) => c === a && d !== chega));
      f.pares.push([sai, chega]);
    }
    return { lista, antes, depois };
  }

  function mudancas(equacao) {
    const f = fluxos(equacao);
    return f && f.lista.flatMap(({ s, pares }) => pares.map(([de, para]) => ({ s, de, para }))).sort((a, b) => a.s.localeCompare(b.s) || a.para - b.para);
  }

  // Coeficientes quando só os átomos não decidem. Além dos elementos, cada nível de oxidação tem de fechar.
  function escolher(equacao) {
    const f = fluxos(equacao);
    if (!f?.lista.length) return null;
    const especies = [...equacao.reagentes, ...equacao.produtos];
    const lado = (i) => (i < equacao.reagentes.length ? 1 : -1);
    const rotas = f.lista.flatMap(({ s, pares, ficam }) => [...pares, ...ficam.map((n) => [n, n])].map(([de, para]) => ({ s, de, para })));
    const linhas = [];
    const linha = (daEspecie, daRota) => linhas.push([...especies.map(daEspecie), ...rotas.map(daRota)].map(BigInt));
    for (const s of unicos(especies.flatMap((e) => Object.keys(e.atomos)))) linha((e, i) => (e.atomos[s] ?? 0) * lado(i), () => 0);
    linha((e, i) => e.carga * lado(i), () => 0);
    const n = equacao.reagentes.length;
    for (const { s } of f.lista) {
      for (const [sitiosDoLado, inicio, campo] of [[f.antes, 0, "de"], [f.depois, n, "para"]]) {
        for (const nivel of unicos(sitiosDoLado.flat().filter((x) => x.s === s).map((x) => x.nivel))) {
          linha((_, i) => sitiosDoLado[i - inicio]?.find((x) => x.s === s && x.nivel === nivel)?.n ?? 0, (r) => (r.s === s && r[campo] === nivel ? -1 : 0));
        }
      }
    }
    const base = Balanceia.solucoes(linhas, especies.length + rotas.length);
    const v = base.length === 1 && Balanceia.positivo(base[0]);
    if (!v) return null;
    const c = v.slice(0, especies.length);
    const d = c.reduce(Balanceia.mdc, 0n);
    return c.includes(0n) ? null : c.map((x) => x / d);
  }

  const contemMeio = (especies, teste) => especies.some(teste);
  function meioDa({ reagentes, produtos }) {
    for (const lado of [reagentes, produtos ?? []]) {
      const [a, b] = [contemMeio(lado, Ions.ehAcido), contemMeio(lado, Ions.ehBase)];
      if (a !== b) return a ? "acido" : "basico";
    }
    return null;
  }

  const [AGUA, PROTON, HIDROXIDO, ELETRON] = ["H2O", "H{+}", "OH{-}", "e-"].map(Formulas.ler);
  const ehDoMeio = (e) => [AGUA, PROTON, HIDROXIDO].some((m) => Formulas.mesma(m, e)) || e.formula === "H3O";

  // O íon que carrega o elemento: MnO4⁻ no KMnO4. Sólidos, gases e moléculas ficam inteiros.
  function nucleo(e, s, nivel) {
    const partes = Ions.dissociar(e)?.map((p) => p.especie) ?? [{ ...e, estado: null }];
    return partes.find((p) => sitios(p)?.some((x) => x.s === s && x.nivel === nivel)) ?? null;
  }

  // Junta as mudanças que dividem uma mesma substância: C, N e Fe do ferrocianeto oxidam em uma só semirreação.
  function agrupar(equacao, pares, f) {
    const grupos = [];
    for (const { s, de, para } of pares) {
      const doMeio = (s === "O" && (de === -2 * UNIDADE || para === -2 * UNIDADE)) || (s === "H" && (de === UNIDADE || para === UNIDADE));
      const achar = (especies, sitiosDoLado, nivel) => {
        if (doMeio && nivel === (s === "O" ? -2 : 1) * UNIDADE) return [];
        return especies.filter((_, i) => sitiosDoLado[i].some((x) => x.s === s && x.nivel === nivel)).map((e) => nucleo(e, s, nivel));
      };
      const esquerda = achar(equacao.reagentes, f.antes, de);
      const direita = achar(equacao.produtos, f.depois, para);
      if ([...esquerda, ...direita].includes(null)) return null;
      const divide = (g) => ["esquerda", "direita"].some((l) => g[l].some((a) => (l === "esquerda" ? esquerda : direita).some((b) => Formulas.mesma(a, b))));
      const juntos = grupos.filter(divide);
      const novo = { esquerda: [...juntos.flatMap((g) => g.esquerda), ...esquerda], direita: [...juntos.flatMap((g) => g.direita), ...direita], pares: [...juntos.flatMap((g) => g.pares), { s, de, para }] };
      for (const l of ["esquerda", "direita"]) novo[l] = novo[l].filter((e, i, t) => !ehDoMeio(e) && t.findIndex((x) => Formulas.mesma(x, e)) === i);
      grupos.splice(0, grupos.length, ...grupos.filter((g) => !juntos.includes(g)), novo);
    }
    return grupos;
  }

  // Lista de { especie, valor } com valor positivo à esquerda e negativo à direita, em uma semirreação.
  function montar(termos) {
    const l = termos.filter((t) => t.valor);
    return { esquerda: l.filter((t) => t.valor > 0n).map((t) => ({ especie: t.especie, n: t.valor })), direita: l.filter((t) => t.valor < 0n).map((t) => ({ especie: t.especie, n: -t.valor })) };
  }

  function semirreacao(grupo, espectadores) {
    const nucleos = [...grupo.esquerda.map((especie) => ({ especie, lado: 1n })), ...grupo.direita.map((especie) => ({ especie, lado: -1n }))];
    const extras = [[], ...espectadores.map((e) => [e]), ...espectadores.flatMap((a, i) => espectadores.slice(i + 1).map((b) => [a, b]))];
    for (const extra of extras) {
      const especies = [...nucleos.map((n) => n.especie), ...extra, AGUA, PROTON, ELETRON];
      const simbolos = unicos(especies.flatMap((e) => Object.keys(e.atomos)));
      // O e H também estão na água: em H₂O₂ → O₂, os átomos que mudam de nível têm de fechar entre si.
      const quantos = (e, s, nivel) => sitios(e).find((x) => x.s === s && x.nivel === nivel)?.n ?? 0;
      const doNivel = grupo.pares.filter(({ s }) => (s === "O" || s === "H") && nucleos.some((n) => n.lado > 0n) && nucleos.some((n) => n.lado < 0n))
        .map(({ s, de, para }) => especies.map((e, i) => BigInt(i < nucleos.length ? quantos(e, s, nucleos[i].lado > 0n ? de : para) : 0)));
      const base = Balanceia.solucoes([...simbolos.map((s) => especies.map((e) => BigInt(e.atomos[s] ?? 0))), especies.map((e) => BigInt(e.carga)), ...doNivel], especies.length);
      if (base.length !== 1) continue;
      const eletrons = base[0].at(-1);
      const sinal = nucleos.length ? (base[0][0] * nucleos[0].lado > 0n ? 1n : -1n) : 1n;
      const v = base[0].map((x) => x * sinal);
      if (!eletrons || nucleos.some((n, i) => v[i] * n.lado <= 0n)) continue;
      return { termos: especies.map((especie, i) => ({ especie, valor: v[i] })), nucleos: nucleos.length + extra.length, pares: grupo.pares };
    }
    return null;
  }

  // Em meio básico, soma um OH⁻ de cada lado para cada H⁺ e junta H⁺ + OH⁻ em água.
  function emMeioBasico(termos) {
    const valor = (e) => termos.find((t) => Formulas.mesma(t.especie, e))?.valor ?? 0n;
    const h = valor(PROTON);
    return [
      ...termos.filter((t) => ![AGUA, PROTON, HIDROXIDO, ELETRON].some((e) => Formulas.mesma(e, t.especie))),
      { especie: AGUA, valor: valor(AGUA) + h }, { especie: HIDROXIDO, valor: valor(HIDROXIDO) - h }, { especie: ELETRON, valor: valor(ELETRON) },
    ];
  }

  function passos(s, meio) {
    const fim = s.termos.length;
    const etapa = (ate, texto) => ({ texto, ...montar(s.termos.filter((_, i) => i < ate)) });
    const lista = [etapa(s.nucleos, "Iguale os átomos que não são O nem H."), etapa(fim - 2, "Iguale o O com H₂O."), etapa(fim - 1, "Iguale o H com H⁺.")];
    const sem = (e) => s.termos.find((t) => Formulas.mesma(t.especie, e)).valor === 0n;
    const usados = [lista[0], ...(sem(AGUA) ? [] : [lista[1]]), ...(sem(PROTON) ? [] : [lista[2]])].filter((p) => p.esquerda.length + p.direita.length);
    const basico = emMeioBasico(s.termos);
    if (meio === "basico" && !sem(PROTON)) usados.push({ texto: "Some OH⁻ dos dois lados para trocar cada H⁺ por H₂O.", ...montar(basico.slice(0, -1)) });
    return [...usados, { texto: "Iguale a carga com elétrons.", ...montar(meio === "basico" ? basico : s.termos) }];
  }

  // Oxidação, redução e a soma, na forma iônica. Null quando não é oxirredução em água ou quando há
  // mais de uma oxidação ou redução independentes. "meio" só vale se a equação não o define.
  function semirreacoes(equacao, meioPedido) {
    const f = fluxos(equacao);
    if (!f?.lista.length) return null;
    const especies = [...equacao.reagentes, ...equacao.produtos];
    const naAgua = especies.some((e) => e.carga || Ions.dissociar(e) || Ions.ehAcido(e) || Ions.ehBase(e));
    if (!naAgua) return null;
    const meio = meioDa(equacao) ?? meioPedido ?? "acido";
    const pares = mudancas(equacao);
    const espectadores = [];
    for (const e of especies) {
      for (const p of Ions.dissociar(e)?.map((x) => x.especie) ?? (e.carga ? [e] : [])) {
        if (!ehDoMeio(p) && p.formula !== "e" && !espectadores.some((x) => Formulas.mesma(x, p))) espectadores.push({ ...p, estado: null });
      }
    }
    const metade = (oxida) => {
      const grupos = agrupar(equacao, pares.filter((p) => (p.para > p.de) === oxida), f);
      const s = grupos?.length === 1 && semirreacao(grupos[0], espectadores);
      const e = s && s.termos.at(-1).valor;
      return s && (e < 0n) === oxida ? s : null;
    };
    const [ox, red] = [metade(true), metade(false)];
    if (!ox || !red) return null;
    const [a, b] = [-ox.termos.at(-1).valor, red.termos.at(-1).valor];
    const d = Balanceia.mdc(a, b);
    const [vezesOx, vezesRed] = [b / d, a / d];
    const doMeio = (t) => (meio === "basico" ? emMeioBasico(t) : t);
    const soma = [];
    for (const [s, vezes] of [[ox, vezesOx], [red, vezesRed]]) {
      for (const t of doMeio(s.termos)) {
        const igual = soma.find((x) => Formulas.mesma(x.especie, t.especie));
        if (igual) igual.valor += t.valor * vezes;
        else soma.push({ especie: t.especie, valor: t.valor * vezes });
      }
    }
    soma.sort((x, y) => ehDoMeio(x.especie) - ehDoMeio(y.especie));
    const comum = soma.reduce((m, t) => Balanceia.mdc(m, t.valor), 0n);
    for (const t of soma) t.valor /= comum;
    const parte = (s, vezes) => ({ ...montar(doMeio(s.termos)), vezes, pares: s.pares, eletrons: s === ox ? a : b, passos: passos(s, meio) });
    return { meio, travado: meioDa(equacao) !== null, usaMeio: [ox, red].some((s) => s.termos.at(-2).valor || s.termos.at(-3).valor), oxidacao: parte(ox, vezesOx), reducao: parte(red, vezesRed), soma: montar(soma), eletrons: a * vezesOx };
  }

  // Equação iônica digitada sem H₂O, H⁺ ou OH⁻: a soma das semirreações, se ela usa tudo o que foi digitado.
  function completar(equacao, meio) {
    const s = semirreacoes(equacao, meio);
    if (!s || ![...equacao.reagentes, ...equacao.produtos].some((e) => e.carga)) return null;
    const falta = [["reagentes", "esquerda"], ["produtos", "direita"]].some(([a, b]) =>
      equacao[a].some((e) => !ehDoMeio(e) && !s.soma[b].some((t) => Formulas.mesma(t.especie, e))));
    return falta ? null : s.soma;
  }

  return { completar, sitios, escreverNox, mudancas, escolher, semirreacoes, meioDa, UNIDADE };
})();

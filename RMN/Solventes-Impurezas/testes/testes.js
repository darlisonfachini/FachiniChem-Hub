// Testes de Solventes e impurezas. Rodam em testes.html e no Node, com `node testes/rodar.js`.
const TESTES = [];
const teste = (nome, corpo) => TESTES.push({ nome, corpo });

function confere(condicao, mensagem) {
  if (!condicao) throw new Error(mensagem);
}
function igual(valor, esperado, oque) {
  const [a, b] = [JSON.stringify(valor), JSON.stringify(esperado)];
  confere(a === b, `${oque}: ${a}, esperado ${b}`);
}

// Misturas, polímeros e produtos sem número confirmado: só estes podem ficar sem CAS ou sem fórmula.
const SEM_FORMULA = new Set(["Ésteres metílicos de soja", "PEG 400", "PPG 400", "Priamine 1071", "Reline", "TPGS-750-M", "Graxa de hidrocarboneto", "Graxa de silicone"]);
const SEM_CAS = new Set(["L-Lactato de colina", "Hemicetal metílico do Cyrene", "2-Etilsuccinato de dimetila", "4-(Dimetilamino)-2-etil-4-oxobutanoato de metila",
  "Priamine 1071", "trans-Sulfito de 1,2-propileno", "cis-Sulfito de 1,2-propileno", "Reline", "Graxa de hidrocarboneto", "Graxa de silicone"]);

const composto = (cas) => TABELA.compostos.find((c) => c.cas === cas);
const deltas = (cas, solvente, nucleo) => composto(cas).sinais[solvente][nucleo].sinais.map((s) => (s.de === s.ate ? s.de : [s.de, s.ate]));
const todos = function* () {
  for (const c of TABELA.compostos)
    for (const [solvente, nucleos] of Object.entries(c.sinais))
      for (const [nucleo, dado] of Object.entries(nucleos)) yield { c, solvente, nucleo, dado };
};

teste("dados: acetato de etila e diclorometano como no artigo", () => {
  igual(deltas("141-78-6", "cdcl3", "h"), [4.12, 2.05, 1.26], "¹H em CDCl₃");
  igual(composto("141-78-6").sinais.cdcl3.h.sinais.map((s) => s.mult), ["q", "s", "t"], "multiplicidades");
  igual(deltas("141-78-6", "cdcl3", "c"), [171.36, 60.49, 21.04, 14.19], "¹³C em CDCl₃");
  igual(deltas("141-78-6", "d2o", "h"), [4.14, 2.07, 1.24], "¹H em D₂O");
  igual(deltas("75-09-2", "cdcl3", "h"), [5.3], "CH₂Cl₂ ¹H");
  igual(deltas("75-09-2", "cdcl3", "c"), [53.52], "CH₂Cl₂ ¹³C");
});

teste("dados: as correções publicadas por Babij estão aplicadas", () => {
  confere(deltas("75-65-0", "cd3od", "h").includes(1.22), "terc-butanol em CD₃OD");
  confere(deltas("110-86-1", "cd3cn", "c").includes(124.77), "piridina em CD₃CN");
});

teste("dados: δ dentro da faixa, com grupo, em ordem e com fonte", () => {
  for (const { c, solvente, nucleo, dado } of todos()) {
    const onde = `${c.nome}, ${solvente}, ${nucleo}`;
    confere(TABELA.fontes[dado.fonte], `${onde}: sem fonte`);
    confere(TABELA.solventes[solvente], `${onde}: solvente desconhecido`);
    confere(dado.sinais.length > 0, `${onde}: vazio`);
    const [min, max] = nucleo === "h" ? [-1, 13] : [-6, 225];
    let antes = Infinity;
    for (const s of dado.sinais) {
      confere(s.de <= s.ate && s.de >= min && s.ate <= max, `${onde}: δ ${s.de} a ${s.ate}`);
      confere(s.grupo && !/[*\d]{2}|undefined/.test(s.grupo), `${onde}: grupo ${s.grupo}`);
      confere(nucleo === "c" || s.mult, `${onde}: sem multiplicidade`);
      confere(s.de + s.ate <= antes, `${onde}: fora de ordem`);
      antes = s.de + s.ate;
    }
  }
});

teste("dados: CAS com dígito verificador certo e sem repetição", () => {
  const vistos = new Set();
  for (const { nome, cas } of TABELA.compostos) {
    confere(Boolean(cas) !== SEM_CAS.has(nome), `${nome}: CAS "${cas}"`);
    if (!cas) continue;
    const digitos = cas.replace(/-/g, "");
    const soma = [...digitos.slice(0, -1)].reverse().reduce((s, d, i) => s + d * (i + 1), 0);
    confere(soma % 10 === Number(digitos.at(-1)), `${nome}: CAS ${cas}`);
    confere(!vistos.has(cas), `${nome}: CAS repetido`);
    vistos.add(cas);
  }
});

teste("dados: nunca há mais sinais de ¹³C que carbonos na fórmula", () => {
  for (const { c, solvente, nucleo, dado } of todos()) {
    if (nucleo !== "c") continue;
    confere(Boolean(c.formula) !== SEM_FORMULA.has(c.nome), `${c.nome}: fórmula "${c.formula}"`);
    if (!c.formula) continue;
    const carbonos = Number(/^C(?![a-z])(\d*)/.exec(c.formula)[1] || 1);
    // O hemicetal do Cyrene são dois diastereoisômeros, com sinais próprios.
    const conjuntos = c.nome === "Hemicetal metílico do Cyrene" ? 2 : 1;
    confere(dado.sinais.length <= carbonos * conjuntos, `${c.nome}, ${solvente}: ${dado.sinais.length} sinais, ${carbonos} C`);
  }
});

teste("dados: OH é lábil e carbono sem H está marcado", () => {
  const etanol = composto("64-17-5").sinais.cdcl3.h.sinais;
  igual(etanol.filter((s) => s.labil).map((s) => s.grupo), ["OH"], "etanol");
  const semH = (cas) => composto(cas).sinais.cdcl3.c.sinais.filter((s) => s.semH).map((s) => s.de);
  igual(semH("141-78-6"), [171.36], "acetato de etila");
  igual(semH("64-18-6"), [], "ácido fórmico tem H no carbono");
});

teste("dados: cada solvente tem residual com fonte", () => {
  for (const s of Object.values(TABELA.solventes)) {
    confere(s.h.length && TABELA.fontes[s.fonte], s.nome);
    confere(s.c.length || s.nome === "D₂O", `${s.nome}: sem ¹³C`);
  }
});

teste("dados: Cseri como no artigo, com as notas e os erros de impressão tratados", () => {
  igual(deltas("7087-68-5", "cdcl3", "h"), [3.03, 2.47, 1.02, 1.01], "DIPEA ¹H em CDCl₃");
  igual(deltas("6674-22-2", "acetona", "c"), [160.61, 53.07, 48.81, 44.89, 37.65, 30.43, 29.38, 27.02, 23.6], "DBU ¹³C em acetona");
  confere(!deltas("5306-85-4", "cdcl3", "h").some((d) => d === 3.36), "OCH₃ da isossorbida não é inventado");
  igual(composto("5306-85-4").sinais.cdcl3.h.sinais.filter((s) => s.de === 4.66).map((s) => s.grupo), ["CH (4)"], "4,66 é só do CH");
  confere(deltas("1309573-60-1", "dmso", "h").every((d) => d !== 0.19), "TPGS: 0,19 é erro de impressão");
  const bmim = composto("284049-75-8").sinais;
  igual(bmim.cdcl3.h.sinais.find((s) => s.de === 1.87).grupo, "CH₂ (2) do butil", "bmim, quinteto");
  igual(bmim.cdcl3.h.sinais.find((s) => s.de === 2.01).grupo, "CH₃ do acetato", "bmim, singleto");
});

teste("dados: Fulmer como no artigo, inclusive δ negativo e faixa", () => {
  igual(deltas("60-29-7", "tolueno", "h"), [3.25, 1.1], "éter em tolueno-d₈");
  igual(deltas("74-82-8", "cdcl3", "c"), [-4.63], "metano");
  const graxa = (nome, s) => TABELA.compostos.find((c) => c.nome === nome).sinais[s].h.sinais.map((x) => [x.de, x.ate]);
  igual(graxa("Graxa de silicone", "dmso"), [[-0.06, -0.06]], "graxa de silicone");
  igual(graxa("Graxa de hidrocarboneto", "cdcl3"), [[1.25, 1.25], [0.84, 0.87]], "graxa de hidrocarboneto");
  igual(composto("67-64-1").sinais.tfe.c.sinais.map((s) => [s.de, s.grupo]), [[214.98, "CO"], [32.35, "CH₃"]], "acetona em TFE-d₃");
});

teste("dados: em D₂O, ¹³C de Cseri leva o aviso de escala e perde para Babij", () => {
  for (const { c, solvente, nucleo, dado } of todos())
    igual(dado.escala, dado.fonte === "cseri2023" && solvente === "d2o" && nucleo === "c" ? 2.2 : undefined, `${c.nome}, ${solvente}, ${nucleo}`);
  igual(composto("108-94-1").sinais.d2o.c.fonte, "babij2016", "ciclo-hexanona");
  igual(composto("108-94-1").sinais.cdcl3.c.fonte, "cseri2023", "ciclo-hexanona em CDCl₃");
});

const lidos = (texto) => Leitura.ler(texto).sinais.map((s) => s.d);

teste("leitura: vírgula e ponto decimal, com qualquer separador", () => {
  for (const texto of ["7,26; 5,30", "7.26 5.30", "7.26, 5.30", "7,26, 5,30", "7,26\n5,30", "7,26,5,30", "7.26,5.30", "7,26 e 5,30", "δ 7,26; 5,30 ppm"])
    igual(lidos(texto), [7.26, 5.3], texto);
  igual(lidos("171 77,16 20"), [171, 77.16, 20], "valores sem casa decimal");
  igual(lidos("128.4,77"), [128.4, 77], "com ponto decimal, a vírgula separa");
});

teste("leitura: multiplicidade, J e integral não viram sinais", () => {
  igual(Leitura.ler("4,12 (q, J = 7,1 Hz, 2H)").sinais, [{ d: 4.12, mult: "q" }], "q");
  igual(Leitura.ler("7,72 (dd, J = 8,1, 1,6 Hz, 1H), 3,1 (br s, 1H); 2,0 (s largo)").sinais,
    [{ d: 7.72, mult: "dd" }, { d: 3.1, mult: "s largo" }, { d: 2, mult: "s largo" }], "dd e largo");
  igual(Leitura.ler("4,12 q, J = 7,1 Hz, 2H; 1,6 quin").sinais.map((s) => s.mult), ["q", "quint"], "sem parênteses");
  igual(Leitura.ler("7,26 s; 5,30 s").sinais, [{ d: 7.26, mult: "s" }, { d: 5.3, mult: "s" }], "letra solta");
  igual(Leitura.ler("7,72 (1H); 2,05 (s, 3H, CH3)").sinais, [{ d: 7.72, mult: "" }, { d: 2.05, mult: "s" }], "só a integral");
  igual(Leitura.ler("170,3 (C=O), 60,5 (CH2), 14,2 (CH3)").sinais, [{ d: 170.3, mult: "" }, { d: 60.5, mult: "" }, { d: 14.2, mult: "" }], "¹³C com o grupo");
});

teste("leitura: faixa dá o centro e o sinal de menos é entendido", () => {
  igual(Leitura.ler("7,30–7,26 (m)").sinais, [{ d: 7.28, mult: "m", de: 7.26, ate: 7.3 }], "travessão");
  igual(lidos("7.30-7.26 (m, 2H), 1.10 - 1.06 (m)"), [7.28, 1.08], "hífen");
  igual(lidos("−0,05"), [-0.05], "menos");
  igual(lidos("0,07 -0,05; -4,63"), [0.07, -0.05, -4.63], "menos depois de espaço");
});

teste("leitura: o texto do Processador traz núcleo e solvente", () => {
  const r = Leitura.ler("RMN de ¹H (400 MHz, CDCl₃) δ 7,26 (s, 1H), 2,05 (s, 3H).");
  igual([r.nucleo, r.solvente, r.sinais.map((s) => s.d), r.ignorados], ["h", "cdcl3", [7.26, 2.05], []], "português");
  const en = Leitura.ler("13C NMR (101 MHz, DMSO-d6) δ 170.3, 39.52");
  igual([en.nucleo, en.solvente, en.sinais.length], ["c", "dmso", 2], "inglês");
  const sem = Leitura.ler("1H NMR (400 MHz, (CD3)2CO): 7.26 (s), 2.05");
  igual([sem.nucleo, sem.solvente, sem.sinais.map((s) => s.d)], ["h", "acetona", [7.26, 2.05]], "sem δ e com parênteses no solvente");
  igual([Leitura.ler("7,26; 2,05").nucleo, Leitura.ler("7,26; 2,05").solvente], [null, null], "lista simples");
  igual(Leitura.ler("RMN de ¹H (400 MHz, D₂O) δ 4,79").solvente, "d2o", "D₂O");
});

teste("leitura: texto sem número e valores impossíveis ficam em ignorados", () => {
  igual(Leitura.ler("acetato de etila"), { sinais: [], nucleo: null, solvente: null, ignorados: ["acetato de etila"] }, "texto");
  igual(Leitura.ler(""), { sinais: [], nucleo: null, solvente: null, ignorados: [] }, "vazio");
  igual([lidos("7,26; 999; 2,05"), Leitura.ler("7,26; 999; 2,05").ignorados], [[7.26, 2.05], ["999"]], "fora da faixa");
});

const PADRAO = { solvente: "cdcl3", nucleo: "h" };
const idDe = (cas) => composto(cas).id;
const identificar = (texto, opcoes = PADRAO) => {
  const r = Identificar.rodar(Leitura.ler(texto).sinais, opcoes);
  r.de = (cas) => r.compostos.find((c) => c.id === idDe(cas));
  return r;
};
const MISTURA = "7,26 s; 5,30 s; 4,12 q; 3,90; 2,05 s; 1,56 s; 1,26 t";

teste("identificação: mistura conhecida em CDCl₃", () => {
  const r = identificar(MISTURA);
  igual(r.de("141-78-6").situacao, "combina", "acetato de etila");
  igual(r.de("75-09-2").situacao, "possivel", "diclorometano");
  igual(r.solventes.map((s) => [s.id, s.i]), [["residual", 0], ["agua", 5]], "solvente");
  igual(r.compostos[0].id, idDe("141-78-6"), "o primeiro da lista");
  const terc = r.de("75-65-0");
  igual([terc.situacao, terc.contradicoes.length], ["pouco", 1], "terc-butanol");
  igual(r.porSinal[3].melhor, [], "3,90 sem explicação");
  igual(r.porSinal[2].melhor, [idDe("141-78-6")], "4,12");
  confere(r.porSinal[0].solvente && r.porSinal[0].melhor[0] === "residual", "7,26 é do solvente");
  igual(r.deslocamento, null, "bem calibrado");
});

teste("identificação: um sinal só de um composto com três é pouco provável", () => {
  igual(identificar("1,26").de("141-78-6").situacao, "pouco", "acetato de etila");
});

teste("identificação: OH não conta, nem quando falta", () => {
  const r = identificar("3,72 q; 1,25 t").de("64-17-5");
  igual([r.situacao, r.faltam.length], ["combina", 0], "etanol sem OH");
  confere(!identificar("1,32").de("64-17-5"), "só o OH não aponta etanol");
});

teste("identificação: carbono sem H pode faltar, com aviso", () => {
  const r = identificar("60,49; 21,04; 14,19", { solvente: "cdcl3", nucleo: "c" }).de("141-78-6");
  igual([r.situacao, r.semH.map((s) => s.de)], ["combina", [171.36]], "acetato de etila");
  igual(identificar("171,36; 21,04; 14,19", { solvente: "cdcl3", nucleo: "c" }).de("141-78-6").situacao, "possivel", "falta o CH₂");
});

teste("identificação: espectro mal calibrado oferece a correção", () => {
  const torto = Leitura.ler(MISTURA).sinais.map((s) => ({ ...s, d: Number((s.d + 0.04).toFixed(2)) }));
  const r = Identificar.rodar(torto, PADRAO);
  igual(r.deslocamento, -0.04, "deslocamento");
  confere(r.compostos.find((c) => c.id === idDe("141-78-6"))?.situacao !== "combina", "antes de corrigir");
  const certo = Identificar.rodar(torto.map((s) => ({ ...s, d: s.d + r.deslocamento })), PADRAO);
  igual([certo.deslocamento, certo.compostos[0].id, certo.compostos[0].situacao], [null, idDe("141-78-6"), "combina"], "corrigido");
  igual(identificar("4,72; 2,22", { solvente: "d2o", nucleo: "h" }).deslocamento, null, "D₂O");
  igual(identificar("7,30 d; 2,17", PADRAO).deslocamento, null, "um dublete não é o CHCl₃");
});

teste("identificação: ¹³C em D₂O aceita as duas escalas", () => {
  const babij = "42,02; 27,5; 24,77", cseri = composto("108-32-7").sinais.d2o.c.sinais.map((s) => s.de);
  const rodar = (texto, tsp) => identificar(texto, { solvente: "d2o", nucleo: "c", tsp });
  igual(rodar(babij, false).de("108-94-1").situacao, "combina", "ciclo-hexanona na escala comum");
  igual(rodar("44,25; 29,73; 27,00", true).de("108-94-1").situacao, "combina", "ciclo-hexanona na escala TSP");
  igual(rodar(cseri.join("; "), true).de("108-32-7").situacao, "combina", "carbonato de propileno na escala TSP");
  igual(rodar(cseri.map((d) => (d - 2.2).toFixed(2)).join("; "), false).de("108-32-7").situacao, "combina", "carbonato de propileno na escala comum");
});

teste("identificação: composto sem dado no solvente é avisado", () => {
  const r = identificar("7,16", { solvente: "c6d6", nucleo: "h" });
  confere(r.semDado.includes(idDe("108-94-1")), "ciclo-hexanona em C₆D₆");
  confere(!r.semDado.includes(idDe("67-64-1")), "acetona em C₆D₆ tem dado");
});

teste("identificação: impureza no lugar do solvente vem depois", () => {
  const r = identificar("7,26 s");
  confere(r.de("67-66-3").noSolvente, "clorofórmio em CDCl₃");
  igual(r.porSinal[0].melhor, ["residual"], "o sinal é do solvente");
});

teste("identificação: cada composto, com os próprios sinais, é reconhecido", () => {
  for (const { c, solvente, nucleo, dado } of todos()) {
    if (dado.sinais.every((s) => s.labil)) continue;
    const sinais = dado.sinais.map((s) => ({ d: (s.de + s.ate) / 2, mult: s.mult ?? "" }));
    const achado = Identificar.rodar(sinais, { solvente, nucleo, tsp: Boolean(dado.escala) }).compostos.find((x) => x.id === c.id);
    confere(["combina", "possivel"].includes(achado?.situacao), `${c.nome}, ${solvente}, ${nucleo}: ${achado?.situacao}`);
  }
});

teste("identificação: 200 sinais em menos de 100 ms", () => {
  const sinais = Array.from({ length: 200 }, (_, i) => ({ d: i * 0.045, mult: "" }));
  Identificar.rodar(sinais, PADRAO);
  const inicio = Date.now();
  Identificar.rodar(sinais, PADRAO);
  confere(Date.now() - inicio < 100, `${Date.now() - inicio} ms`);
});

teste("consulta: nome, sinônimo, sigla e CAS acham o mesmo composto", () => {
  for (const texto of ["acetato de etila", "ACETATO  DE ETILA", "ethyl acetate", "AcOEt", "EtOAc", "141-78-6"])
    igual(Consulta.buscar(texto)[0]?.nome, "Acetato de etila", texto);
  confere(Consulta.buscar("eter").some((c) => c.nome === "Éter dietílico"), "eter");
  igual(Consulta.buscar("dmso")[0]?.cas, "67-68-5", "dmso");
  igual([Consulta.buscar(""), Consulta.buscar("xyzw")], [[], []], "nada");
});

teste("consulta: lista ordenada por δ e CSV para o Excel", () => {
  const linhas = Consulta.listar("cdcl3", "h");
  confere(linhas.length > 300 && linhas.every((l, i) => !i || l.de + l.ate <= linhas[i - 1].de + linhas[i - 1].ate), "ordem");
  igual(Consulta.listar(null, "c", [idDe("75-09-2")]).length, Object.values(composto("75-09-2").sinais).filter((n) => n.c).length, "um composto em todos os solventes");
  const texto = Consulta.csv(Consulta.listar("cdcl3", "h", [idDe("141-78-6")]));
  confere(texto.startsWith("\uFEFFComposto;CAS;"), "marca e cabeçalho");
  confere(texto.includes("Acetato de etila;141-78-6;CDCl₃;¹H;") && texto.includes(";4,12;;q;") && texto.includes("Babij 2016"), texto);
  confere(!/(^|;)=/m.test(Consulta.csv(Consulta.listar(null, "h"))), "nada começa com =");
});

teste("revisão: OH que não acopla não elimina o álcool", () => {
  const DMSO = { solvente: "dmso", nucleo: "h" };
  for (const [texto, opcoes, cas] of [["3,44 (q); 1,06 (t)", DMSO, "64-17-5"], ["3,16 (s)", DMSO, "67-56-1"], ["3,31 (s)", { solvente: "acetona", nucleo: "h" }, "67-56-1"],
    ["3,78 (sept); 1,04 (d)", DMSO, "67-63-0"], ["3,38 (t); 1,35 (m); 0,86 (t)", DMSO, "71-36-3"], ["8,62 d; 7,68 t; 7,29 dd", PADRAO, "110-86-1"]]) {
    const c = identificar(texto, opcoes).de(cas);
    confere(["combina", "possivel"].includes(c?.situacao), `${texto}: ${c?.situacao} ${JSON.stringify(c?.contradicoes)}`);
  }
  confere(identificar("1,26 (t)").de("75-65-0").contradicoes.length === 1, "terc-butanol continua a não ser tripleto");
});

teste("revisão: nomes de solvente do MestReNova e solvente não reconhecido", () => {
  const de = (s) => Leitura.ler(`1H NMR (400 MHz, ${s}) δ 2.22 (s, 3H)`);
  for (const [nome, id] of [["Chloroform-d", "cdcl3"], ["Deuterium Oxide", "d2o"], ["Water-d2", "d2o"], ["Methylene Chloride-d2", "cd2cl2"], ["MeOH-d4", "cd3od"], ["d4-MeOH", "cd3od"],
    ["Dimethyl sulfoxide-d6", "dmso"], ["CD3COCD3", "acetona"], ["CDCl 3", "cdcl3"], ["Tol-d8", "tolueno"], ["clorofórmio deuterado", "cdcl3"], ["toluene, CDCl3", "cdcl3"]]) igual(de(nome).solvente, id, nome);
  igual([de("Nitromethane-d3").solvente, de("Nitromethane-d3").estranho], [null, "Nitromethane-d3"], "não reconhecido");
  igual(Leitura.ler("1H NMR δ (ppm) (400 MHz, CDCl3): 7.26").solvente, "cdcl3", "parêntese depois do δ");
  igual(Leitura.ler("1H NMR (400 MHz, CDCl3, 298 K) δ 7.26").estranho, undefined, "temperatura");
});

teste("revisão: ¹H e ¹³C no mesmo texto, com outra técnica no fim", () => {
  const texto = "1H NMR (400 MHz, CDCl3) δ 7.26 (s), 2.05 (s). 13C NMR (101 MHz, CDCl3) δ 171.1, 60.4. HRMS (ESI) calcd 88.0524.";
  igual([lidos(texto), Leitura.ler(texto).nucleo, Leitura.ler(texto).outro], [[7.26, 2.05], "h", "c"], "o primeiro");
  igual([Leitura.ler(texto, "c").sinais.map((s) => s.d), Leitura.ler(texto, "c").nucleo], [[171.1, 60.4], "c"], "o outro");
  confere(Leitura.ler(texto, "c").ignorados[0].startsWith("HRMS"), "HRMS fica de fora, com aviso");
});

teste("revisão: faixa de um multipleto bate com o que ela cobre", () => {
  for (const [texto, cas] of [["7,28-7,13 (m); 2,36 (s)", "108-88-3"], ["7,32-6,86 (m); 3,81 (s)", "100-66-3"], ["7,35-7,10 (m); 2,65 (q); 1,24 (t)", "100-41-4"], ["1,90-1,60 (m); 2,33 (t)", "108-94-1"]])
    igual(identificar(texto).de(cas)?.situacao, "combina", texto);
  igual([identificar("7,28-7,13 (m); 2,36 (s)").deslocamento, identificar("7,28-7,13 (m)").solventes.length], [null, 0], "a faixa não é o residual");
});

teste("revisão: multiplicidade depois da integral ou por extenso", () => {
  for (const [texto, m] of [["4.12 (2H, q, J 7.1)", "q"], ["4,12 (quarteto)", "q"], ["1,26 (tripleto, 3H)", "t"], ["7,26 (singleto)", "s"], ["4.12 (quartet)", "q"], ["4.12 (app t)", "t"], ["4.12 (pent)", "quint"],
    ["2.05 [s, 3H]", "s"], ["4.12, q, J = 7.1 Hz", "q"], ["4.12 (br s)", "s largo"], ["4.12 (doublet of doublets)", "dd"]]) igual(Leitura.ler(texto).sinais, [{ d: Number(texto.slice(0, 4).replace(",", ".")), mult: m }], texto);
});

teste("revisão: integral, J, intensidade e numeração não viram sinais", () => {
  igual(lidos("2.05\t3.00\n1.26\t3.02"), [2.05, 1.26], "δ e integral");
  igual(lidos("#\tppm\tHz\tInt\n1\t7.26\t2904.1\t0.35\n2\t2.05\t820.0\t1.00"), [7.26, 2.05], "tabela de picos com título");
  igual(lidos("1\t7.26\t2904.1\t0.35\n2\t2.05\t820.0\t1.00"), [7.26, 2.05], "tabela de picos sem título");
  igual(lidos("4.12 q 7.1; 1.26 t 7.1"), [4.12, 1.26], "J solto");
  igual(lidos("4.12, 3JHH = 7.1 Hz, 2.05"), [4.12, 2.05], "³J");
  igual(lidos("H-2 7.26; H-3 2.05"), [7.26, 2.05], "posição");
  igual(lidos("1) 7.26 2) 2.05"), [7.26, 2.05], "numeração");
  igual(lidos("7.26 s 5.30 s 2.05"), [7.26, 5.3, 2.05], "só espaços");
});

teste("revisão: sinal de menos, ponto sem zero, faixas e parêntese aberto", () => {
  igual(lidos("- 0.05 (s); .95 (t)"), [-0.05, 0.95], "−0,05 e 0,95");
  igual(["7,35 a 7,28 (m)", "1.26 to 1.20", "1.51 ~ 1.86"].map(lidos), [[7.315], [1.23], [1.685]], "faixas");
  igual(lidos("4.12 (q, J = 7,1 Hz), 2,05 (s)"), [4.12, 2.05], "ponto e vírgula misturados");
  igual(lidos("7.26 (s, 1H, 2.05 (s, 3H)"), [7.26, 2.05], "parêntese aberto");
});

teste("revisão: o multipleto de ¹³C do solvente inteiro é do solvente", () => {
  const C = (solvente) => ({ solvente, nucleo: "c" });
  igual(identificar("77,5; 77,2; 76,8", C("cdcl3")).porSinal.map((s) => s.solvente), [true, true, true], "CDCl₃");
  igual(identificar("77,37; 77,05; 76,73", C("cdcl3")).porSinal.map((s) => s.solvente), [true, true, true], "CDCl₃, duas casas");
  igual(identificar("40,15; 39,94; 39,73; 39,52; 39,31; 39,10; 38,89", C("dmso")).porSinal.filter((s) => s.solvente).length, 7, "DMSO");
  igual(identificar("77,16; 76,90", C("cdcl3")).porSinal.map((s) => s.solvente), [true, false], "uma linha só ao lado não conta");
});

function rodarTestes() {
  return TESTES.map(({ nome, corpo }) => {
    try {
      const inicio = Date.now();
      corpo();
      return { nome, ms: Date.now() - inicio };
    } catch (erro) {
      return { nome, erro: erro.message };
    }
  });
}

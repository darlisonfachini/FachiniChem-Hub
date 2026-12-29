// Abra testes.html no navegador para rodar.
const testes = [];
const teste = (nome, funcao) => testes.push({ nome, funcao });

const comBigInt = (_, v) => (typeof v === "bigint" ? Number(v) : v);
function igual(valor, esperado) {
  const [v, e] = [JSON.stringify(valor, comBigInt), JSON.stringify(esperado)];
  if (v !== e) throw new Error(`esperado ${e}, veio ${v}`);
}
function falha(funcao, trecho) {
  let mensagem = null;
  try { funcao(); } catch (erro) { mensagem = erro.message; }
  if (mensagem === null) throw new Error(`devia recusar: ${trecho}`);
  if (!mensagem.includes(trecho)) throw new Error(`esperado "${trecho}", veio "${mensagem}"`);
}

// "Fe:1 Cl:3 +0": átomos em ordem alfabética e carga.
const resumo = ({ atomos, carga }) =>
  [...Object.keys(atomos).sort().map((s) => `${s}:${atomos[s]}`), (carga < 0 ? "" : "+") + carga].join(" ");
const leitura = (texto) => resumo(Formulas.ler(texto));
const lados = (texto) => {
  const { reagentes, produtos } = Formulas.lerEquacao(texto);
  return [reagentes, produtos].map((l) => l && l.map(Formulas.unicode).join(" + "));
};

teste("fórmulas simples, com parênteses e colchetes", () => {
  igual(leitura("H2SO4"), "H:2 O:4 S:1 +0");
  igual(leitura("Fe2(SO4)3"), "Fe:2 O:12 S:3 +0");
  igual(leitura("K4[Fe(CN)6]"), "C:6 Fe:1 K:4 N:6 +0");
  igual(leitura("Co"), "Co:1 +0");
  igual(leitura("CO"), "C:1 O:1 +0");
  igual(leitura("CH3COOH"), "C:2 H:4 O:2 +0");
});

teste("hidratos, com ponto, asterisco ou ponto centrado", () => {
  for (const t of ["CuSO4.5H2O", "CuSO4*5H2O", "CuSO4·5H2O", "CuSO4 . 5 H2O"]) igual(leitura(t), "Cu:1 H:10 O:9 S:1 +0");
  igual(leitura("(CaSO4)2.H2O"), "Ca:2 H:2 O:9 S:2 +0");
  falha(() => Formulas.ler("CaSO4.0,5H2O"), "inteiro");
});

teste("cargas escritas com ^ ou com chaves", () => {
  for (const t of ["SO4^2-", "SO4{2-}", "SO4{-2}", "SO4^{2-}", "SO4^-2", "SO₄²⁻", "SO4^2−"]) igual(leitura(t), "O:4 S:1 -2");
  igual(leitura("Fe{3}"), "Fe:1 +3");
  igual(leitura("I{-}"), "I:1 -1");
  igual(leitura("H^+"), "H:1 +1");
});

teste("depois da carga com ^, o + separa as espécies", () => {
  for (const t of ["Cr2O7^2- + H^+ + e^- = Cr^3+ + H2O", "Cr2O7^2-+H^++e^-=Cr^3++H2O"]) {
    const { reagentes, produtos } = Formulas.lerEquacao(t);
    igual([...reagentes, ...produtos].map((e) => e.carga), [-2, 1, -1, 3, 0]);
  }
});

teste("cargas sem ^: o último algarismo é carga ou índice", () => {
  igual(leitura("Fe3+"), "Fe:1 +3");
  igual(leitura("Cl-"), "Cl:1 -1");
  igual(leitura("MnO4-"), "Mn:1 O:4 -1");
  igual(leitura("NH4+"), "H:4 N:1 +1");
  igual(leitura("SO42-"), "O:4 S:1 -2");
  igual(leitura("Cr2O72-"), "Cr:2 O:7 -2");
  igual(leitura("Hg22+"), "Hg:2 +2");
  igual(leitura("[Fe(CN)6]4-"), "C:6 Fe:1 N:6 -4");
  igual(leitura("[Ag(NH3)2]+"), "Ag:1 H:6 N:2 +1");
  igual(leitura("I3-"), "I:3 -1");
  falha(() => Formulas.ler("N3-"), "N{3-}");
});

teste("elétron", () => {
  for (const t of ["e-", "e", "e^-", "{-}", "e⁻"]) igual(leitura(t), "-1");
});

teste("estados físicos", () => {
  igual(Formulas.ler("NaCl(aq)").estado, "aq");
  igual(Formulas.ler("Fe3+ (aq)").estado, "aq");
  igual(leitura("Fe3+(aq)"), "Fe:1 +3");
  igual(Formulas.ler("NaCl").estado, null);
});

teste("nomes comuns em português", () => {
  igual(Formulas.ler("ácido clorídrico").formula, "HCl");
  igual(Formulas.ler("Acido  Sulfurico").formula, "H2SO4");
  igual(Formulas.ler("propano").formula, "C3H8");
  igual(Formulas.ler("hidróxido de cálcio(aq)").estado, "aq");
  for (const f of Object.values(NOMES)) Formulas.ler(f);
  for (const n of Object.keys(NOMES)) igual(Formulas.semAcento(n), n);
});

teste("fórmulas erradas dizem o que está errado", () => {
  falha(() => Formulas.ler("Xx2O"), "Xx");
  falha(() => Formulas.ler("hcl"), "maiúscula");
  falha(() => Formulas.ler("Ca(OH2"), "parêntese");
  falha(() => Formulas.ler("CaOH)2"), "parêntese");
  falha(() => Formulas.ler("Ca(OH]2"), "parêntese");
  falha(() => Formulas.ler("H0"), "zero");
  falha(() => Formulas.ler("Ca()2"), "vazio");
  falha(() => Formulas.ler("H2$"), "$");
  falha(() => Formulas.ler("Fe O2"), "Falta um +");
  falha(() => Formulas.ler("NaCl{x}"), "carga");
});

teste("equação: o sinal + é carga ou separador", () => {
  igual(lados("H2+O2=H2O"), ["H₂ + O₂", "H₂O"]);
  igual(lados("H2+ O2 = H2O"), ["H₂ + O₂", "H₂O"]);
  igual(lados("Fe3+ + Cl- = FeCl3"), ["Fe³⁺ + Cl⁻", "FeCl₃"]);
  igual(lados("Fe3++I-=Fe2++I2"), ["Fe³⁺ + I⁻", "Fe²⁺ + I₂"]);
  igual(lados("Ag+ + Cl- -> AgCl(s)"), ["Ag⁺ + Cl⁻", "AgCl(s)"]);
  igual(lados("Fe{3+} + I{-} = Fe{2+} + I2"), ["Fe³⁺ + I⁻", "Fe²⁺ + I₂"]);
  igual(lados("H+(aq) + OH-(aq) = H2O(l)"), ["H⁺(aq) + OH⁻(aq)", "H₂O(l)"]);
  igual(lados("Fe 3+ + I- = Fe 2+ + I2"), ["Fe³⁺ + I⁻", "Fe²⁺ + I₂"]);
  falha(() => Formulas.lerEquacao("H2+"), "sobrando");
  igual(lados("Zn + Cu2+ = Zn2+ + Cu"), ["Zn + Cu²⁺", "Zn²⁺ + Cu"]);
});

teste("equação: setas, texto colado e coeficientes já digitados", () => {
  for (const s of ["=", "->", "-->", "=>", "→", "⇌", "<=>", "⟶"]) igual(lados(`H2 + O2 ${s} H2O`), ["H₂ + O₂", "H₂O"]);
  igual(lados("2 KMnO₄ + 16HCl → 2KCl + 2 MnCl₂ + 8 H₂O + 5 Cl₂"), ["KMnO₄ + HCl", "KCl + MnCl₂ + H₂O + Cl₂"]);
  igual(lados("H2 + 1/2 O2 = H2O"), ["H₂ + O₂", "H₂O"]);
  igual(lados("H2 + 0,5 O2 = H2O"), ["H₂ + O₂", "H₂O"]);
  igual(lados("CuSO4.5H2O = CuSO4 + H2O"), ["CuSO₄·5H₂O", "CuSO₄ + H₂O"]);
  igual(lados("MnO4- + 8 H+ + 5e- = Mn2+ + 4 H2O"), ["MnO₄⁻ + H⁺ + e⁻", "Mn²⁺ + H₂O"]);
  igual(lados("propano + oxigênio = gás carbônico + água"), ["C₃H₈ + O₂", "CO₂ + H₂O"]);
  igual(lados("H2O + H2O + Na = NaOH + H2"), ["H₂O + Na", "NaOH + H₂"]);
});

teste("equação incompleta", () => {
  igual(lados("KMnO4 + HCl"), ["KMnO₄ + HCl", null]);
  igual(lados("KMnO4 + HCl ="), ["KMnO₄ + HCl", null]);
  falha(() => Formulas.lerEquacao(""), "Escreva");
  falha(() => Formulas.lerEquacao("= H2O"), "reagentes");
  falha(() => Formulas.lerEquacao("H2 + + O2 = H2O"), "sobrando");
  falha(() => Formulas.lerEquacao("H2 = O2 = H2O"), "uma seta");
});

teste("fórmula em HTML", () => {
  igual(Formulas.html(Formulas.ler("SO4^2-")), "SO<sub>4</sub><sup>2−</sup>");
  igual(Formulas.html(Formulas.ler("CuSO4.5H2O(s)")), "CuSO<sub>4</sub>·5H<sub>2</sub>O(s)");
});

const resolve = (texto) => Balanceia.resolver(Formulas.lerEquacao(texto));
const coeficientes = (texto) => resolve(texto).coeficientes;

teste("balanceamento com uma solução", () => {
  igual(coeficientes("H2 + O2 = H2O"), [2, 1, 2]);
  igual(coeficientes("Fe + Cl2 = FeCl3"), [2, 3, 2]);
  igual(coeficientes("KMnO4 + HCl = KCl + MnCl2 + H2O + Cl2"), [2, 16, 2, 2, 8, 5]);
  igual(coeficientes("Cu + HNO3 = Cu(NO3)2 + NO + H2O"), [3, 8, 3, 2, 4]);
  igual(coeficientes("Cu + HNO3 = Cu(NO3)2 + NO2 + H2O"), [1, 4, 1, 2, 2]);
  igual(coeficientes("H3PO4 + Ca(OH)2 = Ca3(PO4)2 + H2O"), [2, 3, 1, 6]);
  igual(coeficientes("C8H18 + O2 = CO2 + H2O"), [2, 25, 16, 18]);
  igual(coeficientes("CuSO4.5H2O = CuSO4 + H2O"), [1, 1, 5]);
  igual(coeficientes("KMnO4 + H2C2O4 + H2SO4 = K2SO4 + MnSO4 + CO2 + H2O"), [2, 5, 3, 1, 2, 10, 8]);
  igual(coeficientes("K4Fe(CN)6 + KMnO4 + H2SO4 = KHSO4 + Fe2(SO4)3 + MnSO4 + HNO3 + CO2 + H2O"),
    [10, 122, 299, 162, 5, 122, 60, 60, 188]);
});

teste("balanceamento iônico fecha também a carga", () => {
  igual(coeficientes("Fe3+ + I- = Fe2+ + I2"), [2, 2, 2, 1]);
  igual(coeficientes("MnO4- + H+ + e- = Mn2+ + H2O"), [1, 8, 5, 1, 4]);
  igual(coeficientes("Cr2O72- + H+ + Fe2+ = Cr3+ + Fe3+ + H2O"), [1, 14, 6, 2, 6, 7]);
  igual(coeficientes("MnO4- + SO32- + H2O = MnO2 + SO42- + OH-"), [2, 3, 1, 2, 3, 2]);
  igual(coeficientes("Al + Cu2+ = Al3+ + Cu"), [2, 3, 2, 3]);
});

const motivo = (texto) => {
  const r = resolve(texto);
  if (r.tipo !== "nenhuma") throw new Error(`devia ser impossível: ${texto}`);
  return r.motivo;
};
const contem = (texto, trecho) => { if (!texto.includes(trecho)) throw new Error(`esperado "${trecho}", veio "${texto}"`); };

teste("equação impossível diz o que não fecha", () => {
  contem(motivo("Fe + O2 = FeCl3"), "cloro");
  contem(motivo("Fe + O2 = FeCl3"), "oxigênio");
  contem(motivo("NaCl = Na"), "cloro");
  contem(motivo("Fe2+ = Fe3+"), "carga");
  contem(motivo("Ag = Ag+"), "carga");
  contem(motivo("NaOH + H2O = Na + H2"), "oxigênio");
});

teste("substância do lado errado ou que sobra", () => {
  contem(motivo("H2 + O2 + H2O2 = H2O + HCl"), "cloro");
  contem(motivo("Zn + HCl + H2 = ZnCl2"), "H₂");
  contem(motivo("CaCO3 + CO2 = CaO"), "CO₂");
  contem(motivo("NaCl + AgNO3 + NaBr = AgCl + NaNO3"), "bromo");
});

teste("nenhum coeficiente serve, mesmo com os elementos dos dois lados", () => {
  contem(motivo("H2O = H2O2"), "coeficientes");
});

teste("infinitas soluções: mostra as reações independentes", () => {
  const r = resolve("KMnO4 + H2O2 + H2SO4 = K2SO4 + MnSO4 + H2O + O2");
  igual(r.tipo, "infinitas");
  igual(r.reacoes, [[0, 2, 0, 0, 0, 2, 1], [4, 0, 6, 2, 4, 6, 5]]);
  igual(resolve("Cu + HNO3 = Cu(NO3)2 + NO + NO2 + H2O").reacoes, [[1, 4, 1, 0, 2, 2], [3, 8, 3, 2, 0, 4]]);
  igual(resolve("C + O2 = CO + CO2").reacoes, [[1, 1, 0, 1], [2, 1, 2, 0]]);
});

teste("substância nos dois lados", () => {
  contem(motivo("Zn + HCl + H2O = ZnCl2 + H2 + H2O"), "dois lados");
});

const nox = (texto) => Redox.sitios(Formulas.ler(texto))?.map((x) => `${x.s}${Redox.escreverNox(x.nivel)}`).sort().join(" ") ?? null;

teste("números de oxidação", () => {
  const casos = {
    "O2": "O0", "Fe3+": "Fe+3", "H2O": "H+1 O−2", "H2O2": "H+1 O−1", "KO2": "K+1 O−1/2", "OF2": "F−1 O+2", "NaH": "H−1 Na+1",
    "KMnO4": "K+1 Mn+7 O−2", "MnO4-": "Mn+7 O−2", "Cr2O72-": "Cr+6 O−2", "HNO3": "H+1 N+5 O−2", "NO2": "N+4 O−2",
    "Fe3O4": "Fe+8/3 O−2", "Na2S2O3": "Na+1 O−2 S+2", "S4O62-": "O−2 S+5/2", "FeSO4": "Fe+2 O−2 S+6", "Fe2(SO4)3": "Fe+3 O−2 S+6",
    "Cu(NO3)2": "Cu+2 N+5 O−2", "NH4NO3": "H+1 N+5 N−3 O−2", "(NH4)2Cr2O7": "Cr+6 H+1 N−3 O−2", "K4[Fe(CN)6]": "C+2 Fe+2 K+1 N−3",
    "K3Fe(CN)6": "C+2 Fe+3 K+1 N−3", "FeCl3": "Cl−1 Fe+3", "KClO3": "Cl+5 K+1 O−2", "FeS2": "Fe+2 S−1", "CuS": "Cu+2 S−2",
    "H2C2O4": "C+3 H+1 O−2", "C2H5OH": "C−2 H+1 O−2", "CuSO4.5H2O": "Cu+2 H+1 O−2 S+6", "[Cu(NH3)4]2+": "Cu+2 H+1 N−3",
    "KSCN": "C+4 K+1 N−3 S−2", "PbSO4": "O−2 Pb+2 S+6", "PbCrO4": "Cr+6 O−2 Pb+2", "FeC2O4": "C+3 Fe+2 O−2", "K2S2O8": "K+1 O−1 O−2 S+6",
    "NaBH4": "B+3 H−1 Na+1", "SOCl2": "Cl−1 O−2 S+4", "CO(NH2)2": "C+4 H+1 N−3 O−2", "Ca(ClO)2": "Ca+2 Cl+1 O−2", "[Al(OH)4]-": "Al+3 H+1 O−2",
  };
  for (const [f, esperado] of Object.entries(casos)) igual(`${f} ${nox(f)}`, `${f} ${esperado}`);
  igual(nox("SiC"), null);
});

teste("todo número de oxidação soma a carga", () => {
  for (const f of [...Object.values(NOMES), "MnO42-", "S2O82-", "HSO3-", "Hg22+", "VO2+", "UO22+", "BiO3-"]) {
    const e = Formulas.ler(f);
    const sitios = Redox.sitios(e);
    if (!sitios) throw new Error(`sem resposta: ${f}`);
    const soma = sitios.reduce((t, x) => t + x.nivel * x.n, 0) / Redox.UNIDADE;
    if (Math.abs(soma - e.carga) > 1e-9) throw new Error(`${f}: soma ${soma}`);
  }
});

const ions = (texto) => Ions.dissociar(Formulas.ler(texto))?.map(({ especie, n }) => `${n > 1 ? `${n} ` : ""}${Formulas.unicode(especie)}`).join(" + ") ?? null;

teste("íons de ácidos, bases e sais solúveis", () => {
  const casos = {
    "HCl": "H⁺ + Cl⁻", "H2SO4": "2 H⁺ + SO₄²⁻", "NaOH": "Na⁺ + OH⁻", "Ba(OH)2": "Ba²⁺ + 2 OH⁻", "KMnO4": "K⁺ + MnO₄⁻", "K2Cr2O7": "2 K⁺ + Cr₂O₇²⁻",
    "FeSO4": "Fe²⁺ + SO₄²⁻", "Fe2(SO4)3": "2 Fe³⁺ + 3 SO₄²⁻", "Cu(NO3)2": "Cu²⁺ + 2 NO₃⁻", "NH4NO3": "NH₄⁺ + NO₃⁻", "(NH4)2SO4": "2 NH₄⁺ + SO₄²⁻",
    "NaHCO3": "Na⁺ + HCO₃⁻", "CH3COONa": "Na⁺ + CH₃COO⁻", "K4[Fe(CN)6]": "4 K⁺ + [Fe(CN)₆]⁴⁻", "K3Fe(CN)6": "3 K⁺ + Fe(CN)₆³⁻", "KAl(SO4)2": "K⁺ + Al³⁺ + 2 SO₄²⁻",
    "K2MnO4": "2 K⁺ + MnO₄²⁻", "NaH2PO2": "Na⁺ + H₂PO₂⁻", "Ca(OCl)2": "Ca²⁺ + 2 OCl⁻",
    "CuSO4.5H2O": "Cu²⁺ + SO₄²⁻ + 5 H₂O", "Na[Al(OH)4]": "Na⁺ + [Al(OH)₄]⁻", "[Cu(NH3)4]SO4": "[Cu(NH₃)₄]²⁺ + SO₄²⁻", "[Ag(NH3)2]Cl": "[Ag(NH₃)₂]⁺ + Cl⁻",
  };
  for (const [f, esperado] of Object.entries(casos)) igual(`${f}: ${ions(f)}`, `${f}: ${esperado}`);
  for (const f of ["AgCl", "BaSO4", "PbI2", "CaCO3", "Fe(OH)3", "CuS", "MnO2", "CH3COOH", "H2S", "NH3", "C2H5OH", "O2", "Fe", "NaCl(s)", "HCl(g)", "Ca3(PO4)2", "CO2", "Fe3+", "HAuCl4"]) igual(`${f}: ${ions(f)}`, `${f}: null`);
});

// "oxidação ×n; redução ×m" e a soma, em texto.
function semi(texto, meio) {
  const r = Redox.semirreacoes(Formulas.lerEquacao(texto), meio);
  if (!r) return null;
  const lado = (l) => l.map(({ especie, n }) => `${n > 1n ? `${n} ` : ""}${Formulas.unicode(especie)}`).join(" + ");
  const eq = ({ esquerda, direita }) => `${lado(esquerda)} → ${lado(direita)}`;
  return [`${eq(r.oxidacao)} ×${r.oxidacao.vezes}`, `${eq(r.reducao)} ×${r.reducao.vezes}`, eq(r.soma)];
}

teste("semirreações em meio ácido", () => {
  igual(semi("MnO4- + Fe2+ = Mn2+ + Fe3+", "acido"), [
    "Fe²⁺ → Fe³⁺ + e⁻ ×5", "MnO₄⁻ + 8 H⁺ + 5 e⁻ → Mn²⁺ + 4 H₂O ×1", "5 Fe²⁺ + MnO₄⁻ + 8 H⁺ → 5 Fe³⁺ + Mn²⁺ + 4 H₂O"]);
  igual(semi("KMnO4 + H2C2O4 + H2SO4 = K2SO4 + MnSO4 + CO2 + H2O"), [
    "H₂C₂O₄ → 2 CO₂ + 2 H⁺ + 2 e⁻ ×5", "MnO₄⁻ + 8 H⁺ + 5 e⁻ → Mn²⁺ + 4 H₂O ×2", "5 H₂C₂O₄ + 2 MnO₄⁻ + 6 H⁺ → 10 CO₂ + 2 Mn²⁺ + 8 H₂O"]);
  igual(semi("Cu + HNO3 = Cu(NO3)2 + NO + H2O")[1], "NO₃⁻ + 4 H⁺ + 3 e⁻ → NO + 2 H₂O ×2");
  igual(semi("K2Cr2O7 + C2H5OH + H2SO4 = K2SO4 + Cr2(SO4)3 + CH3COOH + H2O")[0], "C₂H₅OH + H₂O → CH₃COOH + 4 H⁺ + 4 e⁻ ×3");
  igual(semi("KMnO4 + HCl = KCl + MnCl2 + H2O + Cl2")[0], "2 Cl⁻ → Cl₂ + 2 e⁻ ×5");
  igual(semi("KMnO4 + H2O2 + H2SO4 = K2SO4 + MnSO4 + H2O + O2"), [
    "H₂O₂ → O₂ + 2 H⁺ + 2 e⁻ ×5", "MnO₄⁻ + 8 H⁺ + 5 e⁻ → Mn²⁺ + 4 H₂O ×2", "5 H₂O₂ + 2 MnO₄⁻ + 6 H⁺ → 5 O₂ + 2 Mn²⁺ + 8 H₂O"]);
  igual(semi("Zn + HCl = ZnCl2 + H2"), ["Zn → Zn²⁺ + 2 e⁻ ×1", "2 H⁺ + 2 e⁻ → H₂ ×1", "Zn + 2 H⁺ → Zn²⁺ + H₂"]);
  igual(semi("Pb + PbO2 + H2SO4 = PbSO4 + H2O"), [
    "Pb + SO₄²⁻ → PbSO₄ + 2 e⁻ ×1", "PbO₂ + SO₄²⁻ + 4 H⁺ + 2 e⁻ → PbSO₄ + 2 H₂O ×1", "Pb + 2 SO₄²⁻ + PbO₂ + 4 H⁺ → 2 PbSO₄ + 2 H₂O"]);
  igual(semi("K4[Fe(CN)6] + KMnO4 + H2SO4 = KHSO4 + Fe2(SO4)3 + MnSO4 + HNO3 + CO2 + H2O")[0],
    "[Fe(CN)₆]⁴⁻ + 30 H₂O → 6 CO₂ + Fe³⁺ + 6 NO₃⁻ + 60 H⁺ + 61 e⁻ ×5");
});

teste("semirreações em meio básico", () => {
  igual(semi("MnO4- + SO32- = MnO2 + SO42-", "basico"), [
    "SO₃²⁻ + 2 OH⁻ → SO₄²⁻ + H₂O + 2 e⁻ ×3", "MnO₄⁻ + 2 H₂O + 3 e⁻ → MnO₂ + 4 OH⁻ ×2", "3 SO₃²⁻ + 2 MnO₄⁻ + H₂O → 3 SO₄²⁻ + 2 MnO₂ + 2 OH⁻"]);
  igual(semi("Na + H2O = NaOH + H2"), ["Na → Na⁺ + e⁻ ×2", "2 H₂O + 2 e⁻ → H₂ + 2 OH⁻ ×1", "2 Na + 2 H₂O → 2 Na⁺ + H₂ + 2 OH⁻"]);
  igual(semi("Al + NaOH + H2O = Na[Al(OH)4] + H2")[0], "Al + 4 OH⁻ → [Al(OH)₄]⁻ + 3 e⁻ ×2");
  igual(semi("CrO2- + H2O2 = CrO42-", "basico")[2], "2 CrO₂⁻ + 3 H₂O₂ + 2 OH⁻ → 2 CrO₄²⁻ + 4 H₂O");
});

teste("o mesmo elemento oxida e reduz", () => {
  igual(semi("Cl2 + NaOH = NaCl + NaClO3 + H2O"), [
    "Cl₂ + 12 OH⁻ → 2 ClO₃⁻ + 6 H₂O + 10 e⁻ ×1", "Cl₂ + 2 e⁻ → 2 Cl⁻ ×5", "3 Cl₂ + 6 OH⁻ → ClO₃⁻ + 5 Cl⁻ + 3 H₂O"]);
  igual(semi("KIO3 + KI + H2SO4 = K2SO4 + I2 + H2O")[2], "5 I⁻ + IO₃⁻ + 6 H⁺ → 3 I₂ + 3 H₂O");
  igual(semi("KClO3 + HCl = KCl + Cl2 + H2O")[2], "5 Cl⁻ + ClO₃⁻ + 6 H⁺ → 3 Cl₂ + 3 H₂O");
});

teste("sem semirreações: fora de água ou sem mudança de número de oxidação", () => {
  for (const t of ["HCl + NaOH = NaCl + H2O", "C3H8 + O2 = CO2 + H2O", "Fe + O2 = Fe2O3", "Ca(OH)2 + H3PO4 = Ca3(PO4)2 + H2O", "NaCl + AgNO3 = AgCl + NaNO3"]) igual(semi(t), null);
});

const mudancas = (texto) => Redox.mudancas(Formulas.lerEquacao(texto))?.map((m) => `${m.s} ${Redox.escreverNox(m.de)}>${Redox.escreverNox(m.para)}`) ?? null;
teste("mudanças do número de oxidação", () => {
  igual(mudancas("Fe + O2 = Fe2O3"), ["Fe 0>+3", "O 0>−2"]);
  igual(mudancas("H2O2 = H2O + O2"), ["O −1>−2", "O −1>0"]);
  igual(mudancas("HCl + NaOH = NaCl + H2O"), []);
  igual(mudancas("SiC + O2 = SiO2 + CO2"), null);
});

teste("infinitas soluções: as semirreações escolhem a resposta", () => {
  const escolhe = (t) => Redox.escolher(Formulas.lerEquacao(t));
  igual(escolhe("KMnO4 + H2O2 + H2SO4 = K2SO4 + MnSO4 + H2O + O2"), [2, 5, 3, 1, 2, 8, 5]);
  igual(escolhe("K2Cr2O7 + H2O2 + H2SO4 = K2SO4 + Cr2(SO4)3 + H2O + O2"), [1, 3, 4, 1, 1, 7, 3]);
  igual(escolhe("KClO3 + HCl = KCl + Cl2 + ClO2 + H2O"), [2, 4, 2, 1, 2, 2]);
  igual(escolhe("KMnO4 + H2O2 = MnO2 + O2 + KOH + H2O"), [2, 3, 2, 3, 2, 2]);
  igual(escolhe("Cu + HNO3 = Cu(NO3)2 + NO + NO2 + H2O"), null);
  igual(escolhe("C + O2 = CO + CO2"), null);
});

const completa = (texto, meio) => {
  const r = Redox.completar(Formulas.lerEquacao(texto), meio);
  return r && [r.esquerda, r.direita].map((l) => l.map(({ especie, n }) => `${n > 1n ? `${n} ` : ""}${Formulas.unicode(especie)}`).join(" + ")).join(" → ");
};
teste("equação iônica incompleta ganha H₂O, H⁺ e OH⁻", () => {
  igual(completa("Cr2O72- + Fe2+ + H+ = Cr3+ + Fe3+"), "6 Fe²⁺ + Cr₂O₇²⁻ + 14 H⁺ → 6 Fe³⁺ + 2 Cr³⁺ + 7 H₂O");
  igual(completa("MnO4- + I- = MnO2 + I2", "basico"), "6 I⁻ + 2 MnO₄⁻ + 4 H₂O → 3 I₂ + 2 MnO₂ + 8 OH⁻");
  igual(completa("MnO4- + I- = MnO2 + I2", "acido"), "6 I⁻ + 2 MnO₄⁻ + 8 H⁺ → 3 I₂ + 2 MnO₂ + 4 H₂O");
  igual(completa("MnO4- + Fe2+ + K+ = Mn2+ + Fe3+"), null);
  igual(completa("KMnO4 + FeSO4 = MnSO4 + Fe2(SO4)3"), null);
});

teste("toda semirreação e toda soma fecham em átomos e carga", () => {
  const casos = ["Zn + HNO3 = Zn(NO3)2 + NH4NO3 + H2O", "P4 + NaOH + H2O = NaH2PO2 + PH3", "As2S3 + HNO3 + H2O = H3AsO4 + H2SO4 + NO", "Au + HNO3 + HCl = HAuCl4 + NO + H2O",
    "KMnO4 + Na2SO3 + KOH = K2MnO4 + Na2SO4 + H2O", "Bi2O3 + NaOH + NaClO = NaBiO3 + NaCl + H2O", "NH4NO3 = N2O + H2O", "Na2S2O3 + HCl = NaCl + S + SO2 + H2O",
    "Fe(OH)2 + O2 + H2O = Fe(OH)3", "NO3- + Zn = NH3 + [Zn(OH)4]2-", "PbO2 + Mn2+ = Pb2+ + MnO4-", "C6H12O6 + KMnO4 + H2SO4 = CO2 + MnSO4 + K2SO4 + H2O"];
  for (const t of casos) {
    for (const meio of ["acido", "basico"]) {
      const r = Redox.semirreacoes(Formulas.lerEquacao(t), meio);
      if (!r) throw new Error(`sem semirreações: ${t}`);
      const todas = [r.oxidacao, r.reducao, r.soma, r.oxidacao.passos.at(-1), r.reducao.passos.at(-1)];
      for (const { esquerda, direita } of todas) {
        const saldo = {};
        for (const [l, sinal] of [[esquerda, 1], [direita, -1]]) {
          for (const { especie, n } of l) {
            saldo.carga = (saldo.carga ?? 0) + especie.carga * Number(n) * sinal;
            for (const [s, q] of Object.entries(especie.atomos)) saldo[s] = (saldo[s] ?? 0) + q * Number(n) * sinal;
          }
        }
        if (Object.values(saldo).some(Boolean)) throw new Error(`${t} (${meio}): ${JSON.stringify(saldo)}`);
      }
      igual(r.oxidacao.eletrons * r.oxidacao.vezes === r.reducao.eletrons * r.reducao.vezes, true);
    }
  }
});

teste("passo a passo", () => {
  const { reducao } = Redox.semirreacoes(Formulas.lerEquacao("MnO4- + SO32- = MnO2 + SO42-"), "basico");
  igual(reducao.passos.map((p) => p.texto.slice(0, 14)), ["Iguale os átom", "Iguale o O com", "Iguale o H com", "Some OH⁻ dos d", "Iguale a carga"]);
});

teste("meio: vem da equação quando ela traz o ácido ou a base", () => {
  const meio = (t) => Redox.meioDa(Formulas.lerEquacao(t));
  igual(meio("KMnO4 + HCl = KCl + MnCl2 + H2O + Cl2"), "acido");
  igual(meio("MnO4- + SO32- + H2O = MnO2 + SO42- + OH-"), "basico");
  igual(meio("MnO4- + Fe2+ = Mn2+ + Fe3+"), null);
});

const reacaoDe = (texto) => {
  const e = Formulas.lerEquacao(texto);
  const c = Redox.escolher(e) ?? Balanceia.resolver(e).coeficientes;
  if (!c) throw new Error(`não fechou: ${texto}`);
  const com = (lado, i) => lado.map((especie, j) => ({ especie, n: c[i + j] }));
  return { esquerda: com(e.reagentes, 0), direita: com(e.produtos, e.reagentes.length) };
};
const escrito = (r) => r && [r.esquerda, r.direita].map((l) => l.map(({ especie, n }) => `${n > 1n ? `${n} ` : ""}${Formulas.unicode(especie)}`).join(" + ")).join(" → ");

teste("massa molar com os valores da IUPAC", () => {
  const m = (f) => Number(Massas.molar(Formulas.ler(f)).toFixed(3));
  igual([m("H2O"), m("KMnO4"), m("CuSO4.5H2O"), m("H2SO4")], [18.015, 158.032, 249.677, 98.072]);
  igual(Massas.molar(Formulas.ler("PoO2")), null);
});

const KMNO4 = "KMnO4 + H2C2O4 + H2SO4 = K2SO4 + MnSO4 + CO2 + H2O";
const q = (modo, valor, outros = {}) => ({ modo, valor, ...outros });
teste("tabela: limitante, sobra e massas formadas", () => {
  const t = Tabela.calcular(reacaoDe(KMNO4), [q("massa", "1,000"), q("massa", "2.000"), q("excesso")]);
  igual(t.reagentes.map((r) => r.limitante), [true, false, false]);
  igual(t.reagentes.map((r) => r.massaFinal && Tabela.escrever(r.massaFinal)), [0, "0,5757", null]);
  igual(Tabela.escrever(t.produtos[1].massaFinal), "0,9555");
  igual(Tabela.escrever(Tabela.rendimento(t.produtos[1], "0,860")), "90,01");
  const massas = (l) => l.reduce((s, r) => s + r.variacao * r.massaMolar, 0);
  igual(Math.abs(massas(t.reagentes) + massas(t.produtos)) < 1e-9, true);
});

teste("tabela: volume, pureza, mol e reagentes na proporção exata", () => {
  const n = (texto, e) => Tabela.calcular(reacaoDe(texto), e);
  let t = n("HCl + NaOH = NaCl + H2O", [q("volume", "25,0", { concentracao: "0,10" }), q("volume", "50", { concentracao: "0,05" })]);
  igual(t.reagentes.map((r) => [r.limitante, r.final]), [[true, 0], [true, 0]]);
  igual(Tabela.escrever(t.produtos[0].final * 1000), "2,500");
  t = n("CaCO3 + HCl = CaCl2 + CO2 + H2O", [q("massa", "10", { pureza: "80" }), q("massa", "")]);
  igual([Tabela.escrever(t.produtos[1].massaFinal), t.semQuantidade.length], ["3,518", 1]);
  igual(n("H2 + O2 = H2O", [q("massa", ""), q("mol", "")]), null);
  igual(n("H2 + O2 = H2O", [q("mol", "3"), q("mol", "1")]).reagentes.map((r) => r.final), [1, 0]);
  igual(n("H2 + O2 = H2O", [q("mol", "0"), q("mol", "1")]).produtos[0].final, 0);
});

teste("tabela: entradas erradas", () => {
  const e = (a) => () => Tabela.calcular(reacaoDe("Zn + HCl = ZnCl2 + H2"), [a, q("excesso")]);
  falha(e(q("massa", "abc")), "Não entendi");
  falha(e(q("massa", "-1")), "Não entendi");
  falha(e(q("massa", "1.000,5")), "Não entendi");
  falha(e(q("volume", "10")), "Falta a concentração");
  falha(e(q("massa", "10", { pureza: "120" })), "pureza");
});

teste("números com quatro algarismos significativos", () => {
  igual([0, 1234.56, 0.0123456, 9.99996, -6.3279, 0.00001234, 2.5e7].map(Tabela.escrever), ["0", "1235", "0,01235", "10,00", "−6,328", "1,234 × 10⁻⁵", "2,500 × 10⁷"]);
});

teste("estados", () => {
  const e = (t) => escrito(Estados.dar(reacaoDe(t)));
  igual(e("AgNO3 + NaCl = AgCl + NaNO3"), "AgNO₃(aq) + NaCl(aq) → AgCl(s) + NaNO₃(aq)");
  igual(e("CaCO3 = CaO + CO2"), "CaCO₃(s) → CaO(s) + CO₂(g)");
  igual(e("C3H8 + O2 = CO2 + H2O"), "C₃H₈(g) + 5 O₂(g) → 3 CO₂(g) + 4 H₂O(g)");
  igual(e("Na + Cl2 = NaCl"), "2 Na(s) + Cl₂(g) → 2 NaCl(s)");
  igual(e("Na + H2O = NaOH + H2"), "2 Na(s) + 2 H₂O(l) → 2 NaOH(aq) + H₂(g)");
  igual(e("KNO3 + C + S = K2S + N2 + CO2"), "2 KNO₃(s) + 3 C(s) + S(s) → K₂S(s) + N₂(g) + 3 CO₂(g)");
  igual(e("NH3 + HCl = NH4Cl"), "NH₃(aq) + HCl(aq) → NH₄Cl(aq)");
  igual(e("NH3 + O2 = NO + H2O"), "4 NH₃(g) + 5 O₂(g) → 4 NO(g) + 6 H₂O(g)");
  igual(e("KClO3 = KCl + O2"), "2 KClO₃(s) → 2 KCl(s) + 3 O₂(g)");
  igual(e("Fe2O3 + CO = Fe + CO2"), "Fe₂O₃(s) + 3 CO(g) → 2 Fe(s) + 3 CO₂(g)");
  igual(e("CuSO4 + H2O = CuSO4.5H2O"), "CuSO₄(s) + 5 H₂O(l) → CuSO₄·5H₂O(s)");
  igual(e("NaCl + H2SO4 = NaHSO4 + HCl"), "NaCl(s) + H₂SO₄(l) → NaHSO₄(s) + HCl(g)");
  igual(e("AgCl + NH3 = [Ag(NH3)2]Cl"), "AgCl(s) + 2 NH₃(aq) → [Ag(NH₃)₂]Cl(aq)");
  igual(e("HCl(g) + NH3(g) = NH4Cl(s)"), "HCl(g) + NH₃(g) → NH₄Cl(s)");
});

teste("equações iônicas completa e líquida", () => {
  const l = (t) => escrito(Estados.ionicas(reacaoDe(t))?.liquida ?? null);
  igual(escrito(Estados.ionicas(reacaoDe("BaCl2 + Na2SO4 = BaSO4 + NaCl")).completa), "Ba²⁺(aq) + 2 Cl⁻(aq) + 2 Na⁺(aq) + SO₄²⁻(aq) → BaSO₄(s) + 2 Na⁺(aq) + 2 Cl⁻(aq)");
  igual(l("BaCl2 + Na2SO4 = BaSO4 + NaCl"), "Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)");
  igual(l("H2SO4 + NaOH = Na2SO4 + H2O"), "H⁺(aq) + OH⁻(aq) → H₂O(l)");
  igual(l("CH3COOH + NaOH = CH3COONa + H2O"), "CH₃COOH(aq) + OH⁻(aq) → CH₃COO⁻(aq) + H₂O(l)");
  igual(l("CaCO3 + HCl = CaCl2 + CO2 + H2O"), "CaCO₃(s) + 2 H⁺(aq) → Ca²⁺(aq) + CO₂(g) + H₂O(l)");
  igual(l("Zn + CuSO4 = ZnSO4 + Cu"), "Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)");
  igual(l("NaCl + KNO3 = NaNO3 + KCl"), null);
  igual(l("Na + Cl2 = NaCl"), null);
  igual(l("CaCO3 = CaO + CO2"), null);
});

teste("iônica líquida é a mesma soma das semirreações", () => {
  const chave = (r) => [r.esquerda, r.direita].map((l) => l.map(({ especie, n }) => `${n} ${especie.formula} ${especie.carga}`).sort().join(" + ")).join(" = ");
  for (const t of ["KMnO4 + HCl = KCl + MnCl2 + H2O + Cl2", "KMnO4 + H2O2 + H2SO4 = K2SO4 + MnSO4 + H2O + O2", KMNO4, "Cu + HNO3 = Cu(NO3)2 + NO + H2O", "K2Cr2O7 + FeSO4 + H2SO4 = Cr2(SO4)3 + Fe2(SO4)3 + K2SO4 + H2O",
    "Zn + HCl = ZnCl2 + H2", "Cl2 + NaOH = NaCl + NaClO + H2O", "Na2S2O3 + I2 = Na2S4O6 + NaI", "Al + NaOH + H2O = Na[Al(OH)4] + H2", "MnO2 + HCl = MnCl2 + Cl2 + H2O"]) {
    igual(chave(Estados.ionicas(reacaoDe(t)).liquida), chave(Redox.semirreacoes(Formulas.lerEquacao(t), "acido").soma));
  }
});

const prever = (texto) => Sugestoes.daMistura(Formulas.lerEquacao(texto).reagentes);
const lado = (especies) => especies.map((e) => `${e.formula} ${e.carga}`).sort().join(" + ");
const mesmaReacao = (a, b) => lado(a.reagentes) === lado(b.reagentes) && lado(a.produtos) === lado(b.produtos);

// Escritas a partir de livros-texto de química geral, não da saída do programa.
const DE_LIVRO = `
CH4 + O2 = CO2 + H2O
C3H8 + O2 = CO2 + H2O
C4H10 + O2 = CO2 + H2O
C8H18 + O2 = CO2 + H2O
C2H5OH + O2 = CO2 + H2O
C6H12O6 + O2 = CO2 + H2O
C2H2 + O2 = CO2 + H2O
C8H18 + O2 = CO + H2O
CH3COOH + O2 = CO2 + H2O
C + O2 = CO2
S + O2 = SO2
CO + O2 = CO2
HCl + NaOH = NaCl + H2O
H2SO4 + NaOH = Na2SO4 + H2O
H2SO4 + NaOH = NaHSO4 + H2O
HNO3 + KOH = KNO3 + H2O
H3PO4 + Ca(OH)2 = Ca3(PO4)2 + H2O
H3PO4 + NaOH = NaH2PO4 + H2O
H3PO4 + NaOH = Na3PO4 + H2O
CH3COOH + NaOH = CH3COONa + H2O
HCl + Mg(OH)2 = MgCl2 + H2O
HCl + Al(OH)3 = AlCl3 + H2O
H2SO4 + Al(OH)3 = Al2(SO4)3 + H2O
HNO3 + Fe(OH)3 = Fe(NO3)3 + H2O
H2SO4 + Ba(OH)2 = BaSO4 + H2O
HF + NaOH = NaF + H2O
NH3 + HCl = NH4Cl
NH3 + HNO3 = NH4NO3
NH3 + H2SO4 = (NH4)2SO4
CaO + HCl = CaCl2 + H2O
CuO + H2SO4 = CuSO4 + H2O
Fe2O3 + HCl = FeCl3 + H2O
MgO + HNO3 = Mg(NO3)2 + H2O
Al2O3 + H2SO4 = Al2(SO4)3 + H2O
ZnO + HCl = ZnCl2 + H2O
CO2 + NaOH = Na2CO3 + H2O
CO2 + NaOH = NaHCO3
CO2 + Ca(OH)2 = CaCO3 + H2O
SO2 + NaOH = Na2SO3 + H2O
SO3 + NaOH = Na2SO4 + H2O
CaO + CO2 = CaCO3
CaO + SiO2 = CaSiO3
Al(OH)3 + NaOH = Na[Al(OH)4]
Zn(OH)2 + NaOH = Na2[Zn(OH)4]
NaHCO3 + NaOH = Na2CO3 + H2O
AgNO3 + NaCl = AgCl + NaNO3
AgNO3 + KBr = AgBr + KNO3
BaCl2 + Na2SO4 = BaSO4 + NaCl
Pb(NO3)2 + KI = PbI2 + KNO3
CaCl2 + Na2CO3 = CaCO3 + NaCl
CuSO4 + NaOH = Cu(OH)2 + Na2SO4
FeCl3 + NaOH = Fe(OH)3 + NaCl
MgCl2 + NaOH = Mg(OH)2 + NaCl
CuSO4 + Na2S = CuS + Na2SO4
CuSO4 + H2S = CuS + H2SO4
CaCl2 + Na3PO4 = Ca3(PO4)2 + NaCl
K2CrO4 + Pb(NO3)2 = PbCrO4 + KNO3
K2CrO4 + AgNO3 = Ag2CrO4 + KNO3
AgNO3 + NaOH = Ag2O + H2O + NaNO3
AgNO3 + HCl = AgCl + HNO3
BaCl2 + H2SO4 = BaSO4 + HCl
CaCO3 + HCl = CaCl2 + CO2 + H2O
Na2CO3 + HCl = NaCl + CO2 + H2O
NaHCO3 + HCl = NaCl + CO2 + H2O
NaHCO3 + CH3COOH = CH3COONa + CO2 + H2O
MgCO3 + H2SO4 = MgSO4 + CO2 + H2O
FeS + HCl = FeCl2 + H2S
Na2SO3 + HCl = NaCl + SO2 + H2O
NH4Cl + NaOH = NaCl + NH3 + H2O
NH4Cl + Ca(OH)2 = CaCl2 + NH3 + H2O
CH3COONa + HCl = CH3COOH + NaCl
NaCl + H2SO4 = NaHSO4 + HCl
CaF2 + H2SO4 = CaSO4 + HF
AlCl3 + Na2CO3 + H2O = Al(OH)3 + CO2 + NaCl
AlCl3 + NH3 + H2O = Al(OH)3 + NH4Cl
CaCO3 + CO2 + H2O = Ca(HCO3)2
CuSO4 + NH3 = [Cu(NH3)4]SO4
AgCl + NH3 = [Ag(NH3)2]Cl
Zn + HCl = ZnCl2 + H2
Mg + HCl = MgCl2 + H2
Fe + HCl = FeCl2 + H2
Al + HCl = AlCl3 + H2
Al + H2SO4 = Al2(SO4)3 + H2
Mg + CH3COOH = Mg(CH3COO)2 + H2
Zn + CuSO4 = ZnSO4 + Cu
Fe + CuSO4 = FeSO4 + Cu
Cu + AgNO3 = Cu(NO3)2 + Ag
Al + CuSO4 = Al2(SO4)3 + Cu
Mg + ZnSO4 = MgSO4 + Zn
Pb + Cu(NO3)2 = Pb(NO3)2 + Cu
Na + H2O = NaOH + H2
K + H2O = KOH + H2
Ca + H2O = Ca(OH)2 + H2
Fe + H2O = Fe3O4 + H2
Cl2 + NaBr = NaCl + Br2
Cl2 + KI = KCl + I2
Br2 + KI = KBr + I2
Al + Fe2O3 = Al2O3 + Fe
Fe2O3 + CO = Fe + CO2
CuO + H2 = Cu + H2O
Al + NaOH + H2O = Na[Al(OH)4] + H2
CaCO3 = CaO + CO2
NaHCO3 = Na2CO3 + CO2 + H2O
Cu(OH)2 = CuO + H2O
Al(OH)3 = Al2O3 + H2O
CuSO4.5H2O = CuSO4 + H2O
H2O2 = H2O + O2
KClO3 = KCl + O2
NH4NO3 = N2O + H2O
(NH4)2Cr2O7 = N2 + Cr2O3 + H2O
Pb(NO3)2 = PbO + NO2 + O2
HgO = Hg + O2
H2CO3 = CO2 + H2O
H2O = H2 + O2
H2 + O2 = H2O
N2 + H2 = NH3
H2 + Cl2 = HCl
Na + Cl2 = NaCl
Mg + O2 = MgO
Al + O2 = Al2O3
Fe + Cl2 = FeCl3
Fe + S = FeS
Mg + N2 = Mg3N2
P4 + Cl2 = PCl3
SO2 + O2 = SO3
CaO + H2O = Ca(OH)2
Na2O + H2O = NaOH
SO3 + H2O = H2SO4
P4O10 + H2O = H3PO4
CaC2 + H2O = Ca(OH)2 + C2H2
`.trim().split("\n");
teste(`sugere ${DE_LIVRO.length} reações de livro-texto`, () => {
  const faltam = DE_LIVRO.filter((t) => !prever(t).reacoes.some((r) => mesmaReacao(r.equacao, Formulas.lerEquacao(t))));
  igual(faltam, []);
});

const NAO_REAGEM = `Cu + HCl|Ag + HCl|Au + HCl|Au + H2SO4|Hg + HCl|Pt + HNO3|Au + HNO3|Cu + ZnSO4|Ag + CuSO4|Zn + MgCl2|Fe + ZnSO4|Cu + FeSO4|Ag + H2O|Cu + H2O|Au + O2|Pt + O2|Cu + NaOH|Cu + ZnO
I2 + NaCl|Br2 + KCl|I2 + KBr|NaCl + KNO3|KCl + NaNO3|NaCl + CuSO4|K2SO4 + NaNO3|NH4Cl + KNO3|HCl + NaNO3|HCl + K2SO4|CH3COOH + NaCl|H2CO3 + NaCl|CO2 + CaCl2|NaCl + NaOH|KNO3 + NaOH|BaSO4 + HCl|AgCl + HNO3|CuS + HCl
He + O2|Ar + Na|CO2 + O2|SiO2 + H2O|Fe2O3 + H2O|CuO + H2O|NaOH + KOH|CaO + Na2O|NO + NaOH|HCl + H3PO4|NaCl + H2O|NH3 + NaCl|Na2CO3|NaOH`
  .split(/[|\n]/);
teste(`${NAO_REAGEM.length} misturas não reagem, com o motivo`, () => {
  igual(NAO_REAGEM.filter((t) => { const r = prever(t); return r.tipo !== "nao" || r.motivo.length < 15; }), []);
});

teste("não sei prever: casos fora das regras", () => {
  const casos = ["Cr + HNO3", "Na + HNO3", "KMnO4 + H2SO4", "KMnO4 + NaOH", "K2Cr2O7 + NaOH", "KClO3 + S", "KMnO4 + C2H5OH", "NaClO + NH3", "Pb + HCl", "Na + CuSO4", "Xe + F2", "CaSO4 + Na2CO3", "AgCl + KI", "FeCl3 + CH3COONa", "HCl + NaOH + CuSO4"];
  igual(casos.filter((t) => prever(t).tipo !== "naosei"), []);
  igual(/tóxic/.test(prever("NaClO + NH3").motivo), true);
});

// Coeficientes conferidos à mão, fora do programa.
const REDOX_DE_LIVRO = `
2 KMnO4 + 10 FeSO4 + 8 H2SO4 = K2SO4 + 2 MnSO4 + 5 Fe2(SO4)3 + 8 H2O
2 KMnO4 + 5 H2C2O4 + 3 H2SO4 = K2SO4 + 2 MnSO4 + 10 CO2 + 8 H2O
2 KMnO4 + 5 H2O2 + 3 H2SO4 = K2SO4 + 2 MnSO4 + 5 O2 + 8 H2O
2 KMnO4 + 3 Na2SO3 + 1 H2O = 2 MnO2 + 3 Na2SO4 + 2 KOH
2 KMnO4 + Na2SO3 + 2 KOH = 2 K2MnO4 + Na2SO4 + H2O
2 KMnO4 + 16 HCl = 2 KCl + 2 MnCl2 + 5 Cl2 + 8 H2O
K2Cr2O7 + 6 FeSO4 + 7 H2SO4 = K2SO4 + Cr2(SO4)3 + 3 Fe2(SO4)3 + 7 H2O
K2Cr2O7 + 14 HCl = 2 KCl + 2 CrCl3 + 3 Cl2 + 7 H2O
3 Cu + 8 HNO3 = 3 Cu(NO3)2 + 2 NO + 4 H2O
Cu + 4 HNO3 = Cu(NO3)2 + 2 NO2 + 2 H2O
4 Zn + 10 HNO3 = 4 Zn(NO3)2 + NH4NO3 + 3 H2O
Cu + 2 H2SO4 = CuSO4 + SO2 + 2 H2O
8 KI + 9 H2SO4 = 8 KHSO4 + 4 I2 + H2S + 4 H2O
H2O2 + 2 KI + H2SO4 = K2SO4 + I2 + 2 H2O
3 Cl2 + 6 NaOH = 5 NaCl + NaClO3 + 3 H2O
2 Na2S2O3 + I2 = Na2S4O6 + 2 NaI
KIO3 + 5 KI + 3 H2SO4 = 3 K2SO4 + 3 I2 + 3 H2O
2 CuSO4 + 4 KI = 2 CuI + I2 + 2 K2SO4
Au + HNO3 + 4 HCl = H[AuCl4] + NO + 2 H2O
3 NO2 + H2O = 2 HNO3 + NO
2 KMnO4 + KI + H2O = 2 MnO2 + KIO3 + 2 KOH
3 Mg + 8 HNO3 = 3 Mg(NO3)2 + 2 NO + 4 H2O
2 KClO3 + 4 HCl = 2 KCl + 2 ClO2 + Cl2 + 2 H2O
`.trim().split("\n");
teste("oxirreduções de livro-texto: produtos e coeficientes, sem precisar digitar o ácido", () => {
  for (const t of REDOX_DE_LIVRO) {
    const dita = Formulas.lerEquacao(t);
    const achada = prever(t).reacoes.find((r) => mesmaReacao(r.equacao, dita));
    if (!achada) throw new Error(`não sugeriu ${t}`);
    const c = Balanceia.resolver(dita).coeficientes ?? Redox.escolher(dita);
    igual(c.map(Number), t.split(/ [+=] /).map((x) => Number(/^\d+(?= )/.exec(x)?.[0] ?? 1)));
  }
  igual(prever("KMnO4 + FeSO4").reacoes[0].texto, prever("KMnO4 + FeSO4 + H2SO4").reacoes[0].texto);
  igual(prever("Cu + HNO3").reacoes.map((r) => r.condicao), ["HNO₃ diluído", "HNO₃ concentrado"]);
  igual(prever("Zn + H2SO4").reacoes.map((r) => r.equacao.produtos[1].formula), ["H2", "SO2"]);
});

teste("tabela redox: toda sugestão fecha, tem estados, e suas semirreações estão nos pares", () => {
  const lado = (especies) => {
    const l = especies.filter((e) => !["H2O", "OH", "e"].includes(e.formula));
    return l.filter((e) => e.formula !== "H" || l.every((x) => x.formula === "H")).map((e) => Formulas.unicode({ ...e, estado: null })).sort().join(" + ");
  };
  const lados = (t) => lado(Formulas.separarTermos(t).map(Formulas.ler));
  const pares = new Set(ParesRedox.pares.map((p) => `${lados(p.oxidada)} = ${lados(p.reduzida)}`));
  const especies = (termos) => lado(termos.map((t) => t.especie));
  const usados = new Set();
  for (const r of ParesRedox.reacoes) {
    const texto = `${[...r.reagentes, ...r.meio].join(" + ")} = ${r.produtos.join(" + ")}`;
    const equacao = Formulas.lerEquacao(texto);
    const c = Balanceia.resolver(equacao).coeficientes ?? Redox.escolher(equacao);
    if (!c) throw new Error(`não fecha: ${texto}`);
    const n = equacao.reagentes.length;
    const reacao = { esquerda: equacao.reagentes.map((especie, i) => ({ especie, n: c[i] })), direita: equacao.produtos.map((especie, i) => ({ especie, n: c[i + n] })) };
    if (!Estados.dar(reacao)) throw new Error(`sem estados: ${texto}`);
    const s = Redox.semirreacoes(equacao, "acido");
    if (!s && r.reagentes.includes("PbS")) continue; // o nox do S no PbS não é decidido pela página
    for (const par of [`${especies(s.reducao.esquerda)} = ${especies(s.reducao.direita)}`, `${especies(s.oxidacao.direita)} = ${especies(s.oxidacao.esquerda)}`]) {
      if (!pares.has(par)) throw new Error(`${texto}: falta o par ${par}`);
      usados.add(par);
    }
  }
  igual([...pares].filter((p) => !usados.has(p)), ["SO₄²⁻ = PbS"]);
});

teste("tabela redox: toda sugestão tem fonte, e o que ficou sem fonte não é sugerido", () => {
  const usadas = new Set(ParesRedox.reacoes.flatMap((r) => r.fontes));
  igual([...usadas].filter((f) => !ParesRedox.fontes.has(f)), []);
  igual([...ParesRedox.fontes.keys()].filter((f) => !usadas.has(f)), []);
  igual([...ParesRedox.fontes.values()].every((f) => f.titulo && /^https:\/\//.test(f.link)), true);
  igual(["Ni + HNO3", "Cl2 + Na2S"].map((t) => prever(t).tipo), ["naosei", "naosei"]);
  igual(ParesRedox.de(["KMnO4", "NaNO2"]).map((r) => r.condicao), ["meio ácido"]);
  igual(prever("Cu + HNO3").reacoes[0].nota, ParesRedox.CONFERENCIA);
});

teste("LaTeX: índices, cargas e variações viram a fórmula no campo", () => {
  const casos = {
    "MnO{_4^(-4)}": "MnO₄⁴⁻", "MnO_4^{4-}": "MnO₄⁴⁻", "MnO_{4}^{-4}": "MnO₄⁴⁻", "MnO^{4-}_4": "MnO₄⁴⁻", "MnO_4^4-": "MnO₄⁴⁻", "{MnO_4}^{-}": "{MnO₄}⁻",
    "\\ce{SO4^2-}": "SO₄²⁻", "$\\mathrm{Fe}^{3+}$": "Fe³⁺", "C_{12}H_{22}O_{11}": "C₁₂H₂₂O₁₁", "(NH_4)_2SO_4": "(NH₄)₂SO₄", "Fe^+3": "Fe³⁺", "e^-": "e⁻",
    "CuSO_4\\cdot 5H_2O": "CuSO₄·5H₂O", "2H_2 + O_2 \\rightarrow 2H_2O_{(l)}": "2H₂ + O₂ → 2H₂O(l)", "N_2O_4 \\rightleftharpoons NO_2": "N₂O₄ ⇌ NO₂",
    "KMnO4 + HCl": "KMnO₄ + HCl", "SO42- + Fe3+ + H+": "SO₄²⁻ + Fe³⁺ + H⁺", "Zn+HCl": "Zn+HCl", "2MnO4- + ": "2MnO₄⁻ + ", "propano + oxigênio": "propano + oxigênio", "K4[Fe(CN)6]": "K₄[Fe(CN)₆]",
    "H2+ + O2": "H₂+ + O₂", "N3- + H+": "N₃- + H⁺", "Zn + HCl-> ": "Zn + HCl-> ",
  };
  for (const [de, para] of Object.entries(casos)) igual(Notacao.formatar(de, true), para);
  igual(Notacao.formatar("Zn+"), "Zn+");
  igual(Notacao.formatar("HCl-"), "HCl-");
});

teste("LaTeX: digitar letra por letra dá o mesmo que colar, e a leitura não muda", () => {
  const letraPorLetra = (t) => Notacao.formatar([...t].reduce((campo, c) => Notacao.formatar(campo + c), ""), true);
  const leitura = (t) => { try { return JSON.stringify(Formulas.lerEquacao(t)); } catch (e) { return "erro"; } };
  const equacoes = [...ParesRedox.reacoes.map((r) => `${r.reagentes.join(" + ")} = ${r.produtos.join(" + ")}`), ...REDOX_DE_LIVRO, ...REAGENTES.map((r) => `${r.formula}+${r.formula}`),
    "Cr2O7^2-+H^++e^-=Cr^3++H2O", "Fe3+ + I- = Fe2+ + I2", "Fe3++I-=Fe2++I2", "SO42-(aq) + Ba2+(aq) -> BaSO4(s)", "MnO4- + SO3^2- -> MnO2 + SO4^2-", "Zn+Cu2+->Zn2++Cu", "Al{3+} + OH{-} = Al(OH)3", "NH4+ + OH- → NH3 + H2O", "[Fe(CN)6]4- + Cl2 = [Fe(CN)6]3- + Cl-", "I3- + e- = I-", "CuSO4.5H2O = CuSO4 + H2O"];
  for (const t of equacoes) {
    igual(leitura(t) !== "erro", true);
    for (const f of [letraPorLetra(t), Notacao.formatar(t, true)]) if (leitura(f) !== leitura(t)) throw new Error(`${t} virou ${f}`);
  }
  for (const [de, para] of [["MnO{_4^(-4)}", "MnO₄⁴⁻"], ["MnO_4^{4-} + H^+ = Mn^{2+} + H_2O", "MnO₄⁴⁻ + H⁺ = Mn²⁺ + H₂O"], ["C_12H_22O_11", "C₁₂H₂₂O₁₁"], ["\\ce{SO4^2-}", "SO₄²⁻"]]) igual(letraPorLetra(de), para);
  igual(Formulas.unicode(Formulas.ler("MnO{_4^(-4)}")), "MnO₄⁴⁻");
  igual(leitura("MnO₄⁻->MnO₂"), leitura("MnO4- -> MnO2"));
});

teste("íons", () => {
  igual(prever("Ag+ + Cl-").reacoes[0].texto, "Ag^+ + Cl^- = AgCl");
  igual(prever("H+ + CO3^2-").reacoes[0].texto, "H^+ + CO3^2- = CO2 + H2O");
  igual(prever("Na+ + NO3-").tipo, "nao");
  igual(prever("Fe3+ + I-").tipo, "naosei");
});

teste("varredura: toda sugestão dos reagentes, sozinhos e aos pares, fecha em átomos e carga", () => {
  const especies = REAGENTES.map((r) => Formulas.ler(r.formula));
  igual(new Set(REAGENTES.map((r) => r.formula)).size, REAGENTES.length);
  const misturas = especies.flatMap((e, i) => [[e], ...especies.slice(i + 1).map((o) => [e, o])]);
  let total = 0;
  for (const m of misturas) {
    const r = Regras.prever(m);
    if (r.tipo !== "sim") { igual(typeof r.motivo, "string"); continue; }
    const s = Sugestoes.daMistura(m);
    igual([m.map((e) => e.formula), s.reacoes.length], [m.map((e) => e.formula), r.lista.length]);
    for (const { texto } of s.reacoes) {
      const { reagentes, produtos } = Formulas.lerEquacao(texto);
      const coeficientes = Balanceia.resolver({ reagentes, produtos }).coeficientes ?? Redox.escolher({ reagentes, produtos });
      const saldo = {};
      [...reagentes, ...produtos].forEach((e, i) => {
        const n = Number(coeficientes[i]) * (i < reagentes.length ? 1 : -1);
        for (const [s, q] of Object.entries({ ...e.atomos, carga: e.carga })) saldo[s] = (saldo[s] ?? 0) + q * n;
      });
      if (Object.values(saldo).some(Boolean)) throw new Error(texto);
      total++;
    }
  }
  if (total < 1000) throw new Error(`só ${total} sugestões`);
});

teste("sugestões enquanto se digita", () => {
  const s = (t) => Sugestoes.para(t);
  igual(s(""), null);
  igual(s("HCl + NaOH = NaCl"), null);
  igual(s("HCl + NaOH").reacoes[0].texto, "HCl + NaOH = NaCl + H2O");
  igual(s("ácido clorídrico + hidróxido de sódio").reacoes[0].texto, "HCl + NaOH = NaCl + H2O");
  igual(s("HCl + Na").completar.map((c) => c.texto).slice(0, 2), ["HCl + NaOH", "HCl + NaCl"]);
  igual(s("HCl + ").reacoes.length, 5);
  igual(s("2 HCl + Ca(OH)2").reacoes[0].texto, "HCl + Ca(OH)2 = CaCl2 + H2O");
  igual([s("Cu + HCl").mensagem.tipo, s("Cu + HCl").reacoes.length > 0], ["nao", false]);
  igual(s("Cu + H").mensagem, null);
  igual([s("AgNO3 + Na").mensagem, s("Cr + HNO3").mensagem.tipo], [null, "naosei"]);
  igual(s("KMnO4 + FeSO4").reacoes[0].texto, "KMnO4 + FeSO4 + H2SO4 = K2SO4 + MnSO4 + Fe2(SO4)3 + H2O");
  igual(s("NaClO + HCl").reacoes[0].aviso, "Cl₂ é tóxico");
  igual(s("CO + ").completar, []);
  igual(s("KMnO4 + H").completar.map((c) => c.especie.formula), ["HCl", "H2SO4", "H2O", "HNO3", "H2"]);
  igual(s("CaCO3").reacoes[0].texto, "CaCO3 = CaO + CO2");
  igual(s("magn").completar[0].texto, "Mg");
  igual(s("CO").completar.some((c) => c.especie.formula === "CO2"), true);
  igual(s("xyz + HCl"), null);
  igual(s("HCl + FeS").reacoes[0].aviso, "H₂S é tóxico");
});

const daEstrutura = (smiles) => Formulas.unicode(Substancia.deEstrutura(smiles));
teste("a estrutura vira a fórmula usual, e um isômero dela não", () => {
  igual(["CCO", "COC", "CC(=O)O", "COC=O", "NC(N)=O", "OC(=O)c1ccccc1"].map(daEstrutura), ["C₂H₅OH", "C₂H₆O", "CH₃COOH", "C₂H₄O₂", "CO(NH₂)₂", "C₇H₆O₂"]);
});
teste("sal: o cátion vem antes e os grupos levam parênteses", () => {
  igual(["[Na+].[OH-]", "[Li+].[Br-]", "[Ca+2].[Cl-].[Cl-]", "[Sr+2].[N+](=O)([O-])[O-].[N+](=O)([O-])[O-]", "[NH4+]"].map(daEstrutura), ["NaOH", "LiBr", "CaCl₂", "Sr(NO₃)₂", "NH₄⁺"]);
  falha(() => Substancia.deEstrutura("[2H]O[2H]"), "isótopo");
});
teste("na pesquisa, o que é fórmula ou nome da lista não precisa de internet", () => {
  igual(["etanol", "CO", "CO2", "Ca(OH)2", "CCO", "C1CC1", "benzofenona", ""].map((t) => { const e = Substancia.local(t); return e && Formulas.unicode(e); }), ["C₂H₅OH", "CO", "CO₂", "Ca(OH)₂", null, null, null, null]);
});

(async () => {
  let falhas = 0;
  for (const { nome, funcao } of testes) {
    const li = document.createElement("li");
    try {
      await funcao();
      li.className = "passou";
      li.textContent = nome;
    } catch (erro) {
      falhas++;
      li.className = "falhou";
      li.textContent = `${nome}: ${erro.message}`;
    }
    document.getElementById("lista").append(li);
  }
  document.getElementById("resumo").textContent = `${testes.length} testes, ${falhas} falhas`;
})();

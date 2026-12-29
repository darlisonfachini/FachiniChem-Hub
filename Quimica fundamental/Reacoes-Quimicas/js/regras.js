// Prevê os produtos pelas regras de química geral. Sem tela. Três respostas:
//   { tipo: "sim", lista: [{ familia, condicao, produtos, mais }] }  "mais" é a água que faltou nos reagentes
//   { tipo: "nao", motivo }     não reage
//   { tipo: "naosei", motivo }  fora das regras. Na dúvida, é esta a resposta.
// As oxirreduções que dependem do meio e da concentração estão em pares-redox.js.
const Regras = (() => {
  const { GRUPO_1, GRUPO_2 } = Ions;
  const sim = (...lista) => ({ tipo: "sim", lista });
  const op = (familia, produtos, condicao = "", mais = []) => ({ familia, produtos, condicao, mais });
  const nao = (motivo) => ({ tipo: "nao", motivo });
  const naoSei = (motivo = "Esta mistura está fora das minhas regras.") => ({ tipo: "naosei", motivo });
  const REDOX = "É uma oxirredução, e o produto depende do meio e da concentração.";
  const uni = (f) => Formulas.unicode({ ...Formulas.ler(f), estado: null });

  // Potencial padrão de redução em água, em volts (valores usuais de tabela, 25 °C). Ordena a série de reatividade.
  const E0 = { Li: -3.04, K: -2.93, Ba: -2.91, Sr: -2.90, Ca: -2.87, Na: -2.71, Mg: -2.37, Al: -1.66, Mn: -1.18, Zn: -0.76, Cr: -0.74, Fe: -0.45, Cd: -0.40, Co: -0.28, Ni: -0.26, Sn: -0.14, Pb: -0.13, Cu: 0.34, Ag: 0.80, Hg: 0.85, Pt: 1.19, Au: 1.50 };
  const HALOGENIOS = ["F2", "Cl2", "Br2", "I2"]; // do mais ao menos reativo
  // Carga dos cátions que as regras conhecem. Fora dela, a resposta é "não sei".
  const CARGAS = { Fe: [2, 3], Cu: [2], Hg: [2], Pb: [2], Sn: [2], Mn: [2], Cr: [3], Ni: [2], Co: [2] };
  const AO_REAGIR = { Li: 1, Na: 1, K: 1, Rb: 1, Cs: 1, Mg: 2, Ca: 2, Sr: 2, Ba: 2, Al: 3, Mn: 2, Zn: 2, Cr: 3, Fe: 2, Cd: 2, Co: 2, Ni: 2, Sn: 2, Pb: 2, Cu: 2, Ag: 1, Hg: 2 };

  // pKa do ácido de cada ânion (primeira ionização, valores usuais de tabela). Ânion ausente: ácido forte.
  const FRACOS = {
    F: ["HF", 3.2], CH3COO: ["CH3COOH", 4.8], HCOO: ["HCOOH", 3.8], CO3: ["H2CO3", 6.4], HCO3: ["H2CO3", 6.4], SO3: ["H2SO3", 1.9], HSO3: ["H2SO3", 1.9], S: ["H2S", 7.0], HS: ["H2S", 7.0],
    CN: ["HCN", 9.2], PO4: ["H3PO4", 2.1], HPO4: ["H3PO4", 2.1], H2PO4: ["H3PO4", 2.1], C2O4: ["H2C2O4", 1.3], HC2O4: ["H2C2O4", 1.3], SiO3: ["H2SiO3", 9.8],
  };
  const FORTES = ["Cl", "Br", "I", "NO3", "ClO4", "SO4"];
  const ACIDOS_DE_SAL = { HCO3: ["CO3", 2], HSO4: ["SO4", 2], HSO3: ["SO3", 2], HS: ["S", 2], H2PO4: ["PO4", 3], HPO4: ["PO4", 3] };
  const OXIDANTES = ["MnO4", "Cr2O7", "CrO4", "ClO", "OCl", "ClO2", "ClO3", "BrO", "BrO3", "IO", "IO3", "IO4", "S2O8", "BiO3"];
  const REDUTORES = ["I", "S", "HS", "SO3", "HSO3", "S2O3", "C2O4", "HC2O4", "NO2", "CN", "SCN", "HCOO", "H2PO2", "Fe2", "Sn2"];

  const OXIDOS_BASICOS = { Li2O: ["Li", 1], Na2O: ["Na", 1], K2O: ["K", 1], MgO: ["Mg", 2], CaO: ["Ca", 2], SrO: ["Sr", 2], BaO: ["Ba", 2], FeO: ["Fe", 2], Fe2O3: ["Fe", 3], CuO: ["Cu", 2], MnO: ["Mn", 2], NiO: ["Ni", 2], CoO: ["Co", 2], CdO: ["Cd", 2], Ag2O: ["Ag", 1], HgO: ["Hg", 2], ZnO: ["Zn", 2], Al2O3: ["Al", 3], PbO: ["Pb", 2], SnO: ["Sn", 2] };
  const ANFOTEROS = ["ZnO", "Al2O3", "PbO", "SnO"];
  const OXIDOS_ACIDOS = { CO2: ["CO3", 2, "H2CO3"], SO2: ["SO3", 2, "H2SO3"], SO3: ["SO4", 2, "H2SO4"], N2O5: ["NO3", 1, "HNO3"], P4O10: ["PO4", 3, "H3PO4"], P2O5: ["PO4", 3, "H3PO4"], Cl2O7: ["ClO4", 1, "HClO4"], SiO2: ["SiO3", 2, null] };
  const OXIDOS_NEUTROS = ["CO", "NO", "N2O"];
  const GASES_NOBRES = ["He", "Ne", "Ar", "Kr", "Xe"];

  // Reações de livro-texto que não saem das regras gerais: reagentes = produtos | condição | família.
  const CASOS = new Map();
  const chave = (formulas) => [...formulas].sort().join(" + ");
  for (const linha of `
H2 + O2 = H2O | faísca ou chama | Síntese
N2 + H2 = NH3 | ferro como catalisador, alta pressão e cerca de 450 °C | Síntese
H2 + F2 = HF | explosiva mesmo no escuro | Síntese
H2 + Cl2 = HCl | luz ou aquecimento | Síntese
H2 + Br2 = HBr | aquecimento | Síntese
H2 + I2 = HI | aquecimento; equilíbrio | Síntese
H2 + S = H2S | aquecimento | Síntese
C + O2 = CO2 | O₂ em excesso | Combustão
C + O2 = CO | O₂ limitado | Combustão incompleta
S + O2 = SO2 | queima do enxofre | Combustão
P4 + O2 = P4O10 | O₂ em excesso | Combustão
P4 + O2 = P4O6 | O₂ limitado | Combustão incompleta
Si + O2 = SiO2 | aquecimento forte | Síntese
N2 + O2 = NO | temperatura muito alta, como em um raio | Síntese
CO + O2 = CO2 | chama ou catalisador | Combustão
NO + O2 = NO2 | temperatura ambiente | Síntese
SO2 + O2 = SO3 | V₂O₅ como catalisador e cerca de 450 °C | Síntese
NH3 + O2 = NO + H2O | platina como catalisador e cerca de 850 °C | Combustão
NH3 + O2 = N2 + H2O | chama, sem catalisador | Combustão
H2S + O2 = SO2 + H2O | O₂ em excesso | Combustão
H2S + O2 = S + H2O | O₂ limitado | Combustão incompleta
P4 + Cl2 = PCl3 | Cl₂ limitado | Síntese
P4 + Cl2 = PCl5 | Cl₂ em excesso | Síntese
P4 + Br2 = PBr3 | Br₂ limitado | Síntese
C + S = CS2 | aquecimento forte | Síntese
Si + Cl2 = SiCl4 | aquecimento | Síntese
CuO + H2 = Cu + H2O | aquecimento | Deslocamento
Fe2O3 + H2 = Fe + H2O | aquecimento | Deslocamento
Fe3O4 + H2 = Fe + H2O | aquecimento | Deslocamento
PbO + H2 = Pb + H2O | aquecimento | Deslocamento
CuO + C = Cu + CO2 | aquecimento | Deslocamento
PbO + C = Pb + CO | aquecimento | Deslocamento
ZnO + C = Zn + CO | acima de 900 °C | Deslocamento
Fe2O3 + C = Fe + CO | alto-forno | Deslocamento
Fe2O3 + CO = Fe + CO2 | alto-forno | Deslocamento
Fe3O4 + CO = Fe + CO2 | alto-forno | Deslocamento
CuO + CO = Cu + CO2 | aquecimento | Deslocamento
PbO + CO = Pb + CO2 | aquecimento | Deslocamento
SiO2 + C = Si + CO | cerca de 2000 °C | Deslocamento
C + H2O = CO + H2 | vapor de água e carvão em brasa | Deslocamento
C + CO2 = CO | acima de 700 °C | Síntese
Al + Fe2O3 = Al2O3 + Fe | termita; ignição com magnésio | Deslocamento
Al + Fe3O4 = Al2O3 + Fe | termita; ignição | Deslocamento
Al + Cr2O3 = Al2O3 + Cr | termita; ignição | Deslocamento
Al + CuO = Al2O3 + Cu | termita; ignição | Deslocamento
Mg + CuO = MgO + Cu | aquecimento | Deslocamento
Mg + Fe2O3 = MgO + Fe | aquecimento | Deslocamento
Mg + CO2 = MgO + C | magnésio em chama | Deslocamento
CaC2 + H2O = Ca(OH)2 + C2H2 | temperatura ambiente | Dupla troca
NaH + H2O = NaOH + H2 | temperatura ambiente | Oxirredução
CaH2 + H2O = Ca(OH)2 + H2 | temperatura ambiente | Oxirredução
Mg3N2 + H2O = Mg(OH)2 + NH3 | temperatura ambiente | Dupla troca
SiO2 + HF = SiF4 + H2O | o HF corrói o vidro | Dupla troca
CuSO4 + H2O = CuSO4.5H2O | sal anidro e pouca água | Síntese (hidratação)
Fe3O4 + HCl = FeCl2 + FeCl3 + H2O | HCl concentrado, com aquecimento | Neutralização
Al + NaOH + H2O = Na[Al(OH)4] + H2 | solução de NaOH | Deslocamento
Al + KOH + H2O = K[Al(OH)4] + H2 | solução de KOH | Deslocamento
Zn + NaOH + H2O = Na2[Zn(OH)4] + H2 | solução concentrada e quente | Deslocamento
Zn + KOH + H2O = K2[Zn(OH)4] + H2 | solução concentrada e quente | Deslocamento
Mg + H2O = Mg(OH)2 + H2 | água quente; reação lenta | Deslocamento
Mg + H2O = MgO + H2 | vapor de água | Deslocamento
Zn + H2O = ZnO + H2 | vapor de água, com aquecimento forte | Deslocamento
Fe + H2O = Fe3O4 + H2 | vapor de água, com aquecimento forte | Deslocamento
H2O2 = H2O + O2 | MnO₂ ou KI como catalisador | Decomposição
H2O = H2 + O2 | eletrólise | Decomposição
KClO3 = KCl + O2 | aquecimento, com MnO₂ como catalisador | Decomposição
KClO4 = KCl + O2 | aquecimento forte | Decomposição
KMnO4 = K2MnO4 + MnO2 + O2 | cerca de 240 °C | Decomposição
KNO3 = KNO2 + O2 | aquecimento forte | Decomposição
NaNO3 = NaNO2 + O2 | aquecimento forte | Decomposição
AgNO3 = Ag + NO2 + O2 | aquecimento forte | Decomposição
HNO3 = NO2 + O2 + H2O | luz ou aquecimento | Decomposição
NH4NO3 = N2O + H2O | cerca de 200 °C; mais quente, pode explodir | Decomposição
NH4NO2 = N2 + H2O | aquecimento leve | Decomposição
NH4Cl = NH3 + HCl | aquecimento | Decomposição
(NH4)2CO3 = NH3 + CO2 + H2O | aquecimento leve | Decomposição
NH4HCO3 = NH3 + CO2 + H2O | aquecimento leve | Decomposição
(NH4)2Cr2O7 = Cr2O3 + N2 + H2O | aquecimento; o dicromato é cancerígeno | Decomposição
NH4OH = NH3 + H2O | aquecimento | Decomposição
HgO = Hg + O2 | acima de 500 °C; o vapor de Hg é tóxico | Decomposição
Ag2O = Ag + O2 | acima de 200 °C | Decomposição
H2CO3 = CO2 + H2O | temperatura ambiente | Decomposição
H2SO3 = SO2 + H2O | temperatura ambiente | Decomposição
N2O4 = NO2 | aquecimento; equilíbrio | Decomposição
NaN3 = Na + N2 | cerca de 300 °C; a azida é tóxica | Decomposição
NaCl = Na + Cl2 | eletrólise do sal fundido | Decomposição
Al2O3 = Al + O2 | eletrólise em criolita fundida | Decomposição
`.trim().split("\n")) {
    const [equacao, condicao, familia] = linha.split(" | ");
    const [r, p] = equacao.split(" = ").map((l) => l.split(" + "));
    const k = chave(r);
    CASOS.set(k, [...(CASOS.get(k) ?? []), op(familia, p, condicao)]);
  }

  // Óxido que cada metal forma ao reagir com O2.
  const COM_O2 = {
    Li: [["Li2O"]], Na: [["Na2O2", "O₂ em excesso"], ["Na2O", "O₂ limitado"]], K: [["KO2", "O₂ em excesso"], ["K2O", "O₂ limitado"]], Mg: [["MgO", "queima do magnésio"]], Ca: [["CaO"]], Sr: [["SrO"]], Ba: [["BaO", "O₂ limitado"], ["BaO2", "O₂ em excesso"]],
    Al: [["Al2O3"]], Zn: [["ZnO", "aquecimento"]], Fe: [["Fe3O4", "queima do ferro"], ["Fe2O3", "aquecimento com O₂ em excesso"]], Cu: [["CuO", "aquecimento"], ["Cu2O", "acima de 1000 °C"]], Hg: [["HgO", "cerca de 350 °C"]], Pb: [["PbO", "aquecimento"]], Sn: [["SnO2", "aquecimento"]], Ni: [["NiO", "aquecimento"]], Cr: [["Cr2O3", "aquecimento"]],
  };
  const COM_S = { Li: "Li2S", Na: "Na2S", K: "K2S", Mg: "MgS", Ca: "CaS", Ba: "BaS", Al: "Al2S3", Zn: "ZnS", Fe: "FeS", Pb: "PbS", Sn: "SnS", Ag: "Ag2S", Hg: "HgS" };
  const COM_HALOGENIO = { Fe: { F: 3, Cl: 3, Br: 3, I: 2 }, Cu: { F: 2, Cl: 2, Br: 2, I: 1 }, Sn: { Cl: 4, Br: 4, I: 4 }, Cr: { F: 3, Cl: 3, Br: 3 }, Ni: { F: 2, Cl: 2, Br: 2 }, Pb: { F: 2, Cl: 2, Br: 2, I: 2 }, Mn: { Cl: 2, Br: 2, I: 2 }, Co: { Cl: 2, Br: 2, I: 2 }, Hg: { Cl: 2, Br: 2, I: 2 }, Ag: { F: 1, Cl: 1, Br: 1, I: 1 }, Au: { Cl: 3 } };

  const mdc = (a, b) => (b ? mdc(b, a % b) : a);
  // Fórmula neutra de um cátion e um ânion: compor("Al", 3, "SO4", 2) dá "Al2(SO4)3".
  function compor(c, zc, a, za) {
    const d = mdc(zc, za);
    const [nc, na] = [za / d, zc / d];
    if (/COO$/.test(a) && nc === 1 && na === 1) return a + c;
    const grupo = (x, n) => (n === 1 ? x : /^[A-Z][a-z]?$/.test(x) || x.startsWith("[") ? x + n : `(${x})${n}`);
    return grupo(c, nc) + grupo(a, na);
  }

  const nomeDoMetal = (s) => `${["Ag", "Pt"].includes(s) ? "a" : "o"} ${ELEMENTOS[s].toLowerCase()}`;
  const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
  const soluvel = (formula) => Ions.dissociar({ ...Formulas.ler(formula), estado: null }) !== null;
  const alcalino = (s) => GRUPO_1.includes(s);

  function classificar(e) {
    const f = e.formula;
    const simbolos = Object.keys(e.atomos);
    const c = { e, f, simbolo: simbolos.length === 1 ? simbolos[0] : null };
    if (f === "e") return { ...c, tipo: "outro" };
    if (e.carga) return { ...c, tipo: "ion" };
    if (f === "H2O") return { ...c, tipo: "agua" };
    if (GASES_NOBRES.includes(f)) return { ...c, tipo: "nobre" };
    if (simbolos.length === 1) return { ...c, tipo: Estados.ehMetal(e) && f === c.simbolo ? "metal" : "ametal" };
    if (f in OXIDOS_BASICOS) return { ...c, tipo: "oxidoBasico" };
    if (f in OXIDOS_ACIDOS) return { ...c, tipo: "oxidoAcido" };
    if (OXIDOS_NEUTROS.includes(f)) return { ...c, tipo: "oxidoNeutro" };
    if (["NH3", "NH4OH"].includes(f)) return { ...c, tipo: "amonia" };
    const p = Ions.partes(e);
    if (p && p.cations.length === 1) {
      const [{ nome, carga }] = p.cations;
      const dados = { ...c, c: nome, zc: carga, a: p.anion === "C2H3O2" ? "CH3COO" : p.anion, za: p.cargaAnion, hidrato: p.hidrato };
      if (nome === "H") return { ...dados, tipo: "acido" };
      if (nome in CARGAS && !CARGAS[nome].includes(carga)) return { ...c, tipo: "outro" };
      return { ...dados, tipo: p.anion === "OH" ? "base" : "sal", soluvel: Ions.dissociar({ ...e, estado: null }) !== null };
    }
    // Compostos de C e H, sem metal: a combustão deles é previsível.
    if (e.atomos.C && e.atomos.H && simbolos.every((s) => ["C", "H", "O", "N", "S"].includes(s))) return { ...c, tipo: "organico" };
    return { ...c, tipo: "outro" };
  }
  const queima = (x) => x.tipo === "organico" || (x.tipo === "acido" && ["CH3COO", "HCOO", "C2O4"].includes(x.a));

  // Há um oxidante e um redutor na mistura?
  function oxirreducao(x, y) {
    const ions = [x, y].flatMap((k) => (k.c ? [k.c === "Fe" || k.c === "Sn" ? k.c + k.zc : k.c, k.a] : []));
    const tem = (...l) => ions.some((i) => l.includes(i));
    const acido = [x, y].some((k) => k.tipo === "acido" || k.a === "HSO4");
    if (tem("MnO4", "ClO", "OCl", "S2O8") && tem("Mn", "Co", "Ni", "Cr", "Pb")) return true;
    if (tem("ClO", "OCl") && tem("Br", "NH4")) return true;
    if (tem(...OXIDANTES) && (tem(...REDUTORES) || acido)) return true;
    if (acido && tem("NO2", "S2O3")) return true;
    if (acido && tem("NO3") && tem(...REDUTORES)) return true;
    if (tem("Fe3") && tem("I", "S", "HS", "SO3", "HSO3", "S2O3", "Sn2")) return true;
    if (tem("Cu", "Hg") && tem("SO3", "HSO3", "S2O3", "CN", "SCN", "Sn2")) return true;
    if (tem("Cu") && tem("I")) return true;
    return tem("Ag") && tem("Fe2", "Sn2", "S2O3", "SO3", "HSO3", "CN", "HCOO", "H2PO2");
  }

  // O que um cátion e um ânion formam em água: { f, por, mais }. "por" é o motivo de a troca ocorrer, ou null se tudo segue dissolvido.
  // Devolve null quando o produto é incerto.
  function encontro(c, zc, a, za) {
    if (c === "H") {
      if (a === "OH") return { f: ["H2O"], por: "forma água" };
      if (["CO3", "HCO3"].includes(a)) return { f: ["CO2", "H2O"], por: "libera CO₂" };
      if (["SO3", "HSO3"].includes(a)) return { f: ["SO2", "H2O"], por: "libera SO₂" };
      if (["S", "HS"].includes(a)) return { f: ["H2S"], por: "libera H₂S" };
      if (a === "SiO3") return { f: ["H2SiO3"], por: "forma um precipitado" };
      if (a in FRACOS) return { f: [FRACOS[a][0]], por: "forma um ácido fraco" };
      return FORTES.includes(a) ? { f: [compor("H", 1, a, za)], por: null } : null;
    }
    if (c.startsWith("[") || a.startsWith("[") || a === "Fe(CN)6") return null;
    if (c === "NH4") {
      if (a === "OH") return { f: ["NH3", "H2O"], por: "libera NH₃" };
      if (["CO3", "HCO3", "S", "HS", "CN", "SiO3", "PO4", ...OXIDANTES.filter((x) => !["CrO4", "Cr2O7"].includes(x)), "NO2"].includes(a)) return null;
      return { f: [compor(c, 1, a, za)], por: null };
    }
    if (alcalino(c)) return c === "Li" && ["PO4", "CO3", "F"].includes(a) ? null : { f: [compor(c, 1, a, za)], por: null };
    if (a === "OH") {
      if (c === "Ag") return { f: ["Ag2O", "H2O"], por: "forma um precipitado" };
      if (c === "Hg") return { f: ["HgO", "H2O"], por: "forma um precipitado" };
      if (["Ca", "Sr"].includes(c)) return null; // hidróxidos pouco solúveis: depende da concentração
      return { f: [compor(c, zc, a, za)], por: c === "Ba" ? null : "forma um precipitado" };
    }
    if (zc === 3 && ["CO3", "HCO3"].includes(a)) return ["Al", "Cr", "Fe"].includes(c) ? { f: [`${c}(OH)3`, "CO2"], por: "libera CO₂ e forma um precipitado", mais: a === "CO3" ? ["H2O"] : [] } : null;
    if (zc === 3 && a === "S") return ["Al", "Cr"].includes(c) ? { f: [`${c}(OH)3`, "H2S"], por: "libera H₂S e forma um precipitado", mais: ["H2O"] } : null;
    if (zc === 3 && ["CH3COO", "HCOO", "SO3", "C2O4", "F", "SiO3", "CrO4", "SCN"].includes(a)) return null;
    if (c === "Hg" && ["CO3", "PO4", "SO4", "F", "C2O4"].includes(a)) return null;
    if (["HCO3", "HSO3", "HS", "HSO4", "H2PO4", "HPO4", "HC2O4", "CN", "S2O3", "S4O6", "S2O8", "BO3", "SiO3", "AlO2", "ZnO2", "BiO3", "CrO2", "Cr2O7", "Se", "IO3", "IO4", "BrO", "IO", "ClO", "OCl", "SCN", "NO2", "H2PO2", "AsO3"].includes(a)) return null;
    if (GRUPO_2.includes(c) && a === "S") return null;
    const f = compor(c, zc, a, za);
    return { f: [f], por: soluvel(f) ? null : ["CaSO4", "Ag2SO4"].includes(f) ? "forma um precipitado em solução concentrada" : "forma um precipitado" };
  }

  const juntar = (...listas) => [...new Set(listas.flat())];
  // Ânions que não complexam, não hidrolisam nem trocam com um sólido: com eles, "não reage" é seguro.
  const INERTES = ["Cl", "Br", "NO3", "CH3COO", "ClO4"];
  const SO_ESPECTADORES = "Todos os produtos possíveis são solúveis, e nenhum é gás ou eletrólito fraco.";
  const insoluvel = (x) => `${uni(x.f)} é insolúvel em água, e a mistura não o dissolve.`;

  function acidoComBase(x, base) {
    if (oxirreducao(x, base)) return naoSei(REDOX);
    if (!FORTES.includes(x.a) && !(x.a in FRACOS)) return naoSei();
    const pKa = FRACOS[x.a]?.[1] ?? -2;
    if (pKa > 6 && !base.soluvel) return naoSei(`${uni(x.f)} é um ácido muito fraco para uma base insolúvel.`);
    const sal = encontro(base.c, base.zc, x.a, x.za);
    if (!sal || sal.mais || (base.zc === 3 && pKa > 4)) return naoSei();
    const lista = [op("Neutralização", juntar(sal.f, "H2O"), "")];
    if (alcalino(base.c)) lista.push(...sais_acidos(x, base.c, uni(x.f)));
    if (base.c === "Ca" && x.a === "PO4") lista.push(op("Neutralização parcial", ["Ca(H2PO4)2", "H2O"], "H₃PO₄ em excesso"));
    if (lista.length > 1) lista[0].condicao = "neutralização total";
    return sim(...lista);
  }
  function sais_acidos(x, c, nome) {
    const parciais = { SO4: [["HSO4", 1]], CO3: [["HCO3", 1]], SO3: [["HSO3", 1]], S: [["HS", 1]], PO4: [["HPO4", 2], ["H2PO4", 1]], C2O4: [["HC2O4", 1]] }[x.a] ?? [];
    return parciais.map(([a, za]) => op("Neutralização parcial", [compor(c, 1, a, za), "H2O"], za === 2 ? "2 mol de base por mol de ácido" : `${nome} em excesso`));
  }

  function acidoComAmonia(x, amonia) {
    if (!FORTES.includes(x.a) && !(x.a in FRACOS)) return naoSei();
    const agua = amonia.f === "NH4OH" ? ["H2O"] : [];
    const formas = { SO4: [["SO4", 2], ["HSO4", 1, "H₂SO₄ em excesso"]], PO4: [["H2PO4", 1, "1 mol de NH₃ por mol de ácido"], ["HPO4", 2, "2 mol de NH₃ por mol de ácido"]], CO3: [["HCO3", 1]], S: [["HS", 1]] }[x.a] ?? [[x.a, x.za]];
    return sim(...formas.map(([a, za, condicao]) => op("Neutralização", [compor("NH4", 1, a, za), ...agua], condicao)));
  }

  function acidoComOxido(x, y) {
    const [c, zc] = OXIDOS_BASICOS[y.f];
    if (oxirreducao(x, { c, zc, a: "O" })) return naoSei(REDOX);
    if ((FRACOS[x.a]?.[1] ?? -2) > 6) return naoSei();
    const r = acidoComBase(x, { c, zc, soluvel: true });
    if (r.tipo !== "sim") return r;
    const aquecer = ["Al2O3", "Fe2O3", "CuO"].includes(y.f) ? "com aquecimento" : "";
    return sim({ ...r.lista[0], condicao: aquecer });
  }

  function oxidoAcidoComBase(x, base) {
    const [a, za] = OXIDOS_ACIDOS[x.f];
    if (x.f === "SiO2") return alcalino(base.c) ? sim(op("Neutralização", [compor(base.c, 1, a, za), "H2O"], "base concentrada e quente, ou fundida")) : naoSei();
    if (!base.soluvel) return naoSei();
    const sal = encontro(base.c, base.zc, a, za);
    if (!sal) return naoSei();
    const lista = [op("Neutralização", [...sal.f, "H2O"], "")];
    if (["CO2", "SO2"].includes(x.f)) {
      lista[0].condicao = "base em excesso";
      lista.push(op("Neutralização parcial", [compor(base.c, base.zc, `H${a}`, 1)], `${uni(x.f)} em excesso`));
    }
    return sim(...lista);
  }

  const HIPOCLORITO = (sal) => ["ClO", "OCl"].includes(sal.a);

  function acidoComSal(x, sal) {
    if (HIPOCLORITO(sal)) return naoSei("Não misture hipoclorito com ácido: pode liberar Cl₂, um gás tóxico.");
    if (["SO4", "NO3"].includes(x.a) && ["Br", "I"].includes(sal.a) && !["Ag", "Pb", "Hg"].includes(sal.c)) return naoSei(REDOX);
    if (oxirreducao(x, sal)) return naoSei(REDOX);
    if (sal.hidrato) return naoSei();
    if (!FORTES.includes(x.a) && !(x.a in FRACOS)) return naoSei();
    if (x.a === sal.a) return x.za === 1 ? nao("O ácido e o sal têm o mesmo ânion.") : naoSei("Pode formar um sal ácido, conforme a proporção.");
    const pKa = FRACOS[x.a]?.[1] ?? -2;
    const fraco = FRACOS[sal.a];
    const formado = encontro("H", 1, sal.a, sal.za);
    const outro = encontro(sal.c, sal.zc, x.a, x.za);
    if (!formado) return naoSei();
    if (fraco) {
      if (["S", "HS"].includes(sal.a)) {
        if (["Cu", "Pb", "Ag", "Hg"].includes(sal.c)) return x.a === "NO3" ? naoSei(REDOX) : nao(`${uni(sal.f)} é tão pouco solúvel que não se dissolve em ácido.`);
        if (!alcalino(sal.c) && !GRUPO_2.includes(sal.c) && !["NH4", "Fe", "Mn", "Zn"].includes(sal.c)) return naoSei();
      }
      if (fraco[0] === FRACOS[x.a]?.[0]) return naoSei();
      if (fraco[1] - pKa < -1.4) return nao(`O ácido formado, ${uni(fraco[0])}, seria mais forte que ${uni(x.f)}.`);
      if (fraco[1] - pKa < 1.4) return naoSei("Os dois ácidos têm força parecida: forma-se um equilíbrio.");
      if (pKa > 0 && !sal.soluvel && !["CO3", "HCO3"].includes(sal.a)) return naoSei();
      if (x.a === "PO4") {
        if (!alcalino(sal.c) || !["CO3", "HCO3"].includes(sal.a)) return naoSei();
        return sim(op("Dupla troca", [compor(sal.c, 1, "HPO4", 2), "CO2", "H2O"], "libera CO₂"), op("Dupla troca", [compor(sal.c, 1, "H2PO4", 1), "CO2", "H2O"], "H₃PO₄ em excesso; libera CO₂"));
      }
      if (!outro || outro.mais) return naoSei();
      if (sal.a === "F" && x.a !== "SO4" && !sal.soluvel) return naoSei();
      return sim(op("Dupla troca", juntar(outro.f, formado.f), sal.f === "CaF2" ? "H₂SO₄ concentrado, com aquecimento" : formado.por));
    }
    if (!sal.soluvel) return ["Ag", "Pb", "Hg"].includes(sal.c) && x.a !== "NO3" ? naoSei() : nao(insoluvel(sal));
    if (outro?.por) {
      if (x.a === "S") {
        return ["Cu", "Pb", "Ag", "Hg"].includes(sal.c) ? sim(op("Dupla troca", juntar(outro.f, formado.f), outro.por))
          : ["Fe", "Mn", "Zn", "Ni", "Co", "Al", "Cr"].includes(sal.c) ? naoSei("O sulfeto deste metal só precipita se o ácido formado for neutralizado.") : naoSei();
      }
      if (["CO3", "HCO3"].includes(x.a)) return nao("O carbonato se dissolveria no ácido formado.");
      return pKa < 0 ? sim(op("Dupla troca", juntar(outro.f, formado.f), outro.por)) : naoSei("O precipitado se dissolve em parte no ácido formado.");
    }
    if (x.a === "SO4" && alcalino(sal.c) && ["Cl", "NO3"].includes(sal.a)) {
      return sim(op("Dupla troca", [compor(sal.c, 1, "HSO4", 1), compor("H", 1, sal.a, 1)], `H₂SO₄ concentrado, com aquecimento; diluído, não reage`));
    }
    return outro ? nao(SO_ESPECTADORES) : naoSei();
  }

  function salComBase(sal, base) {
    if (oxirreducao(sal, base) || sal.hidrato || ["Cr2O7", "MnO4"].includes(sal.a)) return naoSei();
    if (sal.a in ACIDOS_DE_SAL) {
      const [a, za] = ACIDOS_DE_SAL[sal.a];
      if (sal.c === base.c && base.soluvel) return sim(op("Neutralização", [compor(sal.c, sal.zc, a, za), "H2O"], ""));
      if (sal.a === "HCO3" && alcalino(sal.c) && ["Ca", "Ba"].includes(base.c)) return sim(op("Neutralização", [`${base.c}CO3`, compor(sal.c, 1, "OH", 1), "H2O"], "forma um precipitado"));
      return naoSei();
    }
    if (!base.soluvel) return alcalino(sal.c) && [...INERTES, "SO4"].includes(sal.a) ? nao(insoluvel(base)) : naoSei();
    if (sal.c === base.c) return nao("O sal e a base têm o mesmo cátion.");
    if (!sal.soluvel) return GRUPO_2.includes(sal.c) && alcalino(base.c) ? nao(insoluvel(sal)) : naoSei();
    if (sal.c === "Ca" && alcalino(base.c)) return naoSei("Ca(OH)₂ é pouco solúvel: só precipita em solução concentrada.");
    const [p, q] = [encontro(sal.c, sal.zc, "OH", 1), encontro(base.c, base.zc, sal.a, sal.za)];
    if (!p || !q) return naoSei();
    if (!p.por && !q.por) return nao(SO_ESPECTADORES);
    const lista = [op("Dupla troca", juntar(p.f, q.f), [p.por, q.por].filter(Boolean)[0])];
    if (alcalino(base.c) && sal.c in COMPLEXO) {
      lista[0].condicao += `; ${uni(base.f)} sem excesso`;
      lista.push(op("Dupla troca", [compor(base.c, 1, ...COMPLEXO[sal.c]), ...q.f], `${uni(base.f)} em excesso: o hidróxido se dissolve`));
    }
    return sim(...lista);
  }
  const COMPLEXO = { Al: ["[Al(OH)4]", 1], Zn: ["[Zn(OH)4]", 2] };

  function salComAmonia(sal, amonia) {
    if (HIPOCLORITO(sal)) return naoSei("Não misture hipoclorito com amônia: formam-se cloraminas, que são tóxicas.");
    if (OXIDANTES.includes(sal.a)) return naoSei();
    if (oxirreducao(sal, amonia) || sal.hidrato || sal.a in ACIDOS_DE_SAL) return naoSei();
    if (alcalino(sal.c) || ["Ca", "Sr", "Ba"].includes(sal.c)) return sal.soluvel ? nao("A amônia é uma base fraca e não precipita este cátion.") : nao(insoluvel(sal));
    if (sal.c === "NH4") return nao("Os dois já têm o mesmo par NH₄⁺/NH₃: a mistura é um tampão.");
    const comAgua = amonia.f === "NH4OH";
    if (sal.c === "Ag" && ["NO3", "Cl"].includes(sal.a)) return sim(op("Formação de complexo", [`[Ag(NH3)2]${sal.a}`, ...(comAgua ? ["H2O"] : [])], "NH₃ em excesso"));
    if (!sal.soluvel) return naoSei();
    const [p, q] = [encontro(sal.c, sal.zc, "OH", 1), encontro("NH4", 1, sal.a, sal.za)];
    if (!p || !q || ["Hg", "Ag"].includes(sal.c)) return naoSei();
    const forma = op("Dupla troca", [...p.f, ...q.f], p.por, comAgua ? [] : ["H2O"]);
    if (["Cu", "Zn", "Ni", "Co", "Cd"].includes(sal.c)) forma.condicao += "; pouco NH₃";
    if (sal.c !== "Cu") return sim(forma);
    return sim(forma, op("Formação de complexo", [compor("[Cu(NH3)4]", 2, sal.a, sal.za), ...(comAgua ? ["H2O"] : [])], "NH₃ em excesso: solução azul intensa"));
  }

  function salComSal(x, y) {
    if ([[x, y], [y, x]].some(([k, outro]) => (k.a === "Cr2O7" && alcalino(outro.c) && !["SO4", "I", ...INERTES].includes(outro.a)) || (k.c === "Hg" && outro.a === "Cl"))) return naoSei();
    if (oxirreducao(x, y)) return naoSei(REDOX);
    if (x.hidrato || y.hidrato) return naoSei();
    const acidos = ["HSO4", "HSO3", "H2PO4", "HPO4", "HS", "HC2O4"];
    if (acidos.includes(x.a) || acidos.includes(y.a)) return naoSei();
    for (const [k, outro] of [[x, y], [y, x]]) {
      if (!k.soluvel) return alcalino(outro.c) && !["Ag", "Pb", "Hg"].includes(k.c) && (INERTES.includes(outro.a) || outro.a === k.a) ? nao(insoluvel(k)) : naoSei();
      if (k.a === "HCO3" && alcalino(outro.c) && !["CO3", "SO4", ...INERTES].includes(outro.a)) return naoSei();
    }
    if (x.c === y.c || x.a === y.a) return x.c === y.c && [x.a, y.a].includes("HCO3") ? naoSei() : nao(`Os dois sais têm o mesmo ${x.c === y.c ? "cátion" : "ânion"}.`);
    const [p, q] = [encontro(x.c, x.zc, y.a, y.za), encontro(y.c, y.zc, x.a, x.za)];
    if (!p || !q) return naoSei();
    if (!p.por && !q.por) return nao(SO_ESPECTADORES);
    return sim(op("Dupla troca", juntar(p.f, q.f), p.por ?? q.por, p.mais ?? q.mais));
  }

  function baseComBase(x, y) {
    for (const [a, b] of [[x, y], [y, x]]) {
      if (["Al(OH)3", "Zn(OH)2"].includes(a.f) && alcalino(b.c)) return sim(op("Neutralização", [compor(b.c, 1, ...COMPLEXO[a.c])], `${uni(b.f)} em excesso: o hidróxido é anfótero`));
      if (["Pb", "Sn", "Cr", "Cu", "Ag", "Ni", "Co", "Cd"].includes(a.c)) return naoSei();
    }
    return nao("As duas são bases.");
  }

  function metalComAcido(m, x) {
    const E = E0[m.simbolo];
    const nome = nomeDoMetal(m.simbolo);
    if (E === undefined) return naoSei();
    if (x.a === "NO3") return E > 1 ? nao(`${maiuscula(nome)} não reage com HNO₃. Só a água-régia, HNO₃ com HCl, ataca este metal.`) : naoSei("O HNO₃ é oxidante: o produto depende do metal e da concentração, de NO a NO₂.");
    if (!["Cl", "Br", "I", "SO4", "CH3COO", "PO4"].includes(x.a)) return naoSei();
    if (E > 0) {
      if (x.a === "I" && E < 1) return naoSei(REDOX);
      return nao(`${maiuscula(nome)} fica abaixo do hidrogênio na série de reatividade, então não desloca o H⁺ do ácido.`);
    }
    if (m.simbolo === "Pb") return naoSei("O chumbo se cobre de um sal pouco solúvel, e a reação quase para.");
    const z = m.simbolo === "Cr" ? 2 : AO_REAGIR[m.simbolo];
    const sal = compor(m.simbolo, z, x.a, x.za);
    if (!soluvel(sal)) return naoSei("O sal formado é pouco solúvel e cobre o metal.");
    if (z === 3 && x.a === "CH3COO") return naoSei("A camada de óxido protege o metal de um ácido fraco.");
    const condicao = E < -2.5 ? "reação violenta" : m.simbolo === "Cr" ? "sem ar" : x.a === "SO4" ? "H₂SO₄ diluído" : m.simbolo === "Sn" ? "ácido concentrado e quente" : "";
    return sim(op("Deslocamento", [sal, "H2"], condicao));
  }

  function metalComSal(m, sal) {
    const [Em, Es] = [E0[m.simbolo], E0[sal.c]];
    if (Em === undefined || Es === undefined || sal.hidrato) return naoSei();
    if (OXIDANTES.includes(sal.a) || ["S", "HS", "CN", "S2O3", "SCN", "NO2", "HSO4"].includes(sal.a) || (sal.c === "Fe" && sal.zc === 3)) return naoSei(REDOX);
    if (m.simbolo === sal.c) return nao("O metal e o sal são do mesmo elemento.");
    if (Em < -2.5) return naoSei(`${maiuscula(nomeDoMetal(m.simbolo))} reage antes com a água da solução.`);
    if (!sal.soluvel) return naoSei();
    if (Math.abs(Em - Es) < 0.06) return naoSei("Os dois metais têm reatividade parecida.");
    if (Em > Es && ["Al", "Zn", "Sn"].includes(m.simbolo) && !["SO4", "I", ...INERTES].includes(sal.a)) return naoSei("A solução é básica e pode atacar um metal anfótero.");
    if (Em > Es) return nao(`${maiuscula(nomeDoMetal(m.simbolo))} é menos reativ${["Ag", "Pt"].includes(m.simbolo) ? "a" : "o"} que ${nomeDoMetal(sal.c)} e não o desloca do sal.`);
    if (sal.c === "Cr") return naoSei(REDOX);
    const novo = encontro(m.simbolo, AO_REAGIR[m.simbolo], sal.a, sal.za);
    return novo && !novo.mais ? sim(op("Deslocamento", [...novo.f, sal.c], `${nomeDoMetal(m.simbolo)} é mais reativo que ${nomeDoMetal(sal.c)}`)) : naoSei();
  }

  function metalComAgua(m) {
    const s = m.simbolo;
    if (alcalino(s) || ["Ca", "Sr", "Ba"].includes(s)) return sim(op("Deslocamento", [compor(s, AO_REAGIR[s], "OH", 1), "H2"], ["Na", "K", "Rb", "Cs"].includes(s) ? "reação violenta; o H₂ pode pegar fogo" : "água fria"));
    if (E0[s] > 0) return nao(`${maiuscula(nomeDoMetal(s))} é pouco reativo e não desloca o hidrogênio da água.`);
    return naoSei();
  }

  function metalComAmetal(m, y) {
    const s = m.simbolo;
    if (y.f === "O2") {
      if (["Ag", "Au", "Pt"].includes(s)) return nao(`${maiuscula(nomeDoMetal(s))} é um metal nobre: não se combina com o O₂ do ar.`);
      return COM_O2[s] ? sim(...COM_O2[s].map(([f, condicao]) => op("Síntese", [f], condicao))) : naoSei();
    }
    if (y.simbolo === "S") {
      if (s === "Cu") return sim(op("Síntese", ["Cu2S"], "aquecimento"), op("Síntese", ["CuS"], "aquecimento leve, com S em excesso"));
      return COM_S[s] ? sim(op("Síntese", [COM_S[s]], s === "Hg" ? "temperatura ambiente" : "aquecimento")) : naoSei();
    }
    if (HALOGENIOS.includes(y.f)) {
      const z = COM_HALOGENIO[s]?.[y.simbolo] ?? (s in COM_HALOGENIO ? null : Ions.CARGA_FIXA[s]);
      return z ? sim(op("Síntese", [compor(s, z, y.simbolo, 1)], alcalino(s) ? "reação violenta" : "")) : naoSei();
    }
    if (y.f === "N2") return s === "Li" ? sim(op("Síntese", ["Li3N"], "temperatura ambiente")) : ["Mg", "Ca", "Sr", "Ba"].includes(s) ? sim(op("Síntese", [`${s}3N2`], "aquecimento forte")) : naoSei();
    if (y.f === "H2") return alcalino(s) || ["Ca", "Sr", "Ba"].includes(s) ? sim(op("Síntese", [compor(s, AO_REAGIR[s], "H", 1)], "aquecimento")) : naoSei();
    return naoSei();
  }

  function halogenioComHaleto(y, sal) {
    if (y.f === "F2") return naoSei("O F₂ reage antes com a água da solução.");
    const [livre, preso] = [HALOGENIOS.indexOf(y.f), HALOGENIOS.indexOf(`${sal.a}2`)];
    const nome = (f) => ELEMENTOS[f.slice(0, -1)].toLowerCase();
    if (livre === preso) return y.f === "I2" ? naoSei() : nao("O halogênio é o mesmo dos dois lados.");
    if (livre > preso) return sal.zc === 2 && ["Fe", "Sn"].includes(sal.c) ? naoSei(REDOX) : nao(`O ${nome(y.f)} é menos reativo que o ${nome(HALOGENIOS[preso])} e não o desloca.`);
    if (!alcalino(sal.c) && !GRUPO_2.includes(sal.c) && !["Zn", "Al", "H"].includes(sal.c)) return naoSei(REDOX);
    if (sal.soluvel === false) return naoSei();
    return sim(op("Deslocamento", [compor(sal.c, sal.zc, y.simbolo, 1), HALOGENIOS[preso]], `o ${nome(y.f)} é mais reativo que o ${nome(HALOGENIOS[preso])}`));
  }

  function comAgua(x) {
    if (x.tipo === "metal") return metalComAgua(x);
    if (["H2", "O2", "N2"].includes(x.f)) return nao(`${uni(x.f)} só se dissolve, e muito pouco.`);
    if (x.tipo === "oxidoBasico") {
      const [c, zc] = OXIDOS_BASICOS[x.f];
      if (alcalino(c) || ["Mg", "Ca", "Sr", "Ba"].includes(c)) return sim(op("Síntese", [compor(c, zc, "OH", 1)], c === "Mg" ? "água quente; reação lenta" : "libera muito calor"));
      return nao(`${uni(x.f)} é insolúvel e não reage com a água.`);
    }
    if (x.tipo === "oxidoAcido") return x.f === "SiO2" ? nao("SiO₂ é insolúvel e não reage com a água.") : sim(op("Síntese", [OXIDOS_ACIDOS[x.f][2]], ["CO2", "SO2"].includes(x.f) ? "equilíbrio" : "libera muito calor"));
    if (x.tipo === "oxidoNeutro") return x.f === "CO" ? naoSei() : nao(`${uni(x.f)} é um óxido neutro: não reage com a água.`);
    if (x.tipo === "acido" || x.tipo === "amonia") return nao("Só se dissolve e se ioniza.");
    if (x.tipo === "base") return nao(x.soluvel ? "Só se dissolve e se dissocia." : insoluvel(x));
    if (x.tipo === "sal") {
      if (x.hidrato || (x.zc === 3 && x.c !== "NH4")) return naoSei("O cátion pode sofrer hidrólise.");
      if (["S", "CN", "HS"].includes(x.a)) return naoSei("O ânion pode sofrer hidrólise.");
      return nao(x.soluvel ? "O sal só se dissolve e se dissocia." : insoluvel(x));
    }
    return naoSei();
  }

  function combustao(x) {
    const { S, N } = x.e.atomos;
    const extra = [...(S ? ["SO2"] : []), ...(N ? ["N2"] : [])];
    const lista = [op("Combustão completa", ["CO2", "H2O", ...extra], "O₂ em excesso")];
    // Um composto já muito oxidado, como HCOOH, não precisa de O2 para dar CO.
    const { C, H, O = 0 } = x.e.atomos;
    if (!extra.length && C + H / 2 > O) lista.push(op("Combustão incompleta", ["CO", "H2O"], "O₂ limitado"));
    return sim(...lista);
  }

  // Os dois na ordem dos tipos em que a regra foi escrita. null passa para "não sei".
  const PARES = {
    "acido base": acidoComBase, "acido amonia": acidoComAmonia, "acido oxidoBasico": acidoComOxido, "acido sal": acidoComSal,
    "oxidoAcido base": oxidoAcidoComBase, "sal base": salComBase, "sal amonia": salComAmonia, "sal sal": salComSal, "base base": baseComBase,
    "metal acido": metalComAcido, "metal sal": metalComSal, "metal ametal": metalComAmetal,
    "metal oxidoBasico": (m, y) => {
      const [c] = OXIDOS_BASICOS[y.f];
      return E0[m.simbolo] - E0[c] > 0.06 ? nao(`${maiuscula(nomeDoMetal(m.simbolo))} é menos reativ${["Ag", "Pt"].includes(m.simbolo) ? "a" : "o"} que ${nomeDoMetal(c)} e não o desloca do óxido.`) : null;
    },
    "metal base": (m) => (["Cu", "Ag", "Au", "Pt", "Fe", "Mg", "Ni"].includes(m.simbolo) ? nao("Só metais anfóteros, como Al e Zn, reagem com bases fortes.") : null),
    "ametal sal": (y, s) => (HALOGENIOS.includes(y.f) && HALOGENIOS.includes(`${s.a}2`) ? halogenioComHaleto(y, s) : null),
    "ametal acido": (y, s) => (HALOGENIOS.includes(y.f) && ["Br", "I"].includes(s.a) ? halogenioComHaleto(y, s) : queima(s) && y.f === "O2" ? combustao(s) : null),
    "organico ametal": (x, y) => (y.f === "O2" ? combustao(x) : null),
    "oxidoAcido oxidoBasico": (x, y) => {
      const [c, zc] = OXIDOS_BASICOS[y.f];
      const [a, za] = OXIDOS_ACIDOS[x.f];
      return alcalino(c) || ["Mg", "Ca", "Sr", "Ba"].includes(c) ? sim(op("Neutralização", [compor(c, zc, a, za)], x.f === "SiO2" ? "fusão" : "")) : null;
    },
    "oxidoAcido amonia": (x, y) => {
      if (!["CO2", "SO2"].includes(x.f)) return null;
      const [a] = OXIDOS_ACIDOS[x.f];
      const seca = y.f === "NH3";
      return sim(op("Neutralização", [`NH4H${a}`], `${uni(x.f)} em excesso`, seca ? ["H2O"] : []), op("Neutralização", [`(NH4)2${a}`, ...(seca ? [] : ["H2O"])], "NH₃ em excesso", seca ? ["H2O"] : []));
    },
    "oxidoAcido sal": (x, s) => {
      if (x.f === "CO2" && FORTES.includes(s.a) && s.soluvel) return nao("O CO₂ em água é um ácido fraco, e o carbonato se dissolveria no ácido forte formado.");
      if (s.hidrato || s.a !== "CO3" || !(alcalino(s.c) || ["Mg", "Ca", "Ba"].includes(s.c))) return null;
      if (x.f === "CO2") return sim(op("Síntese", [compor(s.c, s.zc, "HCO3", 1)], "CO₂ em excesso, em água", ["H2O"]));
      return x.f === "SiO2" ? sim(op("Deslocamento", [compor(s.c, s.zc, "SiO3", 2), "CO2"], "fusão")) : null;
    },
    "oxidoBasico base": (x, b) => (["Al2O3", "ZnO"].includes(x.f) && alcalino(b.c)
      ? sim(op("Neutralização", [compor(b.c, 1, ...COMPLEXO[OXIDOS_BASICOS[x.f][0]])], "solução concentrada; o óxido é anfótero", ["H2O"]))
      : ANFOTEROS.includes(x.f) || !b.soluvel ? null : nao("O óxido e a base são básicos.")),
    "oxidoBasico oxidoBasico": (x, y) => ([x, y].some((k) => ANFOTEROS.includes(k.f)) ? null : nao("Os dois óxidos são básicos.")),
    "oxidoNeutro acido": (x, y) => (x.f === "CO" || y.a === "NO3" ? null : nao(`${uni(x.f)} é um óxido neutro: não reage com ácidos nem com bases.`)),
    "oxidoNeutro base": (x) => (x.f === "CO" ? null : nao(`${uni(x.f)} é um óxido neutro: não reage com ácidos nem com bases.`)),
    "acido acido": (x, y) => ([x, y].every((k) => FORTES.includes(k.a) || k.a in FRACOS) && ![x, y].some((k) => ["NO3", "I", "Br", "S", "SO3", "C2O4", "HCOO"].includes(k.a)) ? nao("Os dois são ácidos.") : naoSei()),
    "ion ion": (x, y) => {
      const [c, a] = x.e.carga > 0 ? [x, y] : [y, x];
      if (c.e.carga < 0) return nao("Os dois íons são negativos.");
      if (a.e.carga > 0) return c.f.startsWith("Fe") || a.f.startsWith("Fe") ? naoSei() : nao("Os dois íons são positivos.");
      const nome = c.f + (["Fe", "Sn"].includes(c.f) ? c.e.carga : "");
      if (oxirreducao({ c: c.f, zc: c.e.carga, a: a.f }, { tipo: c.f === "H" ? "acido" : "" }) || (c.f in CARGAS && !CARGAS[c.f].includes(c.e.carga)) || !nome) return naoSei(REDOX);
      if (!(c.f in Ions.CARGA_FIXA) && !(c.f in CARGAS)) return naoSei();
      const r = encontro(c.f, c.e.carga, a.f, -a.e.carga);
      return !r || r.mais?.length ? naoSei() : r.por ? sim(op("Reação iônica", r.f, r.por)) : nao("Os íons continuam dissolvidos.");
    },
  };

  function doisReagentes(a, b) {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (x.tipo === "nobre") return y.f === "F2" ? naoSei() : nao(`${maiuscula(nomeDoMetal(x.simbolo).slice(2))} é um gás nobre e não reage nessas condições.`);
      if (y.tipo === "agua") return comAgua(x);
    }
    for (const [x, y] of [[a, b], [b, a]]) {
      // Al e Zn em base: a água também reage.
      if (y.tipo === "base" && CASOS.has(chave([x.f, y.f, "H2O"]))) return sim(...CASOS.get(chave([x.f, y.f, "H2O"])).map((o) => ({ ...o, mais: ["H2O"] })));
    }
    if (a.f === "O2" || b.f === "O2") {
      const x = a.f === "O2" ? b : a;
      if (["CO2", "SO3", "H2SO4", "SiO2", "P4O10", "N2O5"].includes(x.f)) return nao(`${uni(x.f)} já está totalmente oxidado.`);
    }
    for (const [x, y] of [[a, b], [b, a]]) {
      const regra = PARES[`${x.tipo} ${y.tipo}`];
      if (regra) return regra(x, y) ?? naoSei();
    }
    return naoSei();
  }

  const HIDRATOS = ["SO4", "CO3"];
  function sozinho(x) {
    if (x.tipo === "sal") {
      const aquecimento = "aquecimento";
      const seco = x.f.split("·")[0];
      if (x.hidrato) return HIDRATOS.includes(x.a) || ["BaCl2", "CaCl2"].includes(seco) ? sim(op("Decomposição", [seco, "H2O"], aquecimento)) : naoSei();
      if (x.a === "CO3") {
        if (alcalino(x.c) && x.c !== "Li") return nao(`${uni(x.f)} é estável: funde sem se decompor.`);
        return x.c === "Ag" || x.c === "Hg" || x.zc === 3 ? naoSei() : sim(op("Decomposição", [compor(x.c, x.zc, "O", 2), "CO2"], { Ca: "cerca de 900 °C", Ba: "acima de 1300 °C", Sr: "acima de 1200 °C" }[x.c] ?? aquecimento));
      }
      if (x.a === "HCO3") return sim(op("Decomposição", [compor(x.c, x.zc, "CO3", 2), "CO2", "H2O"], aquecimento));
      if (x.a === "NO3" && ["Mg", "Ca", "Sr", "Ba", "Zn", "Cu", "Pb", "Li"].includes(x.c)) return sim(op("Decomposição", [compor(x.c, x.zc, "O", 2), "NO2", "O2"], "aquecimento forte"));
      return naoSei();
    }
    if (x.tipo === "base") {
      if (alcalino(x.c) && x.c !== "Li") return nao(`${uni(x.f)} é estável: funde sem se decompor.`);
      return sim(op("Decomposição", [compor(x.c, x.zc, "O", 2), "H2O"], x.f === "Fe(OH)2" ? "aquecimento, sem ar" : "aquecimento"));
    }
    if (x.tipo === "metal" || x.tipo === "ametal" || x.tipo === "nobre") return nao("Uma substância simples não se decompõe.");
    return naoSei();
  }

  // As oxirreduções da tabela entram depois do que as regras gerais já preveem, como o H2 do Zn em H2SO4 diluído.
  function prever(especies) {
    const geral = pelasRegras(especies);
    const redox = especies.some((e) => e.carga) ? [] : ParesRedox.de(especies.map((e) => e.formula));
    return redox.length ? sim(...(geral.tipo === "sim" ? geral.lista : []), ...redox) : geral;
  }

  // especies: o que Formulas.ler devolve.
  function pelasRegras(especies) {
    const x = especies.map(classificar);
    const pronto = CASOS.get(chave(x.map((k) => k.f)));
    if (pronto && !especies.some((e) => e.carga)) return sim(...pronto);
    if (x.length === 1) return sozinho(x[0]);
    if (x.length === 2) return doisReagentes(...x);
    // Com a água escrita, vale a regra dos outros dois quando ela também usa a água.
    const outros = x.filter((k) => k.tipo !== "agua");
    if (x.length === 3 && outros.length === 2) {
      const r = doisReagentes(...outros);
      if (r.tipo === "sim") {
        const lista = r.lista.filter((o) => o.mais.length).map((o) => ({ ...o, mais: [] }));
        if (lista.length) return sim(...lista);
      }
    }
    return naoSei("As minhas regras só cobrem um ou dois reagentes, além da água.");
  }

  return { prever, classificar, compor, E0 };
})();

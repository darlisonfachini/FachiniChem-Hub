// Oxirreduções que dependem do meio e da concentração. É o arquivo para corrigir quando um produto estiver errado.
//
// REACOES: cada linha é uma sugestão da tela, com "reagentes = produtos | condição | dúvida | fontes". Não precisa de coeficientes.
//   (+ H2SO4) é o reagente que a tela acrescenta quando só os outros foram digitados.
//   As fontes são códigos de FONTES. O "=" na frente delas quer dizer que a fonte traz a mesma reação dos íons com outro sal ou ácido.
//   O que não teve fonte saiu da lista em 28/12/2026: KMnO4 + NaNO2 em meio neutro, Ni + HNO3 e Cl2 + Na2S.
//   O texto depois da condição é a dúvida sobre o produto. Com ele, a tela avisa que podem sair outros.
// PARES: "forma oxidada = forma reduzida | meio | E° em volts | fonte | dúvida". O E° é só informativo: nenhuma regra decide por ele.
//   Fontes: A, tabela da CSUN; B, Harvey, Analytical Chemistry 2.1; C, Wikipedia; vazio, não encontrado.
//   Os testes exigem que toda semirreação de REACOES esteja em PARES.
const ParesRedox = (() => {
  // Mostrado na tela junto das oxirreduções. Mude quando um químico conferir a tabela.
  const CONFERENCIA = "Produtos das oxirreduções conferidos pelo Claude em fontes publicadas, não por um químico.";

  const PARES = `
MnO4^- = Mn^2+ | ácido | 1.507 | A |
MnO4^- = MnO2 | neutro | 0.60 | B | Também pode sair MnO₂ em meio fracamente ácido ou básico.
MnO4^- = MnO4^2- | muito básico | 0.56 | A | Com redutor em excesso, o MnO₄²⁻ segue até MnO₂.
Cr2O7^2- = Cr^3+ | ácido | 1.36 | A |
MnO2 = Mn^2+ | ácido | 1.230 | A |
PbO2 + Cl^- = PbCl2 | HCl concentrado | 1.458 | A | O E° é do par PbO₂/Pb²⁺.
PbO2 + SO4^2- = PbSO4 | ácido, com sulfato | 1.685 | A |
NO3^- = NO2 | HNO₃ concentrado | 0.80 | C | O E° é do par NO₃⁻/N₂O₄. O potencial não explica sozinho por que o ácido concentrado dá NO₂.
NO3^- = NO | HNO₃ diluído | 0.955 | A | Na prática sai uma mistura de NO e NO₂.
NO3^- = NH4^+ | HNO₃ muito diluído | | | Só com metais bem redutores, como Zn e Sn. Também pode sair N₂O.
NO2^- = NO | ácido | 0.984 | A | O E° é do HNO₂.
NO2^- = N2 | aquecimento com NH₄⁺ | | |
N2 = NH4^+ | aquecimento com NO₂⁻ | 0.274 | A |
NO2 = NO | água | | | O NO₂ se oxida e se reduz ao mesmo tempo.
NO2 = NO2^- | básico | | | O NO₂ se oxida e se reduz ao mesmo tempo.
SO4^2- = SO2 | H₂SO₄ concentrado e quente | 0.17 | B | Com Zn também podem sair S e H₂S.
SO4^2- = H2S | H₂SO₄ concentrado, com I⁻ | | | Também podem sair SO₂ e S.
H2O2 = H2O | ácido | 1.763 | A |
ClO^- = Cl^- | básico | 0.89 | B | O E° é formal, em NaOH 1 mol/L.
ClO^- = Cl2 | ácido | 1.630 | A | O E° é do HClO.
ClO3^- = Cl^- | ácido | | |
ClO3^- = ClO2 | ácido, HCl concentrado | | |
IO3^- = I2 | ácido | 1.210 | A |
IO3^- = I^- | neutro ou básico | 0.269 | A |
F2 = HF | água | 2.890 | A | O E° é do par F₂/F⁻.
Cl2 = Cl^- | qualquer | 1.360 | A |
Br2 = Br^- | qualquer | 1.078 | A |
I2 = I^- | qualquer | 0.535 | A |
Fe^3+ = Fe^2+ | ácido | 0.771 | A |
Cu^2+ + I^- = CuI | com I⁻ | 0.86 | B |
SO2 = S | ácido | 0.450 | A |
O2 = H2O2 | qualquer | 0.695 | A | O E° é do meio ácido. Em meio básico, o par é O₂/HO₂⁻.
H^+ = H2 | ácido | 0 | definição |
O2 = H2O | água | 1.229 | A |
NO3^- = NO2^- | neutro ou básico | | |
Fe^2+ = Fe | qualquer | -0.44 | A |
Cu^2+ = Cu | qualquer | 0.339 | A |
Ag^+ = Ag | qualquer | 0.799 | A |
Ag2SO4 = Ag + SO4^2- | H₂SO₄ concentrado e quente | | |
Hg^2+ = Hg | qualquer | 0.852 | A | Com Hg em excesso forma-se Hg₂²⁺.
Zn^2+ = Zn | qualquer | -0.762 | A |
Mg^2+ = Mg | qualquer | -2.360 | A |
Al^3+ = Al | qualquer | -1.677 | A |
Fe^3+ = Fe | HNO₃ diluído | | | Com Fe em excesso, para em Fe²⁺.
Co^2+ = Co | qualquer | -0.282 | A |
Pb^2+ = Pb | qualquer | -0.126 | A |
PbSO4 = Pb + SO4^2- | com sulfato | -0.355 | A |
Sn^2+ = Sn | HNO₃ diluído | -0.141 | A | O E° é do Sn²⁺/Sn. Com o tempo, o Sn²⁺ se oxida a Sn⁴⁺.
SnO2 = Sn | HNO₃ concentrado | | | O produto é o SnO₂ hidratado, também escrito H₂SnO₃.
Sn^4+ = Sn^2+ | ácido clorídrico | 0.139 | A |
H[AuCl4] = Au + Cl^- | água-régia | 0.93 | C | O E° é do par [AuCl₄]⁻/Au.
CO2 = H2C2O4 | ácido | -0.432 | A | A fonte B dá −0,481 V.
CO2 = C2O4^2- | ácido | -0.432 | A | O E° é do H₂C₂O₄.
CO2 = C | ácido concentrado e quente | | |
SO4^2- = SO3^2- | neutro ou básico | -0.936 | A |
SO4^2- = S | HNO₃ concentrado e quente | | |
HSO4^- = S2O3^2- | Cl₂ em excesso | | | Com pouco Cl₂, também sai S.
SO4^2- = PbS | H₂O₂ | | |
S4O6^2- = S2O3^2- | neutro | 0.080 | B |
SO2 = S2O3^2- | ácido | | | O S₂O₃²⁻ se oxida e se reduz ao mesmo tempo.
S2O3^2- = S | ácido | | | O S₂O₃²⁻ se oxida e se reduz ao mesmo tempo.
S = H2S | ácido | 0.174 | A | Com oxidante forte em excesso, o H₂S pode ir até SO₄²⁻.
Cu^2+ + S = CuS | HNO₃ diluído e quente | | | Com HNO₃ concentrado, também sai SO₄²⁻.
HClO = Cl2 | água | 1.630 | A |
ClO^- = Cl2 | básico, a frio | 0.42 | B | O E° é formal, em NaOH 1 mol/L.
ClO3^- = Cl2 | básico, a quente | | |
BrO^- = Br2 | básico, a frio | | | O BrO⁻ já se decompõe perto da temperatura ambiente.
BrO3^- = Br2 | básico, a quente | | |
IO3^- = I2 | básico | | |
HIO3 = I2 | HNO₃ concentrado e quente | | |
H3PO4 = P4 | HNO₃ concentrado e quente | -0.402 | A |
`;

  const REACOES = `
KMnO4 + FeSO4 (+ H2SO4) = K2SO4 + MnSO4 + Fe2(SO4)3 + H2O | meio ácido | | NIOS KEM
KMnO4 + H2C2O4 (+ H2SO4) = K2SO4 + MnSO4 + CO2 + H2O | meio ácido, cerca de 60 °C | | KEM KSL
KMnO4 + Na2C2O4 (+ H2SO4) = K2SO4 + MnSO4 + Na2SO4 + CO2 + H2O | meio ácido, cerca de 60 °C | | KSL
KMnO4 + H2O2 (+ H2SO4) = K2SO4 + MnSO4 + O2 + H2O | meio ácido | | KEM WPP
KMnO4 + H2O2 = MnO2 + O2 + KOH + H2O | meio neutro ou básico | | WHP
KMnO4 + KI (+ H2SO4) = K2SO4 + MnSO4 + I2 + H2O | meio ácido | | KEM NIOS KSL
KMnO4 + NaI (+ H2SO4) = K2SO4 + MnSO4 + Na2SO4 + I2 + H2O | meio ácido | | =KEM KSL
KMnO4 + KI (+ H2O) = MnO2 + KIO3 + KOH | meio neutro ou básico | | NIOS KEM KSL
KMnO4 + KBr (+ H2SO4) = K2SO4 + MnSO4 + Br2 + H2O | meio ácido | | =KSL
KMnO4 + NaBr (+ H2SO4) = K2SO4 + MnSO4 + Na2SO4 + Br2 + H2O | meio ácido | | =KSL
KMnO4 + Na2SO3 (+ H2SO4) = K2SO4 + MnSO4 + Na2SO4 + H2O | meio ácido | | UCD KEM
KMnO4 + Na2SO3 (+ H2O) = MnO2 + Na2SO4 + KOH | meio neutro | | UCD
KMnO4 + Na2SO3 (+ KOH) = K2MnO4 + Na2SO4 + H2O | meio muito básico | | UCD
KMnO4 + NaNO2 (+ H2SO4) = K2SO4 + MnSO4 + NaNO3 + H2O | meio ácido | | KEM KSL
KMnO4 + SO2 (+ H2O) = K2SO4 + MnSO4 + H2SO4 | o SO₂ perde a cor do KMnO₄ | | NIOS KEM
KMnO4 + H2S (+ H2SO4) = K2SO4 + MnSO4 + S + H2O | meio ácido | Com KMnO₄ em excesso, o H₂S pode ir até SO₄²⁻ em vez de S. | KEM KSL WBA
KMnO4 + HCl = KCl + MnCl2 + Cl2 + H2O | HCl concentrado | | WPP ELF
KMnO4 + HBr = KBr + MnBr2 + Br2 + H2O | meio ácido | | KSL
KMnO4 + MnSO4 (+ H2O) = MnO2 + K2SO4 + H2SO4 | meio neutro | | NIOS KEM KSL
K2Cr2O7 + FeSO4 (+ H2SO4) = K2SO4 + Cr2(SO4)3 + Fe2(SO4)3 + H2O | meio ácido | | NIOS KSL
K2Cr2O7 + KI (+ H2SO4) = K2SO4 + Cr2(SO4)3 + I2 + H2O | meio ácido | | NIOS BYD
K2Cr2O7 + NaI (+ H2SO4) = K2SO4 + Cr2(SO4)3 + Na2SO4 + I2 + H2O | meio ácido | | =BYD NIOS
K2Cr2O7 + H2C2O4 (+ H2SO4) = K2SO4 + Cr2(SO4)3 + CO2 + H2O | meio ácido | | =PAT
K2Cr2O7 + Na2C2O4 (+ H2SO4) = K2SO4 + Cr2(SO4)3 + Na2SO4 + CO2 + H2O | meio ácido | | PAT
K2Cr2O7 + Na2SO3 (+ H2SO4) = K2SO4 + Cr2(SO4)3 + Na2SO4 + H2O | meio ácido | | ERC KSL
K2Cr2O7 + SO2 (+ H2SO4) = K2SO4 + Cr2(SO4)3 + H2O | meio ácido; de laranja a verde | | WPD NIOS
K2Cr2O7 + H2S (+ H2SO4) = K2SO4 + Cr2(SO4)3 + S + H2O | meio ácido | | BYD ERC
K2Cr2O7 + H2O2 (+ H2SO4) = K2SO4 + Cr2(SO4)3 + O2 + H2O | meio ácido, depois da cor azul do CrO₅ | A cor azul é do CrO₅, que se decompõe. A equação mostra só o resultado final. | RSC1
K2Cr2O7 + NaNO2 (+ H2SO4) = K2SO4 + Cr2(SO4)3 + NaNO3 + H2O | meio ácido | | KSL
K2Cr2O7 + HCl = KCl + CrCl3 + Cl2 + H2O | HCl concentrado, com aquecimento | | KSL CHQ
MnO2 + HCl = MnCl2 + Cl2 + H2O | HCl concentrado, com aquecimento | | WMD ELF
MnO2 + FeSO4 (+ H2SO4) = MnSO4 + Fe2(SO4)3 + H2O | meio ácido | | ZC
MnO2 + H2C2O4 (+ H2SO4) = MnSO4 + CO2 + H2O | meio ácido | | ZC
MnO2 + H2O2 (+ H2SO4) = MnSO4 + O2 + H2O | meio ácido; sem ácido, o MnO₂ só catalisa a decomposição do H₂O₂ | | ZC
PbO2 + HCl = PbCl2 + Cl2 + H2O | HCl concentrado | | WLD
Pb + PbO2 (+ H2SO4) = PbSO4 + H2O | descarga da bateria de chumbo | | CHQ
Cu + HNO3 = Cu(NO3)2 + NO + H2O | HNO₃ diluído | | PWN SEL
Cu + HNO3 = Cu(NO3)2 + NO2 + H2O | HNO₃ concentrado | | PWN SEL
Ag + HNO3 = AgNO3 + NO + H2O | HNO₃ diluído | | ATN
Ag + HNO3 = AgNO3 + NO2 + H2O | HNO₃ concentrado | | ATN
Hg + HNO3 = Hg(NO3)2 + NO2 + H2O | HNO₃ concentrado, em excesso | | ATN
Pb + HNO3 = Pb(NO3)2 + NO + H2O | HNO₃ diluído | As fontes discordam sobre a concentração em que sai NO ou NO₂. | HOB
Fe + HNO3 = Fe(NO3)3 + NO + H2O | HNO₃ diluído; o concentrado e frio cobre o ferro de óxido, e a reação para | O gás pode ser NO, N₂O ou NO₂, e com Fe em excesso sai Fe²⁺. | WFN WNA
Al + HNO3 = Al(NO3)3 + NO + H2O | HNO₃ diluído, reação lenta; no concentrado, o óxido protege o alumínio | A reação é lenta, e o ácido muito diluído pode dar N₂O ou NH₄⁺. | CST WNA
Co + HNO3 = Co(NO3)2 + NO2 + H2O | HNO₃; o concentrado e frio pode cobrir o cobalto de óxido | A fonte não diz a concentração. O ácido diluído pode dar NO. | WCN WNA
Zn + HNO3 = Zn(NO3)2 + NO + H2O | HNO₃ diluído | Os livros se dividem entre NO e N₂O para o ácido diluído. | SEL DAL PWN
Zn + HNO3 = Zn(NO3)2 + NO2 + H2O | HNO₃ concentrado | | DAL PWN
Zn + HNO3 = Zn(NO3)2 + NH4NO3 + H2O | HNO₃ muito diluído | Também podem sair N₂O, N₂ e NH₂OH. | PWN ATN
Mg + HNO3 = Mg(NO3)2 + H2 | HNO₃ muito diluído e frio | O H₂ só aparece com ácido em torno de 1% ou 2%, e com outros gases misturados. | CG2 SEL UNA
Mg + HNO3 = Mg(NO3)2 + NO + H2O | HNO₃ diluído | | CG2
Mg + HNO3 = Mg(NO3)2 + NO2 + H2O | HNO₃ concentrado | | CG2
Sn + HNO3 = Sn(NO3)2 + NH4NO3 + H2O | HNO₃ muito diluído | Também pode sair NO em vez de NH₄⁺. | PWN
Sn + HNO3 = SnO2 + NO2 + H2O | HNO₃ concentrado | | PWN
C + HNO3 = CO2 + NO2 + H2O | HNO₃ concentrado e quente | | SEL DAL
S + HNO3 = H2SO4 + NO2 + H2O | HNO₃ concentrado e quente | | SEL DAL
P4 + HNO3 = H3PO4 + NO2 + H2O | HNO₃ concentrado e quente | | SEL UNA
I2 + HNO3 = HIO3 + NO2 + H2O | HNO₃ concentrado e quente | | PWN
H2S + HNO3 = S + NO + H2O | HNO₃ diluído | | DAL
CuS + HNO3 = Cu(NO3)2 + S + NO + H2O | HNO₃ diluído e quente | Parte do enxofre pode ir até SO₄²⁻. | EMB VCS
FeSO4 + HNO3 (+ H2SO4) = Fe2(SO4)3 + NO + H2O | meio ácido; é a base do teste do anel marrom | | PWN
KI + HNO3 = KNO3 + I2 + NO + H2O | HNO₃ diluído | | WYZ
Au + HNO3 + HCl = H[AuCl4] + NO + H2O | água-régia | | UNA PWN
Cu + H2SO4 = CuSO4 + SO2 + H2O | H₂SO₄ concentrado e quente; o diluído não reage | | WSA NCE
Ag + H2SO4 = Ag2SO4 + SO2 + H2O | H₂SO₄ concentrado e quente; o diluído não reage | | SMA
Hg + H2SO4 = HgSO4 + SO2 + H2O | H₂SO₄ concentrado e quente; o diluído não reage | | WMS
Zn + H2SO4 = ZnSO4 + SO2 + H2O | H₂SO₄ concentrado e quente | Também podem sair S e H₂S. | VZN ERC
C + H2SO4 = CO2 + SO2 + H2O | H₂SO₄ concentrado e quente | | WSA NCE UNA
S + H2SO4 = SO2 + H2O | H₂SO₄ concentrado e quente | | WSA NCE
H2S + H2SO4 = S + SO2 + H2O | H₂SO₄ concentrado | | UNA
NaBr + H2SO4 = NaHSO4 + Br2 + SO2 + H2O | H₂SO₄ concentrado | | CG7 ELF
KBr + H2SO4 = KHSO4 + Br2 + SO2 + H2O | H₂SO₄ concentrado | | =CG7 ELF
HBr + H2SO4 = Br2 + SO2 + H2O | H₂SO₄ concentrado | | UNA ELF
NaI + H2SO4 = NaHSO4 + I2 + H2S + H2O | H₂SO₄ concentrado | O H₂S é o principal, mas também podem sair SO₂ e S. | CG7 ELF
KI + H2SO4 = KHSO4 + I2 + H2S + H2O | H₂SO₄ concentrado | O H₂S é o principal, mas também podem sair SO₂ e S. | =CG7 ELF
HI + H2SO4 = I2 + H2S + H2O | H₂SO₄ concentrado | O H₂S é o principal, mas também podem sair SO₂ e S. | =CG7 ELF
H2O2 + KI (+ H2SO4) = K2SO4 + I2 + H2O | meio ácido; sem ácido, o I⁻ só catalisa a decomposição do H₂O₂ | | PWH
H2O2 + NaI (+ H2SO4) = Na2SO4 + I2 + H2O | meio ácido; sem ácido, o I⁻ só catalisa a decomposição do H₂O₂ | | =PWH
H2O2 + HI = I2 + H2O | meio ácido | | ATH
H2O2 + FeSO4 (+ H2SO4) = Fe2(SO4)3 + H2O | meio ácido | | PWH
H2O2 + Na2SO3 = Na2SO4 + H2O | meio neutro | | PWH
H2O2 + SO2 = H2SO4 | em água | | ATH
H2O2 + H2S = S + H2O | meio ácido | | ATH
H2O2 + PbS = PbSO4 + H2O | clareia pinturas escurecidas | | PWH ATH
H2O2 + Cl2 = HCl + O2 | em água | | PWH
H2O2 + NaClO = NaCl + O2 + H2O | meio básico | | WHP WHY
Cl2 + NaOH = NaCl + NaClO + H2O | a frio | | UNA WHY
Cl2 + NaOH = NaCl + NaClO3 + H2O | a quente, cerca de 70 °C | | NCE
Cl2 + KOH = KCl + KClO + H2O | a frio | | =UNA WHY
Cl2 + KOH = KCl + KClO3 + H2O | a quente, cerca de 70 °C | | WPC
Cl2 + Ca(OH)2 = CaCl2 + Ca(ClO)2 + H2O | a frio | | WCH
Br2 + NaOH = NaBr + NaBrO + H2O | perto de 0 °C | O BrO⁻ só dura perto de 0 °C. Em temperatura ambiente já sai BrO₃⁻. | WHB
Br2 + NaOH = NaBr + NaBrO3 + H2O | a quente | | WHB
I2 + NaOH = NaI + NaIO3 + H2O | o IO⁻ dura pouco | | WIO
I2 + KOH = KI + KIO3 + H2O | o IO⁻ dura pouco | | =WIO
Cl2 + H2O = HCl + HClO | equilíbrio | | UNA ELF
F2 + H2O = HF + O2 | reação violenta | | UNA
Cl2 + FeCl2 = FeCl3 | em água | | ELF
Cl2 + SO2 (+ H2O) = H2SO4 + HCl | em água | | UNA
Br2 + SO2 (+ H2O) = H2SO4 + HBr | em água | | ALL
I2 + SO2 (+ H2O) = H2SO4 + HI | em água | | WBU WIO
Cl2 + Na2SO3 (+ H2O) = Na2SO4 + HCl | em água | | UNA
I2 + Na2SO3 (+ H2O) = Na2SO4 + HI | em água | | WIM
Cl2 + H2S = S + HCl | em água | | UNA
Br2 + H2S = S + HBr | em água | | ELF ERC
I2 + H2S = S + HI | em água | | WHI
I2 + Na2S2O3 = Na2S4O6 + NaI | titulação de iodo | | RSC2 UNA
Cl2 + Na2S2O3 (+ H2O) = NaHSO4 + HCl | Cl₂ em excesso | Com pouco Cl₂, também sai S. | UNA
HCl + Na2S2O3 = NaCl + S + SO2 + H2O | a solução fica turva | | WST WBA
H2SO4 + Na2S2O3 = Na2SO4 + S + SO2 + H2O | H₂SO₄ diluído; a solução fica turva | | =WST WBA
NaClO + HCl = NaCl + Cl2 + H2O | acidente comum na limpeza: nunca misture água sanitária com ácido | | WHY
NaClO + KI (+ HCl) = NaCl + KCl + I2 + H2O | meio ácido, com pouco ácido | | WHY
NaClO + Na2SO3 = NaCl + Na2SO4 | meio básico | | PHF
KClO3 + HCl = KCl + ClO2 + Cl2 + H2O | HCl concentrado; o ClO₂ é explosivo, não faça esta mistura | A proporção entre ClO₂ e Cl₂ muda com as condições. | WCD
KClO3 + FeSO4 (+ H2SO4) = KCl + Fe2(SO4)3 + H2O | meio ácido | | CHL
KIO3 + KI (+ H2SO4) = K2SO4 + I2 + H2O | meio ácido | | WIT
KIO3 + KI (+ HCl) = KCl + I2 + H2O | meio ácido | | =WIT
FeCl3 + KI = FeCl2 + KCl + I2 | em água | | RSC3
FeCl3 + NaI = FeCl2 + NaCl + I2 | em água | | =RSC3
FeCl3 + Cu = FeCl2 + CuCl2 | corrosão de placas de circuito | | WFC
FeCl3 + Fe = FeCl2 | em água | | WFC
FeCl3 + Zn = FeCl2 + ZnCl2 | com excesso de Zn, segue até Fe | | BYF
FeCl3 + H2S = FeCl2 + S + HCl | meio ácido | | BYF ERC
FeCl3 + SO2 (+ H2O) = FeCl2 + H2SO4 + HCl | em água | | UNA NCE
FeCl3 + SnCl2 = FeCl2 + SnCl4 | HCl | | BYF
FeCl3 + Na2S2O3 = FeCl2 + Na2S4O6 + NaCl | a cor violeta do complexo some aos poucos | | RSC2
CuSO4 + KI = CuI + I2 + K2SO4 | base da iodometria do cobre | | WCI WIM
CuCl2 + KI = CuI + I2 + KCl | base da iodometria do cobre | | =WCI WIM
Cu(NO3)2 + KI = CuI + I2 + KNO3 | base da iodometria do cobre | | =WCI WIM
CuSO4 + NaI = CuI + I2 + Na2SO4 | base da iodometria do cobre | | =WCI WIM
SO2 + H2S = S + H2O | temperatura ambiente, com um pouco de água | | UNA ERC
NaNO2 + KI (+ H2SO4) = NO + I2 + Na2SO4 + K2SO4 + H2O | meio ácido | | WBA
NaNO2 + NH4Cl = N2 + NaCl + H2O | solução aquecida | | BYN
NO2 + H2O = HNO3 + NO | água quente | | NWE
NO2 + NaOH = NaNO3 + NaNO2 + H2O | em solução | | BYO
`;

  const FONTES = `
NIOS | NIOS, Chemistry 313, lições 21 e 23 | https://www.nios.ac.in/media/documents/313courseE/L23.pdf
KEM | Kemguru, Potassium permanganate | https://kemguru.github.io/myFiles/potassium-permanganate.html
KSL | Slides K2Cr2O7 e KMnO4 | https://www.slideshare.net/slideshow/k2cr2o7-kmno4/53489450
UCD | UC Davis, Oxidation States of Manganese (LibreTexts) | https://chem.libretexts.org/Courses/University_of_California_Davis/UCDemos/Oxidation_States_of_Manganese
RSC1 | RSC, Redox chemistry with dichromate ions | https://edu.rsc.org/download?ac=522072
RSC2 | RSC, The chemistry of thiosulfate ions | https://edu.rsc.org/experiments/the-chemistry-of-thiosulfate-ions/522.article
RSC3 | RSC, Oxidation states of iron | https://edu.rsc.org/download?ac=513938
BYD | Byjus, Potassium dichromate | https://byjus.com/jee/potassium-dichromate/
PAT | PatSnap Eureka, Dichromate oxidation of oxalate | https://eureka.patsnap.com/materials/dichromate-oxalate-oxidation
ZC | Zhang e Cheng, Hydrometallurgy 2007, Manganese metallurgy review I | https://www.academia.edu/21671943/Manganese_metallurgy_review_Part_I_Leaching_of_ores_secondary_materials_and_recovery_of_electrolytic_chemical_manganese_dioxide
CHQ | Exercícios de reações, slides | https://www.slideshare.net/slideshow/cheml-eqns-rxns/1820223
PWN | Physics Wallah, Nitric acid | https://www.pw.live/chapter-inorganic-compound-class-12/nitric-acid
PWH | Physics Wallah, Hydrogen peroxide | https://www.pw.live/chapter-inorganic-compound-class-12/hydrogen-peroxide
ATN | Atomistry, Nitric acid and metals | https://nitrogen.atomistry.com/nitric_acid_and_metals.html
ATH | Atomistry, Oxidation processes with hydrogen peroxide | https://oxygen.atomistry.com/oxidation_processes_hydrogen_peroxide.html
SEL | Vedantu, Selina Concise Chemistry, Nitric acid | https://www.vedantu.com/content-files-downloadable/icse/class-10-concise-chemistry-study-of-compounds-nitric-acid-solutions.pdf
DAL | KnowledgeBoat, Dalal Simplified Chemistry, Nitric acid | https://knowledgeboat.com/learn/class-10-icse-dalal-simplified-chemistry/solutions/bdMNZ/nitric-acid-study
CG2 | Chemguide, Group 2 with acids | https://chemguide.uk/inorganic/group2/reactacids.html
CG7 | Chemguide, Halide ions and sulfuric acid | https://chemguide.co.uk/inorganic/group7/halideions.html
HOB | Hobby Chemistry, Synthesis of lead(II) nitrate | https://hobbychemistry.wordpress.com/2015/04/09/synthesis-of-leadii-nitrate/
CST | Chemicalstudy, Aluminium and nitric acid | https://chemicalstudy.ru/en/reaktsiya-vzaimodejstviya-alyuminiya-i-azotnoj-kisloty-2/
EMB | Embibe, Dissolution of CuS in nitric acid | https://www.embibe.com/questions/Dissolution-of-CuS-in-50%25-concentrated-HNO3-yields--/EM0074028
VCS | Vedantu, Copper sulfide and nitric acid | https://vedantu.com/question-answer/balance-copper-sulfide-+-nitric-acid-class-11-chemistry-cbse-5ff943f49ae1eb24b85503f6
WYZ | Wyzant, KI and nitric acid | https://www.wyzant.com/resources/answers/736542/how-to-balance-this-redox-reaction-equation
UNA | Unacademy, p-Block Elements 2 | https://unacademy.com/content/wp-content/uploads/sites/2/2022/10/25.-p-Block-Elements-Part-2.pdf
NCE | NCERT Exemplar, p-Block | https://sathee.iitk.ac.in/ncert-books/neet-ncert-exemplar/ncert_c12_exemplar/the_p_block_elements
SMA | Sciencemadness Wiki, Silver sulfate | https://sciencemadness.org/smwiki/index.php/Silver_sulfate
VZN | Vedantu, Concentrated H2SO4 on zinc | https://www.vedantu.com/question-answer/action-of-concentrated-h2so4-on-azinc-class-12-chemistry-cbse-5fc6ec2c1474a12252544f16
ERC | ERCEC, Chemistry of Sulphur | https://ercec.sc.ke/elearning/secondary/f3/Sulphur.pdf
ELF | Elfick, School Science Lessons 12C | https://johnelfick.github.io/school-science-lessons/topics/topic12C.html
ALL | Allen, Bromine water and SO2 | https://allen.in/dn/qna/30712887
PHF | Physics Forums, NaClO and Na2SO3 | https://www.physicsforums.com/threads/what-are-the-products-of-naclo-and-na-so-reaction.347959/
CHL | Chlorate titrations | https://www.oocities.org/capecanaveral/Campus/5361/chlorate/titrations.html
BYF | Byjus, FeCl3 com Zn, SnCl2 e H2S | https://byjus.com/question-answer/yellow-coloured-solution-of-displaystyle-fecl-3-changes-to-light-green-when-displaystyle-zn-is
BYN | Byjus, Preparation of nitrogen | https://byjus.com/question-answer/how-is-nitrogen-prepared-in-the-laboratory-write-the-chemical-equations-of-the-reactions-involved
BYO | Byjus, NO2 and NaOH | https://byjus.com/question-answer/2naoh-2no-2-rightarrow-a-b-h-2o-a-b-are
WBA | Wikibooks, Tests for anions | https://en.wikibooks.org/wiki/Inorganic_Chemistry/Qualitative_Analysis/Tests_for_anions
NWE | New World Encyclopedia, Nitric acid | https://www.newworldencyclopedia.org/entry/Nitric_acid
WNA | Wikipedia, Nitric acid | https://en.wikipedia.org/wiki/Nitric_acid
WHP | Wikipedia, Hydrogen peroxide | https://en.wikipedia.org/wiki/Hydrogen_peroxide
WPP | Wikipedia, Potassium permanganate | https://en.wikipedia.org/wiki/Potassium_permanganate
WPD | Wikipedia, Potassium dichromate | https://en.wikipedia.org/wiki/Potassium_dichromate
WMD | Wikipedia, Manganese dioxide | https://en.wikipedia.org/wiki/Manganese_dioxide
WLD | Wikipedia, Lead dioxide | https://en.wikipedia.org/wiki/Lead_dioxide
WFN | Wikipedia, Iron(III) nitrate | https://en.wikipedia.org/wiki/Iron(III)_nitrate
WCN | Wikipedia, Cobalt(II) nitrate | https://en.wikipedia.org/wiki/Cobalt(II)_nitrate
WMS | Wikipedia, Mercury(II) sulfate | https://en.wikipedia.org/wiki/Mercury(II)_sulfate
WSA | Wikipedia, Sulfuric acid | https://en.wikipedia.org/wiki/Sulfuric_acid
WHY | Wikipedia, Sodium hypochlorite | https://en.wikipedia.org/wiki/Sodium_hypochlorite
WHB | Wikipedia, Hypobromite | https://en.wikipedia.org/wiki/Hypobromite
WPC | Wikipedia, Potassium chlorate | https://en.wikipedia.org/wiki/Potassium_chlorate
WCH | Wikipedia, Calcium hypochlorite | https://en.wikipedia.org/wiki/Calcium_hypochlorite
WIO | Wikipedia, Iodine | https://en.wikipedia.org/wiki/Iodine
WBU | Wikipedia, Bunsen reaction | https://en.wikipedia.org/wiki/Bunsen_reaction
WIM | Wikipedia, Iodometry | https://en.wikipedia.org/wiki/Iodometry
WHI | Wikipedia, Hydrogen iodide | https://en.wikipedia.org/wiki/Hydrogen_iodide
WST | Wikipedia, Sodium thiosulfate | https://en.wikipedia.org/wiki/Sodium_thiosulfate
WCD | Wikipedia, Chlorine dioxide | https://en.wikipedia.org/wiki/Chlorine_dioxide
WIT | Wikipedia, Iodate | https://en.wikipedia.org/wiki/Iodate
WFC | Wikipedia, Iron(III) chloride | https://en.wikipedia.org/wiki/Iron(III)_chloride
WCI | Wikipedia, Copper(I) iodide | https://en.wikipedia.org/wiki/Copper(I)_iodide
`;

  const linhas = (t) => t.trim().split("\n").map((l) => l.split("|").map((x) => x.trim()));
  const pares = linhas(PARES).map(([par, meio, E, fonte, duvida]) => {
    const [oxidada, reduzida] = par.split(" = ");
    return { oxidada, reduzida, meio, E: E === "" ? null : Number(E), fonte, duvida };
  });
  const reacoes = linhas(REACOES).map(([equacao, condicao, duvida, fontes]) => {
    const [esquerda, direita] = equacao.split(" = ");
    const [, digitados, meio] = /^(.*?)(?: \(\+ (.+)\))?$/.exec(esquerda);
    return { reagentes: digitados.split(" + "), meio: meio ? [meio] : [], produtos: direita.split(" + "), condicao, duvida, fontes: fontes.replace("=", "").split(" "), mesmosIons: fontes.startsWith("=") };
  });

  const fontes = new Map(linhas(FONTES).map(([codigo, titulo, link]) => [codigo, { titulo, link }]));

  // As sugestões para um conjunto de fórmulas, com ou sem o reagente do meio já digitado.
  const chave = (f) => [...f].sort().join(" + ");
  const mapa = new Map();
  for (const r of reacoes) {
    for (const [digitados, mais] of [[r.reagentes, r.meio], ...(r.meio.length ? [[[...r.reagentes, ...r.meio], []]] : [])]) {
      const k = chave(digitados);
      mapa.set(k, [...(mapa.get(k) ?? []), { familia: "Oxirredução", produtos: r.produtos, condicao: r.condicao, mais, duvida: r.duvida, nota: CONFERENCIA }]);
    }
  }
  const de = (formulas) => mapa.get(chave(formulas)) ?? [];

  return { CONFERENCIA, pares, reacoes, fontes, de };
})();

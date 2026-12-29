// Reagentes comuns das sugestões, dos mais aos menos usados em aula: fórmula e nome.
const REAGENTES = `
HCl ácido clorídrico|NaOH hidróxido de sódio|H2SO4 ácido sulfúrico|O2 oxigênio|H2O água|HNO3 ácido nítrico|NaCl cloreto de sódio|AgNO3 nitrato de prata|CaCO3 carbonato de cálcio
Na2CO3 carbonato de sódio|NaHCO3 bicarbonato de sódio|Zn zinco|Mg magnésio|Fe ferro|Cu cobre|Al alumínio|Na sódio|CuSO4 sulfato de cobre(II)|Ca(OH)2 hidróxido de cálcio|H2 hidrogênio
CH4 metano|C2H5OH etanol|CO2 gás carbônico|CaO óxido de cálcio|NH3 amônia|KOH hidróxido de potássio|CH3COOH ácido acético|H3PO4 ácido fosfórico|Cl2 cloro|KMnO4 permanganato de potássio
H2O2 água oxigenada|KI iodeto de potássio|BaCl2 cloreto de bário|Na2SO4 sulfato de sódio|Pb(NO3)2 nitrato de chumbo(II)|FeCl3 cloreto de ferro(III)|C3H8 propano|N2 nitrogênio|S enxofre|C carbono
Fe2O3 óxido de ferro(III)|CuO óxido de cobre(II)|MgO óxido de magnésio|KClO3 clorato de potássio|NH4Cl cloreto de amônio|ZnSO4 sulfato de zinco|FeSO4 sulfato de ferro(II)|K2Cr2O7 dicromato de potássio
H2C2O4 ácido oxálico|C4H10 butano|C8H18 octano|C6H12O6 glicose|C2H2 acetileno|C2H4 etileno|C2H6 etano|CO monóxido de carbono|SO2 dióxido de enxofre|SO3 trióxido de enxofre
K potássio|Ca cálcio|Ag prata|Br2 bromo|I2 iodo|MgCl2 cloreto de magnésio|CaCl2 cloreto de cálcio|KCl cloreto de potássio|AlCl3 cloreto de alumínio|Al2(SO4)3 sulfato de alumínio
Mg(OH)2 hidróxido de magnésio|Al(OH)3 hidróxido de alumínio|Ba(OH)2 hidróxido de bário|Fe(OH)3 hidróxido de ferro(III)|Cu(OH)2 hidróxido de cobre(II)|Zn(OH)2 hidróxido de zinco|H2CO3 ácido carbônico|H2S ácido sulfídrico
HF ácido fluorídrico|HBr ácido bromídrico|HI ácido iodídrico|HClO4 ácido perclórico|HCN ácido cianídrico|H2SO3 ácido sulfuroso|HCOOH ácido fórmico|Na2S sulfeto de sódio|FeS sulfeto de ferro(II)
Na2SO3 sulfito de sódio|Na2S2O3 tiossulfato de sódio|Na3PO4 fosfato de sódio|CH3COONa acetato de sódio|KNO3 nitrato de potássio|NaNO3 nitrato de sódio|NH4NO3 nitrato de amônio|NaBr brometo de sódio|KBr brometo de potássio
NaI iodeto de sódio|NaF fluoreto de sódio|K2CO3 carbonato de potássio|MgCO3 carbonato de magnésio|CuCO3 carbonato de cobre(II)|ZnCO3 carbonato de zinco|Ba(NO3)2 nitrato de bário|Cu(NO3)2 nitrato de cobre(II)
Ca(NO3)2 nitrato de cálcio|Zn(NO3)2 nitrato de zinco|Fe(NO3)3 nitrato de ferro(III)|Hg(NO3)2 nitrato de mercúrio(II)|CuCl2 cloreto de cobre(II)|FeCl2 cloreto de ferro(II)|ZnCl2 cloreto de zinco|NiCl2 cloreto de níquel(II)
CoCl2 cloreto de cobalto(II)|MgSO4 sulfato de magnésio|K2SO4 sulfato de potássio|(NH4)2SO4 sulfato de amônio|(NH4)2CO3 carbonato de amônio|K2CrO4 cromato de potássio|Na2C2O4 oxalato de sódio|NaClO hipoclorito de sódio
NaNO2 nitrito de sódio|KSCN tiocianato de potássio|Na2SiO3 silicato de sódio|NaHSO4 hidrogenossulfato de sódio|NaH2PO4 di-hidrogenofosfato de sódio|Na2HPO4 hidrogenofosfato de sódio|Ca(HCO3)2 bicarbonato de cálcio|KHCO3 bicarbonato de potássio
Ca3(PO4)2 fosfato de cálcio|CaF2 fluoreto de cálcio|BaSO4 sulfato de bário|CaSO4 sulfato de cálcio|AgCl cloreto de prata|CuSO4.5H2O sulfato de cobre(II) penta-hidratado|Na2O óxido de sódio|K2O óxido de potássio|BaO óxido de bário|ZnO óxido de zinco|Al2O3 óxido de alumínio
FeO óxido de ferro(II)|Fe3O4 magnetita|PbO óxido de chumbo(II)|Ag2O óxido de prata|HgO óxido de mercúrio(II)|MnO2 dióxido de manganês|SiO2 dióxido de silício|P4O10 óxido de fósforo(V)|N2O5 óxido de nitrogênio(V)
NO monóxido de nitrogênio|NO2 dióxido de nitrogênio|N2O óxido nitroso|Li lítio|Ba bário|Sn estanho|Pb chumbo|Ni níquel|Mn manganês|Cr cromo|Hg mercúrio|Au ouro|Pt platina|F2 flúor|P4 fósforo|Si silício
CH3OH metanol|C3H6O acetona|C6H6 benzeno|C6H14 hexano|C12H22O11 sacarose|LiOH hidróxido de lítio|NH4OH hidróxido de amônio|Sr(OH)2 hidróxido de estrôncio|CaC2 carbeto de cálcio|He hélio|Ar argônio
`.trim().split(/[|\n]/).map((linha) => ({ formula: linha.slice(0, linha.indexOf(" ")), nome: linha.slice(linha.indexOf(" ") + 1) }));

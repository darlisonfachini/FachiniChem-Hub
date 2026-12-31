// Mais ligações, moléculas e reações, sem mexer nas listas de dados.js.
// NIST, NBS Tables, coluna H, gases a 298,15 K e 1 bar. https://data.nist.gov/od/id/mds2-2124 · https://www.nist.gov/open/license
// Linha 0: Active Thermochemical Tables (ATcT), versão 1.112, Argonne National Laboratory, https://atct.anl.gov,
// lidas na transcrição da biblioteca chemicals (MIT).
const MaisDados = (() => {
  // Átomos gasosos: [linha, ΔfH° em kJ/mol].
  const atomos = {"S":[509,278.805],"P":[1263,314.64],"Si":[2909,455.6],"B":[3371,562.7],"Se":[746,227.07],"Te":[790,196.73],"Ge":[3028,376.6],"As":[1461,302.5],"Sb":[1524,262.3],"Sn":[3101,302.1]};
  // [molécula de referência, ligação, linha, ΔfH°, quantidade, o que descontar]
  // Descontar { CH4:6 } tira seis C–H com a média do CH₄. O que sobra é da ligação procurada.
  const grupos = {
    "Carbono": [
      ["C2H6","C–C",2128,-84.68,1,{"CH4":6}],
      ["C2H4","C=C",2122,52.26,1,{"CH4":4}],
      ["C2H2","C≡C",2118,226.73,1,{"CH4":2}],
      ["CH3OH","C–O",1709,-200.66,1,{"CH4":3,"H2O":1}],
      ["HCHO","C=O",1674,-108.57,1,{"CH4":2}],
      ["CO","C≡O",1647,-110.525,1],
      ["CH3NH2","C–N",1960,-22.97,1,{"CH4":3,"NH3":2}],
      ["HCN","C≡N",1955,135.1,1,{"CH4":1}],
      ["CF4","C–F",1773,-925.0,4],
      ["CCl4","C–Cl",1783,-102.9,4],
      ["CH3Cl","C–Cl",1817,-80.83,1,{"CH4":3}],
      ["CBr4","C–Br",1880,79.0,4],
      ["CH3Br","C–Br",1883,-35.1,1,{"CH4":3}],
      ["CH3I","C–I",1911,13.0,1,{"CH4":3}],
      ["CH3SH","C–S",1941,-22.34,1,{"CH4":3,"H2S":1}],
      ["CS2","C=S",1929,117.36,2]
    ],
    "Hidrogênio": [
      ["H2S","S–H",586,-20.63,2],
      ["H2Se","Se–H",763,29.7,2],
      ["H2Te","Te–H",802,99.6,2],
      ["PH3","P–H",1285,5.4,3],
      ["AsH3","As–H",1483,66.44,3],
      ["SbH3","Sb–H",1542,145.105,3],
      ["SiH4","Si–H",2932,34.3,4],
      ["GeH4","Ge–H",3044,90.8,4],
      ["SnH4","Sn–H",3115,162.8,4]
    ],
    "Oxigênio, nitrogênio, enxofre, fósforo e silício": [
      ["H2O2","O–O",49,-136.31,1,{"H2O":2}],
      ["N2H4","N–N",879,95.4,1,{"NH3":4}],
      ["NO","N=O",840,90.25,1],
      ["SO2","S=O",548,-296.83,2],
      ["SO3","S=O",572,-395.72,3],
      ["S8","S–S",543,102.3,8],
      ["S2","S=S",527,128.37,1],
      ["P4","P–P",1275,58.91,6],
      ["P2","P≡P",1273,144.3,1],
      ["Si2H6","Si–Si",2934,80.3,1,{"SiH4":6}]
    ],
    "Halogênios": [
      ["ClF","Cl–F",292,-54.48,1],
      ["BrF","Br–F",381,-93.85,1],
      ["BrCl","Br–Cl",386,14.64,1],
      ["IF","I–F",478,-95.65,1],
      ["ICl","I–Cl",486,17.78,1],
      ["IBr","I–Br",494,40.84,1],
      ["F2O","O–F",123,24.7,2],
      ["Cl2O","O–Cl",190,80.3,2],
      ["NF3","N–F",1018,-124.7,3],
      ["SF4","S–F",710,-774.9,4],
      ["SF6","S–F",711,-1209.0,6],
      ["PF3","P–F",1368,-918.8,3],
      ["PCl3","P–Cl",1375,-287.0,3],
      ["PBr3","P–Br",1386,-139.3,3],
      ["AsF3","As–F",1495,-785.76,3],
      ["AsCl3","As–Cl",1500,-261.5,3],
      ["SiF4","Si–F",2948,-1614.94,4],
      ["SiCl4","Si–Cl",2962,-657.01,4],
      ["SiBr4","Si–Br",2969,-415.5,4],
      ["GeCl4","Ge–Cl",3060,-495.8,4],
      ["SnCl4","Sn–Cl",3130,-471.5,4],
      ["BF3","B–F",3426,-1137.0,3],
      ["BCl3","B–Cl",3444,-403.76,3],
      ["BBr3","B–Br",3459,-205.64,3]
    ]
  };
  const ligacoes = {};
  for (const [grupo, itens] of Object.entries(grupos)) {
    for (const [id, nome, linha, h, quantidade, menos = {}] of itens) ligacoes[id] = { nome, linha, h, quantidade, menos, grupo };
  }
  // Moléculas montadas com ligações de outras. { fórmula: [linha, ΔfH°, ligações] }
  const moleculas = {
    "C3H8": [0,-104.39,{"C2H6":2,"CH4":8}],
    "C4H10": [0,-125.85,{"C2H6":3,"CH4":10}],
    "C3H6": [0,20.37,{"C2H4":1,"C2H6":1,"CH4":6}],
    "ciclopropano:C3H6": [0,53.64,{"C2H6":3,"CH4":6}],
    "C6H6": [0,83.18,{"C2H4":3,"C2H6":3,"CH4":6}],
    "C6H12": [0,-122.08,{"C2H6":6,"CH4":12}],
    "C2H5OH": [2230,-235.1,{"C2H6":1,"CH4":5,"CH3OH":1,"H2O":1}],
    "CH3CHO": [2157,-166.19,{"C2H6":1,"CH4":4,"HCHO":1}],
    "CH3COOH": [2162,-432.25,{"C2H6":1,"CH4":3,"HCHO":1,"CH3OH":1,"H2O":1}],
    "CH3OCH3": [2301,-184.05,{"CH4":6,"CH3OH":2}],
    "CH3Cl": [1817,-80.83,{"CH4":3,"CCl4":1}],
    "CH2Cl2": [1821,-92.47,{"CH4":2,"CCl4":2}],
    "CHCl3": [1829,-103.14,{"CH4":1,"CCl4":3}],
    "CH3Br": [1883,-35.1,{"CH4":3,"CBr4":1}],
    "C2H5Cl": [2374,-112.17,{"C2H6":1,"CH4":5,"CCl4":1}],
    "C2H5Br": [2513,-64.52,{"C2H6":1,"CH4":5,"CBr4":1}],
    "CH2ClCH2Cl": [2393,-129.79,{"C2H6":1,"CH4":4,"CCl4":2}],
    "CH2BrCH2Br": [2520,-38.33,{"C2H6":1,"CH4":4,"CBr4":2}],
    "CH2CHCl": [2371,35.6,{"C2H4":1,"CH4":3,"CCl4":1}]
  };
  // [título, reagentes, produtos, observação]. "r": ressonância. "t": tensão do anel. "c": ressonância do –COOH.
  const reacoes = {
    "Combustões": [
      ["Combustão · etano",{"C2H6":2,"O2":7},{"CO2":4,"H2O":6}],
      ["Combustão · propano",{"C3H8":1,"O2":5},{"CO2":3,"H2O":4}],
      ["Combustão · butano",{"C4H10":2,"O2":13},{"CO2":8,"H2O":10}],
      ["Combustão · eteno",{"C2H4":1,"O2":3},{"CO2":2,"H2O":2}],
      ["Combustão · acetileno",{"C2H2":2,"O2":5},{"CO2":4,"H2O":2}],
      ["Combustão · benzeno",{"C6H6":2,"O2":15},{"CO2":12,"H2O":6},"r"],
      ["Combustão · metanol",{"CH3OH":2,"O2":3},{"CO2":2,"H2O":4}],
      ["Combustão · etanol",{"C2H5OH":1,"O2":3},{"CO2":2,"H2O":3}],
      ["Combustão · éter dimetílico",{"CH3OCH3":1,"O2":3},{"CO2":2,"H2O":3}],
      ["Combustão · monóxido de carbono",{"CO":2,"O2":1},{"CO2":2}],
      ["Combustão · amônia",{"NH3":4,"O2":3},{"N2":2,"H2O":6}],
      ["Combustão · hidrazina",{"N2H4":1,"O2":1},{"N2":1,"H2O":2}],
      ["Combustão · sulfeto de hidrogênio",{"H2S":2,"O2":3},{"SO2":2,"H2O":2}],
      ["Combustão · dissulfeto de carbono",{"CS2":1,"O2":3},{"CO2":1,"SO2":2}]
    ],
    "Hidrogenações e desidrogenação": [
      ["Eteno a etano",{"C2H4":1,"H2":1},{"C2H6":1}],
      ["Acetileno a eteno",{"C2H2":1,"H2":1},{"C2H4":1}],
      ["Acetileno a etano",{"C2H2":1,"H2":2},{"C2H6":1}],
      ["Propeno a propano",{"C3H6":1,"H2":1},{"C3H8":1}],
      ["Ciclopropano a propano",{"ciclopropano:C3H6":1,"H2":1},{"C3H8":1},"t"],
      ["Benzeno a ciclo-hexano",{"C6H6":1,"H2":3},{"C6H12":1},"r"],
      ["Metanal a metanol",{"HCHO":1,"H2":1},{"CH3OH":1}],
      ["Etanal a etanol",{"CH3CHO":1,"H2":1},{"C2H5OH":1}],
      ["HCN a metilamina",{"HCN":1,"H2":2},{"CH3NH2":1}],
      ["Etano a eteno",{"C2H6":1},{"C2H4":1,"H2":1}]
    ],
    "Halogenações e adições": [
      ["Metano a clorometano",{"CH4":1,"Cl2":1},{"CH3Cl":1,"HCl":1}],
      ["Metano a diclorometano",{"CH4":1,"Cl2":2},{"CH2Cl2":1,"HCl":2}],
      ["Metano a clorofórmio",{"CH4":1,"Cl2":3},{"CHCl3":1,"HCl":3}],
      ["Metano a tetraclorometano",{"CH4":1,"Cl2":4},{"CCl4":1,"HCl":4}],
      ["Metano a tetrafluorometano",{"CH4":1,"F2":4},{"CF4":1,"HF":4}],
      ["Metano a bromometano",{"CH4":1,"Br2":1},{"CH3Br":1,"HBr":1}],
      ["Etano a cloroetano",{"C2H6":1,"Cl2":1},{"C2H5Cl":1,"HCl":1}],
      ["Eteno com Cl₂",{"C2H4":1,"Cl2":1},{"CH2ClCH2Cl":1}],
      ["Eteno com Br₂",{"C2H4":1,"Br2":1},{"CH2BrCH2Br":1}],
      ["Eteno com HCl",{"C2H4":1,"HCl":1},{"C2H5Cl":1}],
      ["Eteno com HBr",{"C2H4":1,"HBr":1},{"C2H5Br":1}],
      ["Eteno com água, a etanol",{"C2H4":1,"H2O":1},{"C2H5OH":1}],
      ["Acetileno com HCl, a cloroeteno",{"C2H2":1,"HCl":1},{"CH2CHCl":1}]
    ],
    "Outras sínteses e decomposições": [
      ["Reforma do metano",{"CH4":1,"H2O":1},{"CO":1,"H2":3}],
      ["CO com vapor de água",{"CO":1,"H2O":1},{"CO2":1,"H2":1}],
      ["Síntese do metanol",{"CO":1,"H2":2},{"CH3OH":1}],
      ["Metanol a ácido acético",{"CH3OH":1,"CO":1},{"CH3COOH":1},"c"],
      ["Metano e amônia a HCN",{"CH4":1,"NH3":1},{"HCN":1,"H2":3}],
      ["Formação de H₂O₂",{"H2":1,"O2":1},{"H2O2":1}],
      ["Decomposição de H₂O₂",{"H2O2":2},{"H2O":2,"O2":1}],
      ["Formação de N₂H₄",{"N2":1,"H2":2},{"N2H4":1}],
      ["Formação de NO",{"N2":1,"O2":1},{"NO":2}],
      ["Formação de NF₃",{"N2":1,"F2":3},{"NF3":2}],
      ["SO₂ a SO₃",{"SO2":2,"O2":1},{"SO3":2}],
      ["S₂ com H₂",{"S2":1,"H2":2},{"H2S":2}],
      ["P₄ com H₂",{"P4":1,"H2":6},{"PH3":4}],
      ["P₄ com Cl₂",{"P4":1,"Cl2":6},{"PCl3":4}],
      ["Silano com F₂",{"SiH4":1,"F2":4},{"SiF4":1,"HF":4}]
    ]
  };
  return { atomos, ligacoes, moleculas, reacoes };
})();

// CoolProp 8.2.0 · https://coolprop.org/fluid_properties/fluids/{ficha}.html · lidas em 01/01/2027.
// Critical point temperature (K) e critical point pressure (Pa), com os algarismos da ficha. Licença em docs/LICENCA-CoolProp.txt.
const Dados = Object.entries({
  "Principais": [
    ["CO₂ · Dióxido de carbono", "CarbonDioxide", 304.1282000029807, 7377298.373446752],
    ["N₂ · Nitrogênio", "Nitrogen", 126.19199999958552, 3395799.999952275],
    ["O₂ · Oxigênio", "Oxygen", 154.59938983528554, 5046410.521187217],
    ["CH₄ · Metano", "Methane", 190.56400265128698, 4599200.474282439],
    ["Ar · Argônio", "Argon", 150.68700000001058, 4863000.544876669],
    ["H₂ · Hidrogênio", "Hydrogen", 33.1443326883113, 1296357.6060553084],
    ["He · Hélio", "Helium", 5.195300013635951, 228322.7892147868],
    ["H₂O · Água", "Water", 647.0959999999873, 22063999.999997754]
  ],
  "Gases nobres": [
    ["Ne · Neônio", "Neon", 44.39999970498691, 2661630.706279463],
    ["Kr · Criptônio", "Krypton", 209.47955179735771, 5525432.47699568],
    ["Xe · Xenônio", "Xenon", 289.7325683307143, 5841913.640364157]
  ],
  "Outros inorgânicos": [
    ["NH₃ · Amônia", "Ammonia", 405.55999997326353, 11363391.157414673],
    ["CO · Monóxido de carbono", "CarbonMonoxide", 132.85989463386605, 3498194.6661988837],
    ["Cl₂ · Cloro", "Chlorine", 416.86540489574804, 7642373.889805882],
    ["F₂ · Flúor", "Fluorine", 144.41442754857172, 5239516.518784382],
    ["HCl · Cloreto de hidrogênio", "HydrogenChloride", 324.68001279345276, 8313508.923127609],
    ["H₂S · Sulfeto de hidrogênio", "HydrogenSulfide", 373.1008747131923, 8998871.587082043],
    ["SO₂ · Dióxido de enxofre", "SulfurDioxide", 430.6400006320635, 7886578.976938645],
    ["SF₆ · Hexafluoreto de enxofre", "SulfurHexafluoride", 318.723199999986, 3754982.9998223544],
    ["N₂O · Óxido nitroso", "NitrousOxide", 309.52067823146285, 7244816.70160716],
    ["COS · Sulfeto de carbonila", "CarbonylSulfide", 378.7702697057428, 6368799.940027501],
    ["D₂ · Deutério", "Deuterium", 38.33999906574558, 1679550.2649363957],
    ["D₂O · Água pesada", "HeavyWater", 643.8469999831403, 21661830.99818297]
  ],
  "Hidrocarbonetos": [
    ["C₂H₆ · Etano", "Ethane", 305.3220000000155, 4872199.977781725],
    ["C₃H₈ · Propano", "n-Propane", 369.8900089509634, 4251165.328013042],
    ["C₄H₁₀ · Butano", "n-Butane", 425.125000000008, 3796000.0174158094],
    ["C₄H₁₀ · Isobutano", "IsoButane", 407.8100000000046, 3629000.0166496336],
    ["C₅H₁₂ · Pentano", "n-Pentane", 469.69999987111663, 3367518.9836068754],
    ["C₅H₁₂ · Isopentano", "Isopentane", 460.3497947114459, 3378217.2241799296],
    ["C₅H₁₂ · Neopentano", "Neopentane", 433.73959183134286, 3196297.459275961],
    ["C₆H₁₄ · Hexano", "n-Hexane", 507.8199998837351, 3044115.3230223763],
    ["C₇H₁₆ · Heptano", "n-Heptane", 541.2259150893126, 2773824.280294774],
    ["C₈H₁₈ · Octano", "n-Octane", 568.7399999458576, 2483591.1977593484],
    ["C₉H₂₀ · Nonano", "n-Nonane", 594.5478132119172, 2281911.0314392075],
    ["C₁₀H₂₂ · Decano", "n-Decane", 617.6988452458754, 2101336.691813891],
    ["C₂H₄ · Eteno", "Ethylene", 282.3500000000024, 5041800.00628294],
    ["C₃H₆ · Propeno", "Propylene", 364.2110025913478, 4554993.018414999],
    ["C₃H₄ · Propino", "Propyne", 402.70114427694375, 5657503.317136208],
    ["C₄H₈ · But-1-eno", "1-Butene", 419.29017967227105, 4005723.7313242294],
    ["C₄H₈ · Isobuteno", "IsoButene", 418.08980215358235, 4015706.5347842663],
    ["C₃H₆ · Ciclopropano", "CycloPropane", 398.69205265912154, 5605282.60479084],
    ["C₅H₁₀ · Ciclopentano", "Cyclopentane", 511.7200672568634, 4582765.586028514],
    ["C₆H₁₂ · Cicloexano", "CycloHexane", 553.6000188557726, 4080525.8791621355],
    ["C₆H₆ · Benzeno", "Benzene", 562.0196911219722, 4906288.781088226],
    ["C₇H₈ · Tolueno", "Toluene", 591.7490789362913, 4126346.9485955853],
    ["C₈H₁₀ · Etilbenzeno", "EthylBenzene", 617.1199997949194, 3622442.1281439885],
    ["C₈H₁₀ · o-Xileno", "o-Xylene", 630.259003064399, 3737459.7566424324],
    ["C₈H₁₀ · m-Xileno", "m-Xylene", 616.890000360268, 3534599.0782215013],
    ["C₈H₁₀ · p-Xileno", "p-Xylene", 616.1680019419451, 3531521.052252691]
  ],
  "Compostos com oxigênio": [
    ["CH₃OH · Metanol", "Methanol", 513.3795127230579, 8215853.274947686],
    ["C₂H₅OH · Etanol", "Ethanol", 514.7092848812961, 6267914.582702095],
    ["(CH₃)₂CO · Acetona", "Acetone", 508.10000903114974, 4692416.5561745],
    ["(CH₃)₂O · Éter dimetílico", "DimethylEther", 400.3779999121906, 5336664.806965011],
    ["(C₂H₅)₂O · Éter dietílico", "DiethylEther", 467.8996408899039, 3717320.6335552176],
    ["C₂H₄O · Óxido de etileno", "EthyleneOxide", 468.9200076903809, 7304686.9983511865],
    ["C₄H₈O · Tetraidrofurano", "Tetrahydrofuran", 540.1999999999915, 5304435.306015896],
    ["(CH₃O)₂CO · Carbonato de dimetila", "DimethylCarbonate", 557.0000000185722, 4908754.940663761]
  ],
  "Halogenados e fluidos de refrigeração": [
    ["CH₃Cl · Clorometano, R-40", "R40", 418.62565210586763, 6929002.575398743],
    ["C₂H₃Cl · Cloreto de vinila", "VinylChloride", 425.00000322386774, 5600308.557855942],
    ["C₂H₄Cl₂ · 1,2-dicloroetano", "Dichloroethane", 561.5800290671409, 5226120.870131313],
    ["CCl₃F · Triclorofluorometano, R-11", "R11", 471.1099999985589, 4407637.999963813],
    ["CCl₂F₂ · Diclorodifluorometano, R-12", "R12", 385.1199997681344, 4136165.62843796],
    ["CF₄ · Tetrafluorometano, R-14", "R14", 227.39622847487033, 3762456.3893696563],
    ["CHClF₂ · Clorodifluorometano, R-22", "R22", 369.2950000080274, 4990000.000456738],
    ["CHF₃ · Trifluorometano, R-23", "R23", 299.2930489716731, 4831745.104997237],
    ["CH₂F₂ · Difluorometano, R-32", "R32", 351.25500044943203, 5782645.093949692],
    ["C₂HF₅ · Pentafluoroetano, R-125", "R125", 339.1772824561048, 3618276.0556197306],
    ["C₂H₂F₄ · 1,1,1,2-tetrafluoroetano, R-134a", "R134a", 374.2119665849513, 4059276.3737910665],
    ["C₂H₄F₂ · 1,1-difluoroetano, R-152a", "R152A", 386.4109977772107, 4516749.941044954],
    ["C₃H₂F₄ · 2,3,3,3-tetrafluoropropeno, R-1234yf", "R1234yf", 367.84999999994756, 3384373.6955661094]
  ]
}).flatMap(([grupo, fichas]) => fichas.map(([nome, ficha, tc, pa]) => ({ grupo, nome, ficha, tc, pc: pa / 100000 })));

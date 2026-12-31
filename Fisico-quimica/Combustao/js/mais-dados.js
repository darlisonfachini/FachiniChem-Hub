// Mais combustíveis, sem mexer nos nove de dados.js. h = ΔfH° em kJ/mol, a 298,15 K e 1 bar.
// [nome, fórmula, fase, massa molar em g/mol, h, linha na NBS ou 0]
// Com linha: NBS Tables, NIST, https://data.nist.gov/od/id/mds2-2124.
// Com 0: Active Thermochemical Tables (ATcT), versão 1.112, Argonne National Laboratory, https://atct.anl.gov,
// lidas na transcrição da biblioteca chemicals (MIT). A massa molar delas soma as massas atômicas da NBS.
const MassasAtomicas = Object.freeze({ C:12.0112, H:1.0080, O:15.9994, N:14.0067 });
const MaisCombustiveis = Object.freeze({
  "Alcanos": [
    ["Propano", "C3H8", "g", 44.0976, -104.39, 0],
    ["Butano", "C4H10", "g", 58.1248, -125.85, 0],
    ["Isobutano", "C4H10", "g", 58.1248, -135.36, 0],
    ["Hexano", "C6H14", "g", 86.1792, -166.94, 0],
    ["Hexano", "C6H14", "l", 86.1792, -198.49, 0],
    ["Heptano", "C7H16", "g", 100.2064, -187.34, 0],
    ["Heptano", "C7H16", "l", 100.2064, -223.91, 0],
    ["2,2,4-trimetilpentano (isoctano)", "C8H18", "g", 114.2336, -223.7, 0],
    ["2,2,4-trimetilpentano (isoctano)", "C8H18", "l", 114.2336, -258.8, 0],
    ["Octano", "C8H18", "g", 114.2336, -208.22, 0],
    ["Octano", "C8H18", "l", 114.2336, -249.73, 0]
  ],
  "Cicloalcanos, alcenos e alcinos": [
    ["Propadieno (aleno)", "C3H4", "g", 40.0656, 190.16, 0],
    ["Propino", "C3H4", "g", 40.0656, 185.83, 0],
    ["Ciclopropano", "C3H6", "g", 42.0816, 53.64, 0],
    ["Propeno", "C3H6", "g", 42.0816, 20.37, 0],
    ["But-1-ino", "C4H6", "g", 54.0928, 165.39, 0],
    ["But-2-ino", "C4H6", "g", 54.0928, 145.76, 0],
    ["But-1-eno", "C4H8", "g", 56.1088, -0.03, 0],
    ["Isobuteno", "C4H8", "g", 56.1088, -17.6, 0],
    ["cis-but-2-eno", "C4H8", "g", 56.1088, -7.33, 0],
    ["trans-but-2-eno", "C4H8", "g", 56.1088, -11.18, 0],
    ["Ciclo-hexano", "C6H12", "g", 84.1632, -122.08, 0]
  ],
  "Aromáticos": [
    ["Benzeno", "C6H6", "g", 78.1152, 83.18, 0],
    ["Tolueno", "C7H8", "g", 92.1424, 50.41, 0],
    ["Tolueno", "C7H8", "l", 92.1424, 12.36, 0]
  ],
  "Álcoois": [
    ["Metanol", "CH3OH", "g", 32.0426, -200.66, 1709],
    ["Etanol", "C2H5OH", "g", 46.0698, -235.1, 2230],
    ["Propan-2-ol", "C3H8O", "g", 60.097, -272.8, 0],
    ["Etano-1,2-diol (etilenoglicol)", "(CH2OH)2", "l", 62.0692, -454.8, 2304]
  ],
  "Cetonas": [
    ["Propanona (acetona)", "CH3COCH3", "g", 58.081, -216.07, 0]
  ],
  "Éteres, aldeídos, ácidos e ésteres": [
    ["Metanal (formaldeído)", "HCHO", "g", 30.0266, -108.57, 1674],
    ["Etanal (acetaldeído)", "CH3CHO", "l", 44.0538, -192.3, 2156],
    ["Óxido de etileno", "C2H4O", "g", 44.0538, -52.63, 2154],
    ["Ácido fórmico", "HCOOH", "l", 46.026, -424.72, 1679],
    ["Éter dimetílico", "CH3OCH3", "g", 46.0698, -184.05, 2301],
    ["Metanoato de metila", "HCOOCH3", "g", 60.0532, -357.8, 0],
    ["Metanoato de metila", "HCOOCH3", "l", 60.0532, -386.15, 0],
    ["Ácido acético", "CH3COOH", "l", 60.0532, -484.5, 2161],
    ["Acetato de metila", "CH3COOCH3", "l", 74.0804, -445.26, 2830],
    ["Éter dietílico", "C2H5OC2H5", "g", 74.1242, -252.13, 2867],
    ["Éter dietílico", "C2H5OC2H5", "l", 74.1242, -279.57, 2866],
    ["Ácido oxálico", "(COOH)2", "s", 90.036, -827.2, 2137],
    ["Paraldeído", "(CH3CHO)3", "l", 132.1614, -686.97, 2893],
    ["Metaldeído, combustível sólido", "(CH3CHO)4", "s", 176.2152, -940.6, 2904]
  ],
  "Com nitrogênio, formando N₂": [
    ["Amônia", "NH3", "g", 17.0307, -46.11, 860],
    ["Metilamina", "CH3NH2", "g", 31.0579, -22.97, 1960],
    ["Hidrazina", "N2H4", "l", 32.0454, 50.63, 878],
    ["Acetonitrila", "CH3CN", "l", 41.0531, 31.38, 2585],
    ["Dimetilamina", "(CH3)2NH", "g", 45.0851, -18.45, 2595],
    ["Metil-hidrazina", "CH3NHNH2", "l", 46.0726, 54.0, 1979],
    ["Trimetilamina", "(CH3)3N", "g", 59.1123, -24.31, 2832],
    ["Ureia", "CO(NH2)2", "s", 60.056, -333.51, 2007],
    ["1,1-dimetil-hidrazina", "(CH3)2NNH2", "l", 60.0998, 49.4, 2607],
    ["Etilenodiamina", "NH2CH2CH2NH2", "l", 60.0998, -24.35, 2611],
    ["Nitrometano", "CH3NO2", "l", 61.0407, -113.09, 1993],
    ["Dietilamina", "(C2H5)2NH", "l", 73.1395, -103.3, 2874],
    ["Trietilamina", "(C2H5)3N", "l", 101.1939, -134.3, 2894]
  ]
});

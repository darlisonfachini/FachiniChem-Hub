// NBS Tables, NIST, 298,15 K e 1 bar. https://data.nist.gov/od/id/mds2-2124
// https://www.nist.gov/open/license · recorte em 30/12/2026.
// M em g/mol (coluna F), h em kJ/mol (coluna H), como em Termoquimica-Reacoes.
const Dados = Object.freeze({
  "CH4(g)":   { nome:"Metano", m:16.0432, h:-74.81, linha:1668 },
  "H2(g)":    { nome:"Hidrogênio", m:2.016, h:0, linha:27 },
  "C(s)":     { nome:"Grafite", m:12.0112, h:0, linha:1639 },
  "CO(g)":    { nome:"Monóxido de carbono", m:28.0106, h:-110.525, linha:1647 },
  "CH3OH(l)": { nome:"Metanol", m:32.0426, h:-238.66, linha:1708 },
  "C2H2(g)":  { nome:"Acetileno", m:26.0384, h:226.73, linha:2118 },
  "C2H4(g)":  { nome:"Eteno", m:28.0544, h:52.26, linha:2122 },
  "C2H6(g)":  { nome:"Etano", m:30.0704, h:-84.68, linha:2128 },
  "C2H5OH(l)":{ nome:"Etanol", m:46.0698, h:-277.69, linha:2229 },
  "O2(g)": { m:31.9988, h:0, linha:15 },
  "H2O(l)": { m:18.0154, h:-285.83, linha:41 },
  "H2O(g)": { m:18.0154, h:-241.818, linha:42 },
  "CO2(g)": { m:44.0100, h:-393.509, linha:1652 }
});

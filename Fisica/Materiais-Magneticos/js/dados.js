// Susceptibilidade magnética de volume (SI, sem unidade), à temperatura ambiente, salvo indicação.
// Fonte: OpenStax, University Physics, volume 2, seção 12.7.
const SUSCEPTIBILIDADES = [
  { nome: "Água", chi: -9.1e-6 },
  { nome: "Cobre", chi: -9.7e-6 },
  { nome: "Bismuto", chi: -1.7e-5 },
  { nome: "Chumbo", chi: -1.8e-5 },
  { nome: "Diamante", chi: -2.2e-5 },
  { nome: "Mercúrio", chi: -2.8e-5 },
  { nome: "Nitrogênio, gás a 1 atm", chi: -6.7e-9 },
  { nome: "Ar, 1 atm", chi: 3.6e-7 },
  { nome: "Oxigênio, gás a 1 atm", chi: 1.8e-6 },
  { nome: "Magnésio", chi: 1.2e-5 },
  { nome: "Cálcio", chi: 1.4e-5 },
  { nome: "Alumínio", chi: 2.2e-5 },
  { nome: "Tungstênio", chi: 6.8e-5 },
  { nome: "Cromo", chi: 3.1e-4 },
  { nome: "Oxigênio líquido, 90 K", chi: 3.5e-3 }
];
// Íons de metais de transição e quantos elétrons d têm.
const IONS = [
  { nome: "Ti³⁺", d: 1 }, { nome: "V³⁺", d: 2 }, { nome: "Cr³⁺", d: 3 }, { nome: "Mn³⁺", d: 4 },
  { nome: "Mn²⁺", d: 5 }, { nome: "Fe³⁺", d: 5 }, { nome: "Fe²⁺", d: 6 }, { nome: "Co³⁺", d: 6 },
  { nome: "Co²⁺", d: 7 }, { nome: "Ni²⁺", d: 8 }, { nome: "Cu²⁺", d: 9 }, { nome: "Zn²⁺", d: 10 }
];
// xi: frequência em % da do ¹H do TMS no mesmo campo. Fonte: IUPAC (Harris e colaboradores, 2001 e 2008), a mesma da Tabela Periódica do site.
const NUCLEOS = [
  { nome: "¹H", spin: 0.5, xi: 100 },
  { nome: "²H", spin: 1, xi: 15.350609 },
  { nome: "¹³C", spin: 0.5, xi: 25.145020 },
  { nome: "¹⁵N", spin: 0.5, xi: 10.136767 },
  { nome: "¹⁹F", spin: 0.5, xi: 94.094011 },
  { nome: "²⁹Si", spin: 0.5, xi: 19.867187 },
  { nome: "³¹P", spin: 0.5, xi: 40.480742 }
];

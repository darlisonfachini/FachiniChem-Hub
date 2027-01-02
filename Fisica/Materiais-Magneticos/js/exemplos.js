// Os exemplos. O primeiro abre com a página. O que não aparece aqui fica como no começo do modo.
const EXEMPLOS = [
  { nome: "Ciclo do ferro doce", grupo: "Histerese", modo: "histerese", selo: "fica", filme: [3, -3, 3, -0.975], duracao: 7 },
  { nome: "Aço: nem ímã, nem transformador", grupo: "Histerese", modo: "histerese", selo: "calor", estado: { material: "aco", dados: { Br: 0.9, Hc: 5e3, Ms: 1.5e6 } }, filme: [3, -3, 3, 0] },
  { nome: "Neodímio: ímã permanente", grupo: "Histerese", modo: "histerese", selo: "ima", estado: { material: "neodimio", dados: { Br: 1.2, Hc: 9e5, Ms: 1.28e6 } }, filme: [3, -3, 3, 0] },
  { nome: "Desmagnetizar", grupo: "Histerese", modo: "histerese", selo: "memoria", estado: { H: 240, dominios: "+".repeat(400) }, filme: "desmagnetizar", duracao: 9 },
  { nome: "Laço menor", grupo: "Histerese", modo: "histerese", selo: "calor", filme: [1, -1, 1, -1, 1], duracao: 7 },
  { nome: "Gota de água que levita", grupo: "Amostra", modo: "amostra", selo: "levita", estado: { cena: "ar", B: 16, grad: Calculo.paraLevitar(-9.1e-6, 997) / 16 } },
  { nome: "Bismuto foge do ímã", grupo: "Amostra", modo: "amostra", selo: "lado", estado: { nome: "Bismuto", chi: -1.7e-5, rho: 9780 } },
  { nome: "Alumínio puxado pelo ímã", grupo: "Amostra", modo: "amostra", selo: "lado", estado: { tipo: "para", nome: "Alumínio", chi: 2.2e-5, rho: 2700 } },
  { nome: "Oxigênio líquido entre os polos", grupo: "Amostra", modo: "amostra", selo: "lado", estado: { tipo: "para", nome: "Oxigênio líquido, 90 K", chi: 3.5e-3, rho: 1140 } },
  { nome: "Fe³⁺ de spin alto", grupo: "Íons", modo: "ions", selo: "soltos" },
  { nome: "Fe³⁺ de spin baixo", grupo: "Íons", modo: "ions", selo: "spin", estado: { forte: true } },
  { nome: "Fe²⁺ que fica diamagnético", grupo: "Íons", modo: "ions", selo: "spin", estado: { ion: "Fe²⁺", forte: true } },
  { nome: "Cu²⁺: um elétron solto", grupo: "Íons", modo: "ions", selo: "soltos", estado: { ion: "Cu²⁺" } },
  { nome: "Zn²⁺: nenhum elétron solto", grupo: "Íons", modo: "ions", selo: "soltos", estado: { ion: "Zn²⁺" } },
  { nome: "Mn²⁺ a 2 K e 5 T", grupo: "Íons", modo: "ions", selo: "falha", estado: { ion: "Mn²⁺", T: 2, B: 5 } },
  { nome: "Contar elétrons por RMN (Evans)", grupo: "Íons", modo: "ions", selo: "evans", estado: { vista: "evans" } },
  { nome: "¹H a 500 MHz", grupo: "Spins e RMN", modo: "spins", selo: "poucos" },
  { nome: "¹H depois de um pulso de 90°", grupo: "Spins e RMN", modo: "spins", selo: "bobina", estado: { pulso: 90 } },
  { nome: "¹³C no mesmo ímã", grupo: "Spins e RMN", modo: "spins", selo: "poucos", estado: { nucleo: 2 } },
  { nome: "¹H no campo da Terra", grupo: "Spins e RMN", modo: "spins", selo: "poucos", estado: { B0: 50e-6 } }
];

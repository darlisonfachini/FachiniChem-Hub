// Os exemplos. O primeiro abre com a página. O que não aparece aqui fica como no começo do modo.
const EXEMPLOS = [
  { nome: "As quatro juntas", grupo: "As quatro equações", modo: "equacoes", simbolo: ["gauss", "dA"] },
  { nome: "A carga que sai da casca", grupo: "As quatro equações", modo: "equacoes", selo: "cargas", estado: { aberta: "gauss", carga: [1.45, 0.2] } },
  { nome: "Cortar o ímã em oito", grupo: "As quatro equações", modo: "equacoes", selo: "polo", estado: { aberta: "ima", partes: 8, casca: [0.054, 0] } },
  { nome: "B que muda faz E girar", grupo: "As quatro equações", modo: "equacoes", simbolo: ["faraday", "ddt"], estado: { aberta: "faraday" } },
  { nome: "B em volta do capacitor", grupo: "As quatro equações", modo: "equacoes", simbolo: ["ampere", "fluxo"], estado: { aberta: "ampere" } },
  { nome: "Forma diferencial: a caixinha e a rodinha", grupo: "As quatro equações", modo: "equacoes", simbolo: ["faraday", "rot"], estado: { forma: "diferencial" } },
  { nome: "Carga com 2 A", grupo: "Corrente de deslocamento", modo: "deslocamento" },
  { nome: "O saco no meio das placas, sem Maxwell", grupo: "Corrente de deslocamento", modo: "deslocamento", selo: "soma", parte: 0.4, estado: { maxwell: false } },
  { nome: "Um saco mais estreito que as placas", grupo: "Corrente de deslocamento", modo: "deslocamento", selo: "parte", parte: 0.4, estado: { raio: 0.5 } },
  { nome: "Circuito RC", grupo: "Corrente de deslocamento", modo: "deslocamento", parte: 0, estado: { fonte: "rc" } },
  { nome: "Luz do Sol", grupo: "Onda", modo: "onda" },
  { nome: "Ponteiro laser de 5 mW", grupo: "Onda", modo: "onda", ficha: "onda", estado: { E0: Calculo.campoDe(5e-3 / Calculo.areaDe(1e-3)), f: Calculo.C / 532e-9, D: 1e-3 } },
  { nome: "Dois polarizadores cruzados", grupo: "Onda", modo: "onda", estado: { natural: true, mostrar: { E: true, B: false, S: true, plano: false }, pecas: [{ id: "pol1", tipo: "pol", x: 3, angulo: 0 }, { id: "pol2", tipo: "pol", x: 8.5, angulo: 90 }] } },
  { nome: "Três polarizadores: a luz volta", grupo: "Onda", modo: "onda", selo: "meio", estado: { natural: true, mostrar: { E: true, B: false, S: true, plano: false }, pecas: [{ id: "pol1", tipo: "pol", x: 3, angulo: 0 }, { id: "pol3", tipo: "pol", x: 5.75, angulo: 45 }, { id: "pol2", tipo: "pol", x: 8.5, angulo: 90 }] } },
  { nome: "RMN de 500 MHz", grupo: "Onda", modo: "onda", selo: "lambda", estado: { E0: 100, f: 500e6 } },
  { nome: "Raios X do cobre", grupo: "Onda", modo: "onda", selo: "foton", estado: { f: Calculo.C / 1.5406e-10 } },
  { nome: "Onda circular", grupo: "Onda", modo: "onda", estado: { tipo: "circular", mostrar: { E: true, B: false, S: true, plano: true } } },
  { nome: "Onda parada diante de um espelho", grupo: "Onda", modo: "onda", selo: "no", estado: { mostrar: { E: true, B: true, S: true, plano: false }, pecas: [{ id: "espelho1", tipo: "espelho", x: 11 }] } },
  { nome: "Luz na água", grupo: "Onda", modo: "onda", estado: { f: Calculo.C / 589e-9, mostrar: { E: true, B: true, S: true, plano: false }, pecas: [{ id: "vidro1", tipo: "vidro", x: 4, largo: 5, n: 1.33 }] } },
  { nome: "Vela solar de 100 m²", grupo: "Onda", modo: "onda", selo: "empurra", estado: { E0: Calculo.campoDe(1361), D: Math.sqrt(400 / Math.PI), mostrar: { E: true, B: true, S: true, plano: false }, pecas: [{ id: "espelho1", tipo: "espelho", x: 11 }] } }
];

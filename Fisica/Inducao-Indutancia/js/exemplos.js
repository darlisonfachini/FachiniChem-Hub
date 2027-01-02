// Os exemplos. O que não aparece aqui fica como no começo do experimento. ritmo: a câmera lenta.
const EXEMPLOS = [
  { nome: "Sacuda o ímã", grupo: "Ímã e bobina", modo: "ima", ficha: "bobina" },
  { nome: "Ímã que atravessa a bobina", grupo: "Ímã e bobina", modo: "ima", selo: "picos", ritmo: 0.25, estado: { jeito: "atravessar" } },
  { nome: "Devagar e depressa: a mesma carga", grupo: "Ímã e bobina", modo: "ima", selo: "carga", ritmo: 0.25, estado: { jeito: "atravessar" } },
  { nome: "Barra puxada: velocidade limite", grupo: "Barra em trilhos", modo: "barra", selo: "limite" },
  { nome: "Barra empurrada", grupo: "Barra em trilhos", modo: "barra", selo: "alcance", estado: { jeito: "empurrao" } },
  { nome: "Gerador de 60 Hz", grupo: "Gerador", modo: "gerador", selo: "braco" },
  { nome: "Dínamo de anel cortado", grupo: "Gerador", modo: "gerador", selo: "cortado", estado: { cortado: true, f: 5, N: 400 } },
  { nome: "Seno que morre", grupo: "Fluxo escrito", modo: "fluxo", selo: "inclina" },
  { nome: "Duas bobinas que se afastam", grupo: "Duas bobinas", modo: "bobinas", selo: "longe", estado: { d: 0.01 }, afasta: 0.2 },
  { nome: "Transformador de 220 V para 11 V", grupo: "Duas bobinas", modo: "bobinas", selo: "razao", estado: { ferro: true, N1: 2000, N2: 100, f: 60 } },
  { nome: "FID do ¹H a 500 MHz", grupo: "Sinal de RMN", modo: "rmn", selo: "razao" },
  { nome: "Dois núcleos: batimento", grupo: "Sinal de RMN", modo: "rmn", selo: "batimento", estado: { dois: true, peso2: 1, T2: 0.15 } }
];

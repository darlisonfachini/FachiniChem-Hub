// Desenhos dos componentes, deitados, de x = −30 a 30, com o centro em (0, 0). Um traço por item: { d, cheio }.
// Os fios até os nós começam em −30 e 30. Traço de 2,2, sem preenchimento, salvo em "cheio".
const Simbolos = {
  R: [{ d: "M-30 0H-20L-16.7 -8L-10 8L-3.3 -8L3.3 8L10 -8L16.7 8L20 0H30" }],
  L: [{ d: "M-30 0H-20a5 5 0 0 1 10 0a5 5 0 0 1 10 0a5 5 0 0 1 10 0a5 5 0 0 1 10 0H30" }],
  C: [{ d: "M-30 0H-4M-4 -12V12M4 -12V12M4 0H30" }],
  // O polo positivo é o traço comprido, do lado do primeiro nó.
  V: [{ d: "M-30 0H-4M-4 -14V14M4 0H30" }, { d: "M4 -7V7", grosso: true }],
  CA: [{ d: "M-30 0H-14M14 0H30M14 0a14 14 0 1 1 -28 0a14 14 0 1 1 28 0M-7 0c2.5 -8 4.5 -8 7 0s4.5 8 7 0" }],
  // A seta aponta para o primeiro nó: é por ele que a corrente sai.
  I: [{ d: "M-30 0H-14M14 0H30M14 0a14 14 0 1 1 -28 0a14 14 0 1 1 28 0M8 0H-7M-2 -5L-7 0L-2 5" }],
  fio: [{ d: "M-30 0H30" }],
  chaveAberta: [{ d: "M-30 0H-12M12 0H30M-12 0L10 -13" }, { d: "M-14.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M9.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0", cheio: true }],
  chaveFechada: [{ d: "M-30 0H30" }, { d: "M-14.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M9.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0", cheio: true }],
  lampada: [{ d: "M-30 0H-14M14 0H30M14 0a14 14 0 1 1 -28 0a14 14 0 1 1 28 0M-9.9 -9.9L9.9 9.9M-9.9 9.9L9.9 -9.9" }],
  amperimetro: [{ d: "M-30 0H-14M14 0H30M14 0a14 14 0 1 1 -28 0a14 14 0 1 1 28 0M-5 6L0 -7L5 6M-3.2 1.8H3.2" }],
  voltimetro: [{ d: "M-30 0H-14M14 0H30M14 0a14 14 0 1 1 -28 0a14 14 0 1 1 28 0M-5 -6L0 7L5 -6" }],
  semFim: [{ d: "M0 0c-4 -7 -14 -7 -14 0s10 7 14 0s14 -7 14 0s-10 7 -14 0" }]
};

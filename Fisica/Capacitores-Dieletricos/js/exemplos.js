// Os exemplos de cada modo. O que não aparece aqui fica como no começo do modo.
const EXEMPLOS = (() => {
  const vidro = { ...ModoCapacitor.PYREX, t: 0.002, x: 1 };
  const LIVRE = 100 * Calculo.EPS0 * 0.02 / 0.002; // a carga que 100 V põem nas placas vazias
  const capacitor = "Capacitor";
  const { c, grupo, TRES } = ModoAssociacao;
  const escada = grupo("serie", 11, c(1, 2), grupo("paralelo", 10, c(2, 2), grupo("serie", 9, c(3, 2), grupo("paralelo", 8, c(4, 2), grupo("serie", 7, c(5, 2), c(6, 2))))));
  return [
    { nome: "Placas com vidro Pyrex", grupo: capacitor, modo: "capacitor", ficha: "material", selo: "kappa", estado: { material: vidro } },
    { nome: "O vidro, com a bateria desligada", grupo: capacitor, modo: "capacitor", selo: "kappa", estado: { material: vidro, fixo: "Q", Q: LIVRE } },
    { nome: "Material até 30%", grupo: capacitor, modo: "capacitor", selo: "forca", estado: { material: { ...vidro, x: 0.3 } } },
    { nome: "Fatia fina no meio", grupo: capacitor, modo: "capacitor", selo: "maxima", estado: { material: { ...vidro, t: 0.001 } } },
    { nome: "Cabo coaxial", grupo: capacitor, modo: "capacitor", selo: null, estado: { forma: "cilindro" } },
    { nome: "Duas esferas", grupo: capacitor, modo: "capacitor", selo: null, estado: { forma: "esfera" } },
    { nome: "Uma nuvem e o chão", grupo: capacitor, modo: "capacitor", selo: "maxima", estado: { A: 1e6, d: 1000, V: 1e8 } },
    { nome: "Perto da faísca", grupo: capacitor, modo: "capacitor", selo: "maxima", estado: { V: 5900 } },
    { nome: "Três em paralelo", grupo: "Associação", modo: "associacao", selo: "tensao", estado: { arvore: grupo("paralelo", 4, ...TRES), V: 12, proximo: 5 } },
    { nome: "Três em série", grupo: "Associação", modo: "associacao", selo: "menor", estado: { arvore: grupo("serie", 4, ...TRES), V: 12, proximo: 5 } },
    { nome: "Misto", grupo: "Associação", modo: "associacao", selo: null },
    { nome: "Escada de seis", grupo: "Associação", modo: "associacao", selo: null, estado: { arvore: escada, V: 12, proximo: 12 } },
    { nome: "Um cheio e um vazio", grupo: "Juntar cargas", modo: "juntar", selo: null },
    { nome: "Polos trocados", grupo: "Juntar cargas", modo: "juntar", selo: null, estado: { V2: 6, contrario: true } },
    { nome: "Dois iguais", grupo: "Juntar cargas", modo: "juntar", selo: "perda", estado: { C2: 10e-6 } }
  ];
})();

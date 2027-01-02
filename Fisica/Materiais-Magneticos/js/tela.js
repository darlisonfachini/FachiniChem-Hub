// Junta os modos na bancada.
Bancada.montar({
  chave: "fachinichem-materiais-magneticos",
  arquivo: "materiais-magneticos",
  modos: [["amostra", "Amostra", ModoAmostra], ["ions", "Íons", ModoIons], ["histerese", "Histerese", ModoHisterese], ["spins", "Spins e RMN", ModoSpins]],
  exemplos: EXEMPLOS
});

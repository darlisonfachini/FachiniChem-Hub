// Junta os modos na bancada.
Bancada.montar({
  chave: "fachinichem-maxwell-ondas",
  arquivo: "maxwell-ondas",
  modos: [["equacoes", "As quatro equações", ModoEquacoes], ["deslocamento", "Corrente de deslocamento", ModoDeslocamento], ["onda", "Onda", ModoOnda]],
  exemplos: EXEMPLOS
});

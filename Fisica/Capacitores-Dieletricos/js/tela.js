// Junta os modos na bancada.
Bancada.montar({
  chave: "fachinichem-capacitores-dieletricos",
  arquivo: "capacitores-dieletricos",
  modos: [["capacitor", "Capacitor", ModoCapacitor], ["associacao", "Associação", ModoAssociacao], ["juntar", "Juntar cargas", ModoJuntar]],
  exemplos: EXEMPLOS
});

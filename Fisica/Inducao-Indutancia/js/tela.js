// Junta os experimentos na bancada.
Bancada.montar({
  chave: "fachinichem-inducao-indutancia",
  arquivo: "inducao-indutancia",
  modos: [["ima", "Ímã e bobina", ModoIma], ["barra", "Barra em trilhos", ModoBarra], ["gerador", "Gerador", ModoGerador], ["fluxo", "Fluxo escrito", ModoFluxo], ["bobinas", "Duas bobinas", ModoBobinas], ["rmn", "Sinal de RMN", ModoRmn]],
  comBotoes: false,
  exemplos: EXEMPLOS
});

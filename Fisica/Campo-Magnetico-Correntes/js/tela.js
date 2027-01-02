// Junta os modos na bancada.
Bancada.montar({
  chave: "fachinichem-campo-magnetico-correntes",
  arquivo: "campo-magnetico-correntes",
  modos: [["campo", "Campo em 3D", ModoCampo], ["ampere", "Lei de Ampère", ModoAmpere], ["forca", "Força entre fios", ModoForca]],
  exemplos: EXEMPLOS,
  recomecar: "Apagar tudo"
});

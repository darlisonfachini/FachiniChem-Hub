// Prepara as três bibliotecas de química e as entrega juntas.
const Bibliotecas = (() => {
  // O .wasm do RDKit vem embutido em texto (rdkit-wasm.js), porque o navegador não deixa
  // uma página aberta com dois cliques ler outros arquivos.
  function instanciar(importacoes, aoTerminar) {
    const bytes = Uint8Array.from(atob(window.RDKIT_WASM), (letra) => letra.charCodeAt(0));
    WebAssembly.instantiate(bytes, importacoes).then(({ instance }) => aoTerminar(instance));
    return {};
  }

  let promessa;
  function carregar() {
    promessa ??= window.initRDKitModule({ instantiateWasm: instanciar }).then((RDKit) => {
      delete window.RDKIT_WASM; // 10 MB de texto que não servem mais
      return { RDKit, OCL: window.OCL, InChI: window.InChI };
    });
    return promessa;
  }

  return { carregar };
})();

// Abre um .zip no navegador, sem biblioteca.
const Zip = (() => {
  const LIMITE = 300 * 1024 * 1024; // por arquivo extraído

  async function expandir(bytes, tamanho) {
    const fluxo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    const saida = new Uint8Array(tamanho);
    let n = 0;
    const leitor = fluxo.getReader();
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      if (n + value.length > tamanho) throw new ErroDeLeitura("corrompido");
      saida.set(value, n);
      n += value.length;
    }
    if (n !== tamanho) throw new ErroDeLeitura("corrompido");
    return saida;
  }

  // {caminho: Uint8Array} dos arquivos em que serve(caminho) é verdadeiro.
  async function abrir(bytes, serve = () => true) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let fim = bytes.length - 22;
    while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
    if (fim < 0) throw new ErroDeLeitura("corrompido");
    const total = v.getUint16(fim + 10, true);
    let p = v.getUint32(fim + 16, true);
    const saida = {};
    try {
      for (let k = 0; k < total; k++) {
        if (v.getUint32(p, true) !== 0x02014b50) throw new ErroDeLeitura("corrompido");
        const metodo = v.getUint16(p + 10, true);
        const [curto, longo] = [v.getUint32(p + 20, true), v.getUint32(p + 24, true)];
        const [nNome, nExtra, nNota] = [28, 30, 32].map((d) => v.getUint16(p + d, true));
        const local = v.getUint32(p + 42, true);
        const nome = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nNome)).replaceAll("\\", "/");
        p += 46 + nNome + nExtra + nNota;
        if (nome.endsWith("/") || !serve(nome)) continue;
        if (longo > LIMITE || ![0, 8].includes(metodo)) throw new ErroDeLeitura("zip");
        const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
        const dados = bytes.subarray(inicio, inicio + curto);
        saida[nome] = metodo ? await expandir(dados, longo) : dados.slice();
      }
    } catch (erro) {
      if (erro instanceof ErroDeLeitura) throw erro;
      throw new ErroDeLeitura("corrompido");
    }
    return saida;
  }

  return { abrir };
})();

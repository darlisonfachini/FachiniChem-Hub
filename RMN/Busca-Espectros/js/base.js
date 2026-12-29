// Carrega e abre os arquivos de dados/. Cada coleção (NMRexp e nmrshiftdb2) tem um pacote de moléculas,
// um de ¹³C e um de ¹H, partidos em arquivos `<script>` porque a página aberta com dois cliques não pode
// usar fetch. O conteúdo é base64 de fluxos comprimidos; onde cada fluxo começa está em dados/indice.js.
const Base = (() => {
  const partes = new Map(); // "nmrexp-c" -> [texto, ...]
  const abertos = new Map(); // "nmrexp-c" -> promessa do pacote
  const POR_BLOCO = 4096; // moléculas em cada bloco de SMILES

  // Chamada por cada arquivo de dados.
  const parte = (pacote, k, texto) => (partes.get(pacote) ?? partes.set(pacote, []).get(pacote))[k] = texto;

  function bytesDe(base64) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(base64);
    const texto = atob(base64), bytes = new Uint8Array(texto.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = texto.charCodeAt(i);
    return bytes;
  }

  async function descomprimir(bytes) {
    const fluxo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(fluxo).arrayBuffer());
  }

  const carregarScript = (src) => new Promise((pronto, falhou) => {
    const s = Object.assign(document.createElement("script"), { src });
    s.onload = () => { s.remove(); pronto(); };
    s.onerror = () => { s.remove(); falhou(new Error(`Não consegui abrir ${src}.`)); };
    document.head.append(s);
  });

  // Uma função que devolve o conteúdo de cada fluxo do pacote. `carregar` troca a leitura nos testes.
  async function fluxosDe(pacote, aoAndar = () => {}, carregar = carregarScript) {
    const { arquivos, fluxos } = INDICE.pacotes[pacote];
    const pedacos = [];
    for (let k = 0; k < arquivos; k++) {
      await carregar(`dados/${pacote}-${k + 1}.js`);
      pedacos.push(bytesDe(partes.get(pacote)[k]));
      partes.get(pacote)[k] = null; // o texto não serve mais
      aoAndar(1);
    }
    const tudo = new Uint8Array(pedacos.reduce((n, p) => n + p.length, 0));
    let em = 0;
    for (const p of pedacos) {
      tudo.set(p, em);
      em += p.length;
    }
    return (nome) => {
      const [inicio, tamanho] = fluxos[nome];
      return descomprimir(tudo.subarray(inicio, inicio + tamanho));
    };
  }

  // Números sem sinal de 7 em 7 bits, os de baixo primeiro.
  function varints(bytes, quantos, usar) {
    let k = 0;
    for (let i = 0; i < quantos; i++) {
      let v = 0, desloca = 0, b;
      do {
        b = bytes[k++];
        v |= (b & 127) << desloca;
        desloca += 7;
      } while (b & 128);
      usar(v, i);
    }
  }

  // Os espectros de um núcleo: { n, inicio, sig, hs, total, molecula, artigo, solvente, primeiro }.
  // Os sinais do espectro e vão de inicio[e] a inicio[e+1]; os espectros da molécula m, de primeiro[m]
  // a primeiro[m+1].
  async function abrirEspectros(pacote, aoAndar, carregar) {
    const ler = await fluxosDe(pacote, aoAndar, carregar);
    const { espectros: n, sinais, topo } = INDICE.pacotes[pacote];
    const contagem = await ler("contagem");
    const primeiro = new Int32Array(contagem.length + 1), molecula = new Int32Array(n);
    for (let m = 0, e = 0; m < contagem.length; m++) {
      for (let k = 0; k < contagem[m]; k++) molecula[e++] = m;
      primeiro[m + 1] = e;
    }
    const tamanhos = await ler("tamanhos");
    const inicio = new Int32Array(n + 1);
    for (let e = 0; e < n; e++) inicio[e + 1] = inicio[e] + tamanhos[e];
    // O primeiro δ é contado a partir do topo da escala; os outros, a partir do anterior.
    const sig = new Int16Array(sinais);
    let e = 0, v = 0;
    varints(await ler("deltas"), sinais, (d, i) => {
      if (i === inicio[e]) {
        v = topo;
        e++;
      }
      sig[i] = v -= d;
    });
    const hs = INDICE.pacotes[pacote].fluxos.hs ? await ler("hs") : null;
    const total = new Uint16Array(n);
    for (let k = 0; k < n; k++) {
      if (!hs) total[k] = tamanhos[k];
      else for (let i = inicio[k]; i < inicio[k + 1]; i++) total[k] += hs[i];
    }
    const artigo = new Int32Array(n);
    let a = 0;
    // Diferença para o artigo do espectro anterior; o bit de baixo é o sinal.
    varints(await ler("artigos"), n, (d, i) => (artigo[i] = a += d & 1 ? -(d >> 1) - 1 : d >> 1));
    return { n, inicio, sig, hs, total, molecula, artigo, primeiro, tamanhos, solvente: await ler("solventes") };
  }

  // As moléculas ficam comprimidas; `smiles` abre só o bloco pedido.
  async function abrirMoleculas(pacote, aoAndar, carregar) {
    const ler = await fluxosDe(pacote, aoAndar, carregar);
    const texto = async (nome) => new TextDecoder().decode(await ler(nome)).split("\n");
    const formulas = await ler("formulas");
    const artigos = await texto("artigos");
    const blocos = new Map();
    return {
      formulas: new Uint16Array(formulas.buffer), artigos,
      async smiles(m) {
        const b = Math.floor(m / POR_BLOCO);
        if (!blocos.has(b)) blocos.set(b, texto(`smiles${b}`));
        return (await blocos.get(b))[m % POR_BLOCO];
      },
    };
  }

  // Abre uma vez só. Se falhar, a próxima busca tenta de novo.
  function abrir(colecao, tipo, aoAndar, carregar) {
    const pacote = `${colecao}-${tipo}`;
    if (!abertos.has(pacote)) {
      const promessa = (tipo === "m" ? abrirMoleculas : abrirEspectros)(pacote, aoAndar, carregar);
      promessa.catch(() => abertos.delete(pacote));
      abertos.set(pacote, promessa);
    }
    return abertos.get(pacote);
  }

  const aberto = (colecao, tipo) => abertos.has(`${colecao}-${tipo}`);
  const colecoes = () => Object.keys(INDICE.colecoes);

  return { parte, abrir, aberto, colecoes };
})();

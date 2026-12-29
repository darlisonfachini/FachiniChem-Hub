// Lê a imagem de uma molécula e devolve um SMILES. O leitor (js/bibliotecas/leitor-*, 47 MB)
// só é carregado na primeira imagem, e a imagem não sai do computador.
// A tabela de abreviações e o corte de margens são os medidos no estudo (docs/notas).
const Imagem = (() => {
  const PASTA = new URL("bibliotecas/", document.currentScript.src);
  const LADO = 384; // o modelo recebe 384×384
  const MEDIA = [0.485, 0.456, 0.406]; // normalização do ImageNet
  const DESVIO = [0.229, 0.224, 0.225];
  const INICIO = 0; // símbolos de começo e de fim da escrita
  const FIM = 2;
  const ESPECIAIS = 4; // [CLS], [PAD], [SEP] e [UNK] não entram no texto
  const MAX_SIMBOLOS = 256;

  const MENSAGENS = {
    imagem: "Não foi possível abrir esta imagem. Use PNG, JPG ou WebP.",
    generica:
      "A imagem tem um grupo genérico ou uma abreviação que o leitor não conhece, como R ou X. Desenhe a molécula no editor.",
    vazia: "Não encontrei um desenho nesta imagem.",
    carregar: "O leitor de imagem não carregou. Confira se a pasta js/bibliotecas está completa.",
  };

  class ErroDeImagem extends Error {
    constructor(motivo) {
      super(MENSAGENS[motivo]);
      this.motivo = motivo;
    }
  }

  // --- Carregar o leitor ---
  function inserir(nome) {
    return new Promise((pronto, falhar) => {
      const script = document.createElement("script");
      script.src = new URL(nome, PASTA).href;
      script.onload = pronto;
      script.onerror = () => falhar(new Error(`Não abriu ${nome}`));
      document.head.append(script);
    });
  }

  const bytes = (texto) => Uint8Array.from(atob(texto), (letra) => letra.charCodeAt(0));
  let leitor = null; // { olho, escrita, vocabulario }, depois de carregado
  let promessa;

  async function montar() {
    for (const nome of ["leitor-motor.js", "leitor-wasm.js", "leitor-modelo.js"]) await inserir(nome);
    ort.env.wasm.numThreads = 1; // mais núcleos exigiriam um servidor
    ort.env.wasm.wasmBinary = bytes(window.LEITOR_WASM);
    const { olho, escrita, vocabulario } = window.LEITOR_MODELO;
    leitor = {
      olho: await ort.InferenceSession.create(bytes(olho)),
      escrita: await ort.InferenceSession.create(bytes(escrita)),
      vocabulario,
    };
    delete window.LEITOR_WASM; // 47 MB de texto que não servem mais
    delete window.LEITOR_MODELO;
  }

  function preparar() {
    promessa ??= montar().catch((erro) => {
      console.error(erro);
      promessa = undefined; // a próxima chamada tenta de novo
      throw new ErroDeImagem("carregar");
    });
    return promessa;
  }

  const carregado = () => leitor !== null;

  // --- Pixels ---
  async function abrir(blob) {
    let imagem;
    try {
      imagem = await createImageBitmap(blob);
    } catch {
      throw new ErroDeImagem("imagem");
    }
    const tela = document.createElement("canvas");
    tela.width = imagem.width;
    tela.height = imagem.height;
    const pincel = tela.getContext("2d", { willReadFrequently: true });
    pincel.fillStyle = "#ffffff"; // o que é transparente vira papel branco
    pincel.fillRect(0, 0, tela.width, tela.height);
    pincel.drawImage(imagem, 0, 0);
    imagem.close();
    return pincel.getImageData(0, 0, tela.width, tela.height);
  }

  // Tons de cinza, como no OpenCV.
  function cinza({ data, width, height }) {
    const g = new Uint8Array(width * height);
    for (let i = 0; i < g.length; i++) {
      g[i] = (data[4 * i] * 4899 + data[4 * i + 1] * 9617 + data[4 * i + 2] * 1868 + 8192) >> 14;
    }
    return g;
  }

  // Reduz pela média da área que cada ponto novo cobre (INTER_AREA).
  function reduzir(g, w, h, novoW, novoH) {
    const cobertura = (antes, depois) =>
      Array.from({ length: depois }, (_, i) => {
        const [a, b] = [(i * antes) / depois, ((i + 1) * antes) / depois];
        const partes = [];
        for (let k = Math.floor(a); k < Math.min(Math.ceil(b), antes); k++) {
          partes.push([k, (Math.min(b, k + 1) - Math.max(a, k)) / (b - a)]);
        }
        return partes;
      });
    const colunas = cobertura(w, novoW);
    const linhas = cobertura(h, novoH);
    const saida = new Uint8Array(novoW * novoH);
    for (let y = 0; y < novoH; y++) {
      for (let x = 0; x < novoW; x++) {
        let soma = 0;
        for (const [j, pj] of linhas[y]) for (const [i, pi] of colunas[x]) soma += g[j * w + i] * pi * pj;
        saida[y * novoW + x] = Math.round(soma);
      }
    }
    return saida;
  }

  // Quanto cada ponto difere da média de uma janela k×k em volta dele. Fora da imagem, a
  // borda se repete. A soma acumulada dá a soma de qualquer janela em quatro contas.
  function diferencaDaMedia(g, w, h, k) {
    const r = k >> 1;
    const [largura, altura] = [w + 2 * r + 1, h + 2 * r + 1];
    const soma = new Float64Array(largura * altura);
    const limitar = (v, max) => Math.min(Math.max(v, 0), max);
    for (let y = 1; y < altura; y++) {
      const linha = limitar(y - 1 - r, h - 1) * w;
      let naLinha = 0;
      for (let x = 1; x < largura; x++) {
        naLinha += g[linha + limitar(x - 1 - r, w - 1)];
        soma[y * largura + x] = soma[(y - 1) * largura + x] + naLinha;
      }
    }
    const d = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [a, b] = [y * largura + x, (y + k) * largura + x];
        const media = (soma[b + k] - soma[b] - soma[a + k] + soma[a]) / (k * k);
        d[y * w + x] = Math.abs(g[y * w + x] - media);
      }
    }
    return d;
  }

  // Abertura 2×2, como no OpenCV: primeiro o mínimo, depois o máximo, do ponto com os
  // vizinhos de cima e da esquerda. Tira pontos soltos.
  function abrirPontos(marcas, w, h) {
    const passar = (de, junta) => {
      const para = new Uint8Array(de.length);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const [i, esquerda, cima] = [y * w + x, x ? 1 : 0, y ? w : 0];
          para[i] = junta(de[i], de[i - esquerda], de[i - cima], de[i - cima - esquerda]);
        }
      }
      return para;
    };
    return passar(passar(marcas, Math.min), Math.max);
  }

  // Onde está o desenho: [x0, y0, x1, y1], ou null se não há nada. A abertura tira a sujeira,
  // mas também apaga traços de um ponto de largura; `limpar` falso a dispensa.
  function caixa(pixels, limpar = true) {
    const escala = Math.min(1, 800 / Math.max(pixels.width, pixels.height));
    let [w, h, g] = [pixels.width, pixels.height, cinza(pixels)];
    if (escala < 1) {
      const [novoW, novoH] = [Math.max(1, Math.round(w * escala)), Math.max(1, Math.round(h * escala))];
      [w, h, g] = [novoW, novoH, reduzir(g, w, h, novoW, novoH)];
    }
    const d = diferencaDaMedia(g, w, h, Math.max(15, Math.floor(Math.max(w, h) / 8)) | 1);
    const limiar = Math.max(25, 0.35 * d.reduce((maior, v) => Math.max(maior, v), 0));
    let marcas = Uint8Array.from(d, (v) => (v > limiar ? 1 : 0));
    if (limpar) marcas = abrirPontos(marcas, w, h);
    let [x0, y0, x1, y1, pontos] = [w, h, 0, 0, 0];
    for (let i = 0; i < marcas.length; i++) {
      if (!marcas[i]) continue;
      const [x, y] = [i % w, Math.floor(i / w)];
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
      pontos++;
    }
    return pontos < 20 ? null : [x0, y0, x1, y1].map((v) => v / escala);
  }

  // Com muita margem (o desenho ocupa menos de 35% da área), só o desenho e uma folga.
  function recorte([x0, y0, x1, y1], { width, height }) {
    if ((x1 - x0) * (y1 - y0) >= 0.35 * width * height) return [0, 0, width, height];
    const folga = 0.08 * Math.max(x1 - x0, y1 - y0) + 4;
    return [
      Math.max(0, x0 - folga),
      Math.max(0, y0 - folga),
      Math.min(width, x1 + folga),
      Math.min(height, y1 + folga),
    ].map(Math.floor);
  }

  // Do recorte para os números do modelo: 384×384, bilinear sem antisserrilhado, como o
  // INTER_LINEAR do OpenCV, que o modelo usou no treino.
  function paraOModelo({ data, width }, [x0, y0, x1, y1]) {
    const [w, h] = [x1 - x0, y1 - y0];
    const vizinhos = (antes) =>
      Array.from({ length: LADO }, (_, i) => {
        const f = Math.max(0, ((i + 0.5) * antes) / LADO - 0.5);
        const a = Math.min(Math.floor(f), antes - 1);
        return [a, Math.min(a + 1, antes - 1), f - a];
      });
    const colunas = vizinhos(w);
    const linhas = vizinhos(h);
    const saida = new Float32Array(3 * LADO * LADO);
    for (let y = 0; y < LADO; y++) {
      const [c, b, ay] = linhas[y];
      for (let x = 0; x < LADO; x++) {
        const [e, d, ax] = colunas[x];
        for (let cor = 0; cor < 3; cor++) {
          const ponto = (i, j) => data[4 * ((y0 + j) * width + x0 + i) + cor];
          const v = Math.round(
            (ponto(e, c) * (1 - ax) + ponto(d, c) * ax) * (1 - ay) + (ponto(e, b) * (1 - ax) + ponto(d, b) * ax) * ay
          );
          saida[cor * LADO * LADO + y * LADO + x] = (v / 255 - MEDIA[cor]) / DESVIO[cor];
        }
      }
    }
    return saida;
  }

  // --- Modelo ---
  // O olho vê a imagem uma vez; a escrita escolhe o símbolo mais provável, um de cada vez.
  async function escrever(numeros) {
    const { olho, escrita, vocabulario } = leitor;
    const { h } = await olho.run({ x: new ort.Tensor("float32", numeros, [1, 3, LADO, LADO]) });
    const ids = [INICIO];
    let confianca = 1;
    while (ids.length < MAX_SIMBOLOS) {
      const entrada = new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]);
      const { data: notas } = (await escrita.run({ ids: entrada, h })).l;
      let melhor = 0;
      for (let i = 1; i < notas.length; i++) if (notas[i] > notas[melhor]) melhor = i;
      // softmax do escolhido
      confianca /= notas.reduce((soma, nota) => soma + Math.exp(nota - notas[melhor]), 0);
      if (melhor === FIM) break;
      ids.push(melhor);
    }
    if (ids.length === MAX_SIMBOLOS) confianca = 0; // parou antes do fim: pode faltar um pedaço
    const texto = ids.filter((id) => id >= ESPECIAIS).map((id) => vocabulario[id]).join("");
    return { texto, confianca };
  }

  // --- Abreviações ---
  // O modelo escreve "*" no lugar de um grupo abreviado e diz qual depois de <sep>. Cada
  // grupo abaixo começa pelo átomo que se liga ao resto; o anel %90 fecha dentro dele.
  const FENILA = "c%90(ccccc%90)";
  const ABREVIACOES = {};
  for (const [nomes, grupo] of [
    ["Me CH3 H3C", "C"],
    ["Et C2H5", "C(C)"],
    ["Pr nPr n-Pr", "C(CC)"],
    ["iPr i-Pr", "C(C)(C)"],
    ["Bu nBu n-Bu", "C(CCC)"],
    ["iBu", "C(C(C)C)"],
    ["tBu t-Bu", "C(C)(C)(C)"],
    ["Ph C6H5", FENILA],
    ["Bn", "C(c%90ccccc%90)"],
    ["Bz", "C(=O)(c%90ccccc%90)"],
    ["Ac", "C(=O)(C)"],
    ["CHO OHC", "C(=O)"],
    ["CN NC", "C(#N)"],
    ["CF3 F3C", "C(F)(F)(F)"],
    ["NO2 O2N", "[N+](=O)([O-])"],
    ["OMe MeO OCH3 H3CO", "O(C)"],
    ["OEt EtO", "O(CC)"],
    ["OPh", "O(c%90ccccc%90)"],
    ["OBn BnO", "O(Cc%90ccccc%90)"],
    ["OAc AcO", "O(C(C)=O)"],
    ["OCF3 F3CO", "O(C(F)(F)F)"],
    ["SMe", "S(C)"],
    ["NHMe", "N(C)"],
    ["NMe2 Me2N", "N(C)(C)"],
    ["NHAc AcHN", "N(C(C)=O)"],
    ["CO2H COOH HO2C HOOC", "C(=O)(O)"],
    ["CO2Me MeO2C COOMe", "C(=O)(OC)"],
    ["CO2Et EtO2C COOEt", "C(=O)(OCC)"],
    ["Boc", "C(=O)(OC(C)(C)C)"],
    ["NHBoc BocHN", "N(C(=O)OC(C)(C)C)"],
    ["Cbz", "C(=O)(OCc%90ccccc%90)"],
    ["Ts", "S(=O)(=O)(c%90ccc(C)cc%90)"],
    ["OTs TsO", "O(S(=O)(=O)c%90ccc(C)cc%90)"],
    ["Ms", "S(=O)(=O)(C)"],
    ["OMs MsO", "O(S(=O)(=O)C)"],
    ["Tf", "S(=O)(=O)(C(F)(F)F)"],
    ["OTf TfO", "O(S(=O)(=O)C(F)(F)F)"],
    ["TMS", "[Si](C)(C)(C)"],
    ["TBS", "[Si](C)(C)(C(C)(C)C)"],
    ["OTBS TBSO", "O([Si](C)(C)C(C)(C)C)"],
    ["NCO", "N(=C=O)"],
    ["SO2Me", "S(=O)(=O)(C)"],
    ["SO2CF3", "S(=O)(=O)(C(F)(F)F)"],
  ]) {
    for (const nome of nomes.split(" ")) ABREVIACOES[nome] = grupo;
  }

  const ROTULO = /<a>(\d+):([^<]*)<\/a>/g;
  const ATOMO = /\[[^\]]+\]|Br|Cl|[BCNOPSFIbcnops*]/g;

  // Do texto do modelo para um SMILES comum, ou null se sobra algo genérico ou desconhecido.
  // Os rótulos contam os átomos do SMILES a partir de zero.
  function abrirAbreviacoes(texto) {
    const [smiles, extra = ""] = texto.split("<sep>");
    if (extra.replace(ROTULO, "")) return null; // <r>, <c> e outras marcas
    const rotulos = new Map(Array.from(extra.matchAll(ROTULO), ([, atomo, nome]) => [Number(atomo), nome]));
    let atomo = -1;
    const aberto = smiles.replace(ATOMO, (simbolo) => {
      atomo += 1;
      const nome = rotulos.get(atomo);
      if (simbolo !== "*" || !Object.hasOwn(ABREVIACOES, nome)) return simbolo;
      rotulos.delete(atomo);
      return ABREVIACOES[nome];
    });
    // Sobrou "*", ou um rótulo que não era de um "*": na dúvida, recusa.
    return aberto.includes("*") || rotulos.size ? null : aberto;
  }

  // --- Da imagem ao SMILES ---
  async function ler(blob) {
    const pixels = await abrir(blob);
    const achada = caixa(pixels);
    // Uma imagem grande de traço fino pode sumir na abertura: ela segue inteira, sem corte.
    if (!achada && !caixa(pixels, false)) throw new ErroDeImagem("vazia");
    const tudo = [0, 0, pixels.width, pixels.height];
    const numeros = paraOModelo(pixels, achada ? recorte(achada, pixels) : tudo);
    await preparar();
    const { texto, confianca } = await escrever(numeros);
    const smiles = abrirAbreviacoes(texto);
    if (smiles === null) throw new ErroDeImagem("generica");
    return { smiles, confianca };
  }

  return { ler, preparar, carregado, abrirAbreviacoes, caixa, ErroDeImagem, ABREVIACOES };
})();

// Conta da rede treinada em treino/treinar.py, sem dependências.
const Rede = (() => {
  // Desfaz o base64 de int16 (menor byte primeiro) e aplica a escala da matriz.
  function ler({ escala, dados }) {
    const bytes = atob(dados);
    const saida = new Float32Array(bytes.length / 2);
    for (let i = 0; i < saida.length; i++) {
      const v = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8);
      saida[i] = ((v << 16) >> 16) * escala;
    }
    return saida;
  }

  const silu = (x) => x / (1 + Math.exp(-x));

  // As matrizes vêm na ordem gravada por treino/exportar.py, linha por linha.
  function abrir(REDE) {
    const { elementos, camadas, largura, pesos } = REDE;
    let k = 0;
    const proximo = () => ler(pesos[k++]);
    const atomo = [proximo(), proximo(), proximo(), proximo(), proximo()]; // z, nH, carga, aromatico, anel
    const passos = Array.from({ length: camadas }, () => {
      const ligacao = proximo().map((v) => 1 / (1 + Math.exp(-v)));
      return { ligacao, mw: proximo(), mb: proximo(), uw: proximo(), ub: proximo(), nw: proximo(), nb: proximo() };
    });
    const saida = { w0: proximo(), b0: proximo(), w1: proximo(), b1: proximo() };
    return { elementos, largura, atomo, passos, saida };
  }

  // y[j] += soma de W[j][i]·x[i], com x começando em `inicio` e usando as colunas a partir de `coluna`.
  function somarProduto(y, W, colunas, coluna, x, inicio, n) {
    for (let j = 0; j < y.length; j++) {
      const linha = j * colunas + coluna;
      let soma = 0;
      for (let i = 0; i < n; i++) soma += W[linha + i] * x[inicio + i];
      y[j] += soma;
    }
  }

  // Mesma LayerNorm do PyTorch, escrita em `destino`.
  function normalizar(h, inicio, L, peso, vies, destino) {
    let media = 0;
    for (let i = 0; i < L; i++) media += h[inicio + i];
    media /= L;
    let variancia = 0;
    for (let i = 0; i < L; i++) variancia += (h[inicio + i] - media) ** 2;
    const inverso = 1 / Math.sqrt(variancia / L + 1e-5);
    for (let i = 0; i < L; i++) destino[i] = (h[inicio + i] - media) * inverso * peso[i] + vies[i];
  }

  // Átomos a até 3 ligações de um elemento que o treino não separou.
  function marcarRaros(elementos, atomos, ligacoes) {
    const raro = atomos.map(([z]) => !elementos.includes(z));
    for (let passo = 0; passo < 3; passo++) {
      const antes = [...raro];
      for (const [a, b] of ligacoes) {
        if (antes[a]) raro[b] = true;
        if (antes[b]) raro[a] = true;
      }
    }
    return raro;
  }

  // Um { delta, desvio, raro } por átomo de `grafo.atomos`.
  function prever(modelo, { atomos, ligacoes }) {
    const { elementos, largura: L, passos, saida } = modelo;
    let h = new Float32Array(atomos.length * L);
    atomos.forEach(([z, nH, carga, aromatico, anel], a) => {
      // Os mesmos cortes de treino/treinar.py; índice 0 é "outro" elemento.
      const linhas = [elementos.indexOf(z) + 1, Math.min(nH, 4), Math.max(-2, Math.min(2, carga)) + 2, aromatico, anel];
      linhas.forEach((linha, k) => {
        for (let i = 0; i < L; i++) h[a * L + i] += modelo.atomo[k][linha * L + i];
      });
    });
    const arestas = ligacoes.flatMap(([a, b, tipo, emAnel]) => [[a, b, tipo + 5 * emAnel], [b, a, tipo + 5 * emAnel]]);

    const mensagem = new Float64Array(L);
    const entrada = new Float32Array(2 * L); // [norma(h), soma]
    for (const { ligacao, mw, mb, uw, ub, nw, nb } of passos) {
      // M·[h_origem, h_destino] é uma metade por átomo somada à outra: cada metade se calcula uma vez só.
      const deOrigem = new Float64Array(atomos.length * L);
      const deDestino = new Float64Array(atomos.length * L);
      for (let a = 0; a < atomos.length; a++) {
        somarProduto(deOrigem.subarray(a * L, (a + 1) * L), mw, 2 * L, 0, h, a * L, L);
        somarProduto(deDestino.subarray(a * L, (a + 1) * L), mw, 2 * L, L, h, a * L, L);
      }
      const soma = new Float32Array(atomos.length * L);
      for (const [origem, destino, tipo] of arestas) {
        for (let i = 0; i < L; i++) {
          soma[destino * L + i] += silu(deOrigem[origem * L + i] + deDestino[destino * L + i] + mb[i]) * ligacao[tipo * L + i];
        }
      }
      const novo = new Float32Array(h.length);
      for (let a = 0; a < atomos.length; a++) {
        normalizar(h, a * L, L, nw, nb, entrada);
        entrada.set(soma.subarray(a * L, (a + 1) * L), L);
        mensagem.set(ub);
        somarProduto(mensagem, uw, 2 * L, 0, entrada, 0, 2 * L);
        for (let i = 0; i < L; i++) novo[a * L + i] = h[a * L + i] + silu(mensagem[i]);
      }
      h = novo;
    }

    const raro = marcarRaros(elementos, atomos, ligacoes);
    return atomos.map((_, a) => {
      const meio = Float64Array.from(saida.b0);
      somarProduto(meio, saida.w0, L, 0, h, a * L, L);
      const fim = Float64Array.from(saida.b1);
      somarProduto(fim, saida.w1, L, 0, meio.map(silu), 0, L);
      return { delta: 50 * fim[0] + 100, desvio: Math.exp(Math.max(-3, Math.min(4, fim[1]))), raro: raro[a] };
    });
  }

  return { abrir, prever };
})();

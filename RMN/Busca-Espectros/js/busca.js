// Procura nas coleções os espectros mais parecidos com os da pessoa. Sem tela.
const Busca = (() => {
  const GUARDADOS = 400; // moléculas que passam da primeira peneira, por coleção e por núcleo
  const RESULTADOS = 60;
  const FALTA_NUCLEO = 0.05; // soma na nota de quem só tem um dos dois núcleos pedidos
  const FATIA = 2000; // espectros entre duas olhadas no relógio
  const OUTRO = { c: "h", h: "c" };

  // Percorre todos os espectros do núcleo e devolve as melhores moléculas, [{ m, nota, e }], da melhor
  // para a pior. É um gerador: para a cada fatia, para a página não travar.
  function* peneirar(dados, consulta, passa) {
    const { n, inicio, sig, hs, total, molecula } = dados;
    const usarH = consulta.comIntegral;
    let melhores = [], corte = 1;
    let ultimo = null; // fica o melhor espectro de cada molécula, e os da mesma são vizinhos
    const apertar = () => {
      melhores.sort((x, y) => x.nota - y.nota || x.e - y.e);
      if (melhores.length > GUARDADOS) {
        melhores.length = GUARDADOS;
        corte = melhores.at(-1).nota;
      }
    };
    for (let e = 0; e < n; e++) {
      if (e % FATIA === 0) yield e / n;
      const m = molecula[e];
      if (passa && !passa(m)) continue;
      const nota = Comparacao.nota(consulta, sig, inicio[e], inicio[e + 1], usarH ? hs : null, usarH ? total[e] : inicio[e + 1] - inicio[e], corte);
      if (nota >= corte) continue;
      if (ultimo?.m === m) {
        if (nota < ultimo.nota) Object.assign(ultimo, { nota, e });
        continue;
      }
      // Só aperta quando a molécula muda: antes, a atual poderia sair e voltar melhor.
      if (melhores.length >= 4 * GUARDADOS) apertar();
      ultimo = { m, nota, e };
      melhores.push(ultimo);
    }
    apertar();
    return melhores;
  }

  // O melhor espectro da molécula m naquele núcleo, ou null.
  function melhorDe(dados, consulta, m) {
    const { primeiro, inicio, sig, hs, total } = dados;
    const usarH = consulta.comIntegral;
    let melhor = null;
    for (let e = primeiro[m]; e < primeiro[m + 1]; e++) {
      const nota = Comparacao.nota(consulta, sig, inicio[e], inicio[e + 1], usarH ? hs : null, usarH ? total[e] : inicio[e + 1] - inicio[e], 1);
      if (!melhor || nota < melhor.nota) melhor = { nota, e };
    }
    return melhor;
  }

  // Junta os núcleos: a nota da molécula é a média das notas dos núcleos pedidos.
  function juntar(porNucleo, dados, consultas) {
    const nucleos = Object.keys(consultas);
    const moleculas = new Map();
    for (const n of nucleos) {
      for (const { m, nota, e } of porNucleo[n]) (moleculas.get(m) ?? moleculas.set(m, {}).get(m))[n] = { nota, e };
    }
    return [...moleculas].map(([m, achado]) => {
      if (nucleos.length === 2) {
        for (const n of nucleos) {
          const outro = achado[n] ? null : melhorDe(dados[n], consultas[n], m);
          if (outro) achado[n] = outro;
        }
      }
      const notas = nucleos.filter((n) => achado[n]).map((n) => achado[n].nota);
      const media = notas.reduce((a, b) => a + b, 0) / notas.length;
      return { m, nota: media + (notas.length < nucleos.length ? FALTA_NUCLEO : 0), ...achado };
    }).sort((x, y) => x.nota - y.nota || x.m - y.m);
  }

  // `sinais`: { c: [...] | null, h: [...] | null }, da Leitura. `formula`: já em ordem de Hill, ou null.
  // `esperar(fração)` devolve a vez ao navegador e responde false para cancelar.
  // Devolve { resultados: [{ colecao, m, nota, c, h }], moleculas } ou null, se cancelada.
  async function procurar({ sinais, formula = null, esperar = async () => true, aoCarregar, carregar }) {
    const nucleos = ["c", "h"].filter((n) => sinais[n]?.length);
    const consultas = Object.fromEntries(nucleos.map((n) => [n, Comparacao.preparar(sinais[n], n)]));
    const colecoes = [];
    for (const colecao of Base.colecoes()) {
      const dados = {};
      for (const n of nucleos) dados[n] = await Base.abrir(colecao, n, aoCarregar, carregar);
      colecoes.push({ colecao, dados, moleculas: await Base.abrir(colecao, "m", aoCarregar, carregar) });
      if (!(await esperar(0))) return null;
    }
    const total = colecoes.reduce((s, { dados }) => s + nucleos.reduce((t, n) => t + dados[n].n, 0), 0);
    const resultados = [];
    let feitos = 0;
    for (const { colecao, dados, moleculas } of colecoes) {
      const alvo = formula && Formula.resumo(formula);
      const passa = formula ? (m) => moleculas.formulas[m] === alvo : null;
      const porNucleo = {};
      for (const n of nucleos) {
        const passos = peneirar(dados[n], consultas[n], passa);
        let passo;
        while (!(passo = passos.next()).done) {
          if (!(await esperar((feitos + passo.value * dados[n].n) / total))) return null;
        }
        porNucleo[n] = passo.value;
        feitos += dados[n].n;
      }
      for (const r of juntar(porNucleo, dados, consultas).slice(0, RESULTADOS)) resultados.push({ colecao, ...r });
    }
    resultados.sort((x, y) => x.nota - y.nota);
    return { resultados: resultados.slice(0, RESULTADOS), consultas };
  }

  // O espectro e da coleção, pronto para mostrar: { sinais: [{ d, nH }], artigo, solvente }.
  async function espectro(colecao, nucleo, e) {
    const { inicio, sig, hs, artigo, solvente } = await Base.abrir(colecao, nucleo);
    const { artigos } = await Base.abrir(colecao, "m");
    const sinais = [];
    for (let i = inicio[e]; i < inicio[e + 1]; i++) sinais.push({ v: sig[i], d: sig[i] / Comparacao.ESCALA[nucleo], ...(hs ? { nH: hs[i] } : {}) });
    return { sinais, artigo: artigos[artigo[e]], solvente: INDICE.solventes[solvente[e]] };
  }

  // Os artigos que têm espectros da molécula, nos núcleos pedidos.
  async function artigosDe(colecao, m, nucleos) {
    const { artigos } = await Base.abrir(colecao, "m");
    const vistos = new Set();
    for (const n of nucleos) {
      const { primeiro, artigo } = await Base.abrir(colecao, n);
      for (let e = primeiro[m]; e < primeiro[m + 1]; e++) vistos.add(artigos[artigo[e]]);
    }
    return [...vistos];
  }

  return { procurar, espectro, artigosDe, OUTRO };
})();

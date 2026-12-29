// Carbonos da base com a mesma vizinhança: a evidência mostrada ao lado da previsão.
const Vizinhanca = (() => {
  const MENOR_RAIO = 2; // abaixo disso, "parecido" não quer dizer nada
  const MINIMO = 3; // carbonos para uma vizinhança entrar na tabela
  const MOLECULAS = 2; // moléculas distintas: uma só, simétrica, não é evidência

  function quantil(ordenada, q) {
    const k = (ordenada.length - 1) * q;
    const baixo = Math.floor(k);
    return ordenada[baixo] + ((ordenada[baixo + 1] ?? ordenada[baixo]) - ordenada[baixo]) * (k - baixo);
  }

  // `carbonos`: [{ chaves, delta, codigo }], com as chaves de Ambiente.chaves e o código da molécula. Uma linha por vizinhança:
  // chave, mediana, percentis 10 e 90 (em décimos de ppm), número de carbonos e de moléculas.
  function montar(carbonos) {
    const raios = [];
    for (let raio = MENOR_RAIO; raio < carbonos[0].chaves.length; raio++) {
      const porChave = new Map();
      for (const { chaves, delta, codigo } of carbonos) {
        if (!porChave.has(chaves[raio])) porChave.set(chaves[raio], { deltas: [], codigos: new Set() });
        porChave.get(chaves[raio]).deltas.push(delta);
        porChave.get(chaves[raio]).codigos.add(codigo);
      }
      const linhas = [];
      for (const [chave, { deltas, codigos }] of porChave) {
        if (deltas.length < MINIMO || codigos.size < MOLECULAS) continue;
        deltas.sort((a, b) => a - b);
        linhas.push([chave, ...[0.5, 0.1, 0.9].map((q) => Math.round(quantil(deltas, q) * 10)), deltas.length, codigos.size].join(" "));
      }
      raios.push(linhas.sort().join("\n"));
    }
    return { raios };
  }

  // Um mapa por raio. A linha só é desfeita quando alguém a procura, para a página abrir depressa.
  function abrir({ raios }) {
    return raios.map((texto) => new Map(texto.split("\n").map((linha) => [linha.slice(0, linha.indexOf(" ")), linha])));
  }

  // Devolve { n, moleculas, mediana, faixa: [p10, p90], raio } do maior raio que existe, ou null.
  function procurar(chaves, tabela) {
    for (let raio = chaves.length - 1; raio >= MENOR_RAIO; raio--) {
      const linha = tabela[raio - MENOR_RAIO].get(chaves[raio]);
      if (!linha) continue;
      const [mediana, baixo, alto, n, moleculas] = linha.split(" ").slice(1).map(Number);
      return { n, moleculas, mediana: mediana / 10, faixa: [baixo / 10, alto / 10], raio };
    }
    return null;
  }

  return { montar, abrir, procurar };
})();

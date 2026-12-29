// Procura o δ de um átomo na tabela, do ambiente mais parecido para o mais genérico.
const Deslocamento = (() => {
  // Abre a tabela de dados/deslocamentos.js: um mapa por raio.
  function abrir({ raios }) {
    return raios.map((texto) => new Map(texto.split("\n").map((linha) => {
      const [chave, delta, baixo, alto, n] = linha.split(" ");
      return [chave, { delta: delta / 100, faixa: [baixo / 100, alto / 100], n: Number(n) }];
    })));
  }

  const POUCOS = 8; // com menos exemplos, uma faixa estreita pode ser acaso

  // O H de O, N e S muda com o solvente, a concentração e a água, então a confiança é sempre baixa.
  function confiancaDe({ faixa: [baixo, alto], n }, raio, z) {
    const largura = alto - baixo;
    if (z !== 6 || raio < 2 || largura >= 1) return "baixa";
    return largura < 0.5 && n >= POUCOS ? "boa" : "média";
  }

  // Devolve { delta, faixa, n, raio, confianca }, ou null se o átomo não se parece com nenhum.
  function procurar(chaves, tabela, z) {
    for (let raio = chaves.length - 1; raio >= 0; raio--) {
      const achado = tabela[raio].get(chaves[raio]);
      if (achado) return { ...achado, raio, confianca: confiancaDe(achado, raio, z) };
    }
    return null;
  }

  return { abrir, procurar };
})();

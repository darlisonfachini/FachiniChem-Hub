// Do caminho exato às bolhas do rastro: lugares a intervalos de tempo iguais.
const Bolhas = (() => {
  // Quantas bolhas cabem sem uma encostar na outra, na média, até o teto. A câmara mede 4 no lado maior.
  function quantasCabem(caminho, teto) {
    const pontos = Array.from({ length: 241 }, (_, k) => caminho.em(caminho.total * k / 240).r);
    let comprido = 0;
    for (let k = 1; k < pontos.length; k++) comprido += Math.hypot(...pontos[k].map((valor, i) => valor - pontos[k - 1][i]));
    const lado = Math.max(...[0, 1, 2].map(i => Math.max(...pontos.map(p => p[i])) - Math.min(...pontos.map(p => p[i]))));
    return lado ? Math.min(teto, 3.4 * comprido / lado / 0.105) : 2;
  }
  // No máximo 600 bolhas. A última fica no fim do caminho.
  function de(caminho, teto = 600, ate = caminho.total) {
    const n = Math.min(600, Math.max(2, Math.round(quantasCabem(caminho, teto))));
    const tempos = Array.from({ length: n }, (_, k) => ate * k / (n - 1));
    return { tempos, pontos: tempos.map(t => caminho.em(t).r) };
  }
  // O caminho inteiro em linha, com muitos pontos por trecho.
  function linha(caminho, porTrecho = 40) {
    const [tempos, pontos] = [[], []];
    caminho.trechos.forEach(({ mov, dura }, n) => {
      for (let k = 0; k < porTrecho; k++) {
        tempos.push(caminho.comecos[n] + dura * k / porTrecho);
        pontos.push(Lorentz.em(mov, dura * k / porTrecho).r);
      }
    });
    tempos.push(caminho.total);
    pontos.push(caminho.em(caminho.total).r);
    return { tempos, pontos, linha: true };
  }
  return { de, linha };
})();

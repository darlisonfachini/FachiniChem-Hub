// A caneta da histerese: guarda onde estão H e os domínios, anda sozinha nos filmes e deixa um traço de luz.
const Caneta = (() => {
  const { abs, max, min, sign, ceil, exp } = Math;
  const VIDA = 9; // segundos para o traço cair a um terço
  const MAIOR = 6000;

  function criar() {
    let dados = null;
    let H = 0;
    let estado = Dominios.desmagnetizado();
    let traco = []; // { h, estado médio, nasceu }: h em unidades de H_c
    let relogio = 0;
    let filme = null; // { pernas: [h], n, de, passou, tempo por unidade, aoFim }
    const ponto = () => ({ H, media: Dominios.media(estado), nasceu: relogio });
    // Anda em linha reta até o alvo, em passos curtos, para o traço seguir a curva.
    function ir(alvo) {
      const passos = max(1, ceil(abs(alvo - H) / (0.05 * dados.Hc)));
      const de = H;
      for (let k = 1; k <= passos; k++) {
        H = k === passos ? alvo : de + (alvo - de) * k / passos;
        ({ estado } = Dominios.levar(estado, H, dados));
        traco.push(ponto());
      }
      if (traco.length > MAIOR) traco = traco.slice(-MAIOR);
    }
    function por(novo) {
      ({ dados, H, estado } = novo);
      filme = null;
      traco = [ponto()];
    }
    // pernas: os extremos, em unidades de H_c. duracao: segundos do filme todo.
    function filmar(pernas, duracao, aoFim) {
      const alvos = pernas.map(h => h * dados.Hc);
      if (Ciclo.parado()) {
        filme = null;
        for (const alvo of alvos) ir(alvo);
        return aoFim();
      }
      let total = 0;
      let antes = H;
      const tempos = alvos.map(alvo => {
        const quanto = abs(alvo - antes) / dados.Hc + 0.15;
        antes = alvo;
        total += quanto;
        return quanto;
      });
      filme = { alvos, tempos: tempos.map(quanto => quanto * duracao / total), n: 0, de: H, passou: 0, aoFim };
      return undefined;
    }
    // Um quadro. Devolve true enquanto a caneta anda ou o traço se apaga.
    function andar(dt) {
      if (!Ciclo.parado()) relogio += dt;
      if (filme) {
        filme.passou += dt;
        while (filme && filme.passou >= filme.tempos[filme.n]) {
          ir(filme.alvos[filme.n]); // sempre passa pelo extremo
          filme.passou -= filme.tempos[filme.n];
          filme.de = H;
          filme.n++;
          if (filme.n >= filme.alvos.length) {
            const { aoFim } = filme;
            filme = null;
            aoFim();
          }
        }
        if (filme) ir(filme.de + (filme.alvos[filme.n] - filme.de) * Ciclo.suave(filme.passou / filme.tempos[filme.n]));
        return true;
      }
      return !Ciclo.parado() && traco.length > 1 && relogio - traco.at(-1).nasceu < 4 * VIDA;
    }
    // Com as animações desligadas, o traço fica como está.
    const luz = ({ nasceu }) => (Ciclo.parado() ? 0.9 : exp(-(relogio - nasceu) / VIDA));
    function pintar(g, naTela) {
      for (let k = 0; k < traco.length - 1; k += 10) {
        const parte = traco.slice(k, k + 11);
        const forca = luz(parte[0]);
        if (forca < 0.03) continue;
        g.globalAlpha = min(1, forca * 1.3);
        Desenho.traco(g, parte.map(naTela), Desenho.LARANJA, 3.6);
        g.globalAlpha = 1;
      }
    }
    return {
      por, ir, filmar, andar, pintar,
      parar() { filme = null; },
      // Outros números para o mesmo material: a caneta fica no mesmo lugar da curva.
      escalar(novos) {
        const razao = novos.Hc / dados.Hc;
        H *= razao;
        traco = traco.map(cada => ({ ...cada, H: cada.H * razao }));
        dados = novos;
      },
      get filmando() { return filme !== null; },
      get H() { return H; },
      get estado() { return estado; },
      get lado() { return sign(H); }
    };
  }
  return { criar };
})();

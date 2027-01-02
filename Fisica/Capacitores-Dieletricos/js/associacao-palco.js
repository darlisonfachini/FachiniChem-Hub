// O palco da associação: o circuito em cima e os tanques embaixo. Só desenha e diz onde cada parte está.
const PalcoAssociacao = (() => {
  const D = Desenho;
  const P = Pecas;
  const { u, limita } = Comum;
  const { max, min } = Math;
  const BAIXOS = "₀₁₂₃₄₅₆₇₈₉";
  const nome = id => (id[0] === "j" ? "C" : `C${id.slice(1).replace(/\d/g, n => BAIXOS[n])}`);

  // O tamanho de cada ramo, em células: em série os vizinhos ficam lado a lado; em paralelo, um sobre o outro.
  function tamanho(no) {
    if (no.tipo === "C") return [1, 1];
    const filhos = no.filhos.map(tamanho);
    const soma = eixo => filhos.reduce((total, filho) => total + filho[eixo], 0);
    const maior = eixo => max(...filhos.map(filho => filho[eixo]));
    return no.tipo === "serie" ? [soma(0), maior(1)] : [maior(0) + 0.5, soma(1)];
  }
  // Devolve { fios, pecas: [{ id, C, x, y, x0, x1 }], grupos: [{ id, x0, y0, x1, y1 }] }.
  function rede(no, x0, x1, y, ux, uy, saida = { fios: [], pecas: [], grupos: [] }) {
    if (no.tipo === "C") {
      const x = (x0 + x1) / 2;
      saida.fios.push([[x0, y], [x - 5, y]], [[x + 5, y], [x1, y]]);
      saida.pecas.push({ ...no, x, y, x0, x1 });
      return saida;
    }
    const [largo, alto] = tamanho(no);
    const quadro = { id: no.id, tipo: no.tipo, x0, x1, y0: y - alto * uy / 2, y1: y + alto * uy / 2 };
    saida.grupos.push(quadro);
    if (no.tipo === "serie") {
      let x = x0;
      for (const filho of no.filhos) {
        const parte = (x1 - x0) * tamanho(filho)[0] / largo;
        rede(filho, x, x + parte, y, ux, uy, saida);
        x += parte;
      }
      return saida;
    }
    const [a, b] = [x0 + 0.2 * ux, x1 - 0.2 * ux];
    let topo = quadro.y0;
    const alturas = no.filhos.map(filho => {
      const parte = tamanho(filho)[1] * uy;
      topo += parte;
      return topo - parte / 2;
    });
    no.filhos.forEach((filho, n) => rede(filho, a, b, alturas[n], ux, uy, saida));
    saida.fios.push([[x0, y], [a, y]], [[b, y], [x1, y]], [[a, alturas[0]], [a, alturas.at(-1)]], [[b, alturas[0]], [b, alturas.at(-1)]]);
    return saida;
  }
  function circuito(espaco, arvore, estreito) {
    const alto = espaco.h * 0.46;
    const esquerda = espaco.x + (estreito ? 56 : 70);
    const direita = espaco.x + espaco.w - (estreito ? 12 : 40);
    const [largo, linhas] = tamanho(arvore);
    const folga = 24;
    const ux = min(150, (direita - esquerda - 2 * folga) / largo);
    const uy = min(84, (alto - 34) / linhas);
    const meio = (esquerda + direita) / 2;
    const metade = largo * ux / 2;
    const y = espaco.y + 6 + linhas * uy / 2;
    const fundo = espaco.y + 6 + linhas * uy + 26;
    const feito = rede(arvore, meio - metade, meio + metade, y, ux, uy);
    const bateria = [max(esquerda, meio - metade - 70), max((y + fundo) / 2, y + 22)];
    const fim = max(fundo, bateria[1] + 24);
    feito.fios.push([[meio - metade, y], [bateria[0], y], [bateria[0], bateria[1] - 10]], [[bateria[0], bateria[1] + 10], [bateria[0], fim], [meio + metade + folga, fim], [meio + metade + folga, y], [meio + metade, y]]);
    return { ...feito, ux, uy, bateria, fundo: fim };
  }

  // Os tanques: largura C, altura V. Em paralelo as larguras somam; em série, as alturas.
  const larguraDe = no => (no.tipo === "C" ? no.C : no.tipo === "paralelo" ? no.filhos.reduce((soma, filho) => soma + larguraDe(filho), 0) : max(...no.filhos.map(larguraDe)));
  function tanques(espaco, arvore, topo) {
    const base = espaco.y + espaco.h - 44;
    const alto = max(60, base - topo - 26);
    const largo = min(espaco.w - 120, 560);
    const total = larguraDe(arvore);
    const mapa = Calculo.distribuir(arvore, 1);
    const saida = new Map();
    (function por(no, x, y) { // x: esquerda; y: base
      if (no.tipo === "C") {
        const h = mapa.get(no.id).V * alto;
        saida.set(no.id, { id: no.id, x, y: y - h, w: max(3, no.C / total * largo), h });
        return;
      }
      const w = larguraDe(no) / total * largo;
      // Em série, o primeiro está ligado ao + da bateria: fica no alto.
      for (const filho of no.tipo === "serie" ? [...no.filhos].reverse() : no.filhos) {
        if (no.tipo === "paralelo") {
          por(filho, x, y);
          x += larguraDe(filho) / total * largo;
        } else {
          por(filho, x + (w - larguraDe(filho) / total * largo) / 2, y);
          y -= mapa.get(filho.id).V * alto;
        }
      }
    })(arvore, espaco.x + espaco.w / 2 - largo / 2 + 20, base);
    return { tanques: saida, base, alto, x: espaco.x + espaco.w / 2 - largo / 2 + 20, largo };
  }

  function desenharCircuito(g, c, q, alfa = 1) {
    P.comAlfa(g, alfa, () => {
      for (const grupo of c.grupos) if (grupo.id === q.escolhida || q.acesos.has(grupo.id)) {
        g.fillStyle = "rgb(255 155 113 / .1)";
        g.beginPath();
        g.roundRect(grupo.x0 + 2, grupo.y0 + 2, grupo.x1 - grupo.x0 - 4, grupo.y1 - grupo.y0 - 4, 10);
        g.fill();
      }
      for (const fio of c.fios) D.traco(g, fio, D.SUAVE, 2.2);
      const [bx, by] = c.bateria;
      P.bateria(g, bx, by, q.sobre === "bateria" || q.escolhida === "bateria");
      D.letra(g, u(q.V, "V", 3), bx - 22, by, { lado: "right", tamanho: q.estreito ? 11 : 14, peso: 600 });
      const alta = limita(c.uy * 0.26, 7, 15);
      for (const peca of c.pecas) {
        const cor = peca.id === q.escolhida || peca.id === q.sobre || q.acesos.has(peca.id) ? D.LARANJA : D.BRANCO;
        D.traco(g, [[peca.x - 5, peca.y - alta], [peca.x - 5, peca.y + alta]], cor, 3);
        D.traco(g, [[peca.x + 5, peca.y - alta], [peca.x + 5, peca.y + alta]], cor, 3);
        const valor = u(peca.C, "F", 3);
        const letra = { cor, tamanho: q.estreito ? 11 : 13 };
        if (c.uy < 56) D.letra(g, peca.x1 - peca.x0 > 92 ? `${nome(peca.id)} ${valor}` : nome(peca.id), peca.x + 11, peca.y - 8, { ...letra, lado: "left", tamanho: 11 });
        else if (peca.x1 - peca.x0 > 82) D.letra(g, `${nome(peca.id)} = ${valor}`, peca.x, peca.y - alta - 12, letra);
        else {
          D.letra(g, nome(peca.id), peca.x, peca.y - alta - 11, letra);
          if (peca.x1 - peca.x0 > 46) D.letra(g, valor, peca.x, peca.y + alta + 12, { ...letra, tamanho: 10.5 });
        }
      }
    });
  }
  function desenharTanque(g, lugar, no, valores, q) {
    const { x, y, w, h } = lugar;
    const aceso = no.id === q.escolhida || no.id === q.sobre || q.acesos.has(no.id);
    if (q.V > 0) {
      g.fillStyle = aceso ? "rgb(255 155 113 / .62)" : "rgb(255 155 113 / .4)";
      g.fillRect(x, y, w, h);
      D.traco(g, [[x, y], [x + w, y]], D.LARANJA, 2.4);
    }
    D.traco(g, [[x, y], [x, y + h], [x + w, y + h], [x + w, y]], D.SUAVE, 2.2);
    const linhas = [];
    if (w > 26 && h > 16) linhas.push(nome(no.id));
    if (valores && w > 62) {
      if (q.selo !== "carga" && h > 34) linhas.push(u(valores.V, "V", 3));
      if ((q.selo === "carga" || q.selo === null) && h > (linhas.length > 1 ? 52 : 34)) linhas.push(u(valores.Q, "C", 3));
    }
    linhas.forEach((texto, n) => D.letra(g, texto, x + w / 2, y + h / 2 + (n - (linhas.length - 1) / 2) * 17, { tamanho: n ? 13 : 14, peso: n ? 500 : 600 }));
  }
  // A régua ao lado, com a tensão toda.
  function regua(g, t, q) {
    const x = t.x - 22;
    D.traco(g, [[x + 5, t.base - t.alto], [x, t.base - t.alto], [x, t.base], [x + 5, t.base]], D.SUAVE, 1.4);
    D.letra(g, u(q.V, "V", 3), x - 8, t.base - t.alto / 2, { cor: D.SUAVE, lado: "right", tamanho: 12 });
    D.letra(g, q.estreito ? "largura: C   altura: V" : "largura: C   altura: V   água: Q", t.x + t.largo / 2, t.base + 17, { cor: D.SUAVE, tamanho: 12 });
  }
  return { nome, circuito, tanques, desenharCircuito, desenharTanque, regua };
})();

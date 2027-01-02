// Do desenho para a rede: quais pontos da grade são o mesmo nó, o que está errado e que componente liga o quê.
// Uma peça: { id, tipo, x1, y1, x2, y2, s, valor... }, em quadrados da grade. A primeira ponta é o polo positivo das fontes.
const Ligacoes = (() => {
  const NOS = 40;
  const PECAS = 80;
  const chave = (x, y) => `${x},${y}`;

  // (x, y) está no traço da peça, sem ser uma das pontas?
  function noMeio(peca, x, y) {
    const [dx, dy] = [peca.x2 - peca.x1, peca.y2 - peca.y1];
    const [ax, ay] = [x - peca.x1, y - peca.y1];
    if (Math.abs(dx * ay - dy * ax) > 1e-9) return false;
    const parte = (ax * dx + ay * dy) / (dx * dx + dy * dy);
    return parte > 1e-9 && parte < 1 - 1e-9;
  }

  const NOMES = { R: "resistor", C: "capacitor", L: "indutor", V: "bateria", CA: "fonte alternada", I: "fonte de corrente", lampada: "lâmpada", chave: "chave", amperimetro: "amperímetro", voltimetro: "voltímetro", semFim: "bloco ∞", fio: "fio" };
  const femininos = new Set(["V", "CA", "I", "lampada", "chave"]);
  const doNome = tipo => `${femininos.has(tipo) ? "da" : "do"} ${NOMES[tipo]}`;

  // separa: o amperímetro fica como componente (fonte de 0 V). chaveFechada(peca): a posição que vale agora.
  function ler(desenho, { separa = false, chaveFechada = peca => peca.fechada } = {}) {
    const pai = new Map();
    const raiz = p => {
      while (pai.get(p) !== p) p = pai.get(p);
      return p;
    };
    const juntar = (p, q) => pai.set(raiz(p), raiz(q));
    const pontas = new Map(); // ponto: quantas pontas chegam nele
    const guardar = (x, y, quantas) => {
      const p = chave(x, y);
      if (!pai.has(p)) pai.set(p, p);
      pontas.set(p, (pontas.get(p) || 0) + quantas);
    };
    const { pecas } = desenho;
    for (const { x1, y1, x2, y2 } of pecas) {
      guardar(x1, y1, 1);
      guardar(x2, y2, 1);
    }
    for (const terminal of [desenho.A, desenho.B]) if (terminal) guardar(terminal.x, terminal.y, 0);

    const erros = [];
    const fios = pecas.filter(peca => peca.tipo === "fio");
    const outros = pecas.filter(peca => peca.tipo !== "fio");
    const conduz = peca => peca.tipo === "fio" || (peca.tipo === "chave" && chaveFechada(peca)) || (peca.tipo === "amperimetro" && !separa);
    for (const peca of pecas) if (conduz(peca)) juntar(chave(peca.x1, peca.y1), chave(peca.x2, peca.y2));
    for (const [ponto, quantas] of pontas) {
      const [x, y] = ponto.split(",").map(Number);
      for (const fio of fios) {
        if (!noMeio(fio, x, y)) continue;
        juntar(ponto, chave(fio.x1, fio.y1));
        pontas.set(ponto, Math.max(quantas, pontas.get(ponto)) + 2);
      }
      for (const peca of outros) {
        if (noMeio(peca, x, y)) erros.push({ id: peca.id, ponto: [x, y], texto: `A ponta está em cima ${doNome(peca.tipo)}; solte-a em um ponto livre.` });
      }
    }
    // Duas peças entre os mesmos dois pontos ficariam uma sobre a outra.
    const ocupados = new Map();
    for (const peca of pecas) {
      const lugar = [chave(peca.x1, peca.y1), chave(peca.x2, peca.y2)].sort().join(" ");
      if (ocupados.has(lugar)) erros.push({ id: peca.id, ponto: [(peca.x1 + peca.x2) / 2, (peca.y1 + peca.y2) / 2], texto: "Há duas peças no mesmo lugar. Arraste uma para o lado e ligue com fios." });
      ocupados.set(lugar, peca.id);
    }

    const numeros = new Map();
    const pontosDoNo = [];
    for (const ponto of pai.keys()) {
      const r = raiz(ponto);
      if (!numeros.has(r)) {
        numeros.set(r, numeros.size);
        pontosDoNo.push([]);
      }
      pontosDoNo[numeros.get(r)].push(ponto.split(",").map(Number));
    }
    const noDe = (x, y) => numeros.get(raiz(chave(x, y)));
    const elementos = pecas.filter(peca => !conduz(peca)).map(peca => ({ id: peca.id, peca, tipo: peca.tipo, a: noDe(peca.x1, peca.y1), b: noDe(peca.x2, peca.y2) }));
    if (numeros.size > NOS) erros.push({ id: null, texto: `O circuito tem ${numeros.size} nós; o limite é ${NOS}.` });
    return {
      nos: numeros.size, pontosDoNo, noDe, elementos, erros, pontas,
      A: desenho.A ? noDe(desenho.A.x, desenho.A.y) : null,
      B: desenho.B ? noDe(desenho.B.x, desenho.B.y) : null
    };
  }

  // Onde dois traços se cruzam sem se ligar: parte (0 a 1) no traço de cima.
  function cruzamentos(pecas) {
    const saida = new Map();
    pecas.forEach((cima, i) => {
      const lista = [];
      for (let j = 0; j < i; j++) {
        const baixo = pecas[j];
        const [ax, ay, bx, by] = [cima.x2 - cima.x1, cima.y2 - cima.y1, baixo.x2 - baixo.x1, baixo.y2 - baixo.y1];
        const area = ax * by - ay * bx;
        if (Math.abs(area) < 1e-9) continue;
        const [cx, cy] = [baixo.x1 - cima.x1, baixo.y1 - cima.y1];
        const t = (cx * by - cy * bx) / area;
        const u = (cx * ay - cy * ax) / area;
        if (t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6) lista.push(t);
      }
      if (lista.length) saida.set(cima.id, lista.sort((a, b) => a - b));
    });
    return saida;
  }

  return { NOS, PECAS, NOMES, femininos, chave, noMeio, ler, cruzamentos };
})();

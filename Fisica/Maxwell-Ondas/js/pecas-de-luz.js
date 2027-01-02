// O que se põe no caminho da luz, no palco em 3D. A onda anda em x, de 0 a FIM; no palco, o meio fica em zero.
const PecasDeLuz = (() => {
  const { cos, sin, PI, sqrt, abs } = Math;
  const FIM = 12;
  const RAIO = 1.35; // do polarizador
  const LADO = 1.4; // meio lado do vidro, do espelho e do plano
  const GRAU = PI / 180;
  const NOMES = { pol: "Polarizador", vidro: "Vidro", espelho: "Espelho" };
  const no = (x, y, z) => [x - FIM / 2, y, z];
  const eixo = angulo => [cos(angulo * GRAU), sin(angulo * GRAU)];
  const quadrado = (x, lado) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => no(x, y * lado, z * lado));

  // Tudo o que só muda quando a pessoa mexe nas peças.
  function por(palco, pecas, escolhida, plano) {
    const pols = pecas.filter(({ tipo }) => tipo === "pol");
    const roda = (x, r) => Array.from({ length: 48 }, (_, k) => no(x, r * cos(k * PI / 24), r * sin(k * PI / 24)));
    palco.tubos("aros", pols.map(({ id, x }) => ({ pontos: roda(x, RAIO), fechado: true, raio: 0.045, cor: id === escolhida ? "#ff9b71" : "#c9c5c0" })));
    // As ranhuras seguem a direção que passa.
    palco.linhas("ranhuras", pols.flatMap(({ x, angulo }) => {
      const [c, s] = eixo(angulo);
      return [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8].map(k => {
        const [d, meio] = [k * RAIO, RAIO * sqrt(1 - k * k)];
        return { pontos: [no(x, -s * d - c * meio, c * d - s * meio), no(x, -s * d + c * meio, c * d + s * meio)], cor: "#f1f0ee", opacidade: 0.5 };
      });
    }));
    palco.folhas("discos", [...pols.map(({ x }) => ({ cantos: roda(x, RAIO), cor: "#f1f0ee", opacidade: 0.09 })), ...(plano === null ? [] : [{ cantos: quadrado(plano, LADO), cor: "#f1f0ee", opacidade: 0.1 }])]);
    palco.linhas("moldura", plano === null ? [] : [{ pontos: [...quadrado(plano, LADO), quadrado(plano, LADO)[0]], cor: "#f1f0ee", opacidade: 0.7 }]);
    palco.blocos("cheios", pecas.filter(({ tipo }) => tipo !== "pol").map(({ tipo, x, largo, id }) => (tipo === "vidro"
      ? { c: no(x + largo / 2, 0, 0), eixos: [[largo / 2, 0, 0], [0, LADO, 0], [0, 0, LADO]], cor: id === escolhida ? "#ffb594" : "#9fc3da", opacidade: 0.2 }
      : { c: no(x + 0.06, 0, 0), eixos: [[0.06, 0, 0], [0, LADO, 0], [0, 0, LADO]], cor: id === escolhida ? "#ffb594" : "#b9b5af" })));
    palco.bolas("pegas", pols.flatMap(({ x, angulo }) => [1, -1].map(lado => ({ p: no(x, lado * RAIO * eixo(angulo)[0], lado * RAIO * eixo(angulo)[1]), raio: 0.11, cor: "#ff9b71" }))));
  }

  // ---- Lugares no eixo
  const comeca = ({ x }) => x;
  const acaba = ({ x, largo = 0 }) => x + largo;
  const FOLGA = 0.6;
  // A peça cabe em x? O espelho é sempre o último.
  function cabe(pecas, peca, x) {
    const nova = { ...peca, x };
    if (x < 0.6 || acaba(nova) > FIM - 0.6) return false;
    return pecas.every(outra => {
      if (outra.id === peca.id) return true;
      if (peca.tipo === "espelho") return acaba(outra) + FOLGA <= x;
      if (outra.tipo === "espelho") return acaba(nova) + FOLGA <= outra.x;
      return acaba(nova) + FOLGA <= comeca(outra) || comeca(nova) >= acaba(outra) + FOLGA;
    });
  }
  // O lugar livre mais perto do pedido, ou null.
  function livre(pecas, peca, pedido) {
    let melhor = null;
    for (let k = 0; k <= 48; k++) {
      const x = k / 4;
      if (cabe(pecas, peca, x) && (melhor === null || abs(x - pedido) < abs(melhor - pedido))) melhor = x;
    }
    return melhor;
  }
  const emOrdem = pecas => [...pecas].sort((a, b) => a.x - b.x);
  const serve = pecas => Array.isArray(pecas) && pecas.length <= 6 && pecas.filter(({ tipo }) => tipo === "pol").length <= 4 && new Set(pecas.map(({ id }) => id)).size === pecas.length && ["vidro", "espelho"].every(qual => pecas.filter(({ tipo }) => tipo === qual).length <= 1) &&
    pecas.every(peca => typeof peca.id === "string" && NOMES[peca.tipo] && Number.isFinite(peca.x) && cabe(pecas, peca, peca.x) && (peca.tipo !== "pol" || Comum.entre(peca.angulo, 0, 180)) && (peca.tipo !== "vidro" || (Comum.entre(peca.n, 1, 3) && Comum.entre(peca.largo, 0.5, 8))));
  // Encosta nos ângulos mais usados.
  function arruma(graus) {
    const certo = ((graus % 180) + 180) % 180;
    const perto = Math.round(certo / 15) * 15;
    return (abs(certo - perto) < 3 ? perto : Math.round(certo)) % 180;
  }
  return { FIM, RAIO, LADO, NOMES, no, eixo, por, cabe, livre, emOrdem, serve, arruma };
})();

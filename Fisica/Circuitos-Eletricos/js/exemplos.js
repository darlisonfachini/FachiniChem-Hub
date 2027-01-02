// Exemplos da lista, já desenhados na grade.
const Exemplos = (() => {
  const R = (n = "1") => ({ valor: Valores.novo(n, "R") });
  const de = (n, letra = null) => ({ valor: Valores.novo(n, letra) });
  const P = (tipo, x1, y1, x2, y2, extra = {}) => ({ tipo, x1, y1, x2, y2, ...extra });

  const CUBO = {
    pecas: [
      P("R", 3, 11, 3, 4, R()), P("R", 3, 11, 10, 11, R()), P("R", 3, 11, 8, 9, R()),
      P("R", 10, 11, 10, 4, R()), P("R", 10, 11, 15, 9, R()), P("R", 8, 9, 8, 2, R()),
      P("R", 3, 4, 8, 2, R()), P("R", 8, 9, 15, 9, R()), P("R", 3, 4, 10, 4, R()),
      P("R", 8, 2, 15, 2, R()), P("R", 10, 4, 15, 2, R()), P("R", 15, 9, 15, 2, R())
    ],
    A: { x: 3, y: 11 }
  };
  const ponte = ([a, b, c, d, meio]) => ({
    pecas: [P("R", 4, 7, 12, 2, de(a)), P("R", 12, 2, 20, 7, de(b)), P("R", 4, 7, 12, 12, de(c)), P("R", 12, 12, 20, 7, de(d)), P("R", 12, 2, 12, 12, de(meio))],
    A: { x: 4, y: 7 }, B: { x: 20, y: 7 }
  });
  // Escada com o bloco ∞ no fim. serie e paralelo: valor da célula n. trilho: também no fio de baixo.
  function escada(celulas, serie, paralelo, trilho = null, tipos = ["R", "R"], x0 = 3, folga = 2) {
    const pecas = [];
    for (let n = 0; n < celulas; n++) {
      const x = x0 + 4 * n;
      pecas.push(P(tipos[0], x, 4, x + 4, 4, serie(n)));
      pecas.push(P(tipos[1], x + 4, 4, x + 4, 9, paralelo(n)));
      pecas.push(trilho ? P(tipos[0], x, 9, x + 4, 9, trilho(n)) : P("fio", x, 9, x + 4, 9));
    }
    const x = x0 + 4 * celulas;
    pecas.push(P("fio", x, 4, x + folga, 4), P("fio", x, 9, x + folga, 9), P("semFim", x + folga, 4, x + folga, 9));
    return { pecas, A: { x: x0, y: 4 }, B: { x: x0, y: 9 } };
  }
  const volta = (fonte, r, l, c) => [
    fonte, P("R", 4, 3, 10, 3, de(r)), P("L", 10, 3, 17, 3, de(l)), P("C", 17, 3, 17, 11, de(c)), P("fio", 17, 11, 4, 11)
  ];
  const LC = escada(3, () => de("0.001"), () => de("0.000001"), null, ["L", "C"], 7, 4);

  return [
    { nome: "Cubo de resistores", desenho: { ...CUBO, B: { x: 15, y: 2 } }, selo: "simetrico", escolhida: 6 },
    { nome: "Cubo, diagonal da face", desenho: { ...CUBO, B: { x: 15, y: 9 } }, selo: "simetrico" },
    { nome: "Cubo, aresta", desenho: { ...CUBO, B: { x: 10, y: 11 } }, selo: "simetrico" },
    { nome: "Tetraedro", selo: "simetrico", desenho: { pecas: [P("R", 4, 12, 20, 12, R()), P("R", 4, 12, 12, 1, R()), P("R", 12, 1, 20, 12, R()), P("R", 4, 12, 12, 8, R()), P("R", 12, 8, 20, 12, R()), P("R", 12, 1, 12, 8, R())], A: { x: 4, y: 12 }, B: { x: 20, y: 12 } } },
    {
      nome: "Octaedro", selo: "simetrico",
      desenho: {
        pecas: [
          P("R", 4, 7, 13, 2, R()), P("R", 4, 7, 10, 6, R()), P("R", 4, 7, 13, 12, R()), P("R", 4, 7, 16, 8, { ...R(), s: 0.68 }),
          P("R", 13, 2, 10, 6, R()), P("R", 10, 6, 13, 12, R()), P("R", 13, 12, 16, 8, R()), P("R", 16, 8, 13, 2, R()),
          P("R", 13, 2, 22, 7, R()), P("R", 22, 7, 10, 6, { ...R(), s: 0.68 }), P("R", 13, 12, 22, 7, R()), P("R", 16, 8, 22, 7, R())
        ],
        A: { x: 4, y: 7 }, B: { x: 22, y: 7 }
      }
    },
    { nome: "Ponte equilibrada", desenho: ponte([1, 2, 2, 4, 5]), selo: "ponte" },
    { nome: "Ponte sem equilíbrio", desenho: ponte([1, 2, 3, 4, 5]), selo: "filme" },
    { nome: "Escada infinita", desenho: escada(3, () => R(), () => R()), selo: "infinito" },
    { nome: "Escada infinita de dois trilhos", desenho: escada(3, () => R(), () => R(), () => R()), selo: "infinito" },
    { nome: "Escada que dobra", desenho: escada(3, n => R(2 ** n), n => R(2 ** n)), selo: "infinito" },
    { nome: "Malha infinita", malha: "hexagonal" },
    {
      nome: "Duas baterias",
      desenho: {
        pecas: [P("V", 4, 3, 4, 11, de(12)), P("R", 4, 3, 11, 3, de(2)), P("R", 11, 3, 11, 11, de(4)), P("R", 18, 3, 11, 3, de(3)), P("V", 18, 3, 18, 11, de(6)), P("fio", 4, 11, 11, 11), P("fio", 11, 11, 18, 11)]
      }
    },
    {
      nome: "Carga e descarga de um capacitor", ver: 3,
      desenho: {
        pecas: [P("V", 4, 3, 4, 11, de(12)), P("chave", 4, 3, 9, 3, { fechada: false }), P("R", 9, 3, 14, 3, de(1000)), P("C", 14, 3, 14, 11, de("0.000003")), P("R", 19, 3, 19, 11, de(2000)), P("fio", 14, 3, 19, 3), P("fio", 4, 11, 14, 11), P("fio", 14, 11, 19, 11)]
      }
    },
    { nome: "RLC em série, no tempo", ver: 3, desenho: { pecas: volta(P("V", 4, 3, 4, 11, de(10)), 50, "0.01", "0.000001") } },
    { nome: "RLC em série, alternada", desenho: { pecas: volta(P("CA", 4, 3, 4, 11, { ...de(10), frequencia: "1000", fase: "0" }), 100, "0.01", "0.000001") } },
    { nome: "Escada LC infinita", desenho: { pecas: [P("CA", 4, 4, 4, 9, { ...de(10), frequencia: "5000", fase: "0" }), P("fio", 4, 4, 7, 4), P("fio", 4, 9, 7, 9), ...LC.pecas] } }
  ];
})();

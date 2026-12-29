// Testes do motor. Rodam no Node (node testes/rodar.js) e na página testes.html.
function rodarTestes() {
  const casos = [];
  const teste = (nome, f) => casos.push([nome, f]);
  const igual = (a, b, oque = "") => {
    const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
    if (x !== y) throw new Error(`${oque} esperava ${y}, veio ${x}`);
  };
  const perto = (a, b, tol = 1e-9) => {
    if (!(Math.abs(a - b) <= tol)) throw new Error(`esperava ${b}, veio ${a}`);
  };
  const lidos = (texto, n) => Leitura.ler(texto, n).sinais;
  const consulta = (texto, n) => Comparacao.preparar(lidos(texto, n), n);
  const nota = (q, base, corte = 1) => {
    const sig = Int16Array.from(base, (s) => s.v), hs = Uint8Array.from(base, (s) => s.nH ?? 1);
    const total = q.comIntegral ? hs.reduce((a, b) => a + b, 0) : base.length;
    return Comparacao.nota(q, sig, 0, sig.length, q.comIntegral ? hs : null, total, corte);
  };
  const c = (...ppm) => ppm.map((d) => ({ v: Math.round(d * 10) }));

  teste("listas iguais dão nota 0 e listas sem nada em comum dão 1", () => {
    igual(nota(consulta("166,8; 60,8; 14,3", "c"), c(166.8, 60.8, 14.3)), 0);
    igual(nota(consulta("170,0; 150,0", "c"), c(30, 10)), 1);
  });
  teste("um par a 1 ppm e um sinal sem par custam o esperado", () => {
    perto(nota(consulta("100,0; 50,0", "c"), c(101, 50)), 10 / (4 * 30));
    perto(nota(consulta("100,0; 50,0", "c"), c(100)), 30 / (3 * 30));
    perto(nota(consulta("100,0", "c"), c(100, 20, 10)), 60 / (4 * 30));
  });
  teste("sinal opcional não conta quando sobra, mas pode casar", () => {
    const q = Comparacao.preparar([{ d: 100 }, { d: 77.2, opcional: true }], "c");
    igual(nota(q, c(100)), 0);
    igual(nota(q, c(100, 77.2)), 0);
    perto(nota(q, c(100, 60)), 30 / (3 * 30));
  });
  teste("a conta rápida e a que mostra os pares dão a mesma nota, em 300 listas sorteadas", () => {
    let s = 7;
    const sorteio = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let k = 0; k < 300; k++) {
      const nucleo = k % 2 ? "h" : "c", escala = nucleo === "c" ? 200 : 10;
      const lista = () => Array.from({ length: 1 + Math.floor(sorteio() * 9) }, () => ({ d: sorteio() * escala, nH: 1 + Math.floor(sorteio() * 3), opcional: sorteio() < 0.1 }));
      const base = lista().map((x) => ({ v: Math.round(x.d * Comparacao.ESCALA[nucleo]), nH: x.nH })).sort((a, b) => b.v - a.v);
      const q = Comparacao.preparar(lista(), nucleo);
      const r = Comparacao.parear(q, base);
      perto(nota(q, base), r.nota, 1e-9);
      // O corte nunca esconde quem passaria.
      if (nota(q, base, r.nota + 1e-6) > r.nota + 1e-9) throw new Error("o corte tirou um espectro que passaria");
    }
  });
  teste("o alinhamento acha o melhor casamento possível (força bruta)", () => {
    let s = 11;
    const sorteio = () => (s = (s * 48271) % 2147483647) / 2147483647;
    const melhor = (a, b) => (!a.length || !b.length ? 30 * (a.length + b.length) : Math.min(30 + melhor(a.slice(1), b),
      ...b.map((x, k) => Math.abs(x - a[0]) + melhor(a.slice(1), b.filter((_, j) => j !== k)))));
    for (let k = 0; k < 60; k++) {
      const lista = () => Array.from({ length: 1 + Math.floor(sorteio() * 5) }, () => Math.round(sorteio() * 300));
      const [a, b] = [lista(), lista().sort((x, y) => y - x)];
      const q = Comparacao.preparar(a.map((v) => ({ d: v / 10 })), "c");
      perto(nota(q, b.map((v) => ({ v }))), melhor(a, b) / (30 * (a.length + b.length)));
    }
  });
  teste("¹H com integral: um multipleto casa com vários sinais", () => {
    const q = consulta("7,30–7,20 (m, 5H), 2,64 (q, 2H), 1,23 (t, 3H)", "h");
    igual([q.comIntegral, q.n], [true, 10]);
    const base = [{ v: 728, nH: 2 }, { v: 720, nH: 3 }, { v: 264, nH: 2 }, { v: 123, nH: 3 }];
    const r = Comparacao.parear(q, base);
    igual(r.pares, [[0, 0], [0, 1], [1, 2], [2, 3]]);
    igual([r.sobras, r.semPar], [[], []]);
  });
  teste("¹H sem integral compara só os δ", () => {
    const q = consulta("7,25; 2,64; 1,23", "h");
    igual([q.comIntegral, q.n], [false, 3]);
    igual(nota(q, [{ v: 725, nH: 5 }, { v: 264, nH: 2 }, { v: 123, nH: 3 }]), 0);
  });
  teste("fórmula: ordem de Hill, subscritos, deutério, carga e recusas", () => {
    igual(["C9H11NO2", "C₉H₁₁NO₂", "O2NH11C9", "C6D6", "C5H5N", "HCl", "C9H12NO2+"].map(Formula.hill),
      ["C9H11NO2", "C9H11NO2", "C9H11NO2", "C6H6", "C5H5N", "ClH", "C9H12NO2"]);
    igual(["", "abc", "C9H11Xx", "9C", "C0H2", "CCO)"].map(Formula.hill), Array(6).fill(null));
  });
  teste("o resumo da fórmula é o mesmo da montagem", () => igual(["C9H11NO2", "ClH", "C60"].map(Formula.resumo), [6078, 35565, 3981]));

  const deltas = (texto, n) => lidos(texto, n).map((s) => s.d);
  teste("tabelas com o número do átomo na primeira coluna", () => {
    igual(deltas("2\t171.8\n3\t53.2\n4\t31.0", "c"), [171.8, 53.2, 31]);
    igual(lidos("2\t7.85 d (8.7)\n3\t6.63 d (8.7)\n7\t4.31 q (7.1)", "h").map((s) => [s.d, s.mult]), [[7.85, "d"], [6.63, "d"], [4.31, "q"]]);
    igual(lidos("1\t171.8, C\n2\t53.2, CH\n2a\t31.0, CH2", "c").map((s) => [s.d, s.tipo]), [[171.8, 0], [53.2, 1], [31, 2]]);
    igual(lidos("7.85\td\t2H\n4.31\tq\t2H", "h").map((s) => [s.d, s.mult, s.nH]), [[7.85, "d", 2], [4.31, "q", 2]]);
    igual(deltas("pos\tδC\tδH\n1\t171.8\t\n2\t53.2\t4.31", "c"), [171.8, 53.2]);
    igual(deltas("pos\tδC\tδH\n1\t171.8\t\n2\t53.2\t4.31", "h"), [4.31]);
    igual(deltas("2 171,8\n3 53,2\n4 31,0", "c"), [171.8, 53.2, 31]);
  });
  teste("carbono quaternário marcado com C continua na lista", () => {
    igual(lidos("171.8 C, 140.1 C, 128.5 CH, 21.0 CH3", "c").map((s) => [s.d, s.tipo]), [[171.8, 0], [140.1, 0], [128.5, 1], [21, 3]]);
    igual(deltas("128.5 (2C), 126.0 (10 C), 21.0", "c"), [128.5, 126, 21]);
  });
  teste("integrais quebradas", () => {
    igual(lidos("5,05 (s, 0,6H), 4,95 (s, 0,4H), 3,70 (s, 3H), 1,20 (m, 1,5H)", "h").map((s) => [s.nH, !!s.quebrada]), [[1, true], [1, true], [3, false], [2, true]]);
    igual(lidos("5.05 (s, 0.6H), 3.70 (s, 3H), 1.2 (d, J = 7.1, 6H), 1.0 (d, J = 8,1,2H)", "h").map((s) => s.nH), [1, 3, 6, 2]);
  });
  teste("Δδ não é cabeçalho e decimais colados com vírgula", () => {
    igual(deltas("1H NMR (400 MHz, CDCl3): 7.30 (m, 5H), 4.55 (ABq, ΔδAB = 0.05, JAB = 11.8 Hz, 2H), 1.20 (s, 3H)", "h"), [7.3, 4.55, 1.2]);
    igual(deltas("166,8,150,8,131,5,60,3", "c"), [166.8, 150.8, 131.5, 60.3]);
    igual(deltas("171,60,21,14", "c"), [171, 60, 21, 14]);
  });

  return casos.map(([nome, f]) => {
    const inicio = Date.now();
    try {
      f();
      return { nome, erro: null, ms: Date.now() - inicio };
    } catch (erro) {
      return { nome, erro: erro.message, ms: Date.now() - inicio };
    }
  });
}

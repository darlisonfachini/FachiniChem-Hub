const testes = [];
const teste = (nome, funcao) => testes.push({ nome, funcao });

function igual(valor, esperado) {
  const [v, e] = [JSON.stringify(valor), JSON.stringify(esperado)];
  if (v !== e) throw new Error(`esperado ${e}, veio ${v}`);
}
// Tolerância relativa; para um esperado igual a zero, absoluta.
function perto(valor, esperado, tolerancia = 1e-4) {
  if (!(Math.abs(valor - esperado) <= tolerancia * (Math.abs(esperado) || 1))) throw new Error(`esperado ${esperado}, veio ${valor}`);
}

teste("lê as escritas comuns", () =>
  igual(["0,1", " 0.1 ", "1,5e-3", "−2", "2 x 10^3", "10⁻⁵"].map(Numeros.ler), [0.1, 0.1, 0.0015, -2, 2000, 1e-5]));
teste("recusa vazio, texto e separador duplo", () =>
  igual(["", "abc", "1.234,5", "1,2,3"].map(Numeros.ler), [null, null, null, null]));
teste("mostra números em português", () =>
  igual([0, 24.78957, -0.5, 4e-8].map(n => Numeros.formatar(n)), ["0", "24,79", "−0,5000", "4,000 × 10⁻⁸"]));

// --- nucleo.js, que já veio pronto. ---
let numeroDoElemento = 0;
const peca = (a, b, valor = 1, tipo = "R") => ({ id: `e${numeroDoElemento++}`, tipo, a, b, valor: Nucleo.Fracao.de(valor) });
function cubo() {
  const elementos = [];
  for (let i = 0; i < 8; i++) for (const k of [1, 2, 4]) if (!(i & k)) elementos.push(peca(i, i | k));
  return { nos: 8, elementos };
}
// Escada: A é o nó 0, B é o nó 1, e o bloco ∞ liga o último nó ao nó 1.
function escada(celulas, serie = 1, paralelo = 1, razao = 1, tipo = "R") {
  const elementos = [];
  for (let i = 0; i < celulas; i++) {
    const fator = tipo === "C" ? 1 / razao ** i : razao ** i;
    elementos.push(peca(i ? i + 1 : 0, i + 2, serie * fator, tipo), peca(i + 2, 1, paralelo * fator, tipo));
  }
  return { nos: celulas + 2, elementos };
}
const ponte = valores => ({ nos: 4, elementos: [[0, 1], [1, 3], [0, 2], [2, 3], [1, 2]].map(([a, b], i) => peca(a, b, valores[i])) });
const semFim = (rede, p, q = 1) => Nucleo.numero(Nucleo.infinita(rede, 0, 1, p, q).valor);

teste("cubo: 5/6, 3/4 e 7/12", () =>
  igual([7, 3, 1].map(b => String(Nucleo.equivalente(cubo(), 0, b))), ["5/6", "3/4", "7/12"]));
teste("cubo: grupos de nós iguais", () => {
  igual(Nucleo.simetrias(cubo(), 0, 7).grupos, [[1, 2, 4], [3, 5, 6]]);
  igual(Nucleo.simetrias(cubo(), 0, 3).meio, [1, 2, 5, 6]);
});
teste("ponte equilibrada não é simétrica", () => {
  const rede = ponte([1, 2, 2, 4, 5]);
  const v = Nucleo.potenciais(rede, 0, 3);
  igual([String(Nucleo.equivalente(rede, 0, 3)), Nucleo.simetrias(rede, 0, 3).grupos, v.get(1).igual(v.get(2))], ["2", [], true]);
});
teste("célula que começa pelo resistor em paralelo", () => {
  const rede = { nos: 5, elementos: [] };
  [0, 2, 3].forEach((no, k) => {
    rede.elementos.push({ id: "p" + k, tipo: "R", a: no, b: 1, valor: Nucleo.Fracao.de(1) });
    rede.elementos.push({ id: "s" + k, tipo: "R", a: no, b: k + 2, valor: Nucleo.Fracao.de(1) });
  });
  perto(semFim(rede, 4), (Math.sqrt(5) - 1) / 2, 1e-12);
});
teste("escadas infinitas", () => {
  perto(semFim(escada(2), 3), (1 + Math.sqrt(5)) / 2, 1e-12);
  perto(semFim(escada(3, 2, 3), 4), 1 + Math.sqrt(7), 1e-12);
  perto(semFim(escada(3, 1, 1, 2), 4), (3 + Math.sqrt(17)) / 4, 1e-12);
  perto(semFim(escada(3, 1, 1, 0.5), 4), Math.SQRT2, 1e-12);
  perto(semFim(escada(3, 1, 1, 1, "C"), 4), (Math.sqrt(5) - 1) / 2, 1e-12);
});
teste("uma célula só não basta; três iguais viram sugestão", () =>
  igual([Nucleo.repeticao(escada(1), 0, 1, 2, 1), Nucleo.sugestao(escada(2), 0, 1), Nucleo.sugestao(escada(4), 0, 1).celulas.length], [null, null, 4]));
teste("malhas infinitas", () => {
  perto(Nucleo.malha("quadrada", 1, 0), 0.5, 1e-6);
  perto(Nucleo.malha("quadrada", 1, 1), 2 / Math.PI, 1e-6);
  perto(Nucleo.malha("triangular", 1, 0), 1 / 3, 1e-6);
  perto(Nucleo.malhaHexagonal(0, 0, 1), 2 / 3, 1e-6);
  perto(Nucleo.malhaHexagonal(-1, -1, 1), 1.102658, 1e-5);
});

// ---- Leitura de valores
const lido = (texto, tipo, lista) => {
  const r = Valores.ler(texto, tipo, lista);
  return r.erro ? null : `${r.valor.n}${r.valor.letra || ""}`;
};
teste("valores com número e prefixo, exatos", () =>
  igual([lido("4,7k", "R"), lido("4,7 kΩ", "R"), lido("10 µF", "C"), lido("10u", "C"), lido("47", "C", -9), lido("2 x 10^3", "R"), lido("2M", "R"), lido("2m", "R")], ["4700", "4700", "1/100000", "1/100000", "47/1000000000", "2000", "2000000", "1/500"]));
teste("valores com letra", () =>
  igual(["R", "2R", "R/3", "1,5R", "2R/3", "5/6 R", "2·R"].map(t => lido(t, "R")).concat(lido("C/2", "C"), lido("3L", "L"), lido("3", "R", "R"), lido("1/3", "R", "R")), ["1R", "2R", "1/3R", "3/2R", "2/3R", "5/6R", "2R", "1/2C", "3L", "3R", "1/3R"]));
teste("recusa vazio, zero, negativo, absurdo e letra errada", () =>
  igual(["", "abc", "0", "-3", "1e30", "2C", "R/0", "4,7 V", "1,2,3"].map(t => lido(t, "R")), Array(9).fill(null)));
teste("mostra frações, letras e raízes", () => {
  const f = Nucleo.Fracao.de;
  igual([Valores.comLetra(f("5/6"), "R"), Valores.comLetra(f("1/3"), "R"), Valores.comLetra(f(2), "R"), Valores.comLetra(f(1), "R")], ["5/6\u00a0R", "R/3", "2R", "R"]);
  igual(Valores.mostrar(f("155/74"), "R"), { exato: "155/74\u00a0Ω", perto: "2,095 Ω" });
  igual(Valores.mostrar(f("4700"), "R"), { exato: "4,7\u00a0kΩ", perto: null });
  igual(Valores.comRaiz({ x: f("1/2"), y: f("1/2"), d: 5n }, "R", "R"), { exato: "(1 + √5)/2\u00a0R", perto: "1,618\u00a0R" });
  igual(Valores.comRaiz({ x: f("-1/2"), y: f("1/2"), d: 5n }, "C", "C").exato, "(√5 − 1)/2\u00a0C");
  igual(Valores.comRaiz({ x: f(0), y: f(1), d: 2n }, "R", "R").exato, "√2\u00a0R");
  igual(Valores.comRaiz({ x: f("7/22"), y: f("49/110"), d: 5n }, "R", "R").exato, "(35 + 49√5)/110\u00a0R");
});

// ---- Quem está ligado em quem
let idLivre = 0;
const P = (tipo, x1, y1, x2, y2, valor, extra) => ({ id: `d${idLivre++}`, tipo, x1, y1, x2, y2, ...(valor === undefined ? {} : { valor: Valores.novo(valor) }), ...extra });
const exemplo = nome => {
  const { desenho } = Exemplos.find(item => item.nome === nome);
  return { ...desenho, pecas: desenho.pecas.map(p => ({ id: `d${idLivre++}`, ...p })) };
};
teste("pontas, fios, cruzamento e chaves", () => {
  const nos = (pecas, opcoes) => Ligacoes.ler({ pecas }, opcoes).nos;
  igual(nos([P("fio", 0, 0, 4, 0), P("R", 2, 0, 2, 4, 1)]), 2); // ponta no meio do fio
  igual(nos([P("fio", 0, 2, 4, 2), P("fio", 2, 0, 2, 4)]), 2); // só se cruzam
  igual(nos([P("chave", 0, 0, 4, 0, undefined, { fechada: false })]), 2);
  igual(nos([P("chave", 0, 0, 4, 0, undefined, { fechada: true })]), 1);
  igual([nos([P("amperimetro", 0, 0, 4, 0)]), nos([P("amperimetro", 0, 0, 4, 0)], { separa: true }), nos([P("voltimetro", 0, 0, 4, 0)])], [1, 2, 2]);
  igual([...Ligacoes.cruzamentos([P("fio", 0, 2, 4, 2), P("fio", 2, 0, 2, 4)]).values()], [[0.5]]);
});
teste("ponta em cima de um componente é erro", () => {
  const { erros } = Ligacoes.ler({ pecas: [P("R", 0, 0, 4, 0, 1), P("fio", 2, 0, 2, 4)] });
  igual(erros.map(e => e.texto), ["A ponta está em cima do resistor; solte-a em um ponto livre."]);
  igual(Ligacoes.ler({ pecas: [P("R", 0, 0, 4, 0, 1), P("fio", 0, 0, 4, 0)] }).erros.length, 1);
});

// ---- Equivalente e reconhecimento, a partir dos desenhos prontos
const ler = nome => {
  const leitura = Leitura.rapida(exemplo(nome));
  return { ...leitura, ...Leitura.reconhecer(leitura) };
};
const resumoDe = r => ({ valor: String(r.valor), grupos: r.simetria.grupos.map(g => g.length), meio: r.simetria.meio.length, sp: Boolean(r.serieParalelo), equilibrios: r.equilibrios.length });
teste("exemplos do equivalente", () => {
  igual(resumoDe(ler("Cubo de resistores")), { valor: "5/6", grupos: [3, 3], meio: 0, sp: false, equilibrios: 0 });
  igual(resumoDe(ler("Cubo, diagonal da face")), { valor: "3/4", grupos: [2, 2], meio: 4, sp: false, equilibrios: 0 });
  igual(resumoDe(ler("Cubo, aresta")).valor, "7/12");
  igual(resumoDe(ler("Cubo, aresta")).grupos, [2, 2]);
  igual(resumoDe(ler("Tetraedro")).valor, "1/2");
  igual(resumoDe(ler("Octaedro")).valor, "1/2");
  igual(resumoDe(ler("Ponte equilibrada")), { valor: "2", grupos: [], meio: 0, sp: false, equilibrios: 1 });
  igual(resumoDe(ler("Ponte sem equilíbrio")), { valor: "155/74", grupos: [], meio: 0, sp: false, equilibrios: 0 });
});
const reconhecerRede = (rede, a, b) => {
  const simetria = Nucleo.simetrias(rede, a, b);
  return { valor: String(Nucleo.equivalente(rede, a, b)), grupos: simetria.grupos.map(g => g.length), meio: simetria.meio.length, espelho: Boolean(simetria.espelho), equilibrios: Reconhecer.equilibrios(rede, a, b, simetria).length };
};
teste("octaedro vizinhos, seis nós, ponte 1 2 2 1, quadriculado", () => {
  const oct = { nos: 6, elementos: [] };
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) if (i + j !== 5) oct.elementos.push(peca(i, j));
  igual(reconhecerRede(oct, 0, 1), { valor: "5/12", grupos: [2], meio: 2, espelho: true, equilibrios: 0 });
  const k6 = { nos: 6, elementos: [] };
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) k6.elementos.push(peca(i, j));
  igual(reconhecerRede(k6, 0, 1), { valor: "1/3", grupos: [4], meio: 4, espelho: true, equilibrios: 0 });
  const p = reconhecerRede(ponte([1, 2, 2, 1, 3]), 0, 3);
  igual([p.valor, p.grupos, p.equilibrios], ["13/9", [], 0]);
  const grade = { nos: 9, elementos: [] };
  for (let i = 0; i < 9; i++) {
    if (i % 3 < 2) grade.elementos.push(peca(i, i + 1));
    if (i < 6) grade.elementos.push(peca(i, i + 3));
  }
  const g = reconhecerRede(grade, 0, 8);
  igual([g.valor, g.grupos], ["3/2", [2, 2, 2]]);
});
teste("sobra: ponta solta e malha pendurada por um nó", () => {
  const rede = { nos: 6, elementos: [peca(0, 1), peca(1, 2), peca(1, 3), peca(3, 4), peca(4, 5), peca(5, 3)] };
  igual([...Reconhecer.uteis(rede, 0, 2)], [rede.elementos[0].id, rede.elementos[1].id]);
  igual(Reconhecer.serieParalelo(Reconhecer.semSobra(rede, 0, 2), 0, 2), true);
});
teste("curto, aberto, mistura de tipos e de letra com número", () => {
  const com = (pecas, B = { x: 4, y: 0 }) => Leitura.rapida({ pecas, A: { x: 0, y: 0 }, B });
  igual(com([P("fio", 0, 0, 4, 0)]).curto, true);
  igual(com([P("R", 0, 0, 0, 4, 1)]).aberto, true);
  igual(/um tipo por vez/.test(com([P("R", 0, 0, 2, 0, 1), P("C", 2, 0, 4, 0, 1)]).erro), true);
  igual(com([P("R", 0, 0, 2, 0, 1), { ...P("R", 2, 0, 4, 0), valor: Valores.novo(1, "R") }]).erro, "Troque R por um número, ou os números por múltiplos de R.");
  igual(String(com([P("C", 0, 0, 2, 0, 2), P("C", 2, 0, 4, 0, 2)]).valor), "1");
  igual(String(Leitura.rapida({ pecas: [P("V", 0, 0, 0, 4, 12), P("R", 0, 0, 0, 0, 3, { x2: 4 }), P("fio", 4, 0, 4, 4), P("fio", 4, 4, 0, 4)] }).valor), "3");
});

// ---- Filme da redução
const filmeDe = r => {
  const pontos = new Map(r.lida.pontosDoNo.map((lista, no) => [no, lista[0]]));
  return Filme.montar({ rede: r.rede, a: r.a, b: r.b, lugares: pontos, simetria: r.simetria });
};
teste("todos os filmes chegam ao valor, quadro a quadro", () => {
  for (const nome of ["Cubo de resistores", "Cubo, diagonal da face", "Cubo, aresta", "Tetraedro", "Octaedro", "Ponte equilibrada", "Ponte sem equilíbrio"]) {
    const r = ler(nome);
    const filme = filmeDe(r);
    if (!filme) throw new Error(`${nome}: sem filme`);
    igual(String(filme.final), String(r.valor));
  }
  igual(filmeDe(ler("Ponte equilibrada")).quadros.map(q => q.regra), ["inicio", "equilibrio", "laco", "paralelo", "paralelo", "serie"]);
  igual(filmeDe(ler("Ponte sem equilíbrio")).quadros[1].regra, "triangulo");
});
teste("filme em redes ao acaso e em rede sem triângulo", () => {
  let semente = 7;
  const acaso = n => {
    semente = (semente * 16807) % 2147483647;
    return semente % n;
  };
  for (let vez = 0; vez < 25; vez++) {
    const rede = { nos: 7, elementos: [] };
    for (let i = 1; i < 7; i++) rede.elementos.push(peca(acaso(i), i, 1 + acaso(9)));
    for (let k = 0; k < 6; k++) {
      const [i, j] = [acaso(7), acaso(7)];
      if (i !== j) rede.elementos.push(peca(i, j, 1 + acaso(9)));
    }
    const lugares = new Map(Array.from({ length: 7 }, (_, n) => [n, [n * 3, (n * n) % 7]]));
    if (!Filme.montar({ rede, a: 0, b: 6, lugares, simetria: Nucleo.simetrias(rede, 0, 6) })) throw new Error(`rede ${vez}`);
  }
  // K(3,3) não tem triângulo nenhum.
  const k33 = { nos: 6, elementos: [] };
  for (const i of [0, 1, 2]) for (const j of [3, 4, 5]) k33.elementos.push(peca(i, j, 1 + i + 2 * j));
  const lugares = new Map(Array.from({ length: 6 }, (_, n) => [n, [n * 3, (n * n) % 5]]));
  igual(Filme.montar({ rede: k33, a: 0, b: 3, lugares }).quadros.some(q => q.regra === "malha"), true);
});
teste("triângulo 1, 2 e 3 em estrela: 1/3, 1/2 e 1", () => {
  const z = n => Nucleo.Fracao.de(n);
  const estrela = Filme.estrelaDe([{ a: 0, b: 1, z: z(1) }, { a: 1, b: 2, z: z(2) }, { a: 2, b: 0, z: z(3) }], [0, 1, 2], 9, () => "x");
  igual(estrela.map(e => String(e.z)).sort(), ["1", "1/2", "1/3"].sort());
});

// ---- Infinito
const exatoSemFim = (rede, p) => {
  const { valor } = Nucleo.infinita(rede, 0, 1, p, 1);
  return Valores.comRaiz(valor, "R", "R").exato.replace("\u00a0R", "");
};
const comEntrada = (elementos, desloca = 1) => {
  // Empurra a escada um nó para a frente: a entrada nova fica entre o nó 0 e o nó 2.
  const base = escada(3);
  const mover = no => (no === 0 ? 2 : no === 1 ? 1 : no + desloca);
  return { nos: base.nos + desloca, elementos: [...elementos, ...base.elementos.map(e => ({ ...e, a: mover(e.a), b: mover(e.b) }))] };
};
teste("infinito: valores exatos da tabela", () => {
  igual(exatoSemFim(escada(2), 3), "(1 + √5)/2");
  igual(exatoSemFim(escada(3, 2, 3), 4), "(1 + √7)");
  igual(exatoSemFim(escada(3, 1, 1, 2), 4), "(3 + √17)/4");
  igual(exatoSemFim(escada(3, 1, 1, 0.5), 4), "√2");
  igual(exatoSemFim(escada(3, 1, 1, 1, "C"), 4), "(√5 − 1)/2");
  igual(exatoSemFim(comEntrada([peca(0, 2, 5)]), 5), "(11 + √5)/2");
  const paralelo = escada(3);
  paralelo.elementos.push(peca(0, 1, 7));
  igual(exatoSemFim(paralelo, 4), "(35 + 49√5)/110");
});
teste("infinito: dois trilhos, séries alternadas, que diverge e célula diferente", () => {
  const trilhos = { nos: 8, elementos: [] };
  for (let n = 0; n < 3; n++) trilhos.elementos.push(peca(2 * n, 2 * n + 2), peca(2 * n + 1, 2 * n + 3), peca(2 * n + 2, 2 * n + 3));
  perto(Nucleo.numero(Nucleo.infinita(trilhos, 0, 1, 6, 7).valor), 1 + Math.sqrt(3), 1e-12);
  const alternada = { nos: 6, elementos: [] };
  for (let n = 0; n < 4; n++) alternada.elementos.push(peca(n ? n + 1 : 0, n + 2, n % 2 ? 2 : 1), peca(n + 2, 1, 1));
  perto(semFim(alternada, 5), (1 + Math.sqrt(6)) / 2, 1e-12);
  const soSerie = { nos: 5, elementos: [peca(0, 2), peca(2, 3), peca(3, 4)] };
  igual(Nucleo.infinita(soSerie, 0, 1, 4, 1).diverge, true);
  const diferente = escada(3);
  diferente.elementos[5].valor = Nucleo.Fracao.de(9);
  igual(Nucleo.repeticao(diferente, 0, 1, 4, 1), null);
});
teste("infinito: exemplos desenhados e quantas células bastam", () => {
  const casos = { "Escada infinita": (1 + Math.sqrt(5)) / 2, "Escada infinita de dois trilhos": 1 + Math.sqrt(3), "Escada que dobra": (3 + Math.sqrt(17)) / 4 };
  for (const [nome, valor] of Object.entries(casos)) {
    const r = ler(nome);
    perto(Nucleo.numero(r.infinito.valor), valor, 1e-12);
    const serie = Infinito.finitos(r.rede, r.a, r.b, r.infinito, 40);
    perto(serie[39], valor, 1e-6);
    perto(serie[0], nome === "Escada infinita de dois trilhos" ? 3 : 2, 1e-12);
  }
  igual(Infinito.fibonacci(4), ["2", "5/3", "13/8", "34/21"]);
  igual(Infinito.ehPhi(ler("Escada infinita").infinito.valor), true);
  const entrada = comEntrada([peca(0, 2, 5)]);
  const r = Infinito.analisar(entrada, 0, 1, 5, 1);
  perto(Infinito.finitos(entrada, 0, 1, r, 40)[39], (11 + Math.sqrt(5)) / 2, 1e-9);
});
teste("malhas infinitas: a tabela inteira", () => {
  perto(Nucleo.malha("quadrada", 2, 0), 2 - 4 / Math.PI, 1e-5);
  perto(Nucleo.malha("triangular", 1, 1), 0.435991, 1e-5);
  perto(Nucleo.malha("hexagonal", 1, 0), 1, 1e-5);
});

// ---- Kirchhoff
const LETRAS = { R: 100, C: 1e-5, L: 0.01 };
const medir = (desenho, n) => {
  const r = Kirchhoff.resolver(desenho, LETRAS);
  if (r.erro) throw new Error(r.erro);
  return { ...r, de: k => r.porId.get(desenho.pecas[k].id) };
};
teste("duas baterias", () => {
  const r = medir(exemplo("Duas baterias"));
  perto(r.de(2).v, 7.38462);
  perto(r.de(2).i, 1.84615);
  // Por dentro da bateria, a corrente que ela entrega vai do − para o +: negativa de a para b.
  perto(-r.de(0).i, 2.30769);
  perto(r.de(4).i, 0.46154);
  const { ramos, leiDosNos, malhas, sobra } = r.equacoes;
  igual([ramos.length, leiDosNos.length, malhas.length, sobra < 1e-9], [3, 1, 2, true]);
  igual(ramos.map(ramo => ramo.i > 0), [true, false, true]);
  const soma = [...r.porId.values()].reduce((total, medida) => total + medida.p, 0);
  perto(soma, 0, 1e-9);
});
teste("ponte com 10 V", () => {
  const desenho = { pecas: [P("V", 0, 0, 0, 9, 10), P("R", 0, 0, 4, 2, 1), P("R", 4, 2, 0, 9, 2), P("R", 0, 0, 6, 5, 3), P("R", 6, 5, 0, 9, 4), P("R", 4, 2, 6, 5, 5)] };
  const r = medir(desenho);
  perto(r.de(2).v, 6.58065);
  perto(r.de(4).v, 5.93548);
  perto(-r.de(0).i, 4.77419);
  perto(r.de(5).i, 0.129032);
  igual([r.equacoes.ramos.length, r.equacoes.leiDosNos.length, r.equacoes.malhas.length, r.equacoes.sobra < 1e-9], [6, 3, 3, true]);
});
teste("9 V com fonte de corrente: entra corrente na bateria", () => {
  const desenho = { pecas: [P("V", 0, 0, 0, 5, 9), P("R", 0, 0, 5, 0, 3), P("R", 5, 0, 5, 5, 6), P("I", 5, 0, 9, 5, 2), P("fio", 0, 5, 5, 5), P("fio", 5, 5, 9, 5)] };
  const r = medir(desenho);
  perto(r.de(2).v, 10);
  perto(r.de(0).i, 0.33333);
  igual(r.equacoes.sobra < 1e-9, true);
});
teste("amperímetro, voltímetro, resistência interna, indutor e capacitor", () => {
  const desenho = { pecas: [P("V", 0, 0, 0, 5, 12, { interna: "1" }), P("amperimetro", 0, 0, 5, 0), P("R", 5, 0, 5, 5, 5), P("L", 5, 5, 0, 5, 1), P("voltimetro", 5, 0, 9, 5), P("fio", 9, 5, 5, 5), P("C", 9, 0, 9, 5, 1), P("fio", 9, 0, 5, 0)] };
  const r = medir(desenho);
  perto(r.de(1).i, 2);
  perto(r.de(4).v, 10);
  perto(r.de(3).i, 2);
  igual([r.de(3).v, r.de(6).i], [0, 0]);
  perto(r.de(6).v, 10);
});
teste("correntes nos fios obedecem à lei dos nós", () => {
  const desenho = exemplo("Duas baterias");
  const r = medir(desenho);
  const fios = Eletrica.nosFios(desenho, r.lida, new Map([...r.porId].map(([id, m]) => [id, m.i])));
  igual(fios.length, 2);
  perto(-fios[0].i, 2.30769); // no fio de baixo, volta para o − da bateria de 12 V
  perto(fios[1].i, -0.46154);
});
teste("recusas de Kirchhoff", () => {
  const erro = pecas => Kirchhoff.resolver({ pecas }, LETRAS).erro || "";
  igual(/baterias ideais diferentes/.test(erro([P("V", 0, 0, 0, 5, 9), P("V", 3, 0, 3, 5, 6), P("fio", 0, 0, 3, 0), P("fio", 0, 5, 3, 5)])), true);
  igual(/curto/.test(erro([P("V", 0, 0, 0, 5, 9), P("fio", 0, 0, 3, 0), P("fio", 3, 0, 3, 5), P("fio", 3, 5, 0, 5)])), true);
  igual(/caminho/.test(erro([P("I", 0, 0, 0, 5, 1), P("R", 0, 0, 3, 0, 1)])), true);
  igual(/bateria ou uma fonte/.test(erro([P("R", 0, 0, 3, 0, 1)])), true);
  // Duas partes separadas: cada uma com a própria referência.
  const r = medir({ pecas: [P("V", 0, 0, 0, 5, 9), P("R", 0, 0, 0, 5, 3, { x1: 2, x2: 2 }), P("fio", 0, 0, 2, 0), P("fio", 0, 5, 2, 5), P("V", 10, 0, 10, 5, 4), P("R", 12, 0, 12, 5, 2), P("fio", 10, 0, 12, 0), P("fio", 10, 5, 12, 5)] });
  perto(r.de(1).i, 3);
  perto(r.de(5).i, 2);
});

// ---- No tempo
const volta = (...pecas) => ({ pecas });
const noTempo = (desenho, duracao) => {
  const r = Tempo.resolver(desenho, LETRAS, duracao);
  if (r.erro) throw new Error(r.erro);
  return { ...r, em: (k, chave, t) => Tempo.em(r, desenho.pecas[k].id, chave, t) };
};
teste("RC: 6,32121 V em 1 ms", () => {
  const r = noTempo(volta(P("V", 0, 0, 0, 5, 10), P("R", 0, 0, 5, 0, 1000), P("C", 5, 0, 5, 5, "0.000001"), P("fio", 5, 5, 0, 5)));
  perto(r.em(2, "v", 1e-3), 6.32121, 1e-3);
  perto(r.duracao, 5e-3);
  perto(r.em(1, "i", 0), 0.01, 1e-3);
  igual(r.preciso, true);
  const conta = Tempo.primeiraOrdem(r);
  perto(conta.tau, 1e-3, 1e-6);
  perto(conta.final, 10, 1e-6);
});
teste("RL: 1,26424 A em 20 ms", () => {
  const r = noTempo(volta(P("V", 0, 0, 0, 5, 10), P("R", 0, 0, 5, 0, 5), P("L", 5, 0, 5, 5, "0.1"), P("fio", 5, 5, 0, 5)));
  perto(r.em(2, "i", 0.02), 1.26424, 1e-3);
  perto(Tempo.primeiraOrdem(r).tau, 0.02, 1e-6);
});
teste("carga com a chave; e descarga com ela desenhada fechada", () => {
  const desenho = exemplo("Carga e descarga de um capacitor");
  const r = noTempo(desenho);
  perto(r.em(3, "v", 2e-3), 5.05696, 1e-3);
  perto(r.em(3, "v", 5e-3), 7.34332, 1e-3);
  const conta = Tempo.primeiraOrdem(r);
  perto(conta.final, 8, 1e-6);
  perto(conta.tau, 2e-3, 1e-6);
  desenho.pecas[1].fechada = true;
  const d = noTempo(desenho);
  perto(d.em(3, "v", 0), 8, 1e-3);
  perto(d.em(3, "v", 6e-3), 8 / Math.E, 1e-3);
});
teste("RLC em série: os três tipos", () => {
  const casos = [[50, "subamortecido", [3.92945, 66.2692, 10.70645, 58.5, 10.36551, -29.3448]], [200, "crítico", [2.64241, 36.7879, 5.93994, 27.0671, 9.59572, 3.36897]], [1000, "superamortecido", [0.86766, 9.22503, 1.74514, 8.33910, 3.90335, 6.15887]]];
  for (const [ohms, tipo, valores] of casos) {
    const desenho = exemplo("RLC em série, no tempo");
    desenho.pecas[1].valor = Valores.novo(ohms);
    const r = noTempo(desenho);
    [1e-4, 2e-4, 5e-4].forEach((t, n) => {
      perto(r.em(3, "v", t), valores[2 * n], 1e-3);
      perto(r.em(3, "i", t) * 1000, valores[2 * n + 1], 1e-3);
    });
    const conta = Tempo.segundaOrdem(r);
    igual(conta.tipo, tipo);
    perto(conta.final, 10, 1e-9);
    if (tipo === "subamortecido") perto(conta.envoltoria, 10.3280, 1e-4);
  }
});
teste("o que não pode saltar: recusas no tempo", () => {
  const erro = pecas => Tempo.resolver({ pecas }, LETRAS).erro || "";
  // Capacitor carregado ligado a outro vazio por uma chave.
  igual(/junta capacitores/.test(erro([P("C", 0, 0, 0, 5, "0.000001", { inicial: "0.00001" }), P("chave", 0, 0, 5, 0, undefined, { fechada: false }), P("C", 5, 0, 5, 5, "0.000001"), P("fio", 5, 5, 0, 5)])), true);
  // Indutor com corrente cortado pela chave.
  igual(/corta a corrente/.test(erro([P("V", 0, 0, 0, 5, 10), P("chave", 0, 0, 3, 0, undefined, { fechada: true }), P("R", 3, 0, 6, 0, 5), P("L", 6, 0, 6, 5, "0.1"), P("fio", 6, 5, 0, 5)])), true);
  igual(/fonte ideal/.test(erro([P("V", 0, 0, 0, 5, 10), P("fio", 0, 0, 5, 0), P("C", 5, 0, 5, 5, "0.000001"), P("fio", 5, 5, 0, 5)])), true);
  igual(/capacitor ou um indutor/.test(erro([P("V", 0, 0, 0, 5, 10), P("R", 0, 0, 5, 0, 5), P("fio", 5, 0, 0, 5)])), true);
});
teste("energia se conserva em um LC", () => {
  const r = noTempo(volta(P("C", 0, 0, 0, 5, "0.000001", { inicial: "0.00001" }), P("fio", 0, 0, 5, 0), P("L", 5, 0, 5, 5, "0.01"), P("fio", 5, 5, 0, 5)));
  for (const parte of [0.3, 0.6, 1]) {
    const t = parte * r.duracao;
    perto(0.5e-6 * r.em(0, "v", t) ** 2 + 0.005 * r.em(2, "i", t) ** 2, 5e-5, 2e-3);
  }
});
teste("equilíbrio antes da chave com capacitores em série", () => {
  const desenho = { pecas: [P("V", 0, 0, 0, 5, 12), P("chave", 0, 0, 3, 0, undefined, { fechada: true }), P("R", 3, 0, 6, 0, 10), P("C", 6, 0, 6, 3, "0.000001"), P("C", 6, 3, 6, 5, "0.000002"), P("fio", 6, 5, 0, 5), P("R", 9, 0, 9, 5, 100), P("fio", 6, 0, 9, 0), P("fio", 6, 5, 9, 5)] };
  const { estado } = Tempo.comeco(desenho, LETRAS);
  const total = 12 * 100 / 110;
  perto(estado.get(desenho.pecas[3].id), total * 2 / 3, 1e-5);
  perto(estado.get(desenho.pecas[4].id), total / 3, 1e-5);
});

// ---- Alternada
const emAlternada = (desenho, f) => {
  const pronto = Alternada.preparar(desenho, LETRAS);
  if (pronto.erro) throw new Error(pronto.erro);
  const r = Alternada.resolver(pronto, f);
  if (r.erro) throw new Error(r.erro);
  return { ...r, pronto, de: k => r.porId.get(desenho.pecas[k].id) };
};
teste("RLC em série em três frequências", () => {
  const f0 = 1e4 / (2 * Math.PI);
  const casos = [[1000, 72.0224, 43.927, 7.20224, 4.52530, 11.46272, 0.259361], [f0, 100, 0, 10, 10, 10, 0.5], [3000, 59.3966, -53.561, 5.93966, 11.19599, 3.15109, 0.176398]];
  for (const [f, i, fase, vr, vl, vc, p] of casos) {
    const r = emAlternada(exemplo("RLC em série, alternada"), f);
    perto(Complexo.modulo(r.corrente) * 1000, i);
    perto(Complexo.fase(r.corrente), fase);
    [vr, vl, vc].forEach((v, n) => perto(Complexo.modulo(r.de(n + 1).v), v));
    perto(r.S[0], p);
  }
  const rlc = Alternada.rlcSerie(emAlternada(exemplo("RLC em série, alternada")).pronto.elementos);
  perto(rlc.f0, 1591.549);
  perto(rlc.Q, 1);
});
teste("R, L e C em paralelo a 60 Hz", () => {
  const desenho = { pecas: [P("CA", 0, 0, 0, 5, 10, { frequencia: "60", fase: "0" }), P("R", 0, 0, 5, 0, 100, { x1: 3, x2: 3, y2: 5 }), P("L", 6, 0, 6, 5, "0.5"), P("C", 9, 0, 9, 5, "0.00002"), P("fio", 0, 0, 9, 0), P("fio", 0, 5, 9, 5)] };
  const { Z } = emAlternada(desenho);
  perto(Z[0], 95.2438);
  perto(Z[1], -21.2837);
  perto(Complexo.modulo(Z), 97.5929);
  perto(Complexo.fase(Z), -12.597);
});
teste("escada LC infinita: passa embaixo, bloqueia em cima", () => {
  const casos = [[1000, 31.4663, 3.1416], [5000, 27.4456, 15.7080], [15000, 0, 82.0618]];
  for (const [f, re, im] of casos) {
    const { Z } = emAlternada(exemplo("Escada LC infinita"), f);
    perto(Z[0], re, re ? 1e-4 : 1e-3);
    perto(Z[1], im);
  }
  const curva = Alternada.varrer(Alternada.preparar(exemplo("Escada LC infinita"), LETRAS), 5000);
  const corte = curva.find(p => p.re < 0.01 * p.z).f;
  perto(corte, 10065.8, 0.03);
});
teste("varredura acha a ressonância", () => {
  const pronto = Alternada.preparar(exemplo("RLC em série, alternada"), LETRAS);
  const curva = Alternada.varrer(pronto, 1000);
  igual(curva.length, 400);
  const achadas = Alternada.ressonancias(pronto, curva);
  igual(achadas.length, 1);
  perto(achadas[0], 1591.549, 1e-6);
});
teste("recusas da alternada", () => {
  const erro = pecas => Alternada.preparar({ pecas }, LETRAS).erro || "";
  const ca = (x, f) => P("CA", x, 0, x, 5, 10, { frequencia: f, fase: "0" });
  igual(/frequências diferentes/.test(erro([ca(0, "60"), ca(4, "50"), P("R", 0, 0, 4, 0, 1), P("fio", 0, 5, 4, 5)])), true);
  igual(/fonte contínua/.test(erro([ca(0, "60"), P("V", 4, 0, 4, 5, 9), P("R", 0, 0, 4, 0, 1), P("fio", 0, 5, 4, 5)])), true);
  igual(/fonte alternada/.test(erro([P("R", 0, 0, 4, 0, 1)])), true);
});
teste("cada exemplo abre sem erro na conta que serve a ele", () => {
  const motores = { equivalente: desenho => Leitura.rapida(desenho), kirchhoff: desenho => Kirchhoff.resolver(desenho, LETRAS), tempo: desenho => Tempo.resolver(desenho, LETRAS), alternada: desenho => Alternada.preparar(desenho, LETRAS) };
  const comFonte = { "Duas baterias": "kirchhoff", "Carga e descarga de um capacitor": "tempo", "RLC em série, no tempo": "tempo", "RLC em série, alternada": "alternada", "Escada LC infinita": "alternada" };
  for (const { nome, malha } of Exemplos) {
    if (malha) continue;
    const desenho = exemplo(nome);
    igual(Ligacoes.ler(desenho).erros, []);
    const conta = Analise.vistas(desenho)[0] || "equivalente";
    igual([nome, conta], [nome, comFonte[nome] || "equivalente"]);
    const { erro } = motores[conta](desenho);
    if (erro) throw new Error(`${nome}: ${erro}`);
  }
});
teste("a conta sai do desenho, sem escolher modo", () => {
  const r = P("R", 0, 0, 4, 0, 1);
  const c = P("C", 4, 0, 4, 5, "0.001");
  const v = P("V", 0, 0, 0, 5, 9);
  const ca = f => P("CA", 0, 0, 0, 5, 10, { frequencia: f, fase: "0" });
  const chave = { ...P("fio", 0, 5, 4, 5), tipo: "chave", fechada: false };
  const semFim = { ...P("fio", 8, 0, 8, 5), tipo: "semFim" };
  const vistas = (...pecas) => Analise.vistas({ pecas });
  igual(vistas(r, c), []);
  igual(vistas(r, { ...c, inicial: "0" }), []);
  igual(vistas(r, { ...c, inicial: "0.01" }), ["tempo"]);
  igual(vistas(r, v), ["kirchhoff"]);
  igual(vistas(r, v, chave), ["kirchhoff"]);
  igual(vistas(r, c, v), ["tempo", "kirchhoff"]);
  igual(vistas(r, ca("60")), ["alternada"]);
  igual(vistas(r, c, ca("60")), ["alternada", "tempo"]);
  igual(vistas(r, c, ca("60"), chave), ["tempo", "alternada"]);
  igual(vistas(r, ca("60"), ca("60.0")), ["alternada"]);
  igual(vistas(r, ca("60"), ca("50")), ["tempo"]);
  igual(vistas(r, ca("60"), v), ["tempo"]);
  igual(vistas(r, c, ca("60"), semFim), ["alternada"]);
  igual([Analise.podeSoltar({ pecas: [r, c] }), Analise.podeSoltar({ pecas: [c] }), Analise.podeSoltar({ pecas: [r, c, v] })], [true, false, false]);
});
teste("fonte contínua e alternada juntas, só com resistores", () => {
  // 9 V e 10 V·sen(2π·50t) em série com 100 Ω.
  const desenho = { pecas: Pecas.numerar([P("V", 0, 0, 0, 5, 9), P("CA", 4, 0, 0, 0, 10, { frequencia: "50", fase: "0" }), P("R", 4, 0, 4, 5, 100), P("fio", 0, 5, 4, 5)]), A: null, B: null };
  const r = Tempo.resolver(desenho, LETRAS);
  igual(r.erro, undefined);
  perto(Tempo.em(r, "p3", "v", 0), 9, 1e-6);
  perto(Tempo.em(r, "p3", "v", 0.005), 19, 1e-4);
  perto(Tempo.em(r, "p3", "i", 0.015), -0.01, 1e-3);
});
teste("peças: trocar o tipo no mesmo lugar", () => {
  const desenho = { ...Pecas.vazio(), pecas: Pecas.numerar([P("R", 0, 0, 4, 0, 220), { ...P("R", 4, 0, 4, 4, 1), s: 0.3 }, P("V", 0, 0, 0, 4, 5)]) };
  const troca = (id, tipo, onde = desenho) => Pecas.trocarTipo(onde, onde.pecas.find(peca => peca.id === id), tipo);
  const v = troca("p2", "V");
  igual([v.id, v.tipo, v.numero, v.x1, v.y1, v.x2, v.y2, v.s, v.interna], ["p2", "V", 2, 4, 0, 4, 4, 0.3, "0"]);
  igual(troca("p1", "lampada").valor.n, "220");
  const ca = troca("p3", "CA");
  igual([ca.valor.n, ca.frequencia, ca.interna], ["5", "60", undefined]);
  // Ida e volta: o número volta a ser o mesmo.
  const ido = { ...desenho, pecas: desenho.pecas.map(peca => (peca.id === "p1" ? troca("p1", "V") : peca)) };
  igual(Pecas.nomeDe(troca("p1", "R", ido)), "R₁");
  igual(Pecas.cabe(Pecas.trocarTipo(desenho, { ...P("fio", 0, 9, 1, 9), id: "p9" }, "R")), false);
});

teste("peças: numerar, nova peça, girar e copiar", () => {
  const desenho = { ...Pecas.vazio(), pecas: Pecas.numerar([P("R", 0, 0, 4, 0, 1), P("R", 4, 0, 8, 0, 1)]) };
  igual(desenho.pecas.map(Pecas.nomeDe), ["R₁", "R₂"]);
  const c = Pecas.nova(desenho, "R", 0, 4, 4, 4);
  igual([c.id, c.numero, c.valor.letra], ["p3", 3, null]);
  const [r] = desenho.pecas;
  const trocada = Pecas.girar(desenho, r);
  igual([trocada.x1, trocada.x2], [4, 0]);
  const so = Pecas.girar({ pecas: [r] }, r);
  igual([so.x1, so.y1, so.x2, so.y2], [0, 0, 0, 4]);
  const copia = Pecas.copiar(desenho, r);
  igual([copia.y1 > 0, copia.numero, copia.valor.n === r.valor.n], [true, 3, true]);
});
teste("peças: mover um nó leva as pontas e o terminal", () => {
  const desenho = { pecas: Pecas.numerar([P("R", 0, 0, 4, 0, 1), P("R", 4, 0, 8, 0, 1)]), A: { x: 4, y: 0 }, B: null };
  const novo = Pecas.moverNo(desenho, 4, 0, 4, 3);
  igual([novo.pecas[0].y2, novo.pecas[1].y1, novo.A.y, desenho.A.y], [3, 3, 3, 0]);
  igual(Pecas.moverNo(desenho, 4, 0, 1, 0), null);
});
teste("peças: arquivo guardado volta igual, e arquivo ruim é recusado", () => {
  for (const { desenho, malha } of Exemplos) {
    if (malha) continue;
    const inteiro = { ...Pecas.vazio(), ...desenho, pecas: Pecas.numerar(desenho.pecas) };
    const volta = Pecas.conferir(JSON.parse(JSON.stringify(inteiro)));
    igual(volta.erro, undefined);
    igual(volta.desenho.pecas.map(p => [p.tipo, p.x1, p.y1, p.x2, p.y2, p.valor?.n, p.numero]), inteiro.pecas.map(p => [p.tipo, p.x1, p.y1, p.x2, p.y2, p.valor?.n, p.numero]));
  }
  const ruim = peca => Boolean(Pecas.conferir({ pecas: [peca] }).erro);
  igual([null, 5, {}, { pecas: "x" }].map(dado => Boolean(Pecas.conferir(dado).erro)), [true, true, true, true]);
  igual(ruim({ ...P("R", 0, 0, 4, 0, 1), tipo: "constructor" }), true);
  igual(ruim(P("R", 0, 0, 1, 0, 1)), true);
  igual(ruim(P("R", 0.5, 0, 4, 0, 1)), true);
  igual(ruim({ ...P("R", 0, 0, 4, 0, 1), valor: { n: "-3", letra: null } }), true);
  igual(ruim({ ...P("CA", 0, 0, 4, 0, 1), frequencia: "0" }), true);
});

const lista = document.querySelector("#lista");
let falhas = 0;
for (const { nome, funcao } of testes) {
  const item = document.createElement("li");
  try {
    funcao();
    item.textContent = `certo: ${nome}`;
  } catch (erro) {
    falhas++;
    item.textContent = `FALHOU: ${nome}. ${erro.message}`;
  }
  lista.append(item);
}
document.querySelector("#resumo").textContent = `${testes.length} testes, ${falhas} falhas`;

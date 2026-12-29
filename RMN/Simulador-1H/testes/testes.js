// Testes do Simulador de ¹H. Rodam em testes.html e no Node, com `node testes/rodar.js`.
const TESTES = [];
const teste = (nome, corpo) => TESTES.push({ nome, corpo });

function confere(condicao, mensagem) {
  if (!condicao) throw new Error(mensagem);
}
function perto(valor, esperado, tolerancia, oque) {
  confere(Math.abs(valor - esperado) <= tolerancia, `${oque}: ${valor}, esperado ${esperado} ± ${tolerancia}`);
}
function recusa(corpo, trecho) {
  try {
    corpo();
  } catch (erro) {
    confere(erro instanceof Spins.ErroDeSistema, `erro inesperado: ${erro}`);
    confere(erro.message.includes(trecho), `mensagem "${erro.message}" sem "${trecho}"`);
    return;
  }
  throw new Error(`aceitou o que devia recusar (${trecho})`);
}

const area = (linhas) => linhas.reduce((soma, l) => soma + l.area, 0);
const matriz = (n, pares) => {
  const J = Array.from({ length: n }, () => Array(n).fill(0));
  for (const [i, j, valor] of pares) J[i][j] = J[j][i] = valor;
  return J;
};
const hs = (...deltas) => deltas.map((delta) => ({ delta, n: 1 }));

// Junta as linhas a até 0,002 Hz uma da outra, sem olhar o grupo.
function juntar(linhas) {
  const juntas = [];
  for (const { hz, area } of [...linhas].sort((a, b) => a.hz - b.hz)) {
    const ultima = juntas.at(-1);
    if (ultima && hz - ultima.hz < 0.002) {
      const soma = ultima.area + area;
      if (Math.abs(soma) > 1e-9) ultima.hz = (ultima.hz * ultima.area + hz * area) / soma;
      ultima.area = soma;
    } else juntas.push({ hz, area });
  }
  return juntas.filter((l) => Math.abs(l.area) > 1e-4);
}

// Compara as curvas, que não dependem de como linhas quase iguais foram juntadas.
// Devolve a maior diferença como fração do pico mais alto da segunda.
function diferenca(a, b, faixa) {
  const opcoes = { campo: 100, largura: 0.5, pontos: 20000, ...faixa };
  const [x, y] = [Spins.curva(a, opcoes), Spins.curva(b, opcoes)];
  return x.reduce((maior, v, k) => Math.max(maior, Math.abs(v - y[k])), 0) / Math.max(...y);
}

const AB = [hs(1.1, 0.9), matriz(2, [[0, 1, 10]])];
const ETILA = [[{ delta: 4.12, n: 2 }, { delta: 1.26, n: 3 }], matriz(2, [[0, 1, 7.1]])];

teste("AB segue a fórmula exata", () => {
  const linhas = juntar(Spins.linhas(...AB, 100).linhas);
  confere(linhas.length === 4, `${linhas.length} linhas`);
  [[83.82, 0.276], [93.82, 0.724], [106.18, 0.724], [116.18, 0.276]].forEach(([hz, area], i) => {
    perto(linhas[i].hz, hz, 0.01, "posição");
    perto(linhas[i].area, area, 0.001, "área");
  });
});

teste("o sinal de J não muda o AB", () => {
  const trocado = Spins.linhas(AB[0], matriz(2, [[0, 1, -10]]), 100).linhas;
  perto(diferenca(trocado, Spins.linhas(...AB, 100).linhas, { de: 2, ate: 0 }), 0, 1e-9, "diferença");
});

teste("etila a 400 MHz dá quarteto e tripleto", () => {
  const { linhas, aproximado } = Spins.linhas(...ETILA, 400);
  confere(!aproximado, "não devia ser aproximado");
  const perto1 = (ppm, deslocamento) =>
    area(linhas.filter((l) => Math.abs(l.hz - ppm * 400 - deslocamento * 7.1) < 1));
  [-1.5, -0.5, 0.5, 1.5].forEach((d, i) => perto(perto1(4.12, d), [0.25, 0.75, 0.75, 0.25][i], 0.03, "quarteto"));
  [-1, 0, 1].forEach((d, i) => perto(perto1(1.26, d), [0.75, 1.5, 0.75][i], 0.03, "tripleto"));
});

for (const { nome, deltas, J, campo, linhas } of REFERENCIA) {
  teste(`${nome} é igual ao segundo programa`, () => {
    const minhas = Spins.linhas(hs(...deltas), J, campo).linhas;
    const outras = linhas.map(([hz, area]) => ({ hz, area }));
    perto(area(minhas), deltas.length, 1e-6, "área total");
    perto(diferenca(minhas, outras, { campo, largura: 0.1, de: 8, ate: 0, pontos: 40000 }), 0, 0.002, "diferença");
    // Cada linha forte e isolada da referência tem uma minha no mesmo lugar.
    const juntas = juntar(minhas);
    outras.forEach((l, i) => {
      const isolada = [outras[i - 1], outras[i + 1]].every((v) => !v || Math.abs(v.hz - l.hz) > 0.05);
      if (!isolada || l.area < 0.01) return;
      const minha = juntas.filter((m) => Math.abs(m.hz - l.hz) < 0.01);
      perto(area(minha), l.area, 0.002, `área em ${l.hz} Hz`);
    });
  });
}

teste("um grupo de 3 H é igual a 3 H soltos", () => {
  const junto = Spins.linhas([{ delta: 1.5, n: 2 }, { delta: 1.2, n: 3 }], matriz(2, [[0, 1, 7]]), 100).linhas;
  const J = matriz(5, [0, 1].flatMap((a) => [2, 3, 4].map((b) => [a, b, 7])));
  const solto = Spins.linhas(hs(1.5, 1.5, 1.2, 1.2, 1.2), J, 100).linhas;
  perto(diferenca(junto, solto, { de: 3, ate: 0 }), 0, 1e-6, "diferença");
});

teste("dois H com o mesmo δ dão uma linha só", () => {
  const linhas = juntar(Spins.linhas(hs(2, 2), matriz(2, [[0, 1, 12]]), 400).linhas);
  confere(linhas.length === 1, `${linhas.length} linhas`);
  perto(linhas[0].hz, 800, 1e-6, "posição");
  perto(linhas[0].area, 2, 1e-6, "área");
});

teste("componentes separados são a soma dos dois", () => {
  const J = matriz(4, [[0, 2, 10], [1, 3, 7]]);
  const tudo = Spins.linhas([...hs(1.1, 5), { delta: 0.9, n: 1 }, { delta: 3, n: 3 }], J, 100).linhas;
  const soma = [
    ...Spins.linhas(...AB, 100).linhas,
    ...Spins.linhas([{ delta: 5, n: 1 }, { delta: 3, n: 3 }], matriz(2, [[0, 1, 7]]), 100).linhas,
  ];
  perto(diferenca(tudo, soma, { de: 6, ate: 0 }), 0, 1e-6, "diferença");
});

teste("a área de cada grupo é o número de H", () => {
  const grupos = [{ delta: 1.3, n: 3 }, { delta: 1.5, n: 2 }, { delta: 1.6, n: 1 }, { delta: 7, n: 9 }];
  const { linhas } = Spins.linhas(grupos, matriz(4, [[0, 1, 7], [1, 2, 6]]), 60);
  grupos.forEach(({ n }, g) => perto(area(linhas.filter((l) => l.grupo === g)), n, 1e-6, `grupo ${g}`));
});

const CADEIA = 11;
const cadeia = (n) => [
  hs(...Array.from({ length: n }, (_, i) => 1 + ((i * 7) % n) * 0.35)),
  matriz(n, Array.from({ length: n - 1 }, (_, i) => [i, i + 1, 5 + (i % 4)])),
];

teste("cadeia de 11 H: o cálculo aproximado fica perto do completo", () => {
  const completo = Spins.linhas(...cadeia(CADEIA), 200, { completoAte: 2 ** 11 });
  const aproximado = Spins.linhas(...cadeia(CADEIA), 200);
  confere(!completo.aproximado && aproximado.aproximado, "aviso de aproximação errado");
  perto(area(aproximado.linhas), CADEIA, 1e-6, "área");
  perto(diferenca(aproximado.linhas, completo.linhas, { campo: 200, largura: 1, de: 6, ate: 0 }), 0, 0.03, "diferença");
});

teste("sistema grande não perde nenhum J direto", () => {
  // CH com dois grupos de 6 H e três CH, longe de tudo: os vizinhos não cabem no pedaço.
  const grupos = [
    { delta: 4, n: 1 }, { delta: 1, n: 6 }, { delta: 2, n: 6 }, ...hs(6, 7, 8, 9, 9.5, 10),
  ];
  const J = matriz(9, [[0, 1, 7], [0, 2, 4], [0, 3, 3], [0, 4, 5], [0, 5, 11], [3, 6, 8], [4, 7, 8], [5, 8, 8]]);
  const { linhas, aproximado } = Spins.linhas(grupos, J, 5000);
  confere(aproximado, "devia ser aproximado");
  const doCH = linhas.filter((l) => l.grupo === 0 && Math.abs(l.hz - 20000) < 500 && l.area > 1e-6).map((l) => l.hz);
  perto(Math.max(...doCH) - Math.min(...doCH), 6 * 7 + 6 * 4 + 3 + 5 + 11, 0.1, "largura do multipleto");
  perto(area(linhas.filter((l) => l.grupo === 0)), 1, 1e-6, "área");
});

teste("sistema de 40 H termina em menos de 5 s", () => {
  const inicio = Date.now();
  const { linhas } = Spins.linhas(...cadeia(40), 400);
  perto(area(linhas), 40, 1e-5, "área");
  confere(Date.now() - inicio < 5000, `${Date.now() - inicio} ms`);
});

teste("a curva tem a área e a largura certas", () => {
  const opcoes = { campo: 100, largura: 2, de: 11, ate: 9, pontos: 20001 };
  const y = Spins.curva([{ hz: 1000, area: 3, grupo: 0 }], opcoes);
  const passo = 200 / 20000; // Hz
  const topo = Math.max(...y);
  perto(y.reduce((s, v) => s + v, 0) * passo, 3, 0.03, "área");
  perto(y.indexOf(topo), 10000, 0, "posição do pico");
  perto(y.filter((v) => v >= topo / 2).length * passo, 2, 0.03, "largura");
});

teste("entradas inválidas são recusadas com motivo", () => {
  recusa(() => Spins.linhas([], [], 400), "sinal");
  recusa(() => Spins.linhas(hs(NaN), [[0]], 400), "δ");
  recusa(() => Spins.linhas([{ delta: 1, n: 1.5 }], [[0]], 400), "número de H");
  recusa(() => Spins.linhas([{ delta: 1, n: 0 }], [[0]], 400), "número de H");
  recusa(() => Spins.linhas(hs(1, 2), [[0, NaN], [NaN, 0]], 400), "J");
  recusa(() => Spins.linhas(hs(1, 2), [[0, 7], [6, 0]], 400), "J");
  recusa(() => Spins.linhas(hs(1), [[0]], 0), "campo");
});

teste("lê número com vírgula ou ponto e recusa o resto", () => {
  confere(Sinais.lerNumero("7,06") === 7.06 && Sinais.lerNumero(" 7.06 ") === 7.06 && Sinais.lerNumero("-12") === -12, "número certo recusado");
  for (const texto of ["", "abc", "7,0,6", "1e3", "7 06", "-", "Infinity"]) {
    confere(Sinais.lerNumero(texto) === null, `aceitou "${texto}"`);
  }
});

teste("remover o sinal do meio mantém os J dos outros", () => {
  const s = Sinais.criar([{ delta: 1, n: 1 }, { delta: 2, n: 2 }, { delta: 3, n: 3 }], matriz(3, [[0, 1, 5], [1, 2, 6], [0, 2, 7]]));
  s.remover(1);
  confere(s.itens.map((i) => i.letra).join() === "A,C", `letras ${s.itens.map((i) => i.letra)}`);
  confere(s.J.length === 2 && s.J[0][1] === 7 && s.J[1][0] === 7, JSON.stringify(s.J));
  s.acrescentar();
  confere(s.itens[2].letra === "B", "a letra livre volta a ser usada");
  confere(s.J.length === 3 && s.J.every((linha) => linha.length === 3), "matriz torta");
});

teste("mudar um sinal valida e não perde o valor anterior", () => {
  const s = Sinais.criar([{ delta: 1, n: 1 }, { delta: 2, n: 2 }], matriz(2, [[0, 1, 5]]));
  confere(s.mudar(0, "delta", "7,5") === null && s.itens[0].delta === 7.5, "δ não mudou");
  confere(s.mudarJ(1, 0, "8,5") === null && s.J[0][1] === 8.5 && s.J[1][0] === 8.5, "J não é simétrico");
  confere(s.mudarJ(0, 1, "") === null && s.J[0][1] === 0, "J vazio devia valer zero");
  s.mudarJ(0, 1, "8,5");
  for (const texto of ["", "abc", "80"]) confere(s.mudar(0, "delta", texto), `aceitou δ "${texto}"`);
  for (const texto of ["", "0", "1,5", "-1", "61"]) confere(s.mudar(0, "n", texto), `aceitou n "${texto}"`);
  for (const texto of ["x", "500"]) confere(s.mudarJ(0, 1, texto), `aceitou J "${texto}"`);
  confere(s.itens[0].delta === 7.5 && s.itens[0].n === 1 && s.J[0][1] === 8.5, "o valor antigo se perdeu");
});

teste("as letras passam de Z", () => {
  const s = Sinais.criar();
  for (let i = 0; i < 28; i++) s.acrescentar();
  confere(s.itens[25].letra === "Z" && s.itens[26].letra === "A2" && s.itens[27].letra === "B2", s.itens.map((i) => i.letra).join());
});

teste("os exemplos são sistemas válidos", () => {
  for (const { nome, itens, J } of Sinais.EXEMPLOS) confere(Spins.linhas(itens, J, 400).linhas.length > 0, nome);
});

teste("segunda ordem: acha o par mais forte e o par AA′", () => {
  const ab = [hs(7.2, 7.06), matriz(2, [[0, 1, 8.5]])];
  perto(Sinais.segundaOrdem(...ab, 60).razao, 0.988, 0.001, "Δν/J a 60 MHz");
  confere(Sinais.segundaOrdem(...ab, 800) === null, "800 MHz é primeira ordem");
  confere(Sinais.segundaOrdem(hs(2, 2), matriz(2, [[0, 1, 12]]), 60) === null, "dois H iguais não têm segunda ordem");
  const aaxx = REFERENCIA.find((r) => r.nome === "AA'XX'");
  confere(Sinais.segundaOrdem(hs(...aaxx.deltas), aaxx.J, 800).razao === 0, "AA′XX′ continua de segunda ordem em campo alto");
});

teste("o eixo escolhe passos redondos", () => {
  confere(Grafico.passo(10, 1100) === 0.5 && Grafico.passo(0.5, 1100) === 0.05 && Grafico.passo(10, 330) === 2,
    [Grafico.passo(10, 1100), Grafico.passo(0.5, 1100), Grafico.passo(10, 330)].join());
});

// ---- Molécula ----

const molecula = (smiles) => {
  const mol = OCL.Molecule.fromSmiles(smiles);
  return Ambiente.chaves(mol, OCL);
};
const conjunto = (chaves) => [...chaves.values()].map((lista) => lista.join()).sort().join("|");
// "7,73 1H" de cada sinal, e o J entre dois sinais pela posição na lista.
const sinalDe = (previsto, tipo) => previsto.sinais.filter((s) => s.tipo === tipo);
function entreSinais(previsto, a, b) {
  const valores = new Set();
  for (const x of a.grupos) for (const y of b.grupos) if (x !== y) valores.add(previsto.J[x][y]?.hz ?? 0);
  return [...valores].sort((x, y) => y - x);
}

teste("o ambiente não depende da ordem dos átomos nem da fórmula de Kekulé", () => {
  confere(conjunto(molecula("CCOC(=O)/C=C/c1ccccc1")) === conjunto(molecula("c1cccc(c1)/C=C/C(OCC)=O")), "outra ordem, outras chaves");
  confere(conjunto(molecula("CC1=CC=CC=C1C")) === conjunto(molecula("CC1=C(C)C=CC=C1")), "outra Kekulé, outras chaves");
  confere(conjunto(molecula("[H]C([H])([H])O[H]")) === conjunto(molecula("CO")), "H escritos mudam as chaves");
  confere(conjunto(molecula("CCO")) !== conjunto(molecula("CCN")), "moléculas diferentes com as mesmas chaves");
});

teste("a tabela de δ erra até 0,30 ppm em média na validação cruzada", () => {
  const { erro, moleculas } = DESLOCAMENTOS;
  confere(erro.carbono.medio <= 0.3, `erro médio de ${erro.carbono.medio} ppm`);
  confere(erro.carbono.n > 100000 && moleculas > 16000, "poucos dados");
  const [boa, media, baixa] = ["boa", "média", "baixa"].map((c) => erro[`carbono, confiança ${c}`].medio);
  confere(boa < media && media < baixa, `a confiança não acompanha o erro: ${boa}, ${media}, ${baixa}`);
});

teste("acetato de etila: quarteto, tripleto e simpleto", () => {
  const p = Previsao.prever("CCOC(C)=O");
  const [ch2, acetila, ch3] = p.sinais;
  confere(p.sinais.map((s) => s.n).join() === "2,3,3", p.sinais.map((s) => s.n).join());
  perto(ch2.delta, 4.12, 0.2, "OCH₂");
  perto(acetila.delta, 2.04, 0.15, "acetila");
  perto(ch3.delta, 1.26, 0.15, "CH₃");
  confere(entreSinais(p, ch2, ch3).join() === "7" && entreSinais(p, ch2, acetila).join() === "0", "J");
  const grupos = p.grupos.map(({ n, sinal }) => ({ n, delta: p.sinais[sinal].delta }));
  const { linhas } = Spins.linhas(grupos, p.J.map((l) => l.map((j) => j?.hz ?? 0)), 400);
  perto(area(linhas), 8, 1e-6, "área total");
});

teste("p-nitrotolueno: quatro núcleos em dois sinais, mais o CH₃", () => {
  const p = Previsao.prever("Cc1ccc(cc1)[N+](=O)[O-]");
  confere(p.sinais.length === 3 && p.grupos.length === 5, `${p.sinais.length} sinais e ${p.grupos.length} grupos`);
  const [a, b] = p.sinais;
  confere(a.n === 2 && b.n === 2 && a.delta > b.delta, "aromáticos");
  confere(entreSinais(p, a, b).join() === "7.8,0.5", `J ${entreSinais(p, a, b)}`);
});

teste("cinamato de etila: E tem 16 Hz, Z tem 10,5 Hz e sem indicação avisa", () => {
  const jotas = ["CCOC(=O)/C=C/c1ccccc1", "CCOC(=O)/C=C\\c1ccccc1", "CCOC(=O)C=Cc1ccccc1"].map((smiles) => {
    const p = Previsao.prever(smiles);
    const [x, y] = sinalDe(p, "=CH");
    return [entreSinais(p, x, y)[0], p.avisos.some((a) => a.includes("E ou Z"))];
  });
  confere(jotas.join() === "16,false,10.5,false,16,true", jotas.join());
});

teste("estireno: os dois H do =CH₂ têm δ e J próprios", () => {
  const p = Previsao.prever("C=Cc1ccccc1");
  const [x, y] = sinalDe(p, "=CH₂");
  const [ch] = sinalDe(p, "=CH");
  perto(x.delta, 5.74, 0.1, "H trans ao CH");
  perto(y.delta, 5.24, 0.1, "H cis ao CH");
  confere([entreSinais(p, x, ch), entreSinais(p, y, ch), entreSinais(p, x, y)].join() === "17,10.5,1.5", "J");
});

teste("cumeno: os 6 H das metilas são um núcleo só", () => {
  const p = Previsao.prever("CC(C)c1ccccc1");
  const ch3 = p.sinais.at(-1);
  confere(ch3.n === 6 && ch3.grupos.length === 1 && ch3.atomos.length === 2, JSON.stringify(ch3));
});

teste("OH não se acopla e tem confiança baixa", () => {
  const p = Previsao.prever("CCO");
  const [oh] = sinalDe(p, "OH");
  confere(oh.trocavel && oh.confianca === "baixa", JSON.stringify(oh));
  confere(p.J[oh.grupos[0]].every((j) => !j), "OH com J");
});

teste("anel saturado: J sem fonte e aviso", () => {
  const p = Previsao.prever("OC1CCCCC1");
  confere(p.J.flat().filter(Boolean).every((j) => j.fonte === null), "J de anel com fonte");
  confere(p.avisos.some((a) => a.includes("anel saturado")), "sem aviso");
});

teste("J em anéis: piridina, furano, ciclo-hexeno e ciclo-octeno", () => {
  const jotas = (smiles) => [...new Set(Previsao.prever(smiles).J.flat().map((j) => j?.hz ?? 0))];
  for (const hz of [4.93, 7.66]) confere(jotas("c1ccncc1").includes(hz), `piridina sem ${hz}`);
  for (const hz of [1.75, 3.3]) confere(jotas("c1ccoc1").includes(hz), `furano sem ${hz}`);
  confere(jotas("C1CCC=CC1").includes(9.8), "ciclo-hexeno");
  confere(jotas("C1CCCC=CCC1").includes(10.5) && !jotas("C1CCCC=CCC1").includes(16), "ciclo-octeno");
});

teste("molécula: avisos de ¹⁹F, ³¹P, deutério e diastereotópicos", () => {
  const avisa = (smiles, trecho) => confere(Previsao.prever(smiles).avisos?.some((a) => a.includes(trecho)), `${smiles} sem aviso de ${trecho}`);
  avisa("FCCF", "¹⁹F");
  avisa("C[C@H](O)F", "¹⁹F");
  avisa("CP(C)C", "³¹P");
  avisa("[2H]C([2H])([2H])C(C)=O", "deutérios");
  avisa("CC(C)[C@@H](N)C(=O)O", "estereocentro");
  avisa("CC(O)CC", "estereocentro");
  confere(!Previsao.prever("CCOC(C)=O").avisos.length, "aviso sem motivo");
  confere(Previsao.prever("[2H]C([2H])([2H])C(C)=O").sinais.every((s) => s.n === 3), "deutério contado como H");
});

teste("molécula: recusas com o motivo", () => {
  const casos = {
    "": "Escreva", "C1CC": "ler esse SMILES", "etanol": "ler esse SMILES", "C*": "indefinido",
    "[Na+].[Cl-]": "mais de uma", "CCO.Cl": "mais de uma", "ClC(Cl)(Cl)Cl": "não tem H", [`C${"C".repeat(60)}`]: "61 átomos",
  };
  for (const [smiles, trecho] of Object.entries(casos)) {
    const { motivo } = Previsao.prever(smiles);
    confere(motivo?.includes(trecho), `"${smiles}": ${motivo}`);
  }
});

teste("tabela da molécula: formas e J por vizinho", () => {
  const formas = (smiles, campo = 400) => {
    const m = Molecula.criar(Previsao.prever(smiles));
    return m.sinais.map((s, i) => `${s.letra} ${m.forma(i, campo).mult}`).join(", ");
  };
  confere(formas("CCOC(C)=O") === "A q, B s, C t", formas("CCOC(C)=O"));
  confere(formas("CC(C)Br") === "A sept, B d", formas("CC(C)Br"));
  confere(formas("CCOCC") === "A q, B t", formas("CCOCC"));
  confere(formas("Cc1ccc(cc1)[N+](=O)[O-]") === "A m, B m, C s", "aromáticos para");
  confere(formas("C=Cc1ccccc1").endsWith("D dd, E dd, F dd"), formas("C=Cc1ccccc1"));
  confere(formas("OC1CCCCC1").startsWith("A m, B sl"), formas("OC1CCCCC1"));
  const m = Molecula.criar(Previsao.prever("Cc1ccc(cc1)[N+](=O)[O-]"));
  confere(m.acoplados(0).every((p) => p.hz === null) && m.acoplados(2).length === 0, "J de anel para");
  confere(Molecula.criar(Previsao.prever("OC1CCCCC1")).acoplados(0)[0].incerto, "J de anel saturado sem marca");
});

teste("corrigir δ e J na molécula muda o sistema", () => {
  const m = Molecula.criar(Previsao.prever("CCOCC"));
  confere(m.mudarDelta(0, "abc") && m.mudarJ(0, 1, "") && m.sinais[0].delta === Previsao.prever("CCOCC").sinais[0].delta, "aceitou valor inválido");
  confere(m.mudarDelta(0, "3,5") === null && m.mudarJ(1, 0, "7,2") === null, "recusou valor válido");
  const { itens, J } = m.sistema();
  confere(itens.filter((x) => x.delta === 3.5).length === 2, "δ dos dois CH₂");
  confere(J.flat().filter((j) => j === 7.2).length === 4 && !J.flat().includes(7), JSON.stringify(J));
  confere(Previsao.prever("CCOCC").J.flat().some((j) => j?.hz === 7), "a correção vazou para a previsão");
  confere(Sinais.segundaOrdem(itens, J, 400) === null, "duas etilas separadas não têm segunda ordem");
});

teste("a faixa mostra o H que se divide em muitas linhas fracas", () => {
  const m = Molecula.criar(Previsao.prever("OC1CCCCC1"));
  const { itens, J } = m.sistema({ trocaveis: false });
  const { de, ate } = Grafico.faixaDe(Spins.linhas(itens, J, 400).linhas, 400);
  confere(de > 3.7 && de < 4 && ate < 1.4 && ate > 1, `${de} a ${ate}`);
});

teste("esconder OH tira o sinal do sistema", () => {
  const m = Molecula.criar(Previsao.prever("CCO"));
  confere(m.sistema().itens.length === 3 && m.sistema({ trocaveis: false }).itens.length === 2, "OH");
});

teste("a estrutura tem a letra de cada sinal", () => {
  for (const smiles of ["CCOC(=O)/C=C/c1ccccc1", "C=Cc1ccccc1", "CC", "CC(C)(C)O", "[H]OC", "C#C"]) {
    const m = Molecula.criar(Previsao.prever(smiles));
    const svg = Estrutura.svg(m.mol, m.sinais);
    confere(!/NaN|undefined|rgb\(/.test(svg) && svg.startsWith("<svg") && svg.includes("viewBox"), smiles);
    for (const { letra } of m.sinais) confere(new RegExp(`data-letras="[^"]*${letra}`).test(svg), `${smiles} sem ${letra}`);
  }
});

teste("H de mesmo δ sem outro vizinho dão simpleto, sem aviso de segunda ordem", () => {
  for (const smiles of ["c1ccccc1", "C1CCCCC1", "Cc1ccc(C)cc1", "C=C", "C=O"]) {
    const m = Molecula.criar(Previsao.prever(smiles));
    const { itens, J } = m.sistema();
    confere(m.sinais.every((_, i) => m.forma(i, 400).mult === "s"), smiles);
    confere(Sinais.segundaOrdem(itens, J, 400) === null, `${smiles}: segunda ordem`);
  }
});

teste("=CH₂ com os dois lados iguais é um sinal de 2 H", () => {
  const quantos = (smiles) => sinalDe(Previsao.prever(smiles), "=CH₂").map((s) => s.n).join();
  for (const smiles of ["C=C(C)C", "C=C1CCCCC1", "C=C=CC", "C=C=O", "C=O"]) confere(quantos(smiles) === "2", `${smiles}: ${quantos(smiles)}`);
  for (const smiles of ["C=CC", "C=C(C)Cl", "C=NC"]) confere(quantos(smiles) === "1,1", `${smiles}: ${quantos(smiles)}`);
});

teste("aleno, azuleno e isômero suposto", () => {
  const jotas = (smiles) => Previsao.prever(smiles).J.flat().filter(Boolean);
  confere(jotas("CC=C=C").some((j) => j.tipo === "alenico"), "aleno sem J");
  confere(jotas("c1ccc2cccc2cc1").some((j) => j.hz === 10), "azuleno");
  const avisos = (smiles) => Previsao.prever(smiles).avisos.filter((a) => a.includes("E ou Z")).join();
  confere(avisos("C1CCCC=CCC1").endsWith("usou Z."), avisos("C1CCCC=CCC1"));
  confere(avisos("CC=CCl").endsWith("usou E."), avisos("CC=CCl"));
  confere(!avisos("CC=NO") && !avisos("CC(Cl)=CC") && !avisos("C=C"), "aviso sem efeito no J");
});

teste("com pontos afastados, a curva conserva a área", () => {
  const linhas = [{ hz: 1000, area: 1, grupo: 0 }, { hz: 3000.7, area: 3, grupo: 1 }];
  const y = Spins.curva(linhas, { campo: 800, largura: 1, de: 5, ate: 0, pontos: 900 });
  const passo = 4000 / 899;
  const soma = (a, b) => y.slice(a, b).reduce((s, v) => s + v, 0) * passo;
  perto(soma(0, 450), 3, 0.02, "3 H");
  perto(soma(450, 900), 1, 0.02, "1 H");
});

teste("confiança boa pede 8 exemplos", () => {
  const [ch] = Previsao.prever("c1ccc2nccnc2c1").sinais;
  confere(ch.exemplos < 8 && ch.confianca === "média", JSON.stringify(ch));
});

// ---- Saídas ----

// O que a página faz ao escrever a listagem.
function listagemDe(molecula, campo) {
  const { itens, J } = molecula.sistema();
  const { linhas } = Spins.linhas(itens, J, campo);
  return { linhas, sinais: molecula.listagem(campo), lista: Saida.listar(molecula.listagem(campo), linhas, campo) };
}

teste("texto da listagem em português e em inglês", () => {
  const { lista } = listagemDe(Molecula.deSinais({ itens: Sinais.EXEMPLOS[0].itens, J: Sinais.EXEMPLOS[0].J }), 400);
  const pt = Saida.texto(lista, { campo: 400, idioma: "pt" });
  const en = Saida.texto(lista, { campo: 400, idioma: "en" });
  confere(pt === "RMN de ¹H simulado (400 MHz) δ 4,12 (q, J = 7,1 Hz, 2H), 1,26 (t, J = 7,1 Hz, 3H).", pt);
  confere(en === "Simulated ¹H NMR (400 MHz) δ 4.12 (q, J = 7.1 Hz, 2H), 1.26 (t, J = 7.1 Hz, 3H).", en);
});

teste("multipletos sobrepostos saem como um só, com a extensão", () => {
  const { lista } = listagemDe(Molecula.criar(Previsao.prever("CCOC(=O)/C=C/c1ccccc1")), 400);
  const texto = Saida.texto(lista, { campo: 400, idioma: "pt" });
  confere(/7,3\d–7,2\d \(m, 3H\)/.test(texto), texto);
  confere(texto.includes("6,36 (d, J = 16,0 Hz, 1H)"), texto);
  confere(lista.reduce((soma, s) => soma + s.n, 0) === 12, "número de H");
  const etanol = Saida.texto(listagemDe(Molecula.criar(Previsao.prever("CCO")), 400).lista, { campo: 400, idioma: "en" });
  confere(etanol.includes("(br s, 1H)"), etanol);
});

teste("δ corrigido sai no CSV sem a faixa da previsão", () => {
  const m = Molecula.criar(Previsao.prever("CCOC(C)=O"));
  m.mudarDelta(0, "5");
  const linha = Saida.csv(m.listagem(400)).split("\r\n")[1];
  confere(linha === "A;CH₂;5,000;;;corrigido;;q;7,0;2", linha);
});

teste("OH continua largo em Meus sinais, até ganhar um J", () => {
  const { itens, J } = Molecula.criar(Previsao.prever("CCO")).sistema();
  const s = Sinais.criar(itens, J);
  const oh = s.itens.findIndex((i) => i.trocavel);
  const formas = () => Molecula.deSinais(s).listagem(400).map((x) => x.mult).join();
  confere(formas().includes("sl"), formas());
  s.mudarJ(oh, 0, "5");
  confere(!formas().includes("sl"), formas());
});

teste("um multipleto que alcança outros dois junta os três", () => {
  const linhas = [[4, 3.9], [3.7, 3.6], [3.92, 3.68]].flatMap(([a, b], grupo) => [a, b].map((ppm) => ({ hz: ppm * 400, area: 0.5, grupo })));
  const sinais = [3.95, 3.65, 3.64].map((delta, k) => ({ delta, n: 1, mult: "m", j: [], grupos: [k] }));
  const lista = Saida.listar(sinais, linhas, 400);
  confere(lista.length === 1 && lista[0].n === 3, JSON.stringify(lista));
});

teste("AA′XX′ digitado tem dois multipletos de 2 H", () => {
  const { itens, J } = Sinais.EXEMPLOS[3];
  const { lista } = listagemDe(Molecula.deSinais({ itens, J }), 400);
  confere(lista.map((s) => `${s.mult}${s.n}`).join() === "m2,m2", JSON.stringify(lista));
  const dois = listagemDe(Molecula.deSinais({ itens: [{ delta: 3, n: 1 }, { delta: 3, n: 1 }, { delta: 5, n: 1 }], J: matriz(3, [[0, 2, 7]]) }), 400);
  confere(dois.lista[1].mult === "m", "formas diferentes no mesmo δ");
});

teste("CSV tem uma linha por sinal e nada que o Excel leia como fórmula", () => {
  const { sinais } = listagemDe(Molecula.criar(Previsao.prever("C=Cc1ccccc1")), 400);
  const linhas = Saida.csv(sinais).trim().split("\r\n");
  confere(linhas.length === 7 && linhas.every((l) => l.split(";").length === 10), linhas.join(" / "));
  confere(!/(^|;)[=+@]/m.test(linhas.join("\n")), "fórmula");
});

teste("JCAMP-DX: escala e número de pontos coerentes", () => {
  const { linhas } = Spins.linhas(...ETILA, 400);
  const texto = Saida.jcamp(linhas, { campo: 400, largura: 1, ...Grafico.faixaDe(linhas, 400) });
  const campo = (nome) => Number(texto.match(new RegExp(`##\\${nome}= ([-\\d.]+)`))[1]);
  const n = campo("NPOINTS");
  const y = texto.split("(X++(Y..Y))\r\n")[1].split("##END")[0].trim().split("\r\n").flatMap((l) => l.split(" ").slice(1).map(Number));
  confere(y.length === n, `${y.length} pontos, ${n} declarados`);
  const ppm = campo("$OFFSET") - (y.indexOf(1e7) * campo("$SWP")) / n / campo("$SF");
  perto(ppm, 1.26, 0.001, "maior pico");
  perto(campo("LASTX"), campo("FIRSTX") - (campo("$SWP") * (n - 1)) / n, 0.001, "LASTX");
});

teste("a imagem para papel leva o próprio estilo", () => {
  const svg = Saida.imagem('<svg xmlns="x" width="10" height="10"><path class="curva" d="M0 0"/></svg>');
  confere(svg.startsWith('<svg xmlns="x"') && svg.includes("<style>") && svg.includes('fill="#fff"'), svg);
});

function rodarTestes() {
  return TESTES.map(({ nome, corpo }) => {
    try {
      const inicio = Date.now();
      corpo();
      return { nome, ms: Date.now() - inicio };
    } catch (erro) {
      return { nome, erro: erro.message };
    }
  });
}

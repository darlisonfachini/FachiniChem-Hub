// Testes do Verificador de Estrutura. Rodam em testes.html e no Node, com `node testes/rodar.js`.
const TESTES = [];
const teste = (nome, corpo) => TESTES.push({ nome, corpo });

function confere(condicao, mensagem) {
  if (!condicao) throw new Error(mensagem);
}
function perto(valor, esperado, tolerancia, oque) {
  confere(Math.abs(valor - esperado) <= tolerancia, `${oque}: ${valor}, esperado ${esperado} ± ${tolerancia}`);
}
const igual = (valor, esperado, oque) =>
  confere(JSON.stringify(valor) === JSON.stringify(esperado), `${oque}: ${JSON.stringify(valor)}, esperado ${JSON.stringify(esperado)}`);

// ---- Leitura e previsão ----

const LISTA_C = "δ 166,8 (C), 146,5 (C), 129,1 (CH), 60,8 (CH₂), 14,3 (CH₃)";
const LISTA_H = "1H NMR (400 MHz, CDCl3) δ 7.45–7.20 (m, 5H), 4.32 (q, J = 7.1 Hz, 2H), 1.35 (t, J = 7.1 Hz, 3H)";

teste("lê a listagem de ¹³C com o tipo de cada carbono", () => {
  const { sinais } = Leitura.ler(LISTA_C, "c");
  igual(sinais.map((s) => s.d), [166.8, 146.5, 129.1, 60.8, 14.3], "δ");
  igual(sinais.map((s) => s.tipo), [0, 0, 1, 2, 3], "tipo");
  igual(Leitura.ler("δ 30,1 (2CH), 25,0 (Cq), 20,0 (CH2)", "c").sinais.map((s) => s.tipo), [1, 0, 2], "tipo");
});

teste("lê a listagem de ¹H com faixa, J e integrais", () => {
  const { sinais, solvente } = Leitura.ler(LISTA_H, "h");
  igual(sinais.map((s) => [s.de ?? s.d, s.ate ?? s.d, s.nH]), [[7.2, 7.45, 5], [4.32, 4.32, 2], [1.35, 1.35, 3]], "sinais");
  igual(solvente, "cdcl3", "solvente");
  igual(Leitura.ler("1,35 t 3H; 4,32 q 2H", "h").sinais.map((s) => [s.d, s.nH]), [[4.32, 2], [1.35, 3]], "integral solta");
});

teste("lê só números, por ponto e vírgula ou por linha, do maior para o menor", () => {
  for (const texto of ["14,3; 166,8; 60,8", "14.3\n166.8\n60.8"]) {
    igual(Leitura.ler(texto, "c").sinais.map((s) => s.d), [166.8, 60.8, 14.3], texto);
  }
});

teste("texto com ¹H e ¹³C dá o núcleo pedido e avisa do outro", () => {
  const texto = `${LISTA_H}; 13C NMR (100 MHz, CDCl3) δ 166.8, 60.8, 14.3`;
  const h = Leitura.ler(texto, "h");
  const c = Leitura.ler(texto, "c");
  igual([h.sinais.length, h.outro, c.sinais.length, c.outro], [3, "c", 3, "h"], "partes");
});

teste("os limites dependem do núcleo, e texto sem sinal dá lista vazia", () => {
  igual(Leitura.ler("280; 45", "c").sinais.length, 2, "¹³C até 300");
  igual(Leitura.ler("45; 7,2", "h").sinais.map((s) => s.d), [7.2], "¹H até 40");
  igual(Leitura.ler("não medi nada", "c").sinais, [], "sem sinal");
  igual(Leitura.ler("", "h").sinais, [], "vazio");
});

teste("acetato de etila dá 4 sinais de ¹³C e 3 de ¹H", () => {
  const c = PrevisaoC.prever("CCOC(C)=O");
  const h = PrevisaoH.prever("CCOC(C)=O");
  igual(c.sinais.length, 4, "¹³C");
  igual(h.sinais.map((s) => s.nH).sort(), [2, 3, 3], "H");
  confere(h.sinais.every((s) => s.desvio >= 0.05 && s.faixa[0] <= s.faixa[1] && !s.trocavel), JSON.stringify(h.sinais));
});

teste("tert-butilbenzeno junta os 9 H, etanol tem um trocável e o par diastereotópico é marcado", () => {
  confere(PrevisaoH.prever("CC(C)(C)c1ccccc1").sinais.some((s) => s.nH === 9), "sem sinal de 9 H");
  const trocaveis = PrevisaoH.prever("CCO").sinais.filter((s) => s.trocavel);
  confere(trocaveis.length === 1 && trocaveis[0].desvio >= 0.6, JSON.stringify(trocaveis));
  igual(PrevisaoC.prever("CC(C)C(N)C(=O)O").sinais.filter((s) => s.par).length, 2, "valina");
  confere(PrevisaoC.prever("CCO").sinais.every((s) => !s.par), "etanol sem par");
});

teste("NaCl, sal e texto inválido dão motivo", () => {
  for (const smiles of ["NaCl", "[Na+].[Cl-]", "CC(=O)[O-].[Na+]", "xyz", ""]) {
    for (const previsao of [PrevisaoC, PrevisaoH]) confere(previsao.prever(smiles).motivo, `${smiles} sem motivo`);
  }
});

// ---- Casamento e veredito ----

const soma = (matriz, colunas) => colunas.reduce((total, j, i) => total + matriz[i][j], 0);
const permutacoes = (lista) => (lista.length < 2 ? [lista] :
  lista.flatMap((x, k) => permutacoes(lista.filter((_, i) => i !== k)).map((resto) => [x, ...resto])));

teste("o húngaro acha o ótimo, conferido por força bruta", () => {
  igual(Casamento.atribuir([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), [1, 0, 2], "3 × 3");
  let semente = 7;
  const sorteio = () => (semente = (semente * 48271) % 2147483647) % 100;
  const todas = permutacoes([0, 1, 2, 3, 4, 5]);
  for (let caso = 0; caso < 50; caso++) {
    const matriz = Array.from({ length: 6 }, () => Array.from({ length: 6 }, sorteio));
    const achada = Casamento.atribuir(matriz);
    igual([...achada].sort(), [0, 1, 2, 3, 4, 5], "permutação");
    igual(soma(matriz, achada), Math.min(...todas.map((q) => soma(matriz, q))), `custo do caso ${caso}`);
  }
});

teste("o custo do par, sem par e sobra segue a regra", () => {
  const previstos = [{ delta: 20, desvio: 1, nH: 3 }, { delta: 21, desvio: 1, nH: 3, par: true }];
  const r = Casamento.sinais(previstos, [{ d: 22, tipo: 2 }]);
  igual(r.pares, [{ p: 1, m: 0, custo: 7 }], "pares"); // distância 1, mais o tipo
  igual([r.semPar, r.junto, r.sobras], [[0], [0], []], "sem par");
  perto(r.custo, 7 + 8 + 1, 1e-9, "custo"); // o previsto 0 divide o sinal: custo dele mais 1
  perto(r.media, r.custo / 2, 1e-9, "média");
  const s = Casamento.sinais([previstos[0]], [{ d: 20 }, { d: 77, opcional: true }, { d: 90 }]);
  igual([s.sobras, s.custo], [[2], 6], "só a sobra que não é solvente custa");
});

const comparar = (smiles, c, h, solvente = null) => Veredito.comparar(smiles, {
  c: c ? Leitura.ler(c, "c").sinais : null, h: h ? Leitura.ler(h, "h").sinais : null, solvente,
});
const AMINOBENZOATO = "166,8; 146,5; 131,4; 129,1; 119,5; 119,2; 115,7; 60,8; 14,3";

teste("o 3-aminobenzoato combina e o 4-aminobenzoato não", () => {
  const [meta, para] = ["CCOC(=O)c1cccc(N)c1", "CCOC(=O)c1ccc(N)cc1"].map((s) => comparar(s, AMINOBENZOATO));
  igual(meta.nivel, "combina", `meta, média ${meta.media}`);
  confere(para.nivel !== "combina", `para: ${para.nivel}, média ${para.media}`);
  confere(meta.nota < para.nota, `notas ${meta.nota} e ${para.nota}`);
  confere(para.motivos.length >= 1 && para.motivos.length <= 4, JSON.stringify(para.motivos));
  confere(para.motivos[0].includes("7 sinais"), para.motivos[0]);
  confere(para.motivos.every((m) => !m.includes("..")), JSON.stringify(para.motivos));
  confere(para.motivos.some((m) => /^\d+,\d ppm está \d+,\d ppm (abaixo|acima) do previsto para /.test(m)), JSON.stringify(para.motivos));
});

teste("o multipleto de 5 H do etilbenzeno casa todos os H sem sobra", () => {
  const { h, nivel } = comparar("CCc1ccccc1", null, "7,30–7,15 (m, 5H), 2,64 (q, 2H), 1,23 (t, 3H)");
  igual([h.casamento.semPar, h.casamento.sobras], [[], []], "sem par e sobras");
  igual(h.casamento.pares.reduce((total, par) => total + par.n, 0), 10, "H casados");
  igual(nivel, "combina", "nível");
});

teste("o solvente não reprova, e um carbono perto de 77 ppm pode casar com ele", () => {
  const com = comparar("CCOC(=O)c1cccc(N)c1", `${AMINOBENZOATO}; 77,16`, null, "cdcl3");
  const sem = comparar("CCOC(=O)c1cccc(N)c1", AMINOBENZOATO, null, "cdcl3");
  igual([com.nivel, com.media], [sem.nivel, sem.media], "com e sem o 77,16");
  const { c, nivel } = comparar("OC(c1ccccc1)c1ccccc1", "143,8; 128,5; 127,6; 126,6; 77,16", null, "cdcl3");
  confere(c.casamento.pares.some((par) => c.medidos[par.m].d === 77.16), JSON.stringify(c.casamento));
  confere(nivel === "combina" && !c.casamento.semPar.length, nivel);
});

teste("OH medido ou ausente não muda o nível", () => {
  for (const [sem, com] of [["3,72 (q, 2H), 1,24 (t, 3H)", "3,72 (q, 2H), 2,61 (s, 1H), 1,24 (t, 3H)"], ["3,72; 1,24", "3,72; 2,61; 1,24"]]) {
    const [a, b] = [comparar("CCO", null, sem), comparar("CCO", null, com)];
    igual([a.nivel, a.media, a.motivos], [b.nivel, b.media, b.motivos], com);
  }
});

teste("junta os dois núcleos e recusa o que não dá para comparar", () => {
  const r = comparar("CCOC(C)=O", "171,1; 60,4; 21,0; 14,2", "4,12 (q, 2H), 2,05 (s, 3H), 1,26 (t, 3H)");
  perto(r.media, (r.c.casamento.media + r.h.casamento.media) / 2, 1e-9, "média das duas");
  igual(r.nivel, "combina", `média ${r.media}`);
  for (const [smiles, c, h] of [["NaCl", "10", null], ["CCO", "nada", ""], ["O=S(=O)(O)O", "10", null], ["ClC(Cl)(Cl)Cl", null, "7,2"]]) {
    confere(comparar(smiles, c, h).motivo, `${smiles} sem motivo`);
  }
});

// ---- Isômeros ----

const codigo = (smiles) => {
  const mol = OCL.Molecule.fromSmiles(smiles);
  mol.stripStereoInformation();
  return mol.getIDCode();
};
const isomeros = (smiles) => Isomeros.deposicao(smiles).lista.map(codigo);

teste("monta os isômeros de posição, com a mesma fórmula e sem repetir", () => {
  const formula = (s) => OCL.Molecule.fromSmiles(s).getMolecularFormula().formula;
  for (const [smiles, esperados] of [["CCOC(=O)c1ccc(N)cc1", ["CCOC(=O)c1ccccc1N", "CCOC(=O)c1cccc(N)c1"]], ["Cc1ccc2ccccc2c1", ["Cc1cccc2ccccc12"]], ["CCCO", ["CC(C)O"]]]) {
    const { lista } = Isomeros.deposicao(smiles);
    const codigos = lista.map(codigo);
    confere(esperados.every((s) => codigos.includes(codigo(s))), `${smiles}: ${lista}`);
    confere(new Set(codigos).size === codigos.length && !codigos.includes(codigo(smiles)), `${smiles} repetido`);
    confere(lista.every((s) => formula(s) === formula(smiles)), `${smiles}: fórmula`);
  }
  for (const smiles of ["Cc1ccccc1", "C", "xyz"]) igual(isomeros(smiles), [], smiles);
});

teste("o colesterol termina em menos de 2 s e respeita 40", () => {
  const inicio = Date.now();
  const { lista, cortada } = Isomeros.deposicao("CC(C)CCC[C@@H](C)[C@H]1CC[C@H]2[C@@H]3CC=C4C[C@@H](O)CC[C@]4(C)[C@H]3CC[C@]12C");
  confere(Date.now() - inicio < 2000, `${Date.now() - inicio} ms`);
  igual([lista.length, cortada], [40, true], "lista");
});

teste("classifica pela nota e marca o empate com a primeira", () => {
  const r = Isomeros.classificar([{ smiles: "a", nota: 10 }, { smiles: "b", nota: 2 }, { smiles: "c", nota: 4.9 }, { smiles: "d", nota: 5 }]);
  igual(r.map((x) => [x.smiles, x.posicao, x.empate]), [["b", 1, false], ["c", 2, true], ["d", 3, false], ["a", 4, false]], "ordem");
});

teste("solvente longe não esconde um sinal que falta", () => {
  const [alvo] = [{ nH: 3, delta: 20, desvio: 1 }];
  const r = Casamento.sinais([alvo], [{ d: 77.16, opcional: true }]);
  confere(r.pares.length === 0 && r.custo === 7, `custo ${r.custo}`);
});

teste("residual sem integral mantém a conta por H", () => {
  const h = Leitura.ler("7,26; 4,12 (q, 2H); 2,04 (s, 3H); 1,26 (t, 3H)", "h").sinais;
  const r = Veredito.comparar("CCOC(C)=O", { h, solvente: "cdcl3" });
  confere(r.h.integral && r.nivel === "combina" && !r.h.casamento.sobras.length, JSON.stringify(r.motivos));
});

teste("um núcleo sem previsão não derruba o outro", () => {
  const r = Veredito.comparar("ClC(Cl)(Cl)C(Cl)(Cl)Cl", { c: [{ d: 105 }], h: [{ d: 1 }] });
  confere(r.nivel && r.c && !r.h && r.semNucleo.length === 1, JSON.stringify(r.motivo));
});

// ---- Relatório ----

const C13 = "166,8; 146,5; 131,4; 129,1; 119,5; 119,2; 115,7; 60,8; 14,3";
const H1 = "7,41 (1H), 7,33 (1H), 7,18 (1H), 6,83 (1H), 4,32 (q, 2H), 1,35 (t, 3H)";

function resultado(smiles, nome, comH) {
  const pedido = { c: Leitura.ler(C13, "c").sinais, h: comH ? Leitura.ler(H1, "h").sinais : null, solvente: "cdcl3" };
  const comparacao = Veredito.comparar(smiles, pedido);
  return { nome, smiles, solvente: "cdcl3", comparacao, classificacao: [{ nome, smiles, posicao: 1, empate: false, comparacao }] };
}

teste("a tabela tem uma linha por previsto e por sobra, sem perder medido", () => {
  const { comparacao } = resultado("CCOC(=O)c1ccc(N)cc1", "benzocaína");
  const linhas = Relatorio.linhas(comparacao, "c");
  igual(linhas.filter((l) => l.previsto).length, comparacao.c.previstos.length, "previstos");
  igual(linhas.filter((l) => l.estado === "sobrou").length, comparacao.c.casamento.sobras.length, "sobras");
  igual([...new Set(linhas.flatMap((l) => l.pares))].length, comparacao.c.medidos.length, "medidos");
  confere(Relatorio.resumo(comparacao).includes("de 9 sinais na faixa"), Relatorio.resumo(comparacao));
});

teste("o NH₂ é móvel e não conta, e o ¹H ganha letras", () => {
  const { comparacao } = resultado("CCOC(=O)c1cccc(N)c1", "3-aminobenzoato de etila", true);
  const linhas = Relatorio.linhas(comparacao, "h");
  const movel = linhas.find((l) => l.previsto?.trocavel);
  igual(Relatorio.rotulo(movel, comparacao, "h"), "móvel, não conta", "NH₂");
  confere(movel.faixa === null && !movel.diferencas.length && linhas.every((l) => !l.previsto || l.letra), JSON.stringify(movel));
});

teste("o medido do solvente sem par é rotulado, e o previsto sem par diz o sinal que divide", () => {
  const c = Leitura.ler("170,4; 77,16; 60,4; 14,2", "c").sinais;
  const comparacao = Veredito.comparar("CCOC(C)=O", { c, solvente: "cdcl3" });
  const rotulos = Relatorio.linhas(comparacao, "c").map((l) => Relatorio.rotulo(l, comparacao, "c"));
  confere(rotulos.includes("solvente ou água"), rotulos.join());
  confere(rotulos.some((r) => /^divide o sinal de \d+,\d ppm$/.test(r)), rotulos.join());
});

teste("o texto traz veredito, motivos, sinais, classificação e dados", () => {
  const r = resultado("CCOC(=O)c1ccc(N)cc1", "benzocaína");
  const texto = Relatorio.texto(r);
  for (const trecho of ["benzocaína (CCOC(=O)c1ccc(N)cc1)", "Solvente: CDCl₃", `Veredito: ${Relatorio.NIVEIS[r.comparacao.nivel]}`,
    r.comparacao.motivos[0], "Sinais de ¹³C", "Classificação", "1º benzocaína", "nmrshiftdb2", "não prova"]) {
    confere(texto.includes(trecho), `falta ${trecho}`);
  }
  confere(!/undefined|NaN|\[object|%/.test(texto), texto);
});

teste("o CSV tem BOM, ponto e vírgula, vírgula decimal e nenhuma célula como fórmula", () => {
  const r = resultado("C=Cc1ccccc1", "=2+2");
  const csv = Relatorio.csv(r);
  confere(csv.startsWith("\uFEFF") && csv.includes(";previsto_ppm;") && /;\d+,\d;/.test(csv), csv.slice(0, 200));
  confere(!/(^\uFEFF|;|\n)"?[=+@]/.test(csv) && !csv.includes("−"), csv);
  confere(csv.includes("CH₂=") || csv.includes("CH="), "o =CH₂ do estireno vira CH₂=");
});

// ---- Achados da revisão ----

const deltas = (texto, nucleo) => Leitura.ler(texto, nucleo).sinais.map((s) => s.d);

teste("outros núcleos e outras técnicas não viram sinais", () => {
  const f = "13C NMR (101 MHz, CDCl3) δ 142.0, 129.2, 21.4. 19F NMR (376 MHz, CDCl3) δ -62.5";
  igual(deltas(f, "c"), [142, 129.2, 21.4], "19F depois do ¹³C");
  const p = Leitura.ler("1H NMR (400 MHz, CDCl3) δ 7.40-7.30 (m, 15H); 31P{1H} NMR (162 MHz, CDCl3) δ -5.4", "h");
  igual([p.sinais.length, p.ignorados.length], [1, 1], "31P{1H}");
  igual(deltas("31P NMR (162 MHz, CDCl3) δ -5.4", "h"), [], "só 31P");
  igual(deltas("13C{1H} NMR (101 MHz, CDCl3) δ 60.4, 14.2", "c"), [60.4, 14.2], "13C{1H}");
  igual(deltas("13C NMR (101 MHz, CDCl3) δ 60.4, 14.2. mp 88-90 °C. Rf = 0.35. [α]D20 = +12.5. Yield 85%", "c"), [60.4, 14.2], "propriedades");
});

teste("o C de J(C,F) não marca o carbono", () => {
  const { sinais } = Leitura.ler("166.5 (d, J(C,F) = 256 Hz), 116.3 (d, J(C,F) = 22 Hz, CH), 132.9 (d, J_{C,F} = 3 Hz)", "c");
  igual(sinais.map((s) => [s.d, s.tipo]), [[166.5, undefined], [132.9, undefined], [116.3, 1]], "tipos");
});

teste("o travessão antes do valor é sinal de menos, e entre valores é faixa", () => {
  igual(deltas("18,2; 25,8; –5,4", "c"), [25.8, 18.2, -5.4], "¹³C");
  igual(deltas("7.45–7.38 (m, 2H), –0.12 (s, 3H)", "h"), [7.415, -0.12], "¹H");
});

teste("numeração, DEPT, nome e repetição não viram sinais", () => {
  igual(deltas("1. 171.1\n2. 60.4\n3. 21.0\n4. 14.2", "c"), [171.1, 60.4, 21, 14.2], "1.");
  igual(deltas("- 128,5\n- 77,1", "c"), [128.5, 77.1], "marcadores");
  igual(deltas("1 137.9\n2 129.0", "c"), [137.9, 129], "1");
  for (const antes of ["DEPT-135: ", "4-metoxiacetofenona: ", "Composto 5: "]) igual(deltas(`${antes}60.4, 14.2`, "c"), [60.4, 14.2], antes);
  igual(deltas("128.3 x 2, 77.1; 2 x 60.4", "c"), [128.3, 77.1, 60.4], "repetição");
  igual(deltas("171,60,21,14", "c"), [171, 60, 21, 14], "vírgula colada");
  igual(deltas("128,5; 128.3", "c"), [128.5, 128.3], "vírgula e ponto");
});

teste("um multipleto em cima do solvente ou da água não some", () => {
  for (const extra of ["7.40-7.12 (m, 5H)", "7.26 (m, 5H)", "1.56 (m, 6H)"]) {
    const r = comparar("CCOC(C)=O", null, `${extra}, 4.12 (q, 2H), 2.05 (s, 3H), 1.26 (t, 3H)`, "cdcl3");
    confere(r.nivel !== "combina" && r.h.casamento.sobras.length === 1, `${extra}: ${r.nivel}`);
  }
  const septeto = "169,0; 153,6; 131,5; 121,3; 115,5; 24,2; 40,15; 39,94; 39,73; 39,52; 39,31; 39,10; 38,89";
  igual(comparar("CC(=O)Nc1ccc(O)cc1", septeto, null, "dmso").c.casamento.sobras, [], "septeto do DMSO");
});

teste("falta de um sinal não troca os pares dos outros", () => {
  const r = Casamento.sinais([{ delta: 133, desvio: 1, nH: 1 }, { delta: 128, desvio: 1, nH: 1 }], [{ d: 128 }]);
  igual(r.pares.map((par) => par.p), [1], "par");
  const { mol, sinais } = PrevisaoC.prever("CCOC(=O)c1ccccc1");
  confere(mol && sinais.length === 7, "benzoato");
  sinais.forEach((fora, k) => {
    const c = sinais.filter((_, i) => i !== k).map((s) => ({ d: s.delta }));
    const { pares } = Veredito.comparar("CCOC(=O)c1ccccc1", { c }).c.casamento;
    confere(pares.every(({ p, m }) => Math.abs(sinais[p].delta - c[m].d) < 1e-6), `sem ${fora.delta}`);
  });
});

teste("sinal que só casa com OH e NH é avisado", () => {
  const avisa = (smiles, h) => comparar(smiles, null, h).motivos.some((m) => m.includes("só casa com OH"));
  confere(avisa("OCCN", "3.6 (2H), 2.8 (2H), 2.05 (s, 3H)") && avisa("CCO", "3.7 (q, 2H), 1.2 (t, 3H), 7.3 (m, 1H)"), "sem aviso");
  confere(!avisa("CCO", "3.7 (q, 2H), 1.2 (t, 3H), 2.6 (s, 1H)"), "aviso à toa");
});

teste("estrutura sem H não esconde os sinais de ¹H", () => {
  const r = comparar("O=C1C(Cl)=C(Cl)C(=O)C(Cl)=C1Cl", "169.6; 140.7", "7.2 (d, 2H), 6.9 (d, 2H), 2.3 (s, 3H)");
  confere(r.nivel !== "combina" && r.h.casamento.sobras.length === 3 && !r.semNucleo.length, `${r.nivel}`);
});

teste("os grupos iguais de uma amida podem dar dois sinais", () => {
  const r = comparar("CN(C)C=O", "162.6; 36.5; 31.4", "8.02 (s, 1H), 2.96 (s, 3H), 2.88 (s, 3H)");
  confere(r.nivel === "combina" && !r.c.casamento.sobras.length, `${r.nivel}, ${r.media}, ${r.motivos}`);
  igual(comparar("CN(C)c1ccccc1", "150.6; 129.1; 116.7; 112.7; 40.6; 36").c.casamento.sobras.length, 1, "amina");
});

teste("sem sinal que ajude a julgar, não há veredito", () => {
  confere(comparar("NC(N)=O", null, "5.4 (4H)").motivo && comparar("OO", null, "8").motivo, "deu veredito");
  confere(comparar("C[Mg]Br", "-15").nivel !== "combina", "Grignard");
});

teste("isômeros: o ácido não vira aldeído, e o grupo sai do N aromático", () => {
  confere(!Isomeros.deposicao("CC(N)C(=O)O").lista.some((s) => OCL.Molecule.fromSmiles(s).getIDCode() === OCL.Molecule.fromSmiles("CC(C=O)(N)O").getIDCode()), "alanina");
  confere(isomeros("Cn1ccc2ccccc12").includes(codigo("Cc1c[nH]c2ccccc12")), "N-metilindol");
});

teste("o relatório traz os avisos e diz se a classificação está incompleta", () => {
  const r = { ...resultado("CCOC(=O)c1ccc(N)cc1", "-1+cmd|x"), avisos: ["Atenção."], lista: "Classificação parcial: comparados 5 de 40 isômeros." };
  for (const saida of [Relatorio.texto(r), Relatorio.csv(r)]) confere(saida.includes("Atenção.") && saida.includes("comparados 5 de 40"), saida);
  confere(Relatorio.csv(r).includes(";'-1+cmd|x;"), "nome que começa com -");
  confere(/;-\d+,\d;/.test(Relatorio.csv(r)), "diferença negativa continua número");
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

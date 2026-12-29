// Abra testes.html no navegador para rodar.
const testes = [];
const teste = (nome, funcao) => testes.push({ nome, funcao });

function igual(valor, esperado) {
  const [v, e] = [JSON.stringify(valor), JSON.stringify(esperado)];
  if (v !== e) throw new Error(`esperado ${e}, veio ${v}`);
}

const depois = (ms, valor) => new Promise((ok) => setTimeout(ok, ms, valor));
const item = (id, motivo = null, nucleo = "1H") => ({ id, nome: id, nucleo, motivo });

// Motor falso: "arquivos" diz quanto demora e o que a lista devolve; "chamadas" anota a aba.
function motorFalso() {
  const chamadas = [];
  return {
    chamadas,
    async chamar(funcao, arquivos, id, aba) {
      if (funcao === "adotar") {
        chamadas.push(`adotar ${arquivos}`);
        return {};
      }
      if (funcao === "carregar") chamadas.push(`carregar ${id} ${aba}`);
      await depois(arquivos.demora);
      if (arquivos.erro) throw new Error(arquivos.erro);
      if (funcao === "carregar" && arquivos.falha) throw new Error(arquivos.falha);
      return funcao === "listar" ? arquivos.itens : { origem: id };
    },
  };
}

// Tela falsa: anota o que a abertura mandou mostrar. "abas" é o que cada aba tem na tela.
function telaFalsa({ confirma = true } = {}) {
  const vistos = [];
  const abas = {};
  return {
    vistos,
    abas,
    aba: "1H",
    lendo: () => {},
    estado: () => {},
    escolhendo: () => {},
    lista: (itens) => vistos.push(`lista ${itens.map((i) => i.id)}`),
    abaAtual() { return this.aba; },
    confirmar: async () => confirma,
    espectro(aba, e) {
      abas[aba] = e.origem;
      vistos.push(`espectro ${e.origem}`);
    },
    erro: (e) => vistos.push(`erro ${e.message}`),
  };
}

const arquivo = (demora, itens, erro, falha) => () => Promise.resolve({ demora, itens, erro, falha });

for (const [nome, primeiro, segundo, esperado] of [
  ["primeira mais lenta", arquivo(40, [item("a")]), arquivo(1, [item("b")]), ["lista b", "espectro b"]],
  ["primeira falha depois", arquivo(40, null, "a"), arquivo(1, [item("b")]), ["lista b", "espectro b"]],
  ["segunda falha antes", arquivo(40, [item("a")]), arquivo(1, null, "b"), ["erro b"]],
  ["leitura do primeiro arquivo mais lenta", () => depois(40, { demora: 0, itens: [item("a")] }),
    arquivo(1, [item("b")]), ["lista b", "espectro b"]],
]) {
  teste(`duas aberturas seguidas, ${nome}: só vale a segunda`, async () => {
    const tela = telaFalsa();
    const abertura = Abertura.criar(motorFalso(), tela);
    await Promise.all([abertura.abrir(primeiro), abertura.abrir(segundo)]);
    await depois(60);
    igual(tela.vistos, esperado);
  });
}

teste("um só experimento que abre: abre direto e lista os outros", async () => {
  const tela = telaFalsa();
  await Abertura.criar(motorFalso(), tela).abrir(arquivo(0, [item("a", "2d"), item("b")]));
  igual(tela.vistos, ["lista a,b", "espectro b"]);
});

teste("vários experimentos que abrem: a pessoa escolhe", async () => {
  const tela = telaFalsa();
  const abertura = Abertura.criar(motorFalso(), tela);
  await abertura.abrir(arquivo(0, [item("a"), item("b")]));
  igual(tela.vistos, ["lista a,b"]);
  await abertura.escolher(item("b"));
  igual(tela.vistos, ["lista a,b", "espectro b"]);
});

teste("abas: cada arquivo vai para a aba do seu núcleo, e a chamada diz qual", async () => {
  const [motor, tela] = [motorFalso(), telaFalsa()];
  const abertura = Abertura.criar(motor, tela);
  await abertura.abrir(arquivo(0, [item("h")]));
  await abertura.abrir(arquivo(0, [item("c", null, "13C")]));
  igual(tela.abas, { "1H": "h", "13C": "c" });
  igual(motor.chamadas, ["carregar h 1H", "adotar 1H", "carregar c 13C", "adotar 13C"]);
});

teste("abas: resposta atrasada vai para a aba do arquivo, mesmo com outra aba na tela", async () => {
  const tela = telaFalsa();
  const aberto = Abertura.criar(motorFalso(), tela).abrir(arquivo(20, [item("c", null, "13C")]));
  tela.aba = "13C";
  await depois(5);
  tela.aba = "1H";
  await aberto;
  igual(tela.abas, { "13C": "c" });
});

teste("abas: resposta de uma abertura superada não chega a aba nenhuma nem ao Python", async () => {
  const [motor, tela] = [motorFalso(), telaFalsa()];
  const abertura = Abertura.criar(motor, tela);
  const primeira = abertura.abrir(arquivo(20, [item("h")]));
  await depois(30); // a primeira já pediu o espectro e espera a resposta
  const segunda = abertura.abrir(arquivo(0, [item("c", null, "13C")]));
  await Promise.all([primeira, segunda]);
  await depois(40);
  igual(tela.abas, { "13C": "c" });
  igual(motor.chamadas.filter((c) => c.startsWith("adotar")), ["adotar 13C"]);
});

teste("abas: arquivo sem núcleo abre na aba que estava na tela ao ser escolhido", async () => {
  const [motor, tela] = [motorFalso(), telaFalsa()];
  tela.aba = "13C";
  const aberto = Abertura.criar(motor, tela).abrir(arquivo(10, [item("x", null, null)]));
  await depois(15);
  tela.aba = "1H";
  await aberto;
  igual(tela.abas, { "13C": "x" });
  igual(motor.chamadas, ["carregar x 13C", "adotar 13C"]);
});

teste("abas: erro na leitura não apaga o que estava aberto", async () => {
  const [motor, tela] = [motorFalso(), telaFalsa()];
  const abertura = Abertura.criar(motor, tela);
  await abertura.abrir(arquivo(0, [item("h")]));
  await abertura.abrir(arquivo(0, [item("i")], undefined, "quebrado"));
  await abertura.abrir(arquivo(0, null, "ilegível"));
  igual(tela.abas, { "1H": "h" });
  igual(tela.vistos.slice(-2), ["erro quebrado", "erro ilegível"]);
  igual(motor.chamadas, ["carregar h 1H", "adotar 1H", "carregar i 1H"]);
});

teste("abas: sem confirmação, o espectro da aba não é lido nem trocado", async () => {
  const [motor, tela] = [motorFalso(), telaFalsa({ confirma: false })];
  await Abertura.criar(motor, tela).abrir(arquivo(0, [item("h")]));
  igual([tela.abas, motor.chamadas], [{}, []]);
});

teste("frequência: aceita vírgula ou ponto e recusa o que não for positivo", () => {
  igual(["700,17", " 400.13 ", "600"].map(lerFrequencia), [700.17, 400.13, 600]);
  igual(["0", "-400", "abc", "4e2", "1.234,5", "Infinity"].map(lerFrequencia), Array(6).fill(undefined));
  igual(lerFrequencia("  "), null);
});

teste("da pasta Bruker só entram os arquivos que o leitor usa", () => {
  const usos = ["a/1/acqus", "a/1/acqu2s", "a/1/fid", "a/1/pdata/1/procs", "a/1/pdata/1/1r", "a/1/ser",
    "a/1/pdata/1/2rr", "a/1/pdata/1/1i", "a/1/acqu", "a/1/pdata/2/1r", "fid", "a/x.fid"].map(usoDaPasta);
  igual(usos, ["ler", "ler", "ler", "ler", "ler", "marcar", "marcar", null, null, null, "ler", null]);
});

// --- Tabela de sinais ---
const sinal = (delta, area) => ({ de: delta + 0.05, ate: delta - 0.05, delta, area, picos: [] });
const tabela = (...areas) => Tabela.criar(areas.map((a, i) => sinal(9 - i, a)));
const colunaH = (t) => t.linhas.map((l) => l.h);
const ids = (t) => t.linhas.map((l) => l.id);

teste("tabela: o menor sinal marcado vale 1 H, sem confirmar", () => {
  const t = tabela(10, 20, 30);
  igual(colunaH(t), [1, 2, 3]);
  igual(t.referencia, { id: 1, h: 1, confirmada: false });
  igual(t.linhas.map((l) => [l.usar, l.mult, l.j, l.conferir, l.corrigidos]), Array(3).fill([true, "", [], false, []]));
  igual(Tabela.temCorrecoes(t), false);
});

teste("tabela: referir recalcula as outras e confirma, sem mudar a tabela de origem", () => {
  const antes = tabela(5, 2, 3);
  const t = Tabela.referir(antes, 2, 2);
  igual(colunaH(t), [5, 2, 3]);
  igual(t.linhas.map((l) => l.integral), [5, 2, 3]);
  igual(t.referencia, { id: 2, h: 2, confirmada: true });
  igual(antes.referencia.confirmada, false);
  igual(Tabela.temCorrecoes(t), true);
});

teste("tabela: sinal fraco começa desmarcado e não vira referência", () => {
  const t = tabela(100, 4);
  igual(t.linhas.map((l) => [l.usar, l.observacao]), [[true, ""], [false, "fraco"]]);
  igual(t.referencia.id, 1);
});

teste("tabela: H corrigido não muda por recálculo", () => {
  const t = Tabela.referir(Tabela.corrigir(tabela(10, 20, 30), 1, "h", 9), 2, 2);
  igual(colunaH(t), [9, 2, 3]);
  igual(t.linhas[0].corrigidos, ["h"]);
});

teste("tabela: juntar mantém as correções das linhas não envolvidas", () => {
  let t = Tabela.corrigir(tabela(10, 20, 30), 1, "observacao", "solvente");
  t = Tabela.trocar(t, [2, 3], [sinal(7.5, 50)]);
  igual(ids(t), [1, 4]);
  igual([t.linhas[0].observacao, t.linhas[0].corrigidos], ["solvente", ["observacao"]]);
  igual([t.linhas[1].usar, t.linhas[1].h, t.linhas[1].corrigidos], [true, 5, []]);
});

teste("tabela: juntar linhas desmarcadas fica desmarcado; separar dá ids novos", () => {
  const junto = Tabela.trocar(tabela(100, 2, 2), [2, 3], [sinal(7.5, 4)]);
  igual([junto.linhas[1].usar, junto.linhas[1].observacao], [false, "fraco"]);
  const partido = Tabela.trocar(tabela(10, 20), [2], [sinal(8.1, 10), sinal(7.9, 10)]);
  igual(ids(partido), [1, 3, 4]);
});

teste("tabela: juntar ou separar a referência volta à automática", () => {
  const t = Tabela.trocar(Tabela.referir(tabela(10, 20, 30), 1, 2), [1, 2], [sinal(8.5, 60)]);
  igual(t.referencia, { id: 3, h: 1, confirmada: false });
  igual(colunaH(t), [2, 1]);
});

teste("tabela: mover borda mantém id, usar, correções e referência", () => {
  let t = Tabela.corrigir(tabela(10, 20), 2, "delta", 8.5);
  t = Tabela.corrigir(Tabela.referir(t, 2, 4), 2, "usar", false);
  t = Tabela.trocar(t, [2], [sinal(8, 40)]);
  const l = t.linhas[1];
  igual([l.id, l.usar, l.delta, l.area, l.h], [2, false, 8.5, 40, 4]);
  igual(t.referencia, { id: 2, h: 4, confirmada: true });
  igual(colunaH(t), [1, 4]);
});

teste("tabela: criar um sinal o marca e o põe na ordem de delta", () => {
  const t = Tabela.trocar(tabela(10, 20), [], [sinal(8.5, 0.1)]);
  igual(t.linhas.map((l) => [l.id, l.usar]), [[1, true], [3, true], [2, true]]);
  igual(Tabela.temCorrecoes(t), true);
});

teste("tabela: excluir a referência escolhe outra, sem confirmar", () => {
  const t = Tabela.excluir(Tabela.referir(tabela(10, 20, 30), 1, 2), 1);
  igual(t.referencia, { id: 2, h: 1, confirmada: false });
  igual(colunaH(t), [1, 2]);
  igual(Tabela.temCorrecoes(t), true);
});

teste("tabela: desmarcar a referência automática escolhe outra", () => {
  const t = Tabela.corrigir(tabela(10, 20, 30), 1, "usar", false);
  igual(t.referencia.id, 2);
  igual(colunaH(t), [1, 1, 2]);
  igual(Tabela.temCorrecoes(t), true);
});

teste("referência automática: região menor marcada à mão não muda os H das outras", () => {
  const t = Tabela.trocar(tabela(10, 20, 30), [], [sinal(8.5, 2)]);
  igual(t.referencia, { id: 1, h: 1, confirmada: false });
  igual(t.linhas.filter((l) => l.id !== 4).map((l) => l.h), [1, 2, 3]);
});

teste("referência automática: marcar um sinal fraco não a muda", () => {
  const t = Tabela.corrigir(tabela(100, 200, 4), 3, "usar", true);
  igual(t.referencia.id, 1);
  igual(colunaH(t), [1, 2, 1]);
});

teste("referência automática: desmarcada, escolhe o menor marcado e fica nele", () => {
  let t = Tabela.corrigir(tabela(10, 20, 30), 1, "usar", false);
  igual(t.referencia, { id: 2, h: 1, confirmada: false });
  t = Tabela.corrigir(t, 1, "usar", true);
  igual(t.referencia.id, 2);
});

teste("tabela: sem referência possível, integral e H ficam vazios", () => {
  for (const t of [tabela(0, -3), Tabela.corrigir(tabela(10), 1, "usar", false)]) {
    igual(t.referencia.id, null);
    igual(t.linhas.map((l) => [l.integral, l.h]), t.linhas.map(() => [null, null]));
  }
  igual(Tabela.criar([]), { linhas: [], referencia: { id: null, h: null, confirmada: false }, mexida: false });
});

teste("tabela: delta corrigido reordena as linhas", () => {
  igual(ids(Tabela.corrigir(tabela(10, 20), 2, "delta", 9.9)), [2, 1]);
});

teste("H digitado: refere enquanto não confirmada; depois corrige", () => {
  let t = Tabela.digitarH(tabela(10, 20, 30), 2, 4);
  igual(t.referencia, { id: 2, h: 4, confirmada: true });
  t = Tabela.digitarH(t, 3, 7);
  igual(colunaH(t), [2, 4, 7]);
  t = Tabela.digitarH(t, 2, 2);
  igual(colunaH(t), [1, 2, 7]);
});

teste("juntar só vale para linhas vizinhas no espectro", () => {
  const t = Tabela.corrigir(tabela(10, 20, 30), 3, "delta", 10); // a ordem da tabela muda; o espectro não
  igual([[1, 2], [2, 3], [1, 3], [1]].map((i) => Tabela.vizinhas(t, i)), [true, true, false, false]);
});

teste("região marcada: cortada no vizinho, recusada se contém ou está dentro de um sinal", () => {
  const linhas = [{ de: 8, ate: 7 }, { de: 6, ate: 5 }];
  igual(Tabela.recortar(linhas, 4, 3), { de: 4, ate: 3 });
  igual(Tabela.recortar(linhas, 6.5, 7.5), { de: 7, ate: 6.5 });
  igual(Tabela.recortar(linhas, 7.5, 5.5), { de: 7, ate: 6 });
  igual(Tabela.recortar(linhas, 9, 6.5), { conflito: 1 });
  igual(Tabela.recortar(linhas, 5.8, 5.2), { conflito: 2 });
  igual(Tabela.recortar([{ de: 8, ate: 7 }, { de: 7, ate: 6 }], 7.5, 6.5), { conflito: 1 });
});

teste("borda arrastada não passa do vizinho nem da outra borda", () => {
  const t = tabela(10, 20, 30); // 9, 8 e 7, cada um com 0,1 de largura
  const borda = (lado, v) => Number(Tabela.borda(t, 2, lado, v).toFixed(3));
  igual([borda("de", 20), borda("de", 8.5), borda("de", 1)], [8.95, 8.5, 7.951]);
  igual([borda("ate", 1), borda("ate", 7.5), borda("ate", 20)], [7.05, 7.5, 8.049]);
});

teste("células: vírgula ou ponto na entrada, vírgula na exibição", () => {
  igual(["7,26", " 7.3 ", "-0,1", "", "x", "1e3"].map((v) => Tabela.ler("delta", v)), [7.26, 7.3, -0.1, undefined, undefined, undefined]);
  igual(["2", "0", "1,5", "-1", ""].map((v) => Tabela.ler("h", v)), [2, undefined, undefined, undefined, undefined]);
  igual(["16,0; 7,1", "7.1", "", "7;;1", "0", "a"].map((v) => Tabela.ler("j", v)), [[16, 7.1], [7.1], [], undefined, undefined, undefined]);
  igual(Tabela.ler("mult", " dd "), "dd");
  igual(Tabela.formatar("delta", -0.001), "0,00");
  igual([["delta", 7.2], ["integral", 1], ["j", [16, 7.06]], ["h", 3], ["h", null], ["integral", null]]
    .map(([c, v]) => Tabela.formatar(c, v)), ["7,20", "1,00", "16,0; 7,1", "3", "", ""]);
});

// --- Solvente, impureza, 13C, desfazer ---
const rotulado = (delta, area, rotulo, altura = area) =>
  ({ ...sinal(delta, area), rotulo, picos: [{ ppm: delta, altura }] });
const mults = (t) => t.linhas.map((l) => l.mult);

teste("tabela: rótulo do Python vira solvente, fora da conta, com observação", () => {
  const t = Tabela.criar([rotulado(7.26, 1, "solvente"), rotulado(7, 50, null), rotulado(1.56, 9, "água"),
    rotulado(0, 3, "TMS")], { nucleo: "1H", solvente: "CDCl3" });
  igual(mults(t), ["solvente", "", "solvente", "solvente"]);
  igual(t.linhas.map((l) => [l.usar, l.observacao]), [[false, "CDCl3"], [true, ""], [false, "água"], [false, "TMS"]]);
  igual(t.linhas.map((l) => l.h), [null, 1, null, null]);
  igual(t.linhas[0].integral, 0.02);
  igual(t.referencia.id, 2);
  igual(Tabela.temCorrecoes(t), false);
});

teste("tabela: solvente ou impureza nunca é referência; a confirmada volta à automática", () => {
  for (const tipo of ["solvente", "impureza"]) {
    const antes = Tabela.referir(tabela(10, 20, 30), 1, 2);
    const t = Tabela.corrigir(antes, 1, "mult", tipo);
    igual([t.linhas[0].usar, t.linhas[0].h, t.linhas[0].integral], [false, null, 0.5]);
    igual(t.referencia, { id: 2, h: 1, confirmada: false });
    igual(Tabela.referir(t, 1, 5).referencia.id, 2);
  }
});

teste("tabela: de solvente para d volta a usar o sinal e a ter H", () => {
  let t = Tabela.criar([rotulado(7.26, 20, "solvente"), rotulado(7, 10, null)]);
  t = Tabela.corrigir(t, 1, "mult", "d");
  igual([t.linhas[0].usar, t.linhas[0].h, t.linhas[0].mult], [true, 2, "d"]);
  t = Tabela.corrigir(Tabela.corrigir(t, 1, "usar", false), 1, "mult", "t");
  igual(t.linhas[0].usar, false); // entre multiplicidades, a escolha de usar fica
});

teste("tabela: mover a borda de um solvente não o devolve à conta", () => {
  const t = Tabela.trocar(Tabela.criar([rotulado(7.26, 20, "solvente"), rotulado(7, 10, null)]), [1], [sinal(7.26, 25)]);
  igual([t.linhas[0].mult, t.linhas[0].usar, t.linhas[0].h], ["solvente", false, null]);
});

teste("tabela: sinal criado com rótulo entra como solvente", () => {
  const t = Tabela.trocar(Tabela.criar([], { solvente: "DMSO-d6" }), [], [rotulado(2.5, 5, "solvente")]);
  igual([t.linhas[0].mult, t.linhas[0].usar, t.linhas[0].observacao], ["solvente", false, "DMSO-d6"]);
});

teste("tabela: excluir não muda a tabela de antes, que o Desfazer devolve", () => {
  const antes = Tabela.referir(tabela(10, 20, 30), 1, 2);
  const copia = JSON.stringify(antes);
  igual(ids(Tabela.excluir(antes, 1)), [2, 3]);
  igual(JSON.stringify(antes), copia);
});

teste("aviso de exclusão: singular e plural", () => {
  igual([Tabela.excluidos([3]), Tabela.excluidos([1, 2])], ["Sinal 3 excluído.", "2 sinais excluídos."]);
});

teste("tabela de ¹³C: sem referência, integral, H nem fraco; para baixo é anotado", () => {
  const t = Tabela.criar([rotulado(130, 100, null), rotulado(77.16, 900, "solvente"), rotulado(29, -2, null)],
    { nucleo: "13C", solvente: "CDCl3" });
  igual(t.referencia.id, null);
  igual(t.linhas.map((l) => [l.usar, l.observacao, l.integral, l.h]),
    [[true, "", null, null], [false, "CDCl3", null, null], [true, "para baixo", null, null]]);
});

teste("remedir: mesmas regiões, ids e correções; área e picos novos", () => {
  let t = Tabela.criar([], { nucleo: "1H" });
  t = Tabela.trocar(t, [], [sinal(8, 10), sinal(7, 20)]);
  t = Tabela.corrigir(t, 1, "delta", 8.01);
  t = Tabela.referir(Tabela.corrigir(t, 2, "mult", "d"), 1, 2);
  const novo = Tabela.remedir(t, new Map([[1, sinal(8.02, 30)], [2, sinal(7.02, 60)]]));
  igual(novo.linhas.map((l) => [l.id, l.delta, l.area, l.mult, l.h]), [[1, 8.01, 30, "", 2], [2, 7.02, 60, "d", 4]]);
  igual(novo.referencia, { id: 1, h: 2, confirmada: true });
});

// --- Multiplicidade, conferir e escala ---
const medido = (delta, area, mult, j = [], mais = {}) => ({ ...sinal(delta, area), mult, j, fraco: false, ...mais });

teste("tabela: linha nova recebe mult e J do Python, sem contar como correção", () => {
  const t = Tabela.criar([medido(7.7, 1, "d", [16]), medido(7, 1, null, []), sinal(6, 1)]);
  igual(t.linhas.map((l) => [l.mult, l.j]), [["d", [16]], ["", []], ["", []]]);
  igual(Tabela.temCorrecoes(t), false);
});

teste("conferir: dois d de 3 H sobrepostos saem como t de 6 H; o t de 3 H, não", () => {
  const t = Tabela.criar([medido(2.6, 1, "s"), medido(1.2, 3, "t", [7.6]), medido(0.89, 6, "t", [6.9])]);
  igual(t.linhas.map((l) => [l.h, l.conferir]), [[1, false], [3, false], [6, true]]);
});

teste("conferir: padrão fraco, q com integral alta; refeito quando a referência muda", () => {
  let t = Tabela.criar([medido(4, 2, "q", [7]), medido(2, 1, "d", [7], { fraco: true })]);
  igual(t.linhas.map((l) => l.conferir), [false, true]);
  t = Tabela.referir(t, 1, 4);
  igual(t.linhas.map((l) => l.conferir), [true, true]);
  igual(Tabela.referir(t, 1, 2).linhas[0].conferir, false);
});

teste("conferir: mostra m sem J até aceitar; recusar limpa o J da sugestão", () => {
  const t = Tabela.criar([medido(5, 1, "s"), medido(1, 7, "t", [6.9])]);
  const ver = (x) => Tabela.mostrada(x.linhas[1]);
  igual([t.linhas[1].conferir, ver(t)], [true, { mult: "m", j: [] }]);
  igual(Texto.sugestao(t.linhas[1]), "t, J = 6,9 Hz");
  igual(ver(Tabela.confirmar(t, 2)), { mult: "t", j: [6.9] });
  for (const mult of ["m", "d"]) {
    const outra = Tabela.corrigir(t, 2, "mult", mult);
    igual([outra.linhas[1].conferir, ver(outra)], [false, { mult, j: [] }]);
  }
  igual(ver(Tabela.corrigir(t, 2, "j", [7])), { mult: "m", j: [7] });
});

teste("conferir: falso em solvente, no ¹³C, com mult escolhida e depois de confirmar", () => {
  const fraco = medido(7, 1, "d", [7], { fraco: true });
  igual(Tabela.criar([{ ...fraco, rotulo: "solvente" }]).linhas[0].conferir, false);
  igual(Tabela.criar([fraco], { nucleo: "13C" }).linhas[0].conferir, false);
  igual(Tabela.corrigir(Tabela.criar([fraco]), 1, "mult", "dd").linhas[0].conferir, false);
  const antes = Tabela.criar([fraco]);
  const t = Tabela.confirmar(antes, 1);
  igual([t.linhas[0].conferir, t.linhas[0].mult, Tabela.temCorrecoes(t)], [false, "d", true]);
  igual(antes.linhas[0].conferir, true);
});

teste("mult e J: mover borda e remedir atualizam, menos o que foi corrigido ou confirmado", () => {
  const um = () => Tabela.criar([medido(7, 1, "d", [7])]);
  const novo = medido(7, 2, "t", [6]);
  for (const t of [Tabela.trocar(um(), [1], [novo]), Tabela.remedir(um(), new Map([[1, novo]]))]) {
    igual([t.linhas[0].mult, t.linhas[0].j], ["t", [6]]);
  }
  for (const antes of [Tabela.confirmar(um(), 1), Tabela.corrigir(Tabela.corrigir(um(), 1, "mult", "d"), 1, "j", [7])]) {
    for (const t of [Tabela.trocar(antes, [1], [novo]), Tabela.remedir(antes, new Map([[1, novo]]))]) {
      igual([t.linhas[0].mult, t.linhas[0].j], ["d", [7]]);
    }
  }
});

const comSolvente = (...sinais) => Tabela.criar(sinais, { nucleo: "1H", solvente: "CDCl3" });
const curto = (e) => e && [e.nome, e.medido.toFixed(2), e.esperado, e.desvio.toFixed(2)];

teste("escala: usa o solvente, depois o TMS; água não conta", () => {
  const solvente = rotulado(7.29, 1, "solvente");
  const agua = rotulado(1.56, 1, "água");
  const tms = rotulado(0.02, 1, "TMS");
  igual(curto(Tabela.escala(comSolvente(solvente, agua, tms), [7.26])), ["CDCl3", "7.29", 7.26, "0.03"]);
  igual(curto(Tabela.escala(comSolvente(agua, tms), [7.26])), ["TMS", "0.02", 0, "0.02"]);
  igual(curto(Tabela.escala(Tabela.criar([tms]), [])), ["TMS", "0.02", 0, "0.02"]);
  igual(Tabela.escala(comSolvente(agua, sinal(5, 1)), [7.26]), null);
  igual(Tabela.escala(comSolvente(solvente), []), null);
});

teste("escala: com dois valores, vale o mais próximo; linha marcada à mão conta", () => {
  const t = Tabela.corrigir(Tabela.criar([sinal(206, 1)], { nucleo: "13C", solvente: "Acetona-d6" }),
    1, "mult", "solvente");
  igual(curto(Tabela.escala(t, [29.84, 206.26])), ["Acetona-d6", "206.00", 206.26, "-0.26"]);
});

teste("escala: δ digitado na linha do solvente não faz calibrar duas vezes", () => {
  let t = comSolvente(rotulado(7.29, 1, "solvente"));
  t = Tabela.corrigir(t, 1, "delta", 7.5);
  igual(curto(Tabela.escala(t, [7.26])), ["CDCl3", "7.29", 7.26, "0.03"]);
  igual(Tabela.escala(Tabela.deslocar(t, 0.03), [7.26]).desvio.toFixed(3), "0.000");
});

teste("deslocar: move δ, limites e picos, guarda o δ digitado e as correções, e volta", () => {
  let t = Tabela.criar([medido(7, 1, "d", [7], { picos: [{ ppm: 7.01, altura: 2 }] }), sinal(5, 2)]);
  t = Tabela.corrigir(t, 2, "delta", 5.5);
  const n = (x) => x.linhas.map((l) => [l.delta, l.de, l.ate, ...l.picos.map((p) => p.ppm)].map((v) => v.toFixed(4)));
  const movida = Tabela.deslocar(t, 0.1);
  igual(n(movida), [["6.9000", "6.9500", "6.8500", "6.9100"], ["5.5000", "4.9500", "4.8500"]]);
  igual([movida.linhas[1].corrigidos, movida.referencia], [["delta"], t.referencia]);
  igual(n(Tabela.deslocar(movida, -0.1)), n(t));
  igual(Tabela.digitados(movida), 1);
});

// --- Texto pronto e CSV ---
const amostra = (sinais, nucleo = "1H") => Tabela.criar(sinais, { nucleo });
const cond = { mhz: 700.17, solvente: "CDCl3" };
const dubleto = medido(7.72, 1, "d", [16]);

teste("texto: um d em português e em inglês", () => {
  const t = amostra([dubleto]);
  igual(Texto.gerar(t, cond, "pt"), "RMN de ¹H (700 MHz, CDCl₃) δ 7,72 (d, J = 16,0 Hz, 1H).");
  igual(Texto.gerar(t, cond, "en"), "¹H NMR (700 MHz, CDCl₃) δ 7.72 (d, J = 16.0 Hz, 1H).");
});

teste("texto: a lista inteira traz o solvente e os sinais tirados do texto", () => {
  let t = amostra([medido(7.26, 0, "s"), dubleto]);
  t = { ...t, linhas: t.linhas.map((l, i) => (i ? { ...l, usar: false } : l)) };
  const [a, b] = t.linhas;
  t = { ...t, linhas: a.delta < 7.5 ? [{ ...a, mult: "solvente" }, { ...b, usar: false }] : [{ ...a, usar: false }, { ...b, mult: "solvente" }] };
  igual(Texto.gerar(t, cond, "pt"), "");
  igual((Texto.gerarTudo(t, cond).match(/7,26|7,72/g) ?? []).length, 2);
});

teste("texto: m e conferir saem como faixa, do primeiro ao último pico", () => {
  const picos = [7.553, 7.545, 7.534].map((ppm) => ({ ppm, altura: 1 }));
  const m = medido(7.545, 2, "m", [], { picos });
  const t = amostra([medido(8, 1, "s"), m]);
  igual(Texto.gerar(t, {}, "pt"), "RMN de ¹H δ 8,00 (s, 1H), 7,55–7,53 (m, 2H).");
  const duvida = amostra([medido(8, 1, "d", [7], { fraco: true, picos })]);
  igual(Texto.gerar(duvida, {}, "pt"), "RMN de ¹H δ 7,55–7,53 (m, 1H).");
  igual(Texto.gerar(amostra([medido(7, 1, "m")]), {}, "en"), "¹H NMR δ 7.05–6.95 (m, 1H).");
});

teste("texto: o δ digitado prevalece sobre a faixa do m", () => {
  const t = Tabela.corrigir(amostra([medido(7, 1, "m")]), 1, "delta", 7.02);
  igual(Texto.gerar(t, {}, "pt"), "RMN de ¹H δ 7,02 (m, 1H).");
});

teste("texto: dd, sl, sem J, sem mult", () => {
  const um = (s) => amostra([s]);
  const dd = um(medido(7.7, 1, "dd", [8.1, 1.6]));
  igual(Texto.gerar(dd, {}, "pt"), "RMN de ¹H δ 7,70 (dd, J = 8,1; 1,6 Hz, 1H).");
  igual(Texto.gerar(dd, {}, "en"), "¹H NMR δ 7.70 (dd, J = 8.1, 1.6 Hz, 1H).");
  igual(Texto.gerar(um(medido(5, 1, "sl")), {}, "en"), "¹H NMR δ 5.00 (br s, 1H).");
  igual(Texto.gerar(um(medido(5, 1, "d")), {}, "pt"), "RMN de ¹H δ 5,00 (d, 1H).");
  igual(Texto.gerar(um(medido(7.72, 1, "")), {}, "pt"), "RMN de ¹H δ 7,72 (1H).");
  // Um J que sobrou de outra escolha não vai para um s.
  igual(Texto.gerar(um(medido(5, 1, "s", [7])), {}, "pt"), "RMN de ¹H δ 5,00 (s, 1H).");
});

teste("texto: só linhas marcadas, nunca solvente, água, TMS ou impureza", () => {
  let t = Tabela.criar([rotulado(7.26, 1, "solvente"), rotulado(1.56, 1, "água"), rotulado(0, 1, "TMS"),
    medido(5, 1, "s"), medido(4, 1, "s"), medido(3, 1, "s")]);
  t = Tabela.corrigir(t, 5, "mult", "impureza");
  t = Tabela.corrigir(t, 6, "usar", false);
  igual(Texto.gerar(t, {}, "pt"), "RMN de ¹H δ 5,00 (s, 1H).");
  igual(Texto.gerar(Tabela.corrigir(t, 4, "usar", false), {}, "pt"), "");
});

teste("texto: nomes dos solventes com subscrito", () => {
  igual(["CDCl3", "DMSO-d6", "CD3OD", "D2O", "C6D6", "CD3CN", "CD2Cl2", "piridina-d5"].map((n) => Texto.solvente(n, "pt")),
    ["CDCl₃", "DMSO-d₆", "CD₃OD", "D₂O", "C₆D₆", "CD₃CN", "CD₂Cl₂", "piridina-d5"]);
  igual(["pt", "en"].map((i) => Texto.solvente("Acetona-d6", i)), ["acetona-d₆", "acetone-d₆"]);
});

teste("csv: um J que sobrou de outra escolha não sai num s", () => {
  const linha = Texto.csv(amostra([medido(5, 1, "s", [7])]), {}).split("\r\n")[1].split(";");
  igual([linha[4], linha[5]], ["s", ""]);
});

teste("texto de ¹³C: uma casa; valores iguais saem com duas", () => {
  const t = amostra([167.31, 151.92, 128.14, 128.11, 14.2].map((d) => sinal(d, 1)), "13C");
  const c = { mhz: 100.6, solvente: "DMSO-d6" };
  igual(Texto.gerar(t, c, "pt"), "RMN de ¹³C (101 MHz, DMSO-d₆) δ 167,3; 151,9; 128,14; 128,11; 14,2.");
  igual(Texto.gerar(t, c, "en"), "¹³C NMR (101 MHz, DMSO-d₆) δ 167.3, 151.9, 128.14, 128.11, 14.2.");
});

const COLUNAS = "usar;delta_ppm;de_ppm;ate_ppm;multiplicidade;J_Hz;integral;H;observacao;corrigido;solvente;frequencia_MHz;origem";

teste("CSV: BOM, ponto e vírgula, vírgula decimal e linha completa", () => {
  let t = amostra([medido(7.72, 1, "dd", [16, 7.1])]);
  t = Tabela.corrigir(t, 1, "delta", 7.71);
  igual(Texto.csv(t, { ...cond, origem: 'a;"b".dx' }), `\uFEFF${COLUNAS}\r\n`
    + 'sim;7,710;7,770;7,670;dd;16,0 7,1;1,00;1;;delta;CDCl3;700,17;"a;""b"".dx"\r\n');
});

teste("CSV: conferir vai na observação; texto que parece fórmula ganha apóstrofo", () => {
  let t = amostra([medido(7, 1, "d", [7], { fraco: true })]);
  t = Tabela.corrigir(t, 1, "observacao", "=1+1");
  for (const inicio of ["=", "+", "-", "@"]) {
    const linha = Texto.csv(t, { solvente: `${inicio}x`, origem: `${inicio}y` }).split("\r\n")[1].split(";");
    igual(linha.slice(8), ["'=1+1 conferir: parece d, J = 7,0 Hz", "observacao", `'${inicio}x`, "", `'${inicio}y`]);
  }
});

teste("CSV de ¹³C: mesmas colunas, as de ¹H vazias", () => {
  const t = amostra([sinal(14.2, 1)], "13C");
  igual(Texto.csv(t, {}).split("\r\n")[1], "sim;14,200;14,250;14,150;;;;;;;;;");
});

teste("nome do CSV: sem pasta, extensão nem caracteres proibidos", () => {
  igual([["Ethyl cinnamate 1H.dx", "1H"], ["a/b.zip/10", "13C"], ['c:\\d\\e<f>?*"|.jdx', "1H"], ["", "1H"]]
    .map(([o, n]) => Texto.nomeDoCsv(o, n)),
  ["Ethyl cinnamate 1H-1H.csv", "10-13C.csv", "ef-1H.csv", "espectro-1H.csv"]);
});

(async () => {
  let falhas = 0;
  for (const { nome, funcao } of testes) {
    const li = document.createElement("li");
    try {
      await funcao();
      li.className = "passou";
      li.textContent = nome;
    } catch (erro) {
      falhas++;
      li.className = "falhou";
      li.textContent = `${nome}: ${erro.message}`;
    }
    document.getElementById("lista").append(li);
  }
  document.getElementById("resumo").textContent = `${testes.length} testes, ${falhas} falhas`;
})();

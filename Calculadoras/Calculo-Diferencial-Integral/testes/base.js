// Prova que o motor, a leitura do LaTeX e os gráficos abrem com dois cliques. Também serve de exemplo de uso.
MathfieldElement.fontsDirectory = null; // As fontes vêm de mathlive-fonts.css.
MathfieldElement.soundsDirectory = null;

const LEITURAS = [
  ["x^2", null, "x^{2}", ""],
  ["\\frac{d^2}{dx^2}x^2", "derivada", "x^{2}", "x,x"],
  ["\\frac{\\partial^2}{\\partial x\\partial y}(x^2y^3)", "derivada", "x^{2} y^{3}", "y,x"],
  ["\\int_0^1\\int_0^x xy\\,dy\\,dx", "integral", "x y", ""],
  ["0{,}5\\operatorname{sen}(x)", null, "\\frac{\\sin{\\left(x \\right)}}{2}", ""],
  ["\\int\\frac{dx}{x}", "integral", "\\frac{1}{x}", ""],
  ["\\log_2 x", null, null, ""],
  // Como o MathLive escreve o que se digita: x^2sen(3x), arctg(x) e dx.
  ["x^2\\operatorname{\\mathrm{sen}}\\left(3x\\right)", null, "x^{2} \\sin{\\left(3 x \\right)}", ""],
  ["\\operatorname{\\mathrm{arctg}}\\left(x\\right)", null, null, ""],
  ["\\frac{\\mathrm d}{\\mathrm dx}x^2", "derivada", "x^{2}", "x"],
  ["\\int x^2\\,\\differentialD x", "integral", "x^{2}", ""],
];
const RECUSAS = ["", "x+", "\\frac{x}{", "\\frac{x}{\\placeholder{}}", "\\sin^{-1}x", "f(x)", "x=1", "n!"];

const lista = document.getElementById("lista");
let falhas = 0;
let total = 0;
function anotar(nome, passou, detalhe) {
  total += 1;
  if (!passou) falhas += 1;
  const item = document.createElement("li");
  item.textContent = `${passou ? "passou" : "FALHOU"}: ${nome} ${passou ? "" : detalhe}`;
  lista.append(item);
}

async function rodar() {
  const inicio = performance.now();
  await Motor.carregar();
  const carga = Math.round(performance.now() - inicio);

  for (const [latex, tipo, funcao, variaveis] of LEITURAS) {
    const lido = await Motor.pedir({ acao: "entender", arvore: Escrita.arvore(latex) });
    const passou = !lido.erro && lido.tipo === tipo && (funcao === null || lido.funcao === funcao) && lido.variaveis.join() === variaveis;
    anotar("lê " + latex, passou, JSON.stringify(lido));
  }
  for (const latex of RECUSAS) {
    const lido = await Motor.pedir({ acao: "entender", arvore: Escrita.arvore(latex) });
    anotar(`recusa “${latex}”`, Boolean(lido.erro), JSON.stringify(lido));
  }
  const derivada = await Motor.pedir({ acao: "derivar_uma_vez", arvore: Escrita.arvore("x^2\\sin(3x)"), variavel: "x" });
  anotar("deriva com passos", derivada.passos.length === 7, JSON.stringify(derivada));

  // O limite de 1 ms sempre estoura. Depois dele, o motor precisa voltar a responder.
  let motivo = "";
  try {
    await Motor.pedir({ acao: "derivar_uma_vez", arvore: Escrita.arvore("x^x"), variavel: "x" }, 1);
  } catch (erro) {
    motivo = erro.motivo;
  }
  anotar("interrompe no tempo limite", motivo === "tempo", motivo);
  const depois = await Motor.pedir({ acao: "entender", arvore: "x" });
  anotar("volta a responder", depois.funcao === "x", JSON.stringify(depois));

  desenhar();
  document.getElementById("resumo").textContent = `${total} testes, ${falhas} falhas. Python pronto em ${carga} ms.`;
}

function desenhar() {
  const linha = JXG.JSXGraph.initBoard("linha", { boundingbox: [-5, 5, 5, -5], axis: true, showCopyright: false });
  // Um y nulo vira NaN, e a linha se parte.
  const xs = [-3, -2, -1, 0, 1, 2, 3];
  const ys = [-1, -2, null, 0, null, 2, 1];
  linha.create("curve", [xs, ys.map((y) => y ?? NaN)], { strokeWidth: 2 });

  // Superfície: o Python manda a grade z[j][i] (calculo.superficie) e a função só consulta a grade.
  const DIVISOES = 20;
  const LADO = 2;
  const grade = Array.from({ length: DIVISOES + 1 }, (_, j) => Array.from({ length: DIVISOES + 1 }, (_, i) => {
    const x = -LADO + (2 * LADO * i) / DIVISOES;
    const y = -LADO + (2 * LADO * j) / DIVISOES;
    return x * x - y;
  }));
  const indice = (valor) => Math.round(((valor + LADO) / (2 * LADO)) * DIVISOES);
  const altura = (x, y) => grade[indice(y)]?.[indice(x)] ?? NaN;
  const quadro = JXG.JSXGraph.initBoard("superficie", { boundingbox: [-8, 8, 8, -8], showCopyright: false, showNavigation: false });
  const vista = quadro.create("view3d", [[-5, -4], [9, 9], [[-LADO, LADO], [-LADO, LADO], [-2, 6]]], {});
  vista.create("functiongraph3d", [altura, [-LADO, LADO], [-LADO, LADO]], { stepsU: DIVISOES, stepsV: DIVISOES, strokeWidth: 1 });
}

Escrita.prepararCampo(document.getElementById("campo"));
document.getElementById("campo").value = "\\int_0^1 x^2\\,dx";
rodar().catch((erro) => {
  document.getElementById("resumo").textContent = "FALHOU: " + erro.message;
});

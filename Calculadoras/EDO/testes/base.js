// Prova que a leitura e o motor funcionam com dois cliques. Também serve de exemplo de uso.
MathfieldElement.fontsDirectory = null; // As fontes vêm de mathlive-fonts.css.
MathfieldElement.soundsDirectory = null;

// [o que se digita, função, variável, primeiro método]
const LEITURAS = [
  ["y'+2y=x", "y", "x", "linear"],
  ["y^{\\prime\\prime}+4y=0", "y", "x", "coeficientes constantes"],
  ["y^{(4)}-y=0", "y", "x", "coeficientes constantes"],
  ["\\frac{\\mathrm dy}{\\mathrm dx}=xy", "y", "x", "separável"],
  ["\\frac{d^2y}{dx^2}+y=\\cos(x)", "y", "x", "coeficientes a determinar"],
  ["2xy\\,dx+x^2\\,dy=0", "y", "x", "separável"],
  ["(2x+y)\\,dx+(x+2y)\\,dy=0", "y", "x", "exata"],
  ["\\dot{x}=-x", "x", "t", "separável"],
  ["\\ddot x+4x=0", "x", "t", "coeficientes constantes"],
  ["\\frac{dA}{dt}=-kA", "A", "t", "separável"],
  ["T'=-k(T-T_a)", "T", "t", "separável"],
  ["y'(x)+0{,}5y(x)=0", "y", "x", "separável"],
];
const RECUSAS = ["", "y+x=0", "y'", "y'=x'", "y'=x, z(0)=1", "y''=y, y(0)=1", "y'=y(2)+1", "\\frac{d(xy)}{dx}=1", "y^{(9)}=y", "y'=\\frac{1}{"];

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

  for (const [latex, funcao, variavel, metodo] of LEITURAS) {
    const lido = await Motor.pedir({ acao: "entender", arvore: Escrita.arvore(latex) });
    const passou = !lido.erro && lido.funcao === funcao && lido.variavel === variavel && lido.metodos[0] === metodo;
    anotar("lê " + latex, passou, JSON.stringify(lido));
  }
  for (const latex of RECUSAS) {
    const lido = await Motor.pedir({ acao: "entender", arvore: Escrita.arvore(latex) });
    anotar(`recusa “${latex}”`, Boolean(lido.erro), JSON.stringify(lido));
  }

  const contas = [
    ["y'+2y=x", ["y(0)=1"], "y=\\frac{x}{2} - \\frac{1}{4} + \\frac{5 e^{- 2 x}}{4}"],
    ["y''+4y=0", ["y(0)=1", "y'(0)=2"], "y=\\sin{\\left(2 x \\right)} + \\cos{\\left(2 x \\right)}"],
    ["y'=y(1-y)", ["y(0)=1"], "y=1"],
  ];
  for (const [equacao, condicoes, esperado] of contas) {
    const antes = performance.now();
    const resposta = await Motor.pedir({ acao: "resolver", arvore: Escrita.arvore(equacao), condicoes: condicoes.map(Escrita.arvore) });
    anotar(`resolve ${equacao} com ${condicoes} (${Math.round(performance.now() - antes)} ms)`,
      resposta.particular === esperado && resposta.confere === "certo", JSON.stringify(resposta).slice(0, 300));
    mostrar(resposta.grupos);
  }
  anotar("nenhuma fórmula com erro", document.querySelectorAll(".ML__error").length === 0, "");

  // O limite de 1 ms sempre estoura. Depois dele, o motor precisa voltar a responder.
  let motivo = "";
  try {
    await Motor.pedir({ acao: "resolver", arvore: Escrita.arvore("y'=\\frac{x+y}{x-y}") }, 1);
  } catch (erro) {
    motivo = erro.motivo;
  }
  anotar("interrompe no tempo limite", motivo === "tempo", motivo);
  const depois = await Motor.pedir({ acao: "resolver", arvore: Escrita.arvore("y'=y") });
  anotar("volta a responder", depois.geral === "y=C e^{x}", JSON.stringify(depois));
  document.getElementById("resumo").textContent = `${total} testes, ${falhas} falhas. Python pronto em ${carga} ms.`;
}

function mostrar(grupos) {
  const lugar = document.getElementById("cartoes");
  for (const [titulo, cartoes] of grupos) {
    const nome = document.createElement("h3");
    nome.textContent = titulo;
    lugar.append(nome);
    for (const { regra, antes, depois, explicacao } of cartoes) {
      const frase = document.createElement("p");
      frase.textContent = `${regra}. ${explicacao}`;
      lugar.append(frase, Formula.criar(Escrita.paraTela(antes)), " → ", Formula.criar(Escrita.paraTela(depois)));
    }
  }
}

rodar().catch((erro) => {
  document.getElementById("resumo").textContent = "FALHOU: " + erro.message;
});

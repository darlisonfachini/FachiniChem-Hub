// Prova que a leitura e o motor funcionam com dois cliques. Também serve de exemplo de uso.
MathfieldElement.fontsDirectory = null; // As fontes vêm de mathlive-fonts.css.
MathfieldElement.soundsDirectory = null;

// [o que se digita, ação, campo da resposta, valor esperado, resto do pedido]
const CASOS = [
  ["\\frac{x^2-1}{x-1}", "dominio", "dominio", "\\mathbb{R}\\setminus\\left\\{1\\right\\}"],
  ["f(x)=\\frac{x}{x}", "dominio", "dominio", "\\mathbb{R}\\setminus\\left\\{0\\right\\}"],
  ["\\sqrt[3]{x-1}", "dominio", "dominio", "\\mathbb{R}"],
  ["x^{\\frac{2}{3}}", "dominio", "dominio", "\\mathbb{R}"],
  ["\\sqrt{x-2}+\\ln(5-x)", "dominio", "dominio", "\\left[2;\\ 5\\right)"],
  ["\\operatorname{tg}(x)", "dominio", "dominio", "\\left\\{x\\in\\mathbb{R} \\mid x\\neq \\frac{\\pi}{2}+k\\pi\\right\\}"],
  ["\\sqrt{ax-4}", "dominio", "dominio", "\\left[2;\\ \\infty\\right)", { valores: { a: "2" } }],
  ["e^{2x}-3e^x+2", "zeros", "zeros", "x=0\\;\\text{ ou }\\;x=\\ln{\\left(2 \\right)}"],
  ["\\operatorname{sen}(2x)", "zeros", "zeros", "x=\\frac{k\\pi}{2}"],
  ["\\cos(x)-x", "zeros", "zeros", "x \\approx 0.73908513"],
  ["\\frac{\\operatorname{sen}(x)}{x}", "limite", "valor", "1", { ponto: 0 }],
  ["\\left(1+\\frac{1}{x}\\right)^x", "limite", "valor", "e", { ponto: "PositiveInfinity" }],
  ["\\frac{|x|}{x}", "limite", "valor", null, { ponto: 0 }],
  ["\\frac{|x|}{x}", "limite", "valor", "-1", { ponto: 0, lado: -1 }],
  ["\\frac{x^2-9}{x-3}", "limite", "valor", "6", { ponto: 3 }],
];
const RECUSAS = ["", "\\frac{x}{0}", "x^2=4", "\\sqrt{", "f(x)", "(-2)^x", "\\sqrt{ax}", "\\cos"];

// Aba científica: [o que se digita, número esperado ou parte da mensagem, opções]. Sem opções, o ângulo é em graus.
const CONTAS = [
  ["2+3\\times4", 14],
  ["0{,}1+0{,}2-0{,}3", 0],
  ["-2^2", -4],
  ["(-8)^{\\frac13}", -2],
  ["\\sin(30)", 0.5],
  ["\\sin(30^\\circ)", 0.5, {"angulo": "radianos"}],
  ["\\sin(\\pi)", 0, {"angulo": "radianos"}],
  ["\\cos(50)", 0.7071067811865476, {"angulo": "grados"}],
  ["\\sin(20)", 0.3420201433256687],
  ["\\operatorname{arcsen}(0{,}5)", 30],
  ["30^\\circ 15'", 30.25],
  ["5!", 120],
  ["\\operatorname{nCr}(5;2)", 10],
  ["\\operatorname{nPr}(5;2)", 20],
  ["\\operatorname{mdc}(12;18)", 6],
  ["\\operatorname{mmc}(4;6;10)", 60],
  ["17\\operatorname{mod}5", 2],
  ["\\operatorname{int}(-3{,}7)", -3],
  ["\\log_3(81)", 4],
  ["\\log(1000)", 3],
  ["\\sum_{n=1}^{10}n^2", 385],
  ["200\\times15\\%", 30],
  ["\\frac{7}{3}", 2.3333333333333335],
  ["\\sqrt{12}", 3.4641016151377544],
  ["\\cteab", 6.02214076e+23],
  ["\\01", 6.02e+23, {"algarismos": 3}],
  ["\\15", 6.7e-11, {"algarismos": 2}],
  ["\\frac{\\01\\,\\11\\,\\13}{500\\times10^{-9}}", 239253.13127739402],
  ["\\02(25+273{,}15)", 2478.957029602388],
  ["A(2+1)", 6, {"variaveis": {"A": 2}}],
  ["\\operatorname{Ans}+1", 6, {"ans": 5}],
  ["\\tan(90)", "tangente"],
  ["\\sqrt{-4}", "raiz real"],
  ["\\frac{1}{0}", "divisão"],
  ["\\ln(-1)", "positivo"],
  ["171!", "171"],
  ["\\99", "código"],
  ["B", "vazia"],
  ["2+", "incompleta"],
  ["\\sin^{-1}(0{,}5)", "ambíguo"],
  ["10^{400}", "10³⁰⁸"],
  ["\\operatorname{Ans}", "anterior"]
];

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

async function testarCientifica() {
  for (const [latex, esperado, opcoes = {}] of CONTAS) {
    let achado;
    try {
      achado = Cientifica.calcular(Escrita.arvore(latex), opcoes).valor;
    } catch (erro) {
      achado = erro.message;
    }
    const certo = typeof esperado === "string" ? String(achado).includes(esperado) : Math.abs(achado - esperado) <= 1e-13 * Math.abs(esperado);
    anotar(`conta ${latex} ${JSON.stringify(opcoes)}`, certo, String(achado));
    if (typeof esperado === "string") continue;
    const { exato, valor } = await Motor.pedir({ acao: "exato", arvore: Escrita.arvore(latex), angulo: opcoes.angulo ?? "graus" });
    if (exato !== null) anotar(`o Python concorda: ${exato}`, Math.abs(valor - achado) <= 1e-12 * Math.max(1, Math.abs(achado)), String(valor));
  }

  const arredondados = [["8.31446261815324", 3, "8.31e0"], ["9.99999e23", 3, "1.00e24"], ["2.5e-3", 1, "3e-3"], ["0.0820573", 2, "8.2e-2"], ["-2.00231930436092", 4, "-2.002e0"], ["101325", 2, "1.0e5"], ["273.15", null, "2.7315e2"]];
  for (const [texto, algarismos, esperado] of arredondados) {
    const achado = Constantes.arredondar(texto, algarismos);
    anotar(`${texto} com ${algarismos ?? "todos os"} algarismos`, achado === esperado, achado);
  }
  anotar("avisa quando se pedem algarismos demais", Constantes.usar("15", 9).aviso.includes("6 algarismos"), Constantes.usar("15", 9).aviso);
  const escritos = [[6.02214076e23, {}, "6,02214076 × 10²³"], [0.1 + 0.2, {}, "0,3"], [-1 / 3, { modo: "fixo", casas: 2 }, "−0,33"], [12345, { modo: "cientifico", casas: 3 }, "1,23 × 10⁴"], [12345, { modo: "engenharia" }, "12,345 × 10³"], [1.5e-7, { modo: "engenharia" }, "150 × 10⁻⁹"]];
  for (const [valor, modo, esperado] of escritos) {
    const achado = Cientifica.escrever(valor, modo);
    anotar(`escreve ${valor} em ${JSON.stringify(modo)}`, achado === esperado, achado);
  }

  // Os códigos no campo: barra, dois números, e a constante entra como uma peça só.
  const campo = document.createElement("math-field");
  document.body.append(campo);
  let recusa = "";
  Constantes.ligarCodigos(campo, () => {}, (mensagem) => { recusa = mensagem; });
  const tecla = (key) => campo.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, composed: true }));
  for (const key of ["\\", "0", "1"]) tecla(key);
  campo.insert("\\cdot 2");
  anotar("\\01 vira constante no campo", campo.getValue("latex").replace(/\s/g, "") === "\\cteab\\cdot2", campo.getValue("latex"));
  anotar("e o campo é lido", Cientifica.calcular(Escrita.arvore(campo.value)).valor === 2 * 6.02214076e23, campo.value);
  campo.value = "";
  for (const key of ["\\", "9", "9"]) tecla(key);
  anotar("código que não existe não entra", campo.value === "" && recusa.includes("\\99"), campo.value);
  campo.remove();
}

// Exemplo de uso para a tela: responde a cada letra, e a forma exata chega depois, do Python.
function ligarCampo() {
  const campo = document.getElementById("campo");
  const espera = document.getElementById("espera");
  const caixa = document.getElementById("algarismos");
  Escrita.prepararCampo(campo, { cientifica: true });
  Constantes.ligarCodigos(campo, (digitado) => {
    const servem = Constantes.lista.filter(({ codigo }) => digitado && codigo.startsWith(digitado.slice(1)));
    espera.textContent = servem.map(({ codigo, nome }) => `\\${codigo} ${nome}`).join(" · ");
  }, (mensagem) => { espera.textContent = mensagem; });
  const mostrarConta = () => {
    const lugar = document.getElementById("resultado");
    try {
      const { valor, constantes, avisos } = Cientifica.calcular(Escrita.arvore(campo.value), { algarismos: Number(caixa.value) || null });
      const usadas = constantes.map((c) => `\\${c.codigo} ${c.nome} = ${Cientifica.escrever(c.numero, { modo: "cientifico", casas: c.texto.replace(/e.*|\D/g, "").length })} ${c.unidade}`);
      lugar.textContent = [Cientifica.escrever(valor), ...usadas, ...avisos].join(" | ");
    } catch (erro) {
      lugar.textContent = campo.value ? erro.message : "";
    }
  };
  campo.addEventListener("input", mostrarConta);
  caixa.addEventListener("input", mostrarConta);
}

async function rodar() {
  ligarCampo();
  const inicio = performance.now();
  await Motor.carregar();
  const carga = Math.round(performance.now() - inicio);

  for (const [latex, acao, campo, esperado, resto] of CASOS) {
    const antes = performance.now();
    const resposta = await Motor.pedir({ acao, arvore: Escrita.arvore(latex), ...resto });
    const tempo = Math.round(performance.now() - antes);
    anotar(`${acao} de ${latex} (${tempo} ms)`, resposta[campo] === esperado, JSON.stringify(resposta).slice(0, 300));
    const grupos = resposta.grupos ?? Object.entries(resposta.metodos ?? {});
    mostrar(latex, resposta.cartoes ? [["Zeros", resposta.cartoes]] : grupos);
  }
  for (const latex of RECUSAS) {
    const resposta = await Motor.pedir({ acao: "dominio", arvore: Escrita.arvore(latex) });
    anotar(`recusa “${latex}”`, Boolean(resposta.erro) && !resposta.detalhe, JSON.stringify(resposta));
  }

  const retas = await Motor.pedir({ acao: "assintotas", arvore: Escrita.arvore("\\frac{x^2+1}{x-1}") });
  anotar("assíntotas de (x²+1)/(x−1)", retas.verticais[0].reta === "x=1" && retas.no_infinito[1].reta === "y=x + 1", JSON.stringify(retas));
  const antes = performance.now();
  const curva = await Motor.pedir({ acao: "curva", arvore: Escrita.arvore("\\tan(x)"), de: -10, ate: 10 });
  anotar(`curva de tg x em trechos (${Math.round(performance.now() - antes)} ms)`, curva.trechos.length === 7, JSON.stringify(curva).slice(0, 200));

  await testarCientifica();

  // O que o motor escreve precisa ser lido de volta com o mesmo sentido.
  for (const latex of ["\\ln(x)^2", "\\sqrt[3]{x}^2", "\\frac{e^{-x}}{\\operatorname{sen}(x)}", "|x-1|"]) {
    const ida = await Motor.pedir({ acao: "entender", arvore: Escrita.arvore(latex) });
    const volta = await Motor.pedir({ acao: "entender", arvore: Escrita.arvore(Escrita.paraTela(ida.funcao)) });
    anotar(`lê de volta ${ida.funcao}`, ida.funcao === volta.funcao, JSON.stringify([ida, volta]));
  }
  anotar("nenhuma fórmula com erro", document.querySelectorAll(".ML__error").length === 0, "");

  // O limite de 1 ms sempre estoura. Depois dele, o motor precisa voltar a responder.
  let motivo = "";
  try {
    await Motor.pedir({ acao: "zeros", arvore: Escrita.arvore("\\cos(x)-x") }, 1);
  } catch (erro) {
    motivo = erro.motivo;
  }
  anotar("interrompe no tempo limite", motivo === "tempo", motivo);
  const depois = await Motor.pedir({ acao: "zeros", arvore: Escrita.arvore("x-1") });
  anotar("volta a responder", depois.zeros === "x=1", JSON.stringify(depois));
  document.getElementById("resumo").textContent = `${total} testes, ${falhas} falhas. Python pronto em ${carga} ms.`;
}

function mostrar(funcao, grupos) {
  const lugar = document.getElementById("cartoes");
  for (const [titulo, cartoes] of grupos) {
    const nome = document.createElement("h3");
    nome.append(Formula.criar(Escrita.paraTela(funcao), { emBloco: false }), " · ", Formula.criar(Escrita.paraTela(titulo.includes("\\") || /[<>]/.test(titulo) ? titulo : `\\text{${titulo}}`), { emBloco: false }));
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

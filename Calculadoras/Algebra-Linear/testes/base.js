// Confere, dentro do navegador, as partes prontas: motor, contas, passos, fórmulas e interrupção.
const lista = document.getElementById("lista");
let total = 0;
let falhas = 0;

function anotar(nome, certo, detalhe = "") {
  total += 1;
  if (!certo) falhas += 1;
  const item = document.createElement("li");
  item.textContent = `${certo ? "certo" : "FALHOU"}: ${nome} ${detalhe}`;
  lista.append(item);
}

const MATRIZES = {
  A: [["1", "2", "3"], ["4", "5", "6"], ["7", "2", "9"]],
  B: [["2", "1", ""], ["1", "2", ""], ["", "", ""]],
};

const CASOS = [
  ["det(A)", "-36"],
  ["posto(A)", "3"],
  ["B^2", "\\begin{pmatrix}5 & 4 \\\\ 4 & 5\\end{pmatrix}"],
  ["2B-3I", "\\begin{pmatrix}1 & 2 \\\\ 2 & 1\\end{pmatrix}"],
  ["B^-1", "\\begin{pmatrix}\\frac{2}{3} & - \\frac{1}{3} \\\\ - \\frac{1}{3} & \\frac{2}{3}\\end{pmatrix}"],
  ["B^n", "\\begin{pmatrix}\\frac{3^{n} + 1}{2} & \\frac{3^{n} - 1}{2} \\\\ \\frac{3^{n} - 1}{2} & \\frac{3^{n} + 1}{2}\\end{pmatrix}"],
  ["hnf(A)", "\\begin{pmatrix}1 & 2 & 3 \\\\ 0 & 3 & 6 \\\\ 0 & 0 & 12\\end{pmatrix}"],
];

async function rodar() {
  const inicio = performance.now();
  await Motor.carregar();
  const carga = Math.round(performance.now() - inicio);
  for (const [texto, esperado] of CASOS) {
    const resposta = await Motor.pedir({ acao: "calcular", texto, matrizes: MATRIZES });
    anotar(texto, resposta.resposta === esperado, resposta.erro ?? resposta.resposta);
  }
  for (const [texto, partes] of [["lu(A)", 3], ["qr(A)", 2], ["svd(B)", 3], ["jordan(B)", 3], ["cholesky(B)", 1]]) {
    const resposta = await Motor.pedir({ acao: "calcular", texto, matrizes: MATRIZES });
    anotar(texto, resposta.exata && Object.keys(resposta.partes ?? {}).length === partes, resposta.erro ?? "");
  }
  const decimal = await Motor.pedir({ acao: "calcular", texto: "exp(A)", matrizes: MATRIZES });
  anotar("exp(A) sai em decimais e avisa", decimal.exata === false, decimal.erro ?? "");
  const recusa = await Motor.pedir({ acao: "calcular", texto: "A+B", matrizes: MATRIZES });
  anotar("recusa tamanhos diferentes", Boolean(recusa.erro), recusa.erro);

  const reducao = await Motor.pedir({ acao: "escalonar", matrizes: MATRIZES });
  anotar("três passos para escalonar A", reducao.passos.length === 3);
  mostrar(reducao.passos);
  const antes = performance.now();
  for (let volta = 0; volta < 200; volta += 1) Formula.criar(reducao.passos[0].antes);
  anotar("200 matrizes desenhadas em menos de 2 s", performance.now() - antes < 2000, `${Math.round(performance.now() - antes)} ms`);
  anotar("nenhuma fórmula com erro", document.querySelectorAll(".ML__error").length === 0);

  let motivo = "";
  try {
    await Motor.pedir({ acao: "calcular", texto: "svd(A)", matrizes: MATRIZES }, 1);
  } catch (erro) {
    motivo = erro.motivo;
  }
  anotar("interrompe no tempo limite", motivo === "tempo", motivo);
  const depois = await Motor.pedir({ acao: "calcular", texto: "tr(A)", matrizes: MATRIZES });
  anotar("volta a responder", depois.resposta === "15", depois.resposta);
  document.getElementById("resumo").textContent = `${total} testes, ${falhas} falhas. Python pronto em ${carga} ms.`;
}

function mostrar(passos) {
  const lugar = document.getElementById("formulas");
  for (const passo of passos) {
    lugar.append(Formula.criar(`${passo.antes} \\xrightarrow{${passo.operacao}} ${passo.depois}`));
  }
}

rodar().catch((erro) => {
  document.getElementById("resumo").textContent = "FALHOU: " + erro.message;
});

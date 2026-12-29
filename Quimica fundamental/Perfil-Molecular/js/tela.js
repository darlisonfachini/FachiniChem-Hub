// Liga o campo de texto, o editor de desenho, a lista de representações, o visor 3D, os sinais,
// as buscas e a leitura de imagens.
const CAMPOS = ["smiles", "inchi", "inchikey"];
const ESPERA = 400; // ms sem mudanças antes dos cálculos demorados
const pegar = (id) => document.getElementById(id);

let bibliotecas = null;
let editor = null;
let atual = null; // representações da molécula na tela, ou null
let ultimaLeitura = 0; // uma leitura ou busca nova anula a anterior, que pode terminar depois
let ultimoEstereo = 0; // o mesmo para a lista de estereoisômeros

function mostrarMensagem(texto, tipo = "") {
  const mensagem = pegar("mensagem");
  mensagem.textContent = texto;
  mensagem.className = `mensagem ${tipo}`;
}

const comSubscritos = (formula) => formula.replace(/\d/g, (algarismo) => "₀₁₂₃₄₅₆₇₈₉"[algarismo]);

function mostrarErro(motivo) {
  mostrarMensagem(atual ? `${motivo} A molécula da tela ainda é a anterior.` : motivo, "erro");
}

// Botão "Abrir com": leva a molécula da tela para outra ferramenta do Hub.
const levarMolecula = window.AbrirCom?.montar(pegar("abrir-com"), "Perfil Molecular");

function mostrarRepresentacoes(representacoes) {
  atual = representacoes;
  levarMolecula?.(atual?.smiles);
  for (const campo of CAMPOS) {
    pegar(campo).textContent = atual ? atual[campo] || "não existe para esta estrutura" : "";
  }
  pegar("formula").textContent = atual ? comSubscritos(atual.formula) : "";
  pegar("massa").textContent = atual ? `${comVirgula(atual.massa, 2)} g/mol` : "";
  for (const botao of document.querySelectorAll("[data-copiar], [data-baixar]")) {
    const campo = botao.dataset.copiar ?? botao.dataset.baixar;
    botao.disabled = !atual?.[campo];
  }
  prepararNomes();
  mostrarPropriedades(atual?.mol);
  mostrarComposicao(atual?.mol);
  mostrarEstereo(atual?.mol);
  mostrarModelo(atual?.mol);
}

// --- Propriedades ---
const comVirgula = (numero, casas) => numero.toFixed(casas).replace(".", ",");

function mostrarPropriedades(molfile) {
  let p = null;
  try {
    p = molfile && Propriedades.calcular(molfile, bibliotecas);
  } catch (erro) {
    console.error(erro);
  }
  pegar("propriedades").hidden = !p;
  if (!p) return;
  const textos = {
    ...p,
    massaExata: `${comVirgula(p.massaExata, 4)} u`,
    logP: comVirgula(p.logP, 2),
    tpsa: `${comVirgula(p.tpsa, 2)} Å²`,
    insaturacoes: p.insaturacoes ?? "não se aplica",
  };
  for (const [campo, texto] of Object.entries(textos)) pegar(campo).textContent = texto;
}

// --- Composição, isótopos e estados de oxidação ---
// Cada célula é um texto; a primeira dá nome à linha.
function linhaDeTabela([titulo, ...celulas]) {
  const linha = document.createElement("tr");
  linha.append(
    Object.assign(document.createElement("th"), { scope: "row", textContent: titulo }),
    ...celulas.map((texto) => Object.assign(document.createElement("td"), { textContent: texto }))
  );
  return linha;
}

const nomeDoPico = (delta) => (delta ? `M${delta > 0 ? "+" : "−"}${Math.abs(delta)}` : "M");
const comSinal = (n) => (n > 0 ? `+${n}` : String(n).replace("-", "−"));

function mostrarComposicao(molfile) {
  let c = null;
  try {
    c = molfile && Composicao.calcular(molfile, bibliotecas);
  } catch (erro) {
    console.error(erro);
  }
  pegar("composicao").hidden = !c;
  pegar("oxidacao").hidden = !c?.oxidacao;
  if (!c) return;
  pegar("elementar").hidden = !c.elementar;
  pegar("elementar-falta").hidden = !!c.elementar;
  pegar("elementar-linhas").replaceChildren(
    ...(c.elementar ?? []).map(({ elemento, n, porcentagem }) => linhaDeTabela([elemento, n, `${comVirgula(porcentagem, 2)}%`]))
  );
  mostrarIsotopos(c.padrao);
  if (c.oxidacao) mostrarOxidacao(c.oxidacao, molfile);
}

function mostrarIsotopos(padrao) {
  pegar("isotopos").hidden = !padrao;
  if (!padrao) {
    pegar("isotopos-texto").textContent = "Não se aplica: um dos elementos não tem isótopos naturais.";
    return;
  }
  const { picos, carga } = padrao;
  const partes = /\./.test(atual.smiles) ? " A estrutura tem mais de uma parte, e a conta junta todas." : "";
  pegar("isotopos-texto").textContent = `M é o pico dos isótopos mais comuns. Aparecem os picos a partir de 0,1%.${partes}`;
  pegar("isotopos-massa").textContent = carga ? "m/z" : "Massa (u)";
  pegar("isotopos-linhas").replaceChildren(
    ...picos.map(({ delta, massa, intensidade }) => linhaDeTabela([nomeDoPico(delta), comVirgula(massa, 4), `${comVirgula(intensidade, 1)}%`]))
  );
  pegar("isotopos-grafico").replaceChildren(
    ...picos.map(({ delta, intensidade }) => {
      const pico = document.createElement("div");
      const barra = document.createElement("i");
      barra.style.height = `${intensidade}%`;
      const trilho = document.createElement("div");
      trilho.append(barra);
      pico.append(trilho, nomeDoPico(delta));
      return pico;
    })
  );
}

function mostrarOxidacao(grupos, molfile) {
  const atomosDe = new Map(); // botão -> átomos a destacar no desenho
  const realcar = (escolhido) => {
    for (const botao of atomosDe.keys()) botao.classList.toggle("realcado", botao === escolhido);
    desenharRealce(molfile, atomosDe.get(escolhido) ?? [], "oxidacao-desenho");
  };
  pegar("oxidacao-lista").replaceChildren(
    ...grupos.map(({ elemento, nox, n, atomos }) => {
      const botao = botaoDoSinal(`${elemento} ${comSinal(nox)}`, [`${n} ${n === 1 ? "átomo" : "átomos"}`], "", realcar);
      atomosDe.set(botao, atomos);
      return botao;
    })
  );
  realcar(null);
}

// --- Fórmula empírica ---
const lerNumero = (texto) => (/^\d+([.,]\d+)?$/.test(texto) ? Number(texto.replace(",", ".")) : NaN);

function calcularEmpirica() {
  const mensagem = pegar("empirica-mensagem");
  const dizer = (texto, tipo = "") => {
    mensagem.textContent = texto;
    mensagem.className = `mensagem ${tipo}`;
  };
  pegar("empirica-resultado").hidden = pegar("completar-o").hidden = true;
  const texto = pegar("analise").value.trim();
  const escrita = pegar("massa-medida").value.trim();
  const massaMolar = escrita ? lerNumero(escrita) : null;
  if (escrita && !(massaMolar > 0)) {
    dizer("Escreva a massa molar só com o número, como 180,2.", "erro");
    return;
  }
  try {
    const { empirica, massa, linhas, aproximada, molecular } = Composicao.formulaEmpirica(texto, massaMolar);
    const partes = [`Fórmula empírica: ${comSubscritos(empirica)} (${comVirgula(massa, 2)} g/mol).`];
    if (molecular?.erro) partes.push("A massa molar não é um múltiplo da massa desta fórmula.");
    else if (molecular) partes.push(`Fórmula molecular: ${comSubscritos(molecular.formula)} (${comVirgula(molecular.massa, 2)} g/mol).`);
    if (aproximada) partes.push("As proporções não ficaram perto de números inteiros: outras fórmulas também podem servir.");
    dizer(partes.join(" "));
    pegar("empirica-linhas").replaceChildren(
      ...linhas.map((l) => linhaDeTabela([
        l.elemento, `${comVirgula(l.medida, 2)}%`, comVirgula(l.mols, 3), comVirgula(l.razao, 2), l.atomos, `${comVirgula(l.calculada, 2)}%`,
      ]))
    );
    pegar("empirica-resultado").hidden = false;
  } catch (erro) {
    if (!(erro instanceof Composicao.ErroDeAnalise)) console.error(erro);
    dizer(erro instanceof Composicao.ErroDeAnalise ? erro.message : "Não foi possível calcular a fórmula.", "erro");
    if (!erro.falta) return;
    // A análise de C, H e N não mede o oxigênio, que costuma ser o resto.
    const resto = comVirgula(erro.falta, 2);
    const botao = pegar("completar-o");
    botao.textContent = `Completar com O ${resto}`;
    botao.hidden = false;
    botao.onclick = () => {
      pegar("analise").value = `${texto.replace(/[;,\s]+$/, "")}; O ${resto}`;
      calcularEmpirica();
    };
  }
}
pegar("form-empirica").addEventListener("submit", (evento) => {
  evento.preventDefault();
  calcularEmpirica();
});

// --- Estereoisômeros ---
function botaoDaOpcao(molfile, nome, aoEscolher) {
  const desenho = document.createElement("img");
  desenho.alt = "";
  // Como imagem, o SVG do RDKit não entra no HTML da página.
  const svg = Leitura.comRDKit(bibliotecas, molfile, (mol) =>
    mol.get_svg_with_highlights(JSON.stringify({ width: 300, height: 220, addStereoAnnotation: true }))
  );
  desenho.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const botao = document.createElement("button");
  botao.type = "button";
  botao.append(desenho, nome);
  botao.addEventListener("click", aoEscolher);
  return botao;
}

// Some com o painel e o refaz logo depois, para não travar a página enquanto calcula.
// Com ponte, o cálculo leva segundos: espera o desenho parar, como o modelo 3D.
function mostrarEstereo(molfile) {
  const pedido = ++ultimoEstereo;
  pegar("estereo").hidden = pegar("estereo-atalho").hidden = true;
  pegar("estereo-opcoes").replaceChildren();
  if (!molfile) return;
  setTimeout(() => {
    if (pedido !== ultimoEstereo) return;
    let opcoes = [];
    let texto = "Escolha uma opção ou ignore este aviso para manter a estrutura sem definição.";
    try {
      opcoes = Estereo.listar(molfile, bibliotecas);
      if (opcoes.length === 1) return;
    } catch (erro) {
      if (!(erro instanceof Estereo.ErroDeEstereo)) console.error(erro);
      texto = erro instanceof Estereo.ErroDeEstereo ? erro.message : "Não foi possível listar os estereoisômeros.";
    }
    pegar("estereo-texto").textContent = texto;
    pegar("estereo-ponte").hidden = !opcoes.ponteNaoConferida;
    pegar("estereo-opcoes").replaceChildren(
      ...opcoes.map(({ molfile, descricao, meso }) => {
        const nome = meso ? `${descricao} (meso)` : descricao;
        return botaoDaOpcao(molfile, nome, () => escolher(molfile, `Opção escolhida: ${nome}.`));
      })
    );
    pegar("estereo").hidden = pegar("estereo-atalho").hidden = false;
  }, Estereo.temPonte(molfile, bibliotecas) ? ESPERA : 0);
}

// --- Modelo 3D ---
let modelo = null; // modelo 3D da molécula na tela, ou null
let esperaDoModelo; // o cálculo marcado; uma molécula nova o cancela
let ultimoModelo = 0; // e também para o que já começou
let visor3d = null;

function mostrarModelo(molfile) {
  clearTimeout(esperaDoModelo);
  const pedido = ++ultimoModelo;
  modelo = null;
  pegar("baixar-3d").disabled = true;
  pegar("modelo").hidden = pegar("sinais").hidden = !molfile;
  if (!molfile) return;
  pegar("sinais-texto").textContent = "Calculando...";
  pegar("sinais-conteudo").hidden = true;
  pegar("modelo-texto").textContent = "Calculando...";
  // Invisível, mas no lugar: a página não pula a cada traço do desenho.
  pegar("visor").style.visibility = "hidden";
  pegar("modelo-legenda").hidden = true;
  esperaDoModelo = setTimeout(() => calcularModelo(molfile, pedido), ESPERA);
}

async function calcularModelo(molfile, pedido) {
  let resultado = {};
  const velho = () => pedido !== ultimoModelo;
  try {
    resultado = await Modelo3D.gerar(molfile, bibliotecas, velho);
  } catch (erro) {
    console.error(erro);
  }
  if (velho()) return;
  mostrarSinais(molfile, resultado, velho);
  if (!resultado.xyz) {
    pegar("visor").hidden = true;
    pegar("modelo-texto").textContent = Modelo3D.MENSAGENS[resultado.motivo] ?? "Não foi possível montar o modelo 3D.";
    return;
  }
  modelo = resultado;
  pegar("baixar-3d").disabled = false;
  const isomero = modelo.indefinida
    ? " A estereoquímica não está definida: este é um dos isômeros possíveis."
    : "";
  pegar("modelo-legenda").textContent =
    `Um confôrmero de energia baixa (campo de força MMFF94), não a única forma da molécula.${isomero} Arraste para girar.`;
  try {
    desenharModelo(modelo.mol);
    pegar("modelo-texto").textContent = "";
    pegar("modelo-legenda").hidden = false;
  } catch (erro) {
    console.error(erro);
    pegar("visor").hidden = true;
    pegar("modelo-texto").textContent =
      "O navegador não conseguiu abrir o visor 3D, que precisa de WebGL. O MOL 3D ainda pode ser baixado.";
  }
}

function desenharModelo(mol) {
  const visor = pegar("visor");
  visor.hidden = false;
  visor.style.visibility = "";
  if (!visor3d) {
    visor.replaceChildren();
    const fundo = getComputedStyle(document.documentElement).getPropertyValue("--painel").trim();
    visor3d = $3Dmol.createViewer(visor, { backgroundColor: fundo });
  }
  visor3d.removeAllModels();
  visor3d.addModel(mol, "mol");
  visor3d.setStyle({}, { stick: { radius: 0.14 }, sphere: { scale: 0.25 } });
  visor3d.resize();
  visor3d.zoomTo();
  visor3d.render();
}

// --- Sinais de RMN ---
const contados = (n) => (n ? `${n} ${n === 1 ? "sinal" : "sinais"}` : "Não possui sinais");

function desenharRealce(molfile, atomos, onde = "sinais-desenho") {
  const svg = Leitura.comRDKit(bibliotecas, molfile, (mol) =>
    mol.get_svg_with_highlights(JSON.stringify({ width: 420, height: 300, atoms: atomos, bonds: [] }))
  );
  pegar(onde).src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// O sinal fica destacado sob o mouse ou com o foco, que é onde o toque o deixa.
function botaoDoSinal(rotulo, partes, nota, realcar) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "sinal";
  const nome = document.createElement("strong");
  nome.textContent = rotulo;
  botao.append(nome, ` · ${partes.join(" · ")}`);
  if (nota) {
    const texto = document.createElement("small");
    texto.textContent = nota;
    botao.append(texto);
  }
  for (const evento of ["mouseenter", "focus", "click"]) botao.addEventListener(evento, () => realcar(botao));
  for (const evento of ["mouseleave", "blur"]) {
    botao.addEventListener(evento, () => realcar(document.activeElement));
  }
  return botao;
}

const NO_DEPT = { "1": "para cima", "-1": "para baixo", "0": "não aparece" };

function preencherDept(c) {
  const linhas = c.map((sinal, i) => [`C${i + 1}`, sinal.tipo === "C" ? "C sem H" : comSubscritos(sinal.tipo), Sinais.dept(sinal.tipo)]);
  const quantos = (dept, valor) => linhas.filter(([, , esperado]) => esperado[dept] === valor).length;
  const resumo135 = [[1, "para cima"], [-1, "para baixo"]]
    .filter(([valor]) => quantos("dept135", valor))
    .map(([valor, nome]) => `${quantos("dept135", valor)} ${nome}`);
  pegar("dept").hidden = !c.length;
  pegar("total-135").textContent = resumo135.join(" e ") || "nenhum sinal";
  pegar("total-90").textContent = quantos("dept90", 1) ? contados(quantos("dept90", 1)) : "nenhum sinal";
  pegar("dept-linhas").replaceChildren(
    ...linhas.map(([rotulo, tipo, { dept135, dept90 }]) => {
      const linha = document.createElement("tr");
      const nome = Object.assign(document.createElement("th"), { scope: "row", textContent: rotulo });
      const celulas = [tipo, NO_DEPT[dept135], NO_DEPT[dept90]].map((texto) =>
        Object.assign(document.createElement("td"), { textContent: texto, className: texto === NO_DEPT[0] ? "ausente" : "" })
      );
      linha.append(nome, ...celulas);
      return linha;
    })
  );
}

function preencherSinais(molfile, { h, c, avisos }) {
  const atomosDe = new Map(); // botão -> átomos a destacar no desenho
  const realcar = (escolhido) => {
    for (const botao of atomosDe.keys()) botao.classList.toggle("realcado", botao === escolhido);
    desenharRealce(molfile, atomosDe.get(escolhido) ?? []);
  };
  const botao = (rotulo, sinal, elemento, atomos, nota) => {
    const partes = [`${sinal.atomos.length} ${elemento}`, sinal.tipo === "C" ? "C sem H" : comSubscritos(sinal.tipo)];
    const novo = botaoDoSinal(rotulo, partes, nota, realcar);
    atomosDe.set(novo, Sinais.noDesenho(molfile, bibliotecas, atomos));
    return novo;
  };

  const noCarbono = h.filter((s) => !s.emHeteroatomo);
  const trocaveis = h.filter((s) => s.emHeteroatomo);
  // Dois sinais no mesmo carbono: os H dele são diferentes entre si.
  const divide = (sinal) =>
    noCarbono.some((outro) => outro !== sinal && outro.portadores.some((p) => sinal.portadores.includes(p)));
  const botaoDeH = (sinal) =>
    botao(`H${h.indexOf(sinal) + 1}`, sinal, "H", sinal.portadores,
      !sinal.emHeteroatomo && divide(sinal) ? "H diastereotópicos do mesmo carbono" : "");

  const tiposTrocaveis = [...new Set(trocaveis.map((s) => s.tipo.slice(0, 2)))].join(" e ");
  pegar("total-h").textContent =
    noCarbono.length || !trocaveis.length
      ? contados(noCarbono.length) + (trocaveis.length ? `, mais ${trocaveis.length} de ${tiposTrocaveis}` : "")
      : `${contados(trocaveis.length)}, de ${tiposTrocaveis}`;
  pegar("total-c").textContent = contados(c.length);
  pegar("lista-h").replaceChildren(...noCarbono.map(botaoDeH));
  pegar("trocaveis").hidden = !trocaveis.length;
  pegar("lista-trocaveis").replaceChildren(...trocaveis.map(botaoDeH));
  pegar("lista-c").replaceChildren(...c.map((sinal, i) => botao(`C${i + 1}`, sinal, "C", sinal.atomos, "")));
  preencherDept(c);
  pegar("sinais-avisos").replaceChildren(
    ...avisos.map((aviso) => Object.assign(document.createElement("li"), { textContent: aviso }))
  );
  realcar(null);
}

async function mostrarSinais(molfile, modelo3d, velho) {
  await new Promise((continuar) => setTimeout(continuar)); // o modelo 3D aparece primeiro
  if (velho()) return;
  let texto = "Não foi possível contar os sinais.";
  try {
    const sinais = await Sinais.contar(molfile, bibliotecas, modelo3d);
    if (velho()) return;
    if (sinais.motivo === "sem-nucleos") texto = "Não possui sinais de ¹H nem de ¹³C: a estrutura não tem ¹H nem carbono.";
    else if (sinais.motivo) texto = `A contagem usa o modelo 3D. ${Modelo3D.MENSAGENS[sinais.motivo]}`;
    else if (sinais.h) {
      preencherSinais(molfile, sinais);
      pegar("sinais-conteudo").hidden = false;
      texto = "";
    }
  } catch (erro) {
    console.error(erro);
  }
  pegar("sinais-texto").textContent = texto;
}

function mostrarMolecula(molfile) {
  editor.setMolecule(bibliotecas.OCL.Molecule.fromMolfile(molfile));
  mostrarRepresentacoes(Representacoes.gerar(molfile, bibliotecas));
}

function escolher(molfile, mensagem) {
  ultimaLeitura += 1;
  esconderBusca();
  mostrarMolecula(molfile);
  mostrarMensagem(mensagem);
}

// --- Do texto para a tela ---
async function lerTexto(texto) {
  const leitura = ++ultimaLeitura;
  esconderBusca();
  try {
    const { formato, molfile, aviso } = await Leitura.ler(texto, bibliotecas);
    if (leitura !== ultimaLeitura) return;
    mostrarMolecula(molfile);
    esconderConferencia();
    mostrarMensagem(`Li como: ${Leitura.NOMES_DOS_FORMATOS[formato]}. ${aviso}`);
    // Só letras, como "CO", também pode ser um nome.
    const limpo = texto.trim();
    if (formato === "smiles" && /^\p{L}{2,}$/u.test(limpo)) {
      pegar("como-nome").hidden = false;
      pegar("como-nome").onclick = () => {
        pegar("como-nome").hidden = true;
        mostrarMensagem(`Ler "${limpo}" como nome.`);
        oferecerBusca("nome", limpo);
      };
    }
  } catch (erro) {
    if (leitura !== ultimaLeitura) return;
    if (!(erro instanceof Leitura.ErroDeLeitura)) console.error(erro);
    if (Object.hasOwn(DESTINOS, erro.motivo)) {
      mostrarMensagem(erro.message);
      oferecerBusca(erro.motivo, texto.trim());
      return;
    }
    mostrarErro(erro instanceof Leitura.ErroDeLeitura ? erro.message : "Não foi possível ler esta molécula.");
  }
}

// --- Buscas fora do computador: nada é enviado antes do clique ---
const DESTINOS = {
  nome: "O nome será enviado ao OPSIN (EMBL-EBI) e ao PubChem (NIH).",
  cas: "O número CAS será enviado ao PubChem (NIH).",
  inchikey: "A InChIKey será enviada ao PubChem (NIH).",
};
const BUSCAS = {
  nome: { pedir: Servicos.buscarNome, descrever: ({ nome, fonte }) => `nome "${nome}" (${fonte})` },
  cas: {
    pedir: (texto, opcoes) => Servicos.buscarCas(Leitura.numeroCas(texto), opcoes),
    descrever: (_, texto) => `número CAS ${Leitura.numeroCas(texto)} (PubChem)`,
  },
  inchikey: { pedir: Servicos.buscarChave, descrever: () => "InChIKey (PubChem)" },
};
let oferta = null; // { formato, texto } que o botão "Buscar" vai enviar

function oferecerBusca(formato, texto) {
  oferta = { formato, texto };
  pegar("busca-texto").textContent = DESTINOS[formato];
  pegar("buscar").disabled = false;
  pegar("busca").hidden = false;
}

function esconderBusca() {
  pegar("busca").hidden = pegar("como-nome").hidden = pegar("achados").hidden = true;
}

async function buscar() {
  const { formato, texto } = oferta;
  const leitura = ++ultimaLeitura;
  pegar("buscar").disabled = true;
  mostrarMensagem("Buscando...");
  try {
    const { pedir, descrever } = BUSCAS[formato];
    const achado = await pedir(texto, { bibliotecas });
    const descricao = descrever(achado, texto);
    const moleculas = [];
    for (const smiles of achado.estruturas) moleculas.push((await Leitura.ler(smiles, bibliotecas)).molfile);
    if (leitura !== ultimaLeitura) return;
    const usar = (molfile) => {
      esconderConferencia(); // é outra molécula, não a da imagem
      escolher(molfile, `Li como: ${descricao}.`);
    };
    if (moleculas.length === 1) {
      usar(moleculas[0]);
      return;
    }
    esconderBusca();
    pegar("achados-opcoes").replaceChildren(
      ...moleculas.map((molfile, i) =>
        botaoDaOpcao(molfile, `Estrutura ${i + 1}`, () => usar(molfile))
      )
    );
    pegar("achados").hidden = false;
    mostrarMensagem(`O ${descricao} dá ${moleculas.length} estruturas. Escolha uma abaixo.`);
  } catch (erro) {
    if (leitura !== ultimaLeitura) return;
    if (!(erro instanceof Servicos.ErroDeServico)) console.error(erro);
    pegar("buscar").disabled = false;
    mostrarErro(erro instanceof Servicos.ErroDeServico ? erro.message : "Não foi possível fazer a busca.");
  }
}

// --- Imagem ---
const PARECE_IMAGEM = /\.(png|jpe?g|webp|gif|bmp)$/i;
// Deixa o navegador pintar o recado antes de o leitor ocupar o processador. Numa aba
// escondida não há pintura, e o tempo resolve.
const pintar = () =>
  new Promise((continuar) => {
    requestAnimationFrame(() => setTimeout(continuar));
    setTimeout(continuar, 200);
  });

function esconderConferencia() {
  pegar("conferir").hidden = true;
}

function mostrarConferencia(imagem, confianca) {
  const quadro = pegar("conferir-imagem");
  URL.revokeObjectURL(quadro.src);
  quadro.src = URL.createObjectURL(imagem);
  pegar("conferir-aviso").hidden = confianca >= 0.5;
  pegar("conferir").hidden = false;
}

async function lerImagem(imagem) {
  if (imagem.size > 20_000_000) {
    mostrarMensagem("Esta imagem é grande demais. O limite é de 20 MB.", "erro");
    return;
  }
  const leitura = ++ultimaLeitura;
  const velha = () => leitura !== ultimaLeitura;
  esconderBusca();
  try {
    if (!Imagem.carregado()) {
      mostrarMensagem("Preparando o leitor de imagem. Na primeira vez, leva alguns segundos...");
      await pintar();
      await Imagem.preparar();
      if (velha()) return;
    }
    mostrarMensagem("Lendo a imagem...");
    await pintar();
    if (velha()) return;
    const { smiles, confianca } = await Imagem.ler(imagem);
    if (velha()) return;
    // Daqui em diante, o mesmo caminho de um SMILES digitado.
    const { molfile } = await Leitura.ler(smiles, bibliotecas);
    if (velha()) return;
    entrada.value = smiles;
    mostrarMolecula(molfile);
    mostrarConferencia(imagem, confianca);
    mostrarMensagem("Li da imagem. Confira o desenho: a leitura pode errar um átomo, uma ligação ou a estereoquímica.");
  } catch (erro) {
    if (velha()) return;
    if (erro instanceof Imagem.ErroDeImagem) {
      mostrarErro(erro.message);
      return;
    }
    if (!(erro instanceof Leitura.ErroDeLeitura)) console.error(erro);
    mostrarErro("O leitor não entendeu esta imagem. Tente recortar só a molécula ou desenhe no editor.");
  }
}

// --- Nomes e número CAS ---
const NOMES = ["popular", "iupac", "cas"];

function mostrarNome(campo, valor, ausencia) {
  const texto = pegar(campo);
  texto.textContent = valor ?? ausencia;
  texto.classList.toggle("ausente", !valor);
  const copia = document.querySelector(`[data-copiar="${campo}"]`);
  copia.hidden = copia.disabled = !valor;
}

function prepararNomes() {
  for (const campo of NOMES) mostrarNome(campo, null, atual?.inchikey ? "ainda não buscado" : "");
  pegar("buscar-nomes").hidden = false;
  pegar("buscar-nomes").disabled = !atual?.inchikey;
  pegar("nomes-texto").textContent = "Envia a InChIKey ao PubChem (NIH).";
}

async function buscarNomes() {
  const alvo = atual; // se a molécula mudar, a resposta não serve mais
  pegar("buscar-nomes").disabled = true;
  pegar("nomes-texto").textContent = "Buscando...";
  let achado = null;
  let erroNaBusca = null;
  try {
    achado = await Servicos.identificar(alvo.inchikey, { bibliotecas });
  } catch (erro) {
    if (!(erro instanceof Servicos.ErroDeServico)) console.error(erro);
    erroNaBusca = erro instanceof Servicos.ErroDeServico ? erro.message : "Não foi possível fazer a busca.";
  }
  if (atual !== alvo) return;
  pegar("buscar-nomes").disabled = false;
  if (erroNaBusca) {
    pegar("nomes-texto").textContent = erroNaBusca;
    return;
  }
  const { popular, iupac, cas, erroNoCas } = achado;
  Object.assign(atual, { popular: popular?.nome, iupac, cas });
  mostrarNome("popular", popular?.nome, "não possui, ou o PubChem não o registra");
  mostrarNome("iupac", iupac, "o PubChem não tem");
  mostrarNome("cas", cas, erroNoCas ? "não foi possível buscar" : "o PubChem não tem");
  const emIngles = [popular?.lingua === "en" && "popular", iupac && "IUPAC"].filter(Boolean);
  const lingua = emIngles.length > 1 ? " Nomes em inglês." : emIngles.length ? ` Nome ${emIngles[0]} em inglês.` : "";
  pegar("buscar-nomes").hidden = !erroNoCas; // com falha, dá para tentar de novo
  pegar("nomes-texto").textContent = erroNoCas ? erroNoCas.message : `Fonte: PubChem.${lingua}`;
}

// --- Do desenho para a tela ---
function lerDesenho() {
  ultimaLeitura += 1;
  esconderBusca();
  const mol = editor.getMolecule();
  if (mol.getAllAtoms() === 0) {
    mostrarRepresentacoes(null);
    mostrarMensagem("");
    return;
  }
  const representacoes = Representacoes.gerar(mol.toMolfile(), bibliotecas);
  mostrarRepresentacoes(representacoes);
  if (representacoes) mostrarMensagem("Li como: desenho.");
  else mostrarMensagem("Este desenho não é uma molécula possível. Confira o número de ligações de cada átomo.", "erro");
}

// --- Copiar e baixar ---
async function copiar(botao) {
  await navigator.clipboard.writeText(atual[botao.dataset.copiar]);
  const rotulo = botao.textContent;
  botao.textContent = "Copiado";
  setTimeout(() => (botao.textContent = rotulo), 1200);
}

function baixar(texto, nome) {
  const tipo = nome.endsWith(".svg") ? "image/svg+xml" : "chemical/x-mdl-molfile";
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

for (const botao of document.querySelectorAll("[data-copiar]")) {
  botao.addEventListener("click", () =>
    copiar(botao).catch(() => mostrarMensagem("O navegador não deixou copiar. Selecione o texto e use Ctrl+C.", "erro"))
  );
}
for (const botao of document.querySelectorAll("[data-baixar]")) {
  const formato = botao.dataset.baixar;
  botao.addEventListener("click", () => baixar(atual[formato], `molecula.${formato}`));
}
pegar("baixar-3d").addEventListener("click", () => baixar(modelo.mol, "molecula-3d.mol"));
// A roda do mouse rola a página, em vez de aproximar a molécula e prender a rolagem.
pegar("visor").addEventListener("wheel", (evento) => evento.stopPropagation(), { capture: true });

// --- Campo único ---
const entrada = pegar("entrada");
pegar("form-entrada").addEventListener("submit", (evento) => {
  evento.preventDefault(); // sem isto, o navegador recarregaria a página
  lerTexto(entrada.value);
});
entrada.addEventListener("keydown", (evento) => {
  if (evento.key !== "Enter" || evento.shiftKey) return;
  evento.preventDefault();
  lerTexto(entrada.value);
});
// Quem muda o texto desiste da busca oferecida ou em andamento.
entrada.addEventListener("input", () => {
  pegar("como-nome").hidden = true;
  if (pegar("busca").hidden) return;
  ultimaLeitura += 1;
  esconderBusca();
  mostrarMensagem("");
});
pegar("buscar").addEventListener("click", buscar);
pegar("buscar-nomes").addEventListener("click", buscarNomes);
// A imagem da área de transferência, se é isso que se cola. Quem copia de um editor de texto
// leva texto e imagem juntos: no campo de texto, vale o texto.
function imagemColada({ clipboardData, target }) {
  if (target === entrada && clipboardData.getData("text/plain")) return null;
  return Array.from(clipboardData.files).find((arquivo) => arquivo.type.startsWith("image/")) ?? null;
}
// Ao colar texto, lê na hora. O setTimeout espera o texto entrar no campo.
entrada.addEventListener("paste", (evento) => {
  if (!imagemColada(evento)) setTimeout(() => bibliotecas && lerTexto(entrada.value));
});
// Uma imagem pode ser colada em qualquer lugar da página.
document.addEventListener("paste", (evento) => {
  const imagem = imagemColada(evento);
  if (!imagem) return;
  evento.preventDefault();
  if (bibliotecas) lerImagem(imagem);
});

for (const botao of document.querySelectorAll("[data-exemplo]")) {
  botao.addEventListener("click", () => {
    entrada.value = botao.dataset.exemplo;
    lerTexto(entrada.value);
  });
}

// --- Arquivos: botão ou arrastar para qualquer lugar da página ---
async function lerArquivo(arquivo) {
  if (!arquivo) return;
  if (arquivo.type.startsWith("image/") || PARECE_IMAGEM.test(arquivo.name)) {
    lerImagem(arquivo);
    return;
  }
  if (arquivo.size > 5_000_000) {
    mostrarMensagem("Este arquivo é grande demais. O limite é de 5 MB.", "erro");
    return;
  }
  const texto = await arquivo.text();
  // Um arquivo .smi traz um SMILES por linha, seguido do nome.
  entrada.value = /\.(smi|smiles)$/i.test(arquivo.name) ? texto.trim().split(/\s/)[0] : texto;
  lerTexto(entrada.value);
}
pegar("arquivo").addEventListener("change", (evento) => {
  lerArquivo(evento.target.files[0]);
  evento.target.value = ""; // permite escolher o mesmo arquivo de novo
});
document.addEventListener("dragover", (evento) => evento.preventDefault());
document.addEventListener("drop", (evento) => {
  if (!evento.dataTransfer.files.length) return;
  evento.preventDefault();
  if (bibliotecas) lerArquivo(evento.dataTransfer.files[0]);
});

pegar("limpar").addEventListener("click", () => {
  entrada.value = "";
  editor.clearAll();
  esconderConferencia();
  lerDesenho();
});

// --- Início ---
async function iniciar() {
  mostrarRepresentacoes(null);
  mostrarMensagem("Carregando as bibliotecas de química...");
  try {
    bibliotecas = await Bibliotecas.carregar();
    editor = new bibliotecas.OCL.CanvasEditor(pegar("editor"), { initialMode: "molecule" });
    editor.setOnChangeListener((evento) => {
      if (evento.type === "molecule" && evento.isUserEvent) lerDesenho();
    });
    for (const controle of document.querySelectorAll("fieldset")) controle.disabled = false;
    mostrarMensagem("");
    const recebida = window.AbrirCom?.recebido();
    if (recebida) {
      entrada.value = recebida;
      lerTexto(recebida);
    }
  } catch (erro) {
    console.error(erro);
    mostrarMensagem("As bibliotecas de química não carregaram. Recarregue a página com F5.", "erro");
  }
}
iniciar();

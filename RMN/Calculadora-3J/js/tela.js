// Desenha os painéis e os mantém sincronizados.
// Toda mudança segue o mesmo caminho: altera `estado` e chama atualizar().

const FUNDO_3D = "#1d1c1b"; // igual a --campo em visual/tema.css

// As moléculas prontas e, depois delas, as que o usuário calcular nesta visita.
const moleculas = [...window.MOLECULAS];

const estado = {
  molecula: window.MOLECULAS[0],
  par: window.MOLECULAS[0].parInicial,
  temperatura: 298, // kelvin
  equacao: "haasnoot", // ou "karplus"
  conformero: 0, // 0 é o mais estável
  primeiroH: null, // H já clicado, à espera do segundo
  aviso: "",
};

// As cores usuais de N, Br e I quase somem no fundo escuro: aqui, tons mais claros delas.
const CORES_DOS_ATOMOS = { N: "#8fa8ff", Br: "#e8917f", I: "#d08cf0" };

const visor = criarVisor();

function temWebGL() {
  const tela = document.createElement("canvas");
  return Boolean(tela.getContext("webgl2") || tela.getContext("webgl"));
}

// Devolve null se o navegador não conseguir abrir o 3D.
function criarVisor() {
  const caixa = document.getElementById("visor3d");
  try {
    if (!temWebGL()) throw new Error("WebGL indisponível");
    return $3Dmol.createViewer(caixa, { backgroundColor: FUNDO_3D });
  } catch (erro) {
    console.warn("Painel 3D desligado:", erro.message);
    caixa.innerHTML =
      '<p class="aviso">Seu navegador não conseguiu abrir o 3D. Sem ele não dá para trocar o par de H, mas o resto da página funciona.</p>';
    return null;
  }
}

function numero(valor, casas) {
  return valor.toFixed(casas).replace(".", ",").replace("-", "−");
}

function porcentagem(fracao) {
  return fracao > 0 && fracao < 0.01 ? "menos de 1%" : `${numero(fracao * 100, 0)}%`;
}

// A população de um confôrmero está dividida entre os seus pares de H.
function populacaoDoConformero(resultado, conformero) {
  return resultado.pontos
    .filter((p) => p.conformero === conformero)
    .reduce((soma, p) => soma + p.populacao, 0);
}

// Converte um confôrmero dos nossos dados para o formato da biblioteca 3Dmol.
function atomosPara3Dmol(molecula, conformero) {
  const atomos = molecula.atomos.map((elemento, i) => {
    const [x, y, z] = molecula.conformeros[conformero].xyz[i];
    return { elem: elemento, serial: i, x, y, z, bonds: [], bondOrder: [] };
  });
  for (const [a, b, ordem] of molecula.ligacoes) {
    atomos[a].bonds.push(b);
    atomos[a].bondOrder.push(ordem);
    atomos[b].bonds.push(a);
    atomos[b].bondOrder.push(ordem);
  }
  return atomos;
}

let moleculaCentralizada = null;
let modeloNaTela = null;
let proporcaoNaTela = 1;

// Num painel mais estreito que alto, a molécula precisa de menos aproximação.
function proporcaoDoVisor() {
  const caixa = document.getElementById("visor3d");
  return Math.min(1, caixa.clientWidth / caixa.clientHeight);
}

// Ao girar o celular ou mudar a janela, reaproxima sem desfazer o giro.
function ajustarVisor() {
  if (!visor) return;
  const proporcao = proporcaoDoVisor();
  visor.resize();
  visor.zoom(proporcao / proporcaoNaTela);
  proporcaoNaTela = proporcao;
  visor.render();
}

function desenharMolecula(resultado) {
  const { molecula, conformero } = estado;
  document.getElementById("titulo-molecula").textContent = molecula.nome;

  const energia = numero(molecula.conformeros[conformero].energia, 2);
  const descricao = conformero === 0 ? "o mais estável" : `${energia} kcal/mol acima do mais estável`;
  document.getElementById("legenda-conformero").textContent =
    `Confôrmero ${conformero + 1} de ${molecula.conformeros.length}: ${descricao}. ` +
    `População: ${porcentagem(populacaoDoConformero(resultado, conformero))}.`;

  const avisos = (molecula.avisos ?? []).map((codigo) => {
    const item = document.createElement("li");
    item.textContent = Validacao.MENSAGENS[codigo];
    return item;
  });
  document.getElementById("avisos-molecula").replaceChildren(...avisos);
  desenharPar();

  // A temperatura não muda o 3D: só redesenha se mudou algo que aparece nele.
  const modelo = JSON.stringify([molecula.id, conformero, estado.par, estado.primeiroH]);
  if (!visor || modelo === modeloNaTela) return;
  modeloNaTela = modelo;
  visor.removeAllModels();
  visor.removeAllShapes();
  visor.removeAllLabels();
  visor.addModel().addAtoms(atomosPara3Dmol(molecula, conformero));
  visor.setStyle({}, { stick: { radius: 0.12 }, sphere: { scale: 0.27 } });
  for (const [elem, color] of Object.entries(CORES_DOS_ATOMOS)) {
    visor.setStyle({ elem }, { stick: { radius: 0.12, color }, sphere: { scale: 0.27, color } });
  }
  visor.setClickable({}, true, (atomo) => clicarAtomo(atomo.serial));
  destacarPar();
  // Só recentraliza ao trocar de molécula, para não desfazer o giro do usuário.
  if (moleculaCentralizada !== molecula.id) {
    visor.setView([0, 0, 0, 0, 0, 0, 0, 1]); // desfaz o giro feito na molécula anterior
    visor.zoomTo();
    proporcaoNaTela = proporcaoDoVisor();
    // As moléculas grandes pedem menos aproximação.
    visor.zoom((molecula.atomos.length > 15 ? 1.2 : 1.5) * proporcaoNaTela);
    visor.rotate(15, "y"); // um pouco de lado, para dar noção de profundidade
    visor.rotate(15, "x");
    moleculaCentralizada = molecula.id;
  }
  visor.render();
}

const COR_DO_PAR = "#ff9b71";

// Pinta os H escolhidos e, com o par completo, a ligação C-C entre eles.
function destacarPar() {
  const { molecula, conformero, par, primeiroH } = estado;
  const ponto = (atomo) => {
    const [x, y, z] = molecula.conformeros[conformero].xyz[atomo];
    return { x, y, z };
  };
  const escolhidos = primeiroH === null ? par : [primeiroH];
  escolhidos.forEach((h, i) => {
    visor.setStyle(
      { serial: h },
      { stick: { radius: 0.12, color: COR_DO_PAR }, sphere: { scale: 0.32, color: COR_DO_PAR } }
    );
    visor.addLabel(molecula.nomes[h] ?? String(i + 1), {
      position: ponto(h),
      alignment: "center",
      inFront: true,
      showBackground: false,
      fontColor: "#1d2733",
      fontSize: 15,
      bold: true,
    });
  });
  if (primeiroH !== null) return;
  const [c1, c2] = par.map((h) => Calculo.vizinhos(molecula, h)[0]);
  visor.addCylinder({ start: ponto(c1), end: ponto(c2), radius: 0.17, color: COR_DO_PAR });
}

// O carbono a que o H está ligado: "CH₃", "CHCl₂", "CH(OH)"...
function nomeDoCarbono(molecula, h) {
  const [carbono] = Calculo.vizinhos(molecula, h);
  const vizinhos = Calculo.vizinhos(molecula, carbono);
  const contar = (elemento) => vizinhos.filter((a) => molecula.atomos[a] === elemento).length;
  const indice = (n) => ["", "", "₂", "₃"][n];
  const temOH = vizinhos.some(
    (a) => molecula.atomos[a] === "O" && Calculo.vizinhos(molecula, a).some((v) => molecula.atomos[v] === "H")
  );
  const halogenios = ["F", "Cl", "Br", "I"]
    .filter((elemento) => contar(elemento) > 0)
    .map((elemento) => elemento + indice(contar(elemento)))
    .join("");
  return `CH${indice(contar("H"))}${halogenios}${temOH ? "(OH)" : ""}`;
}

// "H1", quando o H tem nome usual; senão, "H do CH₂".
function nomeDoH(molecula, h) {
  return molecula.nomes[h] ?? `H do ${nomeDoCarbono(molecula, h)}`;
}

function desenharPar() {
  const { molecula, par, primeiroH } = estado;
  const legenda = document.getElementById("legenda-par");
  document.getElementById("aviso-par").textContent = estado.aviso;
  if (primeiroH !== null) {
    legenda.textContent = `${nomeDoH(molecula, primeiroH)} escolhido. Agora clique num H de um carbono vizinho.`;
    return;
  }
  const { pares } = Calculo.gruposDoPar(molecula, ...par);
  // Com nome usual, ele próprio é o rótulo no 3D; sem nome, o rótulo é a ordem do clique.
  const [nome1, nome2] = par.map((h, i) => molecula.nomes[h] ?? `${nomeDoH(molecula, h)} (${i + 1})`);
  const media = pares.length > 1 ? ", média sobre os H equivalentes" : "";
  legenda.textContent = `Par em destaque: ${nome1} e ${nome2}${media}.`;
}

const AVISOS = {
  "nao-vicinal": "Esses dois H não são vicinais. Escolha H em carbonos vizinhos.",
  heteroatomo: "A equação vale só para H-C-C-H. H de OH não entra.",
  "nao-sp3": "A equação vale só entre carbonos sp³. H de C=C, de CHO e de anel aromático não entram.",
};

// Primeiro clique marca um H; o segundo completa o par ou explica por que não dá.
function clicarAtomo(atomo) {
  const { molecula, primeiroH } = estado;
  if (molecula.atomos[atomo] !== "H") return;
  estado.aviso = "";
  const recusa = Calculo.recusaDoH(molecula, atomo);
  if (primeiroH === null && recusa === null) {
    estado.primeiroH = atomo;
  } else {
    const resultado = recusa ?? Calculo.classificarPar(molecula, primeiroH, atomo);
    if (resultado === "ok") estado.par = [primeiroH, atomo];
    estado.aviso = AVISOS[resultado] ?? "";
    estado.primeiroH = null;
  }
  atualizar();
}

function escolherMolecula(id) {
  const molecula = moleculas.find((m) => m.id === id);
  Object.assign(estado, {
    molecula,
    par: molecula.parInicial,
    conformero: 0,
    primeiroH: null,
    aviso: "",
  });
  atualizar();
}

// Cria um elemento SVG com atributos e, se houver, texto.
function svg(tipo, atributos, texto) {
  const elemento = document.createElementNS("http://www.w3.org/2000/svg", tipo);
  for (const [nome, valor] of Object.entries(atributos)) elemento.setAttribute(nome, valor);
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

const PHI_LIMITE = 195; // graus; a folga evita cortar pontos perto de ±180°
const RAIO_MAXIMO = 20;
const RAIO_MINIMO = 4;

function desenharCurva(resultado) {
  const caixa = document.getElementById("curva");
  const pontoEmFoco = document.activeElement?.dataset?.ponto;
  const { molecula, par, equacao } = estado;
  const angulos = Array.from({ length: 181 }, (_, i) => 2 * i - 180);
  const curvas = Calculo.curvasDoPar(molecula, ...par, equacao);
  const valores = curvas.flatMap((curva) => angulos.map(curva));
  // O eixo só muda se a curva não couber, para que se possam comparar as duas equações.
  const maximo = Math.max(...valores) > 14 ? 16 : 14; // Hz
  const minimo = Math.min(...valores) < 0 ? -2 : 0;
  const largura = Math.max(260, caixa.clientWidth);
  const altura = 380;
  const margem = { esquerda: 46, direita: 10, topo: 12, base: 48 };
  const x = (phi) =>
    margem.esquerda +
    ((phi + PHI_LIMITE) / (2 * PHI_LIMITE)) * (largura - margem.esquerda - margem.direita);
  const y = (j) => altura - margem.base - ((j - minimo) / (maximo - minimo)) * (altura - margem.topo - margem.base);

  const desenho = svg("svg", {
    width: largura,
    height: altura,
    role: "group",
    "aria-label": "Curva de Karplus: ³J em função do diedro, com um ponto por confôrmero",
  });

  for (let j = minimo; j <= maximo; j += 2) {
    desenho.append(
      svg("line", { class: "grade", x1: margem.esquerda, x2: largura - margem.direita, y1: y(j), y2: y(j) }),
      svg("text", { x: margem.esquerda - 8, y: y(j) + 4, "text-anchor": "end" }, numero(j, 0))
    );
  }
  for (let phi = -180; phi <= 180; phi += 60) {
    desenho.append(
      svg("text", { x: x(phi), y: altura - margem.base + 20, "text-anchor": "middle" }, `${numero(phi, 0)}°`)
    );
  }
  desenho.append(
    svg("text", { x: x(0), y: altura - 6, "text-anchor": "middle" }, "Diedro φ (H-C-C-H)"),
    svg("text", { x: 14, y: y(6), "text-anchor": "middle", transform: `rotate(-90 14 ${y(6)})` }, "³J (Hz)")
  );

  const caminho = (curva) => "M" + angulos.map((phi) => `${x(phi)},${y(curva(phi))}`).join("L");
  const semCorrecao = curvas.length === 1 && curvas[0] === Calculo.karplus;
  if (!semCorrecao) desenho.append(svg("path", { class: "curva-simples", d: caminho(Calculo.karplus) }));
  desenho.append(
    ...curvas.map((curva) => svg("path", { class: "curva", d: caminho(curva) })),
    svg("line", { class: "media", x1: margem.esquerda, x2: largura - margem.direita, y1: y(resultado.j), y2: y(resultado.j) }),
    svg("text", { class: "rotulo-media", x: x(0), y: y(resultado.j) - 7, "text-anchor": "middle" }, "média")
  );

  // Pontos menores por cima, para que um grande não esconda os pequenos.
  const emOrdem = resultado.pontos
    .map((ponto, indice) => ({ ...ponto, indice }))
    .sort((a, b) => b.populacao - a.populacao);
  for (const { conformero, phi, j, populacao, indice } of emOrdem) {
    const descricao =
      `Confôrmero ${conformero + 1}: φ = ${numero(phi, 0)}°, ³J = ${numero(j, 1)} Hz, ` +
      `população ${porcentagem(populacaoDoConformero(resultado, conformero))}`;
    const circulo = svg("circle", {
      class: conformero === estado.conformero ? "ponto escolhido" : "ponto",
      cx: x(phi),
      cy: y(j),
      r: Math.max(RAIO_MINIMO, RAIO_MAXIMO * Math.sqrt(populacao)),
      tabindex: 0,
      role: "button",
      "aria-label": descricao,
      "aria-pressed": conformero === estado.conformero,
      "data-ponto": indice,
    });
    circulo.append(svg("title", {}, descricao));
    const escolher = () => {
      estado.conformero = conformero;
      atualizar();
    };
    circulo.addEventListener("click", escolher);
    circulo.addEventListener("keydown", (evento) => {
      if (evento.key !== "Enter" && evento.key !== " ") return;
      evento.preventDefault();
      escolher();
    });
    desenho.append(circulo);
  }

  caixa.replaceChildren(desenho);
  const paresPorConformero = resultado.pontos.length / estado.molecula.conformeros.length;
  document.getElementById("legenda-pontos").textContent =
    paresPorConformero === 1
      ? "Cada ponto é um confôrmero."
      : `Cada confôrmero tem ${paresPorConformero} pontos, um para cada par de H equivalentes.`;
  document.getElementById("legenda-curvas").textContent = semCorrecao
    ? ""
    : (curvas.length > 1
        ? `São ${curvas.length} curvas porque os H equivalentes têm os substituintes em lados diferentes. `
        : "") + "A linha pontilhada é a Karplus simples.";
  // O desenho é refeito a cada mudança; devolve o foco a quem usa o teclado.
  if (pontoEmFoco !== undefined) {
    caixa.querySelector(`[data-ponto="${pontoEmFoco}"]`)?.focus();
  }
}

const LARGURA_DE_LINHA = 0.5; // Hz
const NOMES = ["Singleto", "Dubleto", "Tripleto", "Quarteto", "Quinteto", "Sexteto", "Septeto", "Octeto", "Noneto", "Decteto"];

// X-CH2-CH2-Y: os H de cada CH2 são equivalentes, mas há dois J distintos entre os CH2.
function temJsDistintos({ gruposDistintos = [] }, pares) {
  return gruposDistintos.some(([x, y]) => pares.some((par) => par.includes(x) && par.includes(y)));
}

// Sinal do primeiro H do par, desdobrado só pelos H equivalentes ao segundo.
function desenharMultipleto(resultado) {
  const { molecula, par } = estado;
  const caixa = document.getElementById("multipleto");
  const legenda = document.getElementById("legenda-multipleto");
  const { b, pares, comMedia } = Calculo.gruposDoPar(molecula, ...par);
  if (!comMedia) {
    caixa.replaceChildren();
    legenda.textContent =
      "Esses H são quimicamente equivalentes. O sistema não é de primeira ordem, " +
      "e este desenho simples não representaria o espectro real.";
    return;
  }

  const linhas = Calculo.multipleto(resultado.j, b.length);
  // O eixo fica em 20 Hz sempre que possível, para que se veja o sinal abrir e fechar.
  const limite = Calculo.limiteDoEixo(linhas);
  const largura = Math.max(260, caixa.clientWidth);
  const altura = 240;
  const base = altura - 46;
  const topo = 44; // espaço para a medida de J
  // Como num espectro de RMN, a frequência cresce para a esquerda.
  const x = (hz) => ((limite - hz) / (2 * limite)) * largura;

  const amostras = [];
  for (let i = 0; i <= 1600; i++) {
    const hz = -limite + (i * limite) / 800;
    amostras.push([hz, Calculo.sinalEm(linhas, hz, LARGURA_DE_LINHA)]);
  }
  const maximo = Math.max(...amostras.map(([, s]) => s));
  const y = (sinal) => base - (sinal / maximo) * (base - topo);

  const nome = NOMES[b.length] ?? `Multipleto de ${b.length + 1} linhas`;
  const desenho = svg("svg", {
    width: largura,
    height: altura,
    role: "img",
    "aria-label": `${nome} com linhas separadas por ${numero(resultado.j, 1)} Hz`,
  });
  desenho.append(svg("line", { class: "eixo", x1: 0, x2: largura, y1: base, y2: base }));
  const passo = limite > 20 ? 10 : 5;
  for (let hz = passo - limite; hz < limite; hz += passo) {
    desenho.append(
      svg("line", { class: "eixo", x1: x(hz), x2: x(hz), y1: base, y2: base + 5 }),
      svg("text", { x: x(hz), y: base + 20, "text-anchor": "middle" }, numero(hz, 0))
    );
  }
  desenho.append(
    svg("text", { x: x(0), y: altura - 6, "text-anchor": "middle" }, "Distância ao centro do sinal (Hz)"),
    svg("path", { class: "sinal", d: "M" + amostras.map(([hz, s]) => `${x(hz).toFixed(2)},${y(s).toFixed(2)}`).join("L") })
  );

  // Colchete com o valor de J entre as duas linhas centrais.
  const meio = Math.floor((linhas.length - 1) / 2);
  const [xa, xb] = [x(linhas[meio].posicao), x(linhas[meio + 1].posicao)];
  desenho.append(
    svg("path", { class: "medida", d: `M${xa},${topo - 8}V${topo - 16}H${xb}V${topo - 8}` }),
    svg("text", { class: "rotulo-j", x: (xa + xb) / 2, y: topo - 24, "text-anchor": "middle" }, `J = ${numero(resultado.j, 1)} Hz`)
  );

  caixa.replaceChildren(desenho);
  const quantos = b.length === 1 ? "1 H" : `${b.length} H equivalentes`;
  const [h1, h2] = par.map((h) => molecula.nomes[h]);
  legenda.textContent =
    (h1
      ? `${nome}: sinal de ${h1}, desdobrado só por ${h2}. `
      : `${nome}: sinal do primeiro H escolhido (1), desdobrado só pelo segundo (2), que representa ${quantos}. `) +
    "Outros acoplamentos não aparecem." +
    (temJsDistintos(molecula, pares)
      ? " Entre estes grupos há dois J distintos: o desenho usa a média, e o espectro real pode fugir deste padrão."
      : "");
}

const AVISOS_DA_EQUACAO = {
  "sem-eletronegatividade":
    "Perto deste par há um átomo sem eletronegatividade de fonte confirmada, como P ou Si. O valor usa a Karplus simples.",
  "poucos-substituintes":
    "Este par está fora da faixa que os autores da equação recomendam: três ou quatro substituintes além de H, ou dois num anel. O erro pode ser maior.",
};

// "O e C", "2 Cl", "só H": o que está ligado ao carbono de um H, fora o outro carbono do par.
function listarSubstituintes(lista) {
  const { atomos } = estado.molecula;
  const elementos = lista.map((s) => atomos[s.atomo]).filter((elemento) => elemento !== "H");
  if (elementos.length === 0) return "só H";
  if (elementos.length === 2 && elementos[0] === elementos[1]) return `2 ${elementos[0]}`;
  return elementos.join(" e ");
}

function desenharEquacao() {
  const { molecula, par, equacao } = estado;
  const comCorrecao = equacao === "haasnoot";
  const lista = Calculo.substituintes(molecula, 0, ...par);
  const partes = par.map((h, i) => {
    const [carbono] = Calculo.vizinhos(molecula, h);
    const nome = molecula.nomes[h] ?? `H (${i + 1})`;
    return `no carbono do ${nome}, ${listarSubstituintes(lista.filter((s) => s.carbono === carbono))}`;
  });
  const aviso = comCorrecao ? Calculo.avisoDaEquacao(molecula, ...par) : null;
  document.getElementById("substituintes").textContent = comCorrecao && aviso !== "sem-eletronegatividade"
    ? `Substituintes na conta: ${partes.join("; ")}.`
    : "A Karplus simples usa só o ângulo e ignora os substituintes.";
  document.getElementById("aviso-equacao").textContent = AVISOS_DA_EQUACAO[aviso] ?? "";
}

function desenharJ(resultado) {
  document.getElementById("valor-temperatura").textContent = `${estado.temperatura} K`;
  document.getElementById("j-previsto").textContent = `³J previsto = ${numero(resultado.j, 1)} Hz`;

  const campo = document.getElementById("j-experimental");
  const comparacao = document.getElementById("comparacao");
  const referencia = Calculo.referenciaDoPar(estado.molecula, ...estado.par);
  comparacao.hidden = !referencia;
  if (!referencia) {
    campo.textContent = "Experimental: sem valor de referência";
    return;
  }
  const fonte = document.createElement("a");
  fonte.href = referencia.url;
  fonte.target = "_blank";
  fonte.rel = "noopener";
  fonte.textContent = "fonte";
  campo.replaceChildren(
    `Experimental: ${numero(referencia.valor, 1)} Hz (${referencia.texto}, `,
    fonte,
    ")"
  );

  const diferenca = Calculo.diferenca(resultado.j, referencia.valor);
  const sinal = diferenca > 0 ? "+" : "";
  comparacao.textContent =
    `Diferença (previsto menos experimental): ${sinal}${numero(diferenca, 1)} Hz. ${estado.molecula.explicacao[estado.equacao]}`;
}

// Botão "Abrir com": leva a molécula da tela para outra ferramenta do Hub.
const levarMolecula = window.AbrirCom?.montar(document.getElementById("abrir-com"), "Calculadora de ³J");

function atualizar() {
  levarMolecula?.(estado.molecula.smiles);
  const resultado = Calculo.calcularJ(estado.molecula, ...estado.par, estado.temperatura, estado.equacao);
  desenharMolecula(resultado);
  desenharCurva(resultado);
  desenharEquacao();
  desenharJ(resultado);
  desenharMultipleto(resultado);
}

const menuMoleculas = document.getElementById("molecula");
menuMoleculas.append(...window.MOLECULAS.map((m) => new Option(m.nome, m.id)));
menuMoleculas.addEventListener("change", () => {
  encerrarCalculo(); // senão, o resultado trocaria a molécula recém-escolhida
  mostrarMensagem("");
  escolherMolecula(menuMoleculas.value);
});

// Cálculo em andamento. Um cálculo novo, ou o botão Cancelar, troca este objeto,
// e o anterior percebe que deve parar.
let calculoAtual = null;

function mostrarMensagem(texto, erro = false) {
  const mensagem = document.getElementById("mensagem-calculo");
  mensagem.textContent = texto;
  mensagem.classList.toggle("erro", erro);
}

function mostrarProgresso(fracao) {
  document.getElementById("progresso").value = fracao;
  document.getElementById("porcentagem").textContent = `${Math.floor(fracao * 100)}%`;
}

function encerrarCalculo() {
  calculoAtual = null;
  document.getElementById("andamento").hidden = true;
}

// A molécula anterior continua na tela até o resultado chegar, e um erro não a apaga.
async function calcularSmiles(smiles, nome = smiles, avisosDaEscolha = []) {
  const calculo = {};
  calculoAtual = calculo;
  mostrarMensagem("");
  mostrarProgresso(0);
  document.getElementById("andamento").hidden = false;
  await new Promise((resolver) => setTimeout(resolver, 30)); // deixa a barra aparecer
  try {
    if (calculoAtual !== calculo) return;
    const molecula = await Conformeros.gerar(smiles, {
      aoProgredir: mostrarProgresso,
      cancelado: () => calculoAtual !== calculo,
    });
    if (calculoAtual !== calculo) return;
    encerrarCalculo();
    const avisos = [...new Set([...avisosDaEscolha, ...molecula.avisos])];
    mostrarCalculada({ ...molecula, nome, avisos, id: `${nome}|${smiles}` });
  } catch (erro) {
    if (calculoAtual !== calculo) return;
    encerrarCalculo();
    mostrarErro(erro);
  }
}

function mostrarErro(erro) {
  if (erro instanceof Validacao.MoleculaRecusada || erro instanceof Busca.ErroDeBusca) {
    mostrarMensagem(erro.message, true);
    return;
  }
  console.error(erro);
  mostrarMensagem("O cálculo falhou para esta molécula. Tente outra.", true);
}

// --- Escolha do estereoisômero ---
let opcoesNaTela = [];
let buscaAtual = null; // como calculoAtual: uma busca nova anula a anterior

function fecharOpcoes() {
  buscaAtual = null;
  opcoesNaTela = [];
  document.getElementById("opcoes").hidden = true;
}

// Junta os isômeros das estruturas que o modelo cobre. Se nenhuma servir, mostra o motivo.
async function listarOpcoes(estruturas, cancelado) {
  const opcoes = [];
  let recusa = null;
  let recusadas = 0;
  for (const { smiles, sistematico } of estruturas) {
    try {
      const isomeros = await Isomeros.listar(smiles, { cancelado });
      opcoes.push(...isomeros.map((isomero) => ({ ...isomero, sistematico, origem: smiles })));
    } catch (erro) {
      if (!(erro instanceof Validacao.MoleculaRecusada)) throw erro;
      recusa ??= erro;
      recusadas += 1;
    }
  }
  if (opcoes.length === 0 && recusa) throw recusa;
  return { opcoes, recusadas };
}

// "R,S (aquiral)", "R,R (e o enantiômero, com o mesmo ³J)", "E"... Vazio se não há o que definir.
function rotuloDaOpcao({ descricao, igualAoEspelho, par }) {
  if (igualAoEspelho && /[RS]/.test(descricao)) return `${descricao} (aquiral)`;
  if (par) return `${descricao} (e o enantiômero, com o mesmo ³J)`;
  return descricao;
}

function desenhoDaEstrutura(smiles, rotulo) {
  const mol = OCL.Molecule.fromSmiles(smiles);
  const desenho = mol.toSVG(260, 180, "estrutura", {
    autoCrop: true, autoCropMargin: 12, suppressChiralText: true, suppressESR: true,
  });
  const imagem = document.createElement("img");
  imagem.src = `data:image/svg+xml,${encodeURIComponent(desenho)}`;
  imagem.alt = `Estrutura ${rotulo || smiles}`;
  return imagem;
}

function formula(smiles) {
  return OCL.Molecule.fromSmiles(smiles).getMolecularFormula().formula
    .replace(/\d/g, (algarismo) => "₀₁₂₃₄₅₆₇₈₉"[algarismo]);
}

// Em aviso, o que a pessoa deve conferir antes de escolher.
function mostrarOpcoes(opcoes, titulo, nome, aviso = "") {
  const escolher = opcoes.length > 1;
  const variasMoleculas = new Set(opcoes.map((o) => o.origem)).size > 1;
  document.getElementById("opcoes-aviso").textContent = aviso;
  // Isômeros diferentes podem ter as mesmas letras; aí o número da opção os distingue.
  opcoes = opcoes.map((opcao, i) => {
    const repetida = opcoes.filter((o) => o.descricao === opcao.descricao).length > 1;
    return { ...opcao, descricao: repetida ? `${opcao.descricao} opção ${i + 1}`.trim() : opcao.descricao };
  });
  opcoesNaTela = opcoes.map((opcao) => ({ ...opcao, nome }));
  const formulas = [...new Set(opcoes.map((o) => formula(o.smiles)))];
  document.getElementById("opcoes-titulo").textContent = `${titulo} Fórmula: ${formulas.join(" ou ")}.`;
  document.getElementById("opcoes-legenda").textContent = variasMoleculas
    ? "A pesquisa achou mais de uma molécula. Escolha:"
    : escolher
    ? "A estrutura não define qual isômero é. Cada um tem o seu ³J. Escolha:"
    : "Confira se é a molécula que você quer:";
  document.getElementById("opcoes-lista").replaceChildren(
    ...opcoes.map((opcao, i) => {
      const rotulo = rotuloDaOpcao(opcao);
      const botao = Object.assign(document.createElement("input"), {
        type: "radio", name: "opcao", value: i, checked: !escolher, required: true, hidden: !escolher,
      });
      const cartao = document.createElement("label");
      const texto = document.createElement("span");
      texto.append(botao, [rotulo, variasMoleculas ? opcao.sistematico : ""].filter(Boolean).join(": "));
      cartao.append(desenhoDaEstrutura(opcao.smiles, rotulo), texto);
      return cartao;
    })
  );
  document.getElementById("opcoes").hidden = false;
}

document.getElementById("opcoes").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const { smiles, descricao, nome, par } = opcoesNaTela[Number(new FormData(evento.target).get("opcao"))];
  const varias = opcoesNaTela.length > 1;
  fecharOpcoes();
  calcularSmiles(smiles, varias && descricao ? `${nome} (${descricao})` : nome, par ? ["centro"] : []);
});

// Uma estrutura que a pessoa escreveu vai direto; a que um serviço achou, ela confere antes.
async function pesquisar(texto) {
  encerrarCalculo();
  fecharOpcoes();
  const busca = {};
  buscaAtual = busca;
  mostrarMensagem(Busca.precisaDaRede(texto) ? `Procurando ${texto}...` : "");
  try {
    const achado = await Busca.buscar(texto);
    if (buscaAtual !== busca) return;
    if (!achado.fonte) {
      receberSmiles(achado.estruturas[0].smiles);
      return;
    }
    mostrarMensagem("Montando as opções...");
    const { opcoes, recusadas } = await listarOpcoes(achado.estruturas, () => buscaAtual !== busca);
    if (buscaAtual !== busca) return;
    mostrarMensagem("");
    const { sistematico } = achado.estruturas[0];
    const oficial = achado.estruturas.length === 1 && sistematico ? `, nome sistemático ${sistematico}` : "";
    mostrarOpcoes(
      opcoes,
      `Encontrei: ${achado.nome} (fonte: ${achado.fonte}${oficial}).`,
      texto,
      (achado.formato === "nome" && achado.fonte === "PubChem"
        ? "O PubChem é um banco de sinônimos e às vezes liga um nome a outra molécula. Confira o desenho antes de calcular."
        : "") +
        (recusadas > 0 ? ` Ficaram de fora ${recusadas} estruturas que esta página não calcula.` : "")
    );
  } catch (erro) {
    if (buscaAtual === busca) mostrarErro(erro);
  }
}

// Com um isômero só, calcula direto; com vários, pede a escolha.
async function receberSmiles(smiles) {
  encerrarCalculo();
  fecharOpcoes();
  const busca = {};
  buscaAtual = busca;
  mostrarMensagem("");
  try {
    const { opcoes } = await listarOpcoes([{ smiles, sistematico: "" }], () => buscaAtual !== busca);
    if (buscaAtual !== busca) return;
    if (opcoes.length > 1) {
      mostrarOpcoes(opcoes, `SMILES: ${smiles}.`, smiles);
      return;
    }
    fecharOpcoes();
    calcularSmiles(opcoes[0].smiles, smiles, opcoes[0].par ? ["centro"] : []);
  } catch (erro) {
    if (buscaAtual === busca) mostrarErro(erro);
  }
}

// Entra no menu, para que se possa voltar a ela sem recalcular.
function mostrarCalculada(molecula) {
  if (!moleculas.some((m) => m.id === molecula.id)) {
    moleculas.push(molecula);
    menuMoleculas.append(new Option(molecula.nome, molecula.id));
  }
  menuMoleculas.value = molecula.id;
  escolherMolecula(molecula.id);
  const n = molecula.conformeros.length;
  mostrarMensagem(`Pronto: ${n} ${n === 1 ? "confôrmero" : "confôrmeros"}. A molécula também entrou no menu.`);
}

const campoDeBusca = document.getElementById("busca");
document.getElementById("form-busca").addEventListener("submit", (evento) => {
  evento.preventDefault(); // sem isto, o navegador recarregaria a página
  pesquisar(campoDeBusca.value.trim());
});

// Opções de um texto que já mudou confundiriam.
campoDeBusca.addEventListener("input", () => {
  if (buscaAtual) mostrarMensagem("");
  fecharOpcoes();
});
Busca.aceitarMol(campoDeBusca, () => receberSmiles(campoDeBusca.value), mostrarErro);

// --- Abas ---
const abas = [...document.querySelectorAll('[role="tab"]')];
function abrirAba(escolhida) {
  if (escolhida.getAttribute("aria-selected") === "true") return;
  fecharOpcoes();
  if (!calculoAtual) mostrarMensagem("");
  for (const aba of abas) {
    const aberta = aba === escolhida;
    aba.setAttribute("aria-selected", aberta);
    aba.tabIndex = aberta ? 0 : -1;
    document.getElementById(aba.getAttribute("aria-controls")).hidden = !aberta;
  }
}
abas.forEach((aba, i) => {
  aba.addEventListener("click", () => abrirAba(aba));
  aba.addEventListener("keydown", (evento) => {
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[evento.key];
    if (!passo) return;
    const vizinha = abas[(i + passo + abas.length) % abas.length];
    abrirAba(vizinha);
    vizinha.focus();
  });
});

document.getElementById("cancelar").addEventListener("click", () => {
  encerrarCalculo();
  mostrarMensagem("Cálculo cancelado.");
});

// Passa pelos confôrmeros em ordem de energia e, no fim da lista, volta ao começo.
function passarConformero(passo) {
  const total = estado.molecula.conformeros.length;
  estado.conformero = (estado.conformero + passo + total) % total;
  atualizar();
}
document.getElementById("conformero-anterior").addEventListener("click", () => passarConformero(-1));
document.getElementById("conformero-proximo").addEventListener("click", () => passarConformero(1));

const controleTemperatura = document.getElementById("temperatura");
controleTemperatura.addEventListener("input", () => {
  estado.temperatura = Number(controleTemperatura.value);
  atualizar();
});
const botoesDaEquacao = document.querySelectorAll('input[name="equacao"]');
botoesDaEquacao.forEach((botao) =>
  botao.addEventListener("change", () => {
    estado.equacao = botao.value;
    atualizar();
  })
);
window.addEventListener("resize", () => {
  ajustarVisor();
  atualizar();
});

// O navegador pode lembrar a posição dos controles ao recarregar a página.
menuMoleculas.value = estado.molecula.id;
controleTemperatura.value = estado.temperatura;
botoesDaEquacao.forEach((botao) => (botao.checked = botao.value === estado.equacao));
atualizar();

// Molécula que veio de outra ferramenta. A OpenChemLib, que lê o SMILES, carrega depois deste arquivo.
window.addEventListener("load", () => {
  const recebida = window.AbrirCom?.recebido();
  if (!recebida) return;
  document.getElementById("aba-busca").click();
  campoDeBusca.value = recebida;
  receberSmiles(recebida);
});

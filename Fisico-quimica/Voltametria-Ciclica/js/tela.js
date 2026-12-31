// Lê os campos, chama o cálculo e mostra o resultado. Tudo é refeito a cada mudança, sem botão de calcular.
(() => {
  const pegar = id => document.getElementById(id);
  const valorDe = id => pegar(id).value;

  const FAIXAS = {
    formal: [-3, 3, "de −3 a 3 V"],
    inicial: [-4, 4, "de −4 a 4 V"],
    inversao: [-4, 4, "de −4 a 4 V"],
    velocidade: [1e-3, 1e3, "de 0,001 a 1000 V/s"],
    k0: [1e-12, 1e4, "de 10⁻¹² a 10⁴ cm/s"],
    alfa: [0.2, 0.8, "de 0,2 a 0,8"],
    difusao: [1e-7, 1e-3, "de 10⁻⁷ a 10⁻³ cm²/s"],
    concentracao: [1e-4, 1e3, "de 0,0001 a 1000 mmol/L"],
    area: [1e-4, 1e2, "de 0,0001 a 100 cm²"],
    temperatura: [0, 100, "de 0 a 100 °C"]
  };
  const CLASSES = { reversivel: "Reversível", quase: "Quase reversível", irreversivel: "Irreversível" };
  const UNIDADES = [["A", 1], ["mA", 1e-3], ["µA", 1e-6], ["nA", 1e-9], ["pA", 1e-12], ["fA", 1e-15]];
  const EXEMPLOS = { velocidade: "0,02; 0,05; 0,1; 0,2; 0,5", k0: "1; 0,01; 0,003; 0,001; 0,0001" };
  const PERTO_DEMAIS = 0.2; // V entre E°′ e as pontas da varredura
  const PASSO_GROSSO = 0.001; // V

  let atual = null; // dados e curva do quadro principal
  let comparadas = null;

  const fixo = (numero, casas) => {
    const texto = numero.toFixed(casas);
    return (Number(texto) === 0 ? texto.replace("-", "") : texto).replace(".", ",").replace("-", "−");
  };
  // Potência inteira de 10 e números curtos saem como a pessoa escreveria.
  const curto = numero => Numeros.formatar(numero).replace(/(,\d*?)0+(?=$| )/, "$1").replace(/,(?=$| )/, "");
  const milivolts = volts => `${fixo(1000 * volts, 1)} mV`;
  const elemento = (nome, texto) => {
    const item = document.createElement(nome);
    item.textContent = texto;
    return item;
  };

  // --- Campos ---

  function avisar(id, texto, ruim) {
    const aviso = pegar(`aviso-${id}`);
    aviso.textContent = texto;
    aviso.classList.toggle("ruim", ruim);
    pegar(id).setAttribute("aria-invalid", String(ruim));
  }

  // Enquanto a pessoa digita em LaTeX, mostra o número. Ao sair do campo, é ele que fica escrito.
  function comoFoiLido(texto, valor) {
    if (!/[\\^${}]|\de/i.test(texto)) return "";
    const escrito = Numeros.escrever(texto);
    return `Lido como ${escrito === texto ? curto(valor) : escrito}.`;
  }

  function arrumarCampo({ target }) {
    if (target.tagName !== "INPUT") return;
    const separar = target.id === "valores";
    const partes = separar ? separarValores(target.value) : [target.value.trim()];
    if (!partes.length || partes.some(parte => Numeros.ler(parte) === null)) return;
    target.value = partes.map(Numeros.escrever).join("; ");
    if (separar) comparar();
    else if (target.id === "potencial") atual && lerPonto();
    else lerDados();
  }

  function lerCampo(id, [menor, maior, faixa]) {
    const texto = valorDe(id).trim();
    const valor = Numeros.ler(texto);
    if (texto === "") avisar(id, `Preencha com um valor ${faixa}.`, true);
    else if (valor === null) avisar(id, `Isto não é um número. Use um valor ${faixa}.`, true);
    else if (valor < menor || valor > maior) avisar(id, `Fora da faixa. Use um valor ${faixa}.`, true);
    else {
      avisar(id, /^[^.,]*\.\d{3}$/.test(texto) ? `Lido como ${fixo(valor, 3)}: o ponto vale como vírgula.` : comoFoiLido(texto, valor), false);
      return valor;
    }
    return null;
  }

  function lerDados() {
    const dados = Object.fromEntries(Object.entries(FAIXAS).map(([id, faixa]) => [id, lerCampo(id, faixa)]));
    return Object.values(dados).includes(null) ? null : dados;
  }

  // --- Convenção e unidade: só mudam o desenho e os sinais ---

  const americana = () => valorDe("convencao") === "americana";

  // Dentro da conta a redução é positiva, como na convenção americana.
  function paraATela(curva, dados, fator) {
    const vezes = (americana() ? 1 : -1) / fator;
    const converter = pico => pico && { ...pico, corrente: pico.corrente * vezes };
    return {
      ...curva,
      inicial: dados.inicial, inversao: dados.inversao,
      corrente: curva.corrente.map(valor => valor * vezes),
      picos: { ...curva.picos, catodico: converter(curva.picos.catodico), anodico: converter(curva.picos.anodico) }
    };
  }

  function unidadePara(lista) {
    let maior = 0;
    for (const { corrente } of lista) for (const valor of corrente) maior = Math.max(maior, Math.abs(valor));
    return UNIDADES.find(([, fator]) => maior >= fator) || UNIDADES.at(-1);
  }

  // --- Quadro principal ---

  function refazer() {
    atual = null;
    const dados = lerDados();
    let recado = dados ? "" : "Corrija os campos marcados para ver o voltamograma.";
    if (dados) {
      try {
        atual = { dados, curva: Calculo.simular(dados) };
      } catch (erro) {
        recado = erro.message;
      }
    }
    pegar("saida").hidden = !atual;
    pegar("resultado").textContent = atual ? CLASSES[atual.curva.classe] : "";
    pegar("criterio").textContent = atual ? textoDoCriterio(atual.curva.psi) : recado;
    pegar("criterio").classList.toggle("erro", !atual);
    pegar("avisos").replaceChildren(...(atual ? avisosDe(atual).map(texto => elemento("li", texto)) : []));
    if (atual) desenhar();
    comparar();
  }

  function textoDoCriterio(psi) {
    const { reversivel, irreversivel } = Calculo.LIMITES;
    return `ψ = ${Numeros.formatar(psi)}. ψ compara a transferência de elétrons com a difusão. Critério usado aqui: reversível se ψ ≥ ${fixo(reversivel, 0)}, irreversível se ψ ≤ ${fixo(irreversivel, 1)}. O limite varia entre autores.`;
  }

  function avisosDe({ dados, curva }) {
    const { formal, inicial, inversao } = dados;
    const avisos = [];
    if (inicial - formal < PERTO_DEMAIS) avisos.push("A varredura começa a menos de 0,2 V de E°′. O começo da curva e os picos ficam deformados.");
    if (formal - inversao < PERTO_DEMAIS) avisos.push("A varredura inverte a menos de 0,2 V de E°′. A volta começa perto demais do pico de ida.");
    if (!curva.picos.catodico) avisos.push("O pico de redução está fora da janela. Use um potencial de inversão mais negativo.");
    else if (!curva.picos.anodico) avisos.push("O pico de oxidação não aparece: a volta termina antes dele. Use um potencial inicial mais positivo.");
    if (curva.passo > PASSO_GROSSO) avisos.push(`A janela é larga, e a conta usa passos de ${milivolts(curva.passo)}. As posições dos picos podem ter erro dessa ordem.`);
    return avisos;
  }

  function desenhar() {
    const { dados, curva } = atual;
    const [unidade, fator] = unidadePara([curva]);
    const naTela = paraATela(curva, dados, fator);
    atual.unidade = unidade;
    atual.naTela = naTela;
    atual.desenho = Grafico.voltamograma(pegar("voltamograma"), naTela, {
      titulo: `ν = ${curto(dados.velocidade)} V/s · k⁰ = ${curto(dados.k0)} cm/s · ${curto(dados.temperatura)} °C`,
      unidade, invertido: americana()
    });
    mostrarNumeros();
    lerPonto();
  }

  function mostrarNumeros() {
    const { naTela: { picos, classe }, unidade } = atual;
    const { catodico, anodico } = picos;
    const falta = "não aparece";
    const potencial = pico => pico ? `${fixo(pico.potencial, 4)} V` : falta;
    const corrente = pico => pico ? `${Numeros.formatar(pico.corrente)} ${unidade}` : falta;
    const itens = [
      ["Epc, pico de redução", potencial(catodico)],
      ["Epa, pico de oxidação", potencial(anodico)],
      ["ΔEp", catodico && anodico ? milivolts(anodico.potencial - catodico.potencial) : falta],
      ["ipc", corrente(catodico)],
      ["ipa, medida do zero", corrente(anodico)],
      ["|Ep − Ep/2|", catodico && catodico.larguraMetade !== null ? milivolts(catodico.larguraMetade) : falta]
    ];
    const mostrarRazao = picos.razaoNicholson !== null && classe !== "irreversivel";
    if (mostrarRazao) {
      itens.push(["ipa/ipc, corrigida", fixo(picos.razaoNicholson, 3)], ["ipa/ipc, medida do zero", fixo(picos.razaoDoZero, 3)]);
    }
    pegar("numeros").replaceChildren(...itens.map(([nome, valor]) => {
      const grupo = document.createElement("div");
      grupo.append(elemento("dt", nome), elemento("dd", valor));
      return grupo;
    }));
    pegar("nota-razao").textContent = mostrarRazao
      ? "A razão corrigida usa a fórmula empírica de Nicholson, porque a volta começa sobre a corrente da ida. Perto de 1, o produto da redução volta a O sem se perder."
      : classe === "irreversivel" ? "A razão ipa/ipc não é mostrada em sistema irreversível: a correção de Nicholson perde o sentido." : "";
  }

  function lerPonto() {
    const { dados: { inicial, inversao }, naTela, unidade, desenho } = atual;
    const E = lerCampo("potencial", [inversao, inicial, `de ${curto(inversao)} a ${curto(inicial)} V`]);
    if (E === null) {
      pegar("corrente").textContent = "";
      desenho.mostrar(null);
      return;
    }
    const total = naTela.corrente.length - 1;
    const andado = (inicial - E) / (inicial - inversao) * total / 2;
    const lugar = valorDe("sentido") === "ida" ? andado : total - andado;
    const antes = Math.min(total - 1, Math.floor(lugar));
    const corrente = naTela.corrente[antes] + (lugar - antes) * (naTela.corrente[antes + 1] - naTela.corrente[antes]);
    pegar("corrente").textContent = `Na ${valorDe("sentido")}, em ${fixo(E, 3)} V, a corrente é ${Numeros.formatar(corrente)} ${unidade}.`;
    desenho.mostrar({ potencial: E, corrente });
  }

  function clicar(evento) {
    const caixa = pegar("voltamograma").getBoundingClientRect();
    const [x, y] = [evento.clientX - caixa.left, evento.clientY - caixa.top];
    const { naTela, desenho: { escala }, dados } = atual;
    let melhor = { distancia: Infinity };
    naTela.potencial.forEach((E, i) => {
      const distancia = Math.hypot(escala.x(E) - x, escala.y(naTela.corrente[i]) - y);
      if (distancia < melhor.distancia) melhor = { distancia, i };
    });
    const E = Math.min(dados.inicial, Math.max(dados.inversao, naTela.potencial[melhor.i]));
    pegar("potencial").value = fixo(E, 3);
    pegar("sentido").value = melhor.i <= (naTela.potencial.length - 1) / 2 ? "ida" : "volta";
    lerPonto();
  }

  // --- Comparação ---

  // No LaTeX, "\;" é um espaço, e não o fim de um valor.
  const separarValores = texto => texto.replace(/\\;/g, " ").split(";").map(parte => parte.trim()).filter(Boolean);

  function lerValores() {
    const variavel = valorDe("variavel");
    const [menor, maior, faixa] = FAIXAS[variavel];
    const partes = separarValores(valorDe("valores"));
    const valores = partes.map(Numeros.ler);
    let erro = "";
    if (!partes.length) erro = "Escreva pelo menos um valor.";
    else if (partes.length > 5) erro = "Use no máximo 5 valores.";
    else if (valores.includes(null)) erro = `“${partes[valores.indexOf(null)]}” não é um número. Separe os valores com ponto e vírgula.`;
    else if (valores.some(valor => valor < menor || valor > maior)) erro = `Use valores ${faixa}.`;
    else if (new Set(valores).size < valores.length) erro = "Há valores repetidos.";
    const lidos = /[\\^${}]|\de/i.test(valorDe("valores")) ? `Lido como ${partes.map(Numeros.escrever).join("; ")}.` : "";
    avisar("valores", erro || lidos, erro !== "");
    return erro ? null : valores;
  }

  function comparar() {
    const valores = lerValores();
    const variavel = valorDe("variavel");
    comparadas = atual && valores
      ? valores.map(valor => {
        const dados = { ...atual.dados, [variavel]: valor };
        return { valor, dados, curva: Calculo.simular(dados) };
      })
      : null;
    pegar("saida-comparacao").hidden = !comparadas;
    if (comparadas) desenharComparacao();
  }

  function desenharComparacao() {
    const variavel = valorDe("variavel");
    const [unidade, fator] = unidadePara(comparadas.map(item => item.curva));
    const lista = comparadas.map(({ curva, dados }) => paraATela(curva, dados, fator));
    const comPico = lista.map((curva, i) => ({ pico: curva.picos.catodico, valor: comparadas[i].valor, numero: i + 1 })).filter(item => item.pico);
    pegar("figura-raiz").hidden = variavel !== "velocidade" || !comPico.length;
    Grafico.curvas(pegar("curvas"), lista, {
      titulo: variavel === "velocidade" ? `k⁰ = ${curto(atual.dados.k0)} cm/s` : `ν = ${curto(atual.dados.velocidade)} V/s`,
      unidade, invertido: americana()
    });
    if (!pegar("figura-raiz").hidden) {
      const inclinacao = Calculo.correnteReversivel({ ...atual.dados, velocidade: 1 }) / fator;
      Grafico.raiz(pegar("raiz"), comPico.map(({ pico, valor, numero }) => ({ x: Math.sqrt(valor), y: Math.abs(pico.corrente), numero })), inclinacao, { titulo: `k⁰ = ${curto(atual.dados.k0)} cm/s`, unidade });
    }
    listarComparacao(lista, unidade, variavel);
  }

  function listarComparacao(lista, unidade, variavel) {
    const nomes = ["Curva", variavel === "velocidade" ? "ν (V/s)" : "k⁰ (cm/s)", "ψ", "Sistema", "Epc (V)", "Epa (V)", "ΔEp (mV)", `ipc (${unidade})`];
    pegar("cabecalho").replaceChildren(...nomes.map(nome => {
      const celula = elemento("th", nome);
      celula.scope = "col";
      return celula;
    }));
    pegar("linhas").replaceChildren(...lista.map(({ psi, classe, picos: { catodico, anodico } }, i) => {
      const linha = document.createElement("tr");
      const curva = elemento("td", `${i + 1} `);
      curva.append(Grafico.amostra(i));
      const falta = "fora da janela";
      linha.append(curva, ...[
        curto(comparadas[i].valor), Numeros.formatar(psi), CLASSES[classe],
        catodico ? fixo(catodico.potencial, 4) : falta,
        anodico ? fixo(anodico.potencial, 4) : falta,
        catodico && anodico ? fixo(1000 * (anodico.potencial - catodico.potencial), 1) : "–",
        catodico ? Numeros.formatar(catodico.corrente) : "–"
      ].map(texto => elemento("td", texto)));
      return linha;
    }));
  }

  // --- Exportação ---

  function baixar(nome, tipo, texto) {
    const endereco = URL.createObjectURL(new Blob([texto], { type: tipo }));
    const link = document.createElement("a");
    link.href = endereco;
    link.download = nome;
    document.body.append(link);
    link.click();
    link.remove();
    // Um tempo antes de soltar o endereço: alguns navegadores ainda estão lendo o arquivo.
    setTimeout(() => URL.revokeObjectURL(endereco), 10000);
  }

  function baixarSvg(id, nome) {
    const copia = pegar(id).cloneNode(true);
    copia.removeAttribute("aria-labelledby");
    baixar(nome, "image/svg+xml", new XMLSerializer().serializeToString(copia));
  }

  function baixarCurva() {
    const { naTela: { potencial, corrente }, unidade } = atual;
    const numero = valor => String(Number(valor.toPrecision(8))).replace(".", ",");
    const meio = (potencial.length - 1) / 2;
    const linhas = Array.from(potencial, (E, i) => `${numero(E)};${numero(corrente[i])};${i <= meio ? "ida" : "volta"}`);
    const sinal = americana() ? "redução positiva" : "oxidação positiva";
    baixar("voltamograma.csv", "text/csv", "\uFEFF" + [`E (V);Corrente (${unidade}), ${sinal};Trecho`, ...linhas].join("\r\n") + "\r\n");
  }

  // --- Ligações ---

  document.querySelectorAll("form").forEach(form => form.addEventListener("submit", evento => evento.preventDefault()));
  document.querySelectorAll("form").forEach(form => form.addEventListener("change", arrumarCampo));
  pegar("dados").addEventListener("input", refazer);
  pegar("leitura").addEventListener("input", lerPonto);
  pegar("variavel").addEventListener("input", () => { pegar("valores").value = EXEMPLOS[valorDe("variavel")]; });
  pegar("comparacao").addEventListener("input", comparar);
  pegar("voltamograma").addEventListener("click", clicar);
  pegar("baixar-svg").addEventListener("click", () => baixarSvg("voltamograma", "voltamograma.svg"));
  pegar("baixar-curvas").addEventListener("click", () => baixarSvg("curvas", "comparacao.svg"));
  pegar("baixar-raiz").addEventListener("click", () => baixarSvg("raiz", "pico-raiz-velocidade.svg"));
  pegar("baixar-csv").addEventListener("click", baixarCurva);

  pegar("valores").value = EXEMPLOS.velocidade;
  refazer();
  let larguraAnterior = document.body.clientWidth;
  new ResizeObserver(() => {
    if (document.body.clientWidth === larguraAnterior) return;
    larguraAnterior = document.body.clientWidth;
    if (atual) desenhar();
    if (comparadas) desenharComparacao();
  }).observe(document.body);
})();

// A tela do leitor. Só este arquivo mexe na página.
const FRASES = {
  formato: "Formato que o leitor não lê. Ele aceita .dx, .jdx, .zip e pasta Bruker de aquisição atual.",
  corrompido: "O arquivo está incompleto ou corrompido.",
  "sem-dados": "Não há espectro nem FID para abrir aqui.",
  nucleo: "O leitor abre só espectros de ¹H e de ¹³C.",
  "2d": "É um experimento 2D. O leitor abre só 1D.",
  "sem-escala": "Falta a informação para calcular a escala em ppm.",
  pasta: "Para pastas, use o botão Abrir pasta Bruker ou um .zip",
  "sem-internet": "Não foi possível baixar o Python. A primeira abertura precisa de internet. "
    + "Confira a conexão e tente de novo.",
};

const frase = (motivo, nucleo) =>
  (FRASES[motivo] ?? "Não foi possível abrir este arquivo.")
  + (motivo === "nucleo" && nucleo ? ` O núcleo do arquivo é ${nucleo}.` : "");

// null: campo em branco. undefined: texto que não é uma frequência.
function lerFrequencia(texto) {
  const limpo = texto.trim();
  if (!limpo) return null;
  if (!/^\d+([.,]\d+)?$/.test(limpo)) return undefined;
  const mhz = Number(limpo.replace(",", "."));
  return mhz > 0 && Number.isFinite(mhz) ? mhz : undefined;
}

// O que fazer com um arquivo da pasta Bruker: "ler", só "marcar" que existe (2D) ou ignorar.
function usoDaPasta(caminho) {
  if (/(^|\/)(acqus|acqu2s|fid|pdata\/1\/(procs|1r))$/.test(caminho)) return "ler";
  if (/(^|\/)(ser|pdata\/1\/2rr)$/.test(caminho)) return "marcar";
  return null;
}

// Ordem das aberturas: se a pessoa abre outro arquivo, o resultado anterior é descartado.
const Abertura = {
  criar(motor, tela) {
    let vez = 0;
    let arquivos = null;

    async function carregar(item, minha) {
      // Sem núcleo no arquivo, vale a aba que está na tela agora.
      const aba = item.nucleo ?? tela.abaAtual();
      if (!await tela.confirmar(aba) || minha !== vez) return;
      tela.escolhendo(item);
      tela.estado("Abrindo o espectro…");
      const espectro = await motor.chamar("carregar", arquivos, item.id, aba);
      if (minha !== vez) return;
      // O Python só troca o espectro da aba agora, quando esta resposta ainda vale.
      const adotado = motor.chamar("adotar", aba);
      tela.espectro(aba, espectro, item);
      await adotado;
    }

    async function seguir(trabalho) {
      const minha = ++vez;
      try {
        await trabalho(minha);
      } catch (erro) {
        if (minha === vez) tela.erro(erro);
      }
    }

    return {
      // ler: função que devolve uma promessa de {caminho: Uint8Array}.
      // O que já está aberto só muda quando o arquivo novo é lido sem erro.
      abrir: (ler) => seguir(async (minha) => {
        tela.lendo();
        tela.estado("Lendo o arquivo…");
        const lidos = await ler();
        if (minha !== vez) return;
        const itens = await motor.chamar("listar", lidos);
        if (minha !== vez) return;
        arquivos = lidos;
        tela.lista(itens);
        const bons = itens.filter((item) => !item.motivo);
        if (bons.length === 1) await carregar(bons[0], minha);
        else if (bons.length) tela.estado("Escolha um experimento.");
        else if (itens.length === 1) tela.erro({ motivo: itens[0].motivo, nucleo: itens[0].nucleo });
        else tela.estado("Nenhum experimento daqui pode ser aberto. Veja o motivo de cada um.");
      }),
      escolher: (item) => seguir((minha) => carregar(item, minha)),
    };
  },
};

function iniciarTela() {
  const $ = (id) => document.getElementById(id);
  let abertura = null;
  let aba = "1H";

  function mensagem(texto, erro = false) {
    $("mensagem").textContent = texto;
    $("mensagem").classList.toggle("erro", erro);
  }

  // --- Pergunta ---
  const janela = $("pergunta");
  let responder = null; // quem espera a resposta

  // true ou false conforme o botão; null se a pergunta perdeu o sentido (outro arquivo).
  function perguntar(texto, botao) {
    fecharPergunta();
    $("pergunta-texto").textContent = texto;
    $("pergunta-sim").textContent = botao;
    janela.returnValue = "";
    janela.showModal();
    return new Promise((ok) => (responder = ok));
  }

  function fecharPergunta() {
    responder?.(null);
    responder = null;
    if (janela.open) janela.close();
  }

  janela.addEventListener("close", () => {
    if (janela.open) return; // o aviso é de uma pergunta anterior
    responder?.(janela.returnValue === "sim");
    responder = null;
  });

  // --- Abas ---
  const botoes = [...document.querySelectorAll('[role="tab"]')];
  const sessoes = {};
  for (const botao of botoes) {
    const nome = botao.dataset.aba;
    const painel = $(`painel-${nome}`);
    painel.append($("modelo").content.cloneNode(true));
    sessoes[nome] = Sessao.criar(nome, painel, { perguntar, erro: (e) => tela.erro(e) });
    botao.addEventListener("click", () => trocarDeAba(nome));
    botao.addEventListener("keydown", (evento) => {
      const i = botoes.indexOf(botao);
      const destino = {
        ArrowLeft: botoes.at(i - 1), ArrowRight: botoes[(i + 1) % botoes.length],
        Home: botoes[0], End: botoes.at(-1),
      }[evento.key];
      if (!destino) return;
      evento.preventDefault();
      trocarDeAba(destino.dataset.aba);
      destino.focus();
    });
  }

  // Troca pedida pela pessoa: o aviso de "aberto" era sobre a outra aba.
  function trocarDeAba(nome) {
    if (/ aberto\.$/.test($("mensagem").textContent)) mensagem("");
    mostrarAba(nome);
  }

  function mostrarAba(nome) {
    aba = document.body.dataset.aba = nome;
    for (const botao of botoes) {
      const escolhida = botao.dataset.aba === nome;
      botao.setAttribute("aria-selected", escolhida);
      botao.tabIndex = escolhida ? 0 : -1;
      $(`painel-${botao.dataset.aba}`).hidden = !escolhida;
    }
    // O quadro em tela cheia pode ser o da aba que saiu.
    if (document.fullscreenElement && !$(`painel-${nome}`).contains(document.fullscreenElement)) {
      document.exitFullscreen();
    }
    sessoes[nome].mostrada();
  }
  mostrarAba(aba);

  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && !janela.open) sessoes[aba].escape();
  });

  // --- O que a abertura mostra ---
  const tela = {
    lendo: fecharPergunta, // uma pergunta sobre o arquivo anterior não vale mais
    estado: (texto) => mensagem(texto),
    lista(itens) {
      $("experimentos").hidden = itens.length < 2;
      // Na ordem dos números: 2 antes de 10.
      const emOrdem = [...itens].sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));
      $("itens").replaceChildren(...emOrdem.map((item) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.textContent = item.id;
        botao.dataset.id = item.id;
        botao.disabled = Boolean(item.motivo);
        botao.addEventListener("click", () => abertura.escolher(item));
        const nucleo = document.createElement("strong");
        nucleo.textContent = NOMES[item.nucleo] ?? item.nucleo ?? (item.motivo ? "" : "núcleo não informado");
        const li = document.createElement("li");
        li.append(botao, nucleo);
        if (item.motivo) {
          const motivo = document.createElement("span");
          motivo.textContent = frase(item.motivo, item.nucleo);
          li.append(motivo);
        }
        return li;
      }));
    },
    abaAtual: () => aba,
    async confirmar(destino) {
      if (!sessoes[destino].temCorrecoes()) return true;
      const nome = NOMES[destino];
      const resposta = await perguntar(`Abrir outro espectro de ${nome} apaga a tabela atual de ${nome}.`, "Abrir");
      if (resposta === false) mensagem("O espectro aberto foi mantido.");
      return resposta === true;
    },
    escolhendo(item) {
      for (const botao of $("itens").querySelectorAll("button")) {
        botao.toggleAttribute("aria-current", botao.dataset.id === item.id);
      }
    },
    espectro(destino, e, item) {
      fecharPergunta();
      mostrarAba(destino);
      sessoes[destino].espectro(e);
      mensagem(item.nucleo == null
        ? `O arquivo não diz qual é o núcleo. Ele foi aberto como ${NOMES[destino]}: confira.`
        : `Espectro de ${NOMES[destino]} aberto.`);
      $(`quadro-${destino}`).scrollIntoView({ block: "nearest" });
    },
    erro(erro) {
      if (!erro.motivo) console.error(erro);
      if (erro.motivo === "sem-internet") motorFalhou(erro);
      mensagem(frase(erro.motivo, erro.nucleo), true);
    },
  };
  abertura = Abertura.criar(Motor, tela);

  // --- Motor ---
  function motorFalhou(erro) {
    $("motor").textContent = frase(erro.motivo);
    $("motor").classList.add("erro");
    $("tentar").hidden = false;
  }

  function ligarMotor() {
    $("tentar").hidden = true;
    $("motor").classList.remove("erro");
    Motor.iniciar((texto) => {
      $("motor").textContent = texto;
      $("motor").classList.remove("erro");
      $("tentar").hidden = true;
    }).then(listarSolventes).catch(motorFalhou);
  }
  $("tentar").addEventListener("click", ligarMotor);

  // Os nomes sugeridos no campo Solvente são os que o leitor reconhece.
  async function listarSolventes() {
    const { nomes } = await Motor.chamar("solventes");
    $("solventes").replaceChildren(...nomes.map((nome) => new Option(nome)));
  }

  // --- Entradas ---
  const bytes = async (arquivo) => new Uint8Array(await arquivo.arrayBuffer());
  const lerArquivos = (lista) => async () =>
    Object.fromEntries(await Promise.all(lista.map(async (a) => [a.name, await bytes(a)])));
  const lerPasta = (lista) => async () => Object.fromEntries(await Promise.all(
    lista.filter((a) => usoDaPasta(a.webkitRelativePath)).map(async (a) => [
      a.webkitRelativePath,
      usoDaPasta(a.webkitRelativePath) === "ler" ? await bytes(a) : new Uint8Array(0),
    ])));

  for (const [botao, campo, ler] of [["abrir-arquivo", "arquivo", lerArquivos], ["abrir-pasta", "pasta", lerPasta]]) {
    $(botao).addEventListener("click", () => $(campo).click());
    $(campo).addEventListener("change", () => {
      const lista = [...$(campo).files];
      $(campo).value = ""; // permite escolher o mesmo de novo
      if (lista.length) abertura.abrir(ler(lista));
    });
  }

  // Soltar vale na página toda; sem isto o navegador sairia da página para abrir o arquivo.
  const temArquivos = (evento) => evento.dataTransfer.types.includes("Files");
  const realcar = (ligado) => $("soltar").classList.toggle("sobre", ligado);
  document.addEventListener("dragover", (evento) => {
    if (!temArquivos(evento)) return;
    evento.preventDefault();
    realcar(true);
  });
  document.addEventListener("dragleave", (evento) => {
    if (!evento.relatedTarget) realcar(false);
  });
  document.addEventListener("drop", (evento) => {
    if (!temArquivos(evento)) return;
    evento.preventDefault();
    realcar(false);
    const pasta = [...evento.dataTransfer.items].some((i) => i.webkitGetAsEntry?.()?.isDirectory);
    if (pasta) {
      // Aberta com dois cliques, a página não consegue ler uma pasta solta.
      tela.erro({ motivo: "pasta" });
    } else {
      abertura.abrir(lerArquivos([...evento.dataTransfer.files]));
    }
  });

  ligarMotor();
}

// testes.html carrega este arquivo sem a tela.
if (document.getElementById("abrir-arquivo")) iniciarTela();

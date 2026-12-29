// Uma aba (¹H ou ¹³C): o seu espectro, campos, fase, gráfico e tabela de sinais.
const NOMES = { "1H": "¹H", "13C": "¹³C" };

const MULTIPLICIDADES = ["", "s", "sl", "d", "t", "q", "quint", "sext", "sept", "dd", "dt", "td", "dq",
  "qd", "tt", "ddd", "ddt", "dddd", "m"];

const Sessao = {
  // deps: perguntar(texto, botao) -> promessa de true/false, e erro(erro).
  criar(aba, raiz, { perguntar, erro }) {
    const c13 = aba === "13C";
    // Cada elemento com data-el ganha um id próprio da aba.
    for (const el of raiz.querySelectorAll("[data-el]")) el.id = `${el.dataset.el}-${aba}`;
    for (const rotulo of raiz.querySelectorAll("[data-para]")) rotulo.htmlFor = `${rotulo.dataset.para}-${aba}`;
    const $ = (nome) => raiz.querySelector(`[data-el="${nome}"]`);
    $("grafico").setAttribute("aria-describedby", `dica-${aba}`);
    $("vazio").textContent = `Nenhum espectro de ${NOMES[aba]} aberto.`;
    for (const el of raiz.querySelectorAll(c13 ? "[data-so-1h]" : "[data-so-13c]")) el.remove();

    const grafico = Grafico.criar($("grafico"), {
      aoPassar: (id) => destacar(id),
      aoMarcar: (a, b) => emFila(() => marcarRegiao(a, b)),
      aoClicar: (ppm, alcance) => emFila(() => marcarPico(ppm, alcance)),
      aoCortar: (ppm) => cortar(ppm),
      limitar: (id, lado, ppm) => Tabela.borda(tabela, id, lado, ppm),
      aoMoverBorda: (id, lado, ppm) => moverBorda(id, lado, ppm),
    });
    let atual = null; // o espectro na tela, com os campos que a pessoa editou
    let tabela = null; // as linhas do espectro na tela
    let listagem = null; // "auto" ou "mao", depois que a pessoa escolhe
    let geracao = 0; // muda quando os sinais são refeitos e os ids recomeçam
    let selecao = new Set();
    let modo = "zoom";
    let medindo = false;
    let desfazer = null; // a tabela de antes da última exclusão
    let automatica = null; // fase encontrada ao abrir
    let pedida = null;
    let aplicado = [0, 0]; // ajuste de fase em uso, a partir da automática
    let ajustando = false;
    let fila = Promise.resolve();
    let desvio = 0; // calibração em uso, em ppm, a partir da escala do arquivo

    const saida = Saida.criar($, aba, () =>
      ({ tabela, mhz: atual?.mhz, solvente: atual && nomeDoSolvente(), origem: atual?.origem,
        escolhidos: tabela?.linhas.filter((l) => selecao.has(l.id)) ?? [] }));
    const chamar = (funcao, ...args) => Motor.chamar(funcao, aba, ...args);
    const numero = (mhz) => (mhz == null ? "" : mhz.toFixed(2).replace(".", ","));
    // Cliques e arrastos seguidos são atendidos um de cada vez, na ordem.
    const emFila = (trabalho) => (fila = fila.then(trabalho).catch(erro));

    function avisar(onde, texto, erro = false) {
      const p = $(`aviso-${onde}`);
      p.textContent = texto;
      p.classList.toggle("erro", erro);
    }

    function etiquetar() {
      $("etiqueta").textContent = `${NOMES[aba]} · `
        + (atual.mhz == null ? "frequência não informada" : `${Math.round(atual.mhz)} MHz`);
    }

    // --- Campos opcionais ---
    async function mudarCampos() {
      const meu = atual;
      try {
        const { reconhecido, valores } = await chamar("campos", meu.mhz, meu.solvente);
        meu.reconhecido = reconhecido;
        meu.valores = valores;
        if (atual === meu && tabela) {
          tabela = { ...tabela, solvente: nomeDoSolvente() };
          desenharTabela();
        }
      } catch (e) {
        if (atual === meu) erro(e);
      }
    }
    const nomeDoSolvente = () => atual.reconhecido ?? atual.solvente ?? "";

    // A origem só vai para o CSV, lido na hora de baixar.
    $("origem").addEventListener("change", () => {
      if (atual) atual.origem = $("origem").value.trim() || null;
    });
    $("solvente").addEventListener("change", async () => {
      const meu = atual;
      if (!meu) return;
      meu.solvente = $("solvente").value.trim() || null;
      const corrigida = listagem === "auto" && Tabela.temCorrecoes(tabela);
      await mudarCampos();
      if (atual !== meu || listagem !== "auto") return;
      if (corrigida) avisar("sinais", "Liste de novo para reconhecer o solvente.");
      else listarSozinho();
    });
    $("frequencia").addEventListener("change", async () => {
      const meu = atual;
      if (!meu) return;
      const mhz = lerFrequencia($("frequencia").value);
      avisar("campos", "");
      if (mhz === undefined) {
        avisar("campos", "A frequência precisa ser um número maior que zero, como 400,13. O valor anterior foi mantido.", true);
      } else if (mhz !== meu.mhz && (listagem !== "auto" || !Tabela.temCorrecoes(tabela)
        || await perguntarRecalculo())) {
        if (atual !== meu) return; // outro arquivo foi aberto enquanto a pergunta estava na tela
        meu.mhz = mhz;
        etiquetar();
        await mudarCampos();
        if (atual !== meu) return;
        // À mão, as regiões ficam; o J, que está em Hz, é medido de novo.
        if (listagem === "auto") listarSozinho();
        else if (listagem === "mao") emFila(remedir);
      }
      if (atual === meu) $("frequencia").value = numero(meu.mhz);
    });

    const perguntarRecalculo = () =>
      perguntar("Os sinais serão recalculados e as suas correções na tabela serão apagadas.", "Recalcular");

    // --- Listagem ---
    function mostrarListagem() {
      $("como-listar").hidden = listagem !== null;
      $("ja-listado").hidden = listagem === null;
      $("limpar-mao").hidden = listagem !== "auto";
      $("sinais").hidden = $("pronto").hidden = listagem === null;
    }

    const semSinais = () =>
      (tabela.linhas.length ? "" : "Nenhum sinal acima do ruído. Use Marcar sinal para criar um.");

    // Pede os sinais ao Python. Também vale depois de mudar fase, frequência ou solvente.
    async function listarSozinho() {
      const meu = atual;
      try {
        const sinais = await chamar("sinais");
        if (atual !== meu) return;
        listagem = "auto";
        novaTabela(sinais);
        mostrarListagem();
        avisar("sinais", semSinais());
      } catch (e) {
        if (atual === meu) erro(e);
      }
    }

    // --- Escala ---
    function mostrarEscala() {
      const e = tabela && Tabela.escala(tabela, atual.valores);
      const conferida = e && Math.abs(e.desvio) < 0.005;
      const pelo = e?.nome === "TMS" ? "TMS" : "solvente";
      const ppm = (v) => Tabela.formatar("delta", v);
      const digitados = desvio && tabela ? Tabela.digitados(tabela) : 0;
      // Só escreve o que muda, para o leitor de tela não repetir.
      const escrever = (nome, texto) => {
        if ($(nome).textContent !== texto) $(nome).textContent = texto;
        $(nome).hidden = !texto;
      };
      escrever("aviso-escala", !e ? "" : conferida ? `Escala conferida pelo ${pelo}.`
        : `${Texto.solvente(e.nome, "pt")} em ${ppm(e.medido)} ppm; o esperado é ${ppm(e.esperado)}.`);
      escrever("aviso-digitados", !digitados ? "" : digitados === 1 ? "1 δ digitado não mudou."
        : `${digitados} δ digitados não mudaram.`);
      $("calibrar").textContent = `Calibrar pelo ${pelo}`;
      $("calibrar").hidden = !e || conferida;
      $("voltar-escala").hidden = !desvio;
      $("escala").hidden = !e && !desvio;
    }

    // Move o espectro, o zoom e as linhas. novo: o desvio total, a partir da escala do arquivo.
    async function calibrar(novo) {
      const meu = atual;
      medindo = true; // bordas, juntar e separar esperam a escala nova
      estadoDosBotoes();
      try {
        const { ppm } = await chamar("calibrar", novo);
        if (atual !== meu) return;
        const passo = novo - desvio;
        desvio = novo;
        meu.ppm = ppm;
        grafico.mostrar(meu.ppm, meu.y, true, passo);
        mudarTabela(Tabela.deslocar(tabela, passo));
      } catch (e) {
        if (atual === meu) erro(e);
      } finally {
        medindo = false;
        if (tabela) estadoDosBotoes();
      }
    }

    $("calibrar").addEventListener("click", () => emFila(async () => {
      const e = tabela && Tabela.escala(tabela, atual.valores);
      if (!e || Math.abs(e.desvio) < 0.005) return;
      await calibrar(desvio + e.desvio);
      $("voltar-escala").focus();
    }));
    $("voltar-escala").addEventListener("click", () => emFila(async () => {
      if (!desvio) return;
      await calibrar(0);
      $("solvente").focus();
    }));

    function listarAMao() {
      listagem = "mao";
      novaTabela([]);
      mostrarListagem();
      mudarModo("marcar");
      avisar("sinais", "");
      avisarMarcacao();
      $("marcar").focus();
    }

    const avisarMarcacao = () => avisar("grafico", "Marcação ligada: clique num pico ou arraste sobre a região. "
      + "Para ampliar, desligue com Esc ou use + e − no teclado.");

    $("listar-auto").addEventListener("click", async () => {
      await listarSozinho();
      $("listar-de-novo").focus();
    });
    $("listar-mao").addEventListener("click", listarAMao);
    $("limpar-mao").addEventListener("click", async () => {
      const meu = atual;
      if (Tabela.temCorrecoes(tabela) && !await perguntar(
        "Listar à mão apaga as marcações e correções da tabela de sinais.", "Limpar")) return;
      if (atual === meu) listarAMao();
    });
    $("listar-de-novo").addEventListener("click", async () => {
      const meu = atual;
      if (Tabela.temCorrecoes(tabela) && !await perguntar(
        "Listar de novo apaga as marcações e correções da tabela de sinais.", "Listar de novo")) return;
      if (atual !== meu) return;
      mudarModo("zoom");
      avisar("grafico", "");
      listarSozinho();
    });

    // --- Gráfico e fase ---
    $("ver-tudo").addEventListener("click", () => grafico.verTudo());
    $("tela-cheia").hidden = !document.fullscreenEnabled;
    $("tela-cheia").addEventListener("click", () => {
      const pedido = document.fullscreenElement ? document.exitFullscreen() : $("quadro").requestFullscreen();
      pedido.catch(() => avisar("grafico", "O navegador não deixou abrir a tela cheia.", true));
    });
    document.addEventListener("fullscreenchange", () => {
      $("tela-cheia").textContent = document.fullscreenElement === $("quadro") ? "Sair da tela cheia" : "Tela cheia";
    });

    function mostrarAjuste(p0, p1) {
      for (const [nome, valor] of [["p0", p0], ["p1", p1]]) {
        $(nome).value = $(`${nome}-numero`).value = valor;
      }
    }

    // Enquanto o Python calcula, guarda só o pedido mais novo.
    async function ajustar() {
      aplicado = [Number($("p0").value), Number($("p1").value)];
      pedida = [automatica[0] + aplicado[0], automatica[1] + aplicado[1]];
      if (ajustando) return;
      ajustando = true;
      while (pedida) {
        const [meu, [p0, p1]] = [atual, pedida];
        pedida = null;
        try {
          const resposta = await chamar("ajustar_fase", p0, p1);
          if (atual !== meu) continue;
          meu.y = resposta.y;
          meu.desatualizada = true; // os sinais são refeitos quando a fila de ajustes esvazia
          grafico.mostrar(meu.ppm, meu.y, true);
        } catch (e) {
          if (atual === meu) erro(e);
        }
      }
      ajustando = false;
      if (atual?.desatualizada) {
        atual.desatualizada = false;
        if (listagem === "auto") listarSozinho();
        else if (listagem === "mao") emFila(remedir);
      }
    }

    // À mão, a fase só mede de novo as mesmas regiões.
    async function remedir() {
      const [meu, vez] = [atual, geracao];
      try {
        const medidos = new Map();
        for (const l of tabela.linhas) medidos.set(l.id, await chamar("medir", l.de, l.ate));
        if (atual === meu && geracao === vez && medidos.size) mudarTabela(Tabela.remedir(tabela, medidos));
      } catch (e) {
        if (atual === meu) erro(e);
      }
    }

    let perguntando = false;

    // Com correções na listagem automática, pergunta antes: os controles ficam no valor anterior.
    async function pedirFase(p0, p1) {
      const meu = atual;
      if (!meu || (p0 === aplicado[0] && p1 === aplicado[1])) return;
      if (listagem === "auto" && Tabela.temCorrecoes(tabela)) {
        mostrarAjuste(...aplicado);
        if (perguntando || (perguntando = true, !await perguntarRecalculo().finally(() => (perguntando = false)))
          || atual !== meu) return;
        novaTabela(tabela.linhas); // descarta as correções já; os sinais vêm depois do ajuste
      }
      mostrarAjuste(p0, p1);
      ajustar();
    }

    for (const [i, nome] of ["p0", "p1"].entries()) {
      const barra = $(nome);
      const campo = $(`${nome}-numero`);
      const pedir = (valor) => pedirFase(...aplicado.map((v, k) => (k === i ? Number(valor) : v)));
      barra.addEventListener("input", () => pedir(barra.value));
      campo.addEventListener("input", () => {
        // Com correções, espera a pessoa terminar de digitar (change) para perguntar uma vez só.
        if (campo.value === "" || !atual || (listagem === "auto" && Tabela.temCorrecoes(tabela))) return;
        barra.value = campo.value; // a barra limita à faixa
        const digitado = campo.value;
        pedir(barra.value);
        campo.value = digitado;
      });
      campo.addEventListener("change", () => {
        if (campo.value !== "") barra.value = campo.value;
        const valor = barra.value;
        barra.value = campo.value = aplicado[i];
        pedir(valor);
      });
    }
    $("fase-automatica").addEventListener("click", () => pedirFase(0, 0));

    // --- Sinais ---
    function novaTabela(sinais) {
      geracao++;
      selecao.clear();
      if (modo === "cortar") mudarModo("zoom");
      $("linhas").replaceChildren();
      mudarTabela(Tabela.criar(sinais, { nucleo: aba, solvente: nomeDoSolvente() }));
    }

    // O que não é do composto aparece escrito na marca do gráfico.
    const tipoDaMarca = (l) => {
      if (l.mult === "impureza") return "impureza";
      if (l.mult !== "solvente") return "";
      return ["água", "TMS"].includes(l.observacao) ? l.observacao : "solvente";
    };

    function mudarTabela(nova) {
      tabela = nova;
      esquecerDesfazer();
      for (const id of selecao) {
        if (!tabela.linhas.some((l) => l.id === id)) selecao.delete(id);
      }
      grafico.sinais(tabela.linhas.map((l, i) => (
        { id: l.id, numero: i + 1, de: l.de, ate: l.ate, usar: l.usar, tipo: tipoDaMarca(l) })));
      desenharTabela();
    }

    function esquecerDesfazer() {
      if (!desfazer) return;
      desfazer = null;
      $("desfazer").hidden = true;
      avisar("sinais", "");
    }

    function excluir(ids) {
      const antes = tabela;
      const numeros = ids.map(numeroDe);
      mudarTabela(ids.reduce((t, id) => Tabela.excluir(t, id), tabela));
      desfazer = antes;
      avisar("sinais", Tabela.excluidos(numeros));
      $("desfazer").hidden = false;
      $("desfazer").focus();
    }

    $("desfazer").addEventListener("click", () => {
      const antes = desfazer;
      esquecerDesfazer();
      mudarTabela(antes);
      $("linhas").querySelector("button")?.focus();
    });

    const conflito = (n) => avisar("grafico",
      `Essa região já tem o sinal ${n}. Use Juntar, Separar ou arraste a borda.`, true);

    // Cria a linha de um sinal medido, se a tabela ainda é a mesma.
    function acrescentar(sinal) {
      const antigos = new Set(tabela.linhas.map((l) => l.id));
      mudarTabela(Tabela.trocar(tabela, [], [sinal]));
      avisar("sinais", "");
      avisar("grafico", `Sinal ${numeroDe(tabela.linhas.find((l) => !antigos.has(l.id)).id)} marcado.`);
    }

    async function marcarRegiao(a, b) {
      const [meu, vez] = [atual, geracao];
      if (!tabela) return;
      const regiao = Tabela.recortar(tabela.linhas, a, b);
      if (regiao.conflito) return conflito(regiao.conflito);
      try {
        const sinal = await chamar("medir", regiao.de, regiao.ate);
        if (atual === meu && geracao === vez) acrescentar(sinal);
      } catch (e) {
        if (atual === meu) erro(e);
      }
    }

    // Clique perto de um pico: o Python acha o sinal dele.
    async function marcarPico(ppm, alcance) {
      const [meu, vez] = [atual, geracao];
      if (!tabela) return;
      const em = tabela.linhas.findIndex((l) => ppm <= l.de && ppm >= l.ate);
      if (em >= 0) return conflito(em + 1);
      try {
        let { sinal } = await chamar("sinal_em", ppm, alcance);
        if (atual !== meu || geracao !== vez) return;
        if (!sinal) {
          return avisar("grafico", "Não há pico aqui. Aproxime ou arraste para marcar a região.", true);
        }
        const regiao = Tabela.recortar(tabela.linhas, sinal.de, sinal.ate);
        if (regiao.conflito) return conflito(regiao.conflito);
        if (regiao.de !== sinal.de || regiao.ate !== sinal.ate) { // cortada no vizinho
          sinal = { ...await chamar("medir", regiao.de, regiao.ate), rotulo: sinal.rotulo };
        }
        if (atual === meu && geracao === vez) acrescentar(sinal);
      } catch (e) {
        if (atual === meu) erro(e);
      }
    }

    // Mede regiões no Python e troca as linhas "ids" pelo resultado.
    async function trocar(ids, regioes) {
      const [meu, vez] = [atual, geracao];
      medindo = true;
      estadoDosBotoes();
      try {
        const sinais = [];
        for (const [de, ate] of regioes) sinais.push(await chamar("medir", de, ate));
        if (atual === meu && geracao === vez && ids.every((id) => tabela.linhas.some((l) => l.id === id))) {
          mudarTabela(Tabela.trocar(tabela, ids, sinais));
          avisar("sinais", "");
        }
      } catch (e) {
        if (atual === meu) erro(e);
      } finally {
        medindo = false;
        if (tabela) estadoDosBotoes();
      }
    }

    const linhaDe = (id) => tabela.linhas.find((l) => l.id === id);
    const numeroDe = (id) => tabela.linhas.findIndex((l) => l.id === id) + 1;

    // Juntar e separar refazem as linhas: se elas têm correções, pergunta antes.
    async function podeRefazer(ids) {
      const [meu, vez] = [atual, geracao];
      const corrigidas = ids.some((id) => linhaDe(id).corrigidos.length
        || (tabela.referencia.confirmada && tabela.referencia.id === id));
      return !corrigidas || (await perguntarRecalculo() && atual === meu && geracao === vez);
    }

    function mudarModo(novo) {
      modo = novo;
      grafico.modo(novo);
      $("marcar").setAttribute("aria-pressed", novo === "marcar");
    }

    let cortando = null; // id do sinal que espera o ponto de corte

    function cortar(ppm) {
      const l = linhaDe(cortando);
      if (!l || ppm >= l.de || ppm <= l.ate) {
        avisar("grafico", `Clique dentro do sinal ${numeroDe(cortando)}, ou aperte Esc para cancelar.`, true);
        return;
      }
      mudarModo("zoom");
      avisar("grafico", "");
      if (medindo) return;
      trocar([l.id], [[l.de, ppm], [ppm, l.ate]]);
    }

    function moverBorda(id, lado, ppm) {
      const l = linhaDe(id);
      if (medindo) mudarTabela(tabela); // volta a marca para onde estava
      else trocar([id], [[lado === "de" ? ppm : l.de, lado === "ate" ? ppm : l.ate]]);
    }

    $("marcar").addEventListener("click", () => {
      const ligar = modo !== "marcar";
      mudarModo(ligar ? "marcar" : "zoom");
      if (ligar) avisarMarcacao();
      else avisar("grafico", "");
    });

    // --- Tabela ---
    function destacar(id) {
      grafico.destacar(id);
      for (const tr of $("linhas").children) tr.classList.toggle("destacada", Number(tr.dataset.id) === id);
    }

    function selecionar(id) {
      if (!selecao.delete(id)) selecao.add(id);
      if (modo === "cortar") {
        mudarModo("zoom");
        avisar("grafico", "");
      }
      desenharTabela();
    }

    const ROTULOS = { usar: "usar", delta: "δ", mult: c13 ? "tipo" : "multiplicidade", j: "J", h: "H", observacao: "observação" };

    // A linha é criada uma vez por id e depois só atualizada, para não tirar o foco de quem digita.
    function criarLinha(id) {
      const tr = document.createElement("tr");
      tr.dataset.id = id;
      const celula = (...filhos) => {
        const td = document.createElement("td");
        td.append(...filhos);
        tr.append(td);
      };
      const campo = (nome) => {
        const entrada = document.createElement("input");
        entrada.type = nome === "usar" ? "checkbox" : "text";
        entrada.autocomplete = "off";
        entrada.dataset.campo = nome;
        if (nome === "delta" || nome === "j") entrada.inputMode = "decimal";
        if (nome === "h") entrada.inputMode = "numeric";
        entrada.addEventListener("change", () => editar(id, entrada));
        return entrada;
      };
      const menu = () => {
        const lista = document.createElement("select");
        lista.dataset.campo = "mult";
        const opcao = (v) => new Option(v || "—", v);
        const grupo = document.createElement("optgroup");
        grupo.label = "Não é do composto";
        grupo.append(opcao("solvente"), opcao("impureza"));
        lista.append(...(c13 ? [""] : MULTIPLICIDADES).map(opcao), grupo);
        lista.addEventListener("change", () => editar(id, lista));
        return lista;
      };
      const conferir = (id, lista) => {
        const aviso = document.createElement("div");
        aviso.className = "conferir";
        const palavra = document.createElement("strong");
        palavra.textContent = "conferir";
        const sugestao = document.createElement("span");
        const botao = (classe, mudar) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = classe;
          b.addEventListener("click", () => {
            mudarTabela(mudar());
            lista.focus(); // o botão some
          });
          return b;
        };
        aviso.append(palavra, sugestao, botao("aceitar", () => Tabela.confirmar(tabela, id)),
          botao("manter", () => Tabela.corrigir(tabela, id, "mult", "m")));
        return aviso;
      };
      const apagar = document.createElement("button");
      apagar.type = "button";
      apagar.className = "apagar";
      apagar.textContent = "×";
      apagar.addEventListener("click", () => excluir([id]));
      const numero = document.createElement("button");
      numero.type = "button";
      numero.addEventListener("click", () => selecionar(id));
      const integral = document.createElement("span");
      integral.className = "integral";
      const ref = document.createElement("span");
      ref.className = "ref";
      ref.textContent = "ref.";

      celula(numero);
      celula(campo("usar"));
      celula(campo("delta"));
      const lista = menu();
      if (c13) celula(lista);
      else celula(lista, conferir(id, lista));
      if (!c13) {
        celula(campo("j"));
        celula(integral);
        celula(campo("h"), ref);
      }
      celula(campo("observacao"));
      celula(apagar);

      tr.addEventListener("click", (evento) => {
        if (!evento.target.closest("input, select, button")) selecionar(id);
      });
      tr.addEventListener("mouseenter", () => destacar(id));
      tr.addEventListener("mouseleave", () => destacar(null));
      tr.addEventListener("focusin", () => destacar(id));
      tr.addEventListener("focusout", () => destacar(null));
      return tr;
    }

    function preencherLinha(tr, l, posicao) {
      const botao = tr.querySelector("button");
      botao.textContent = posicao;
      botao.setAttribute("aria-label", `Selecionar sinal ${posicao}`);
      botao.setAttribute("aria-pressed", selecao.has(l.id));
      tr.classList.toggle("selecionada", selecao.has(l.id));
      tr.classList.toggle("fora", !l.usar);
      const fora = Tabela.fora(l.mult);
      const valores = { ...l, ...Tabela.mostrada(l) };
      tr.classList.toggle("nao-amostra", fora);
      tr.querySelector(".apagar").setAttribute("aria-label", `Excluir sinal ${posicao}`);
      if (!c13) {
        tr.querySelector(".integral").textContent = Tabela.formatar("integral", l.integral);
        tr.querySelector(".ref").hidden = tabela.referencia.id !== l.id;
        tr.querySelector(".conferir").hidden = !l.conferir;
        if (l.conferir) {
          tr.querySelector(".conferir span").textContent = `parece ${Texto.sugestao(l)}`;
          for (const [classe, texto] of [["aceitar", `Usar ${l.mult}`], ["manter", "Manter m"]]) {
            const b = tr.querySelector(`.${classe}`);
            b.textContent = texto;
            b.setAttribute("aria-label", `${texto} no sinal ${posicao}`);
          }
        }
      }
      for (const entrada of tr.querySelectorAll("input, select")) {
        const nome = entrada.dataset.campo;
        entrada.setAttribute("aria-label", `${ROTULOS[nome]} do sinal ${posicao}`);
        if (nome === "usar") {
          entrada.checked = l.usar;
          entrada.disabled = fora;
          continue;
        }
        entrada.disabled = fora && (nome === "h" || nome === "j");
        // Só escreve quando o valor da tabela muda, para não apagar o que está sendo digitado.
        const texto = Tabela.formatar(nome, valores[nome]);
        if (entrada.dataset.valor === texto) continue;
        entrada.value = entrada.dataset.valor = texto;
        if (entrada === document.activeElement) entrada.select?.();
      }
    }

    function desenharTabela() {
      const corpo = $("linhas");
      const antigas = new Map([...corpo.children].map((tr) => [Number(tr.dataset.id), tr]));
      const novas = tabela.linhas.map((l, i) => {
        const tr = antigas.get(l.id) ?? criarLinha(l.id);
        preencherLinha(tr, l, i + 1);
        return tr;
      });
      for (const [id, tr] of antigas) {
        if (!linhaDe(id)) tr.remove();
      }
      // Só as linhas fora do lugar se movem; mover tira o foco, que então é devolvido.
      const foco = document.activeElement;
      novas.forEach((tr, i) => {
        if (corpo.children[i] !== tr) corpo.insertBefore(tr, corpo.children[i] ?? null);
      });
      if (foco !== document.activeElement && foco.isConnected) foco.focus({ preventScroll: true });
      grafico.selecionar([...selecao]);
      if (!c13) $("provisorio").hidden = tabela.referencia.confirmada || tabela.referencia.id === null;
      if (!c13) $("dica-conferir").hidden = !tabela.linhas.some((l) => l.conferir);
      estadoDosBotoes();
      mostrarEscala();
      saida.atualizar();
    }

    function estadoDosBotoes() {
      const ids = [...selecao];
      const uma = ids.length === 1 ? linhaDe(ids[0]) : null;
      $("juntar").disabled = medindo || !Tabela.vizinhas(tabela, ids);
      $("separar").disabled = medindo || !uma;
      $("excluir").disabled = !ids.length;
      if (!c13) $("referencia").disabled = !uma || !(uma.area > 0) || Tabela.fora(uma.mult);
    }

    function editar(id, entrada) {
      const nome = entrada.dataset.campo;
      if (nome === "usar") {
        mudarTabela(Tabela.corrigir(tabela, id, nome, entrada.checked));
        return;
      }
      const valor = Tabela.ler(nome, entrada.value);
      if (valor === undefined) {
        entrada.value = entrada.dataset.valor;
        const ajuda = {
          delta: "δ precisa ser um número, como 7,26.",
          h: "H precisa ser um número inteiro, de 1 em diante.",
          j: 'J aceita números maiores que zero separados por ";", como 16,0; 7,1.',
        };
        avisar("sinais", `${ajuda[nome]} O valor anterior foi mantido.`, true);
        return;
      }
      avisar("sinais", "");
      const texto = Tabela.formatar(nome, valor);
      if (texto === entrada.dataset.valor) { // mesmo valor escrito de outro jeito
        entrada.value = texto;
        return;
      }
      entrada.dataset.valor = entrada.value = texto;
      const nova = nome === "h" ? Tabela.digitarH(tabela, id, valor) : Tabela.corrigir(tabela, id, nome, valor);
      // Depois que o foco chega à próxima célula, para a reordenação não atrapalhar o Tab.
      tabela = nova;
      setTimeout(() => tabela && mudarTabela(tabela));
    }

    $("confirmar")?.addEventListener("click", () => {
      const { id, h } = tabela.referencia;
      mudarTabela(Tabela.referir(tabela, id, h));
    });
    $("referencia")?.addEventListener("click", () => {
      const [id] = selecao;
      mudarTabela(Tabela.referir(tabela, id, linhaDe(id).h ?? 1));
    });
    $("excluir").addEventListener("click", () => excluir([...selecao]));
    $("juntar").addEventListener("click", async () => {
      const linhas = [...selecao].map(linhaDe);
      const ids = linhas.map((l) => l.id);
      if (!await podeRefazer(ids)) return;
      trocar(ids, [[Math.max(...linhas.map((l) => l.de)), Math.min(...linhas.map((l) => l.ate))]]);
    });
    $("separar").addEventListener("click", async () => {
      const [id] = selecao;
      if (!await podeRefazer([id])) return;
      cortando = id;
      mudarModo("cortar");
      avisar("grafico", `Clique no gráfico, dentro do sinal ${numeroDe(id)}, no ponto do corte. Esc cancela.`);
      $("quadro").scrollIntoView({ block: "nearest" });
    });

    return {
      // Troca o espectro da aba; a listagem espera a pessoa escolher.
      espectro(e) {
        atual = e;
        tabela = listagem = automatica = pedida = desfazer = null;
        desvio = 0;
        selecao.clear();
        mudarModo("zoom");
        for (const onde of ["grafico", "campos", "sinais"]) avisar(onde, "");
        $("desfazer").hidden = true;
        $("linhas").replaceChildren();
        grafico.sinais([]);
        $("solvente").value = e.solvente ?? "";
        $("frequencia").value = numero(e.mhz);
        $("origem").value = e.origem ?? "";
        $("fase").hidden = e.tipo !== "fid";
        if (e.tipo === "fid") automatica = Array.from(e.fase);
        mostrarAjuste(0, 0);
        aplicado = [0, 0];
        etiquetar();
        mostrarListagem();
        mostrarEscala();
        $("vazio").hidden = true;
        $("conteudo").hidden = false; // antes do gráfico, que mede o espaço
        grafico.mostrar(e.ppm, e.y);
      },
      temCorrecoes: () => tabela !== null && Tabela.temCorrecoes(tabela),
      // A aba voltou à tela.
      mostrada() {
        grafico.redesenhar();
        saida.ajustarAltura();
      },
      // Esc desliga a marcação ou o corte.
      escape() {
        if (modo === "zoom") return;
        mudarModo("zoom");
        avisar("grafico", "");
      },
    };
  },
};

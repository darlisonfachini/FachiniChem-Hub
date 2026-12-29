// Liga a página ao cálculo.
(() => {
  const EXEMPLOS = [
    ["cinamato de etila", "CCOC(=O)/C=C/c1ccccc1"],
    ["cafeína", "Cn1c(=O)c2c(ncn2C)n(C)c1=O"],
    ["mentol", "CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O"],
    ["vanilina", "O=Cc1ccc(O)c(OC)c1"],
  ];
  const PERTO = 14; // px entre o cursor e a linha
  const ARRASTO = 8; // px a partir dos quais é zoom, e não clique
  const MENOR_ZOOM = 1; // ppm
  const ESCALA_DO_PNG = 3;
  const LARGURA_DA_IMAGEM = 1000;
  const ORDEM = { baixa: 0, média: 1, boa: 2 };

  const { por, numero, elemento, campoDeTexto } = Pagina;
  const um = (valor) => numero(valor, 1);

  let molecula = null; // o que Previsao.prever devolveu, com as correções da pessoa
  let faixa = null; // { de, ate } do zoom, ou null para o espectro todo
  let dept = true;
  let apontadas = []; // letras sob o mouse ou o foco
  let fixada = null; // letra escolhida com um clique
  // Vem do Hub. Sem a pasta dele, o botão não aparece.
  const levar = window.AbrirCom?.montar(por("abrir-com"), "Preditor de ¹³C");

  // ---- Destaque e painel ----

  // Acende o sinal no espectro, na molécula e na tabela, e mostra o apoio dele.
  function destacar() {
    const acesas = apontadas.length ? apontadas : fixada ? [fixada] : [];
    for (const alvo of document.querySelectorAll("[data-letras]")) {
      alvo.classList.toggle("aceso", alvo.dataset.letras.split(" ").some((l) => acesas.includes(l)));
    }
    mostrarApoio(molecula.sinais.find((s) => s.letra === acesas[0]));
  }

  function apontar(letras) {
    apontadas = letras;
    destacar();
  }

  function fixar(letra) {
    fixada = letra;
    destacar();
  }

  const menosConfiavel = () => [...molecula.sinais].sort((a, b) =>
    ORDEM[a.confianca] - ORDEM[b.confianca] || b.discorda - a.discorda || b.desvio - a.desvio)[0];

  function mostrarApoio(escolhido) {
    const sinal = escolhido ?? menosConfiavel();
    const { letra, tipo, previsto, faixa: [baixo, alto], confianca, corrigido, parecidos, discorda } = sinal;
    const paragrafo = (texto, classe = "") => elemento("p", { textContent: texto, className: classe });
    por("titulo-apoio").textContent = `Sinal ${letra}: ${tipo}`;
    por("sobre-apoio").textContent = escolhido ? "Em que o valor se apoia" : "Em que o valor se apoia. Este é o sinal menos confiável; aponte outro para ver o dele.";

    const partes = [elemento("p", {}, elemento("b", { textContent: `Previsão: ${um(previsto)} ppm` }), `, faixa ${um(baixo)} a ${um(alto)}.`)];
    if (corrigido) partes.push(paragrafo(`Valor corrigido por você: ${um(sinal.delta)} ppm.`));
    else partes.push(paragrafo(`Confiança ${confianca}.`, `confianca ${confianca}`));
    if (parecidos) {
      const { n, moleculas, mediana, faixa: [p10, p90], raio } = parecidos;
      partes.push(paragrafo(`Na base há ${n} carbonos, de ${moleculas} moléculas, com a mesma vizinhança até ${raio} ligações: de ${um(p10)} a ${um(p90)} ppm, mediana ${um(mediana)}.`));
      const diferenca = mediana - previsto;
      if (discorda) {
        partes.push(paragrafo(`A mediana da base está ${um(Math.abs(diferenca))} ppm ${diferenca > 0 ? "acima" : "abaixo"} da previsão. Confira esse sinal antes de atribuir.`, "cuidado"));
      } else if (raio < 3) partes.push(paragrafo("A semelhança vai só até 2 ligações, então essa comparação pesa pouco.", "dica"));
    } else {
      partes.push(paragrafo("Não há carbonos com a mesma vizinhança até 2 ligações na base. A rede extrapola aqui.", "cuidado"));
    }
    por("evidencia").replaceChildren(...partes);
  }

  // ---- Espectro ----

  const eixoMostrado = () => faixa ?? Espectro.eixo(molecula.sinais);

  function desenhar() {
    const largura = Math.max(240, por("grafico").clientWidth);
    por("grafico").innerHTML = Espectro.svg(molecula.sinais, { dept, ...eixoMostrado(), largura }) + '<div class="selecao" hidden></div>';
    por("ver-tudo").disabled = !faixa;
    destacar();
  }

  function mudarFaixa(nova) {
    faixa = nova;
    desenhar();
  }

  const xNoGrafico = (evento) => {
    const quadro = por("grafico").getBoundingClientRect();
    return Math.min(quadro.width, Math.max(0, evento.clientX - quadro.left));
  };

  // A letra sob o cursor ou, sem ela, a das linhas mais próximas.
  function sinaisEm(evento) {
    const sob = document.elementFromPoint(evento.clientX, evento.clientY)?.closest("#grafico [data-letras]");
    if (sob?.matches(".letra")) return [sob.dataset.letras];
    const x = xNoGrafico(evento);
    const linhas = [...por("grafico").querySelectorAll('.pico[data-traco="c13"]')];
    const perto = Math.min(...linhas.map((l) => Math.abs(l.dataset.x - x)));
    return perto > PERTO ? [] : linhas.filter((l) => Math.abs(l.dataset.x - x) === perto).map((l) => l.dataset.letras);
  }

  function ligarGrafico() {
    const grafico = por("grafico");
    let inicio = null; // x em que o arrasto começou

    grafico.addEventListener("pointerdown", (evento) => {
      if (evento.button !== 0) return;
      inicio = xNoGrafico(evento);
      grafico.setPointerCapture(evento.pointerId);
      evento.preventDefault();
    });
    grafico.addEventListener("pointermove", (evento) => {
      if (inicio === null) {
        apontar(sinaisEm(evento));
        return;
      }
      const [x, selecao] = [xNoGrafico(evento), grafico.querySelector(".selecao")];
      selecao.hidden = Math.abs(x - inicio) <= ARRASTO;
      selecao.style.left = `${Math.min(inicio, x)}px`;
      selecao.style.width = `${Math.abs(x - inicio)}px`;
    });
    grafico.addEventListener("pointerup", (evento) => {
      if (inicio === null) return;
      const [a, b] = [inicio, xNoGrafico(evento)];
      inicio = null;
      grafico.querySelector(".selecao").hidden = true;
      if (Math.abs(b - a) <= ARRASTO) {
        const [letra = null] = sinaisEm(evento);
        fixar(letra === fixada ? null : letra);
        return;
      }
      const { de, ate } = eixoMostrado();
      const [maior, menor] = [a, b].sort((x, y) => x - y).map((x) => de + ((ate - de) * x) / grafico.clientWidth);
      const sobra = Math.max(0, MENOR_ZOOM - (maior - menor)) / 2;
      mudarFaixa({ de: maior + sobra, ate: menor - sobra });
    });
    grafico.addEventListener("pointercancel", () => {
      inicio = null;
      desenhar();
    });
    grafico.addEventListener("pointerleave", () => apontar([]));
    grafico.addEventListener("dblclick", () => mudarFaixa(null));
    grafico.addEventListener("keydown", (evento) => {
      const letra = evento.target.dataset.letras;
      if (!letra || (evento.key !== "Enter" && evento.key !== " ")) return;
      evento.preventDefault();
      fixar(letra === fixada ? null : letra);
    });
    new ResizeObserver(() => molecula && desenhar()).observe(grafico);
  }

  // Mouse, foco e toque na molécula, na tabela e nas letras do espectro. O clique no espectro é do zoom.
  function ligarDestaque() {
    const principal = document.querySelector("main");
    const letraDe = (alvo) => alvo?.closest?.("[data-letras]")?.dataset.letras ?? null;
    principal.addEventListener("pointerover", (evento) => {
      if (!evento.target.closest("#grafico")) apontar(letraDe(evento.target) ? [letraDe(evento.target)] : []);
    });
    principal.addEventListener("pointerleave", () => apontar([]));
    principal.addEventListener("focusin", (evento) => apontar(letraDe(evento.target) ? [letraDe(evento.target)] : []));
    principal.addEventListener("focusout", () => apontar([]));
    principal.addEventListener("click", (evento) => {
      const letra = letraDe(evento.target);
      if (!letra || evento.target.closest("#grafico")) return;
      // Clicar no campo do δ não desfaz a escolha.
      fixar(letra === fixada && !evento.target.matches("input") ? null : letra);
    });
    document.addEventListener("keydown", (evento) => evento.key === "Escape" && fixar(null));
  }

  // ---- Tabela ----

  // Devolve o motivo da recusa ou null.
  function mudarDelta(sinal, texto) {
    const limpo = texto.trim().replace("−", "-").replace(",", ".");
    const valor = Number(limpo);
    if (!/^-?\d+(\.\d+)?$/.test(limpo) || valor < -60 || valor > 300) return "Escreva um δ entre −60 e 300 ppm.";
    // Escrever de volta o valor previsto desfaz a correção.
    const voltou = um(valor) === um(sinal.previsto);
    Object.assign(sinal, { delta: voltou ? sinal.previsto : valor, corrigido: !voltou });
    return null;
  }

  function linha(sinal) {
    const { letra, tipo, nC, faixa: [baixo, alto], confianca, parecidos } = sinal;
    const celulaConfianca = elemento("td", { className: `confianca ${confianca}`, textContent: confianca });
    const campo = campoDeTexto(um(sinal.delta), `δ do sinal ${letra}`, "erro-previstos",
      (texto) => mudarDelta(sinal, texto), () => {
        celulaConfianca.textContent = sinal.corrigido ? "corrigido" : confianca;
        celulaConfianca.className = sinal.corrigido ? "confianca" : `confianca ${confianca}`;
        // O sinal corrigido pode ter saído da região ampliada.
        if (faixa && (sinal.delta > faixa.de || sinal.delta < faixa.ate)) faixa = null;
        desenhar();
        escreverListagem();
      });
    const nova = elemento("tr", {},
      elemento("th", { scope: "row" }, elemento("button", { type: "button", textContent: letra, ariaLabel: `Sinal ${letra}` })),
      elemento("td", { textContent: tipo }),
      elemento("td", {}, campo),
      elemento("td", { textContent: `${um(baixo)} a ${um(alto)}` }),
      celulaConfianca,
      elemento("td", { textContent: nC }),
      elemento("td", { textContent: parecidos ? `${parecidos.n} carbonos, ${um(parecidos.faixa[0])} a ${um(parecidos.faixa[1])}` : "nenhum" }));
    // Em tela estreita cada linha vira um cartão, e o nome da coluna vai junto do valor.
    [...nova.cells].forEach((celula, i) => (celula.dataset.rotulo = document.querySelector("#previstos thead").rows[0].cells[i].textContent));
    nova.dataset.letras = letra;
    return nova;
  }

  // ---- Saídas ----

  function escreverListagem() {
    por("texto").value = Saida.texto(molecula.sinais, por("idioma").value);
    por("aviso-copia").textContent = "";
  }

  const avisar = (texto) => (por("aviso-copia").textContent = texto);

  // A imagem leva o espectro inteiro ou a região ampliada, em largura de papel, não a da tela.
  const imagem = () => Saida.imagem(Espectro.svg(molecula.sinais, { dept, ...eixoMostrado(), largura: LARGURA_DA_IMAGEM }));

  function baixar(conteudo, tipo, nome) {
    const endereco = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const link = elemento("a", { href: endereco, download: nome });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(endereco), 10000);
  }

  // O navegador desenha o SVG em uma tela maior, para a imagem sair nítida no papel.
  function emPng(svg) {
    return new Promise((resolver, recusar) => {
      const desenho = new Image();
      desenho.onload = () => {
        const tela = elemento("canvas", { width: desenho.width * ESCALA_DO_PNG, height: desenho.height * ESCALA_DO_PNG });
        tela.getContext("2d").drawImage(desenho, 0, 0, tela.width, tela.height);
        tela.toBlob((blob) => (blob ? resolver(blob) : recusar(new Error("sem imagem"))), "image/png");
      };
      desenho.onerror = recusar;
      desenho.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    });
  }

  function ligarSaidas() {
    por("idioma").addEventListener("change", escreverListagem);
    por("copiar").addEventListener("click", async () => {
      let copiou = true;
      try {
        await navigator.clipboard.writeText(por("texto").value);
      } catch { // sem permissão para a área de transferência
        por("texto").select();
        copiou = document.execCommand("copy");
      }
      avisar(copiou ? "Copiado." : "O navegador não deixou copiar. Selecione o texto e use Ctrl+C.");
    });
    por("baixar-csv").addEventListener("click", () => baixar(Saida.csv(molecula.sinais), "text/csv", "previsto-13C.csv"));
    por("baixar-svg").addEventListener("click", () => baixar(imagem(), "image/svg+xml", "previsto-13C.svg"));
    por("baixar-png").addEventListener("click", async () => {
      try {
        baixar(await emPng(imagem()), "image/png", "previsto-13C.png");
      } catch {
        avisar("Não consegui criar o PNG. A imagem SVG continua disponível.");
      }
    });
  }

  // ---- Busca ----

  let ultimaBusca = 0;

  function limparAvisos() {
    por("busca").removeAttribute("aria-invalid");
    for (const id of ["achado", "erro-busca", "opcoes-busca"]) por(id).replaceChildren();
  }

  async function buscar() {
    const texto = por("busca").value;
    const busca = ++ultimaBusca;
    limparAvisos();
    if (Busca.precisaDaRede(texto)) por("achado").textContent = "Procurando...";
    try {
      const { formato, nome, fonte, estruturas } = await Busca.buscar(texto);
      if (busca !== ultimaBusca) return;
      const usar = (smiles) => abrir(smiles, formato === "smiles" ? "" : `Li como ${Busca.FORMATOS[formato]}${fonte ? ` "${nome}" (${fonte})` : ""}: ${smiles}`);
      if (estruturas.length === 1) {
        usar(estruturas[0].smiles);
        return;
      }
      por("achado").textContent = `O PubChem tem ${estruturas.length} estruturas para "${nome}". Escolha uma:`;
      Busca.mostrarOpcoes(por("opcoes-busca"), estruturas, usar);
    } catch (erro) {
      if (busca !== ultimaBusca) return;
      if (!(erro instanceof Busca.ErroDeBusca)) console.error(erro);
      recusar(erro instanceof Busca.ErroDeBusca ? erro.message : "Não consegui ler essa molécula.");
    }
  }

  // ---- Molécula ----

  function recusar(motivo) {
    por("achado").textContent = "";
    por("busca").setAttribute("aria-invalid", "true");
    por("erro-busca").textContent = motivo + (molecula ? " A página ainda mostra a molécula anterior." : "");
    return false;
  }

  // `achado` diz de onde veio a estrutura, quando a pessoa não escreveu o SMILES.
  function abrir(smiles, achado = "") {
    ultimaBusca++; // uma busca ainda em andamento não troca esta molécula
    limparAvisos();
    let previsto, desenho;
    try {
      previsto = Previsao.prever(smiles);
      if (previsto.motivo) return recusar(previsto.motivo);
      desenho = Estrutura.svg(previsto.mol, previsto.sinais);
    } catch (erro) {
      console.error(erro);
      return recusar("Não consegui calcular essa molécula.");
    }
    molecula = previsto; // só troca quando tudo o que pode falhar já passou
    for (const sinal of molecula.sinais) sinal.previsto = sinal.delta;
    [faixa, fixada, apontadas] = [null, null, []];
    if (!achado) por("busca").value = smiles.trim();
    por("achado").textContent = achado;
    levar?.(smiles.trim());
    por("estrutura").innerHTML = desenho;
    por("erro-previstos").textContent = "";
    por("linhas-previstos").replaceChildren(...molecula.sinais.map(linha));
    por("avisos").replaceChildren(...molecula.avisos.map((texto) => elemento("p", { className: "cuidado", textContent: texto })));
    desenhar();
    escreverListagem();
    return true;
  }

  // ---- Início ----

  for (const [id, comDept] of [["so-c13", false], ["com-dept", true]]) {
    por(id).addEventListener("click", () => {
      dept = comDept;
      por("so-c13").setAttribute("aria-pressed", String(!dept));
      por("com-dept").setAttribute("aria-pressed", String(dept));
      desenhar();
    });
  }
  por("ver-tudo").addEventListener("click", () => mudarFaixa(null));
  por("form-busca").addEventListener("submit", (evento) => {
    evento.preventDefault();
    buscar();
  });
  Busca.aceitarMol(por("busca"), (aviso) => abrir(por("busca").value) && (por("achado").textContent = `Li o arquivo MOL. ${aviso}`), (erro) => {
    ultimaBusca++;
    limparAvisos();
    recusar(erro.message);
  });
  por("exemplos").append(...EXEMPLOS.map(([nome, smiles]) => {
    const botao = elemento("button", { type: "button", textContent: nome });
    botao.addEventListener("click", () => abrir(smiles));
    return botao;
  }));
  por("erro-medido").textContent = `Na validação, com moléculas que a rede não conhecia, o erro médio foi de ${um(REDE.erro.medio)} ppm e metade dos carbonos errou menos de ${um(REDE.erro.mediano)} ppm.`;

  ligarGrafico();
  ligarDestaque();
  ligarSaidas();
  abrir(EXEMPLOS[0][1]);
  const recebida = window.AbrirCom?.recebido();
  if (recebida) abrir(recebida);
})();

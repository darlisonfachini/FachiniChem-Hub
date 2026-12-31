// Lê os campos, chama o cálculo e mostra o resultado. Tudo é refeito a cada mudança, sem botão de calcular.
(() => {
  const pegar = id => document.getElementById(id);
  const svg = pegar("diagrama");
  let atual; // o que está desenhado agora
  let desenho;

  const fixo = (numero, casas) => {
    const texto = numero.toFixed(casas);
    // Sem isto, um valor minúsculo e negativo sairia como "−0,0000".
    return (Number(texto) === 0 ? texto.replace("-", "") : texto).replace(".", ",").replace("-", "−");
  };
  const textoDaAtividade = () => pegar("atividade").selectedOptions[0].textContent;
  const nomeDoMetal = () => Dados.metais[atual.metal].nome;

  function refazer() {
    const metal = pegar("metal").value;
    const familia = pegar("familia").value;
    const atividade = Number(pegar("atividade").value);
    const especies = Calculo.especiesDe(metal, familia);
    const limites = Calculo.limites(metal);
    const regioes = Calculo.regioes(especies, atividade, limites);
    const fronteiras = Calculo.fronteirasVisiveis(regioes, atividade)
      .sort((x, y) => x.inicio.pH - y.inicio.pH || x.inicio.E - y.inicio.E);
    atual = { metal, familia, atividade, especies, limites, regioes, fronteiras };

    pegar("campo-familia").hidden = metal !== "Fe";
    const { nota } = Dados.metais[metal];
    pegar("aviso-dados").hidden = !nota;
    pegar("aviso-dados").textContent = nota || "";
    listarFronteiras();
    desenhar();
  }

  function desenhar() {
    const { metal, familia, regioes, fronteiras, limites } = atual;
    const solidos = metal === "Fe" ? (familia === "oxidos" ? ", óxidos" : ", hidróxidos") : "";
    const porClasse = pegar("modo").value === "classes";
    desenho = Grafico.desenhar(svg, {
      regioes, fronteiras, limites, porClasse,
      titulo: `${nomeDoMetal()}${solidos} · atividade ${textoDaAtividade()} · 25 °C`
    });
    pegar("descricao").textContent = (porClasse
      ? "Riscas: corrosão. Pontos: passivação. Liso: imunidade. "
      : `Regiões: ${regioes.map(({ especie }) => especie.formula).join(", ")}. `)
      + "As linhas tracejadas limitam a faixa em que a água é estável.";
    mostrarPonto();
  }

  function lerCampo(id, limites, casas) {
    const campo = pegar(id);
    const aviso = pegar(`aviso-${id}`);
    const valor = Numeros.ler(campo.value);
    const valido = Calculo.dentro(valor, limites);
    const faixa = `de ${fixo(limites[0], casas)} a ${fixo(limites[1], casas)}${id === "E" ? " V" : ""}`;
    let texto = "";
    if (campo.value.trim() === "") texto = `Preencha com um valor ${faixa}.`;
    else if (valor === null) texto = `Isto não é um número. Use um valor ${faixa}.`;
    else if (!valido) texto = `Fora do diagrama. Use um valor ${faixa}.`;
    else if (/^[^.,]*\.\d{3}$/.test(campo.value.trim())) texto = `Lido como ${fixo(valor, 3)}: o ponto vale como vírgula.`;
    aviso.textContent = texto;
    aviso.classList.toggle("ruim", !valido);
    campo.setAttribute("aria-invalid", String(!valido));
    return valido ? valor : null;
  }

  function mostrarPonto() {
    const pH = lerCampo("pH", atual.limites.pH, 0);
    const E = lerCampo("E", atual.limites.E, 1);
    if (pH === null || E === null) {
      pegar("resultado").textContent = "";
      pegar("detalhe").textContent = "Corrija o ponto para ver a espécie estável.";
      desenho.esconderPonto();
      return;
    }
    const { empatadas } = Calculo.estavel(atual.especies, pH, E, atual.atividade);
    const classes = [...new Set(empatadas.map(item => Grafico.NOMES_CLASSE[Calculo.classe(item)]))];
    pegar("resultado").textContent = empatadas.map(item => item.formula).join(" e ");
    pegar("detalhe").textContent = (empatadas.length > 1 ? "O ponto está sobre uma fronteira. " : "")
      + `${classes.join(" e ").replace(/ e (.)/g, (_, letra) => ` e ${letra.toLowerCase()}`)}. ${textoDaAgua(pH, E)}`;
    desenho.moverPonto(pH, E, empatadas);
  }

  function textoDaAgua(pH, E) {
    return {
      estavel: "A água é estável neste ponto.",
      oxida: "A água não é estável neste ponto: ela pode se oxidar e liberar O₂.",
      reduz: "A água não é estável neste ponto: ela pode se reduzir e liberar H₂."
    }[Calculo.situacaoDaAgua(pH, E)];
  }

  function textoDaEquacao({ vertical, pH, a, b }) {
    if (vertical) return `pH = ${fixo(pH, 3)}`;
    if (Math.abs(b) < 1e-9) return `E = ${fixo(a, 4)}`;
    return `E = ${fixo(a, 4)} ${b > 0 ? "−" : "+"} ${fixo(Math.abs(b), 4)} pH`;
  }

  function textoDoTrecho({ linha, inicio, fim }) {
    return linha.vertical
      ? `E de ${fixo(inicio.E, 2)} a ${fixo(fim.E, 2)} V`
      : `pH de ${fixo(inicio.pH, 2)} a ${fixo(fim.pH, 2)}`;
  }

  function listarFronteiras() {
    pegar("fronteiras").replaceChildren(...atual.fronteiras.map(item => {
      const linha = document.createElement("tr");
      const textos = [
        `${item.uma.formula} / ${item.outra.formula}`,
        textoDaEquacao(item.linha),
        textoDoTrecho(item),
        Calculo.textoReacao(Calculo.reacao(item.uma, item.outra))
      ];
      linha.append(...textos.map(texto => {
        const celula = document.createElement("td");
        celula.textContent = texto;
        return celula;
      }));
      return linha;
    }));
  }

  function moverComMouse(evento) {
    const caixa = svg.getBoundingClientRect();
    const { escala } = desenho;
    const preso = (valor, [menor, maior]) => Math.min(maior, Math.max(menor, valor));
    const pH = preso(escala.pH(evento.clientX - caixa.left), atual.limites.pH);
    const E = preso(escala.E(evento.clientY - caixa.top), atual.limites.E);
    // Os campos recebem o valor arredondado, e a conta usa o que está nos campos: os dois nunca divergem.
    pegar("pH").value = fixo(pH, 2);
    pegar("E").value = fixo(E, 3);
    mostrarPonto();
  }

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

  function nomeDoArquivo(final) {
    const { metal, familia, atividade } = atual;
    return ["pourbaix", metal, metal === "Fe" ? familia : "", `a${atividade}`].filter(Boolean).join("-") + final;
  }

  function baixarDiagrama() {
    const copia = svg.cloneNode(true);
    copia.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copia.removeAttribute("aria-labelledby");
    const nota = document.createElementNS("http://www.w3.org/2000/svg", "desc");
    nota.textContent = "Diagrama de Pourbaix, FachiniChem Hub. Dados: NBS Tables of Chemical Thermodynamic Properties, NIST, com as trocas descritas na página.";
    copia.prepend(nota);
    baixar(nomeDoArquivo(".svg"), "image/svg+xml", new XMLSerializer().serializeToString(copia));
  }

  function baixarFronteiras() {
    const numero = valor => String(Number(valor.toPrecision(10))).replace(".", ",");
    const cabecalho = ["Espécie 1", "Espécie 2", "E em pH 0 (V)", "Inclinação (V por pH)", "pH da vertical",
      "pH inicial", "E inicial (V)", "pH final", "E final (V)", "Reação", "Metal", "Atividade"];
    const linhas = atual.fronteiras.map(({ uma, outra, linha, inicio, fim }) => [
      uma.formula, outra.formula,
      linha.vertical ? "" : numero(linha.a),
      linha.vertical ? "" : numero(-linha.b),
      linha.vertical ? numero(linha.pH) : "",
      ...[inicio.pH, inicio.E, fim.pH, fim.E].map(numero),
      Calculo.textoReacao(Calculo.reacao(uma, outra)),
      atual.metal, numero(atual.atividade)
    ]);
    baixar(nomeDoArquivo(".csv"), "text/csv", "\uFEFF" + [cabecalho, ...linhas].map(linha => linha.join(";")).join("\r\n") + "\r\n");
  }

  const nomes = Object.entries(Dados.metais).sort((um, outro) => um[1].nome.localeCompare(outro[1].nome, "pt"));
  pegar("metal").append(...nomes.map(([simbolo, { nome }]) => new Option(`${nome} (${simbolo})`, simbolo)));
  pegar("metal").value = "Fe";

  pegar("dados").addEventListener("submit", evento => evento.preventDefault());
  ["metal", "familia", "atividade"].forEach(id => pegar(id).addEventListener("change", refazer));
  pegar("modo").addEventListener("change", desenhar);
  ["pH", "E"].forEach(id => pegar(id).addEventListener("input", mostrarPonto));
  svg.addEventListener("click", moverComMouse);
  // Arrastar só com o mouse: no toque, o mesmo gesto rola a página.
  svg.addEventListener("pointermove", evento => {
    if (evento.pointerType === "mouse" && evento.buttons === 1) moverComMouse(evento);
  });
  pegar("baixar-svg").addEventListener("click", baixarDiagrama);
  pegar("baixar-csv").addEventListener("click", baixarFronteiras);

  refazer();
  let larguraAnterior = pegar("moldura").clientWidth;
  new ResizeObserver(() => {
    const largura = pegar("moldura").clientWidth;
    if (largura === larguraAnterior) return;
    larguraAnterior = largura;
    desenhar();
  }).observe(pegar("moldura"));
  // Os nomes são medidos com a letra do site, que pode chegar depois do primeiro desenho.
  document.fonts.ready.then(desenhar);
})();

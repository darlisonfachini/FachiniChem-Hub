// Aba Molécula: do nome, do SMILES ou de outro formato à estrutura com letras e à tabela de sinais previstos.
const AbaMolecula = (() => {
  const { por, numero, curto, elemento, campoDeTexto } = Pagina;
  const EXEMPLOS = [
    ["cinamato de etila", "CCOC(=O)/C=C/c1ccccc1"],
    ["acetato de etila", "CCOC(C)=O"],
    ["p-nitrotolueno", "Cc1ccc(cc1)[N+](=O)[O-]"],
    ["estireno", "C=Cc1ccccc1"],
  ];
  const PERTO = 14; // px entre o cursor e o sinal

  // aoMudar(nova): recalcula o espectro; `nova` diz se a molécula é outra.
  // aoEditar(sistema): leva os sinais para a outra aba. campo(): o campo escolhido, em MHz.
  function criar({ aoMudar, aoEditar, campo }) {
    let molecula = null;
    // Vem do Hub. Sem a pasta dele, o botão não aparece.
    const levar = window.AbrirCom?.montar(por("abrir-com"), "Simulador de ¹H");

    const opcoes = () => ({ trocaveis: !por("esconder").checked });
    const sistema = () => molecula.sistema(opcoes());
    const listagem = () => molecula.listagem(campo(), opcoes());

    // ---- Tabela ----

    // Um J por vizinho. O mesmo J aparece na linha dos dois sinais, então mudar um muda o outro.
    function celulaDeJ(i) {
      const { sinais } = molecula;
      const partes = molecula.acoplados(i).map(({ com, hz, incerto }) => {
        const letra = sinais[com].letra;
        if (hz === null) return elemento("span", { className: "tipicos", textContent: com === i ? "típicos entre si" : `típicos (${letra})` });
        const par = [i, com].sort((a, b) => a - b).join("-");
        const campoJ = campoDeTexto(Number.isInteger(hz) ? numero(hz, 1) : curto(hz), `J entre ${sinais[i].letra} e ${letra}, em Hz`, "erro-previstos",
          (texto) => molecula.mudarJ(i, com, texto), () => {
            for (const outro of document.querySelectorAll(`#previstos [data-par="${par}"]`)) {
              if (outro !== campoJ) outro.value = campoJ.value;
              outro.removeAttribute("aria-invalid");
              outro.parentElement.querySelector(".incerto")?.remove();
            }
            mudou();
          });
        campoJ.dataset.par = par;
        const grupo = elemento("span", { className: "um-j" }, campoJ, ` (${letra})`);
        if (incerto) grupo.append(elemento("small", { className: "incerto", textContent: "incerto" }));
        return grupo;
      });
      return elemento("td", { className: "celula-j" }, ...(partes.length ? partes : ["–"]));
    }

    function linha(sinal, i) {
      const { letra, tipo, n, faixa, confianca, exemplos } = sinal;
      const celulaConfianca = elemento("td", { className: `confianca ${confianca}`, textContent: confianca, title: `Baseado em ${exemplos} ${exemplos === 1 ? "exemplo" : "exemplos"} da base` });
      const delta = campoDeTexto(numero(sinal.delta, 2), `δ do sinal ${letra}`, "erro-previstos",
        (texto) => molecula.mudarDelta(i, texto), () => {
          celulaConfianca.textContent = "corrigido";
          celulaConfianca.className = "confianca";
          mudou();
        });
      const nova = elemento("tr", {},
        elemento("th", { scope: "row", className: "nome-sinal", textContent: letra }),
        elemento("td", { textContent: tipo }),
        elemento("td", {}, delta),
        elemento("td", { className: "sem-quebra", textContent: `${numero(faixa[0], 2)} a ${numero(faixa[1], 2)}` }),
        celulaConfianca,
        elemento("td", { className: "forma" }),
        celulaDeJ(i),
        elemento("td", { textContent: n }));
      nova.dataset.letras = letra;
      nova.addEventListener("pointerenter", () => destacar([letra]));
      nova.addEventListener("pointerleave", () => destacar([]));
      nova.addEventListener("focusin", () => destacar([letra]));
      nova.addEventListener("focusout", () => destacar([]));
      return nova;
    }

    // A forma depende dos δ, dos J e do campo.
    function atualizarFormas() {
      document.querySelectorAll("#previstos .forma").forEach((celula, i) => (celula.textContent = molecula.forma(i, campo()).mult));
    }

    function mudou() {
      atualizarFormas();
      aoMudar(false);
    }

    // ---- Destaque ----

    // Acende as letras no espectro, na estrutura e na tabela.
    function destacar(letras) {
      for (const alvo of document.querySelectorAll("[data-letras]")) {
        alvo.classList.toggle("aceso", alvo.dataset.letras.split(" ").some((l) => letras.includes(l)));
      }
    }

    // Chamada com o ppm sob o cursor no espectro.
    function apontar(ppm, ppmPorPixel) {
      if (!molecula) return;
      if (ppm === null) {
        destacar([]);
        return;
      }
      const visiveis = molecula.sinais.filter((s) => !(s.trocavel && por("esconder").checked));
      const perto = Math.min(...visiveis.map((s) => Math.abs(s.delta - ppm)));
      destacar(perto > PERTO * ppmPorPixel ? [] : visiveis.filter((s) => Math.abs(s.delta - ppm) < perto + 1e-9).map((s) => s.letra));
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
      const previsto = Previsao.prever(smiles);
      if (previsto.motivo) return recusar(previsto.motivo);
      molecula = Molecula.criar(previsto);
      if (!achado) por("busca").value = smiles.trim();
      por("achado").textContent = achado;
      levar?.(smiles.trim());
      // Só dá para esconder se sobrar outro sinal.
      const podeEsconder = molecula.sinais.some((s) => s.trocavel) && molecula.sinais.some((s) => !s.trocavel);
      por("rotulo-esconder").hidden = !podeEsconder;
      if (!podeEsconder) por("esconder").checked = false;
      por("estrutura").innerHTML = Estrutura.svg(molecula.mol, molecula.sinais);
      por("erro-previstos").textContent = "";
      por("linhas-previstos").replaceChildren(...molecula.sinais.map(linha));
      por("avisos-molecula").replaceChildren(...molecula.avisos.map((texto) => elemento("p", { textContent: texto })));
      if (levar && document.querySelector("#previstos .incerto")) {
        por("avisos-molecula").append(elemento("p", { textContent: "Para um J incerto, abra a molécula na Calculadora de ³J pelo botão “Abrir com” e digite aqui o valor que ela der." }));
      }
      atualizarFormas();
      aoMudar(true);
      return true;
    }

    por("form-busca").addEventListener("submit", (evento) => {
      evento.preventDefault();
      buscar();
    });
    Busca.aceitarMol(por("busca"), (aviso) => abrir(por("busca").value) && (por("achado").textContent = `Li o arquivo MOL. ${aviso}`), (erro) => recusar(erro.message));
    por("esconder").addEventListener("change", () => aoMudar(false));
    por("editar").addEventListener("click", () => aoEditar(sistema()));
    por("exemplos-molecula").append(...EXEMPLOS.map(([nome, smiles]) => {
      const botao = elemento("button", { type: "button", textContent: nome });
      botao.addEventListener("click", () => abrir(smiles));
      return botao;
    }));

    return { abrir, sistema, listagem, apontar, atualizarFormas, temMolecula: () => molecula !== null, molecula: () => molecula };
  }

  return { criar, EXEMPLOS };
})();

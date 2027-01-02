// A molécula: inserida (por nome, SMILES, desenho ou XYZ) ou de um exemplo pronto.
// Nome, SMILES e desenho são três caminhos para a mesma molécula: o que entra por um aparece nos outros.
const Entrada = (() => {
  const pegar = id => document.getElementById(id);
  const PASTA = "js/bibliotecas/";
  const ARQUIVO_MAXIMO = 1e6; // bytes de um .xyz
  const EM_PARES = "A conta supõe todos os elétrons em pares: não vale para radicais e outras moléculas com elétrons desemparelhados.";
  const ORIGENS = {
    campo: `Geometria aproximada, por campo de força (MMFF94). As energias mudam um pouco com outra geometria. ${EM_PARES}`,
    "sem-campo": `Geometria grosseira: o campo de força não conhece algum átomo desta molécula, e a forma 3D não foi refinada. Use os valores só como indicação, ou traga as coordenadas XYZ de outro programa. ${EM_PARES}`,
    dados: "Distância experimental, da base CCCBDB do NIST (calculada da constante rotacional)."
  };

  let aoMudar = () => {};
  let atual = null; // { smiles, nome, fonte, texto }: a molécula inserida; "texto" é o que estava no campo Nome
  let editor = null;
  let busca = 0; // muda a cada pesquisa: uma resposta atrasada é ignorada

  const marcado = nome => document.querySelector(`input[name="${nome}"]:checked`).value;
  const modo = () => marcado("origem") === "exemplo" ? "exemplo" : marcado("caminho");

  // As bibliotecas grandes só são lidas quando fazem falta, para a página abrir rápido.
  const carregadas = new Map();
  function carregar(arquivo) {
    if (!carregadas.has(arquivo)) {
      carregadas.set(arquivo, new Promise((certo, errado) => {
        const script = document.createElement("script");
        // Na versão de um arquivo só, a biblioteca já está na página, como texto.
        const embutido = document.querySelector(`script[data-arquivo="${arquivo}"]`);
        if (embutido) {
          script.textContent = embutido.textContent;
          document.head.append(script);
          embutido.remove();
          certo();
          return;
        }
        script.src = PASTA + arquivo;
        script.onload = certo;
        script.onerror = () => {
          carregadas.delete(arquivo);
          errado(new Error("Não foi possível abrir uma biblioteca da página. Recarregue e tente de novo."));
        };
        document.head.append(script);
      }));
    }
    return carregadas.get(arquivo);
  }
  async function carregarQuimica() {
    await carregar("openchemlib.js");
    await carregar("openchemlib-dados.js");
  }

  // --- A molécula inserida ---

  function guardar(molecula, avisar = true) {
    atual = molecula;
    mostrarPrevia();
    if (avisar) aoMudar();
  }

  function mostrarPrevia() {
    const quadro = pegar("previa");
    quadro.hidden = true;
    pegar("previa-erro").textContent = "";
    if (!atual || !["nome", "smiles", "desenho"].includes(modo())) return;
    try {
      const { molecula, atomos, carga } = Geometria.lerSmiles(atual.smiles);
      const svg = OCL.Molecule.fromSmiles(atual.smiles).toSVG(260, 170, "previa", { autoCrop: true, autoCropMargin: 10, suppressChiralText: true, suppressESR: true });
      pegar("previa-desenho").src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      pegar("previa-desenho").hidden = modo() === "desenho";
      pegar("previa-nome").textContent = atual.nome || "Molécula lida";
      pegar("previa-formula").textContent = `${Calculo.formula(atomos, carga)}, ${molecula.getAllAtoms()} átomos contando os H`;
      pegar("previa-smiles").textContent = `SMILES: ${atual.smiles}`;
      pegar("previa-fonte").textContent = atual.fonte ? `Estrutura do ${atual.fonte}. Confira se é a que você quer.` : "";
      quadro.hidden = false;
    } catch (erro) {
      pegar("previa-erro").textContent = erro.message;
    }
  }

  // --- Nome ---

  // "avisar" falso: a busca faz parte de uma conta que já começou, e a molécula que chega não a cancela.
  async function pesquisar(avisar = true) {
    const texto = pegar("nome").value;
    const minha = ++busca;
    pegar("opcoes").replaceChildren();
    pegar("previa-erro").textContent = "";
    pegar("pesquisar").disabled = true;
    pegar("busca-estado").textContent = texto.trim() ? "Procurando…" : "";
    try {
      await carregarQuimica();
      const { nome, fonte, estruturas, aviso } = await Busca.buscar(texto);
      if (minha !== busca) return false;
      const usar = smiles => guardar({ smiles, nome: fonte ? nome : "", fonte, texto });
      pegar("busca-estado").textContent = aviso;
      if (estruturas.length === 1) {
        guardar({ smiles: estruturas[0].smiles, nome: fonte ? nome : "", fonte, texto }, avisar);
        return true;
      }
      pegar("busca-estado").textContent = "Há mais de uma estrutura com esse nome. Escolha uma:";
      Busca.mostrarOpcoes(pegar("opcoes"), estruturas, smiles => {
        pegar("busca-estado").textContent = "";
        usar(smiles);
      });
      return false;
    } catch (erro) {
      if (minha !== busca) return false;
      pegar("busca-estado").textContent = "";
      pegar("previa-erro").textContent = erro.message;
      return false;
    } finally {
      if (minha === busca) pegar("pesquisar").disabled = false;
    }
  }

  function esquecerBusca() {
    busca += 1;
    pegar("pesquisar").disabled = false;
    pegar("busca-estado").textContent = "";
    pegar("opcoes").replaceChildren();
  }

  // --- SMILES ---

  let leitura = 0;
  async function lerCampoSmiles() {
    const minha = ++leitura;
    const smiles = pegar("smiles").value.trim();
    await carregarQuimica();
    if (minha !== leitura) return;
    guardar(smiles ? { smiles, nome: "", fonte: "" } : null);
  }

  // --- Desenho ---

  async function abrirEditor() {
    await carregarQuimica();
    if (modo() !== "desenho") return;
    if (!editor) {
      editor = new OCL.CanvasEditor(pegar("editor"), { initialMode: "molecule" });
      editor.setOnChangeListener(evento => {
        if (evento.type === "molecule" && evento.isUserEvent) lerDesenho();
      });
    }
    // O desenho acompanha o que entrou pelos outros dois caminhos.
    const noEditor = editor.getMolecule();
    const jaEsta = atual && noEditor.getAllAtoms() && noEditor.toIsomericSmiles() === atual.smiles;
    if (atual && !jaEsta && Busca.ehSmiles(atual.smiles)) editor.setMolecule(OCL.Molecule.fromSmiles(atual.smiles));
    if (!atual) editor.clearAll();
  }

  function lerDesenho() {
    const molecula = editor.getMolecule();
    guardar(molecula.getAllAtoms() ? { smiles: molecula.toIsomericSmiles(), nome: "", fonte: "" } : null);
  }

  // --- XYZ ---

  function lerXyz() {
    const atomos = Geometria.lerXyz(pegar("xyz").value);
    const carga = Numeros.ler(pegar("carga").value);
    if (carga === null) throw new Error("Escreva a carga total da molécula: 0 para uma molécula neutra, 1 ou −1 para um íon.");
    return { atomos, carga };
  }

  // --- O que a tela usa ---

  const semMolecula = () => new Error({
    nome: "Escreva o nome da molécula e clique em Procurar.",
    smiles: "Escreva um SMILES, como CCO para o etanol.",
    desenho: "Desenhe a molécula no quadro."
  }[modo()]);

  const exemplo = () => Dados.exemplos.find(({ id }) => id === pegar("exemplo").value);

  // Só a composição, para estimar o tempo sem montar a molécula em 3D. null se ainda não há molécula.
  function composicao() {
    const caminho = modo();
    if (caminho === "exemplo") return { atomos: exemplo().atomos, carga: 0 };
    if (caminho === "xyz") return pegar("xyz").value.trim() ? lerXyz() : null;
    return atual ? Geometria.lerSmiles(atual.smiles) : null;
  }

  // Devolve { atomos, carga, nome, origem, smiles, solto, grosseira }.
  async function ler(seguir) {
    const caminho = modo();
    if (caminho === "exemplo") {
      const { atomos, nome, fonte } = exemplo();
      return { atomos, carga: 0, nome, origem: `Geometria experimental, da base CCCBDB do NIST (referência original: ${fonte}).` };
    }
    if (caminho === "xyz") {
      const { atomos, carga } = lerXyz();
      const solto = Calculo.temAtomoSolto(atomos);
      const aviso = solto ? " Atenção: há átomo a mais de 3 Å de todos os outros. Confira se as coordenadas estão em ångström." : "";
      return { atomos, carga, nome: "XYZ", solto, origem: `Geometria informada em XYZ, usada como veio. A conta não a corrige, e uma geometria ruim dá um resultado ruim. ${EM_PARES}${aviso}` };
    }
    // Quem escreve o nome e vai direto ao Calcular não precisa clicar em Procurar antes.
    if (caminho === "nome" && pegar("nome").value.trim() && (!atual || (atual.texto !== undefined && atual.texto !== pegar("nome").value))) {
      if (!await pesquisar(false)) throw new Error(pegar("previa-erro").textContent || (pegar("opcoes").childElementCount ? "Escolha uma das estruturas encontradas." : "A busca foi interrompida."));
    }
    if (!atual) throw semMolecula();
    await carregarQuimica();
    const { smiles, nome } = atual;
    const { atomos, carga, modo: feita } = await Geometria.deSmiles(smiles, seguir);
    return { atomos, carga, smiles, nome: nome || smiles, origem: ORIGENS[feita], grosseira: feita === "sem-campo" };
  }

  function mostrarCaminho() {
    const inserir = marcado("origem") === "inserir";
    const caminho = modo();
    pegar("inserir").hidden = !inserir;
    pegar("prontos").hidden = inserir;
    document.querySelectorAll("[data-caminho]").forEach(item => { item.hidden = item.dataset.caminho !== caminho; });
  }

  function trocarCaminho() {
    esquecerBusca();
    mostrarCaminho();
    // Cada campo mostra a molécula atual, se ela veio de outro caminho.
    if (modo() === "smiles" && atual) pegar("smiles").value = atual.smiles;
    if (modo() === "nome" && (!atual || atual.texto === undefined)) pegar("nome").value = "";
    if (atual) mostrarPrevia();
    else {
      pegar("previa").hidden = true;
      pegar("previa-erro").textContent = "";
    }
    if (modo() === "desenho") abrirEditor().catch(erro => { pegar("previa-erro").textContent = erro.message; });
    aoMudar();
  }

  function iniciar(avisar) {
    aoMudar = avisar;
    pegar("exemplo").append(...Dados.exemplos.map(({ id, nome }) => new Option(nome, id)));
    document.querySelectorAll('input[name="origem"], input[name="caminho"]').forEach(item => item.addEventListener("change", trocarCaminho));
    pegar("exemplo").addEventListener("change", () => aoMudar());
    pegar("nome").addEventListener("input", () => {
      esquecerBusca();
      pegar("previa-erro").textContent = "";
      // Ainda é a molécula antiga com um nome novo ao lado: some até a próxima busca.
      guardar(null);
    });
    pegar("nome").addEventListener("keydown", evento => {
      if (evento.key !== "Enter") return;
      evento.preventDefault(); // Enter no nome procura; não começa a conta
      if (!pegar("pesquisar").disabled) pesquisar();
    });
    pegar("pesquisar").addEventListener("click", () => pesquisar());
    pegar("smiles").addEventListener("input", () => lerCampoSmiles().catch(erro => { pegar("previa-erro").textContent = erro.message; }));
    for (const campo of [pegar("nome"), pegar("smiles")]) {
      campo.addEventListener("focus", () => carregarQuimica().catch(() => {}), { once: true });
    }
    Busca.aceitarMol(pegar("nome"), aviso => {
      const smiles = pegar("nome").value;
      guardar({ smiles, nome: "", fonte: "", texto: smiles });
      pegar("busca-estado").textContent = aviso;
    }, erro => { pegar("previa-erro").textContent = erro.message; });
    pegar("limpar").addEventListener("click", () => {
      if (editor) editor.clearAll();
      guardar(null);
    });
    pegar("xyz").addEventListener("input", () => aoMudar());
    pegar("carga").addEventListener("input", () => aoMudar());
    pegar("arquivo").addEventListener("change", async ({ target }) => {
      const [arquivo] = target.files;
      if (!arquivo) return;
      const grande = arquivo.size > ARQUIVO_MAXIMO;
      pegar("xyz").value = grande ? "" : await arquivo.text();
      target.value = ""; // escolher o mesmo arquivo de novo também conta
      aoMudar(grande ? "O arquivo é grande demais para uma molécula." : "");
    });
    mostrarCaminho();
  }

  // Uma molécula que veio de outra ferramenta, pelo botão "Abrir com".
  async function receber(smiles) {
    document.querySelector('input[name="caminho"][value="smiles"]').checked = true;
    document.querySelector('input[name="origem"][value="inserir"]').checked = true;
    mostrarCaminho();
    pegar("smiles").value = smiles;
    await lerCampoSmiles();
  }

  return { iniciar, ler, composicao, carregar, receber };
})();

// Lê os campos, chama a conta e mostra o resultado. A conta é demorada: só começa no botão.
(() => {
  const pegar = id => document.getElementById(id);
  const escolhida = nome => document.querySelector(`input[name="${nome}"]:checked`).value;
  const NOMES_METODO = { hf: "Hartree-Fock", b3lyp: "B3LYP" };
  const UM_MINUTO = 60;
  const CHAVE_VELOCIDADE = "orbitais-velocidade";

  let occAberto = false;
  let rodada = 0; // muda a cada conta ou cancelamento: uma resposta atrasada é ignorada
  let relogio = null;
  let atual = null; // { atomos, carga, xyz, resposta, metodo, base, rapido, origem, smiles }
  let desenhando = false; // o trabalhador está calculando a grade de um orbital
  let vista; // indefinida até o primeiro uso; null se o navegador não tem WebGL
  let levar = null; // leva a molécula para outra ferramenta do Hub, se ele está ao lado
  // Fator que ajusta a estimativa à velocidade deste computador. Fica guardado de uma visita para a outra.
  let velocidade = lerVelocidade();

  function lerVelocidade() {
    try {
      const guardada = Number(localStorage.getItem(CHAVE_VELOCIDADE));
      return guardada >= 0.1 && guardada <= 10 ? guardada : 1;
    } catch {
      return 1;
    }
  }

  const fixo = (numero, casas) => {
    const texto = numero.toFixed(casas);
    return (Number(texto) === 0 ? texto.replace("-", "") : texto).replace(".", ",").replace("-", "−");
  };
  // Espaço que não quebra: a unidade fica junto do número.
  const emEV = hartree => `${fixo(Calculo.paraEV(hartree), 2)}\u00a0eV`;
  const elemento = (nome, texto) => {
    const item = document.createElement(nome);
    item.textContent = texto;
    return item;
  };

  const opcoesDaConta = () => ({ metodo: escolhida("metodo"), base: escolhida("base"), rapido: pegar("rapido").checked });
  const estimar = (atomos, { metodo, base, rapido }) => velocidade * Calculo.estimarSegundos(atomos, metodo, base, rapido);

  // --- Tempo estimado ---

  const MAIS_LEVE = { metodo: "hf", base: "sto-3g", rapido: true };

  function mostrarEstimativa() {
    const conta = opcoesDaConta();
    let texto = "";
    let demorado = false;
    let alivio = "";
    try {
      const molecula = Entrada.composicao();
      if (molecula) {
        const { atomos, carga } = molecula;
        Calculo.conferirComposicao(atomos, carga);
        const cabe = base => {
          try { Calculo.conferirBase(atomos, base); return true; } catch { return false; }
        };
        const jaLeve = Object.keys(MAIS_LEVE).every(nome => conta[nome] === MAIS_LEVE[nome]);
        const leve = textoDoTempo(estimar(atomos, MAIS_LEVE));
        if (!cabe(conta.base)) {
          try { Calculo.conferirBase(atomos, conta.base); } catch (erro) { texto = erro.message; }
          demorado = true;
        } else {
          const segundos = estimar(atomos, conta);
          demorado = segundos > UM_MINUTO;
          texto = `${Calculo.formula(atomos, carga)}, ${Calculo.contarFuncoes(atomos, conta.base)} funções de base. Tempo estimado: ${textoDoTempo(segundos)}.`;
        }
        if (demorado && !jaLeve && cabe("sto-3g")) alivio = `Usar a opção mais rápida: HF/STO-3G, ${leve}`;
      }
    } catch (erro) {
      // Nos outros caminhos, o erro já aparece na leitura da molécula.
      texto = pegar("xyz").offsetParent ? erro.message : "";
    }
    pegar("estimativa").textContent = texto;
    pegar("estimativa").classList.toggle("demorado", demorado);
    pegar("aliviar").hidden = !alivio;
    pegar("aliviar").textContent = alivio;
  }

  function aliviar() {
    for (const nome of ["metodo", "base"]) document.querySelector(`input[name="${nome}"][value="${MAIS_LEVE[nome]}"]`).checked = true;
    pegar("rapido").checked = true;
    mudou();
    pegar("calcular").focus();
  }

  function textoDoTempo(segundos) {
    if (segundos < 2) return "poucos segundos";
    if (segundos < UM_MINUTO) return `cerca de ${Math.max(5, 5 * Math.round(segundos / 5))} s`;
    const minutos = Math.round(segundos / 60);
    return minutos === 1 ? "cerca de 1 minuto" : `cerca de ${minutos} minutos`;
  }

  // --- Conta ---

  async function calcular() {
    // A conta nova não espera o desenho antigo terminar.
    if (desenhando) cancelar();
    apagarResultado();
    pegar("erro").textContent = "";
    pegar("recado").textContent = "";
    const minha = ++rodada;
    const vale = () => minha === rodada;
    ocupar("Preparando a molécula");
    try {
      // Dá tempo de a página mostrar o aviso antes do trabalho que a trava.
      await new Promise(certo => setTimeout(certo, 30));
      const conta = opcoesDaConta();
      const molecula = await Entrada.ler(vale);
      if (!vale()) return;
      const { atomos, carga, nome } = molecula;
      Calculo.conferir(atomos, carga);
      Calculo.conferirBase(atomos, conta.base);
      if (!occAberto) {
        ocupar("Abrindo a biblioteca de cálculo");
        await Entrada.carregar("occ-dados.js");
        if (!vale()) return;
        await Occ.iniciar(OccDados);
        if (!vale()) return;
        occAberto = true;
      }
      ocupar(`Calculando ${Calculo.formula(atomos, carga)}`);
      const xyz = Geometria.escreverXyz(atomos, `${nome.replace(/\s+/g, " ")} - FachiniChem Hub`);
      const precisao = Calculo.PRECISAO[conta.rapido ? "rapido" : "normal"];
      const resposta = await Occ.calcular({ xyz, carga, metodo: conta.metodo, base: conta.base, precisao }, acompanhar(precisao, vale));
      if (!vale()) return;
      if (!Number.isFinite(resposta.energia)) throw new Error("A conta não chegou a uma energia. Não há resultado para mostrar.");
      ajustarVelocidade(resposta.segundos, Calculo.estimarSegundos(atomos, conta.metodo, conta.base, conta.rapido));
      atual = { ...molecula, ...conta, xyz, resposta };
      desocupar();
      mostrarResultado();
    } catch (erro) {
      if (!vale()) return;
      desocupar();
      pegar("erro").textContent = erro.message;
    }
  }

  // Mostra cada etapa de verdade: o erro cai até o limite, e a barra segue essa queda.
  function acompanhar(precisao, vale) {
    let primeiro = null;
    let feito = 0;
    return ({ numero, erro }) => {
      if (!vale()) return;
      primeiro ??= erro;
      feito = Math.max(feito, Calculo.avanco(primeiro, erro, precisao.erro));
      pegar("barra").value = feito;
      pegar("etapa").textContent = `Etapa ${numero} terminada. Erro do campo: ${Numeros.formatar(erro, 2)}; a conta para abaixo de ${Numeros.formatar(precisao.erro, 1)}.`;
    };
  }

  function ajustarVelocidade(real, estimado) {
    if (real < 2) return; // contas curtas medem mais a abertura do que a velocidade
    velocidade = Math.min(10, Math.max(0.1, real / estimado));
    try { localStorage.setItem(CHAVE_VELOCIDADE, String(velocidade)); } catch { /* vale só nesta visita */ }
    mostrarEstimativa();
  }

  function ocupar(texto) {
    clearInterval(relogio);
    const inicio = performance.now();
    const escrever = () => {
      const segundos = Math.floor((performance.now() - inicio) / 1000);
      pegar("andamento").textContent = segundos ? `${texto}… ${textoDoRelogio(segundos)}` : `${texto}…`;
    };
    escrever();
    relogio = setInterval(escrever, 1000);
    pegar("barra").removeAttribute("value");
    pegar("etapa").textContent = "";
    pegar("progresso").hidden = false;
    pegar("calcular").disabled = true;
    pegar("cancelar").hidden = false;
  }

  const textoDoRelogio = segundos => segundos < UM_MINUTO ? `${segundos} s` : `${Math.floor(segundos / 60)} min ${segundos % 60} s`;

  function desocupar() {
    clearInterval(relogio);
    pegar("progresso").hidden = true;
    pegar("andamento").textContent = "";
    pegar("calcular").disabled = false;
    pegar("cancelar").hidden = true;
  }

  function cancelar(recado = "") {
    rodada += 1;
    Occ.encerrar();
    occAberto = false;
    desenhando = false;
    desocupar();
    pegar("recado").textContent = recado;
  }

  function apagarResultado() {
    atual = null;
    pegar("saida").hidden = true;
    pegar("orbitais").hidden = true;
    pegar("espera").hidden = false;
    if (levar) levar(null);
  }

  // Um campo mudou: o resultado antigo não pode ficar ao lado de dados novos.
  function mudou(erro = "") {
    if (pegar("calcular").disabled) cancelar();
    apagarResultado();
    pegar("recado").textContent = "";
    pegar("erro").textContent = erro;
    mostrarEstimativa();
  }

  // --- Resultado ---

  function mostrarResultado() {
    const { atomos, carga, resposta, metodo, base, rapido, origem, solto, grosseira, smiles } = atual;
    const { homo, lumo, diferenca, suspeita } = Calculo.fronteira(resposta);
    pegar("espera").hidden = true;
    pegar("saida").hidden = false;
    pegar("orbitais").hidden = false;
    pegar("resultado").textContent = `HOMO ${emEV(homo)}` + (lumo === null ? "" : ` · LUMO ${emEV(lumo)}`);
    pegar("conta").textContent = `${Calculo.formula(atomos, carga)}, ${NOMES_METODO[metodo]}/${Calculo.BASES[base]}${rapido ? ", modo rápido" : ""}. HOMO é o orbital ocupado de maior energia; LUMO, o vazio de menor energia.`;
    pegar("geometria").textContent = origem;
    pegar("resultado").classList.toggle("duvidoso", Boolean(suspeita || solto || grosseira));
    pegar("suspeita").hidden = !suspeita;
    pegar("suspeita").textContent = suspeita ? "A diferença entre HOMO e LUMO é muito pequena. A molécula pode ter elétrons desemparelhados, e então este resultado não vale." : "";
    pegar("ion").hidden = !carga;
    pegar("ion").textContent = carga < 0
      ? `Ânion isolado, sem solvente, e a base não tem funções difusas: os orbitais saem altos demais.${homo > 0 ? " O HOMO positivo é sinal disso, e não de que o ânion não exista." : ""} Use para ver a forma e comparar ânions parecidos.`
      : "Cátion isolado, sem solvente: todos os orbitais saem mais baixos que os de uma molécula neutra. Compare só com outros cátions.";
    const comEV = energia => energia === null ? "não há orbital vazio nesta base" : `${fixo(energia, 5)}\u00a0hartree = ${emEV(energia)}`;
    const itens = [
      ["Energia total", "energia", `${fixo(resposta.energia, 6)}\u00a0hartree = ${emEV(resposta.energia)}`],
      ["HOMO", "homo", comEV(homo)],
      ["LUMO", "lumo", comEV(lumo)],
      ["Diferença HOMO-LUMO", "diferenca", comEV(diferenca)],
      [Calculo.eletronsInternos(atomos, base) ? "Elétrons na conta e funções de base" : "Elétrons e funções de base", "base", `${2 * resposta.ocupados} e ${resposta.funcoes}`],
      ["Tempo da conta", "", `${fixo(resposta.segundos, 1)} s`]
    ];
    pegar("numeros").replaceChildren(...itens.map(([nome, cartao, valor]) => {
      const grupo = document.createElement("div");
      const titulo = elemento("dt", cartao ? "" : nome);
      if (cartao) {
        const botao = elemento("button", nome);
        botao.type = "button";
        botao.className = "termo ajuda";
        botao.dataset.cartao = cartao;
        titulo.dataset.grupoCartao = "";
        titulo.append(botao);
      }
      grupo.append(titulo, elemento("dd", valor));
      return grupo;
    }));
    if (levar) levar(smiles || null);
    listarOrbitais();
    if (vista === undefined) {
      vista = Grafico.criarVista(pegar("vista"));
      if (!vista) pegar("aviso-3d").textContent = "Este navegador não conseguiu abrir o desenho em 3D (WebGL). As energias acima continuam valendo.";
    }
    if (vista) {
      vista.ajustar();
      const centro = eixo => atomos.reduce((soma, atomo) => soma + atomo[eixo], 0) / atomos.length;
      const [x, y, z] = ["x", "y", "z"].map(centro);
      vista.molecula(atual.xyz, Math.max(...atomos.map(atomo => Math.hypot(atomo.x - x, atomo.y - y, atomo.z - z))));
    }
    escolher(resposta.ocupados - 1);
  }

  const nomeDo = indice => Calculo.nomeDoOrbital(indice, atual.resposta.ocupados);

  function listarOrbitais() {
    const { orbitais, ocupados } = atual.resposta;
    // Do maior para o menor, como no diagrama.
    const opcoes = orbitais.map((energia, i) => new Option(`${nomeDo(i)} (nº ${i + 1}), ${emEV(energia)}, ${i < ocupados ? "ocupado" : "vazio"}`, i));
    pegar("orbital").replaceChildren(...opcoes.reverse());
  }

  function escolher(indice) {
    const { resposta } = atual;
    atual.escolhido = indice;
    pegar("orbital").value = String(indice);
    desenharNiveis();
    const iguais = Calculo.mesmaEnergia(resposta, indice).filter(i => i !== indice);
    const texto = `${nomeDo(indice)}, ${emEV(resposta.orbitais[indice])}, ${indice < resposta.ocupados ? "com 2 elétrons" : "vazio"}.`
      + (iguais.length ? ` Tem a mesma energia que ${iguais.map(nomeDo).join(" e ")}.` : "");
    atual.texto = texto;
    pegar("escolhido").textContent = texto;
    pegar("baixar-png").disabled = true;
    if (!vista) return;
    vista.limpar();
    pegar("aviso-3d").textContent = "";
    pegar("escolhido").textContent = `${texto} Desenhando…`;
    if (!desenhando) desenharOrbital();
  }

  // Quem percorre a lista depressa muda de orbital antes de a grade ficar pronta: só o último escolhido é desenhado.
  async function desenharOrbital() {
    const minha = atual;
    const indice = minha.escolhido;
    let cubo = null;
    let recado = "";
    desenhando = true;
    try {
      const grade = await Occ.cubo({ orbital: indice, xyz: minha.xyz });
      if (Math.abs(grade.norma - 1) > 0.01) throw new Error("A grade não descreveu bem este orbital, e o desenho foi omitido. A energia continua valendo.");
      cubo = grade.texto;
    } catch (erro) {
      recado = erro.message;
    }
    if (atual !== minha) {
      // Se já há outro resultado, foi ele que marcou "desenhando".
      if (!atual) desenhando = false;
      return;
    }
    desenhando = false;
    if (minha.escolhido !== indice) {
      desenharOrbital();
      return;
    }
    if (cubo) vista.orbital(cubo, Number(pegar("superficie").value));
    pegar("baixar-png").disabled = !cubo;
    pegar("aviso-3d").textContent = recado;
    pegar("escolhido").textContent = minha.texto;
  }

  function desenharNiveis() {
    const { orbitais, ocupados } = atual.resposta;
    const fora = Grafico.niveis(pegar("niveis"), { energias: orbitais.map(Calculo.paraEV), ocupados, escolhido: atual.escolhido, aoEscolher: escolher });
    pegar("descricao-niveis").textContent = "Traço cheio com duas setas: ocupado por 2 elétrons. Traço falhado: vazio. Clique em um nível para ver o orbital."
      + (fora ? ` ${fora} ${fora === 1 ? "nível fica" : "níveis ficam"} fora do desenho, por ter energia muito baixa ou muito alta; ${fora === 1 ? "ele está" : "eles estão"} na lista.` : "");
  }

  // --- Exportação ---

  function baixarEndereco(nome, endereco) {
    const link = document.createElement("a");
    link.href = endereco;
    link.download = nome;
    document.body.append(link);
    link.click();
    link.remove();
  }

  function baixar(nome, tipo, texto) {
    const endereco = URL.createObjectURL(new Blob([texto], { type: tipo }));
    baixarEndereco(nome, endereco);
    // Um tempo antes de soltar o endereço: alguns navegadores ainda estão lendo o arquivo.
    setTimeout(() => URL.revokeObjectURL(endereco), 10000);
  }

  // Os índices pequenos da fórmula viram números comuns no nome do arquivo.
  const nomeDoArquivo = final => {
    const formula = Calculo.formula(atual.atomos, atual.carga).replace(/[₀-₉]/g, digito => "₀₁₂₃₄₅₆₇₈₉".indexOf(digito))
      .replace("²", "2").replace("⁺", "-cation").replace("⁻", "-anion");
    return `${formula}-${atual.metodo}-${atual.base.replace(/[(),]/g, "")}-${final}`;
  };

  function baixarEnergias() {
    const { resposta, metodo, base, rapido, atomos, carga } = atual;
    const numero = (valor, casas) => valor.toFixed(casas).replace(".", ",");
    const linhas = resposta.orbitais.map((energia, i) =>
      // O apóstrofo não é preciso: os nomes começam sempre por letra, e o Excel não os lê como fórmula.
      [i + 1, nomeDo(i), i < resposta.ocupados ? 2 : 0, numero(energia, 6), numero(Calculo.paraEV(energia), 4)].join(";"));
    baixar(nomeDoArquivo("energias.csv"), "text/csv", "\uFEFF" + [
      `${Calculo.formula(atomos, carga)};${NOMES_METODO[metodo]}/${Calculo.BASES[base]}${rapido ? " (modo rápido)" : ""};Energia total (hartree);${numero(resposta.energia, 6)}`,
      "Número;Orbital;Elétrons;Energia (hartree);Energia (eV)", ...linhas
    ].join("\r\n") + "\r\n");
  }

  // --- Ligações ---

  pegar("dados").addEventListener("submit", evento => {
    evento.preventDefault();
    if (!pegar("calcular").disabled) calcular();
  });
  // A molécula avisa por "Entrada"; aqui ficam só as opções da conta.
  document.querySelectorAll('input[name="metodo"], input[name="base"], #rapido').forEach(item => item.addEventListener("change", () => mudou()));
  pegar("aliviar").addEventListener("click", aliviar);
  pegar("cancelar").addEventListener("click", () => cancelar("Conta cancelada."));
  pegar("orbital").addEventListener("change", ({ target }) => escolher(Number(target.value)));
  pegar("superficie").addEventListener("input", ({ target }) => {
    pegar("valor-superficie").textContent = fixo(Number(target.value), 2);
  });
  pegar("superficie").addEventListener("change", ({ target }) => vista && vista.superficie(Number(target.value)));
  document.querySelectorAll("[data-giro]").forEach(botao => botao.addEventListener("click", () => {
    const [eixo, graus] = botao.dataset.giro.split(",");
    if (vista) vista.girar(eixo, Number(graus));
  }));
  document.querySelectorAll("[data-zoom]").forEach(botao => botao.addEventListener("click", () => vista && vista.aproximar(Number(botao.dataset.zoom))));
  pegar("baixar-png").addEventListener("click", () => baixarEndereco(nomeDoArquivo(`${nomeDo(atual.escolhido).replace("−", "-")}.png`), vista.imagem()));
  pegar("baixar-csv").addEventListener("click", baixarEnergias);
  pegar("baixar-xyz").addEventListener("click", () => baixar(nomeDoArquivo("geometria.xyz"), "chemical/x-xyz", atual.xyz));

  Cartoes.iniciar();
  levar = window.AbrirCom?.montar(pegar("abrir-com"), "Orbitais moleculares no navegador") || null;
  Entrada.iniciar(mudou);
  mudou();
  const recebida = window.AbrirCom?.recebido();
  if (recebida) Entrada.receber(recebida).catch(erro => { pegar("erro").textContent = erro.message; });
  let larguraAnterior = document.body.clientWidth;
  new ResizeObserver(() => {
    if (document.body.clientWidth === larguraAnterior) return;
    larguraAnterior = document.body.clientWidth;
    if (!atual) return;
    desenharNiveis();
    if (vista) vista.ajustar();
  }).observe(document.body);
})();

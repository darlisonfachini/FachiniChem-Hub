const Tela = (() => {
  MathfieldElement.fontsDirectory = null;
  MathfieldElement.soundsDirectory = null;
  const id = nome => document.getElementById(nome);
  const campo = id("campo");
  Escrita.prepararCampo(campo);
  let versao = 0;
  let variavel;

  function criar(tipo, texto = "") {
    const item = document.createElement(tipo);
    item.textContent = texto;
    return item;
  }

  function botao(nome, acao) {
    const item = criar("button", nome);
    item.type = "button";
    item.onclick = acao;
    return item;
  }

  const baixos = {a:"ₐ",e:"ₑ",h:"ₕ",i:"ᵢ",k:"ₖ",l:"ₗ",m:"ₘ",n:"ₙ",o:"ₒ",p:"ₚ",r:"ᵣ",s:"ₛ",t:"ₜ",u:"ᵤ",v:"ᵥ",x:"ₓ"};
  for (let n = 0; n < 10; n++) baixos[n] = "₀₁₂₃₄₅₆₇₈₉"[n];
  function indice(nome) {
    const [letra,resto] = nome.split("_");
    return resto && [...resto].every(c=>baixos[c]) ? letra+[...resto].map(c=>baixos[c]).join("") : nome;
  }

  function formula(tex) {
    return Formula.criar(Escrita.paraTela(tex));
  }

  function limpar(inicio = 0) {
    Graficos.limpar();
    for (const nome of ["leitura","resultado","passos","numeros","grafico"].slice(inicio)) {
      id(nome).hidden = true;
      id(nome).replaceChildren();
    }
    id("erro").textContent = "";
  }

  function parar() {
    versao++;
    Motor.cancelar();
    id("cancelar").hidden = true;
    id("estado").textContent = "";
  }

  async function executar(acao) {
    parar();
    const atual = versao;
    id("cancelar").hidden = false;
    id("estado").textContent = "Preparando cálculo…";
    id("erro").textContent = "";
    try {
      await acao();
    } catch (erro) {
      if (atual === versao) id("erro").textContent = erro.message;
    } finally {
      if (atual === versao) {
        id("cancelar").hidden = true;
        id("estado").textContent = "";
      }
    }
  }

  async function pedir(dados) {
    const atual = versao;
    const resposta = await Motor.pedir(dados);
    if (versao !== atual) throw new Error("Cancelado");
    if (resposta.erro) throw new Error(resposta.erro);
    return resposta;
  }

  function entrada(nome, valor) {
    const rotulo = criar("label", nome + " ");
    const item = criar("input");
    item.value = valor;
    rotulo.append(item);
    id("iniciais").append(rotulo);
  }

  function abrir(lido) {
    const lugar = id("iniciais");
    lugar.replaceChildren();
    lugar.hidden = false;
    lugar.dataset.funcao = lido.funcao;
    id("condicao").textContent = "− Condição inicial";
    id("condicao").setAttribute("aria-expanded","true");
    entrada(lido.variavel + "₀", "0");
    for (let i = 0; i < lido.ordem; i++) {
      entrada(lido.funcao + "′".repeat(i) + "(" + lido.variavel + "₀)", "");
    }
  }

  function dados() {
    const pedido = {arvore: Escrita.arvore(campo.value), variavel};
    if (!id("iniciais").hidden) {
      const [ponto,...valores] = Array.from(id("iniciais").querySelectorAll("input"), item =>
        item.value.trim().replace(/(\d),(\d)/g,"$1{,}$2"));
      if (!ponto || valores.includes("")) throw new Error("Preencha o ponto e todas as condições ou feche Condição inicial.");
      pedido.condicoes = valores.map((valor,i) =>
        Escrita.arvore(id("iniciais").dataset.funcao + "'".repeat(i) + "(" + ponto + ")=" + valor));
    }
    return pedido;
  }

  function interpretar(lido, pedido) {
    const lugar = id("leitura");
    lugar.hidden = false;
    const rotulo = criar("label","Função " + lido.funcao + " · Variável ");
    const seletor = criar("select");
    for (const letra of new Set([lido.variavel,"x","t","s","z","y"])) {
      if (letra !== lido.funcao) seletor.add(new Option(letra,letra));
    }
    seletor.onchange = () => {
      variavel = seletor.value;
      resolver();
    };
    rotulo.append(seletor);
    const tipo = lido.linear ? "linear, " + (lido.homogenea ? "homogênea" : "não homogênea") : "não linear";
    lugar.append(criar("h2","Entendi assim"),formula(lido.equacao),rotulo,criar("p",lido.ordem + "ª ordem, " + tipo));
    if (lido.positivas.length) lugar.append(criar("p","Vale para " + lido.positivas.map(x => indice(x) + " > 0").join(" e ")));
    for (const metodo of lido.metodos) {
      lugar.append(botao(metodo, () => executar(() => calcular(pedido,lido,metodo))));
    }
    if (lido.metodos.length > 1) lugar.append(criar("p","Métodos diferentes podem produzir fórmulas equivalentes."));
  }

  function detalhe(titulo) {
    const item = criar("details");
    item.append(criar("summary",titulo));
    return item;
  }

  function passos(grupos) {
    if (!grupos.length) return;
    const painel = id("passos");
    painel.hidden = false;
    function expandir(aberto) {
      for (const item of painel.querySelectorAll("details")) item.open = aberto;
    }
    painel.append(criar("h2","Passo a passo"),botao("Abrir todos",()=>expandir(true)),botao("Fechar todos",()=>expandir(false)));
    let numero = 0;
    for (const [titulo,cartoes] of grupos) {
      const integral = /integr/i.test(titulo) && titulo !== "Fator integrante";
      const grupo = integral ? detalhe(++numero+"º "+titulo) : painel;
      let interno = 0;
      if (integral) {
        grupo.firstChild.append(formula(cartoes.at(-1).depois));
        painel.append(grupo);
      }
      for (const passo of cartoes) {
        const ordem = integral ? numero+"."+ ++interno : ++numero+"º";
        const item = detalhe(ordem+" "+passo.regra);
        if (passo.formula) item.append(formula(passo.formula));
        for (const [nome,valor] of passo.escolhas || []) item.append(formula(nome ? nome + "=" + valor : valor));
        item.append(formula(passo.antes),"↓",formula(passo.depois),criar("p",passo.explicacao));
        grupo.append(item);
      }
    }
  }

  function mostrar(r) {
    const lugar = id("resultado");
    lugar.hidden = false;
    lugar.append(criar("h2","Resultado"));
    if (r.serie) {
      lugar.append(criar("h3",r.grupos[0][0]+" · aproximação perto de x = 0"),formula(r.serie));
      passos(r.grupos);
    } else if (Apresentacao.segura(r)) {
      const geral = formula(r.aproximada ? r.geral.replace("=","\\approx ") : r.geral);
      geral.classList.add("resposta");
      lugar.append(criar("h3",r.metodo === "Laplace" ? "Com a condição inicial" : "Solução geral"),geral);
      if (r.condicao) lugar.append("Vale onde",formula(r.condicao));
      for (const outra of r.outras) lugar.append(formula(outra));
      for (const perdida of r.perdidas) lugar.append("Também resolve",formula(perdida));
      if (r.particular) lugar.append(criar("h3","Com a condição inicial"),formula(r.aproximada ? r.particular.replace("=","\\approx ") : r.particular));
      for (const outra of r.demais || []) lugar.append("Também passa pelo ponto",formula(outra));
      if (r.intervalo) lugar.append("Intervalo da fórmula no ponto inicial",formula(r.intervalo));
      lugar.append(criar("p",r.confere === "certo" ? "Conferida por substituição em pontos de teste." : "Conferida apenas sob a restrição indicada."));
      if (r.particular === null) lugar.append(criar("p","Não confirmei uma solução para as condições dadas."));
      passos(r.grupos);
    } else if (r.funcoes) {
      lugar.append(criar("p","Solução numérica com condições iniciais. A classificação local usa a jacobiana."));
      passos(r.grupos);
    } else {
      lugar.append(criar("p",r.inicialNumerica ? "Não confirmei uma fórmula. A tabela e o gráfico usam aproximações numéricas." : r.confere === "sem pontos" ? "Não consegui conferir." : "Não achei fórmula para esta equação. Com uma condição inicial, posso calcular valores e desenhar."));
    }
    if (r.geral && Apresentacao.segura(r)) copiar(lugar,r.particular || r.geral);
    if (r.serie) copiar(lugar,r.serie);
    if (r.funcoes && r.positivas.length) lugar.append(criar("p","Vale para "+r.positivas.map(n=>indice(n)+" > 0").join(" e ")));
    for (const [ponto,tipo,jac] of r.equilibrios || []) {
      lugar.append(criar("h3","Equilíbrio · "+tipo),formula(ponto),"Jacobiana",formula(jac));
    }
    for (const aviso of r.avisos) lugar.append(criar("p",aviso));
  }

  // Sem fórmula em 30 segundos, a tabela e o gráfico ainda valem.
  async function semPassarDoTempo(promessa,reserva) {
    try {
      return await promessa;
    } catch (erro) {
      if (erro.motivo !== "tempo") throw erro;
      return {...reserva,avisos:["A busca por uma fórmula passou de 30 segundos e foi interrompida."]};
    }
  }

  async function calcular(pedido,lido,metodo,caso = 0) {
    limpar(1);
    const r = await semPassarDoTempo(pedir({...pedido,acao:"resolver",metodo,caso}),
      {geral:null,grupos:[],outras:[],perdidas:[]});
    for (const item of id("leitura").querySelectorAll("button")) {
      item.setAttribute("aria-pressed",item.textContent === (r.metodo || metodo) ? "true" : "false");
    }
    r.inicialNumerica = lido.inicio !== null;
    mostrar(r);
    await quadros(pedido,lido,r);
    if (r.caso !== undefined) {
      const opcoes = criar("div");
      ["Δ > 0 · Superamortecido","Δ = 0 · Crítico","Δ < 0 · Subamortecido"].forEach((nome,i) => {
        const item = botao(nome,()=>executar(()=>calcular(pedido,lido,r.metodo,i)));
        item.setAttribute("aria-pressed",String(i === r.caso));
        opcoes.append(item);
      });
      id("resultado").prepend(opcoes);
    }
  }

  const numero = n => Number(n.toPrecision(7)).toLocaleString("pt-BR",{maximumSignificantDigits:7,useGrouping:false});

  function controle(pai,nome,valor,opcoes) {
    const rotulo = criar("label",nome+" ");
    const item = criar(opcoes ? "select" : "input");
    if (opcoes) {
      for (const opcao of opcoes) item.add(new Option(opcao,opcao));
    }
    item.value = String(valor).replace(".",",");
    rotulo.append(item);
    pai.append(rotulo);
    return item;
  }

  function ler(item) {
    const valor = item.value.trim().replace(",",".");
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(valor) || !Number.isFinite(Number(valor))) {
      item.focus();
      throw new Error("Preencha "+item.parentNode.firstChild.textContent+"com um número finito.");
    }
    return Number(valor);
  }

  function tabela(pai,linhas,lido) {
    const rolagem = criar("div");
    rolagem.className = "rolagem";
    rolagem.tabIndex = 0;
    const tabela = criar("table");
    const cabeca = tabela.createTHead().insertRow();
    const nomes = lido.funcoes || linhas[0].estado.map((v,i)=>lido.funcao+"′".repeat(i));
    const temExata = linhas.some(l=>"exata" in l);
    const titulos = [lido.variavel,...nomes.map(n=>n+" ≈")];
    if (temExata) titulos.push("Exata","Erro absoluto");
    if (linhas[0].referencias) {
      for (const nome of nomes) titulos.push(nome+" exata","Erro em "+nome);
    }
    for (const nome of titulos) cabeca.append(criar("th",nome));
    const corpo = tabela.createTBody();
    for (const linha of linhas) {
      const tr = corpo.insertRow();
      const valores = [linha.x,...linha.estado];
      if (temExata) valores.push(linha.exata,linha.erro);
      linha.referencias?.forEach((v,i)=>valores.push(v,Math.abs(v-linha.estado[i])));
      for (const v of valores) tr.insertCell().textContent = v === undefined ? "—" : numero(v);
    }
    const resumo = detalhe("Inclinações do primeiro passo");
    linhas[0].inclinacoes.forEach((k,i)=>resumo.append(criar("p","k"+"₁₂₃₄"[i]+" = "+k.map(numero).join(" · "))));
    rolagem.append(tabela);
    pai.append(resumo,rolagem);
  }

  async function quadros(pedido,lido,r) {
    const painel = id("numeros");
    const grafico = id("grafico");
    const inicio = lido.inicio;
    const tem = inicio !== null;
    if (r.metodo === "ramos" || (!tem && (lido.ordem > 1 || lido.funcoes))) return;
    painel.hidden = false;
    painel.append(criar("h2",tem ? "Método numérico" : "Faixa do gráfico"));
    const letras = lido.positivas.map(nome=>[nome,controle(painel,indice(nome)+" > 0","")]);
    const x = lido.variavel;
    const centro = inicio ?? 0;
    const avaliacao = criar("div");
    const respostaValor = criar("span");
    if (tem) {
      const alvo = controle(avaliacao,"Calcular em "+x,centro+1);
      alvo.oninput = () => {
        parar();
        respostaValor.textContent = "";
      };
      avaliacao.append(botao("Calcular valor",()=>executar(async ()=>{
        respostaValor.textContent = "";
        try {
          const valores = Object.fromEntries(letras.map(([nome,item])=>[nome,ler(item)]));
          const d = await pedir({...pedido,acao:"grafico",metodo:"",avaliar:ler(alvo),valores,de:centro,ate:centro+1});
          const nomes = lido.funcoes || [lido.funcao];
          respostaValor.textContent = d.valor ? nomes.map((nome,i)=>nome+" ≈ "+numero(d.valor[i])).join(" · ") : "Valor fora do intervalo calculável.";
        } catch (erro) {
          respostaValor.textContent = erro.message;
        }
      })),respostaValor);
      id("resultado").append(avaliacao);
    }
    const metodo = tem && controle(painel,"Método","Runge-Kutta 4",["Euler","Euler melhorado","Runge-Kutta 4"]);
    const h = tem && controle(painel,"Passo h",0.1);
    const fim = tem && controle(painel,x+" final",centro+1);
    const faixa = criar("div");
    painel.append(faixa);
    const de = controle(faixa,x+" de",tem && x === "t" ? centro : centro-3);
    const ate = controle(faixa,"até",centro+3);
    const derivada = lido.ordem > 1 && controle(faixa,"Curvas","y",["y","y e y′"]);
    const planos = lido.funcoes?.length === 3 && controle(faixa,"Plano",lido.funcoes.slice(0,2).join(" × "),
      [[0,1],[0,2],[1,2]].map(par=>par.map(i=>lido.funcoes[i]).join(" × ")));
    const saida = criar("div");
    const desenho = criar("div");
    const aviso = criar("p");
    aviso.setAttribute("role","alert");
    const mensagens = criar("div");
    grafico.append(criar("h2","Gráfico"),desenho,mensagens);
    function invalidar() {
      Graficos.limpar();
      grafico.hidden = true;
      saida.replaceChildren();
      aviso.textContent = "";
    }
    painel.oninput = () => {
      respostaValor.textContent = "";
      parar();
      invalidar();
    };
    async function atualizar(comTabela) {
      invalidar();
      try {
        const valores = Object.fromEntries(letras.map(([nome,item])=>[nome,ler(item)]));
        const opcoes = {...pedido,acao:"grafico",metodo:r.metodo || "",valores,de:ler(de),ate:ler(ate)};
        if (tem && comTabela) Object.assign(opcoes,{algoritmo:metodo.value,h:ler(h),fim:ler(fim)});
        const d = await pedir(opcoes);
        grafico.hidden = false;
        const indices = lido.funcoes ? lido.funcoes.map((n,i)=>i+1) : derivada && derivada.selectedIndex ? [1,2] : [1];
        Graficos.desenhar(desenho,d,indices);
        if (lido.funcoes) {
          const [i,j] = [[0,1],[0,2],[1,2]][planos ? planos.selectedIndex : 0];
          desenho.append(criar("p",lido.funcoes.map((n,k)=>n+" em "+["laranja","branco","cinza"][k]).join(" · ")));
          desenho.append(criar("h3","Retrato de fase · "+lido.funcoes[i]+" × "+lido.funcoes[j]));
          Graficos.fase(desenho,d,i,j);
        }
        mensagens.replaceChildren(...d.avisos.map(texto=>criar("p",texto)));
        if (d.familia.length) mensagens.append(criar("p","Família em cinza para C = −2, −1, 0, 1 e 2. A curva inicial aparece em laranja quando informada."));
        if (d.linhas?.length) tabela(saida,d.linhas,lido);
      } catch (erro) {
        aviso.textContent = erro.message;
      }
    }
    painel.append(botao(tem ? "Calcular tabela e gráfico" : "Desenhar",()=>executar(()=>atualizar(true))),aviso,saida);
    if (tem) painel.append(criar("p","Até 1.000 passos. Um passo menor costuma dar um erro menor."));
    if (!letras.length) await atualizar(tem && !r.particular && !r.serie);
  }

  const copias = new Map();
  function copiar(lugar,latex) {
    const estado = criar("span");
    estado.setAttribute("role","status");
    async function enviar(texto) {
      copias.set(texto,latex);
      try {
        await navigator.clipboard.writeText(texto);
        estado.textContent = " Copiado.";
      } catch {
        const area = criar("textarea");
        area.setAttribute("aria-label","Fórmula para copiar");
        area.value = texto;
        estado.replaceChildren(" Selecione e copie com Ctrl+C. ",area);
        area.select();
      }
    }
    lugar.append(botao("Copiar LaTeX",()=>enviar(latex)),botao("Copiar texto",()=>enviar(MathLive.convertLatexToAsciiMath(latex))),estado);
  }

  function prepararColagem(item) {
    Escrita.prepararCampo(item);
    item.addEventListener("paste",evento=>{
      const valor = evento.clipboardData.getData("text/plain");
      if (!copias.has(valor)) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
      item.insert(copias.get(valor));
    },true);
  }

  const sistema = id("sistemaCampos");
  const campos = [];
  const quantidade = controle(sistema,"Equações",2,["2","3"]);
  for (const valor of ["x'=x+2y","y'=2x+y","z'=-z"]) {
    const item = criar("math-field");
    item.setAttribute("aria-label","Equação "+(campos.length+1));
    item.value = valor;
    sistema.append(item);
    campos.push(item);
  }
  const iniciais = criar("div");
  const abrirSistema = botao("+ Condição inicial",()=> {
    limpar();
    if (iniciais.childElementCount) {
      fecharSistema();
      return;
    }
    executar(async ()=>{
      const r = await pedir({...pedidoSistema(),somenteNomes:true});
      controle(iniciais,r.variavel+"₀",0);
      for (const nome of r.funcoes) controle(iniciais,nome+"("+r.variavel+"₀)","");
      abrirSistema.textContent = "− Condição inicial";
    });
  });
  function fecharSistema() {
    iniciais.replaceChildren();
    abrirSistema.textContent = "+ Condição inicial";
  }
  sistema.append(abrirSistema,iniciais);
  quantidade.onchange = ()=>{
    campos[2].hidden = quantidade.value === "2";
    fecharSistema();
  };
  quantidade.onchange();
  for (const item of campos) item.addEventListener("input",fecharSistema);

  function pedidoSistema() {
    const pedido = {acao:"sistema",sistema:campos.filter(item=>!item.hidden).map(item=>Escrita.arvore(item.value))};
    if (iniciais.childElementCount) {
      const [inicio,...inicial] = [...iniciais.querySelectorAll("input")].map(ler);
      Object.assign(pedido,{inicio,inicial});
    }
    return pedido;
  }

  function trocar() {
    parar();
    limpar();
    sistema.hidden = location.hash !== "#sistema";
    id("individual").hidden = !sistema.hidden;
    equacao.setAttribute("aria-pressed",String(sistema.hidden));
    conjunto.setAttribute("aria-pressed",String(!sistema.hidden));
  }
  const equacao = botao("Equação",()=>location.hash="equacao");
  const conjunto = botao("Sistema",()=>location.hash="sistema");
  id("modos").append(equacao,conjunto);
  window.addEventListener("hashchange",trocar);
  trocar();
  for (const item of [campo,...campos]) prepararColagem(item);
  const exemplos = {
    "Decaimento":"A'=-kA",
    "Reação reversível":["A'=-kA+rB","B'=kA-rB"],
    "Reação de segunda ordem":"A'=-kA^2",
    "Resfriamento":"T'=-k(T-T_a)",
    "Crescimento logístico":"y'=y(1-y)",
    "Oscilador amortecido":"y''+by'+cy=0",
    "Reações em série A → B → C":["A'=-2A","B'=2A-B","C'=B"]
  };
  const exemplo = controle(id("modos"),"Exemplos","Escolher",["Escolher",...Object.keys(exemplos)]);
  exemplo.onchange = ()=>{
    const valor = exemplos[exemplo.value];
    if (!valor) return;
    fecharSistema();
    id("iniciais").hidden = true;
    id("condicao").textContent = "+ Condição inicial";
    id("condicao").setAttribute("aria-expanded","false");
    variavel = undefined;
    if (Array.isArray(valor)) {
      location.hash = "sistema";
      quantidade.value = valor.length;
      quantidade.onchange();
      valor.forEach((v,i)=>campos[i].value=v);
    } else {
      location.hash = "equacao";
      campo.value = valor;
    }
    exemplo.selectedIndex = 0;
    trocar();
  };

  async function resolverSistema() {
    const pedido = pedidoSistema();
    const nomes = await pedir({...pedido,somenteNomes:true});
    const r = await semPassarDoTempo(pedir(pedido),nomes);
    id("leitura").hidden = false;
    id("leitura").append(criar("h2","Entendi assim"),formula(r.equacao),criar("p","Variável "+r.variavel+" · Funções "+r.funcoes.join(", ")));
    mostrar(r);
    await quadros(pedido,r,r);
  }

  function resolver() {
    limpar();
    if (!sistema.hidden) return executar(resolverSistema);
    executar(async () => {
      const pedido = dados();
      const lido = await pedir({...pedido,acao:"entender"});
      interpretar(lido,pedido);
      await calcular(pedido,lido);
    });
  }

  const teclas = {"y′":"y'","y″":"y''","dy/dx":"\\frac{dy}{dx}","d²y/dx²":"\\frac{d^2y}{dx^2}",dx:"\\,dx",dy:"\\,dy"};
  for (const [nome,latex] of Object.entries(teclas)) {
    id("teclas").append(botao(nome,()=> {
      campo.focus();
      campo.insert(latex);
    }));
  }
  id("condicao").onclick = () => {
    limpar();
    if (id("iniciais").hidden) {
      executar(async () => abrir(await pedir({...dados(),acao:"entender"})));
    } else {
      id("iniciais").hidden = true;
      id("condicao").textContent = "+ Condição inicial";
      id("condicao").setAttribute("aria-expanded","false");
    }
  };
  id("dados").oninput = evento => {
    parar();
    limpar();
    if (evento.target === campo) {
      variavel = undefined;
      if (!id("iniciais").hidden) {
        id("iniciais").hidden = true;
        id("condicao").textContent = "+ Condição inicial";
        id("condicao").setAttribute("aria-expanded","false");
      }
    }
  };
  id("dados").onsubmit = evento => {
    evento.preventDefault();
    resolver();
  };
  id("cancelar").onclick = parar;
  Motor.aoMudar(estado => {
    if (!id("cancelar").hidden) id("estado").textContent = estado === "carregando" ? "Carregando Python…" : "Calculando…";
  });
  return {resolver};
})();

const Tela = (() => {
  MathfieldElement.fontsDirectory = null
  MathfieldElement.soundsDirectory = null
  const porId = id => document.getElementById(id)
  const campo = porId("campo")
  const angulo = porId("angulo")
  const resultado = porId("resultado")
  const exato = porId("exato")
  const erro = porId("erro")
  const opcoes = {}
  let atual
  let versao = 0
  let ocupado = false
  Escrita.prepararCampo(campo, {cientifica:true})
  const abas = [porId("aba1"), porId("aba2")]
  function selecionar(ativa) {
    for (const aba of abas) {
      aba.setAttribute("aria-selected", aba === ativa)
      aba.tabIndex = aba === ativa ? 0 : -1
      porId(aba.getAttribute("aria-controls")).hidden = aba !== ativa
    }
    ativa.focus()
    const pendente = document.querySelector("#curva [data-pendente]")
    if (ativa===abas[1] && pendente) {
      delete pendente.dataset.pendente
      Graficos.funcao(pendente,respostas.curva)
    }
  }
  for (const aba of abas) {
    aba.onclick = () => selecionar(aba)
    aba.onkeydown = evento => {
      if (["ArrowLeft","ArrowRight"].includes(evento.key)) selecionar(abas.find(item => item !== aba))
    }
  }
  porId("aba2").tabIndex = -1
  async function complementar(numero) {
    if (tipo || numero !== versao || !atual || erro.textContent) return
    if (ocupado) { // a aba Funções está usando o Python: um pedido agora cancelaria a análise
      setTimeout(() => complementar(numero), 500)
      return
    }
    try {
      const resposta = await Motor.pedir({acao:"exato", arvore:Escrita.arvore(campo.value), angulo:angulo.value})
      if (numero !== versao || !resposta.exato || tipo) return
      if (resposta.exato.replace("-","−") === resultado.textContent) return
      if (Math.abs(resposta.valor-atual.valor)>1e-12*Math.max(1,Math.abs(atual.valor))) return
      exato.replaceChildren(Formula.criar(Escrita.paraTela(resposta.exato), {emBloco:false}), Operacoes.igualdade(resposta.exato,resultado.textContent) ? " = " : " ≈ ")
    } catch {
      // A parte numérica continua disponível sem o motor simbólico.
    }
  }
  function calcular() {
    const numero = ++versao
    resultado.textContent = ""
    exato.replaceChildren()
    erro.textContent = ""
    atual = null
    porId("usadas").replaceChildren()
    porId("erroPrecisao").textContent = ""
    try {
      opcoes.algarismos = Operacoes.precisao(precisao.value)
    } catch (falha) {
      porId("erroPrecisao").textContent = falha.message
      return
    }
    if (!campo.value) return
    try {
      atual = Operacoes.conta(campo.value, angulo.value, opcoes)
      formatar()
      mostrarUsadas()
      setTimeout(() => complementar(numero), 320)
    } catch (falha) {
      erro.textContent = falha.message
    }
  }
  campo.addEventListener("input", calcular)
  const modelos = {
    "a/b":"\\frac{#@}{#?}", "x²":"^{2}", "xʸ":"^{#?}", "√":"\\sqrt{#?}", "ⁿ√":"\\sqrt[#?]{#?}",
    "10ˣ":"10^{#?}", "eˣ":"e^{#?}", "logₙ":"\\log_{#?}(#?)", "|x|":"|#?|",
    "Σ":"\\sum_{n=#?}^{#?}#?", "Π":"\\prod_{n=#?}^{#?}#?", "°":"^\\circ", "′":"'", "″":"''",
    "π":"\\pi", "×10ˣ":"\\times10^{#?}", "×":"\\times", "÷":"\\div", "−":"-", "%":"\\%", "n!":"!",
    "mod":"\\operatorname{mod}", "Ans":"\\operatorname{Ans}", ",":"{,}"
  }
  function inserir(texto) {
    campo.focus()
    campo.insert(texto, {format:"latex", selectionMode:"placeholder"})
    calcular()
  }
  function pressionar(nome) {
    campo.focus()
    if (nome === "←" || nome === "→") {
      campo.executeCommand(nome === "←" ? "moveToPreviousChar" : "moveToNextChar")
      return
    }
    if (nome === "AC") campo.value = ""
    else if (nome === "⌫") campo.executeCommand("deleteBackward")
    else if (/^[a-zA-Z]+$/.test(nome) && !modelos[nome] && nome !== "e") {
      const funcao = ["log","ln","cos","arccos","cosh"].includes(nome) ? "\\"+nome : "\\operatorname{"+nome+"}"
      inserir(funcao + (["mdc","mmc","nPr","nCr"].includes(nome) ? "(#?;#?)" : "(#?)"))
    } else {
      // 5 e depois 10ˣ viraria 510ˣ
      const antes = campo.position ? campo.getValue(campo.position-1,campo.position,"latex") : ""
      const separa = nome === "10ˣ" && /[\d}]$/.test(antes)
      inserir((separa ? "\\cdot" : "")+(modelos[nome] ?? nome))
    }
    calcular()
  }
  const falados = {
    "a/b":"fração","x²":"ao quadrado","xʸ":"elevado a","√":"raiz quadrada","ⁿ√":"raiz de índice n","10ˣ":"dez elevado a","eˣ":"e elevado a",
    "logₙ":"logaritmo de base n","|x|":"módulo","Σ":"somatório","Π":"produtório","×10ˣ":"vezes dez elevado a","←":"cursor para a esquerda",
    "→":"cursor para a direita","⌫":"apagar","AC":"limpar","−":"menos","×":"vezes","÷":"dividido por",",":"vírgula",";":"ponto e vírgula"
  }
  function botao(nome, acao) {
    const b = document.createElement("button")
    b.type = "button"
    b.textContent = nome
    if (falados[nome]) b.setAttribute("aria-label",falados[nome])
    b.onclick = acao
    return b
  }
  function grupo(nomes) {
    const linha = document.createElement("div")
    linha.className = "grupo"
    for (const nome of nomes.split(" ")) {
      const b = botao(nome, () => pressionar(nome))
      if (nome === "=") {
        b.type = "submit"
        b.onclick = null
      }
      linha.append(b)
    }
    porId("teclas").append(linha)
  }
  grupo("a/b x² xʸ √ ⁿ√ |x| 10ˣ eˣ log logₙ ln %")
  grupo("sen cos tg arcsen arccos arctg senh cosh tgh arsenh arcosh artgh")
  grupo("n! nPr nCr mdc mmc mod int frac Σ Π ← →")
  grupo("7 8 9 ( ) ⌫ 4 5 6 × ÷ AC 1 2 3 + − π 0 , ×10ˣ e ; =")
  porId("teclas").onsubmit = evento => {
    evento.preventDefault()
    calcular()
    registrar()
  }
  campo.addEventListener("keydown", evento => {
    if (evento.key !== "Enter") return
    evento.preventDefault()
    porId("teclas").requestSubmit()
  }, true)
  Motor.carregar().catch(() => {})
  const busca = porId("busca")
  const precisao = porId("precisao")
  function texto(tag, conteudo) {
    const elemento = document.createElement(tag)
    elemento.textContent = conteudo
    return elemento
  }
  function nomeConstante(c) {
    const linha = texto("span", "\\"+c.codigo+"  ")
    linha.append(Formula.criar(c.simbolo,{emBloco:false}))
    return linha
  }
  function mostrarUsadas() {
    const lugar = porId("usadas")
    if (atual.constantes.length) lugar.append("Nesta conta:")
    for (const c of atual.constantes) {
      const linha = document.createElement("div")
      linha.append(nomeConstante(c), " = "+Operacoes.mostrar(c.texto)+" "+c.unidade)
      lugar.append(linha)
    }
    for (const aviso of atual.avisos) lugar.append(texto("p",aviso))
  }
  function listar() {
    const lista = porId("lista")
    lista.replaceChildren()
    const itens = Operacoes.buscar(busca.value)
    if (!itens.length) lista.append("Nenhuma constante encontrada.")
    for (const grupo of new Set(itens.map(c => c.grupo))) {
      lista.append(texto("h3",grupo))
      for (const c of itens.filter(item => item.grupo === grupo)) {
        const b = botao("", () => {
          campo.focus()
          Constantes.inserir(campo,c.codigo)
        })
        const margem = c.incerteza ? " · Incerteza "+Operacoes.mostrar(c.incerteza)+" "+c.unidade : " · Exata"
        b.append(nomeConstante(c),"  "+c.nome,texto("small",Operacoes.mostrar(c.valor)+" "+c.unidade+margem))
        lista.append(b)
      }
    }
  }
  Constantes.ligarCodigos(campo, codigo => {
    porId("espera").textContent = codigo ? Constantes.lista.filter(c => c.codigo.startsWith(codigo.slice(1))).map(c => "\\"+c.codigo+" "+c.nome).join(" · ") : ""
  }, mensagem => {
    atual = null
    porId("usadas").replaceChildren()
    erro.textContent = mensagem
    resultado.textContent = ""
    exato.replaceChildren()
    versao++
  })
  porId("constante").onclick = () => busca.focus()
  busca.oninput = listar
  function salvar() {
    calcular()
    try {
      localStorage.setItem("cientifica.angulo",angulo.value)
      localStorage.setItem("cientifica.precisao",Operacoes.precisao(precisao.value) ?? "")
    } catch {
      // O navegador pode bloquear o armazenamento de páginas locais.
    }
  }
  try {
    const salvo = localStorage.getItem("cientifica.angulo")
    if (["graus","radianos","grados"].includes(salvo)) angulo.value = salvo
    precisao.value = Operacoes.precisao(localStorage.getItem("cientifica.precisao") ?? "") ?? ""
  } catch {
    precisao.value = ""
  }
  angulo.onchange = salvar
  precisao.oninput = salvar
  listar()
  let tipo = 0
  const modo = porId("modo")
  const casas = porId("casas")
  const letra = porId("letra")
  opcoes.variaveis = {}
  function formatar() {
    const quantidade = Number(casas.value)
    const minimo = modo.value === "fixo" ? 0 : 1
    if (!porId("rotuloCasas").hidden && (!/^\d+$/.test(casas.value) || quantidade<minimo || quantidade>15)) {
      throw Error("Informe um inteiro de "+minimo+" a 15.")
    }
    const valor = tipo === 3 ? atual.valor * {graus:1,radianos:180/Math.PI,grados:0.9}[angulo.value] : atual.valor
    resultado.textContent = Operacoes.forma(valor,tipo,{modo:modo.value,casas:quantidade})
  }
  porId("forma").onclick = () => {
    tipo = (tipo+1)%4
    porId("forma").textContent = ["Decimal","Fração","Misto","Graus, minutos e segundos"][tipo]
    calcular()
  }
  modo.onchange = () => {
    porId("rotuloCasas").hidden = !["fixo","cientifico"].includes(modo.value)
    porId("rotuloCasas").firstChild.textContent = modo.value === "fixo" ? "Casas" : "Algarismos"
    tipo = 0
    porId("forma").textContent = "Alternar forma"
    calcular()
  }
  casas.oninput = calcular
  for (const nome of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") letra.add(new Option(nome+" — vazia",nome))
  porId("ans").onclick = () => pressionar("Ans")
  porId("usar").onclick = () => inserir(letra.value)
  porId("guardar").onclick = () => {
    if (!atual || erro.textContent) {
      erro.textContent = "Calcule um valor antes de guardar."
      return
    }
    opcoes.variaveis[letra.value] = atual.valor
    letra.selectedOptions[0].textContent = letra.value+" = "+Cientifica.escrever(atual.valor)
  }
  function registrar() {
    if (!atual || erro.textContent) {
      if (!campo.value) erro.textContent = "Digite uma expressão."
      return
    }
    const latex = campo.value
    const unidade = angulo.value
    const digitos = precisao.value
    opcoes.ans = atual.valor
    const nome = Operacoes.textual(latex)+" = "+resultado.textContent+" · "+unidade+" · "+(digitos || "todos")
    porId("historico").prepend(botao(nome, () => {
      angulo.value = unidade
      precisao.value = digitos
      campo.value = latex
      salvar()
      campo.focus()
    }))
  }
  const direcao = porId("direcao")
  const saida = porId("coordenadas")
  function limparPolar() {
    saida.textContent = ""
    porId("primeira").textContent = direcao.selectedIndex ? "Raio" : "x"
    porId("segunda").textContent = direcao.selectedIndex ? "Ângulo em "+angulo.value : "y"
  }
  porId("polar").oninput = limparPolar
  angulo.addEventListener("change",limparPolar)
  porId("polar").onsubmit = evento => {
    evento.preventDefault()
    try {
      const a = Operacoes.numero(porId("a").value)
      const b = Operacoes.numero(porId("b").value)
      const [x,y] = Operacoes.converter(a,b,angulo.value,!direcao.selectedIndex)
      const escrever = Cientifica.escrever
      saida.textContent = direcao.selectedIndex ? "x = "+escrever(x)+" · y = "+escrever(y) :
        "r = "+escrever(x)+" · θ "+(y === null ? "indefinido" : "= "+escrever(y)+" "+angulo.value)
    } catch (falha) {
      saida.textContent = falha.message
    }
  }
  const funcao = porId("funcao")
  const ponto = porId("ponto")
  const variavel = porId("variavel")
  const estado = porId("estado")
  const parametros = porId("parametros")
  const respostas = {}
  let rodada = 0
  let dados
  Escrita.prepararCampo(funcao)
  Escrita.prepararCampo(ponto)
  const formula = valor => Formula.criar(Escrita.paraTela(valor.replace(/(\d)\.(?=\d)/g,"$1{,}")))
  function passos(painel, cartoes = []) {
    cartoes.forEach((c,i) => {
      const bloco = document.createElement("details")
      bloco.append(texto("summary",(i+1)+"º "+c.regra))
      if (c.formula) bloco.append(formula(c.formula))
      for (const [nome,valor] of c.escolhas ?? []) bloco.append(formula(nome+"="+valor))
      bloco.append(formula(c.antes),texto("small","↓"),formula(c.depois),texto("p",c.explicacao))
      painel.append(bloco)
    })
  }
  function alternar(aberto) {
    for (const d of porId("analise").querySelectorAll("details")) d.open = aberto
  }
  porId("abrir").onclick = () => alternar(true)
  porId("fechar").onclick = () => alternar(false)
  function lateral(painel,nome,lado) {
    painel.append(texto("small",nome))
    const motivos = {fora:"Fora do domínio",oscila:"Oscila"}
    painel.append(lado.valor ? formula(lado.valor) : texto("p",motivos[lado.situacao] ?? "Não consegui calcular"))
  }
  function limites(painel, r) {
    painel.append(formula(r.conta+(r.valor ? "="+r.valor : "")),texto("p",r.frase || (r.valor ? "" : "Não consegui calcular")))
    if (!r.conta.includes("\\to \\infty") && !r.conta.includes("\\to -\\infty")) {
      lateral(painel,"Pela esquerda",r.esquerda)
      lateral(painel,"Pela direita",r.direita)
    }
    const metodos = texto("div","")
    metodos.className = "linha"
    const lista = texto("div","")
    for (const [nome,cartoes] of Object.entries(r.metodos)) {
      const b = botao(nome[0].toUpperCase()+nome.slice(1), () => {
        for (const item of metodos.children) item.setAttribute("aria-pressed",item===b)
        lista.replaceChildren()
        passos(lista,cartoes)
        lista.querySelector("details").open = true
      })
      metodos.append(b)
    }
    if (r.valor && !metodos.children.length) painel.append(texto("p","Limite conferido com números. Ainda não sei explicar este caso passo a passo."))
    painel.append(metodos,lista)
    metodos.firstChild?.click()
  }
  const mostrar = {
    dominio(p,r) {
      p.append(formula(r.dominio),texto("small","Condições para a função existir"),formula(r.palavras))
      for (const [nome,cartoes] of r.grupos) {
        p.append(["Juntar","Condições"].includes(nome) ? texto("p",nome) : formula(nome))
        passos(p,cartoes)
      }
    },
    zeros(p,r) {
      p.append(formula(r.zeros))
      if (r.todos || r.so_no_dominio) p.append("Somente no domínio da função.")
      if (r.fora.length) p.append("Fora do domínio",formula(r.fora.join("\\quad ")))
      p.append(r.em_zero === null ? texto("p","f(0) não existe") : formula("f(0)="+r.em_zero))
      passos(p,r.cartoes)
    },
    limite:limites
  }
  function valores() {
    return Object.fromEntries([...parametros.querySelectorAll("input")].map(c => [c.name,c.value]))
  }
  function prepararParametros(letras,principal) {
    const antes = valores()
    parametros.replaceChildren()
    variavel.replaceChildren()
    for (const nome of [principal,...letras]) {
      variavel.add(new Option(nome,nome))
      if (nome === principal) continue
      const rotulo = texto("label",nome+" ")
      const campo = document.createElement("input")
      campo.name = nome
      campo.value = antes[nome] ?? "1"
      rotulo.append(campo)
      parametros.append(rotulo)
    }
    porId("tende").textContent = principal+" →"
  }
  const ordem = ["dominio","zeros","sinais","assintotas","limite","curva","tabela"]
  function invalidar() {
    Graficos.limpar()
    rodada++
    if (ocupado) Motor.cancelar()
    ocupado = false
    dados = null
    estado.textContent = ""
    for (const chave of Object.keys(mostrar)) {
      porId(chave).replaceChildren()
      delete respostas[chave]
    }
  }
  funcao.addEventListener("input", () => {
    invalidar()
    porId("entendi").replaceChildren()
    parametros.replaceChildren()
    variavel.replaceChildren()
  })
  parametros.oninput = invalidar
  variavel.onchange = () => {
    invalidar()
    prepararParametros([...variavel.options].map(o => o.value).filter(v => v!==variavel.value),variavel.value)
  }
  function opcoesPedido(acao) {
    if (acao==="curva") return {de:ler("inicio"),ate:ler("fim")}
    if (acao==="tabela") return {de:ler("primeiro"),ate:ler("ultimo"),passo:ler("passo")}
    if (acao==="limite" && !ponto.value) throw Error("Informe o ponto ou escolha um infinito.")
    if (acao==="limite") return {ponto:Escrita.arvore(ponto.value), lado:Number(porId("lado").value)}
    return {}
  }
  async function parte(acao,id) {
    const painel = porId(acao)
    estado.textContent = "Calculando…"
    painel.textContent = "Calculando…"
    try {
      let opcoes
      try {
        opcoes = opcoesPedido(acao)
      } catch (erro) {
        painel.textContent = erro.message
        return
      }
      const r = await Motor.pedir({...dados,acao,...opcoes})
      if (id!==rodada) return
      painel.replaceChildren()
      if (r.detalhe) console.warn(r.detalhe)
      if (r.erro) {
        painel.textContent = r.erro
        return
      }
      respostas[acao] = r
      if (r.faixa) {
        const busca = acao==="zeros" && r.cartoes.some(c => c.regra==="Procurar com números")
        painel.append(texto("p",Operacoes.aviso(r.faixa)+(busca ? ". Raízes muito próximas entre si podem faltar." : "")))
      }
      mostrar[acao](painel,r)
    } catch (falha) {
      if (id!==rodada) return
      console.warn(falha)
      painel.textContent = falha.motivo==="tempo" ? "O cálculo passou de 30 segundos." : "Não consegui calcular."
    }
  }
  async function analisar(acoes,completa=false) {
    if (completa || !dados) {
      invalidar()
      acoes = ordem
    }
    if (ocupado) porId("cancelar").click()
    const id = ++rodada
    ocupado = true
    try {
      if (!dados) {
        if (!funcao.value) {
          estado.textContent = "Digite uma função real."
          return
        }
        estado.textContent = "Lendo a função…"
        const arvore = Escrita.arvore(funcao.value)
        const r = await Motor.pedir({acao:"entender",arvore,variavel:variavel.value || undefined})
        if (id!==rodada) return
        if (r.erro) {
          estado.textContent = r.erro
          return
        }
        porId("entendi").replaceChildren("Entendi assim",formula(r.funcao))
        prepararParametros(r.letras,r.variavel)
        const valoresLidos = Operacoes.parametros(valores())
        dados = {arvore,variavel:r.variavel,valores:valoresLidos}
      }
      for (const acao of acoes) {
        await parte(acao,id)
        if (id!==rodada) return
      }
      estado.textContent = "Concluído"
    } catch (falha) {
      if (id===rodada) estado.textContent = falha.message.includes(" — ") ? falha.message : "Não consegui ler a função. Confira a expressão."
    } finally {
      if (id===rodada) ocupado = false
    }
  }
  porId("entrada").onsubmit = evento => {
    evento.preventDefault()
    analisar(ordem,true)
  }
  porId("cancelar").onclick = () => {
    if (!ocupado) return
    rodada++
    Motor.cancelar()
    ocupado = false
    estado.textContent = "Cálculo cancelado."
    for (const acao of Object.keys(mostrar)) {
      if (porId(acao).textContent==="Calculando…") porId(acao).replaceChildren()
    }
  }
  porId("tendencia").onsubmit = evento => {
    evento.preventDefault()
    analisar(["limite"])
  }
  function limparSecao(acao) {
    if (porId(acao).textContent==="Calculando…") porId("cancelar").click()
    porId(acao).replaceChildren()
  }
  porId("tendencia").oninput = () => limparSecao("limite")
  porId("mais").onclick = () => {
    ponto.value = "\\infty"
    limparSecao("limite")
  }
  porId("menos").onclick = () => {
    ponto.value = "-\\infty"
    limparSecao("limite")
  }
  mostrar.sinais = (p,r) => {
    const quadro = texto("div","")
    quadro.className = "quadro"
    for (const [intervalo,sinal] of r.linhas) {
      const item = texto("div","")
      item.append(formula(intervalo),texto("strong",sinal))
      quadro.append(item)
    }
    p.append(quadro)
  }
  mostrar.assintotas = (p,r) => {
    for (const a of r.verticais) {
      p.append(texto("small","Vertical"),formula(a.reta))
    }
    for (const a of r.no_infinito) {
      const onde = a.sinal>0 ? "+∞" : "−∞"
      p.append(texto("small",(a.m ? "Oblíqua" : "Horizontal")+" em "+onde),formula(a.reta))
    }
    for (const a of r.furos) p.append(texto("small","Furo"),formula("("+a.x_tex+";"+a.y_tex+")"))
    for (const a of r.saltos) {
      p.append(texto("small","Salto em"),formula(a.x_tex))
      lateral(p,"Esquerda",a.esquerda)
      lateral(p,"Direita",a.direita)
    }
    if (!p.children.length && !r.duvidas.length) p.append("Nenhuma ocorrência encontrada.")
    for (const aviso of r.duvidas) p.append(texto("p",aviso))
    passos(p,r.cartoes)
  }
  function ler(id) {
    return Operacoes.numero(porId(id).value)
  }
  mostrar.tabela = (p,r) => {
    const tabela = document.createElement("table")
    const titulo = tabela.insertRow()
    titulo.append(texto("th",dados.variavel),texto("th","f("+dados.variavel+") ≈"))
    for (const [x,y] of r.linhas) {
      const linha = tabela.insertRow()
      linha.insertCell().textContent = Cientifica.escrever(x)
      linha.insertCell().textContent = typeof y==="number" ? Cientifica.escrever(y) : y ?? "não existe"
    }
    p.append(tabela)
  }
  mostrar.curva = (p,r) => {
    Graficos.limpar()
    if (!r.trechos.length) {
      p.append("Nenhum ponto encontrado nesta faixa.")
      return
    }
    const alvo = texto("div","")
    p.append(alvo)
    if (porId("analise").hidden) alvo.dataset.pendente = "sim"
    else Graficos.funcao(alvo,r)
    p.append(texto("small","Círculos vazios indicam furos. Pontos cheios indicam zeros, f(0) ou pontos isolados. Tracejados indicam assíntotas."))
    for (const reta of new Set(r.retas.map(item => item[2]))) p.append(formula(reta))
    if (r.verticais.length) p.append(texto("p",dados.variavel+" ≈ "+r.verticais.map(v => Cientifica.escrever(v)).join("; ")))
  }
  function atualizar(formulario,acao) {
    porId(formulario).onsubmit = evento => {
      evento.preventDefault()
      analisar([acao])
    }
    porId(formulario).oninput = () => limparSecao(acao)
  }
  atualizar("faixa","curva")
  atualizar("intervalo","tabela")
  function zoom(fator) {
    try {
      const a = ler("inicio")
      const b = ler("fim")
      const centro = (a+b)/2
      const metade = (b-a)*fator/2
      porId("inicio").value = String(centro-metade).replace(".",",")
      porId("fim").value = String(centro+metade).replace(".",",")
      analisar(["curva"])
    } catch (erro) {
      porId("curva").textContent = erro.message
    }
  }
  porId("aproximar").onclick = () => zoom(0.5)
  porId("afastar").onclick = () => zoom(2)
  porId("grau").onclick = () => pressionar("°")
  porId("minutos").onclick = () => pressionar("′")
  porId("segundos").onclick = () => pressionar("″")
  function colar(alvo, aviso) {
    alvo.addEventListener("paste",evento => {
      const entrada = evento.clipboardData.getData("text/plain").trim()
      if (!entrada) return
      evento.preventDefault()
      evento.stopImmediatePropagation()
      try {
        const latex = Operacoes.reler(entrada)
        alvo.insert(alvo===campo ? Operacoes.macros(latex) : latex,{format:"latex"})
        alvo.dispatchEvent(new Event("input",{bubbles:true}))
      } catch (falha) {
        if (alvo===campo) {
          versao++
          atual = null
          exato.replaceChildren()
          resultado.replaceChildren()
          porId("usadas").replaceChildren()
        }
        aviso.textContent = falha.message
      }
    },true)
  }
  colar(campo,erro)
  colar(funcao,estado)
  colar(ponto,porId("limite"))
  function exemplos(id,alvo,itens) {
    const lugar = porId(id)
    const menu = document.createElement("select")
    menu.add(new Option("Escolha um exemplo",""))
    itens.forEach(([nome],i) => menu.add(new Option(nome,String(i))))
    const rotulo = texto("label","Exemplos ")
    rotulo.append(menu)
    const aviso = texto("small","")
    aviso.setAttribute("role","status")
    async function copiar(latex) {
      if (!alvo.value) {
        aviso.textContent = "Digite uma expressão antes de copiar."
        return
      }
      const valor = latex ? Operacoes.comChaves(alvo.value) : Operacoes.textual(alvo.value)
      try {
        await navigator.clipboard.writeText(valor)
        aviso.textContent = "Expressão copiada."
      } catch {
        const manual = document.createElement("textarea")
        manual.setAttribute("aria-label","Expressão para copiar")
        manual.value = valor
        aviso.replaceChildren("Selecione e copie com Ctrl+C.",manual)
        manual.select()
      }
    }
    lugar.className = "linha"
    lugar.append(rotulo,botao("Copiar em texto",() => copiar(false)),botao("Copiar em LaTeX",() => copiar(true)),aviso)
    menu.onchange = () => {
      if (!menu.value) return
      const [,latex,x] = itens[Number(menu.value)]
      alvo.value = alvo===campo ? Operacoes.macros(latex) : latex
      alvo.dispatchEvent(new Event("input",{bubbles:true}))
      aviso.textContent = ""
      menu.value = ""
      if (x) {
        variavel.replaceChildren(new Option(x,x))
        analisar(ordem,true)
      }
    }
  }
  exemplos("exemplosContas",campo,Operacoes.exemplos)
  exemplos("exemplosFuncoes",funcao,Operacoes.funcoes)
})()

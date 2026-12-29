const Tela = (() => {
  const buscar = id => document.getElementById(id)
  const area = buscar("area")
  const dados = {}
  const nomes = "ABCDFGH"
  const paginas = {}
  const acoes = []
  let quantidade = 2
  let pagina
  let versao = 0

  function criar(tipo, texto = "", classe = "") {
    const item = document.createElement(tipo)
    item.textContent = texto
    item.className = classe
    return item
  }

  function botao(texto, executar, descricao = texto) {
    const item = criar("button", texto)
    item.type = "button"
    item.title = descricao
    item.setAttribute("aria-label", descricao)
    item.onclick = executar
    return item
  }

  function campo(rotulo, valor, tipo = "input") {
    const item = criar(tipo)
    item.value = valor
    item.setAttribute("aria-label", rotulo)
    item.title = rotulo
    return item
  }

  function linha(...itens) {
    const grupo = criar("div", "", "barra")
    grupo.append(...itens)
    return grupo
  }

  function nova(m = 3, n = 3, origem = []) {
    return Array.from({length:m}, (_, i) =>
      Array.from({length:n}, (_, j) => origem[i]?.[j] ?? ""))
  }

  function limparErro() {
    buscar("erro").textContent = ""
    document.querySelectorAll("[aria-invalid]").forEach(c => c.removeAttribute("aria-invalid"))
    area.querySelectorAll("[role=alert]").forEach(c => c.textContent = "")
  }

  function erro(mensagem, nome) {
    const posicao = mensagem.match(/linha (\d+), coluna (\d+)/)
    const alvo = mensagem.match(/Matriz ([A-H]),/)?.[1] || nome
    const local = buscar("erro" + alvo) || buscar("erro")
    local.textContent = mensagem
    if (posicao && !buscar("erro"+alvo)?.parentElement.querySelector("textarea:not([hidden])")) {
      const celula = buscar([alvo,posicao[1],posicao[2]].join("-"))
      celula?.setAttribute("aria-invalid","true")
      celula?.focus()
    }
    local.scrollIntoView({block:"nearest"})
  }

  async function pedir(pedido, receber, nome) {
    limparErro()
    const numero = ++versao
    buscar("cancelar").hidden = false
    try {
      const resposta = await Motor.pedir(pedido)
      if (numero !== versao) return
      if (resposta.erro) erro(resposta.erro,nome)
      else receber(resposta)
    } catch (e) {
      if (numero === versao) erro(e.message,nome)
    } finally {
      if (numero === versao) buscar("cancelar").hidden = true
    }
  }

  const passado = []
  const futuro = []
  function foto() {
    return {dados:structuredClone(dados),quantidade}
  }

  function registrar() {
    passado.push(foto())
    if (passado.length>100) passado.shift()
    futuro.length = 0
  }

  function voltar(de,para) {
    if (!de.length) return
    para.push(foto())
    const estado = de.pop()
    quantidade = estado.quantidade
    for (const nome of Object.keys(dados)) delete dados[nome]
    Object.assign(dados,estado.dados)
    renderizar()
  }

  function substituir(nome, valores) {
    dados[nome] = valores
    renderizar()
  }

  function mover(evento, tabela, indice) {
    const largura = tabela.rows[0].cells.length
    const saltos = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-largura,ArrowDown:largura,Enter:1," ":1}
    if (evento.key === "Backspace" && !evento.target.value) saltos.Backspace = -1
    if (!(evento.key in saltos)) return
    // As setas para os lados andam dentro da célula e só saem dela pela ponta.
    const {selectionStart,selectionEnd,value} = evento.target
    const inteira = selectionStart===0 && selectionEnd===value.length
    if (evento.key==="ArrowLeft" && !inteira && selectionEnd>0) return
    if (evento.key==="ArrowRight" && !inteira && selectionStart<value.length) return
    evento.preventDefault()
    const proxima = tabela.querySelectorAll("input")[indice + saltos[evento.key]]
    proxima?.focus()
    proxima?.select()
  }

  function colar(nome, texto) {
    pedir({acao:"grade",texto}, r => {
      registrar()
      substituir(nome,r.linhas)
    },nome)
  }

  function tabelaDe(nome) {
    const tabela = criar("table")
    const valores = dados[nome]
    valores.forEach((linha,i) => {
      const tr = tabela.insertRow()
      linha.forEach((valor,j) => {
        const c = campo(nome + ", linha " + (i+1) + ", coluna " + (j+1),valor)
        c.id = [nome,i+1,j+1].join("-")
        c.autocomplete = "off"
        c.oninput = () => {
          limparErro()
          registrar()
          linha[j] = c.value
        }
        c.onkeydown = e => mover(e,tabela,i*linha.length+j)
        c.onpaste = e => {
          const texto = e.clipboardData.getData("text")
          if (!/[\t\n;]|\\begin|\{\{|\d +\d/.test(texto)) return
          e.preventDefault()
          colar(nome,texto)
        }
        tr.insertCell().append(c)
      })
    })
    return tabela
  }

  function dimensao(nome, eixo) {
    const valores = dados[nome]
    const medidas = [valores.length,valores[0].length]
    const titulo = eixo ? "Colunas" : "Linhas"
    function mudar(delta) {
      const item = botao(delta > 0 ? "+" : "−", () => {
        registrar()
        medidas[eixo] += delta
        substituir(nome,nova(...medidas,valores))
      },(delta > 0 ? "Aumentar " : "Diminuir ") + titulo.toLowerCase() + " de " + nome)
      item.disabled = medidas[eixo] + delta < 1 || medidas[eixo] + delta > 10
      return item
    }
    return linha(criar("small",titulo),mudar(-1),String(medidas[eixo]),mudar(1))
  }

  function matriz(nome) {
    const valores = dados[nome] ??= nova()
    const bloco = criar("section","","painel")
    const grade = criar("div","","grade")
    grade.append(tabelaDe(nome))
    const texto = campo("Texto de " + nome,"","textarea")
    texto.className = "pendente"
    texto.hidden = true
    const cancelarTexto = botao("Voltar sem aplicar",renderizar)
    cancelarTexto.hidden = true
    const aviso = criar("div")
    aviso.id = "erro" + nome
    aviso.setAttribute("role","alert")
    function alternar() {
      if (!texto.hidden) return colar(nome,texto.value)
      texto.value = valores.flat().some(Boolean) ? valores.map(l => l.map(x=>x||"0").join("\t")).join("\n") : ""
      cancelarTexto.hidden = false
      grade.hidden = true
      texto.hidden = false
      troca.textContent = "Aplicar às células"
      texto.focus()
    }
    const troca = botao("Texto",alternar,"Alternar entre células e texto de " + nome)
    bloco.append(linha(criar("h2","Matriz " + nome),troca,
      botao("Limpar",()=>{
        registrar()
        substituir(nome,nova(valores.length,valores[0].length))
      },"Limpar " + nome)),
      linha(dimensao(nome,0),dimensao(nome,1)),grade,texto,cancelarTexto,aviso)
    if (pagina === "operacoes") acoes.forEach(f => f(bloco,nome))
    return bloco
  }

  function operacoes() {
    const dupla = criar("div","","dupla")
    const meio = criar("div","","meio")
    meio.id = "meio"
    meio.append(botao("A↔B",()=>{
      registrar()
      const anterior = dados.A
      dados.A = dados.B
      substituir("B",anterior)
    }))
    dupla.append(matriz("A"),meio,matriz("B"))
    area.append(dupla)
    for (const nome of nomes.slice(2,quantidade)) area.append(matriz(nome))
    if (quantidade < nomes.length) area.append(botao("+ Matriz",()=>{
      registrar()
      quantidade++
      renderizar()
    }))
  }

  function renderizar() {
    limparErro()
    area.replaceChildren()
    const links = [...buscar("menu").children]
    const atual = links.find(a=>a.hash===location.hash) || links[0]
    pagina = atual.hash.slice(1)
    for (const link of links) {
      link.removeAttribute("aria-current")
      if (link===atual) link.setAttribute("aria-current","page")
    }
    if (paginas[pagina]) paginas[pagina]()
    else area.append(matriz("A"))
    if (pagina!=="sistemas") area.append(linha(botao("Desfazer",()=>voltar(passado,futuro)),botao("Refazer",()=>voltar(futuro,passado))))
  }

  paginas.operacoes = operacoes
  buscar("cancelar").onclick = () => Motor.cancelar()
  Motor.aoMudar(s => buscar("estado").textContent = ({
    carregando:"Carregando Python…",calculando:"Calculando…",pronto:"",falhou:"Falha ao carregar."
  })[s])
  addEventListener("hashchange",renderizar)
  renderizar()
  return {registrar,mover,buscar,area,dados,paginas,acoes,criar,botao,campo,linha,nova,erro,pedir,substituir,matriz,renderizar}
})()





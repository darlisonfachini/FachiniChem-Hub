const Comparar = (() => {
  const {criar,obter,mostrar,medida,limite,unidade,numero} = Formato
  const grupo = new Set()
  let chave = "massa"
  let indice = 6
  let eixo
  const propriedades = Calculo.propriedades
  const nome = id => propriedades[id][0]
  const ordem = () => [chave,...Object.keys(propriedades).filter(id=>id!==chave)]
  function botao(area,item) {
    const adicionar = criar("button")
    adicionar.id = "adicionar"
    adicionar.dataset.z = item.Z
    adicionar.onclick = () => {
      if (grupo.has(item)) grupo.delete(item)
      else if (grupo.size<4) grupo.add(item)
      tabela()
    }
    area.prepend(adicionar)
    rotulo(adicionar,item)
  }
  function rotulo(adicionar,item) {
    adicionar.disabled = !grupo.has(item) && grupo.size===4
    adicionar.textContent = grupo.has(item) ? "Remover da comparação" : "+ Comparar " + item.simbolo
  }
  function linha(tabela,campos,titulo=false) {
    const tr = criar("tr")
    campos.forEach((texto,i)=>{
      const celula = criar(titulo || i===0 ? "th" : "td",texto)
      tr.append(celula)
    })
    tabela.append(tr)
    return tr
  }
  function tabela() {
    const controle = obter("adicionar")
    if (controle) rotulo(controle,DADOS_ELEMENTOS[controle.dataset.z-1])
    const itens = [...grupo]
    const valido = Calculo.comparavel(grupo.size)
    obter("baixarGrupo").disabled = !valido
    const lista = obter("lista")
    lista.replaceChildren()
    for (const item of itens) {
      const remover = criar("button",item.simbolo+" ×")
      remover.setAttribute("aria-label","Remover "+item.nome)
      remover.onclick = () => {
        grupo.delete(item)
        tabela()
      }
      lista.append(remover)
    }
    const quadro = obter("comparacao")
    quadro.replaceChildren()
    if (!valido) {
      quadro.append(criar("p","Use o botão no painel do elemento para comparar de 2 a 4 elementos."))
      return
    }
    const tabela = criar("table")
    linha(tabela,["Propriedade",...itens.map(item=>item.Z+" · "+item.nome)],true)
    for (const id of ordem()) {
      const tr = linha(tabela,[nome(id),...itens.map(item=>mostrar(item,id))])
      itens.forEach((item,i)=>{
        const nota = limite(item,id)
        if (nota) tr.cells[i+1].append(criar("small",nota))
      })
    }
    quadro.append(tabela)
  }
  function baixar(comparacao) {
    const colunas = comparacao ? ordem() : [chave]
    const itens = comparacao ? [...grupo] : DADOS_ELEMENTOS
    const titulos = colunas.map(id=>nome(id)+(unidade(id) ? " ("+unidade(id)+")" : ""))
    const linhas = [["Z","Símbolo","Elemento",...titulos]]
    for (const item of itens) {
      const valores = colunas.map(id=>medida(item,id) ?? (id==="massa" ? mostrar(item,id) : ""))
      linhas.push([item.Z,item.simbolo,item.nome,...valores])
    }
    const arquivo = new Blob([Calculo.csv(linhas)],{type:"text/csv;charset=utf-8"})
    const link = criar("a")
    link.href = URL.createObjectURL(arquivo)
    link.download = (comparacao ? "comparacao" : chave)+".csv"
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  function svg(tipo,atributos,texto) {
    const no = document.createElementNS("http://www.w3.org/2000/svg",tipo)
    for (const [id,valor] of Object.entries(atributos)) no.setAttribute(id,valor)
    if (texto!=null) no.textContent = texto
    obter("curva").append(no)
    return no
  }
  const x = z => 86+(z-1)*7
  function indicar(z) {
    indice = Math.min(118,Math.max(1,z))
    if (!eixo) return
    const item = DADOS_ELEMENTOS[indice-1]
    const valor = medida(item,chave)
    const texto = "Z = "+indice+" · "+item.nome+" · "+(valor==null ? "sem dado" : mostrar(item,chave))
    obter("leitura").textContent = texto+" "+limite(item,chave)
    const grafico = obter("curva")
    grafico.setAttribute("aria-valuenow",indice)
    grafico.setAttribute("aria-valuetext",texto)
    obter("cursor").setAttribute("x1",x(indice))
    obter("cursor").setAttribute("x2",x(indice))
  }
  function grafico() {
    let valores = DADOS_ELEMENTOS.map(item=>medida(item,chave))
    const log = obter("propriedade").value!=="familia" && obter("escala").selectedIndex===1
    if (log) valores = valores.map(valor=>valor>0 ? valor : null)
    const conhecidos = valores.filter(valor=>valor!=null)
    const min = Math.min(...conhecidos)
    const max = Math.max(...conhecidos)
    eixo = valor => 240-200*Calculo.escala(valor,min,max,log)
    obter("tipoEscala").textContent = log ? "Escala logarítmica" : "Escala linear"
    obter("curva").replaceChildren()
    obter("tituloGrafico").textContent = nome(chave)+(unidade(chave) ? " ("+unidade(chave)+")" : "")+" por número atômico"
    for (const valor of Calculo.marcas(min,max,log)) {
      svg("line",{x1:86,x2:905,y1:eixo(valor),y2:eixo(valor)})
      svg("text",{x:77,y:eixo(valor)+4,"text-anchor":"end"},chave==="descoberta" ? valor : numero(valor,null,3,true))
    }
    for (const item of DADOS_ELEMENTOS) {
      if (item.Z>1 && DADOS_ELEMENTOS[item.Z-2].periodo===item.periodo) continue
      const inicio = x(item.Z)
      svg("line",{x1:inicio,x2:inicio,y1:30,y2:240})
      svg("text",{x:inicio,y:20},item.periodo)
      svg("text",{x:inicio,y:260},item.Z)
    }
    svg("text",{x:10,y:20},"Período")
    svg("text",{x:905,y:260,"text-anchor":"end"},"118 · Z")
    for (const grupo of Calculo.segmentos(valores)) {
      const pontos = grupo.map(([z,v])=>x(z)+","+eixo(v)).join(" ")
      svg("polyline",{points:pontos})
      for (const [z,v] of grupo) svg("circle",{cx:x(z),cy:eixo(v),r:2.5})
    }
    svg("line",{id:"cursor",y1:30,y2:240})
    indicar(indice)
  }
  function atualizar(id,item,modo) {
    chave = id
    indice = item.Z
    obter("tendencia").hidden = modo!=="propriedades"
    tabela()
    if (modo==="propriedades") grafico()
  }
  function iniciar() {
    obter("baixarGrupo").onclick = ()=>baixar(true)
    obter("baixar").onclick = ()=>baixar(false)
    const curva = obter("curva")
    curva.onpointermove = evento => {
      const ponto = new DOMPoint(evento.clientX,evento.clientY).matrixTransform(curva.getScreenCTM().inverse())
      indicar(Math.round((ponto.x-86)/7)+1)
    }
    curva.onkeydown = evento => {
      const destino = {Home:1,End:118,ArrowLeft:indice-1,ArrowRight:indice+1,ArrowUp:indice+1,ArrowDown:indice-1}[evento.key]
      if (destino==null) return
      evento.preventDefault()
      indicar(destino)
    }
  }
  return {botao,atualizar,iniciar,indicar}
})()

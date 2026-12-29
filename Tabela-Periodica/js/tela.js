const Tela = (() => {
  const {obter,criar,dado,numero,medida,mostrar,limite} = Formato
  const elementos = DADOS_ELEMENTOS
  const familias = {
    alcalino:["Alcalinos","#ff9b71"], alcalinoterroso:["Alcalinoterrosos","#f2c14e"],
    transicao:["Transição","#7fb2e5"], "outro-metal":["Outros metais","#8fd3c8"],
    semimetal:["Semimetais","#b5d66a"], "nao-metal":["Não metais","#7ddc8c"],
    halogenio:["Halogênios","#5ad1e6"], "gas-nobre":["Gases nobres","#c3a2f2"],
    lantanideo:["Lantanídeos","#f29bc1"], actinideo:["Actinídeos","#e58a8a"],
    indefinida:["Indefinida","#a09a94"]
  }
  const estados = {S:["Sólido","#c9c5c0"],L:["Líquido","#7fb2e5"],G:["Gás","#7ddc8c"],"?":["Desconhecido","#ff9b71"]}
  const modos = {rmn:Rmn,isotopos:Isotopos,eletrons:Eletrons}
  // Na Wikipédia em português estes nomes levam a outro assunto.
  const ambiguos = ["índio","mercúrio","rádio","tântalo"]
  const casas = new Map()
  let fixo = elementos[5]
  let modo = "propriedades"
  let temperatura = 298.15
  let conjunto = ""
  const chave = () => obter("propriedade").value
  const numerica = () => modo === "propriedades" && chave() !== "familia"
  const principal = () => chave() === "familia" ? "massa" : chave()
  function artigo(item) {
    const titulo = item.nome + (ambiguos.includes(item.nome) ? "_(elemento_químico)" : "")
    return "https://pt.wikipedia.org/wiki/" + encodeURIComponent(titulo)
  }
  function resumir(item) {
    const familia = familias[item.familia][0]
    if (modo !== "propriedades") {
      Resumo.mostrar(item,familia,modos[modo].resumo(item))
      return
    }
    const estado = estados[Calculo.estado(item,temperatura)][0]
    Resumo.mostrar(item,familia + " · " + estado,Resumo.propriedades(item,principal()))
  }
  function painel(item) {
    resumir(item)
    const area = obter("painel")
    area.replaceChildren(criar("h2",item.Z + " · " + item.simbolo + " · " + item.nome))
    area.scrollTop = 0
    area.append(criar("p",familias[item.familia][0] + " · Período " + item.periodo + " · Bloco " + item.bloco))
    if (modo === "propriedades") {
      const estado = Calculo.estado(item,temperatura)
      if (temperatura != null) dado(area,"Estado a " + numero(temperatura,2,null,true) + " K",estados[estado][0],false,limite(item,"ebulicao"))
      const ordem = [principal(),...Object.keys(Calculo.propriedades).filter(nome=>nome!==principal())]
      for (const nome of ordem) {
        const titulo = item.sublima && nome === "ebulicao" ? "Sublimação" : Calculo.propriedades[nome][0]
        dado(area,titulo,mostrar(item,nome),nome===principal(),limite(item,nome))
      }
    } else modos[modo].painel(area,item)
    const link = criar("a","Wikipédia ↗")
    link.href = artigo(item)
    link.target = "_blank"
    link.rel = "noreferrer"
    area.append(link)
    Comparar.botao(area,item)
  }
  function guardar() {
    location.hash = [modo,chave(),fixo.simbolo].join("/")
  }
  function selecionar(item) {
    fixo = item
    selecionarSemHistorico()
    painel(item)
    Comparar.indicar(item.Z)
    guardar()
  }
  function posicao(item) {
    if (Calculo.incluido(item.Z,57,71)) return [9,item.Z-54]
    if (Calculo.incluido(item.Z,89,103)) return [10,item.Z-86]
    return [item.periodo,item.grupo]
  }
  function navegar(evento,item) {
    const sentido = {ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[evento.key]
    if (!sentido) return
    evento.preventDefault()
    let [linha,coluna] = posicao(item)
    while (linha>=1 && linha<=10 && coluna>=1 && coluna<=18) {
      linha += sentido[0]
      coluna += sentido[1]
      const destino = elementos.find(outro => {
        const [y,x] = posicao(outro)
        return y===linha && x===coluna
      })
      if (destino) {
        casas.get(destino).focus()
        return
      }
    }
  }
  function colocar(no,linha,coluna) {
    no.style.gridRow = linha+1
    no.style.gridColumn = coluna+1
    obter("grade").append(no)
  }
  function filtro(tipo,valor,nome,cor) {
    const botao = criar("button",nome)
    botao.dataset.conjunto = tipo + "-" + valor
    botao.setAttribute("aria-label",tipo + " " + nome)
    if (cor) {
      const marca = criar("i")
      marca.style.background = cor
      botao.prepend(marca)
    }
    botao.onclick = () => {
      conjunto = conjunto === botao.dataset.conjunto ? "" : botao.dataset.conjunto
      pintar()
    }
    return botao
  }
  function montar() {
    for (let grupo=1;grupo<=18;grupo++) colocar(filtro("grupo",grupo,grupo),0,grupo)
    for (let periodo=1;periodo<=7;periodo++) colocar(filtro("período",periodo,periodo),periodo,0)
    colocar(criar("span","57–71","intervalo"),6,3)
    colocar(criar("span","89–103","intervalo"),7,3)
    colocar(criar("div"),8,1)
    for (const item of elementos) {
      const casa = criar("button",null,"casa")
      casa.id = "z" + item.Z
      casa.onclick = () => selecionar(item)
      casa.onmouseenter = () => painel(item)
      casa.onfocus = () => painel(item)
      casa.onkeydown = evento => navegar(evento,item)
      casas.set(item,casa)
      colocar(casa,...posicao(item))
      obter("nomes").append(new Option(item.simbolo + " · " + item.Z,item.nome))
    }
    obter("grade").onmouseover = evento => {
      if (!evento.target.closest(".casa")) painel(fixo)
    }
    obter("grade").onmouseleave = () => painel(fixo)
    obter("grade").onfocusout = evento => {
      if (obter("grade").contains(evento.relatedTarget)) return
      if (obter("painel").contains(evento.relatedTarget)) return
      painel(fixo)
    }
  }
  function faixa() {
    const ler = (nome,padrao) => obter(nome).value.trim() ? Calculo.lerNumero(obter(nome).value) : padrao
    const inicio = ler("minimo",-Infinity)
    const fim = ler("maximo",Infinity)
    let erro = ""
    if (inicio == null || fim == null) erro = "Digite limites numéricos ou deixe os campos em branco."
    else if (inicio>fim) erro = "O mínimo deve ser menor ou igual ao máximo."
    obter("erroFaixa").textContent = numerica() ? erro : ""
    return {inicio,fim,erro}
  }
  function legendaFamilias(area) {
    for (const [id,[nome,cor]] of Object.entries(familias)) area.append(filtro("família",id,nome,cor))
  }
  function legenda() {
    const area = obter("legenda")
    area.replaceChildren()
    if (modo !== "propriedades") {
      modos[modo].legenda(area)
      if (modo !== "rmn") legendaFamilias(area)
      return
    }
    if (!numerica()) {
      legendaFamilias(area)
      return
    }
    const log = obter("escala").selectedIndex===1
    const validos = elementos.filter(item=>medida(item,chave())!=null)
    const lista = validos.filter(item=>!log || medida(item,chave())>0)
    lista.sort((a,b)=>medida(a,chave())-medida(b,chave()))
    const primeiro = lista[0]
    const ultimo = lista.at(-1)
    area.append(mostrar(primeiro,chave(),true),criar("div",null,"barra"),mostrar(ultimo,chave(),true)," · — sem dado")
    if (validos.length!==lista.length) area.append(criar("small","Valores zero ou negativos ficam fora da escala logarítmica."))
    return {min:medida(primeiro,chave()),max:medida(ultimo,chave()),log}
  }
  function pintarCasa(casa,item,escala) {
    const cabeca = criar("span",item.Z,"cabeca")
    let tinta = familias[item.familia][1]
    let texto = ""
    let simbolo = item.simbolo
    casa.style.color = ""
    casa.classList.remove("ausente")
    if (modo === "propriedades") {
      texto = mostrar(item,chave(),true)
      const estado = Calculo.estado(item,temperatura)
      const letra = criar("em",estado)
      letra.style.setProperty("--cor",estados[estado][1])
      letra.title = estados[estado][0]
      cabeca.append(letra)
      if (escala) {
        const fator = Calculo.escala(medida(item,chave()),escala.min,escala.max,escala.log)
        if (fator == null) tinta = null
        else {
          tinta = "rgb(" + [43+212*fator,42+113*fator,40+73*fator].join(",") + ")"
          if (fator>0.53) casa.style.color = "#100f0e"
        }
      }
    } else {
      const info = modos[modo].casa(item)
      texto = info.texto
      simbolo = info.simbolo ?? simbolo
      tinta = info.cor === undefined ? tinta : info.cor
    }
    if (!tinta) casa.classList.add("ausente")
    casa.style.setProperty("--tinta",escala ? tinta : "color-mix(in srgb," + tinta + " 24%,var(--painel))")
    casa.replaceChildren(cabeca,criar("b",simbolo),criar("span",item.nome,item.nome.length>10?"longo":""),criar("strong",texto))
    casa.setAttribute("aria-label",[item.Z,simbolo,item.nome,texto,cabeca.querySelector("em")?.title].filter(Boolean).join(" · "))
  }
  function pintar() {
    const {inicio,fim,erro} = faixa()
    for (const botao of document.querySelectorAll("[data-conjunto]")) botao.setAttribute("aria-pressed",botao.dataset.conjunto===conjunto)
    for (const [item,casa] of casas) {
      const grupo = ["grupo-"+item.grupo,"período-"+item.periodo,"família-"+item.familia]
      const fora = numerica() && (erro || (inicio!==-Infinity || fim!==Infinity) && !Calculo.incluido(medida(item,chave()),inicio,fim))
      casa.classList.toggle("apagado",Boolean(fora || conjunto && !grupo.includes(conjunto)))
    }
  }
  function atualizar() {
    for (const botao of document.querySelectorAll("[data-modo]")) botao.setAttribute("aria-pressed",botao.dataset.modo===modo)
    for (const controle of document.querySelectorAll("[data-controle]")) controle.hidden = controle.dataset.controle!==modo
    obter("opcoes").hidden = modo!=="propriedades"
    obter("temperatura").hidden = modo!=="propriedades"
    obter("faixa").hidden = !numerica()
    const escala = legenda()
    for (const [item,casa] of casas) pintarCasa(casa,item,escala)
    pintar()
    painel(fixo)
    Comparar.atualizar(principal(),fixo,modo)
  }
  function limpar() {
    conjunto = ""
    obter("minimo").value = ""
    obter("maximo").value = ""
  }
  function restaurar() {
    const destino = Calculo.endereco(location.hash)
    modo = destino && modos[destino.modo] ? destino.modo : "propriedades"
    fixo = destino?.elemento ?? elementos[5]
    obter("propriedade").value = destino?.chave ?? "familia"
    limpar()
    atualizar()
    selecionarSemHistorico()
    if (!destino) return
    const grade = obter("rolagem")
    grade.scrollLeft = casas.get(fixo).offsetLeft-grade.offsetLeft-grade.clientWidth/2
  }
  function selecionarSemHistorico() {
    for (const [item,casa] of casas) {
      casa.tabIndex = item===fixo ? 0 : -1
      casa.setAttribute("aria-pressed",item===fixo)
    }
  }
  function ajustarTemperatura(id) {
    const entrada = Calculo.lerNumero(obter(id).value)
    const valor = entrada==null ? null : id==="celsius" ? Calculo.kelvin(entrada) : entrada
    temperatura = Calculo.temperaturaValida(valor) ? valor : null
    obter("erroTemperatura").textContent = temperatura==null ? "Use 0 a 6000 K ou −273,15 a 5726,85 °C." : ""
    for (const campo of ["kelvin","celsius"]) {
      if (campo!==id) obter(campo).value = temperatura==null ? "" : numero(campo==="kelvin" ? temperatura : Calculo.celsius(temperatura),6,null,true)
    }
    if (temperatura!=null) obter("controle").value = temperatura
    atualizar()
  }
  for (const [id,[nome]] of Object.entries(Calculo.propriedades)) obter("propriedade").append(new Option(nome,id))
  for (const id of ["kelvin","celsius","controle"]) obter(id).oninput = () => ajustarTemperatura(id)
  for (const id of ["minimo","maximo"]) obter(id).oninput = pintar
  for (const id of ["propriedade","termica","energia","escala"]) obter(id).onchange = () => {
    limpar()
    atualizar()
    guardar()
  }
  for (const botao of document.querySelectorAll("[data-modo]")) botao.onclick = () => {
    modo = botao.dataset.modo
    limpar()
    atualizar()
    guardar()
  }
  obter("pesquisa").onsubmit = evento => {
    evento.preventDefault()
    const item = Calculo.buscar(obter("busca").value)
    obter("erroBusca").textContent = item ? "" : "Use o nome, o símbolo ou um número de 1 a 118."
    if (!item) {
      obter("painel").replaceChildren()
      return
    }
    selecionar(item)
    casas.get(item).scrollIntoView({block:"nearest",inline:"center"})
  }
  obter("fontes").onclick = () => obter("origens").showModal()
  window.onhashchange = () => {
    if (location.hash !== "#" + [modo,chave(),fixo.simbolo].join("/")) restaurar()
  }
  montar()
  Eletrons.iniciar(atualizar)
  Isotopos.iniciar(atualizar)
  Rmn.iniciar(atualizar)
  Comparar.iniciar()
  restaurar()
  return {}
})()

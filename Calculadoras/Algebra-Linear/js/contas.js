const Contas = (() => {
  const {buscar,area,dados,paginas,acoes,criar,botao,campo,linha,erro,pedir,substituir} = Tela
  const historico = buscar("historico")
  const lista = criar("section")
  const ferramentas = linha(criar("h2","Resultados"),botao("Limpar resultados",()=>lista.replaceChildren()))
  historico.append(ferramentas,lista)
  const funcoes = ["traco(A)","A⊗B","(A|B)"]
  const atalhos = {Transposta:"transposta"}
  const extras = []
  const expressao = campo("Expressão","")
  expressao.id = "expressao"
  expressao.placeholder = "2A+3B"
  const opcoes = campo("Outras funções","","select")
  opcoes.onchange = () => {
    if (opcoes.value) expressao.value = opcoes.value
    opcoes.selectedIndex = 0
    expressao.focus()
  }

  function enviar(texto,executar) {
    const b = botao(texto,()=>{})
    b.type = "submit"
    const form = criar("form")
    form.onsubmit = e => {
      e.preventDefault()
      executar()
    }
    form.append(b)
    return form
  }

  function resolver(texto,outros={}) {
    const matrizes = Object.fromEntries(Object.entries(dados).filter(([nome])=>texto.includes(nome)))
    calcular({acao:"resolver",texto,matrizes,...outros})
  }

  function calcular(entrada,anterior) {
    if (area.querySelector("textarea.pendente:not([hidden])")) return erro("Aplique o texto às células antes de calcular.")
    const pedido = structuredClone(entrada)
    pedir(pedido,r=>{
      const artigo = criar("article")
      artigo.resposta = r
      artigo.pedido = pedido
      desenhar(artigo)
      if (anterior) anterior.replaceWith(artigo)
      else lista.prepend(artigo)
      artigo.scrollIntoView({block:"start"})
    })
  }

  function detalhes(p,i) {
    const cartao = criar("details")
    cartao.append(criar("summary",(i+1)+"º "+p.titulo))
    cartao.ontoggle = () => {
      if (!cartao.open || cartao.childElementCount>1) return
      cartao.append(criar("p",p.motivo))
      for (const f of p.formulas) cartao.append(Formula.criar(f))
    }
    return cartao
  }

  function mostrarGrupo(artigo,g,i) {
    const bloco = criar("section")
    bloco.append(criar("h3",g.nome))
    if (g.opcoes?.length>1) {
      const abas = linha()
      abas.setAttribute("role","tablist")
      for (const nome of g.opcoes) {
        const b = botao(nome,()=>{
          const p = artigo.pedido
          calcular({...p,escolhas:{...p.escolhas,[i]:nome}},artigo)
        })
        b.setAttribute("role","tab")
        b.setAttribute("aria-selected",String(nome===g.metodo))
        b.onkeydown = e=>{
          if (!["ArrowLeft","ArrowRight"].includes(e.key)) return
          e.preventDefault()
          const indice = g.opcoes.indexOf(nome)+(e.key==="ArrowLeft"?-1:1)
          abas.children[(indice+g.opcoes.length)%g.opcoes.length].focus()
        }
        abas.append(b)
      }
      bloco.append(abas)
    }
    g.passos.forEach((p,j)=>bloco.append(detalhes(p,j)))
    artigo.append(bloco)
  }

  function mostrarParte(artigo,p) {
    const r = artigo.resposta
    const bloco = criar("div","","parte")
    bloco.append(criar("small",p.nome),Formula.criar((r.exata || p.nome==="Polinômio característico"?"": "\\approx ")+Acabamento.decimal(p)))
    const botoes = linha()
    if (p.linhas && p.linhas.length<=10 && p.linhas[0].length<=10) {
      for (const nome of ["A","B"]) botoes.append(botao("Inserir em "+nome,()=>{
        Tela.registrar()
        substituir(nome,structuredClone(p.linhas))
        location.hash="operacoes"
        area.scrollIntoView()
      }))
    }
    extras.forEach(f=>f(botoes,p))
    bloco.append(botoes)
    artigo.append(bloco)
  }

  function desenhar(artigo) {
    const r = artigo.resposta
    artigo.replaceChildren(linha(criar("h3","Entendi assim"),botao("Excluir",()=>artigo.remove())))
    artigo.append(Formula.criar(r.entendi))
    artigo.classList.toggle("incerto",r.confere===false)
    if (!r.exata) artigo.append(criar("p","Aproximado: não há forma exata curta."))
    for (const p of r.partes) mostrarParte(artigo,p)
    for (const a of r.avisos) artigo.append(criar("p",a))
    for (const c of r.condicoes) artigo.append(linha("Vale para",Formula.criar(c)))
    if (r.confere!=null) artigo.append(criar("p",r.confere?"Confere: "+r.prova:"Não foi possível conferir."))
    function abrir(valor) {
      artigo.querySelectorAll("details").forEach(d=>d.open=valor)
    }
    if (r.grupos.some(g=>g.passos.length)) artigo.append(linha(criar("h2","Passo a passo"),
      botao("Abrir todos",()=>abrir(true)),botao("Fechar todos",()=>abrir(false))))
    r.grupos.forEach((g,i)=>mostrarGrupo(artigo,g,i))
  }

  acoes.push((bloco,nome)=>{
    const grupo = linha()
    for (const [titulo,f] of Object.entries(atalhos)) {
      grupo.append(botao(titulo,()=>resolver(f+"("+nome+")"),titulo+" de "+nome))
    }
    for (const [titulo,sinal] of [["Multiplicar por","*"],["Elevar a","^"]]) {
      const x = campo(titulo+" · "+nome,"2")
      x.className = "curto"
      grupo.append(linha(botao(titulo,()=>resolver(nome+sinal+"("+x.value.replace(",",".")+")")),x))
    }
    bloco.append(grupo)
  })

  const inicio = paginas.operacoes
  paginas.operacoes = () => {
    inicio()
    for (const s of ["−","+","×"]) buscar("meio").prepend(botao("A"+s+"B",()=>resolver("A"+s+"B")))
    const form = enviar("=",()=>resolver(expressao.value))
    form.className = "barra"
    const rotulo = criar("label","Expressão")
    rotulo.htmlFor = expressao.id
    opcoes.replaceChildren(new Option("Funções",""),...funcoes.map(x=>new Option(x,x)))
    form.prepend(rotulo,expressao)
    form.append(opcoes)
    area.append(form,criar("small","Em parênteses e chaves, a vírgula separa argumentos. Use ponto decimal nesses casos."))
  }
  Tela.renderizar()
  return {atalhos,funcoes,extras,resolver,calcular,enviar,desenhar,lista,ferramentas}
})()



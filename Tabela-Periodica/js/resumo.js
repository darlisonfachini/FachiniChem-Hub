// Cartão curto com os números do elemento, no vão da tabela (ou acima dela em tela estreita).
const Resumo = (() => {
  const {obter,criar,mostrar} = Formato
  const principais = ["massa","eletronegatividade","raioCovalente","ionizacao","fusao","ebulicao","densidade"]
  function propriedades(item,ativa) {
    const ordem = [ativa,...principais.filter(chave=>chave!==ativa)]
    return ordem.map(chave=>{
      const titulo = item.sublima && chave==="ebulicao" ? "Sublimação" : Calculo.propriedades[chave][0]
      return [titulo,mostrar(item,chave)]
    })
  }
  function par([nome,valor]) {
    const linha = criar("div")
    linha.append(criar("span",nome),criar("b",valor,valor==="sem dado" ? "vazio" : ""))
    return linha
  }
  function mostrarResumo(item,detalhe,pares) {
    const titulo = criar("div",null,"titulo-resumo")
    const nome = criar("div")
    nome.append(criar("strong",item.nome),criar("span",item.Z+" · "+detalhe))
    titulo.append(criar("b",item.simbolo),nome)
    const lista = criar("div",null,"pares")
    lista.append(...pares.map(par))
    obter("resumo").replaceChildren(titulo,lista)
  }
  return {mostrar:mostrarResumo,propriedades}
})()

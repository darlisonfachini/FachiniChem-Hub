const Isotopos = (() => {
  const {obter,criar,dado,numero,expoente} = Formato
  const naturais = () => obter("naturais").selectedIndex===0
  function iniciar(atualizar) {
    obter("naturais").onchange = atualizar
    obter("ordem").onchange = atualizar
  }
  function legenda(area) {
    area.append(naturais() ? "Só naturais · contagem com abundância natural informada." : "Todos · contagem de isótopos conhecidos.")
    if (obter("ordem").selectedIndex) area.append("Estáveis e sem medição aparecem ao final, por A.")
  }
  function casa(item) {
    return {texto:String(Calculo.isotopos(item.Z,naturais(),false).length)}
  }
  function decaimento([modo,relacao,fracao]) {
    const nomes = {A:"alfa","B-":"beta menos","B+":"beta mais ou captura",EC:"captura","e+":"pósitron",SF:"fissão",p:"próton",n:"nêutron"}
    const sinal = relacao && relacao!=="=" ? relacao : ""
    return (nomes[modo] ?? modo) + (fracao==null ? "" : " "+sinal+numero(fracao)+" %")
  }
  function resumo(item) {
    const todos = Calculo.isotopos(item.Z,false,false)
    const comAbundancia = Calculo.isotopos(item.Z,true,false)
    const maior = comAbundancia.reduce((a,b)=>a && a[2]>=b[2] ? a : b,null)
    const estaveis = todos.filter(linha=>linha[3]).length
    return [
      ["Mais abundante",maior ? expoente(maior[0])+item.simbolo+" · "+numero(maior[2],4,null,true)+" %" : "sem dado"],
      ["Naturais",String(comAbundancia.length)],
      ["Estáveis",String(estaveis)],
      ["Conhecidos",String(todos.length)]
    ]
  }
  function painel(area,item) {
    const lista = Calculo.isotopos(item.Z,naturais(),obter("ordem").selectedIndex===1)
    if (!lista.length) area.append(criar("p","Sem abundância natural informada. Escolha Todos para ver os isótopos."))
    for (const linha of lista) {
      const [massa,valor,abundancia,estavel,tempo,unidade,,spin,paridade,modos] = linha
      area.append(criar("h3",expoente(massa)+item.simbolo))
      dado(area,"Massa",valor==null?"sem dado":numero(valor,5)+" u")
      dado(area,"Abundância",abundancia==null?"sem dado":numero(abundancia,4,null,true)+" %")
      const fator = ["Tyear","Pyear","Eyear","Zyear","Yyear"].includes(unidade) ? " × " : " "
      const duracao = tempo==null || estavel ? "" : numero(tempo)+fator
      dado(area,estavel?"Estabilidade":"Meia-vida",duracao+Calculo.vida(linha))
      dado(area,"Spin e paridade",(spin ?? "sem dado") + (paridade ?? ""))
      if (!estavel) dado(area,"Decaimentos",modos.map(decaimento).join(" · ") || "sem dado")
    }
  }
  return {iniciar,legenda,casa,painel,resumo}
})()

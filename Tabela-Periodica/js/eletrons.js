const Eletrons = (() => {
  const {criar,dado,numero,expoente,unidade} = Formato
  function legenda(area) {
    area.append("Elétrons desemparelhados do átomo isolado, não do composto.")
  }
  function casa(item) {
    return {texto:Calculo.eletrons(item).livres + " e⁻"}
  }
  function ionizacoes(area,item) {
    const energias = item.ionizacao
    const medida = unidade("ionizacao")
    area.append(criar("h3","Ionizações · " + medida))
    if (!energias.length) {
      area.append(criar("p","sem dado"))
      return
    }
    const salto = Calculo.salto(energias)
    if (salto) area.append(criar("p","Maior salto absoluto entre a " + salto + "ª e a " + (salto+1) + "ª."))
    if (energias.length===30) area.append(criar("p","Aqui estão só as 30 primeiras energias."))
    const valencia = Calculo.saltoValencia(item)
    if (valencia) {
      const ordem = valencia.valencia
      area.append(criar("p","Da " + ordem + "ª para a " + (ordem+1) + "ª, a energia aumenta " + numero(valencia.razao,1) + " vezes: acabam os elétrons de valência."))
    }
    const maximo = Math.max(...energias)
    energias.forEach((energia,i)=>{
      const linha = criar("div",null,"energia")
      const trilho = criar("div")
      const barra = criar("span")
      barra.style.width = 100*energia/maximo + "%"
      trilho.append(barra)
      const valor = Calculo.converter(energia,"ionizacao",medida)
      linha.append(criar("span",(i+1)+"ª"),trilho,criar("span",numero(valor,medida==="eV"?2:1)+" "+medida))
      area.append(linha)
    })
  }
  const sinal = valor => valor>0 ? "+"+valor : numero(valor)
  function ambiente(coordenacao,spin) {
    const geometrias = {SQ:" quadrado plano",PY:" piramidal"}
    const spins = {HS:", spin alto",LS:", spin baixo"}
    const numeroRomano = coordenacao.replace(/(SQ|PY)$/,"")
    const geometria = geometrias[coordenacao.slice(numeroRomano.length)] ?? ""
    return "coordenação " + numeroRomano + geometria + (spins[spin] ?? "")
  }
  function curta(item) {
    return item.configuracao.replace(/([spdf])(\d+)/g,(_,tipo,quantidade)=>tipo+expoente(quantidade))
  }
  function resumo(item) {
    const {camadas,livres} = Calculo.eletrons(item)
    return [
      ["Desemparelhados",livres+" e⁻"],
      ["Configuração",curta(item)],
      ["Camadas",camadas.join(" · ")],
      ["Oxidação comum",item.oxidacao.map(sinal).join(", ") || "sem dado"],
      ["1ª ionização",Formato.mostrar(item,"ionizacao")]
    ]
  }
  function painel(area,item) {
    const {camadas,subniveis,livres} = Calculo.eletrons(item)
    dado(area,"Desemparelhados",livres+" e⁻",true,"Do átomo isolado, não do composto.")
    dado(area,"Camadas",camadas.join(" · "))
    dado(area,"Oxidação comum",item.oxidacao.map(sinal).join(", ") || "sem dado")
    area.append(criar("h3","Configuração eletrônica"))
    area.append(criar("p",subniveis.map(sub=>sub.nome+expoente(sub.ocupacao)).join(" ")))
    for (const sub of subniveis) {
      const linha = criar("div",null,"orbitais")
      linha.append(criar("b",sub.nome))
      for (const quantidade of sub.caixas) linha.append(criar("span",["","↑","↑↓"][quantidade]))
      area.append(linha)
    }
    ionizacoes(area,item)
    area.append(criar("h3","Raios iônicos"))
    if (!item.raiosIonicos.length) area.append(criar("p","sem dado"))
    for (const [carga,coordenacao,spin,raio] of item.raiosIonicos) {
      dado(area,sinal(carga)+" · "+ambiente(coordenacao,spin),numero(raio,0)+" pm")
    }
  }
  function iniciar() {}
  return {iniciar,legenda,casa,painel,resumo}
})()

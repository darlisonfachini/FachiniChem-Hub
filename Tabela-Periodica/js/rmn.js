const Rmn = (() => {
  const {obter,criar,dado,numero,expoente} = Formato
  const cores = ["#7fb2e5","#f29bc1"]
  const aviso = "Do composto de referência da IUPAC. A frequência da sua amostra muda com o deslocamento."
  const campo = () => Calculo.lerNumero(obter("campo").value)
  const relativa = () => obter("medida").selectedIndex===1
  const simbolo = item => expoente(item.A)+item.simbolo
  function iniciar(atualizar) {
    obter("campo").oninput = atualizar
    obter("medida").onchange = atualizar
  }
  function legenda(area) {
    obter("erroCampo").textContent = Calculo.incluido(campo(),1,2000) ? "" : "Use de 1 a 2000 MHz."
    for (const [indice,nome] of ["Spin 1/2","Quadrupolar"].entries()) {
      const marca = criar("i")
      marca.style.background = cores[indice]
      const rotulo = criar("span")
      rotulo.append(marca,nome)
      area.append(rotulo)
    }
    area.append("— sem dado",criar("small",aviso))
  }
  function quantidade(item,razao,casa=false) {
    const valor = razao ? Calculo.receptividade(item) : Calculo.frequencia(item,campo())
    if (valor==null) return casa ? "—" : "sem dado"
    const texto = razao || item.xiAproximado ? numero(valor,null,3) : numero(valor,casa?1:2)
    return (item.xiAproximado ? "cerca de " : "")+texto+(razao ? "" : " MHz")
  }
  function casa(elemento) {
    const item = Calculo.principal(elemento.Z)
    if (!item) return {texto:"—",cor:null}
    const texto = quantidade(item,relativa(),true)
    return {texto,simbolo:simbolo(item),cor:texto==="—" ? null : cores[Number(item.spin!=="1/2")]}
  }
  function resumo(elemento) {
    const item = Calculo.principal(elemento.Z)
    if (!item) return [["Núcleo mais usado","sem dado"]]
    return [
      ["Frequência de "+simbolo(item),quantidade(item,false)],
      ["Receptividade / ¹³C",quantidade(item,true)],
      ["Spin",item.spin],
      ["Abundância",item.abundancia==null?"sem dado":numero(item.abundancia,4,null,true)+" %"]
    ]
  }
  function painel(area,elemento) {
    const lista = DADOS_NUCLEOS.filter(item=>item.Z===elemento.Z)
    if (!lista.length) area.append(criar("p","Sem núcleo de RMN nos dados fornecidos."))
    for (const item of lista) {
      area.append(criar("h3",simbolo(item)))
      dado(area,"Spin",item.spin)
      dado(area,"Abundância",item.abundancia==null?"sem dado":numero(item.abundancia,4,null,true)+" %")
      const xi = item.xiAproximado ? "cerca de "+numero(item.xi,null,3) : numero(item.xi)
      dado(area,"Ξ",xi+" %")
      dado(area,"Frequência",quantidade(item,false),!relativa()&&!item.xiAproximado,aviso)
      dado(area,"Receptividade / ¹³C",quantidade(item,true),relativa()&&!item.xiAproximado)
    }
  }
  return {iniciar,legenda,casa,painel,resumo}
})()

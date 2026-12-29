const Formato = (() => {
  const obter = id => document.getElementById(id)
  function criar(tipo,texto,classe) {
    const item = document.createElement(tipo)
    if (texto != null) item.textContent = texto
    if (classe) item.className = classe
    return item
  }
  const expoente = valor => String(valor).split("").map(sinal => sinal === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[sinal]).join("")
  const formatos = new Map()
  function decimal(valor,casas) {
    if (!formatos.has(casas)) {
      formatos.set(casas,new Intl.NumberFormat("en-US",{
        useGrouping:false, minimumFractionDigits:casas, maximumFractionDigits:casas
      }))
    }
    return formatos.get(casas).format(valor)
  }
  function numero(valor,casas,significativos,limpar=false) {
    if (valor == null) return "sem dado"
    if (valor < 0) return "−" + numero(-valor,casas,significativos,limpar)
    const modulo = Math.abs(valor)
    if (modulo && (modulo < 0.001 || modulo > 99999 || casas!=null && modulo<0.5*10**(-casas))) {
      const [base,potencia] = valor.toExponential((significativos ?? 3)-1).split("e")
      return base.replace(".",",") + "×10" + expoente(Number(potencia))
    }
    let texto = String(valor)
    if (significativos) texto = valor.toPrecision(significativos)
    else if (casas != null) texto = decimal(valor,casas)
    if (limpar) texto = String(Number(texto))
    if (texto.includes("e")) {
      const [base,potencia] = texto.split("e")
      return base.replace(".",",")+"×10"+expoente(Number(potencia))
    }
    return texto.replace(".",",")
  }
  function unidade(chave) {
    const original = Calculo.propriedades[chave][1]
    if (original === "K") return obter("termica").value
    if (original === "kJ/mol") return obter("energia").value
    return original
  }
  const medida = (item,chave) => Calculo.converter(Calculo.valor(item,chave),chave,unidade(chave))
  function mostrar(item,chave,casa=false) {
    if (chave === "familia") chave = "massa"
    const valor = medida(item,chave)
    if (chave === "massa" && item.massaIsotopo != null && item.massa == null) return "[" + item.massaIsotopo + "]"
    if (valor == null) return casa ? "—" : "sem dado"
    const sufixo = unidade(chave)
    if (chave === "massa") return numero(valor,casa ? 3 : undefined,null,true) + " u"
    if (chave.startsWith("eletronegatividade")) return numero(valor,2)
    if (chave.startsWith("raio")) return numero(valor,0) + " pm"
    if (chave === "descoberta") return String(valor)
    if (["K","°C"].includes(sufixo)) {
      if (casa) return numero(valor,0) + " " + sufixo
      return numero(item[chave],1) + " K · " + numero(Calculo.celsius(item[chave]),1) + " °C"
    }
    if (["kJ/mol","eV"].includes(sufixo)) return numero(valor,Number(!casa)+Number(sufixo==="eV")) + " " + sufixo
    return numero(valor,null,3) + " " + sufixo
  }
  function limite(item,chave) {
    if (chave === "massa" && item.massaIsotopo != null) return "Número de massa de um isótopo de vida longa."
    if (chave === "densidade") return "Perto de 25 °C, gases a 1 atm."
    if (chave === "eletronegatividadeAllen" && item[chave] != null) {
      return "Energia de configuração de " + numero(item[chave],2) + " eV. Muda conforme a tabela consultada."
    }
    if (chave.startsWith("eletronegatividade")) return "Muda conforme a tabela consultada."
    if (chave === "condutividade" && item.Z === 6) return "Do carbono amorfo. A grafita e o diamante conduzem muito mais."
    if (chave === "descoberta" && item.descoberta == null) return "Conhecido antes de haver registro da descoberta."
    if (chave==="fusao" && item.sublima && item.fusao!=null) return "A 1 atm ocorre sublimação. Pressão de fusão não informada."
    if (["fusao","ebulicao"].includes(chave)) return "A 1 atm" + (item.forma ? " · " + item.forma : "")
    return ""
  }
  function dado(painel,nome,valor,ativo=false,nota="") {
    const linha = criar("div",null,ativo && valor !== "sem dado" ? "dado destaque" : "dado")
    linha.append(criar("span",nome),criar("b",valor))
    painel.append(linha)
    if (nota) painel.append(criar("small",nota))
  }
  return {obter,criar,expoente,numero,unidade,medida,mostrar,limite,dado}
})()

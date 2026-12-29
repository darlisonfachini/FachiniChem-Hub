const Testes = (() => {
  const casos = []
  function testar(nome, verificar) {
    casos.push({nome, verificar})
  }
  testar("sen 60°", () => Operacoes.conta("\\sin(60)", "graus").valor === Math.sin(Math.PI / 3))
  testar("π em radianos", () => Operacoes.conta("\\sin(\\pi)", "radianos").valor === 0)
  testar("busca sem acento", () => Operacoes.buscar("atomo").length > 0)
  testar("três algarismos", () => Operacoes.mostrar("3.00e0") === "3,00")
  testar("fótons", () => Cientifica.escrever(Operacoes.conta("\\frac{\\01\\cdot\\11\\cdot\\13}{500\\times10^{-9}}","graus",{algarismos:3}).valor) === "239475,6")
  testar("precisão mínima e máxima", () => Operacoes.precisao("1") === 1 && Operacoes.precisao("15") === 15)
  testar("recusa precisão inválida", () => ["0","16","-1","2,5"].every(v => {
    try {
      Operacoes.precisao(v)
      return false
    } catch {
      return true
    }
  }))
  testar("polar em graus", () => Operacoes.converter(0,2,"graus",true)[1] === 90)
  testar("retangular em grados", () => Math.abs(Operacoes.converter(2,100,"grados",false)[1]-2)<1e-14)
  testar("ângulo indefinido", () => Operacoes.converter(0,0,"radianos",true)[1] === null)
  testar("fração mista negativa", () => Operacoes.forma(-7/3,2) === "−2 1/3")
  testar("graus e minutos", () => Operacoes.forma(30.25,3) === "30° 15′ 0″")
  testar("menos zero", () => Operacoes.forma(-0,1) === "0")
  testar("parâmetro decimal", () => Operacoes.parametros({A_0:"2,5"}).A_0 === "2.5")
  testar("parâmetro vazio", () => {
    try {
      Operacoes.parametros({a:""})
    } catch (erro) {
      return erro.message.includes("a")
    }
    return false
  })
  testar("intervalo numérico", () => Operacoes.aviso(50) === "Procurei só de −50 a 50")
  testar("sem faixa", () => Operacoes.aviso(null) === "")
  testar("exemplo de fótons", () => Cientifica.escrever(Operacoes.conta(Operacoes.exemplos[0][1],"graus").valor) === "239253,1313")
  testar("cópia sem perder a constante", () => Operacoes.codigos("\\cteab\\cdot2") === "\\01\\cdot2")
  testar("cópia de texto", () => Operacoes.reler(Operacoes.textual("\\frac{x}{x}")) === "\\frac{x}{x}")
  testar("tensão", () => Cientifica.escrever(Operacoes.conta("\\02\\cdot298{,}15/\\04\\cdot\\ln(10)","graus").valor) === "0,05915934968")
  testar("RMN", () => Cientifica.escrever(Operacoes.conta("\\32\\cdot11{,}74","graus").valor) === "499,8595971")
  testar("limites de entrada", () => Operacoes.numero("1e308")===1e308 && Operacoes.numero("-1e308")===-1e308)
  testar("recusa valor absurdo", () => {
    try {
      Operacoes.numero("1e309")
      return false
    } catch {
      return true
    }
  })
  testar("segundos no teclado", () => Operacoes.conta("30^{\\circ}15^{\\prime}30^{\\doubleprime}","graus").valor === 3631/120)
  testar("símbolo grego", () => Operacoes.buscar("γ").some(c => c.codigo==="32"))
  testar("tecla de constante desconhecida", () => {
    try {
      Operacoes.macros("\\99")
      return false
    } catch (erro) {
      return erro.message.includes("desconhecido")
    }
  })
  testar("reescrever os exemplos", () => [...Operacoes.exemplos,...Operacoes.funcoes].every(([,f]) => {
    const original = JSON.stringify(Escrita.arvore(f))
    const copia = Operacoes.reler(Operacoes.textual(f))
    return JSON.stringify(Escrita.arvore(copia)) === original
  }))
  testar("número de casas na notação fixa", () => Cientifica.escrever(0,{modo:"fixo",casas:15}) === "0,000000000000000")
  testar("precisão vazia", () => Operacoes.precisao("")===null)
  testar("ângulos notáveis", () => Operacoes.conta("\\tan(\\pi/4)","radianos").valor===1)
  const colado = texto => Operacoes.conta(Operacoes.reler(texto),"graus").valor
  testar("colar texto comum", () => [["2^10",1024],["10^-5",1e-5],["2^(3+1)",16],["sen(30)",0.5],["mdc(12;18)",6],["sqrt(4)",2],["√(9+16)",5],
    ["2*3",6],["log(100)",2],["12,5+1",13.5],["2³",8],["10⁻²",0.01],["2*pi",2*Math.PI]].every(([texto,valor]) => colado(texto)===valor))
  testar("x² vezes 3 não vira x²³ na cópia", () => Operacoes.conta(Operacoes.reler(Operacoes.textual("5^23")),"graus").valor === 75)
  testar("0,1 + 0,2 em fração", () => Operacoes.forma(0.1+0.2,1) === "3/10" && Operacoes.forma(1-0.9,1) === "1/10")
  testar("raiz de 2 não é fração", () => {
    try {
      Operacoes.forma(Math.SQRT2,1)
      return false
    } catch {
      return true
    }
  })
  testar("igual ou aproximado", () => Operacoes.igualdade("\\frac{1}{2}","0,5") && Operacoes.igualdade("- \\frac{7}{10}","−0,7") &&
    Operacoes.igualdade("\\frac{1}{100000}","1 × 10⁻⁵") && !Operacoes.igualdade("\\frac{1}{3}","0,3333333333") && !Operacoes.igualdade("\\sqrt{2}","1,414213562"))
  testar("a cópia em texto volta com o mesmo sentido", () => ["\\operatorname{\\mathrm{sen}}\\left(30\\right)","2\\cos(60)","\\log_2(8)","\\operatorname{mdc}(12;18)",
    "\\ln\\left(e\\right)+1","\\frac{\\frac{1}{2}}{3^2}","5\\operatorname{arcsen}(1)","\\sqrt[3]{27}","2^{3^2}","\\left|-3\\right|","30^{\\circ}"].every(f =>
      colado(Operacoes.textual(f)) === Operacoes.conta(f,"graus").valor))
  testar("sinal de menos copiado da tela", () => Operacoes.numero("−2,5") === -2.5)
  let falhas = 0
  for (const {nome, verificar} of casos) {
    const item = document.createElement("li")
    try {
      if (!verificar()) throw Error("valor diferente")
      item.textContent = "Passou — " + nome
    } catch (erro) {
      falhas++
      item.textContent = nome + " — " + erro.message
    }
    document.querySelector("ol").append(item)
  }
  document.querySelector("p").textContent = casos.length + " testes, " + falhas + " falhas"
})()

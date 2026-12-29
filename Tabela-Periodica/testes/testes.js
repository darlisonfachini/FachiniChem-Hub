const Testes = (() => {
  let total = 0
  let falhas = 0
  function teste(nome, esperado, calcular) {
    total++
    let mensagem = "Passou · " + nome
    try {
      const valor = calcular()
      if (JSON.stringify(valor) !== JSON.stringify(esperado)) {
        throw Error("esperado " + esperado + ", obtido " + valor)
      }
    } catch (erro) {
      falhas++
      mensagem = "FALHOU · " + nome + " · " + erro.message
      console.error(mensagem)
    }
    if (typeof document !== "undefined") {
      const item = document.createElement("li")
      item.textContent = mensagem
      document.querySelector("ol").append(item)
    }
  }
  const elementos = DADOS_ELEMENTOS
  const elemento = simbolo => elementos.find(item => item.simbolo === simbolo)
  teste("números", [0.1,0.1,0.0015,-2,null,null,null,null,null], () =>
    ["0,1"," 0.1 ","1,5e-3","-2","","abc","1.234,5","1,2,3","5 g"].map(Calculo.lerNumero))
  teste("elementos",118,() => elementos.length)
  teste("busca",["H","Og","Li","Fe"],() => ["1","118","litio","fe"].map(busca => Calculo.buscar(busca)?.simbolo))
  teste("fora da tabela", [null,null], () => ["0","119"].map(Calculo.buscar))
  for (const [temperatura,esperado] of [[298.15,[89,2,11,16]],[1000,[62,17,20,19]]]) {
    teste("estados em K " + temperatura,esperado,() =>
      ["S","L","G","?"].map(estado => elementos.filter(item => Calculo.estado(item,temperatura) === estado).length))
  }
  teste("líquidos",["Br","Hg"],() => elementos.filter(item => Calculo.estado(item,298.15)==="L").map(item=>item.simbolo))
  teste("grafita",["S","G"],()=>[4000,4100].map(t=>Calculo.estado(elemento("C"),t)))
  teste("fusão e ebulição",["L","G"],()=>[1811.15,3134.15].map(t=>Calculo.estado(elemento("Fe"),t)))
  teste("temperatura",[false,true,true,false],()=>[-1,0,6000,6001].map(Calculo.temperaturaValida))
  teste("faixa inclusiva",true,()=>Calculo.incluido(2,2,2))
  teste("faixa invertida",false,()=>Calculo.faixaValida(3,2))
  teste("escala log",0.5,()=>Calculo.escala(10,1,100,true))
  teste("eV",1,()=>Calculo.converter(96.48533,"afinidade","eV"))
  for (const [chave,esperado] of [["eletronegatividade",["Fr",0.7,"F",3.98]],["ionizacao",["Cs",375.7,"He",2372.3]]]) {
    teste(chave,esperado,()=>{
      const lista = elementos.map(item=>[item.simbolo,Calculo.valor(item,chave)]).filter(par=>par[1]!=null).sort((a,b)=>a[1]-b[1])
      return [...lista[0],...lista.at(-1)]
    })
  }
  teste("endereço inválido",null,()=>Calculo.endereco("#propriedades/erro/Xx"))
  teste("regra de Hund",[3,6,4,1,0,8],()=>["N","Cr","Fe","Cu","Pd","Gd"].map(s=>Calculo.eletrons(elemento(s)).livres))
  teste("camadas do ferro",[2,8,14,2],()=>Calculo.eletrons(elemento("Fe")).camadas)
  teste("contagem eletrônica",[],()=>elementos.filter(item=>Calculo.eletrons(item).camadas.reduce((a,b)=>a+b,0)!==item.Z).map(item=>item.simbolo))
  teste("Og sem ionização",null,()=>Calculo.salto(elemento("Og").ionizacao))
  teste("salto entre segunda e terceira",2,()=>Calculo.salto([1,2,12,14]))
  const todos = Object.values(DADOS_ISOTOPOS).flat()
  teste("total e estáveis",[3557,253],()=>[todos.length,todos.filter(l=>l[3]).length])
  teste("H, C, Sn, U",[7,16,42,29],()=>[1,6,50,92].map(z=>Calculo.isotopos(z,false,false).length))
  teste("Tc sem naturais",0,()=>Calculo.isotopos(43,true,false).length)
  teste("Xe extenso",true,()=>Calculo.isotopos(54,false,false).length>=40)
  teste("hélio 4 spin",0,()=>Number(Calculo.isotopos(2,true,false).find(l=>l[0]===4)[7]))
  teste("sem medição","sem valor medido",()=>Calculo.vida(todos.find(l=>!l[3] && l[4]==null)))
  teste("ordem de meia-vida",true,()=>Calculo.isotopos(1,false,true)[0][6]<1)
  teste("unidades extremas",["ys","10²⁴ anos"],()=>["ysec","Yyear"].map(Calculo.unidadeVida))
  const nucleo = nome => DADOS_NUCLEOS.find(item=>item.A+item.simbolo===nome)
  teste("núcleos",120,()=>DADOS_NUCLEOS.length)
  teste("frequências",[61.40,100.58,40.55,376.38,161.92,85.99],()=>["2H","13C","15N","19F","31P","195Pt"].map(nome=>Number(Calculo.frequencia(nucleo(nome),400).toFixed(2))))
  teste("receptividades",[5930,0.0235,2.17,394],()=>["1H","15N","29Si","31P"].map(nome=>Number(Calculo.receptividade(nucleo(nome)).toPrecision(3))))
  teste("limites de frequência",[null,1,2000,null,null],()=>[0.99,1,2000,2000.1,null].map(mhz=>Calculo.frequencia(nucleo("1H"),mhz)))
  teste("sem abundância",[null,null],()=>["3H","99Tc"].map(nome=>Calculo.receptividade(nucleo(nome))))
  teste("sem núcleo Ce",null,()=>Calculo.principal(58))
  teste("seleção",[1,13,99],()=>[1,6,43].map(z=>Calculo.principal(z).A))
  teste("limites de comparação",[false,true,true,false],()=>[1,2,4,5].map(Calculo.comparavel))
  teste("interrupção da curva",[[[1,0],[2,1]],[[4,3]]],()=>Calculo.segmentos([0,1,null,3]))
  teste("CSV seguro","\ufeff'=x;'+x;'-x;'@x;0,25;-3;\"a;b\"",()=>Calculo.csv([["=x","+x","-x","@x",0.25,-3,"a;b"]]))
  teste("massa de Og não equivale ao número de massa",null,()=>Calculo.valor(elemento("Og"),"massa"))
  teste("faixa sem dado",false,()=>Calculo.incluido(null,0,100))
  teste("log não positivo",[null,null],()=>[-1,0].map(n=>Calculo.escala(n,1,10,true)))
  teste("sinal de menos tipográfico",-273.15,()=>Calculo.lerNumero("−273,15"))
  teste("zero absoluto em °C",[0,298.15],()=>[-273.15,25].map(Calculo.kelvin))
  teste("escala de Allen publicada",[2.3,2.54,4.19,1.8,1.92],()=>
    ["H","C","F","Fe","Au"].map(s=>Number(Calculo.valor(elemento(s),"eletronegatividadeAllen").toFixed(2))))
  teste("filtro igual ao valor em °C",[],()=>elementos.flatMap(item=>["fusao","ebulicao"].filter(chave=>{
    if (item[chave]==null) return false
    const digitado = Number((item[chave]-273.15).toFixed(3))
    return !Calculo.incluido(Calculo.converter(item[chave],chave,"°C"),digitado,digitado)
  }).map(chave=>item.simbolo+" "+chave)))
  // Fu e colaboradores, 2019 e 2020: 0,10923; 0,09749; 0,13131 e 0,2388 eV.
  teste("afinidades novas",[10.54,9.41,12.67,23.04],()=>["Pr","Nd","Tb","Lu"].map(s=>elemento(s).afinidade))
  teste("sem raio de Slater",[null,null,null],()=>["He","Ne","Ar"].map(s=>elemento(s).raioAtomico))
  teste("condutividade",[102.5,0.122,null],()=>["K","Br","Te"].map(s=>elemento(s).condutividade))
  teste("valência de Na, Al e Si",[1,3,4],()=>["Na","Al","Si"].map(s=>Calculo.saltoValencia(elemento(s)).valencia))
  teste("razão do Al, 11577 por 2745",4.2,()=>Number(Calculo.saltoValencia(elemento("Al")).razao.toFixed(1)))
  teste("sem salto de valência",[null,null,null],()=>["H","He","Fe"].map(s=>Calculo.saltoValencia(elemento(s))))
  teste("marcas do eixo",[[0,50,100],[1,10,100],[5]],()=>[
    Calculo.marcas(-10,140,false).filter(n=>n%50===0),Calculo.marcas(0.5,200,true),Calculo.marcas(5,5,false)])
  const resumo = total + " testes, " + falhas + " falhas"
  if (typeof document !== "undefined") document.querySelector("p").textContent = resumo
  console.log(resumo)
  if (typeof process !== "undefined") process.exitCode = Number(falhas > 0)
})()





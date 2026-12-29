const Testes = (() => {
  const lista = document.querySelector("ol")
  let falhas = 0

  function testar(nome, verificar) {
    const item = document.createElement("li")
    try {
      if (!verificar()) throw Error("resultado inesperado")
      item.textContent = "Passou — " + nome
    } catch (erro) {
      falhas++
      item.textContent = "FALHOU — " + nome + " " + erro.message
      console.error(item.textContent)
    }
    lista.append(item)
  }

  function perto(valor, alvo, margem = 1e-10) {
    if (!(Math.abs(valor - alvo) <= margem)) throw Error(valor + " ≠ " + alvo)
    return true
  }

  testar("leitura", () => ["0,1", " 0.1 ", "1e-3", "-2"].map(Calculo.ler).join() === "0.1,0.1,0.001,-2")
  testar("inválidos", () => ["", "abc", "1.234,5", "1,2,3", "5 g", "1e999"].every(x => Calculo.ler(x) === null))
  for (const [h, t] of [[400,9.395],[60,1.409],[500,11.74],[600,14.09],[1200,28.18]]) {
    testar(h + " MHz", () => perto(Calculo.tesla(h), t, t < 10 ? .0005 : .005))
  }
  for (const [t,h] of [[9.4,400.228],[14.1,600.342]]) {
    testar(t + " T", () => perto(Calculo.proton(t), h, .0005))
  }
  for (const [nome,valor] of Object.entries({"13C":100.580,"15N":40.547,"19F":376.376,"29Si":79.469,"31P":161.923,"2H":61.402})) {
    testar(nome, () => perto(Calculo.frequencia(400,nome), valor, .0005))
  }
  for (const [id,h,ppm,hz] of [["1H",400,.04,16],["13C",500,1,125.73],["1H",400,7.26,2904],["13C",400,77.16,7760.76],["19F",400,-63.72,-23982.68]]) {
    testar(id + " " + ppm + " ppm", () => perto(Calculo.posicao(ppm,"ppm",Calculo.frequencia(h,id)).hz,hz,.005))
  }
  for (const [id,h,hz,ppm] of [["1H",400,7.2,.018],["13C",500,125,.9942],["15N",600,90,1.4798]]) {
    testar(id + " " + hz + " Hz", () => perto(Calculo.posicao(hz,"Hz",Calculo.frequencia(h,id)).ppm,ppm,.00005))
  }
  for (const [id,ppm,mhz] of [["1H",7.26,400.002904],["13C",77.16,100.587841],["19F",-63.72,376.352061]]) {
    testar("absoluta " + id, () => perto(Calculo.posicao(ppm,"ppm",Calculo.frequencia(400,id)).mhz,mhz,.0000005))
  }
  testar("aparelho ¹H", () => perto(Calculo.aparelho(7.2,.012,"1H"),600))
  testar("aparelho ¹³C", () => perto(Calculo.aparelho(251.4502,2,"13C"),500))
  testar("separação", () => perto(Calculo.sinais(7.262,7.280,"ppm",400).hz,7.2))
  testar("iguais", () => Calculo.sinais(1,1,"Hz",400).ppm === 0)
  testar("razão", () => perto(Calculo.razao(40,7.2),5.6,.05))
  testar("J zero", () => Calculo.razao(40,0) === null)
  for (const [h,r,ppm] of [[60,.8,.1200],[300,4.2,.024],[600,8.3,.012],[1000,13.9,.0072]]) {
    testar("J fixo " + h, () => perto(Calculo.comparar(h,"1H",{hz:7.2},true).ppm,ppm))
    testar("δ fixo " + h, () => perto(Calculo.comparar(h,"1H",{ppm:.1,j:7.2},false).razao,r,.05))
  }
  testar("ordem", () => Calculo.campos(450)[4] === 450 && Calculo.campos(400).length === 11)
  testar("casas e expoentes", () => ["7,20","7,2","1e-3","1.00e-2"].map(Calculo.casas).join() === "2,1,3,4")
  testar("incerteza", () => perto(Calculo.incerteza("7,262","7,280",400),.4))
  testar("menos casas", () => perto(Calculo.incerteza("7,26","7,280",400),4))
  for (const x of [1,2000,.999999,2000.0001,0,-1]) {
    testar("limite " + x, () => Calculo.valido(x) === [1,2000].includes(x))
    testar("em T " + x, () => Calculo.valido(Calculo.proton(Calculo.tesla(x))) === [1,2000].includes(x))
  }
  for (const x of [-20000,20000,-20000.01,20000.01,0]) {
    testar("posição " + x, () => Calculo.aceita(x,-20000,20000) === [-20000,0,20000].includes(x))
  }
  testar("igualdade da razão", () => Calculo.interpretar(10).includes("limite"))
  testar("igualdade depois da subtração", () => Calculo.interpretar(Calculo.razao(Calculo.sinais(7.20,7.38,"ppm",400).hz,7.2)).includes("limite"))
  testar("abaixo", () => Calculo.interpretar(9.999).includes("segunda"))
  testar("acima", () => Calculo.interpretar(10.001).includes("primeira"))
  testar("posições iguais", () => Calculo.interpretar(0).includes("iguais"))
  testar("busca pelo símbolo antes do nome", () => Calculo.grauBusca("s","s",["33s","s33","enxofre"]) === 0 && Calculo.grauBusca("s","si",["29si","si29","silicio"]) === 2)
  testar("busca por isótopo é exata", () => Calculo.grauBusca("c13","c",["13c","c13","carbono"]) === 1 && Calculo.grauBusca("i12","i",["127i","i127","iodo"]) === null)
  testar("tamanho", () => DADOS_NUCLEOS.length === 120)
  for (const n of DADOS_NUCLEOS) {
    testar("ida e volta " + n.A + n.simbolo, () => {
      const f = Calculo.frequencia(400,n.A + n.simbolo)
      const hz = Calculo.posicao(7.26,"ppm",f).hz
      return perto(Calculo.posicao(hz,"Hz",f).ppm,7.26)
    })
  }
  document.querySelector("p").textContent = lista.children.length + " testes, " + falhas + " falhas"
})()

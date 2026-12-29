const Tela = (() => {
  const elemento = id => document.getElementById(id)
  const nomes = "hidrogênio hélio lítio berílio boro carbono nitrogênio oxigênio flúor neônio sódio magnésio alumínio silício fósforo enxofre cloro argônio potássio cálcio escândio titânio vanádio cromo manganês ferro cobalto níquel cobre zinco gálio germânio arsênio selênio bromo criptônio rubídio estrôncio ítrio zircônio nióbio molibdênio tecnécio rutênio ródio paládio prata cádmio índio estanho antimônio telúrio iodo xenônio césio bário lantânio cério praseodímio neodímio promécio samário európio gadolínio térbio disprósio hólmio érbio túlio itérbio lutécio háfnio tântalo tungstênio rênio ósmio irídio platina ouro mercúrio tálio chumbo bismuto polônio astato radônio frâncio rádio actínio tório protactínio urânio netúnio plutônio amerício cúrio berquélio califórnio einstênio férmio mendelévio nobélio laurêncio".split(" ")
  const favoritos = "1H 13C 15N 19F 29Si 31P 2H 11B".split(" ")
  const chave = n => n.A + n.simbolo
  const rotulo = n => String(n.A).replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]) + n.simbolo
  const limpar = s => s.normalize("NFKD").replace(/[\u0300-\u036f\s]/g,"").toLowerCase()
  const lista = elemento("nucleo")
  const valor = elemento("valor")
  const unidade = elemento("unidade")
  let h = 400
  let nucleo
  let escolhido = "1H"
  let frequencia
  // Vem do Hub. Sem a pasta dele, o botão não aparece.
  const levar = window.AbrirCom?.montar(elemento("abrir-com"),"Conversor de RMN",["Solventes e impurezas"])

  function buscar() {
    const termo = limpar(elemento("busca").value)
    lista.replaceChildren()
    const ordem = favoritos.map(id => DADOS_NUCLEOS.find(n => chave(n) === id))
    ordem.push(...DADOS_NUCLEOS.filter(n => !favoritos.includes(chave(n))))
    const achados = []
    for (const n of ordem) {
      const outros = [chave(n), n.simbolo + n.A, nomes[n.Z - 1]].map(limpar)
      const grau = Calculo.grauBusca(termo, limpar(n.simbolo), outros)
      if (grau !== null) achados.push({n, grau})
    }
    // O símbolo exato vem primeiro: "S" é enxofre, não silício.
    achados.sort((a,b) => a.grau - b.grau)
    for (const {n} of achados) lista.add(new Option(rotulo(n) + " · " + nomes[n.Z - 1], chave(n)))
    if (!termo) lista.value = escolhido
  }

  function significativo(x,digitos) {
    return x.toLocaleString("pt-BR",{useGrouping:false,minimumSignificantDigits:digitos,maximumSignificantDigits:digitos})
  }

  function pequeno(x) {
    const [numero, expoente] = x.toPrecision(3).split("e")
    if (!expoente) return numero
    return numero + " × 10" + expoente.replace("-","⁻").replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d])
  }

  const semZeros = x => x.toLocaleString("pt-BR",{useGrouping:false,maximumFractionDigits:3})

  function formato(x, casas, aproximado = false) {
    if (!Number.isFinite(x)) throw Error("Resultado fora da precisão numérica.")
    const fixo = x.toFixed(casas)
    if (aproximado) return "cerca de " + significativo(x,3)
    return (x && !Number(fixo) ? pequeno(x) : fixo).replace(".",",")
  }

  const campo = x => significativo(Calculo.tesla(x),4)

  function erro(id, texto) {
    const mensagem = document.createElement("span")
    mensagem.className = "erro"
    mensagem.textContent = texto
    elemento(id).after(mensagem)
  }

  function atualizar() {
    document.querySelectorAll(".erro").forEach(e => e.remove())
    nucleo = DADOS_NUCLEOS.find(n => chave(n) === lista.value)
    if (nucleo) escolhido = lista.value
    const valido = Calculo.valido(h)
    if (!valido && !(aba === 0 && alvo.value === "Aparelho")) erro("valor","Informe de 1 a 2000 MHz ou o equivalente em T (≈ 0,02349 a 46,97).")
    if (!nucleo) erro("busca","Nenhum núcleo encontrado. Confira o símbolo ou o nome.")
    elemento("dados").textContent = unidade.selectedIndex ? "9,4 T é arredondado. 400 MHz são 9,395 T." : ""
    elemento("detalhes").textContent = ""
    elemento("resumo").textContent = "Confira o aparelho e o núcleo."
    frequencia = null
    if (aba === 0 && alvo.value === "Aparelho" && nucleo) {
      elemento("resumo").textContent = rotulo(nucleo) + " · O campo acima não entra neste cálculo."
    } else if (nucleo && valido) {
      frequencia = Calculo.frequencia(h, lista.value)
      const abundancia = nucleo.abundancia === null ? "sem dado" : String(nucleo.abundancia).replace(".",",") + " %"
      elemento("detalhes").textContent = "Spin " + nucleo.spin + " · Abundância " + abundancia + " · Referência " + (nucleo.referencia || "não informada")
      elemento("resumo").textContent = "B₀ " + campo(h) + " T · ¹H " + formato(h,3) + " MHz · ν₀(" + rotulo(nucleo) + ") " + formato(frequencia,3,nucleo.xiAproximado) + " MHz"
    }
    converter()
  }

  function exibirValor() {
    // Só o que aparece é arredondado; h guarda o valor completo.
    if (h !== null) valor.value = String(Number((unidade.selectedIndex ? Calculo.tesla(h) : h).toPrecision(7))).replace(".",",")
    atualizar()
  }

  valor.oninput = () => {
    h = Calculo.ler(valor.value)
    if (h !== null && unidade.selectedIndex) h = Calculo.proton(h)
    atualizar()
  }
  unidade.onchange = exibirValor
  lista.onchange = atualizar
  elemento("busca").oninput = () => {
    buscar()
    atualizar()
  }

  for (const mhz of [60,300,400,500,600,800]) {
    const botao = document.createElement("button")
    botao.textContent = mhz + " MHz"
    botao.onclick = () => {
      h = mhz
      exibirValor()
    }
    elemento("atalhos").append(botao)
  }
  let aba = 0
  const alvo = elemento("alvo")
  const origem = elemento("origem")
  const escala = elemento("escala")
  const resultado = elemento("resultado")
  const avisos = elemento("avisos")
  const botoes = [...document.querySelectorAll("#abas button")]

  function selecionar(indice) {
    aba = indice
    botoes.forEach((botao,i) => botao.setAttribute("aria-pressed", i === aba))
    atualizar()
  }

  botoes.forEach((botao,i) => {
    botao.onclick = () => selecionar(i)
    botao.onkeydown = evento => {
      if (!["ArrowLeft","ArrowRight"].includes(evento.key)) return
      selecionar((i + (evento.key === "ArrowRight" ? 1 : 2)) % 3)
      botoes[aba].focus()
    }
  })

  elemento("converter").oninput = atualizar
  origem.onchange = () => {
    elemento("entrada").value = ""
    atualizar()
  }
  escala.onchange = () => {
    elemento("primeiro").value = ""
    elemento("segundo").value = ""
    atualizar()
  }

  function ler(id, minimo = -Infinity, maximo = Infinity) {
    const numero = Calculo.ler(elemento(id).value)
    if (!Calculo.aceita(numero,minimo,maximo)) {
      erro(id, minimo === 0 ? "Informe o módulo, zero ou maior." : "Informe um número válido entre " + semZeros(minimo) + " e " + semZeros(maximo) + ".")
      throw Error("")
    }
    return numero
  }

  function mostrar(texto) {
    const saida = document.createElement(nucleo.xiAproximado ? "span" : "strong")
    saida.textContent = texto
    resultado.replaceChildren(saida)
  }

  function medida(x, tipo) {
    const casas = {Hz:2, ppm:4, MHz:6}
    return formato(x,casas[tipo],nucleo.xiAproximado) + " " + tipo
  }

  function descobrir() {
    const hz = ler("hz",0)
    const ppm = ler("ppm",0)
    if (!hz || !ppm) {
      erro(!hz ? "hz" : "ppm","Para descobrir o aparelho, use um valor maior que zero.")
      return
    }
    const calculado = Calculo.aparelho(hz,ppm,lista.value)
    if (!Calculo.valido(calculado)) throw Error("O aparelho deve ficar entre 1 e 2000 MHz de ¹H.")
    const t = nucleo.xiAproximado ? formato(Calculo.tesla(calculado),3,true) : campo(calculado)
    mostrar("¹H " + formato(calculado,3,nucleo.xiAproximado) + " MHz · " + t + " T")
  }

  function distancia() {
    const unidadeEntrada = alvo.value === "Hz" ? "ppm" : "Hz"
    const valorEntrada = ler(unidadeEntrada.toLowerCase(),0)
    const par = Calculo.posicao(valorEntrada,unidadeEntrada,frequencia)
    if (valorEntrada && (!par.ppm || !par.hz)) throw Error("Valor pequeno demais para converter.")
    mostrar(medida(par[alvo.value.toLowerCase()],alvo.value))
    return par
  }

  function doisSinais() {
    const limite = escala.value === "ppm" ? 20000 : 20000 * frequencia
    const a = ler("primeiro",-limite,limite)
    const b = ler("segundo",-limite,limite)
    const j = elemento("j").value.trim() ? ler("j",0) : 0
    const par = Calculo.sinais(a,b,escala.value,frequencia)
    const razao = Calculo.razao(par.hz,j)
    let texto = medida(par.ppm,"ppm") + " · " + medida(par.hz,"Hz")
    if (j) texto += " · Δν/J = " + formato(razao,1,nucleo.xiAproximado)
    avisarSinais(razao)
    mostrar(texto)
    return { ...par, j }
  }

  function avisarSinais(razao) {
    if (escala.value === "ppm") {
      const margem = Calculo.incerteza(elemento("primeiro").value,elemento("segundo").value,frequencia)
      const texto = semZeros(Number(margem.toPrecision(2)))
      if (!margem || !Number.isFinite(margem)) throw Error("Precisão das posições fora da faixa numérica.")
      const limite = nucleo.xiAproximado ? "cerca de ±" + significativo(margem,3) : "±" + (Number(texto.replace(",",".")) ? texto : formato(margem,3))
      avisos.textContent = "A distância pode errar em até " + limite + " Hz. "
      if (margem > .5) avisos.append("Para medir J, use as posições em Hz ou com mais casas. ")
    }
    if (razao !== null) {
      if (razao) avisos.append("Regra prática para dois núcleos do mesmo tipo: acima de Δν/J = 10, os sinais quase não se distorcem. ")
      avisos.append(Calculo.interpretar(razao))
    }
  }

  function posicao() {
    const tipo = origem.value
    const limites = {ppm:[-20000,20000],Hz:[-20000*frequencia,20000*frequencia],MHz:[frequencia*.98,frequencia*1.02]}
    const par = Calculo.posicao(ler("entrada",...limites[tipo]),tipo,frequencia)
    const partes = []
    if (tipo !== "ppm") partes.push(medida(par.ppm,"ppm"))
    if (tipo !== "Hz") partes.push(medida(par.hz,"Hz"))
    if (tipo !== "MHz" && !nucleo.xiAproximado) partes.push(medida(par.mhz,"MHz"))
    mostrar(partes.join(" · "))
    return par
  }

  // As posições digitadas, em ppm, para procurar de onde vem cada sinal. A tabela só tem ¹H e ¹³C.
  function posicoesDigitadas(par) {
    const campo = {"1H":"h","13C":"c"}[lista.value]
    if (!campo || aba === 0) return null
    const divisor = escala.value === "ppm" ? 1 : frequencia
    const ppm = aba === 2 ? [par.ppm] : ["primeiro","segundo"].map(id => Calculo.ler(elemento(id).value) / divisor)
    return {[campo]: ppm.map(x => String(Number(x.toFixed(4))).replace(".",",")).join("; ")}
  }

  // O que vem do botão "Abrir com" de outra ferramenta do Hub: núcleo, frequência dele e até dois sinais.
  function receber({nucleo:id,mhz,posicoes = []}) {
    if (!DADOS_NUCLEOS.some(n => chave(n) === id)) return
    lista.value = escolhido = id
    const proton = Number(mhz) / Calculo.frequencia(1,id)
    if (Calculo.valido(proton)) h = Number(proton.toFixed(4))
    if (posicoes.length === 2) [elemento("primeiro").value, elemento("segundo").value] = posicoes
    else if (posicoes.length) elemento("entrada").value = posicoes[0]
    aba = [0,2,1][posicoes.length] ?? 0
    exibirValor()
    selecionar(aba)
  }

  function converter() {
    levar?.(null)
    resultado.replaceChildren()
    avisos.replaceChildren()
    const inverso = aba === 0 && alvo.value === "Aparelho"
    elemento("outros").hidden = true
    elemento("distancia").hidden = aba !== 0
    elemento("sinais").hidden = aba !== 1
    elemento("posicao").hidden = aba !== 2
    elemento("hz").parentElement.hidden = alvo.value === "Hz"
    elemento("ppm").parentElement.hidden = alvo.value === "ppm"
    origem.options[2].disabled = !!nucleo?.xiAproximado
    if (!nucleo) return
    if (inverso) avisos.textContent = "O cálculo usa o núcleo selecionado e ignora o campo do quadro Aparelho."
    if (aba === 2 && nucleo.xiAproximado) {
      avisos.textContent = "O Ξ deste núcleo é conhecido com poucos algarismos. Frequência absoluta indisponível."
      if (origem.value === "MHz") {
        origem.selectedIndex = 0
        elemento("entrada").value = ""
      }
    }
    if (aba === 2) avisos.append(" Supõe que a referência está exatamente na frequência digitada. Em um aparelho de 400 MHz, ela costuma ser 400,13 MHz ou parecida. Use o valor do seu espectro (SF).")
    if (aba === 2 && lista.value !== "1H") avisos.append(" No quadro Aparelho vai sempre a frequência do ¹H, não a do " + rotulo(nucleo) + ".")
    try {
      if (inverso) return descobrir()
      if (!frequencia) return
      const par = [distancia,doisSinais,posicao][aba]()
      comparar(par)
      levar?.(posicoesDigitadas(par))
    } catch (falha) {
      resultado.textContent = falha.message
    }
  }

  elemento("escolha").onchange = atualizar
  alvo.onchange = () => {
    elemento(alvo.value === "ppm" ? "acoplamento" : "deslocamento").checked = true
    atualizar()
  }

  function linha(destino, valores, atual = false) {
    const tr = document.createElement("tr")
    if (atual) tr.setAttribute("aria-current","true")
    for (const valor of valores) {
      const celula = document.createElement(destino === "colunas" ? "th" : "td")
      celula.textContent = valor
      tr.append(celula)
    }
    elemento(destino).append(tr)
  }

  function comparar(par) {
    const fixarJ = aba === 0 && elemento("acoplamento").checked
    elemento("escolha").hidden = aba !== 0
    elemento("explicacao").textContent = fixarJ
      ? "J mantém o valor em Hz. Em ppm, diminui com o campo."
      : "O deslocamento em ppm permanece constante. O módulo da diferença em Hz cresce com o campo."
    elemento("colunas").replaceChildren()
    elemento("linhas").replaceChildren()
    const titulos = ["¹H (MHz)","ν₀ (MHz)","Δδ (ppm)","Δν (Hz)"]
    if (par.j) titulos.push("Δν/J")
    linha("colunas",titulos)
    for (const mhz of Calculo.campos(h)) {
      const dados = Calculo.comparar(mhz,lista.value,par,fixarJ)
      const estimativa = nucleo.xiAproximado
      const valores = [
        semZeros(mhz),
        formato(dados.referencia,3,estimativa),
        formato(dados.ppm,4,estimativa),
        formato(dados.hz,2,estimativa)
      ]
      if (par.j) valores.push(formato(dados.razao,1,estimativa))
      linha("linhas",valores,mhz === h)
    }
    elemento("outros").hidden = false
  }

  buscar()
  atualizar()
  const recebidos = window.AbrirCom?.recebidos()
  if (recebidos?.nucleo) receber(recebidos)
})()

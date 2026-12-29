const Calculo = (() => {
  const nucleos = new Map(DADOS_NUCLEOS.map(n => [n.A + n.simbolo, n]))
  const constante = 42.577478461
  const tesla = h => h / constante
  const proton = t => t * constante
  const frequencia = (h, chave) => h * nucleos.get(chave).xi / 100

  function ler(texto) {
    const valor = texto.trim().replace(",", ".")
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(valor)) return null
    const numero = Number(valor)
    if (!numero && /[1-9]/.test(valor.split(/e/i)[0])) return null
    return Number.isFinite(numero) ? numero : null
  }

  function posicao(valor, unidade, referencia) {
    if (unidade === "MHz") valor = (valor - referencia) * 1e6
    const ppm = unidade === "ppm" ? valor : valor / referencia
    const hz = unidade === "ppm" ? valor * referencia : valor
    return { ppm, hz, mhz: referencia * (1 + ppm / 1e6) }
  }

  function sinais(a, b, unidade, referencia) {
    return posicao(Math.abs(a - b), unidade, referencia)
  }

  function aparelho(hz, ppm, id) {
    return hz / ppm / frequencia(1,id)
  }

  const razao = (hz, j) => j > 0 ? hz / j : null

  function campos(atual) {
    const valores = new Set([60,80,300,400,500,600,700,800,900,1000,1200,atual])
    return [...valores].sort((a,b) => a - b)
  }

  function comparar(h, id, par, fixarJ) {
    const referencia = frequencia(h,id)
    const dados = fixarJ ? posicao(par.hz,"Hz",referencia) : posicao(par.ppm,"ppm",referencia)
    return { ...dados, referencia, razao: razao(dados.hz,par.j) }
  }

  function casas(texto) {
    const [numero, expoente] = texto.trim().toLowerCase().split("e")
    const fracao = numero.split(/[.,]/)[1] || ""
    return fracao.length - Number(expoente || 0)
  }

  function incerteza(a,b,referencia) {
    return referencia * 10 ** -Math.min(casas(a),casas(b))
  }

  // A subtração de dois decimais deixa resíduo: 7,38 − 7,20 dá 0,18000000000000016.
  const noLimite = r => Math.abs(r - 10) < 1e-9

  function interpretar(r) {
    if (r === 0) return "Posições iguais. Entre núcleos equivalentes, o J não divide o sinal."
    if (noLimite(r)) return "No limite da regra prática."
    if (r < 10) return "Espere sinais distorcidos (segunda ordem)."
    return "O espectro é quase de primeira ordem."
  }

  // Ordem do núcleo na busca: 0 é o símbolo exato, 1 outro nome exato, 2 só o começo. null: não combina.
  function grauBusca(termo, simbolo, nomes) {
    if (termo === simbolo) return 0
    if (nomes.includes(termo)) return 1
    const isotopo = /\d/.test(termo) && /[a-z]/.test(termo)
    if (isotopo) return null
    return [simbolo, ...nomes].some(nome => nome.startsWith(termo)) ? 2 : null
  }

  const aceita = (x,minimo,maximo) => Number.isFinite(x) && x >= minimo && x <= maximo
  const valido = h => aceita(h,1,2000)

  return { ler, tesla, proton, frequencia, posicao, sinais, aparelho, razao, campos, comparar, casas, incerteza, interpretar, grauBusca, aceita, valido }
})()

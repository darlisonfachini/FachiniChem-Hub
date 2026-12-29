const Calculo = (() => {
  const propriedades = {
    massa: ["Massa atômica","u"],
    raioCovalente: ["Raio covalente","pm"],
    raioAtomico: ["Raio atômico","pm"],
    raioVdw: ["Raio de van der Waals","pm"],
    eletronegatividade: ["Eletronegatividade de Pauling",""],
    eletronegatividadeAllen: ["Eletronegatividade de Allen",""],
    ionizacao: ["1ª ionização","kJ/mol"],
    afinidade: ["Afinidade eletrônica","kJ/mol"],
    densidade: ["Densidade","g/cm³"],
    fusao: ["Fusão","K"],
    ebulicao: ["Ebulição ou sublimação","K"],
    calorEspecifico: ["Calor específico","J/(g·K)"],
    condutividade: ["Condutividade térmica","W/(m·K)"],
    crosta: ["Abundância na crosta","mg/kg"],
    mar: ["Abundância no mar","mg/L"],
    descoberta: ["Ano da descoberta",""]
  }
  function lerNumero(texto) {
    const limpo = texto.trim().replace("−","-")
    if (!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i.test(limpo)) return null
    const numero = Number(limpo.replace(",", "."))
    return Number.isFinite(numero) ? numero : null
  }
  function normalizar(texto) {
    return texto.trim().normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()
  }
  function buscar(texto) {
    const termo = normalizar(texto)
    return DADOS_ELEMENTOS.find(item => [String(item.Z),normalizar(item.nome),normalizar(item.simbolo)].includes(termo)) ?? null
  }
  function endereco(hash) {
    const partes = hash.slice(1).split("/")
    const [modo,chave,simbolo] = partes
    if (partes.length !== 3 || !["propriedades","eletrons","isotopos","rmn"].includes(modo)) return null
    if (chave !== "familia" && !Object.hasOwn(propriedades,chave)) return null
    const elemento = buscar(simbolo)
    return elemento?.simbolo === simbolo ? {modo,chave,elemento} : null
  }
  function estado(item, temperatura) {
    if (!temperaturaValida(temperatura)) return "?"
    if (item.sublima) return temperatura < item.ebulicao ? "S" : "G"
    if (item.fusao != null && temperatura < item.fusao) return "S"
    if (item.ebulicao == null) return "?"
    return temperatura < item.ebulicao ? "L" : "G"
  }
  const temperaturaValida = t => Number.isFinite(t) && t >= 0 && t <= 6000
  const faixaValida = (minimo,maximo) => minimo <= maximo
  const incluido = (numero,minimo,maximo) => numero != null && numero >= minimo && numero <= maximo
  function escala(numero,minimo,maximo,log) {
    if (numero == null || log && numero <= 0) return null
    if (minimo === maximo) return 0.5
    if (log) return (Math.log(numero)-Math.log(minimo))/(Math.log(maximo)-Math.log(minimo))
    return (numero-minimo)/(maximo-minimo)
  }
  // O dado é a energia de configuração em eV. A escala de Allen a multiplica por 2,30016 por rydberg.
  function allen(item) {
    const energia = item.eletronegatividadeAllen
    return energia == null ? null : energia*2.30016/13.605693
  }
  function valor(item,chave) {
    if (chave === "ionizacao") return item.ionizacao[0] ?? null
    if (chave === "familia") return item.massa
    if (chave === "eletronegatividadeAllen") return allen(item)
    return item[chave]
  }
  // Sem o arredondamento, 1811,15 K vira 1538,0000000000002 °C e o filtro "igual a 1538" falha.
  function celsius(kelvin) {
    return Math.round((kelvin-273.15)*1e6)/1e6
  }
  function kelvin(celsius) {
    return Math.round((celsius+273.15)*1e6)/1e6
  }
  function converter(numero,chave,unidade) {
    if (numero == null) return null
    if (unidade === "eV" && propriedades[chave][1] === "kJ/mol") return numero/96.48533
    if (unidade === "°C" && propriedades[chave][1] === "K") return celsius(numero)
    return numero
  }
  function expandir(item) {
    return item.configuracao.replace(/\[(\w+)\]/,(_,simbolo)=>expandir(buscar(simbolo)))
  }
  function eletrons(item) {
    const camadas = []
    const subniveis = []
    let livres = 0
    for (const [,nivel,tipo,quantidade] of expandir(item).matchAll(/(\d)([spdf])(\d+)/g)) {
      const ocupacao = Number(quantidade)
      camadas[nivel-1] = (camadas[nivel-1] ?? 0) + ocupacao
      const total = {s:1,p:3,d:5,f:7}[tipo]
      const caixas = Array.from({length:total},(_,i)=>Number(i<ocupacao)+Number(i+total<ocupacao))
      livres += caixas.filter(n=>n===1).length
      subniveis.push({nome:nivel+tipo,ocupacao,caixas})
    }
    return {camadas,subniveis,livres}
  }
  function salto(energias) {
    if (energias.length < 2) return null
    const diferencas = energias.slice(1).map((energia,i)=>energia-energias[i])
    return diferencas.indexOf(Math.max(...diferencas))+1
  }
  // Compara a última energia da camada de valência com a primeira da camada interna. Só vale nos blocos s e p.
  function saltoValencia(item) {
    if (!["s","p"].includes(item.bloco)) return null
    const valencia = eletrons(item).camadas.at(-1)
    const energias = item.ionizacao
    if (energias.length <= valencia) return null
    return {valencia,razao:energias[valencia]/energias[valencia-1]}
  }
  // Valores redondos para o eixo do gráfico: potências de dez na escala logarítmica.
  function marcas(minimo,maximo,log) {
    if (log) {
      const potencias = []
      for (let n=Math.ceil(Math.log10(minimo));10**n<=maximo;n++) potencias.push(Number("1e"+n))
      const salto = Math.ceil(potencias.length/6)
      if (potencias.length>1) return potencias.filter((_,i)=>i%salto===0)
    }
    if (minimo===maximo) return [minimo]
    const bruto = (maximo-minimo)/5
    const base = 10**Math.floor(Math.log10(bruto))
    const passo = base*[1,2,5,10].find(fator=>fator*base>=bruto)
    const lista = []
    for (let n=Math.ceil(minimo/passo);n*passo<=maximo;n++) lista.push(n*passo)
    return lista
  }
  function isotopos(z,naturais,ordenar) {
    const lista = DADOS_ISOTOPOS[z].filter(linha=>!naturais || linha[2]!=null)
    if (!ordenar) return lista.sort((a,b)=>a[0]-b[0])
    const medidos = lista.filter(linha=>linha[6]!=null)
    medidos.sort((a,b)=>a[6]-b[6])
    return medidos.concat(lista.filter(linha=>linha[6]==null))
  }
  function unidadeVida(unidade) {
    const nomes = {
      year:"anos",kyear:"mil anos",Myear:"milhões de anos",Gyear:"bilhões de anos",
      Tyear:"10¹² anos",Pyear:"10¹⁵ anos",Eyear:"10¹⁸ anos",Zyear:"10²¹ anos",Yyear:"10²⁴ anos",
      day:"d",hour:"h",minute:"min",sec:"s",msec:"ms",usec:"µs",nsec:"ns",psec:"ps",
      asec:"as",zsec:"zs",ysec:"ys"
    }
    return nomes[unidade] ?? unidade
  }
  function vida(linha) {
    if (linha[3]) return "estável"
    if (linha[4]==null) return "sem valor medido"
    return unidadeVida(linha[5])
  }
  function frequencia(nucleo,campo) {
    if (!incluido(campo,1,2000)) return null
    return campo*nucleo.xi/100
  }
  function intensidade(nucleo) {
    const [numerador,denominador=1] = nucleo.spin.split("/").map(Number)
    const spin = numerador/denominador
    return nucleo.xi**3*nucleo.abundancia*spin*(spin+1)
  }
  const referencia = DADOS_NUCLEOS.find(item=>item.Z===6 && item.A===13)
  function receptividade(nucleo) {
    if (nucleo.abundancia==null) return null
    return intensidade(nucleo)/intensidade(referencia)
  }
  function principal(z) {
    const lista = DADOS_NUCLEOS.filter(item=>item.Z===z)
    if (z===1) return lista.find(item=>item.A===1)
    if (z===6) return referencia
    lista.sort((a,b)=>(receptividade(b) ?? -1)-(receptividade(a) ?? -1))
    return lista[0] ?? null
  }
  const comparavel = quantidade => incluido(quantidade,2,4)
  function segmentos(valores) {
    const grupos = []
    valores.forEach((valor,i)=>{
      if (valor == null) return
      if (valores[i-1]==null) grupos.push([])
      grupos.at(-1).push([i+1,valor])
    })
    return grupos
  }
  function campoCsv(valor) {
    if (typeof valor==="number") return String(valor).replace(".",",")
    let texto = String(valor ?? "")
    if (/^[=+\-@]/.test(texto)) texto = "'" + texto
    if (/[";\n\r]/.test(texto)) texto = '"' + texto.replaceAll('"','""') + '"'
    return texto
  }
  function csv(linhas) {
    return "\ufeff" + linhas.map(linha=>linha.map(campoCsv).join(";")).join("\r\n")
  }
  return {propriedades,lerNumero,buscar,endereco,estado,temperaturaValida,faixaValida,incluido,escala,valor,converter,comparavel,segmentos,csv,frequencia,receptividade,principal,isotopos,vida,unidadeVida,eletrons,salto,saltoValencia,marcas,celsius,kelvin}
})()

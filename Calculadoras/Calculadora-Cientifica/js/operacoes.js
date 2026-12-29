const Operacoes = (() => {
  function conta(latex, angulo, opcoes = {}) {
    return Cientifica.calcular(Escrita.arvore(latex), {...opcoes, angulo})
  }
  function precisao(texto) {
    if (!texto.trim()) return null
    if (!/^(?:[1-9]|1[0-5])$/.test(texto.trim())) throw Error("Use um inteiro de 1 a 15 ou deixe vazio.")
    return Number(texto)
  }
  function chave(texto) {
    const gregas = {"γ":"gamma","μ":"mu","α":"alpha","σ":"sigma","ε":"varepsilon","ℏ":"hbar","∞":"infty"}
    return texto.replace(/[γμασεℏ∞]/g,c => gregas[c]).normalize("NFKD").replace(/[\u0300-\u036f\\_{} ]/g,"").toLowerCase()
  }
  function buscar(texto) {
    return Constantes.lista.filter(c => [c.nome,c.codigo,c.simbolo,c.grupo].some(v => chave(v).includes(chave(texto))))
  }
  function mostrar(texto) {
    const [mantissa, expoente] = texto.toLowerCase().split("e")
    const valor = mantissa.replace(".",",").replace("-","−")
    if (!Number(expoente)) return valor
    return valor + " × 10" + [...String(Number(expoente))].map(c => "⁰¹²³⁴⁵⁶⁷⁸⁹"[c] ?? "⁻").join("")
  }
  function numero(texto) {
    texto = texto.replace(/−/g,"-")
    if (!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i.test(texto.trim())) throw Error("Preencha com um número real.")
    const valor = Number(texto.replace(",","."))
    if (!Number.isFinite(valor) || Math.abs(valor)>1e308) throw Error("Use um número entre −10³⁰⁸ e 10³⁰⁸.")
    return valor
  }
  function converter(a,b,angulo,paraPolar) {
    const fator = {graus:Math.PI/180, radianos:1, grados:Math.PI/200}[angulo]
    if (paraPolar) {
      const raio = Math.hypot(a,b)
      if (raio>1e308) throw Error("O raio ultrapassa 10³⁰⁸.")
      return [raio,raio ? Math.atan2(b,a)/fator : null]
    }
    if (a<0) throw Error("O raio precisa ser positivo ou zero.")
    return [a*Math.cos(b*fator),a*Math.sin(b*fator)]
  }
  function forma(valor,tipo,estilo) {
    if (!tipo) return Cientifica.escrever(valor,estilo)
    const sinal = valor<0 ? "−" : ""
    const modulo = Math.abs(valor)
    if (tipo === 3) {
      const segundos = Math.round(modulo * 3600000000)
      if (!Number.isSafeInteger(segundos)) throw Error("Número grande demais para graus, minutos e segundos.")
      return sinal + Math.floor(segundos/3600000000)+"° "+Math.floor(segundos/60000000)%60+"′ "+String(segundos%60000000/1e6).replace(".",",")+"″"
    }
    if (Number.isSafeInteger(valor)) return sinal + modulo
    for (let d=2; d<=10000; d++) {
      const n = Math.round(modulo*d)
      // 0,1 + 0,2 guarda 0,30000000000000004: a folga cobre só o resto do arredondamento.
      if (!n || !Number.isSafeInteger(n) || Math.abs(n/d-modulo) > 4e-16*modulo) continue
      if (tipo === 2 && n>d) return sinal+Math.floor(n/d)+" "+n%d+"/"+d
      return sinal+n+"/"+d
    }
    throw Error("Não encontrei fração com denominador até 10 000. Alterne a forma.")
  }
  function parametros(dados) {
    const valores = {}
    for (const [nome,valor] of Object.entries(dados)) {
      try {
        numero(valor)
        valores[nome] = valor.trim().replace("−","-").replace(",",".")
      } catch (erro) {
        throw Error(nome+" — "+erro.message)
      }
    }
    return valores
  }
  function aviso(faixa) {
    return faixa ? "Procurei só de −"+faixa+" a "+faixa : ""
  }
  const exemplos = [
    ["Fóton de 500 nm · J/mol","\\frac{\\01\\cdot\\11\\cdot\\13}{500\\times10^{-9}}"],
    ["RT a 25 °C · J/mol","\\02(25+273{,}15)"],
    ["¹H em 11,74 T · MHz","\\32\\cdot11{,}74"],
    ["pH para [H⁺] = 10⁻⁵ mol/L","-\\log(10^{-5})"]
  ]
  const funcoes = [
    ["Arrhenius em T","A e^{-\\frac{E}{R T}}","T"],
    ["Henderson–Hasselbalch · razão x","p+\\log(x)","x"],
    ["Lennard-Jones","4a\\left(\\left(\\frac{b}{r}\\right)^{12}-\\left(\\frac{b}{r}\\right)^6\\right)","r"],
    ["Michaelis-Menten","\\frac{V S}{K+S}","S"],
    ["Racional com furo","\\frac{x^2-4}{x^2-3x+2}","x"]
  ]
  function codigos(latex) {
    return latex.replace(/\\cte([a-j]{2})/g, (_,par) => "\\"+Constantes.codigoDe("cte"+par))
  }
  function macros(latex) {
    return latex.replace(/\\(\d\d)/g,(_,codigo) => {
      if (!Constantes.porCodigo.has(codigo)) throw Error("Código de constante desconhecido.")
      return "\\"+Constantes.comando(codigo)+" "
    })
  }
  // Diz se o decimal mostrado é o próprio valor (1/2 = 0,5) ou um arredondamento dele (1/3 ≈ 0,3333333333).
  function igualdade(latex, mostrado) {
    const exata = /^(-?) ?(?:\\frac\{(\d+)\}\{(\d+)\}|(\d+))$/.exec(latex)
    const decimal = /^(−?)(\d+)(?:,(\d+))?(?: × 10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?$/.exec(mostrado)
    if (!exata || !decimal || Boolean(exata[1]) !== Boolean(decimal[1])) return false
    const potencia = Number([...(decimal[4] ?? "⁰")].map(c => c==="⁻" ? "-" : "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)).join(""))
    const casas = (decimal[3] ?? "").length-potencia
    const direita = BigInt(decimal[2]+(decimal[3] ?? ""))*BigInt(exata[3] ?? 1)
    const esquerda = BigInt(exata[2] ?? exata[4])
    return casas>=0 ? direita === esquerda*10n**BigInt(casas) : direita*10n**BigInt(-casas) === esquerda
  }
  // x^2 seguido de 3 e x^23 têm a mesma escrita em LaTeX. Com chaves, a cópia volta igual.
  function comChaves(latex) {
    return latex.replace(/([\^_])([A-Za-z\d])/g,"$1{$2}")
  }
  // A escrita linear conserva as chaves quando a precedência poderia mudar.
  function textual(latex) {
    return comChaves(codigos(latex)).replace(/\\operatorname\{(?:\\mathrm\{([A-Za-z]+)\}|([A-Za-z]+))\}/g,(_,a,b) => " "+(a ?? b))
      .replace(/\\(cos|ln|log|arccos|cosh)(?![A-Za-z])/g," $1").replace(/\\(?:left|right)(?=[()])/g,"").replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g,"fração{$1}{$2}")
      .replace(/\\cdot\b/g,"·").replace(/\\times\b/g,"×").replace(/\\sqrt\b/g,"√")
      .replace(/\\pi\b/g,"π").replace(/\\infty\b/g,"∞").replace(/\{,\}/g,",").trim()
  }
  // Troca nome(…) por antes…depois, respeitando os parênteses de dentro.
  function trocarParenteses(texto, procura, antes, depois) {
    for (let achado = procura.exec(texto); achado; achado = procura.exec(texto)) {
      const inicio = achado.index+achado[0].length
      let fundo = 1
      let fim = inicio
      while (fim<texto.length && fundo) {
        if (texto[fim]==="(") fundo++
        if (texto[fim]===")") fundo--
        fim++
      }
      if (fundo) throw Error("Falta fechar um parêntese no texto colado.")
      texto = texto.slice(0,achado.index)+antes+texto.slice(inicio,fim-1)+depois+texto.slice(fim)
    }
    return texto
  }
  // Texto comum, como 2^10 ou sen(30). Em LaTeX, 2^10 seria 2¹·0, e sen seria s·e·n.
  function lerTextoComum(texto) {
    texto = texto.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,p => "^{"+[...p].map(c => c==="⁻" ? "-" : "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)).join("")+"}")
    texto = trocarParenteses(texto,/(?<![A-Za-z\\])(?:sqrt|raiz)\(/,"\\sqrt{","}")
    texto = trocarParenteses(texto,/√\s*\(/,"\\sqrt{","}")
    texto = trocarParenteses(texto,/\^\(/,"^{","}")
    return texto.replace(/−/g,"-").replace(/\*\*/g,"^").replace(/\*/g,"\\cdot ")
      .replace(/\^([+-]?\d+(?:[.,]\d+)?|-[A-Za-z])/g,"^{$1}")
      .replace(/(?<![A-Za-z\\{])(arcsen|arccos|arctg|arsenh|arcosh|artgh|senh|cosh|tgh|sen|sin|cos|tg|tan|sec|cossec|cotg|ln|log|mdc|mmc|nCr|nPr|int|frac|mod|Ans)(?![A-Za-z])/g,
        (tudo,nome) => ["cos","sin","tan","sec","ln","log","arccos","cosh"].includes(nome) ? "\\"+nome+" " : "\\operatorname{"+nome+"}")
      .replace(/(?<![A-Za-z\\])pi(?![A-Za-z])/g,"\\pi ")
  }
  function reler(texto) {
    return lerTextoComum(texto).replaceAll("fração{","\\frac{").replaceAll("·","\\cdot ")
      .replaceAll("×","\\times ").replaceAll("√","\\sqrt ").replaceAll("π","\\pi ").replaceAll("∞","\\infty ")
      .replace(/(\d),(?=\d)/g,"$1{,}")
  }
  return { conta, precisao, buscar, mostrar, numero, converter, forma, parametros, aviso, exemplos, funcoes, codigos, macros, textual, reler, igualdade, comChaves }
})()

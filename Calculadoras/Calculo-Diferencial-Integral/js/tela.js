const Tela = (() => {
  MathfieldElement.fontsDirectory = null
  MathfieldElement.soundsDirectory = null
  const pegar = id => document.getElementById(id)
  const campo = pegar('campo')
  let modo = ''
  let funcaoLida = ''
  const opcoes = pegar('opcoes')
  const saida = pegar('saida')
  const erro = pegar('erro')
  const arvore = Escrita.arvore
  let versao = 0
  let ultima = ''
  Escrita.prepararCampo(campo)

  function criar(pai, nome, texto = '') {
    const item = document.createElement(nome)
    item.textContent = texto
    pai.append(item)
    return item
  }

  function botao(pai, nome, acao) {
    const item = criar(pai,'button',nome)
    item.type = 'button'
    item.onclick = acao
    return item
  }

  const integral = '\\int_{#?}^{#?}'
  const basico = {
    'x²':'#@^2','xⁿ':'#@^{#?}','logₙ':'\\log_{#?}(#@)','√':'\\sqrt{#@}','ⁿ√':'\\sqrt[#?]{#@}','eˣ':'e^{#@}','°':'^\\circ',
    'sen':'\\operatorname{sen}(#@)','cos':'\\cos(#@)','tan':'\\tan(#@)','θ':'\\theta','∞':'\\infty','|x|':'|#@|','df':null,
    '∂/∂x':'\\frac{\\partial}{\\partial x}(#@)','d/dx':'\\frac{d}{dx}(#@)','df/dt':null,
    '∫':'\\int #@\\,dx','∫ₐᵇ':integral+'#@\\,dx','∬':integral.repeat(2)+'#@\\,dy\\,dx','∭':integral.repeat(3)+'#@\\,dz\\,dy\\,dx'
  }
  const completa = {'( )′':"(#@)'",'d²/dx²':'\\frac{d^2}{dx^2}(#@)','∂²/∂x∂y':'\\frac{\\partial^2}{\\partial x\\partial y}(#@)'}
  for (const nome of 'sec cossec cotg arcsen arccos arctg arcsec arccsc arccotg senh cosh tgh ln'.split(' ')) {
    completa[nome] = '\\operatorname{'+nome+'}(#@)'
  }
  for (const letra of 'xyztab') completa[letra] = letra
  completa.Apagar = ''
  const operacoes = {
    'd/dx':'Ordinária','∂/∂x':'Parcial','df':'Total df','df/dt':'Total df/dt',
    '∫':'Indefinida','∫ₐᵇ':'Definida','∬':'Dupla','∭':'Tripla',
    '( )′':'Ordinária','d²/dx²':'Ordinária','∂²/∂x∂y':'Parcial'
  }

  let modeloInserido = ''
  let antesDoModelo = ''
  function recuperarFuncao() {
    if (modeloInserido && campo.value === modeloInserido) campo.value = antesDoModelo
    else if (ultima === campo.value && funcaoLida) campo.value = funcaoLida
    modeloInserido = ''
    ultima = ''
  }

  function focarCampo() {
    ;(campo.shadowRoot?.querySelector('[part=keyboard-sink]') || campo).focus()
  }

  function aplicar(nome,modelo) {
    focarCampo()
    if (operacoes[nome]) {
      recuperarFuncao()
      antesDoModelo = campo.value
      const novo = operacoes[nome]
      const desativar = novo.startsWith('Total') && modo === novo
      escolher(desativar?'':novo)
      if (modelo === null) {
        focarCampo()
        return
      }
      if (campo.value && campo.selectionIsCollapsed) campo.executeCommand('selectAll')
      campo.insert(modelo.replace('#@',campo.value?'#@':'#?'))
      modeloInserido = campo.value
    } else if (modelo) campo.insert(modelo)
    else campo.executeCommand('deleteBackward')
    campo.dispatchEvent(new Event('input'))
    focarCampo()
  }

  function teclado(id, teclas) {
    const painel = id === 'teclas' ? criar(pegar(id),'div') : pegar(id)
    for (const [nome,modelo] of Object.entries(teclas)) {
      const tecla = botao(painel,nome,()=>aplicar(nome,modelo))
      tecla.onmousedown = evento => evento.preventDefault()
      tecla.setAttribute('aria-label','Tecla '+nome)
      if (operacoes[nome]) tecla.dataset.modo = operacoes[nome]
    }
  }
  const principais = Object.entries(basico)
  teclado('teclas',Object.fromEntries(principais.slice(0,7)))
  teclado('teclas',Object.fromEntries(principais.slice(7,13)))
  teclado('teclas',Object.fromEntries(principais.slice(13)))
  teclado('extra',completa)
  pegar('mais').onchange = evento => pegar('extra').hidden = !evento.target.checked

  function limpar() {
    versao++
    Graficos.limpar()
    saida.replaceChildren()
    pegar('leitura').hidden = true
    erro.textContent = ''
  }

  function entrada(pai,nome,id,valor) {
    const item = criar(criar(pai,'label',nome),'input')
    item.id = id
    item.value = valor
    item.oninput = limpar
    return item
  }

  function escolher(novo) {
    modo = novo
    for (const botao of document.querySelectorAll('[data-modo]')) {
      botao.setAttribute('aria-pressed',String(botao.dataset.modo === modo))
    }
    eixos = undefined
    limpar()
    opcoes.replaceChildren()
    pegar('valores').replaceChildren()
    if (modo === 'Total df/dt') {
      entrada(opcoes,'x(t) em LaTeX','xt','\\cos(t)')
      entrada(opcoes,'y(t) em LaTeX','yt','\\sin(t)')
    }
  }

  function reconhecer(lido) {
    if (!lido.tipo || ultima === campo.value) return
    const limites = lido.limites
    const letras = lido.variaveis
    if (limites.length) {
      if (limites.length > 3) throw Error('Use até três integrais.')
      escolher(limites.length === 1 && limites[0][1] !== null ? 'Definida' : ['','Indefinida','Dupla','Tripla'][limites.length])
    } else {
      escolher(new Set(letras).size > 1 || campo.value.includes('partial') ? 'Parcial' : 'Ordinária')
    }
    ultima = campo.value
    funcaoLida = Escrita.paraTela(lido.funcao)
  }

  let faixa = [-10,10]
  let eixos
  function pedido(lido) {
    if (!modo) throw Error('Escolha uma operação no teclado ou digite a expressão completa.')
    const campos = {}
    if (modo === 'Total df/dt') {
      for (const chave of ['xt','yt']) {
        const texto = pegar(chave).value.trim()
        if (!texto) throw Error('Preencha '+pegar(chave).parentElement.textContent+'.')
        campos[chave] = arvore(texto)
      }
    } else if (modo === 'Ordinária') {
      campos.v = lido.variaveis[0] || (lido.linhas && lido.letras[0]) || 'x'
      campos.ordem = String(lido.linhas || lido.variaveis.length || 1)
    } else if (modo === 'Parcial') {
      campos.v = lido.variaveis.join(',') || 'x'
    } else if (!modo.startsWith('Total')) {
      if (!lido.limites.length && modo !== 'Indefinida') throw Error('Complete a integral ou escolha uma tecla de integração.')
      campos.v0 = 'x'
      lido.limites.forEach(([v,a,b],i)=>{
        campos['v'+i] = v
        if (modo !== 'Indefinida') {
          if (a === null || b === null) throw Error('Preencha os dois limites de cada integral.')
          campos['a'+i] = arvore(Escrita.paraTela(a))
          campos['b'+i] = arvore(Escrita.paraTela(b))
        }
      })
    }
    const valores = Object.fromEntries([...pegar('valores').querySelectorAll('input')].map(i=>[i.dataset.nome,i.value.replace(',','.')]))
    return {acao:'resolver',arvore:arvore(campo.value),modo,campos,valores,faixa,eixos}
  }

  function formula(pai,latex) {
    const item = criar(pai,'math-field')
    item.readOnly = true
    item.setAttribute('tabindex','0')
    item.value = Escrita.paraTela(latex)
    return item
  }

  function mostrarPassos(grupos) {
    if (!grupos.length) return
    const painel = criar(saida,'section')
    criar(painel,'h2','Passo a passo')
    const comandos = criar(painel,'div')
    comandos.className = 'linha'
    for (const abrir of [true,false]) {
      botao(comandos,abrir?'Abrir todos':'Fechar todos',()=>{
        for (const item of painel.querySelectorAll('details')) item.open = abrir
      })
    }
    for (const [titulo,passos] of grupos) {
      criar(painel,'h3',titulo)
      passos.forEach((passo,i)=>{
        const item = criar(painel,'details')
        criar(item,'summary',(i+1)+'° '+passo.regra)
        if (passo.formula) formula(item,passo.formula)
        for (const [nome,valor] of passo.escolhas) formula(item,nome+'='+valor)
        criar(item,'p',passo.explicacao)
        formula(item,passo.antes)
        formula(item,'\\Rightarrow '+passo.depois)
      })
    }
  }

  const elevado = n=>[...String(n)].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[c] ?? '⁻').join('')
  function numero(n) {
    const tamanho = Math.abs(n)
    if (!tamanho || (tamanho>=1e-5 && tamanho<1e12)) return n.toLocaleString('pt-BR',{maximumSignificantDigits:8,useGrouping:false})
    const [mantissa,expoente] = n.toExponential(7).split('e')
    return Number(mantissa).toLocaleString('pt-BR',{maximumSignificantDigits:8})+' × 10'+elevado(Number(expoente))
  }
  function mostrar(r) {
    pegar('conta').value = Escrita.paraTela(r.conta)
    const valores = pegar('valores')
    valores.replaceChildren()
    for (const [nome,n] of Object.entries(r.valores || {})) {
      entrada(valores,'Conferir em '+nome,'valor_'+nome,String(n).replace('.',',')).dataset.nome = nome
    }
    const painel = criar(saida,'section')
    if (r.exata) {
      criar(painel,'h2',r.confere?'Resposta exata':'Expressão sem confirmação')
      formula(painel,r.exata).className = r.confere?'exata':''
      botao(painel,'Copiar LaTeX',async evento=>{
        try {
          await navigator.clipboard.writeText(r.exata)
          evento.target.textContent = 'Copiado'
        } catch {
          criar(painel,'p',r.exata)
        }
      })
    }
    if (r.numerica !== undefined) criar(painel,'h3','Aproximação numérica '+numero(r.numerica))
    const especiais = [
      [/\\operatorname\{erf\}/,'Função erro, integral da gaussiana normalizada.'],
      [/\\operatorname\{Si\}/,'Integral do seno dividido pelo argumento.'],
      [/\\operatorname\{Ei\}/,'Integral exponencial.'],
      [/\\operatorname\{Ci\}/,'Integral do cosseno dividido pelo argumento.'],
      [/\\operatorname\{li\}/,'Integral logarítmica, de 1 dividido por ln x.'],
      [/\\operatorname\{sign\}/,'sgn(u) vale 1 para u positivo e −1 para u negativo.'],
      [/(?:^|[^A-Za-z\\])[SC]\\left\(|fresnel/i,'Integrais de Fresnel de seno ou cosseno com fase quadrática.']
    ]
    for (const [padrao,texto] of especiais) {
      if (r.exata && padrao.test(r.exata)) criar(painel,'p',texto)
    }
    if (r.pares) {
      criar(painel,'h3',r.confere?'Resposta numérica':'Comparação numérica')
      for (const [i,[a,b]] of r.pares.entries()) {
        const rotulo = r.rotulos?.[i] || ''
        criar(painel,'p',rotulo+' Exata '+numero(a)+' · Numérica '+numero(b))
      }
      criar(painel,'strong',r.confere?'Confere':'Os métodos divergem. Não use estes valores.').className = r.confere?'':'alerta'
    }
    if (r.condicao) criar(painel,'p',r.condicao)
    if (r.aviso) criar(painel,'p',r.aviso).className = 'alerta'
    criar(painel,'p','Letras reais · Radianos (45° aceito) · log decimal · Raiz ímpar com letra exige radicando positivo · xˣ exige x > 0.')
    if (r.confere) mostrarPassos(r.grupos)
    if (r.semGrafico) criar(painel,'p',r.semGrafico)
    if (!r.grafico) return
    const grafico = criar(saida,'section')
    criar(grafico,'h2','Gráfico')
    const g = r.grafico
    if (g.faixa) {
      const linha = criar(grafico,'div')
      linha.className = 'linha'
      const extremos = faixa.map((n,i)=>entrada(linha,i?'Até':'De','faixa'+i,String(n).replace('.',',')))
      extremos.forEach(item=>item.oninput=null)
      const seletores = []
      if (g.letras.length>2) {
        for (const eixo of g.eixos) {
          const seletor = criar(criar(linha,'label','Eixo '+(seletores.length+1)),'select')
          for (const v of g.letras) seletor.add(new Option(v,v,false,v===eixo))
          seletores.push(seletor)
        }
      }
      botao(linha,'Atualizar gráfico',()=>{
        const numeros = extremos.map(i=>i.value.trim()?Number(i.value.replace(',','.')):NaN)
        if (!numeros.every(Number.isFinite) || numeros[0]>=numeros[1]) {
          erro.textContent = 'O início deve ser menor que o fim. Use números reais.'
          return
        }
        faixa = numeros
        eixos = seletores.length ? seletores.map(i=>i.value) : undefined
        pegar('dados').requestSubmit()
      })
    }
    try {
      Graficos.desenhar(grafico,g)
    } catch (e) {
      criar(grafico,'p','Não foi possível desenhar este gráfico. '+e.message).className = 'alerta'
    }
  }

  async function calcular(evento) {
    evento.preventDefault()
    limpar()
    let atual = versao
    try {
      if (!campo.value) throw Error('Escreva a função antes de calcular.')
      const lido = await Motor.pedir({acao:'entender',arvore:arvore(campo.value)})
      if (atual !== versao) return
      if (lido.erro) throw Error(lido.erro)
      reconhecer(lido)
      atual = versao
      const req = pedido(lido)
      pegar('conta').value = Escrita.paraTela(lido.funcao)
      pegar('leitura').hidden = false
      const resposta = await Motor.pedir(req)
      if (atual !== versao) return
      if (resposta.erro) throw Error(resposta.erro)
      mostrar(resposta)
    } catch (e) {
      if (atual === versao) {
        pegar('leitura').hidden = true
        erro.textContent = e.message
      }
    }
  }

  let espera
  campo.oninput = ()=>{
    eixos = undefined
    ultima = ''
    funcaoLida = ''
    if (!campo.value) {
      modeloInserido = ''
      if (!modo.startsWith('Total')) escolher('')
    }
    limpar()
    clearTimeout(espera)
    const atual = versao
    if (/\\(?:int|partial|frac)|['′]/.test(campo.value)) {
      espera = setTimeout(async ()=>{
        if (atual !== versao) return
        try {
          const lido = await Motor.pedir({acao:'entender',arvore:arvore(campo.value)})
          if (atual === versao && !lido.erro) reconhecer(lido)
        } catch {
          // Durante a digitação ainda podem faltar argumentos.
        }
      },600)
    }
    pegar('valores').replaceChildren()
  }

  escolher('')
  pegar('dados').onsubmit = calcular
  Motor.aoMudar(estado=>{
    pegar('estado').textContent = {carregando:'Carregando Python…',calculando:'Calculando…',pronto:'Pronto',falhou:'Falha ao carregar Python'}[estado]
    pegar('cancelar').hidden = !['carregando','calculando'].includes(estado)
  })
  pegar('cancelar').onclick = ()=>{
    limpar()
    Motor.cancelar()
    pegar('cancelar').hidden = true
    erro.textContent = 'Pedido cancelado.'
  }
  Motor.carregar().catch(e=>erro.textContent=e.message)
})()

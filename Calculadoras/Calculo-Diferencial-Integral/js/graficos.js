const Graficos = (() => {
  const quadros = []
  const cor = nome=>getComputedStyle(document.body).getPropertyValue('--'+nome).trim()
  const tom = i=>cor(i?'destaque':'texto')
  function limpar() {
    while (quadros.length) {
      const {q,observador} = quadros.pop()
      observador.disconnect()
      JXG.JSXGraph.freeBoard(q)
    }
  }
  function criar(pai,nome,texto='') {
    const elemento = document.createElement(nome)
    elemento.textContent = texto
    pai.append(elemento)
    return elemento
  }
  function intervalo(numeros) {
    const lista = numeros.filter(Number.isFinite)
    if (!lista.length) return [-1,1]
    const a = Math.min(...lista)
    const b = Math.max(...lista)
    const margem = (b-a)*0.1 || 1
    return [a-margem,b+margem]
  }
  // Perto de um polo a curva cresce sem fim e achata o resto. Nesse caso o eixo para em um valor menor.
  function cortar(numeros) {
    const alturas = numeros.filter(Number.isFinite).map(Math.abs).sort((a,b)=>a-b)
    const comum = alturas[Math.floor(alturas.length*0.9)]
    if (!comum || alturas.at(-1)<=20*comum) return null
    return Number((5*comum).toPrecision(1))
  }
  function quadro(pai,titulo,x,y,eixos=true) {
    const caixa = criar(pai,'div')
    criar(caixa,'h3',titulo)
    const alvo = criar(caixa,'div')
    alvo.className = 'jxgbox'
    alvo.id = 'quadro'+quadros.length
    const q = JXG.JSXGraph.initBoard(alvo.id,{
      boundingbox:[x[0],y[1],x[1],y[0]],axis:eixos,resize:{enabled:false},showCopyright:false,showNavigation:false,
      defaultAxes:{x:{ticks:{label:{strokeColor:tom(0)}}},y:{ticks:{label:{strokeColor:tom(0)}}}}
    })
    // O redimensionamento agendado pela biblioteca pode sobreviver ao quadro.
    const observador = new ResizeObserver(([evento])=>{
      const {width,height} = evento.contentRect
      if (q.renderer && width && height) q.resizeContainer(width,height,true)
    })
    observador.observe(alvo)
    quadros.push({q,observador})
    return q
  }
  function curva(q,pontos,i,area=false) {
    q.create('curve',[pontos.map(p=>p[0]),pontos.map(p=>p[1]??NaN)],{
      strokeColor:tom(i),strokeWidth:area?0:2,dash:i?2:0,
      fillColor:area?tom(1):'none',fillOpacity:area?0.25:0
    })
  }
  function linhas(pai,g) {
    const alturas = g.linhas.flat().map(p=>p[1])
    const corte = cortar(alturas)
    const y = intervalo([0,...alturas.map(n=>corte && Number.isFinite(n)?Math.max(-corte,Math.min(corte,n)):n)])
    if (corte) criar(pai,'p','A curva passa de '+corte.toLocaleString('pt-BR')+' em algum ponto. O eixo vertical foi cortado para mostrar o resto.')
    const q = quadro(pai,'━ Função · ┄ '+(g.area?'Valor da integral':'Resultado'),g.faixa,y)
    if (g.area) {
      const [a,b] = g.area
      const p = g.linhas[0].filter(([x])=>(a===null || b===null || (x-a)*(x-b)<=0))
      if (p.length && p.every(v=>v[1]!==null)) curva(q,[[p[0][0],0],...p,[p.at(-1)[0],0]],0,true)
    }
    g.linhas.forEach((p,i)=>curva(q,p,i))
    if (g.ponto!==undefined) q.create('line',[[g.ponto,0],[g.ponto,1]],{strokeColor:cor('texto-suave'),strokeWidth:1,dash:1})
  }
  function superficie(pai,malhas,titulo,corBase=0,ponto) {
    const pontos = malhas.flat(2)
    const limites = [0,1,2].map(i=>intervalo(pontos.map(p=>p[i])))
    // O JSXGraph desenha marcas unitárias. Normalizar evita milhões de marcas.
    const escalas = limites.map(([a,b])=>Math.max(Math.abs(a),Math.abs(b))/4)
    const normalizar = p=>p.map((v,i)=>v===null?null:v/escalas[i])
    malhas = malhas.map(m=>m.map(l=>l.map(normalizar)))
    if (ponto) ponto = normalizar(ponto)
    const q = quadro(pai,titulo,[-8,8],[-8,8],false)
    criar(q.containerObj.parentElement,'p','Cada unidade dos eixos X, Y e Z vale, respectivamente, '+escalas.map(n=>n.toLocaleString('pt-BR',{maximumSignificantDigits:5})).join(' · '))
    const vista = q.create('view3d',[[-5,-4],[9,9],[[-4,4],[-4,4],[-4,4]]],{})

    malhas.forEach((m,i)=>{
      const n = m.length-1
      const coordenada = k=>(u,v)=>m[Math.round(u)]?.[Math.round(v)]?.[k]??NaN
      const estilo = {stepsU:n,stepsV:n,strokeColor:tom(i+corBase),strokeWidth:1}
      if (ponto) {
        const a = m[0][0][0]
        const b = m[n][n][0]
        const indice = v=>Math.round(n*(v-a)/(b-a))
        const altura = (x,y)=>m[indice(y)]?.[indice(x)]?.[2]??NaN
        vista.create('functiongraph3d',[altura,[a,b],[a,b]],estilo)
      } else {
        vista.create('parametricsurface3d',[coordenada(0),coordenada(1),coordenada(2),[0,n],[0,n]],estilo)
      }
    })
    if (ponto && ponto.every(Number.isFinite)) vista.create('point3d',ponto,{name:'P',size:3,color:tom(!corBase)})

  }
  function desenhar(pai,g) {
    criar(pai,'p','Eixos · '+g.eixos.join(', '))
    for (const [v,n] of Object.entries(g.fixos||{})) criar(pai,'p',v+' fixado em '+n.toLocaleString('pt-BR',{maximumSignificantDigits:8}))
    if (g.linhas) return linhas(pai,g)
    const grade = criar(pai,'div')
    grade.className = 'graficos'
    if (g.grades) {
      const x = i=>g.faixa[0]+i*(g.faixa[1]-g.faixa[0])/20
      g.grades.forEach((valores,i)=>{
        const m = valores.map((linha,j)=>linha.map((z,k)=>[x(k),x(j),z]))
        superficie(grade,[m],(g.grades.length===3?['Função','Parcial em x','Parcial em y']:['Função','Derivada'])[i],i,g.pontos[i])
      })
    } else if (g.malhas.length===1) {
      const m = g.malhas[0]
      const borda = [...m.map(l=>l[0]),...m.map(l=>l.at(-1)).reverse(),m[0][0]]
      const q = quadro(grade,'Região',intervalo(borda.map(p=>p[0])),intervalo(borda.map(p=>p[1])))
      curva(q,borda,0,true)
      curva(q,borda,0)
      superficie(grade,[m],'Função sobre a região',1)
    } else {
      criar(pai,'p','A função exigiria quatro dimensões. Exibimos os limites inferior e superior.')
      superficie(grade,g.malhas,'Região entre as superfícies')
    }
  }
  return {desenhar,limpar}
})()

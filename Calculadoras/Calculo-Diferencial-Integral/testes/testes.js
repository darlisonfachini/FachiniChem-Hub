const Testes = (async () => {
  const casos = []
  function incluir(f,modo,campos,esperado,valores={}) {
    casos.push({f,modo,campos,esperado,valores})
  }
  function derivada(f,ordem,x,n) {
    incluir(f,'Ordinária',{v:'x',ordem:String(ordem)},n,{x})
  }
  function definida(f,a,b,n) {
    incluir(f,'Definida',{v0:'x',a0:a,b0:b},n)
  }
  derivada('x^2',2,1,2)
  derivada('x^2\\sin(3x)',1,1,-2.687737474)
  derivada('x^x',1,2,6.772588722)
  derivada('\\frac{x^2+1}{x-1}',1,3,0.5)
  derivada('e^{2x}',3,0,8)
  incluir('x^2y^3','Parcial',{v:'y,x'},12,{x:2,y:1})
  incluir('x^2y','Total df/dt',{xt:['Cos','t'],yt:['Sin','t']},-0.607418796)
  definida('xe^x',0,1,1)
  definida('\\ln(x)',1,'e',1)
  definida('\\sqrt{4-x^2}',0,2,Math.PI)
  definida('e^{-x^2}','NegativeInfinity','PositiveInfinity',Math.sqrt(Math.PI))
  definida('\\frac{1}{2+\\cos(x)}',0,['Multiply',2,'Pi'],3.627598728)
  definida('\\sqrt{1+\\cos^2(x)}',0,'Pi',3.820197789)
  definida('1/x',-1,1,'diverge')
  definida('1/x^2',-1,1,'diverge')
  definida('1/x',0,1,'diverge')
  incluir('\\sqrt{\\tan(x)}','Indefinida',{v0:'x'},'Não encontrei')
  incluir('\\frac{1}{x\\sqrt{x^2-1}}','Indefinida',{v0:'x'},'Não encontrei')
  incluir('x+y','Dupla',{v0:'y',a0:['Square','x'],b0:'x',v1:'x',a1:0,b1:1},3/20)
  const caixa = {v0:'z',a0:0,b0:1,v1:'y',a1:0,b1:2,v2:'x',a2:0,b2:3}
  incluir('xyz','Tripla',caixa,4.5)
  incluir('1','Tripla',{...caixa,b0:['Subtract',1,'x','y'],b1:['Subtract',1,'x'],b2:1},1/6)
  incluir('\\int_0^{\\ln(2)} e^x\\,dx','Definida',{v0:'x',a0:0,b0:['Ln',2]},1)
  incluir('\\int \\operatorname{sen}(\\theta)\\,d\\theta','Indefinida',{v0:'theta'},Math.sin(1))
  incluir('\\int_0^{\\infty} e^{-ax}\\,dx','Definida',{v0:'x',a0:0,b0:'PositiveInfinity'},0.5,{a:2})
  incluir('\\ln{\\left(x \\right)}^{2}','Ordinária',{v:'x',ordem:'1'},Math.LN2,{x:2})
  incluir('\\int \\operatorname{sen}x\\,dx','Indefinida',{v0:'x'},Math.sin(1))
  incluir('\\frac{1}{2}\\,x','Ordinária',{v:'x',ordem:'1'},0.5)
  incluir('\\left\\lbrack x+1\\right\\rbrack^2','Ordinária',{v:'x',ordem:'1'},4,{x:1})
  let falhas = 0
  for (const caso of casos) {
    const item = document.createElement('li')
    document.querySelector('ol').append(item)
    item.textContent = caso.modo+' · '+caso.f
    try {
      const r = await Motor.pedir({...caso,acao:'resolver',arvore:Escrita.arvore(caso.f)})
      const n = r.numerica ?? r.pares?.[0][1]
      const certo = typeof caso.esperado==='string' ? r.aviso?.includes(caso.esperado)
        : Math.abs(n-caso.esperado)<1e-7 && (r.confere || r.numerica!==undefined)
      if (!certo) throw Error('Esperado '+caso.esperado+', veio '+(r.erro??n??r.aviso))
      item.textContent += ' · passou'
    } catch (erro) {
      falhas++
      item.textContent += ' · FALHOU '+erro.message
    }
  }
  document.querySelector('p').textContent = casos.length+' testes, '+falhas+' falhas'
})()

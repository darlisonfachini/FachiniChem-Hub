const Graficos = (() => {
  const quadros = [];
  const cor = nome => getComputedStyle(document.body).getPropertyValue("--"+nome).trim();

  function limpar() {
    while (quadros.length) {
      const {q,observador} = quadros.pop();
      observador.disconnect();
      JXG.JSXGraph.freeBoard(q);
    }
  }

  function quadro(pai,faixa,vertical) {
    const alvo = document.createElement("div");
    alvo.id = "quadro"+quadros.length;
    alvo.className = "jxgbox";
    pai.append(alvo);
    const eixo = {ticks:{label:{strokeColor:cor("texto"),autoPosition:true,display:"internal"},drawLabels:true}};
    // Com o eixo vertical na borda, os números dele ficariam fora do quadro.
    const sobra = 0.07*(faixa[1]-faixa[0]);
    const esquerda = faixa[0] <= 0 && faixa[0] > -sobra ? -sobra : faixa[0];
    const q = JXG.JSXGraph.initBoard(alvo.id,{
      boundingbox:[esquerda,vertical[1],faixa[1],vertical[0]],
      pan:{enabled:false},zoom:{enabled:false},axis:true,showCopyright:false,showNavigation:false,resize:{enabled:false},
      defaultAxes:{x:eixo,y:eixo}
    });
    const observador = new ResizeObserver(([evento])=>{
      const {width,height} = evento.contentRect;
      if (q.renderer && width && height) q.resizeContainer(width,height,true);
    });
    observador.observe(alvo);
    quadros.push({q,observador});
    return q;
  }

  function linha(q,pontos,indice,nome,suave=false) {
    if (pontos.length < 2) return;
    q.create("curve",[pontos.map(p=>p[0]),pontos.map(p=>p[indice])],{
      strokeWidth:suave ? 1.3 : 2.6,strokeOpacity:suave ? 0.55 : 1,
      strokeColor:cor(nome),fixed:true,highlight:false
    });
  }

  function ponto(q,x,y) {
    q.create("point",[x,y],{name:"",size:3,color:cor("destaque"),fixed:true});
  }

  function desenhar(pai,d,indices) {
    limpar();
    pai.replaceChildren();
    const alturas = d.alturas ? indices.map(i=>d.alturas[i-1]) : [[-5,5]];
    const vertical = [Math.min(...alturas.map(a=>a[0])),Math.max(...alturas.map(a=>a[1]))];
    const q = quadro(pai,d.faixa,vertical);
    q.suspendUpdate();
    const xs = [];
    const ys = [];
    // Traços do mesmo tamanho na tela, qualquer que seja a escala de cada eixo.
    const escala = (d.faixa[1]-d.faixa[0])*pai.clientHeight/((vertical[1]-vertical[0])*pai.clientWidth);
    for (const [x,y,m] of d.direcoes) {
      const dx = 0.014*(d.faixa[1]-d.faixa[0])/Math.hypot(1,m*escala);
      xs.push(x-dx,x+dx,NaN);
      ys.push(y-m*dx,y+m*dx,NaN);
    }
    if (xs.length) q.create("curve",[xs,ys],{strokeColor:cor("texto-suave"),strokeWidth:1,strokeOpacity:0.46});
    for (const pontos of d.familia) linha(q,pontos,1,"texto-suave",true);
    indices.forEach((i,n)=>linha(q,d.pontos,i,["destaque","texto","texto-suave"][n]));
    if (d.inicial) ponto(q,d.inicial[0],d.inicial[1]);
    q.unsuspendUpdate();
  }

  function fase(pai,d,i,j) {
    const pares = d.pontos.map(p=>[p[i+1],p[j+1]]);
    function faixa(indice) {
      const valores = pares.map(p=>p[indice]);
      const a = Math.min(...valores,0);
      const b = Math.max(...valores,0);
      const margem = (b-a)*0.1 || 1;
      return [a-margem,b+margem];
    }
    const q = quadro(pai,faixa(0),faixa(1));
    linha(q,pares,1,"destaque");
    for (const fixo of d.fixos) ponto(q,fixo[i],fixo[j]);
  }
  function funcao(pai,dados) {
    const {de,ate,altura} = dados
    const q = quadro(pai,[de,ate],altura)
    q.suspendUpdate()
    const estilo = {dash:2,strokeColor:cor("texto-suave"),strokeWidth:1.5,fixed:true,highlight:false}
    for (const x of dados.verticais) {
      q.create("segment",[[x,altura[0]],[x,altura[1]]],estilo)
    }
    for (const [m,b] of dados.retas) {
      q.create("segment",[[de,m*de+b],[ate,m*ate+b]],estilo)
    }
    for (const parte of dados.trechos) {
      if (parte.length === 1) ponto(q,...parte[0])
      // O SVG não aceita coordenadas enormes perto de um polo. Cortamos só fora da janela.
      else {
        const margem = altura[1]-altura[0]
        const limite = y => Math.max(altura[0]-margem,Math.min(altura[1]+margem,y))
        linha(q,parte.map(([x,y]) => [x,limite(y)]),1,"destaque")
      }
    }
    for (const [x,y] of dados.marcas) ponto(q,x,y)
    for (const par of dados.furos) {
      q.create("point",par,{name:"",size:4,fixed:true,strokeColor:cor("destaque"),fillColor:cor("campo")})
    }
    q.unsuspendUpdate()
  }
  return {limpar,desenhar,fase,funcao};
})();

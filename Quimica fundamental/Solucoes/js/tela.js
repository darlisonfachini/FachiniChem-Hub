const Tela=(()=>{
 const {exigir,molar}=Solucoes
 function criar(p,tag,texto='',classe=''){
  const e=document.createElement(tag)
  e.textContent=texto;e.className=classe;p.append(e);return e
 }
 // Quatro algarismos significativos, sem arredondar a parte inteira. O CSV guarda o valor completo.
 const formato=(x,n=4)=>{
  const a=Math.abs(x)
  if(a!==0&&(a<.0001||a>=1e7))return x.toExponential(n-1).replace('.',',')
  return x.toLocaleString('pt-BR',{maximumSignificantDigits:Math.max(n,Math.floor(Math.log10(a||1))+1),useGrouping:false})
 }
 const fixo=(x,n=3)=>x.toFixed(n).replace('.',',')
 const formula=s=>s.replace(/(?<!·\d*)\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d])
 const barra=document.querySelector('[role=tablist]'),form=document.querySelector('form'),saida=document.querySelector('#saida')
 function limpar(){saida.replaceChildren();saida.hidden=true;form.querySelectorAll('.erro').forEach(e=>e.textContent='')}
 form.oninput=limpar
 function grupo(p,titulo){
  const bloco=criar(p,'div','', 'bloco')
  if(titulo)criar(bloco,'h3',titulo)
  return criar(bloco,'div','','campos')
 }
 function botao(p,t,fn){
  const b=criar(p,'button',t);b.type='button';b.onclick=fn;return b
 }
 function campo(p,t,v='',opcoes){
  const l=criar(p,'label',t)
  const e=criar(l,opcoes?'select':'input')
  if(opcoes)for(const o of opcoes)e.add(new Option(formula(o),o))
  else {e.inputMode='decimal';e.autocomplete='off'}
  if(v!=='')e.value=v
  const erro=criar(l,'span','','erro')
  e.falha=msg=>{erro.textContent=msg;e.focus();throw new RangeError(t+' — '+msg)}
  e.num=(opcional=false,min=0,max=Infinity)=>{
   if(opcional&&!e.value.trim())return null
   const x=Calculo.lerNumero(e.value)
   if(x===null)e.falha('Informe um número válido.')
   if(x<=min||x>max)e.falha(min===-1?'Use um valor de 0 a '+max+'.':'Use um valor maior que '+min+(max<Infinity?' e até '+max:'')+'.')
   return x
  }
  return e
 }
 const lista=(p,t,ops,v='')=>campo(p,t,v,ops)
 function acao(t,fn){
  const erro=criar(form,'div','','erro');erro.role='alert'
  criar(form,'button',t).type='submit'
  form.onsubmit=ev=>{
   ev.preventDefault();limpar()
   try{fn();saida.hidden=false}
   catch(e){saida.replaceChildren();erro.textContent=e instanceof RangeError?e.message:'Não foi possível concluir o cálculo.';if(!(e instanceof RangeError))console.error(e)}
  }
 }
 const destaque=t=>criar(saida,'p',t,'resultado')
 const linha=t=>criar(saida,'p',t)
 function csv(nome,cab,dados){
  botao(saida,'Baixar CSV',()=>{
   const celula=x=>typeof x==='number'?String(x).replace('.',','):'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"'
   const texto=[cab,...dados].map(r=>r.map(celula).join(';')).join('\r\n')
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob(['\uFEFF',texto],{type:'text/csv;charset=utf-8'}))
   a.download=nome+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  })
 }
 function tabela(cab,dados){
  const tab=criar(criar(saida,'div','','rolagem'),'table')
  for(const r of [cab,...dados]){
   const tr=criar(tab,'tr')
   for(const x of r)criar(tr,r===cab?'th':'td',typeof x==='number'?formato(x):x)
  }
 }
 const unidades=['mol/L','g/L','mg/L','% m/v','% m/m','mol/kg']
 const TEORES=['% m/m (massa em massa)','% m/v (massa em volume)','% v/v (volume em volume)']
 const liquido=a=>Object.values(Densidades.achar(a)).some(Boolean)
 // Um bloco só, levado de um modo a outro: o reagente escolhido em Pesar continua em Diluir.
 // `reagente(p,opcoes)` põe o bloco em p e devolve o campo da massa molar.
 const reagente=(()=>{
  const bloco=document.createElement('div')
  const g=grupo(bloco),r=campo(g,'Reagente'),m=campo(g,'Massa molar (g/mol)')
  const linhaAchado=criar(bloco,'div','','titulo-com-botao'),achado=criar(linhaAchado,'p','','achado'),escolhas=criar(bloco,'div'),dica=criar(bloco,'p','','dica')
  achado.role='status'
  Object.assign(r,{id:'reagente',inputMode:'text',spellcheck:false,placeholder:'Nome, fórmula, SMILES, InChI, InChIKey ou CAS'})
  r.setAttribute('list','reagentes');m.id='massa-molar'
  const sugestoes=criar(bloco,'datalist');sugestoes.id='reagentes'
  const b=document.createElement('button')
  Object.assign(b,{type:'button',textContent:'Pesquisar',id:'pesquisar'})
  const linhaBusca=document.createElement('span');linhaBusca.className='pesquisa'
  r.replaceWith(linhaBusca);linhaBusca.append(r,b)
  // Vem do Hub. Sem a pasta dele, o botão não aparece.
  const levar=window.AbrirCom?.montar(linhaAchado,'Soluções, pH e tampão')
  let ultima=0,automatica='',atual=null,solido=false,ouvir=null
  function dizer(t,erro=false){achado.textContent=t;achado.classList.toggle('falha',erro)}
  function usar(a){
   limpar()
   atual=a;levar?.(a.smiles)
   m.value=automatica=String(Number(a.massa.toFixed(3))).replace('.',',')
   const nome=a.fonte?'"'+a.titulo+'" ('+a.fonte+')':a.titulo.length>60?'':a.smiles?a.titulo:formula(a.titulo)
   const avisos=[a.aviso,solido&&liquido(a)?'Este reagente costuma vir líquido ou em solução. Para medir o volume, use Medir líquido.':'']
   dizer(['Li como '+[nome,a.formula!==a.titulo&&formula(a.formula)].filter(Boolean).join(' · ')+' · '+automatica+' g/mol.',...avisos].filter(Boolean).join(' '))
   ouvir?.()
  }
  // Sem internet: a lista, uma fórmula ou um SMILES. Devolve se deu para ler.
  function local(){
   const a=Reagente.local(r.value)
   if(a){ultima++;escolhas.replaceChildren();usar(a)}
   return !!a
  }
  async function pesquisar(){
   if(local())return
   const vez=++ultima
   escolhas.replaceChildren()
   dizer(Busca.precisaDaRede(r.value)?'Procurando...':'')
   try{
    const achadas=await Reagente.buscar(r.value)
    if(vez!==ultima)return
    if(achadas.length===1)return usar(achadas[0])
    dizer('O PubChem tem '+achadas.length+' composições para "'+r.value.trim()+'". Escolha uma:')
    Busca.mostrarOpcoes(escolhas,achadas,smiles=>usar(achadas.find(a=>a.smiles===smiles)))
   }catch(e){
    if(vez!==ultima)return
    if(!(e instanceof Busca.ErroDeBusca))console.error(e)
    dizer((e instanceof Busca.ErroDeBusca?e.message:'Não consegui ler esse reagente.')+' Você também pode escrever a fórmula ou a massa molar.',true)
   }
  }
  // Outro reagente no campo: a massa do anterior não vale mais. A que a pessoa escreveu fica.
  r.addEventListener('input',()=>{
   ultima++;escolhas.replaceChildren();dizer('')
   if(m.value===automatica)m.value=''
   automatica='';atual=null;levar?.(null);ouvir?.()
  })
  r.addEventListener('change',local)
  r.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();pesquisar()}})
  m.addEventListener('input',()=>{if(m.value!==automatica)dizer(r.value.trim()?'Usando a massa molar que você escreveu.':'')})
  b.onclick=pesquisar
  Busca.aceitarMol(r,aviso=>{if(local()&&aviso)dizer(achado.textContent+' '+aviso)},e=>dizer(e.message,true))
  const num=m.num
  m.num=opcional=>!opcional&&!m.value.trim()?m.falha('Pesquise o reagente ou escreva a massa molar.'):num(opcional)
  // O SMILES que vem de outra ferramenta. "CO" aqui é sempre metanol, nunca a fórmula do monóxido.
  function receber(smiles){
   const a=Reagente.estrutura(smiles)
   r.value=smiles
   if(a)usar(a)
   else dizer('Não consegui ler a molécula que veio da outra ferramenta. Você também pode escrever a fórmula ou a massa molar.',true)
  }
  function por(p,{medir=false,pesar=false,texto='',aoMudar=null}={}){
   solido=pesar;ouvir=null
   const nomes=Object.keys(Dados.massas),outros=nomes.filter(n=>!liquido({titulo:n}))
   sugestoes.replaceChildren(...(medir?Densidades.nomes:pesar?outros:nomes).map(n=>new Option(n,n)))
   dica.textContent=(texto?texto+' ':'')+'Se o sal for hidratado, escreva a fórmula com a água, como CuSO₄·5H₂O. Nome, CAS e InChIKey são enviados ao OPSIN e ao PubChem; o resto fica no seu computador.'
   bloco.hidden=false;p.append(bloco)
   if(atual&&m.value===automatica)usar(atual)
   ouvir=aoMudar
   return Object.assign(m,{bloco,lido:()=>atual,texto:()=>r.value.trim()})
  }
  return Object.assign(por,{receber})
 })()
 function pipeta(v){if(v<.001)linha('Atenção — volume a pipetar menor que 1 µL.')}
 function preparar(modo='Diluir'){
  form.replaceChildren();limpar()
  const menu=criar(form,'div','','menu')
  for(const t of ['Pesar sólido','Medir líquido','Diluir','Série','Converter']){
   const b=botao(menu,t,()=>{preparar(t);form.querySelector('[aria-pressed=true]').focus()})
   b.setAttribute('aria-pressed',t===modo)
  }
  criar(form,'h2',modo)
  if(modo==='Diluir'){
   criar(form,'p','Deixe em branco o valor que deseja calcular.','dica')
   function par(t,k){
    const g=grupo(form,t)
    return [campo(g,'C'+k),lista(g,'Unidade de C'+k,unidades.slice(0,4)),campo(g,'V'+k),lista(g,'Unidade de V'+k,['mL','L','µL'])]
   }
   const m=reagente(form,{texto:'Em Diluir, a massa molar só é necessária para passar de mol/L a g/L, mg/L ou % m/v.'})
   const [a,u,b,v]=par('Solução estoque','₁'),[c,w,d,z]=par('Solução final','₂')
   acao('Calcular diluição',()=>{
    const mistas=(!u.selectedIndex)!==(!w.selectedIndex),conhecida=m.num(!mistas),M=conhecida??1
    const escala=e=>[1,1/M,.001/M,10/M][e.selectedIndex]
    const vol=e=>[.001,1,.000001][e.selectedIndex]
    const dados=[a,b,c,d],f=[escala(u),vol(v),escala(w),vol(z)]
    const valores=dados.map((e,i)=>e.num(true)===null?null:e.num()*f[i])
    const i=valores.indexOf(null)
    const r=Solucoes.diluir(...valores,!u.selectedIndex||!w.selectedIndex)
    const x=[r.a,r.b,r.c,r.d][i]/f[i]
    destaque(['C₁','V₁','C₂','V₂'][i]+' = '+(x>=.001&&x<10000?x.toPrecision(4).replace('.',','):formato(x))+' '+[u,v,w,z][i].value)
    linha('Solvente ≈ '+formato(r.s*1000)+' mL · Fator '+formato(r.f)+' · 1 parte em '+formato(r.f)+' partes no total.')
    if(conhecida)linha('Em massa · C₁ = '+formato(r.a*M)+' g/L · C₂ = '+formato(r.c*M)+' g/L')
    if(conhecida&&u.selectedIndex&&w.selectedIndex)linha('Em mol · C₁ = '+formato(r.a)+' mol/L · C₂ = '+formato(r.c)+' mol/L')
    pipeta(r.b*1000)
   })
  }else if(modo==='Série'){
   const g=grupo(form),c=campo(g,'Concentração inicial'),u=lista(g,'Unidade',unidades.slice(0,4)),f=campo(g,'Fator'),v=campo(g,'Volume preparado por tubo (mL)'),n=campo(g,'Número de tubos')
   acao('Calcular série',()=>{
    const r=Solucoes.serie(c.num(),f.num(),v.num(),n.num(),!u.selectedIndex)
    destaque('1 parte em '+formato(f.num())+' partes no total')
    linha('Depois de cada transferência ao próximo tubo, restam '+formato(r[0][2])+' mL no tubo anterior.')
    pipeta(r[0][1])
    const cab=['Tubo','Transferir (mL)','Solvente (mL)','Concentração ('+u.value+')']
    tabela(cab,r);csv('serie',cab,r)
   })
  }else if(modo==='Converter'){
   const m=reagente(form)
   const g=grupo(form),x=campo(g,'Concentração'),a=lista(g,'De',unidades),b=lista(g,'Para',unidades,'g/L'),d=campo(g,'Densidade da solução (g/mL)')
   a.onchange=b.onchange=()=>{
    m.bloco.hidden=![a,b].some(e=>[0,5].includes(e.selectedIndex))
    d.parentElement.hidden=Math.max(a.selectedIndex,b.selectedIndex)<4
   };a.onchange()
   criar(form,'p','mol/kg usa a massa do solvente. mg/L só aproxima ppm em solução aquosa diluída.','dica')
   acao('Converter',()=>destaque(formato(Solucoes.converter(x.num(),a.selectedIndex,b.selectedIndex,m.bloco.hidden?null:m.num(),d.parentElement.hidden?null:d.num()))+' '+b.value))
  }else if(modo==='Medir líquido'){
   criar(form,'p','Informe o teor do rótulo, como HCl 28%. Para líquido puro, use 100%. Deixe em branco o volume a medir, a concentração ou o volume final, o que deseja calcular.','dica')
   const M=reagente(form,{medir:true,aoMudar:()=>{if(teor.value===teorAutomatico)teor.value=teorAutomatico='';sugerir(true)}})
   const f=grupo(form,'No frasco'),teor=campo(f,'Teor (%)'),tipo=lista(f,'Tipo de teor',TEORES),d=campo(f,'Densidade (g/mL)')
   const fonte=criar(form,'p','','dica'),texto=criar(fonte,'span'),atalho=criar(fonte,'a','Procurar a densidade no PubChem')
   fonte.id='fonte-densidade';atalho.target='_blank';atalho.rel='noopener'
   let teorAutomatico='',densidadeAutomatica=''
   // Só troca valores que a própria página pôs. O que a pessoa escreveu fica.
   function sugerir(novo){
    const a=M.lido(),t=tipo.selectedIndex
    if(novo===true&&a&&!teor.value.trim()&&Densidades.achar(a).puro)teor.value=teorAutomatico='100'
    d.parentElement.hidden=fonte.hidden=t===1
    d.parentElement.firstChild.textContent=t===2?'Densidade do líquido puro (g/mL)':'Densidade do líquido do frasco (g/mL)'
    const escrita=d.value.trim()&&d.value!==densidadeAutomatica
    const s=escrita?null:Densidades.sugerir(a,t,Calculo.lerNumero(teor.value)??NaN)
    if(!escrita)d.value=densidadeAutomatica=s?fixo(s.d):''
    texto.textContent=s?'Densidade: '+s.texto+'. Se o rótulo trouxer outra, use a do rótulo. ':escrita?'Usando a densidade que você escreveu. ':'Use a densidade do rótulo ou do certificado do frasco. Confira a temperatura e, em solução, o teor. '
    const procurar=a?.smiles??M.texto()
    atalho.hidden=!procurar
    atalho.href='https://pubchem.ncbi.nlm.nih.gov/#query='+encodeURIComponent(procurar)
   }
   teor.oninput=d.oninput=tipo.onchange=()=>sugerir()
   const g=grupo(form,'Solução final'),b=campo(g,'Volume a medir (mL)'),c=campo(g,'Concentração (mol/L)'),v=campo(g,'Volume final (mL)')
   sugerir(true)
   acao('Calcular',()=>{
    const t=tipo.selectedIndex,x=[b.num(true),c.num(true),v.num(true)]
    const D=t===1?null:d.num()
    const C=Solucoes.frasco(t,teor.num(false,0,t===1?Infinity:100),D,M.num())
    const r=Solucoes.medir(C,x[0]===null?null:x[0]/1000,x[1],x[2]===null?null:x[2]/1000)
    destaque(['Medir '+formato(r.b*1000)+' mL',formato(r.c)+' mol/L',formato(r.d*1000)+' mL'][x.indexOf(null)])
    linha('No frasco · '+formato(C)+' mol/L')
    linha('Soluto na solução final · '+formato(r.c*r.d*M.num())+' g')
    if(t===0)linha('Em vez de medir o volume, dá para pesar '+formato(r.b*1000*D)+' g do líquido do frasco.')
    pipeta(r.b*1000)
   })
  }else{
   criar(form,'p','Deixe em branco a massa, a concentração ou o volume, o que deseja calcular.','dica')
   const M=reagente(form,{pesar:true}),g=grupo(form),a=campo(g,'Massa pesada (g)'),c=campo(g,'Concentração (mol/L)'),v=campo(g,'Volume final (mL)'),p=campo(g,'Pureza (%)','100')
   acao('Calcular',()=>{
    const x=[a.num(true),c.num(true),v.num(true)],V=x[2]===null?null:x[2]/1000
    const r=Solucoes.pesar(x[0],x[1],V,M.num(),p.num(false,0,100))
    destaque([formato(r.a)+' g',formato(r.c)+' mol/L',formato(r.v*1000)+' mL'][x.indexOf(null)])
    linha('Concentração em massa · '+formato(r.g)+' g/L')
   })
  }
  criar(form,'p','Complete o volume no balão. Ao diluir ácido, ponha o ácido sobre a água.','dica')
 }
 function validade(I){
  if(I>.5)linha('Atenção — força iônica acima de 0,5 mol/L. A correção de Davies perde a validade e o pH estimado pode errar em mais de uma unidade. Meça com o pHmetro.')
 }
 const limites=()=>criar(form,'p','Cálculo a 25 °C, com volumes somados. Não considera precipitação, complexos nem troca de CO₂ com o ar. O pH é estimado, não medido.','dica')
 function substancia(p,opcoes){
  const g=grupo(p),outro='Outro ácido ou base'
  const nome=lista(g,'Substância',[...opcoes,outro])
  const c=campo(g,'Concentração (mol/L)'),v=campo(g,'Volume (mL)')
  const extra=criar(p,'div')
  const h=grupo(extra,'Forma adicionada')
  const z=campo(h,'Carga z₀'),k=campo(h,'Prótons já perdidos (0 a 4)'),pk=campo(h,'pKa em ordem, separados por ;'),ions=campo(h,'Contraíons (carga:quantidade por mol)')
  for(const e of [pk,ions])e.inputMode='text'
  criar(extra,'p','Exemplo para NH₄Cl — z₀ = 1, prótons já perdidos = 0, pKa 9,245 e contraíon -1:1. Separe pares por ; ou deixe vazio se não houver.','dica')
  nome.onchange=()=>{extra.hidden=nome.value!==outro;c.parentElement.hidden=nome.value==='Água'}
  nome.onchange()
  return ()=>{
   let tipo=Dados.tipos[nome.value]
   if(!extra.hidden){
    const pares=ions.value.trim()?ions.value.split(';').map(s=>s.split(':').map(Calculo.lerNumero)):[]
    if(pares.some(a=>a.length!==2))ions.falha('Use carga:quantidade.')
    tipo=Ph.personalizar(z.num(false,-Infinity),pk.value.split(';').map(Calculo.lerNumero),k.num(false,-1,4),pares)
   }
   return {nome:nome.value,tipo,c:c.parentElement.hidden?0:c.num(false,0,20),v:v.num()}
  }
 }
 function mistura(){
  criar(form,'h2','pH de uma solução ou mistura')
  const linhas=criar(form,'div')
  function adicionar(agua=false){
   limpar()
   const p=criar(linhas,'div','','componente')
   p.ler=substancia(p,agua?['Água']:Object.keys(Dados.tipos))
   botao(p,'Remover',()=>{p.remove();limpar()})
  }
  adicionar()
  const menu=criar(form,'div','','menu')
  botao(menu,'+ Adicionar solução',()=>adicionar())
  botao(menu,'+ Adicionar água',()=>adicionar(true))
  acao('Calcular pH',()=>{
   exigir(linhas.childElementCount,'Adicione uma solução.')
   const r=Ph.misturar([...linhas.children].map(p=>p.ler()))
   const g=grupo(saida)
   // Fora da validade de Davies, o estimado deixa de ser o destaque.
   if(r.ph===null)criar(g,'p','pH estimado · não calculado')
   else criar(g,'p','pH estimado · '+fixo(r.ph),r.I>.5?'':'resultado')
   criar(g,'p','pH ideal · '+fixo(r.ideal))
   linha('Força iônica · '+formato(r.I)+' mol/L · Davies a 25 °C')
   if(r.ph===null)linha('Atenção — solução concentrada demais para a correção de Davies. O pH ideal ignora as interações entre íons e serve só como ordem de grandeza.')
   else validade(r.I)
  })
  limites()
 }
 function tampao(){
  criar(form,'h2','Receita de tampão')
  const rotas={
   Fosfato:['NaH2PO4','Na2HPO4'],Acetato:['CH3COOH','CH3COONa'],
   Citrato:['Ácido cítrico','Citrato trissódico'],Tris:['Tris','HCl'],
   HEPES:['HEPES','NaOH'],MES:['MES','NaOH'],MOPS:['MOPS','NaOH']}
  const g=grupo(form),s=lista(g,'Sistema',Object.keys(rotas)),ph=campo(g,'pH desejado'),c=campo(g,'Concentração total (mol/L)'),v=campo(g,'Volume final (mL)')
  const op=criar(form,'div')
  let a,b,t
  const formas=nome=>Object.keys(Dados.massas).filter(n=>n.split('·')[0]===nome)
  s.onchange=()=>{
   op.replaceChildren();t=null
   const h=grupo(op,'Reagentes disponíveis')
   const [x,y]=rotas[s.value]
   a=lista(h,'Reagente A',formas(x).concat(s.value==='Fosfato'?['KH2PO4']:[]))
   const destino=criar(op,'div','','campos')
   a.onchange=()=>{
    destino.replaceChildren()
    b=lista(destino,'Reagente B',formas(a.value==='KH2PO4'?'K2HPO4':y))
    if(y==='HCl'||y==='NaOH')t=campo(destino,'Concentração de '+y+' (mol/L)')
   }
   a.onchange()
  }
  s.onchange()
  acao('Calcular receita',()=>{
   const r=Ph.receita(s.value,c.num(false,0,20),ph.num(false,-Infinity),v.num(),a.value,b.value,t?.num(false,0,20))
   destaque(formato(r.a)+' g de '+formula(a.value))
   destaque(formato(r.b)+(r.liquido?' mL de ':' g de ')+formula(b.value)+(r.liquido?' '+formato(t.num())+' mol/L':''))
   linha('pH estimado · '+fixo(r.ph)+' · pH ideal · '+fixo(r.ideal))
   linha('Capacidade tamponante β · '+formato(r.beta)+' mol/L por unidade de pH')
   validade(r.I)
   if(r.longe)linha('Atenção — pH a mais de 1 unidade do pKa mais próximo.')
   if(s.value==='Tris')linha('O pH do Tris cai cerca de 0,028 por °C de aquecimento.')
   if(r.liquido)pipeta(r.b)
   linha('Dissolva em '+(r.liquido&&r.b>=.2*v.num()?'água suficiente, reservando espaço para o titulante':'cerca de 80% do volume final')+'. '+(r.liquido?'Adicione o titulante gradualmente. ':'')+'Confira com o pHmetro, ajuste e complete até '+formato(v.num())+' mL.')
  })
  limites()
 }
 function grafico(pontos,marcas){
  const fim=pontos.length-1
  const min=Math.floor(Math.min(...pontos.map(p=>p.ph)))-1
  const max=Math.ceil(Math.max(...pontos.map(p=>p.ph)))+1
  function svg(p,tag,atributos,texto=''){
   const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
   for(const [k,v] of Object.entries(atributos))el.setAttribute(k,v)
   el.textContent=texto;p.append(el);return el
  }
  const graf=svg(saida,'svg',{viewBox:'0 0 640 340',class:'curva','aria-label':'pH estimado pelo volume adicionado',role:'img'})
  const x=i=>52+i*550/fim,y=h=>284-(h-min)*252/(max-min)
  for(let h=min;h<=max;h+=2){
   svg(graf,'path',{d:'M52 '+y(h)+'h550',stroke:'var(--borda-campo)'})
   svg(graf,'text',{x:42,y:y(h)+5,'text-anchor':'end'},h)
  }
  svg(graf,'text',{x:15,y:18},'pH')
  for(let i=0;i<=4;i++)svg(graf,'text',{x:x(i*fim/4),y:306,'text-anchor':'middle'},formato(Number((pontos[fim].v*i/4).toPrecision(4))))
  svg(graf,'text',{x:327,y:333,'text-anchor':'middle'},'Volume de titulante (mL)')
  svg(graf,'polyline',{points:pontos.map((p,i)=>x(i)+','+y(p.ph)).join(' '),fill:'none',stroke:'var(--destaque)','stroke-width':3})
  marcas.forEach((m,k)=>{
   for(const i of [250*k+125,250*k+250])svg(graf,'circle',{cx:x(i),cy:y(pontos[i].ph),r:6,stroke:'currentColor',fill:i%250?'var(--painel)':'currentColor'})
  })
  const cursor=svg(graf,'circle',{r:9,stroke:'var(--destaque)',fill:'none','stroke-width':3})
  const l=criar(saida,'label','Ler ponto com as setas')
  const controle=criar(l,'input')
  Object.assign(controle,{type:'range',min:0,max:fim,value:0})
  const valor=criar(saida,'p','','resultado')
  controle.oninput=()=>{
   const i=Number(controle.value),p=pontos[i]
   cursor.setAttribute('cx',x(i));cursor.setAttribute('cy',y(p.ph))
   valor.textContent=formato(p.v)+' mL · pH estimado '+fixo(p.ph)+' · ideal '+fixo(p.ideal)
   controle.setAttribute('aria-valuetext',valor.textContent)
  }
  controle.oninput()
  graf.onpointermove=e=>{
   const r=graf.getBoundingClientRect()
   controle.value=Math.round(((e.clientX-r.left)*640/r.width-52)*fim/550)
   controle.oninput()
  }
 }
 function titulacao(){
  criar(form,'h2','Titulação ácido-base')
  const ler=substancia(form,Object.keys(Dados.tipos).filter(s=>!['Água','NaCl'].includes(s)))
  const g=grupo(form),t=lista(g,'Titulante',['NaOH','HCl']),c=campo(g,'Concentração do titulante (mol/L)')
  acao('Gerar curva',()=>{
   const {pontos,marcas}=Ph.curva(ler(),t.value,c.num(false,0,20))
   grafico(pontos,marcas)
   marcas.forEach((m,i)=>linha((i+1)+'ª etapa · ○ Meia equivalência '+formato(m.meia)+' mL · ● Equivalência '+formato(m.v)+' mL'+(m.salto?'':' · Sem salto visível (ΔpH < 1 na janela de ±5% do volume por próton).')))
   validade(Math.max(...pontos.map(p=>p.I)))
   csv('titulacao',['Volume (mL)','pH estimado','pH ideal'],pontos.map(p=>[p.v,p.ph,p.ideal]))
  })
  limites()
 }
 function abas(nomes,funcoes){
  nomes.forEach((t,i)=>{
   const b=botao(barra,t,()=>{
    for(const el of barra.children){el.tabIndex=el===b?0:-1;el.setAttribute('aria-selected',el===b)}
    form.parentElement.setAttribute('aria-labelledby',b.id)
    form.replaceChildren();limpar();funcoes[i]()
   })
   b.id='aba'+i;b.role='tab';b.setAttribute('aria-controls','painel')
   b.onkeydown=e=>{
    const j={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:nomes.length-1}[e.key]
    if(j===undefined)return
    e.preventDefault();const alvo=barra.children[(j+nomes.length)%nomes.length];alvo.focus();alvo.click()
   }
  })
  barra.firstChild.click()
 }
 abas(["Preparar","pH","Tampão","Titulação"],[preparar,mistura,tampao,titulacao])
 const recebida=window.AbrirCom?.recebido()
 if(recebida){preparar('Pesar sólido');reagente.receber(recebida)}
})()

const Tela=(()=>{
 const el=id=>document.getElementById(id)
 const {grupos,parametros}=Dados
 const g=el('grupo'),a=el('de'),b=el('para'),x=el('x'),livre=el('livre'),n=el('precisao'),modo=el('modo')
 const novo=tag=>document.createElement(tag)
 const texto=(id,t)=>el(id).textContent=t
 const fmt=v=>Calculo.exibir(v,n.value.trim(),modo.selectedIndex===1)
 const chave='fachini.conversoes.v1'
 let ultimo=null,linhas=[],mem={favoritos:[],historico:[]},alvo=x
 function opcoes(c,lista){c.replaceChildren(...lista.map(s=>new Option(s,s)))}
 function unidades(){
  const lista=Object.keys(grupos[g.value]||{})
  opcoes(a,lista);opcoes(b,lista);b.selectedIndex=lista.length?1:-1
  el('extras').replaceChildren()
  for(const nome of parametros[g.value]||[]){
   const l=novo('label'),campo=novo('input')
   campo.inputMode='decimal';l.append(nome,campo);el('extras').append(l)
  }
 }
 const campos=()=>[...el('extras').querySelectorAll('input')]
 function pesquisar(){
  const simples=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  const q=simples(el('busca').value.trim())
  opcoes(g,Object.keys(grupos).filter(k=>simples([k,...Object.keys(grupos[k])].join(' ')).includes(q)))
  unidades()
  const unidade=[...a.options].findIndex(o=>o.value===el('busca').value.trim())
  if(unidade>0){a.selectedIndex=unidade;b.selectedIndex=0}
 }
 function limparLote(){linhas=[];texto('lista','');el('baixar').disabled=true}
 function apagar(){
  ultimo=null
  for(const id of ['res','entendi','erro','aviso','passos','outras'])texto(id,'')
  for(const id of ['copiar','conta','favoritar'])el(id).disabled=true
  limparLote()
 }
 function parametrosAtuais(){
  Calculo.formatar(1,n.value.trim())
  return campos().map((c,i)=>{
   try{const v=Calculo.numero(c.value);if(v>0)return v}catch{}
   throw Error('Confira '+parametros[g.value][i]+'. Use um valor positivo.')
  })
 }
 function estado(){
  return {grupo:g.value,de:a.value,para:b.value,x:x.value,p:campos().map(c=>c.value),n:n.value,modo:modo.selectedIndex}
 }
 function converter(registrar=false){
  apagar()
  texto('tituloPrecisao','Algarismos significativos · '+(n.value.trim()||'sem arredondamento'))
  try{
   if(livre.value.trim()){
    const r=Calculo.frase(livre.value)
    if(g.value!==r.g){el('busca').value='';pesquisar();g.value=r.g;unidades()}
    a.value=r.a;b.value=r.b;x.value=r.entrada;livre.value=''
   }
   if(!g.value)throw Error('Nenhuma grandeza encontrada.')
   const p=parametrosAtuais(),v=Calculo.numero(x.value)
   const r=Calculo.converter(g.value,a.value,b.value,v,p)
   const resultado=fmt(r.valor)+' '+b.value
   const inicio=Calculo.exibir(v)+' '+a.value
   texto('entendi',inicio+' → '+b.value)
   texto('res',resultado)
   const duvida=Calculo.pontoDuvidoso(x.value)
   if(duvida)texto('aviso','O ponto vale como vírgula: li '+duvida+' como '+Calculo.exibir(Number(duvida))+'. Para milhar, escreva '+duvida.replace('.','')+'.')
   const passos=el('passos')
   const lei=r.lei.replace(/(\d)\.(\d)/g,'$1,$2')
   if(lei)passos.append((g.value==='Temperatura'?b.value+' = ':'')+lei+'\n')
   if(p.length)passos.append(p.map((z,i)=>parametros[g.value][i]+' = '+Calculo.exibir(z)).join(' · ')+'\n')
   if(r.inverso)passos.append(Calculo.exibir(r.fator)+' '+b.value+'·'+a.value+' ÷ ('+inicio+')')
   else if(r.fator!==undefined){
    const riscar=()=>{const s=novo('s');s.textContent=a.value;return s}
    passos.append(Calculo.exibir(v)+' ',riscar(),' × ('+Calculo.exibir(r.fator)+' '+b.value+' / 1 ',riscar(),')')
   }else passos.append(lei?lei.replace(a.value,v<0?'('+Calculo.exibir(v)+')':Calculo.exibir(v)):inicio)
   passos.append((Calculo.exato(r.valor,n.value.trim())?' = ':' ≈ ')+resultado)
   for(const u of Object.keys(grupos[g.value])){
    if([a.value,b.value].includes(u))continue
    const item=novo('div')
    try{item.textContent=fmt(Calculo.converter(g.value,a.value,u,v,p).valor)+' '+u}
    catch{item.textContent=u+' fora da faixa'}
    el('outras').append(item)
   }
   ultimo={...estado(),titulo:inicio+' → '+resultado}
   for(const id of ['copiar','conta','favoritar'])el(id).disabled=false
   if(registrar)guardar('historico')
   atualizarEstrela()
  }catch(e){texto('erro',e.message);if(e.message.includes('algarismos'))el('aba').open=true}
 }
 el('dados').onsubmit=e=>{e.preventDefault();converter(true)}
 el('dados').oninput=e=>{
  apagar()
  if(e.target===el('busca'))pesquisar()
  if(e.target===g)unidades()
  if([x,g,a,b,el('busca')].includes(e.target))livre.value=''
  if(!g.value)texto('erro','Nenhuma grandeza encontrada.')
  if([modo,n].includes(e.target)){
   texto('tituloPrecisao','Algarismos significativos · '+(n.value.trim()||'sem arredondamento'))
   if(!livre.value)converter()
  }
 }
 el('trocar').onclick=()=>{
  if(livre.value.trim())converter()
  if(livre.value.trim())return
  if(ultimo)x.value=String(Calculo.converter(g.value,a.value,b.value,Calculo.numero(x.value),parametrosAtuais()).valor).replace('.',',')
  const origem=a.value;a.value=b.value;b.value=origem;converter()
 }
 for(const campo of [x,livre])campo.onfocus=()=>alvo=campo
 for(const tecla of '7 8 9 ÷ ( ) 4 5 6 × x² √ 1 2 3 − ^ ⌫ 0 , ± + AC ='.split(' ')){
  const botao=novo('button');botao.type='button';botao.textContent=tecla
  botao.onclick=()=>{
   if(tecla==='=')return converter(true)
   const i=alvo.selectionStart,j=alvo.selectionEnd
   if(tecla==='AC')alvo.value=''
   else if(tecla==='±')alvo.value=alvo.value.startsWith('-(')&&alvo.value.endsWith(')')?alvo.value.slice(2,-1):'-('+alvo.value+')'
   else if(tecla==='⌫')alvo.setRangeText('',i===j?Math.max(0,i-1):i,j,'end')
   else alvo.setRangeText(({'x²':'^2','√':'√('})[tecla]||tecla,i,j,'end')
   alvo.focus();alvo.dispatchEvent(new Event('input',{bubbles:true}))
  }
  el('teclas').append(botao)
 }
 for(const [id,fonte] of [['copiar','res'],['conta','passos']])el(id).onclick=async()=>{
  try{await navigator.clipboard.writeText(el(fonte).textContent);texto('aviso','Copiado.')}
  catch{texto('aviso','Selecione o texto e copie com Ctrl+C.')}
 }
 const igual=r=>JSON.stringify(r)===JSON.stringify(ultimo)
 function atualizarEstrela(){texto('favoritar',mem.favoritos.some(igual)?'★ Remover favorito':'☆ Favoritar')}
 function mostrar(){
  for(const k of Object.keys(mem)){
   el(k).replaceChildren()
   for(const r of mem[k]){
    const botao=novo('button');botao.textContent=r.titulo
    botao.onclick=()=>{
     el('busca').value=livre.value='';pesquisar();g.value=r.grupo;unidades()
     a.value=r.de;b.value=r.para;x.value=r.x;n.value=r.n;modo.selectedIndex=r.modo
     campos().forEach((c,i)=>c.value=r.p[i]);el('aba').open=!!r.n||!!r.modo;converter();x.focus()
    }
    el(k).append(botao)
   }
  }
  try{localStorage.setItem(chave,JSON.stringify(mem))}
  catch{texto('memoria','Disponível apenas nesta sessão.')}
 }
 function guardar(k){
  const remover=k==='favoritos'&&mem[k].some(igual)
  mem[k]=mem[k].filter(r=>!igual(r))
  if(!remover)mem[k].unshift(ultimo)
  mem.historico=mem.historico.slice(0,20);mostrar();atualizarEstrela()
 }
 el('favoritar').onclick=()=>guardar('favoritos')
 el('limpar').onclick=()=>{mem.historico=[];mostrar()}
 try{
  const salvo=JSON.parse(localStorage.getItem(chave))
  if(Array.isArray(salvo?.favoritos)&&Array.isArray(salvo?.historico)){
   const valido=r=>r&&Object.hasOwn(grupos,r.grupo)&&Array.isArray(r.p)
   mem={favoritos:salvo.favoritos.filter(valido),historico:salvo.historico.filter(valido)}
  }
 }catch{}
 el('lote').oninput=limparLote
 el('gerar').onclick=()=>{
  limparLote()
  try{
   if(livre.value.trim())throw Error('Converta a expressão livre antes de usar a lista.')
   const p=parametrosAtuais()
   const valores=el('lote').value.trim().split(/\r?\n/)
   linhas=valores.map((s,i)=>{
    try{const v=Calculo.numero(s);return [v,Calculo.converter(g.value,a.value,b.value,v,p).valor]}
    catch(e){throw Error('Linha '+(i+1)+' · '+e.message)}
   })
   texto('lista',linhas.map(([v,z])=>Calculo.exibir(v)+' '+a.value+' → '+fmt(z)+' '+b.value).join('\n'))
   el('baixar').disabled=false
  }catch(e){texto('lista',e.message)}
 }
 el('baixar').onclick=()=>{
  const colunas=linhas.map(([v,z])=>[Calculo.formatar(v),Calculo.formatar(z,n.value.trim(),modo.selectedIndex===1)])
  const csv=[[a.value,b.value],...colunas].map(l=>l.join(';')).join('\r\n')
  const link=novo('a');link.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
  link.download='conversoes.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
 pesquisar();mostrar();converter()
})()

const Calculo=(()=>{
 function erro(msg){throw Error(msg)}
 function finito(x){
  if(!Number.isFinite(x)) erro('Resultado fora da faixa numérica ou divisão por zero.')
  return x
 }
 function normalizar(s){
  return s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g,t=>'^'+[...t].map(c=>'0123456789-'['⁰¹²³⁴⁵⁶⁷⁸⁹⁻'.indexOf(c)]).join(''))
 }
 // Gramática restrita, sem executar código digitado.
 function numero(s){
  if(!s.trim()||s.length>300)erro('Digite um valor ou uma conta de até 300 caracteres.')
  let t=normalizar(s).replace(/×|·/g,'*').replaceAll('÷','/').replaceAll('−','-')
   .replace(/([\d)])\s*x\s*(?=[\d(√.,+-])/gi,'$1*').trim()
  function tirar(c){if(t.startsWith(c)){t=t.slice(c.length).trimStart();return true}return false}
  function termo(min=0){
   let x
   if(tirar('(')){x=termo();if(!tirar(')'))erro('Feche os parênteses.')}
   else if(tirar('-'))x=-termo(3)
   else if(tirar('+'))x=termo(3)
   else if(tirar('√'))x=Math.sqrt(termo(4))
   else{
    const n=t.match(/^(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?/i)?.[0]
    if(!n)erro('Confira os números e operadores.')
    x=Number(n.replace(',','.'));tirar(n)
    if(!x&&/[1-9]/.test(n.split(/e/i)[0]))erro('Valor pequeno demais.')
   }
   finito(x)
   while(t){
    const op=t[0],p={'+':1,'-':1,'*':2,'/':2,'^':3}[op]
    if(!p||p<min)break
    tirar(op)
    const y=termo(op==='^'?p:p+1)
    const z=finito(op==='+'?x+y:op==='-'?x-y:op==='*'?x*y:op==='/'?x/y:x**y)
    if(!z&&x&&(op==='^'||op==='/'||op==='*'&&y))erro('Resultado pequeno demais.')
    x=z
   }
   return x
  }
  const x=termo()
  if(t)erro('Confira o separador decimal e a expressão.')
  return x
 }
 // Escritas comuns que têm um só significado. "Mg" e "Cal" ficam de fora: não são mg nem cal.
 const APELIDOS={l:'L',ml:'mL',dl:'dL',nl:'nL','µl':'µL',Kg:'kg',KG:'kg',hz:'Hz',khz:'kHz',ev:'eV',ATM:'atm',pa:'Pa',kpa:'kPa',torr:'Torr',mmhg:'mmHg',PSI:'psi'}
 function simbolo(u){
  const s=normalizar(u.normalize('NFC')).replaceAll('μ','µ').replaceAll('º','°').replaceAll('₀','0')
   .replace(/[·^]/g,'').replace('particula','partícula').replace(/^u(?=[gmLlsA])/,'µ')
  return Object.hasOwn(APELIDOS,s)?APELIDOS[s]:s
 }
 // Separa "250 mL" em conta e unidade, com ou sem espaço entre elas.
 function separar(texto,unidade){
  const alvo=simbolo(unidade)
  for(let i=texto.length-1;i>0;i--){
   if(/\s/.test(texto[i])||simbolo(texto.slice(i))!==alvo)continue
   return {entrada:texto.slice(0,i).trim(),colado:!/[\s)]/.test(texto[i-1])}
  }
  return null
 }
 function frase(s){
  const m=s.trim().match(/^(.+?)\s+(?:para|→|em)\s+(.+)$/i)
  if(!m)erro('Use o formato “250 mL para L”, com espaços.')
  let falha=null
  for(const [g,grupo] of Object.entries(Dados.grupos)){
   const b=Object.keys(grupo).find(u=>simbolo(u)===simbolo(m[2]))
   if(!b)continue
   for(const a of Object.keys(grupo)){
    const parte=separar(m[1],a)
    if(!parte)continue
    try{numero(parte.entrada)}
    catch(e){if(!parte.colado)falha??=e;continue}
    return {g,a,b,entrada:parte.entrada}
   }
  }
  if(falha)throw falha
  erro('Unidades desconhecidas ou incompatíveis. Confira maiúsculas e minúsculas.')
 }
 function converter(g,a,b,x,p=[]){
  const u=Dados.grupos[g]
  if(!u||!Object.hasOwn(u,a)||!Object.hasOwn(u,b))erro('Unidades incompatíveis.')
  finito(x)
  let f=u[a],d=u[b],valor,lei='',inverso=false
  if(g==='Temperatura'){
   const zero={'°C':-273.15,'°F':-459.67,K:0,'°R':0}
   if(x<zero[a])erro('Temperatura abaixo do zero absoluto.')
   valor=a===b?x:(x-zero[a])*f/d+zero[b]
   if(a==='°F'&&b==='°C')valor=(x-32)*5/9
   else if(a==='°C'&&b==='°F')valor=x*9/5+32
   if(x===zero[a])valor=zero[b]
   // Subtrair 273,15 deixa resíduo nas últimas casas: 273,16 K daria 0,0100000000000477 °C.
   if((zero[a]||zero[b])&&Math.abs(valor)<1e6)valor=Number(valor.toFixed(10))
   lei=LEIS[a+' '+b]||''
  }else{
   if(Dados.parametros[g]){
    Dados.parametros[g].forEach((nome,i)=>{if(!(p[i]>0&&Number.isFinite(p[i])))erro(nome+' deve ser positiva.')})
    const gas=g==='Gás ideal'
    const fator=gas?Dados.R*p[1]/p[0]:p[0]
    const primeira=s=>gas?s.endsWith('mol'):s.endsWith('g')
    if(primeira(a))f*=gas?fator:1/fator
    if(primeira(b))d*=gas?fator:1/fator
    lei=gas?'V = nRT/P · R = '+Dados.R+' L kPa/(mol K)':g==='Massa e mol'?'n = m/M':'V = m/ρ'
   }
   if(g==='Fóton'){
    if(x<=0)erro('O valor para o fóton precisa ser positivo.')
    const onda=s=>['nm','µm','Å'].includes(s)
    inverso=onda(a)!==onda(b)
    if(onda(b))[f,d]=[d,f]
    lei='No vácuo · ν = c/λ = cṽ = E/h'
   }
   if(x<0&&(Dados.parametros[g]||g==='Partículas'))erro('Informe uma quantidade não negativa.')
   const fator=finito(f/d)
   valor=inverso?fator/x:x*fator
   if(x&&valor===0)erro('Resultado pequeno demais.')
   return {valor:finito(valor),lei,fator,inverso}
  }

  return {valor:finito(valor),lei}
 }
 const LEIS={
  '°C K':'°C + 273,15','K °C':'K − 273,15','°C °F':'°C × 9/5 + 32','°F °C':'(°F − 32) × 5/9',
  '°F K':'(°F + 459,67) × 5/9','K °F':'K × 9/5 − 459,67','°F °R':'°F + 459,67','°R °F':'°R − 459,67',
  '°C °R':'(°C + 273,15) × 9/5','°R °C':'°R × 5/9 − 273,15','K °R':'K × 9/5','°R K':'°R × 5/9'
 }
 function formatar(x,n='',cientifico=false){
  if(n!==''&&!/^(?:[1-9]|1[0-5])$/.test(n))erro('Informe de 1 a 15 algarismos significativos ou deixe em branco.')
  if(!n){
   // O 16º algarismo do navegador é resíduo: 0,1 + 0,2 daria 0,30000000000000004.
   const limpo=Number(x.toPrecision(15))
   return (cientifico?limpo.toExponential():String(limpo)).replace('.',',')
  }
  // Arredonda a representação decimal disponível. Em empates, afasta de zero.
  const [base,exp]=Math.abs(x).toExponential().split('e')
  const digitos=base.replace('.','').padEnd(+n,'0')
  const inteiro=Number(digitos.slice(0,+n))+(digitos[+n]>='5'?1:0)
  const valor=Number((x<0?'-':'')+inteiro+'e'+(+exp-n+1))
  finito(valor)
  let s=cientifico?valor.toExponential(+n-1):valor.toPrecision(+n)
  // Zeros finais inteiros seriam ambíguos sem o expoente.
  if(n&&/^[+-]?[1-9]\d*0$/.test(s))s=valor.toExponential(+n-1)
  return s.replace('.',',')
 }
 // Para a tela: 2,5e-3 vira 2,5 × 10⁻³, que também pode ser digitado de volta.
 function exibir(x,n='',cientifico=false){
  return formatar(x,n,cientifico).replace(/e([+-])(\d+)/,(_,sinal,digitos)=>
   ' × 10'+(sinal==='-'?'⁻':'')+[...digitos].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join(''))
 }
 // Um resultado curto, sem corte de algarismos, pode levar "=" em vez de "≈".
 function exato(x,n=''){
  const cheio=Number(x.toPrecision(15))
  return Number(x.toPrecision(12))===cheio&&Number(formatar(x,n).replace(',','.'))===cheio
 }
 // "1.234" pode ter sido escrito como mil duzentos e trinta e quatro.
 const pontoDuvidoso=s=>s.match(/(?<![\d.,])[1-9]\d{0,2}\.\d{3}(?![\d.,])/)?.[0]
 return {numero,frase,converter,formatar,exibir,exato,pontoDuvidoso}
})()

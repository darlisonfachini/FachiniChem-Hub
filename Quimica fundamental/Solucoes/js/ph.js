const Ph=(()=>{
 const {exigir,positivo,molar}=Solucoes
 function personalizar(z,p,k,ions){
  exigir(Number.isInteger(z)&&p.length>=1&&p.length<=4&&p.every((v,i)=>Number.isFinite(v)&&(!i||p[i-1]<v)),'Use carga inteira e de 1 a 4 pKa crescentes.')
  exigir(Number.isInteger(k)&&k>=0&&k<=p.length,'Confira o número de prótons já perdidos.')
  let q=0,r=0
  for(const [c,n] of ions){
   exigir(Number.isInteger(c)&&c!==0&&positivo(n),'Confira a carga e quantidade dos contraíons.')
   q+=n*c;r+=n*c*c
  }
  exigir(Math.abs(z-k+q)<1e-10,'A forma adicionada e os contraíons devem ter carga total zero.')
  return {s:[z,...p],q,r}
 }
 function raiz(fn,a=-2,b=17){
  exigir(fn(a)>=0&&fn(b)<=0,'Sem solução no intervalo de cálculo. Confira os dados.')
  for(let i=0;i<60;i++){
   const m=(a+b)/2
   if(fn(m)>0)a=m
   else b=m
  }
  return (a+b)/2
 }
 function balanco(grupos,q,r,ph,I){
  const t=Math.sqrt(I),g=.509*(t/(1+t)-.3*I)
  const h=10**(g-ph),oh=10**(g+ph-14)
  let carga=h-oh+q,soma=h+oh+r
  for(const {s,c} of grupos){
   // Normalizar pelo maior logaritmo evita estouro dos pesos.
   const pesos=[]
   let log=0
   for(let k=0;k<s.length;k++){
    if(k)log+=ph-s[k]
    pesos.push(log+g*(s[0]-k)**2)
   }
   const max=Math.max(...pesos)
   let total=0,z=0,z2=0
   pesos.forEach((l,k)=>{
    const w=10**(l-max),a=s[0]-k
    total+=w;z+=w*a;z2+=w*a*a
   })
   carga+=c*z/total;soma+=c*z2/total
  }
  return {carga,I:soma/2}
 }
 // Em soluções muito concentradas Davies pode não ter solução. O pH ideal ainda existe:
 // devolve ph nulo, para a tela mostrar só o ideal.
 function resolver(grupos,q,r){
  const ideal=raiz(x=>balanco(grupos,q,r,x,0).carga)
  const semDavies={ideal,ph:null,I:balanco(grupos,q,r,ideal,0).I}
  let I=0
  for(let i=0;i<150;i++){
   const carga=x=>balanco(grupos,q,r,x,I).carga
   if(!(carga(-2)>=0&&carga(17)<=0))return semDavies
   const ph=raiz(carga)
   const novo=balanco(grupos,q,r,ph,I).I
   if(Math.abs(novo-I)<1e-10)return {ideal,ph,I:novo}
   I=novo
  }
  return semDavies
 }
 function misturar(linhas){
  const v=positivo(linhas.reduce((a,x)=>a+positivo(x.v),0))
  const mapa=new Map()
  let q=0,r=0
  for(const x of linhas){
   const tipo=x.tipo||Dados.tipos[x.nome]
   exigir(tipo,'Selecione uma substância.')
   const c=(x.c===0?0:molar(x.c))*x.v/v
   q+=tipo.q*c;r+=tipo.r*c
   if(tipo.s){
    const s=Dados.sistemas[tipo.s]||tipo.s,chave=JSON.stringify(s)
    mapa.set(chave,{s,c:(mapa.get(chave)?.c||0)+c})
   }
  }
  return resolver([...mapa.values()],q,r)
 }
 // Nessas rotas os íons fixos têm um único sinal e são monovalentes.
 function cargaAlvo(s,c,ph){
  const grupos=[{s,c}]
  let I=0
  for(let i=0;i<150;i++){
   const avaliar=x=>balanco(grupos,x,Math.abs(x),ph,I)
   const x=raiz(v=>-avaliar(v).carga,-100,100)
   const novo=avaliar(x).I
   if(Math.abs(novo-I)<1e-10)return x
   I=novo
  }
  throw new RangeError('Davies não convergiu para a receita.')
 }
 function receita(sistema,c,ph,v,A,B,t){
  molar(c);positivo(v)
  exigir(ph>=-2&&ph<=17,'Use pH de −2 a 17.')
  const s=Dados.sistemas[sistema],a=Dados.tipos[A.split('·')[0]],b=Dados.tipos[B.split('·')[0]]
  const liquido=!b.s
  const alvo=p=>cargaAlvo(s,c,p)
  const x=alvo(ph)
  const cb=(x-a.q*c)/(liquido?b.q:b.q-a.q),ca=liquido?c:c-cb
  exigir(ca>=0&&cb>=0,'Esta combinação exigiria quantidade negativa. Troque os reagentes ou o pH.')
  const volume=liquido?cb*v/molar(t):0
  exigir(volume<v,'O titulante ocuparia todo o volume. Aumente sua concentração.')
  const r=misturar([{tipo:a,c:2*ca,v:1},{tipo:b,c:2*cb,v:1}])
  exigir(r.ph!==null&&Math.abs(r.ph-ph)<.002,'Não foi possível confirmar o pH da receita.')
  const h=.0001
  return {...r,a:ca*v*Dados.massas[A]/1000,b:liquido?volume:cb*v*Dados.massas[B]/1000,
   liquido,beta:(alvo(ph+h)-alvo(ph-h))/(2*h),longe:s.slice(1).every(p=>Math.abs(p-ph)>1)}
 }
 function ponto(amostra,nome,c,v){
  return misturar(v===0?[amostra]:[amostra,{nome,c,v}])
 }
 function curva(amostra,nome,c){
  const {s,q}=amostra.tipo||Dados.tipos[amostra.nome]
  const dados=Dados.sistemas[s]||s||[0]
  // A carga fixa identifica a forma inicial, inclusive o primeiro H+ do H2SO4.
  const n=nome==='NaOH'?dados.length-1-dados[0]-q:dados[0]+q
  exigir(Number.isInteger(n)&&n>0&&n<=5,'O titulante escolhido não neutraliza essa forma da amostra.')
  const passo=positivo(molar(amostra.c)*positivo(amostra.v)/molar(c))
  // Um ponto sem pH estimado deixaria a curva incompleta.
  const ler=v=>{
   const p=ponto(amostra,nome,c,v)
   exigir(p.ph!==null,'Soluções concentradas demais para a correção de Davies. Use concentrações menores.')
   return p
  }
  const marcas=Array.from({length:n},(_,i)=>{
   const v=(i+1)*passo,meia=(i+.5)*passo
   const salto=Math.abs(ler(v+.05*passo).ph-ler(v-.05*passo).ph)>=1
   return {v,meia,salto}
  })
  const pontos=Array.from({length:250*n+51},(_,i)=>{
   const v=i/250*passo
   return {v,...ler(v)}
  })
  return {marcas,pontos}
 }
 return {misturar,personalizar,receita,ponto,curva}
})()

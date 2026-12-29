const Solucoes=(()=>{
 function exigir(ok,msg){if(!ok)throw new RangeError(msg)}
 function positivo(x){exigir(Number.isFinite(x)&&x>0,'Informe um valor positivo e finito.');return x}
 function molar(x){exigir(positivo(x)<=20,'Concentração acima de 20 mol/L.');return x}
 function teor(p){exigir(positivo(p)<=100,'O teor não pode ultrapassar 100%.');return p}
 const massa=(c,v,m,p)=>positivo(molar(c)*positivo(v)*positivo(m)*100/teor(p))
 // Sólido dissolvido até um volume final: calcula o que faltar entre massa (g), concentração (mol/L)
 // e volume (L). `g` é a concentração em g/L, sem contar as impurezas.
 function pesar(a,c,v,m,p){
  exigir([a,c,v].filter(x=>x===null).length===1,'Deixe em branco só um valor: a massa, a concentração ou o volume.')
  a??=massa(c,v,m,p)
  const n=positivo(a)*teor(p)/100/positivo(m)
  c??=n/positivo(v)
  v??=n/positivo(c)
  return {a,c:molar(c),v:positivo(v),g:c*m}
 }
 // Concentração em mol/L do líquido no frasco. `tipo`: 0 = % m/m, com a densidade da solução;
 // 1 = % m/v, sem densidade; 2 = % v/v, com a densidade do soluto puro.
 const frasco=(tipo,p,d,m)=>positivo(10*(tipo===1?positivo(p):teor(p))*(tipo===1?1:positivo(d))/positivo(m))
 // Volume do frasco (b), concentração final (c) e volume final (v), em litros: calcula o que faltar.
 function medir(estoque,b,c,v){
  exigir([b,c,v].filter(x=>x===null).length===1,'Deixe em branco só um valor: o volume a medir, a concentração ou o volume final.')
  if(c!==null)exigir(c<=estoque*(1+1e-12),'A concentração final não pode passar da do frasco, '+estoque.toPrecision(4).replace('.',',')+' mol/L.')
  return diluir(estoque,b,c,v,false)
 }
 // Concentrações na mesma escala e volumes em litros.
 function diluir(a,b,c,d,limite=true){
  exigir([a,b,c,d].filter(x=>x===null).length===1,'Deixe exatamente um dos quatro valores em branco.')
  a??=c*d/b
  b??=c*d/a
  c??=a*b/d
  d??=a*b/c
  ;[a,b,c,d].forEach(positivo)
  if(limite){molar(a);molar(c)}
  // A folga evita recusar fator 1 por arredondamento (4,487 × 0,4539 ÷ 4,487 passa de 0,4539).
  const folga=1+1e-12
  exigir(c<=a*folga&&b<=d*folga,'Diluição exige C₂ ≤ C₁ e V₂ ≥ V₁.')
  return {a,b,c,d,f:positivo(d/b),s:Math.max(0,d-b)}
 }
 function serie(c,f,v,n,limite=true){
  if(limite)molar(c)
  exigir(positivo(f)>1,'Use fator maior que 1.')
  exigir(Number.isInteger(n)&&n>=1&&n<=10000,'Use de 1 a 10 000 tubos inteiros.')
  const t=positivo(v/f)
  return Array.from({length:n},(_,i)=>[i+1,t,v-t,positivo(c/=f)])
 }
 // Base comum em g/L. A molalidade usa a massa de solvente.
 function converter(x,i,j,m,d){
  positivo(x)
  if([i,j].some(k=>k===0||k===5))positivo(m)
  if(Math.max(i,j)>=4)positivo(d)
  if(i===4)teor(x)
  const g=positivo([x*m,x,x/1000,x*10,x*10*d,x*m*d/(1+x*m/1000)][i])
  if(m)molar(g/m)
  if(d)exigir(g<=1000*d,'Massa de soluto acima da massa da solução.')
  return positivo([g/m,g,1000*g,g/10,g/(10*d),g/m/(d-g/1000)][j])
 }
 return {exigir,positivo,molar,massa,pesar,frasco,medir,diluir,serie,converter}
})()

const Testes=(()=>{
const casos=[]
const teste=(nome,fn)=>casos.push([nome,fn])
function perto(x,y,t=1e-9){if(!(Math.abs(x-y)<=t))throw Error('esperado '+y+', veio '+x)}
function recusa(fn){try{fn()}catch(e){if(e instanceof RangeError)return;throw e}throw Error('aceitou entrada inválida')}
teste('números',()=>{
 const l=Calculo.lerNumero
 ;['0,1',' 0.1 ','1,5e-3','-2'].forEach((v,i)=>perto(l(v),[.1,.1,.0015,-2][i]))
 for(const s of ['','abc','1.234,5','1,2,3','5 g','1e999'])if(l(s)!==null)throw Error(s)
})
teste('pesagem',()=>{perto(Solucoes.massa(.1,.25,Dados.massas.NaCl,100),1.461);perto(Solucoes.massa(.1,.25,58.44,50),2.922)})
teste('pesar calcula o que falta',()=>{
 const v=[2.67469,.1,.1]
 for(let i=0;i<3;i++){const r=Solucoes.pesar(...v.with(i,null),267.469,100);[r.a,r.c,r.v].forEach((x,j)=>perto(x,v[j]));perto(r.g,26.7469)}
 perto(Solucoes.pesar(2,null,1,100,50).c,.01)
 recusa(()=>Solucoes.pesar(1,1,1,100,100));recusa(()=>Solucoes.pesar(null,null,1,100,100));recusa(()=>Solucoes.pesar(1e6,null,1,1,100))
})
// Massas de referência somadas à mão com as massas atômicas da IUPAC.
for(const [t,m] of [['[Co(NH3)6]Cl3',267.469],['CuSO4·5H2O',249.677],['CuSO4.5H2O',249.677],['K3[Fe(CN)6]',329.247],['[Ru(bpy)3]Cl2·6H2O',748.624],
 ['[Fe(CN)6]^4-',211.953],['Fe(acac)3',353.172],['CCc1ccccc1',106.168],['[Na+].[Cl-]',58.44],['CO',28.01],['ácido cítrico',192.12],['nacl',58.44]])
 teste('massa molar de '+t,()=>perto(Reagente.local(t).massa,m,.002))
teste('o que não é fórmula vai para a busca',()=>{for(const t of ['','colesterol','Tc','H0','()','[Co(NH3)6','2H2O'])if(Reagente.local(t))throw Error('leu '+t)})
teste('os três tipos de teor',()=>{
 perto(Solucoes.frasco(1,5,null,58.44),.85558,1e-5)
 perto(Solucoes.frasco(2,70,.786,46.069),11.9429,1e-3)
 recusa(()=>Solucoes.frasco(0,101,1,36.46));recusa(()=>Solucoes.frasco(2,101,1,36.46))
})
teste('medir calcula o que falta',()=>{
 const e=Solucoes.frasco(0,28,1.135,36.46),v=[.1*.25/e,.1,.25]
 perto(e,8.7164,1e-3)
 for(let i=0;i<3;i++){const r=Solucoes.medir(e,...v.with(i,null));[r.b,r.c,r.d].forEach((x,j)=>perto(x,v[j]))}
 recusa(()=>Solucoes.medir(e,null,9,1));recusa(()=>Solucoes.medir(e,1,1,1))
})
teste('densidades só com teor e fonte',()=>{
 const s=(t,tipo,p)=>Densidades.sugerir(Reagente.local(t),tipo,p)
 // HCl a 20 °C tem 1,149 (30%) e 1,179 (36%): a 25 °C fica poucos milésimos abaixo.
 perto(s('HCl',0,30).d,1.145,.002);perto(s('ácido clorídrico',0,36).d,1.176,.002)
 perto(s('etanol',0,100).d,.786);perto(s('CCO',2,70).d,.786);perto(s('CH3COOH',0,99.7).d,1.043,.001)
 for(const [t,tipo,p] of [['HCl',0,40],['HCl',2,30],['HCl',1,30],['etanol',0,70],['H2SO4',0,98],['NaCl',0,100],['HCl',0,NaN]])if(s(t,tipo,p))throw Error('sugeriu para '+t+' '+p)
 if(!/25 °C.*Laliberté/.test(s('HCl',0,28).texto))throw Error('sem fonte')
 for(const n of Densidades.nomes)if(!Reagente.local(n)?.massa)throw Error('não leu '+n)
})
teste('comercial',()=>{perto(Solucoes.frasco(0,37,1.19,36.46),12.08,.005);perto(Solucoes.diluir(12.08,null,.1,.1).b*1000,.828,.0005)})
teste('quatro incógnitas',()=>{
 const v=[.5,.01,.02,.25]
 for(let i=0;i<4;i++){
 const r=Solucoes.diluir(...v.with(i,null))
 ;[r.a,r.b,r.c,r.d,r.f,r.s].forEach((x,j)=>perto(x,[...v,25,.24][j]))
 }
})
teste('fator 1 não é recusado por arredondamento',()=>{
 const v=[4.487,.4539,4.487,.4539]
 for(let i=0;i<4;i++){const r=Solucoes.diluir(...v.with(i,null));perto(r.f,1);perto(r.s,0)}
 recusa(()=>Solucoes.diluir(1,null,1.0001,1))
})
teste('série',()=>{const r=Solucoes.serie(1,10,10,4)[3];perto(r[1],1);perto(r[2],9);perto(r[3],.0001)})
teste('conversões',()=>[1,100,100000,10,10,1/.9].forEach((v,i)=>{perto(Solucoes.converter(1,0,i,100,1),v);perto(Solucoes.converter(v,i,0,100,1),1)}))
teste('limites',()=>{for(const v of [-1,21,1e80])recusa(()=>Solucoes.massa(v,1,1,100))
recusa(()=>Solucoes.massa(1,0,1,100));recusa(()=>Solucoes.diluir(1,null,2,1));recusa(()=>Solucoes.serie(1,1,10,3))})
const sol=(nome,c,v=1)=>({nome,c,v})
const referencias=[
 ['HCl',.1,1,1.107],['HCl',1e-8,6.978,6.978],['CH3COOH',.1,2.881,2.881],
 ['CH3COONa',.1,8.878,8.771],['NH3',.1,11.120,11.119],['NH4Cl',.1,5.122,5.229],
 ['H3PO4',.1,1.632,1.641],['Na2HPO4',.1,9.730,9.223],['H2SO4',.01,1.848,1.873],['NaHCO3',.1,8.340,8.125],
 [[sol('KH2PO4',.05),sol('Na2HPO4',.05)],0,7.198,6.877],
 [[sol('KH2PO4',.01739),sol('Na2HPO4',.06086)],0,7.742,7.421],
 [[sol('HCl',.1,100),sol('NaOH',.05,100)],0,1.602,1.687],
 [[sol('CH3COOH',.1,50),sol('NaOH',.1,25)],0,4.756,4.683]]
referencias.forEach(([s,c,i,d],k)=>teste('pH '+(c?s+' '+c:'mistura '+k),()=>{
 const r=Ph.misturar(c?[sol(s,c)]:s)
 perto(r.ideal,i,.002);perto(r.ph,d,.002)
}))
teste('água e limites',()=>{perto(Ph.misturar([sol('Água',0)]).ph,7)
 for(const v of [sol('HCl',21),sol('HCl',-1),sol('HCl',1,0)])recusa(()=>Ph.misturar([v]))
})
teste('concentrado demais para Davies devolve só o pH ideal',()=>{
 for(const [n,c,p] of [['HCl',10,-1],['NaOH',20,14+Math.log10(20)]]){
  const r=Ph.misturar([sol(n,c)])
  if(r.ph!==null)throw Error('pH estimado indevido')
  perto(r.ideal,p,.001);perto(r.I,c,.001)
 }
 recusa(()=>Ph.curva(sol('HCl',12,25),'NaOH',12))
})
teste('outro ácido ou base',()=>{
 const sal=Ph.personalizar(1,[9.245],0,[[-1,1]])
 perto(Ph.misturar([{tipo:sal,c:.1,v:1}]).ph,5.229,.002)
 recusa(()=>Ph.personalizar(1,[9,8],0,[]));recusa(()=>Ph.personalizar(1,[9],0,[]))
})
for(const [s,c,p,a,b,x,y] of [
 ['Fosfato',.1,7.4,'NaH2PO4','Na2HPO4',2.415,11.34],
 ['Acetato',.1,5,'CH3COOH','CH3COONa',1.887,5.626],
 ['Tris',.05,8,'Tris','HCl',6.057,29.04],
 ['HEPES',.05,7.4,'HEPES','NaOH',11.915,22.09],
 ['Citrato',.05,5,'Ácido cítrico·H2O','Citrato trissódico·2H2O'],
 ['MES',.05,6,'MES','NaOH'],['MOPS',.05,7,'MOPS','NaOH'],
 ['Fosfato',.05,7,'KH2PO4','K2HPO4']]){
 teste('receita e retorno '+a,()=>{
  const r=Ph.receita(s,c,p,1000,a,b,1)
  if(x){perto(r.a,x,x*.001);perto(r.b,y,y*.001)}
  const m=r.a/Dados.massas[a],n=r.liquido?r.b/1000:r.b/Dados.massas[b]
  perto(Ph.misturar([sol(a.split('·')[0],2*m),sol(b.split('·')[0],2*n)]).ph,p,.002)
  if(!(r.beta>0))throw Error('β inválida')
 })
}
teste('rota impossível',()=>recusa(()=>Ph.receita('Fosfato',.1,2,1000,'NaH2PO4','Na2HPO4',1)))
const amostra=sol('CH3COOH',.1,25)
for(const [v,i] of [[0,2.881],[12.5,4.756],[24.9,7.152],[25,8.728],[25.1,10.300],[30,11.959]]){
 teste('titulação a '+v+' mL',()=>perto(Ph.ponto(amostra,'NaOH',.1,v).ideal,i,.002))
}
teste('equivalências e saltos',()=>{
 const r=Ph.curva(sol('H3PO4',.1,25),'NaOH',.1)
 perto(r.marcas[0].meia,12.5);perto(r.marcas[2].v,75)
 if(r.marcas[2].salto||!r.marcas[0].salto)throw Error('salto incorreto')
 perto(Ph.curva(sol('NH3',.1,25),'HCl',.05).marcas[0].v,50)
})
teste('titulante incompatível',()=>{
 for(const nome of ['HCl','NaOH'])recusa(()=>Ph.curva(sol(nome,.1),nome,.1))
})
let falhas=0
for(const [nome,fn] of casos){
 const item=document.createElement('li')
 try{fn();item.textContent='passou: '+nome}catch(e){falhas++;item.textContent='FALHOU: '+nome+' — '+e.message}
 document.getElementById('lista').append(item)
}
document.getElementById('resumo').textContent=casos.length+' testes, '+falhas+' falhas'
})()

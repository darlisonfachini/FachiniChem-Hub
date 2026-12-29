// misturas simuladas: k compostos + residual + água + sinais do "produto", com erro de leitura
const fs=require('fs'),vm=require('vm');
vm.runInThisContext(['dados/tabela.js','js/leitura.js','js/identificar.js'].map(f=>fs.readFileSync(__dirname+'/../../'+f,'utf8')).join('\n')+';globalThis.T=TABELA;globalThis.I=Identificar');
let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;const g=()=>Math.sqrt(-2*Math.log(r()))*Math.cos(6.2832*r());
for(const nuc of['h','c'])for(const solv of['cdcl3','dmso','d2o','cd3od']){
 const cs=T.compostos.filter(c=>c.sinais[solv]?.[nuc]);const out={combina:0,possivel:0,pouco:0,ausente:0};let n=0,falsos=0,tot=0;const perd={};
 for(let k=0;k<300;k++){const esc=new Set();while(esc.size<3)esc.add(cs[Math.floor(r()*cs.length)]);
  const sig=nuc=='h'?.008:.05;let L=[];
  for(const c of esc)for(const x of c.sinais[solv][nuc].sinais){if(x.labil)continue;L.push({d:x.de+(x.ate-x.de)/2+g()*sig-(c.sinais[solv][nuc].escala||0),mult:x.mult&&!/[-,]/.test(x.mult)?x.mult:''})}
  for(let q=0;q<5;q++)L.push({d:nuc=='h'?r()*8:r()*170,mult:''});
  L=L.map(x=>({d:+x.d.toFixed(2),mult:x.mult}));
  const R=I.rodar(L,{solvente:solv,nucleo:nuc,tolerancia:I.TOLERANCIA[nuc],tsp:false});
  for(const c of esc){n++;const a=R.compostos.find(x=>x.id==c.id);const st=a?a.situacao:'ausente';out[st]++;if(st=='pouco'||st=='ausente')perd[c.nome+':'+JSON.stringify(a&&[a.faltam.length,a.contradicoes.map(z=>z.tabela.mult+'/'+L[z.i].mult)])]=1}
  const ids=new Set([...esc].map(c=>c.id));falsos+=R.compostos.filter(x=>x.situacao=='combina'&&!ids.has(x.id)).length;tot++}
 console.log(nuc,solv,n,JSON.stringify(out),'falsos combina/mistura',(falsos/tot).toFixed(2),Object.keys(perd).slice(0,6).join(' | '))}

const fs=require('fs'),vm=require('vm');
vm.runInThisContext(['dados/tabela.js','js/identificar.js'].map(f=>fs.readFileSync(__dirname+'/../../'+f,'utf8')).join('\n')+';globalThis.T=TABELA;globalThis.I=Identificar');
const M=new Map(T.compostos.map(c=>[c.id,c]));
for(const nuc of['h','c'])for(const f of[1,2]){const o={};let n=0;const v=new Set();
for(const x of JSON.parse(fs.readFileSync(process.argv[2])).filter(x=>x.nuc==nuc&&x.solv)){const ch=JSON.stringify(x);if(v.has(ch))continue;v.add(ch);
 const id=x.ids.find(i=>M.get(i).sinais[x.solv]?.[nuc]);if(!id)continue;n++;
 const R=I.rodar(x.d.map(d=>({d,mult:''})),{solvente:x.solv,nucleo:nuc,tolerancia:I.TOLERANCIA[nuc]*f});
 const a=R.compostos.find(c=>c.id==id);const st=a?.situacao??'ausente';const pos=R.compostos.findIndex(c=>c.id==id);const k=st+(pos==0?' em 1o':'');o[k]=(o[k]||0)+1;
 if(f==1&&(st=='pouco'||st=='ausente'))console.log(M.get(id).nome,x.solv,nuc,x.d.join(' '),'| tabela',M.get(id).sinais[x.solv][nuc].sinais.map(s=>s.de+(s.ate!=s.de?'-'+s.ate:'')).join(' '))}
console.log('==',nuc,'x'+f,n,JSON.stringify(o))}

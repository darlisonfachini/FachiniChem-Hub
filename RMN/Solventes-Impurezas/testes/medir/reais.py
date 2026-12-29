"""Separa do nmrshiftdb2 os espectros de compostos da tabela.

python testes/medir/reais.py nmrshiftdb2withsignals.sd reais.json, e depois node testes/medir/reais.js reais.json
Precisa do pacote chemicals.
"""
import json, pathlib, re, subprocess, sys
TABELA = str(pathlib.Path(__file__).resolve().parents[2] / "dados/tabela.js")
T=json.loads(subprocess.check_output(['node','-e','const fs=require("fs"),vm=require("vm");console.log(vm.runInThisContext(fs.readFileSync(process.argv[1],"utf8")+";JSON.stringify(TABELA)"))',TABELA]))
from chemicals import search_chemical
nome={}
for c in T['compostos']:
    if not c['cas']: continue
    try: nome['InChI=1S/'+search_chemical(c['cas']).InChI if not search_chemical(c['cas']).InChI.startswith('InChI') else search_chemical(c['cas']).InChI]=c['id']
    except Exception as e: pass
print(len(nome),'com InChI')
S=[('cdcl3',r'CDCl3|chloroform'),('dmso',r'DMSO|dimethylsulph|sulfoxide'),('d2o',r'D2O|deuterium oxide|water'),('cd3od',r'CD3OD|methanol'),('acetona',r'acetone'),('cd3cn',r'acetonitrile|CD3CN'),('c6d6',r'benzene|C6D6')]
out=[]
for rec in open(sys.argv[1],errors='replace',newline='').read().replace('\r','').split('$$$$'):
    f=dict(re.findall(r'^>\s*<([^>]+)>[^\n]*\n(.*?)(?=\n\s*\n|\Z)',rec,re.M|re.S))
    ids={nome[x] for k in f if k=='INChI' for x in f[k].split() if x in nome}
    if not ids: continue
    solvs=dict(re.findall(r'(\d+):([^\n]*?)(?=\s\d+:|$)',f.get('Solvent',''),re.M))
    for k,v in f.items():
        m=re.match(r'Spectrum (13C|1H) (\d+)',k)
        if not m: continue
        s=solvs.get(m[2],'');sv=next((a for a,p in S if re.search(p,s,re.I)),None)
        ds=[]
        for p in v.strip().split('|'):
            q=p.split(';')
            try: ds.append(round(float(q[0]),2))
            except: pass
        if ds: out.append(dict(ids=sorted(ids),nuc='c' if m[1]=='13C' else 'h',solv=sv,s=s,d=sorted(set(ds),reverse=True)))
json.dump(out,open(sys.argv[2],'w'));print(len(out),sum(1 for o in out if o['solv']))

// Densidades a 25 °C de líquidos puros e de soluções aquosas comerciais, com a fonte de cada uma.
const Densidades=(()=>{
 const FONTES={
 V:'VDI Heat Atlas, 2ª ed.',P:"Perry's Chemical Engineers' Handbook, 8ª ed.",
 K:'Kell, 1975',L:'Laliberté, J. Chem. Eng. Data 2009, 54, 1725'}
 // nome | SMILES | g/mL a 25 °C | fonte. Valores calculados com as equações publicadas nessas obras,
 // com os coeficientes reunidos na biblioteca chemicals 1.5.2 (Caleb Bell, licença MIT).
 const PUROS=['água|O|0.997|K',
 'metanol|CO|0.787|V',
 'etanol|CCO|0.786|V',
 '1-propanol|CCCO|0.800|V',
 '2-propanol|CC(C)O|0.782|V',
 '1-butanol|CCCCO|0.806|V',
 '2-butanol|CCC(C)O|0.802|P',
 '1-octanol|CCCCCCCCO|0.823|V',
 'álcool benzílico|OCc1ccccc1|1.042|V',
 'etilenoglicol|OCCO|1.110|V',
 'glicerol|OCC(O)CO|1.258|V',
 'acetona|CC(C)=O|0.786|V',
 'butanona|CCC(C)=O|0.800|V',
 'ciclo-hexanona|O=C1CCCCC1|0.943|P',
 'acetonitrila|CC#N|0.776|V',
 'acetato de etila|CCOC(C)=O|0.894|V',
 'acetato de metila|COC(C)=O|0.928|V',
 'éter dietílico|CCOCC|0.708|V',
 'tetra-hidrofurano|C1CCOC1|0.880|P',
 '1,4-dioxano|C1COCCO1|1.028|V',
 'diclorometano|ClCCl|1.317|V',
 'clorofórmio|ClC(Cl)Cl|1.483|V',
 'tetracloreto de carbono|ClC(Cl)(Cl)Cl|1.584|V',
 '1,2-dicloroetano|ClCCCl|1.247|V',
 'clorobenzeno|Clc1ccccc1|1.101|V',
 'bromobenzeno|Brc1ccccc1|1.488|V',
 'pentano|CCCCC|0.620|V',
 'hexano|CCCCCC|0.655|V',
 'heptano|CCCCCCC|0.680|V',
 'octano|CCCCCCCC|0.699|V',
 'ciclo-hexano|C1CCCCC1|0.774|V',
 'benzeno|c1ccccc1|0.872|V',
 'tolueno|Cc1ccccc1|0.863|V',
 'etilbenzeno|CCc1ccccc1|0.863|V',
 'o-xileno|Cc1ccccc1C|0.876|V',
 'm-xileno|Cc1cccc(C)c1|0.860|V',
 'p-xileno|Cc1ccc(C)cc1|0.857|V',
 'estireno|C=Cc1ccccc1|0.901|V',
 'N,N-dimetilformamida|CN(C)C=O|0.944|P',
 'dimetilsulfóxido|CS(C)=O|1.096|P',
 'piridina|c1ccncc1|0.978|V',
 'anilina|Nc1ccccc1|1.016|V',
 'nitrobenzeno|O=[N+]([O-])c1ccccc1|1.199|V',
 'nitrometano|C[N+](=O)[O-]|1.127|V',
 'trietilamina|CCN(CC)CC|0.724|V',
 'dietilamina|CCNCC|0.702|V',
 'ácido acético|CC(O)=O|1.043|V',
 'ácido fórmico|OC=O|1.214|V',
 'ácido propanoico|CCC(O)=O|0.988|V',
 'anidrido acético|CC(=O)OC(C)=O|1.076|V',
 'benzaldeído|O=Cc1ccccc1|1.041|V',
 'acetofenona|CC(=O)c1ccccc1|1.023|V',
 'dissulfeto de carbono|S=C=S|1.256|V',
 'bromo|BrBr|3.104|P'].map(l=>{
  const [nome,smiles,d,fonte]=l.split('|')
  return {nome,smiles,d:Number(d),fonte:FONTES[fonte]}
 })
 // Coeficientes do modelo de Laliberté e o maior teor, em % m/m, dos dados que ele ajustou.
 const AQUOSAS={
 HCl:{nome:'ácido clorídrico',smiles:'Cl',max:37.6,c:[0.000283872260483,0.0039494695717,2.85020047682,-0.0157747012568,-3766.20868665]},
 HNO3:{nome:'ácido nítrico',smiles:'O[N+](=O)[O-]',max:70.1,c:[0.272070788162,-0.399605969017,-2.33691977746,0.00662112384276,-3089.01794099]},
 H2SO4:{nome:'ácido sulfúrico',smiles:'OS(=O)(=O)O',max:78.2,c:[70.8395152347,142.352693909,0.687794596188,0.00649299683207,1667.2386463]},
 H3PO4:{nome:'ácido fosfórico',smiles:'OP(=O)(O)O',max:85,c:[1288.25499332,-4126.67487465,-4.64682626087,0.00466168016728,-944.459685828]},
 HBr:{nome:'ácido bromídrico',smiles:'Br',max:40.7,c:[0.493073379544,6.90876181338,5.90645258328,0.0594215614972,2828.85700909]},
 NH3:{nome:'amônia',smiles:'N',max:52.2,c:[0.0637631725925,0.0681799828976,1.23759952767,-0.00599852493721,-3078.5776719]},
 H2O2:{nome:'peróxido de hidrogênio',smiles:'OO',max:99.6,c:[1245.67858463,1565.31293688,0.986168814056,0.00271435211006,200.774931561]}}
 const AGUA=.9970449 // g/mL a 25 °C
 function solucao({c},teor){
  const w=teor/100
  const soluto=(c[0]*w+c[1])*Math.exp(1e-6*(25+c[4])**2)/(w+c[2]+c[3]*25)/1000
  return 1/((1-w)/AGUA+w/soluto)
 }
 const chave=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 const codigo=s=>{try{return OCL.Molecule.fromSmiles(s).getIDCode()}catch{return null}}
 const todas=[...PUROS,...Object.entries(AQUOSAS).map(([formula,a])=>({formula,...a})),{nome:'ácido acético',formula:'CH3COOH',smiles:'CC(O)=O'}]
 const porNome=t=>todas.find(x=>chave(x.nome)===chave(t))
 let codigos
 // Do reagente lido em Reagente: {puro,aquosa}, cada um ou undefined.
 function achar(a){
  codigos??=todas.map(x=>codigo(x.smiles))
  const id=a?.smiles&&codigo(a.smiles)
  const achadas=a?todas.filter((x,i)=>id?codigos[i]===id:x.formula===a.titulo||chave(x.nome)===chave(a.titulo)):[]
  const puro=PUROS.find(p=>achadas.some(x=>x.nome===p.nome))
  return {puro,aquosa:achadas.find(x=>x.c)}
 }
 // tipo: 0 = % m/m, 1 = % m/v, 2 = % v/v. Devolve {d,texto} ou null quando não há valor com fonte.
 function sugerir(a,tipo,teor){
  const {puro,aquosa}=achar(a)
  if(tipo===1)return null
  if(puro&&(tipo===2||teor>=99))return {d:puro.d,texto:puro.nome+' puro a 25 °C ('+puro.fonte+')'}
  if(aquosa&&tipo===0&&teor>0&&teor<=aquosa.max)return {d:solucao(aquosa,teor),texto:aquosa.nome+' a '+String(teor).replace('.',',')+'% m/m em água, a 25 °C ('+FONTES.L+')'}
  return null
 }
 return {nomes:todas.map(x=>x.nome).filter((n,i,l)=>l.indexOf(n)===i),porNome,achar,sugerir}
})()

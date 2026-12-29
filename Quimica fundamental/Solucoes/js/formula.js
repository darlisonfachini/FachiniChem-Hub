// Lê a fórmula de qualquer composto, com hidratos e complexos, e calcula a massa molar.
const Formula=(()=>{
 // Massas atômicas padrão abreviadas da IUPAC (CIAAW, https://ciaaw.org/abridged-atomic-weights.htm,
 // lida em 27/12/2026). Elementos sem isótopo estável ficam fora: a IUPAC não dá massa padrão.
 const MASSAS={
 H:1.008,He:4.0026,Li:6.94,Be:9.0122,B:10.81,C:12.011,N:14.007,O:15.999,F:18.998,Ne:20.18,Na:22.99,Mg:24.305,
 Al:26.982,Si:28.085,P:30.974,S:32.06,Cl:35.45,Ar:39.95,K:39.098,Ca:40.078,Sc:44.956,Ti:47.867,V:50.942,Cr:51.996,
 Mn:54.938,Fe:55.845,Co:58.933,Ni:58.693,Cu:63.546,Zn:65.38,Ga:69.723,Ge:72.63,As:74.922,Se:78.971,Br:79.904,Kr:83.798,
 Rb:85.468,Sr:87.62,Y:88.906,Zr:91.222,Nb:92.906,Mo:95.95,Ru:101.07,Rh:102.91,Pd:106.42,Ag:107.87,Cd:112.41,In:114.82,
 Sn:118.71,Sb:121.76,Te:127.6,I:126.9,Xe:131.29,Cs:132.91,Ba:137.33,La:138.91,Ce:140.12,Pr:140.91,Nd:144.24,Sm:150.36,
 Eu:151.96,Gd:157.25,Tb:158.93,Dy:162.5,Ho:164.93,Er:167.26,Tm:168.93,Yb:173.05,Lu:174.97,Hf:178.49,Ta:180.95,W:183.84,
 Re:186.21,Os:190.23,Ir:192.22,Pt:195.08,Au:196.97,Hg:200.59,Tl:204.38,Pb:207.2,Bi:208.98,Th:232.04,Pa:231.04,U:238.03}
 // Abreviações de ligantes e grupos usadas em fórmulas de complexos, com a composição de cada uma.
 const LIGANTES={
 acac:'C5H7O2',bipy:'C10H8N2',bpy:'C10H8N2',phen:'C12H8N2',terpy:'C15H11N3',tpy:'C15H11N3',dien:'C4H13N3',en:'C2H8N2',py:'C5H5N',
 edta:'C10H12N2O8',ox:'C2O4',gly:'C2H4NO2',dmso:'C2H6OS',dmf:'C3H7NO',thf:'C4H8O',cod:'C8H12',dppe:'C26H24P2',dppm:'C25H22P2',
 OAc:'C2H3O2',AcO:'C2H3O2',Ph:'C6H5',Me:'CH3',Et:'C2H5',Cp:'C5H5'}
 const SIGLAS=Object.keys(LIGANTES).sort((a,b)=>b.length-a.length)
 const PARES={'(':')','[':']','{':'}'}

 // Índices em Unicode, pontos de hidrato e a carga do fim, que não muda a massa.
 const limpar=t=>t.trim().replace(/[₀-₉]/g,c=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).replace(/\s*[·•∙⋅*.]\s*/g,'·')
  .replace(/[⁰¹²³⁴-⁹]*[⁺⁻]$|\^\{?\d*[+−-]\}?$|\{\d*[+−-]\}$/,'').replace(/(?<=\])\d*[+−-]$/,'').replace(/[+−-]$/,'').replace(/\s+/g,'')

 function somar(alvo,atomos,n){for(const s in atomos)alvo[s]=(alvo[s]??0)+atomos[s]*n}
 // Devolve os átomos, como {C:6,H:6}, ou null se o texto não é uma fórmula.
 function contar(texto){
  const pilha=[{atomos:{}}]
  let i=0
  const indice=()=>{const n=/^\d*/.exec(texto.slice(i))[0];i+=n.length;return n===''?1:Number(n)}
  while(i<texto.length){
   const resto=texto.slice(i),sigla=SIGLAS.find(s=>resto.startsWith(s)),elemento=/^[A-Z][a-z]?/.exec(resto)?.[0]
   let atomos
   if(PARES[resto[0]]){pilha.push({atomos:{},fecha:PARES[resto[0]]});i++;continue}
   if(resto[0]===pilha.at(-1).fecha){atomos=pilha.pop().atomos;i++}
   else if(sigla){atomos=contar(LIGANTES[sigla]);i+=sigla.length}
   else if(elemento in MASSAS){atomos={[elemento]:1};i+=elemento.length}
   else if(elemento?.[0] in MASSAS){atomos={[elemento[0]]:1};i++}
   else return null
   const n=indice()
   if(!n||!Object.keys(atomos).length)return null
   somar(pilha.at(-1).atomos,atomos,n)
  }
  return pilha.length===1&&Object.keys(pilha[0].atomos).length?pilha[0].atomos:null
 }
 // Cada parte de um hidrato pode ter coeficiente: "CuSO4·5H2O".
 function ler(texto){
  const total={}
  for(const [k,parte] of limpar(texto).split('·').entries()){
   const [,n,resto]=/^(\d*)(.*)$/.exec(parte)
   const atomos=(k||!n)&&contar(resto)
   if(!atomos||n==='0')return null
   somar(total,atomos,Number(n||1))
  }
  return total
 }
 const massa=atomos=>Object.entries(atomos).reduce((m,[s,n])=>m+MASSAS[s]*n,0)
 // "C6H6" em ordem de Hill: C, H e os outros em ordem alfabética.
 function hill(atomos){
  const peso=s=>'C' in atomos?(s==='C'?'0':s==='H'?'1':s):s
  return Object.keys(atomos).sort((a,b)=>peso(a)<peso(b)?-1:1).map(s=>s+(atomos[s]>1?atomos[s]:'')).join('')
 }
 return {ler,massa,hill}
})()

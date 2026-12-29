// Acha a massa molar de qualquer composto: da lista, pela fórmula, pela estrutura ou por busca.
const Reagente=(()=>{
 const chave=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.*•]/g,'·').replace(/\s+/g,'')
 const daLista=t=>Object.keys(Dados.massas).find(n=>chave(n)===chave(t))
 // Textos curtos como "CO" servem de SMILES (metanol) e de fórmula (monóxido de carbono).
 const curto=t=>/^([A-Z][a-z]?){1,2}$/.test(t)

 // O que dá para resolver sem internet, ou null: {titulo,massa,formula,aviso}.
 function local(texto){
  const t=texto.trim(),nome=t&&daLista(t)
  if(!t)return null
  if(nome)return {titulo:nome,massa:Dados.massas[nome],formula:'',aviso:''}
  const liquido=Densidades.porNome(t)
  if(liquido)return {...estrutura(liquido.smiles),titulo:liquido.nome}
  const atomos=Formula.ler(t)
  const smiles=Busca.detectar(t)==='smiles'?estrutura(t):null
  if(smiles&&!(atomos&&curto(t)))return smiles
  if(!atomos)return null
  const aviso=smiles&&Math.abs(smiles.massa-Formula.massa(atomos))>.01?'Li como fórmula. Como SMILES, seria '+smiles.formula+'.':''
  return {titulo:t,massa:Formula.massa(atomos),formula:Formula.hill(atomos),aviso}
 }
 function estrutura(smiles){
  let mol
  try{mol=OCL.Molecule.fromSmiles(smiles)}catch{return null}
  if(!mol.getAllAtoms()||mol.isFragment())return null
  const f=mol.getMolecularFormula(),atomos=Formula.ler(f.formula)
  let marcado=false
  for(let i=0;i<mol.getAllAtoms();i++)marcado||=mol.getAtomMass(i)>0
  return {titulo:smiles,smiles,massa:marcado||!atomos?f.relativeWeight:Formula.massa(atomos),formula:atomos?Formula.hill(atomos):f.formula,aviso:marcado?'A massa considera os isótopos marcados.':''}
 }
 // Devolve uma lista, porque um nome pode servir para mais de uma composição.
 async function buscar(texto,opcoes){
  const achado=local(texto)
  if(achado)return [achado]
  const r=await Busca.buscar(texto,opcoes),vistas=new Map()
  for(const {smiles,sistematico} of r.estruturas){
   const e=estrutura(smiles)
   if(e&&!vistas.has(e.formula))vistas.set(e.formula,{...e,titulo:r.fonte?texto.trim():smiles,sistematico,fonte:r.fonte,entendido:r.nome,aviso:[r.aviso,e.aviso].filter(Boolean).join(' ')})
  }
  if(!vistas.size)throw new Busca.ErroDeBusca('estrutura-ilegivel')
  return [...vistas.values()]
 }
 return {local,estrutura,buscar}
})()

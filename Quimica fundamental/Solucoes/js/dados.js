// Massas molares em g/mol da ficha de Soluções, seção 9.
const Dados=(()=>{
 const massas={
 NaCl:58.44,NaOH:40,KOH:56.11,HCl:36.46,H2SO4:98.07,H3PO4:97.99,CH3COOH:60.05,CH3COONa:82.03,
 'CH3COONa·3H2O':136.08,NaH2PO4:119.98,'NaH2PO4·H2O':137.99,'NaH2PO4·2H2O':156.01,
 Na2HPO4:141.96,'Na2HPO4·2H2O':177.99,'Na2HPO4·7H2O':268.06,'Na2HPO4·12H2O':358.14,
 KH2PO4:136.08,K2HPO4:174.17,'Ácido cítrico':192.12,'Ácido cítrico·H2O':210.14,
 'Citrato trissódico·2H2O':294.10,Tris:121.14,NH4Cl:53.49,NaHCO3:84.01,Na2CO3:105.99,HEPES:238.30,MES:195.23,MOPS:209.26}

 // pKa a 25 °C da ficha, Goldberg et al. (2002) e IUPAC v2.4 (fórmico e benzoico).
 const sistemas={
 Fosfato:[0,2.148,7.198,12.35],Citrato:[0,3.128,4.761,6.396],Carbonato:[0,6.351,10.329],
 Oxalato:[0,1.27,4.266],Ftalato:[0,2.950,5.408],Acetato:[0,4.756],Fórmico:[0,3.739],
 Benzoico:[0,4.204],Bórico:[0,9.237],MES:[0,6.270],MOPS:[0,7.184],HEPES:[0,7.564],
 Amônio:[1,9.245],Tris:[1,8.072],Imidazol:[1,6.993],Glicina:[1,2.351,9.780],Sulfato:[-1,1.987]}
 // q e r são as somas das cargas e dos quadrados das cargas fixas por mol.
 const tipos={}
 function incluir(nomes,s,q=0,r=Math.abs(q)){
  for(const nome of nomes.split('|'))tipos[nome]={s,q,r}
 }
 incluir('HCl|HBr|HI|HNO3|HClO4',null,-1)
 incluir('NaOH|KOH',null,1)
 incluir('H2SO4','Sulfato')
 incluir('H3PO4','Fosfato')
 incluir('NaH2PO4|KH2PO4','Fosfato',1)
 incluir('Na2HPO4|K2HPO4','Fosfato',2)
 incluir('Ácido cítrico','Citrato')
 incluir('Citrato trissódico','Citrato',3)
 incluir('CO2 dissolvido','Carbonato')
 incluir('NaHCO3','Carbonato',1)
 incluir('Na2CO3','Carbonato',2)
 incluir('CH3COOH','Acetato')
 incluir('CH3COONa','Acetato',1)
 incluir('NH3','Amônio')
 incluir('NH4Cl','Amônio',-1)
 for(const n of ['Tris','HEPES','MES','MOPS','Imidazol','Glicina'])incluir(n,n)
 for(const [nome,s] of Object.entries({'Ácido oxálico':'Oxalato','Ácido ftálico':'Ftalato','Ácido fórmico':'Fórmico','Ácido benzoico':'Benzoico','Ácido bórico':'Bórico'}))incluir(nome,s)
 incluir('NaCl',null,0,2)
 incluir('Água',null)
 return {massas,sistemas,tipos}
})()

const Testes=(()=>{
let total=0,falhas=0
function testar(nome,fn){
 total++
 const item=document.createElement('li')
 try{if(!fn())throw Error('resultado divergente');item.textContent='Passou · '+nome}
 catch(e){falhas++;item.textContent='FALHOU · '+nome+' '+e.message}
 document.querySelector('#lista').append(item)
}
function perto(a,b){return Math.abs(a-b)<=Math.max(1e-30,Math.abs(b)*1e-10)}
function recusa(fn){try{fn();return false}catch{return true}}
for(const [g,a,b,x,y,p] of [
 ['Volume','mL','L',250,.25],['Temperatura','°F','°C',32,0],['Temperatura','°C','K',25,298.15],
 ['Densidade','g/cm³','kg/m³',3.5,3500],['Velocidade','km/h','m/s',36,10],
 ['Pressão','atm','Pa',1,101325],['Energia','kcal','J',1,4184],
 ['Massa e mol','g','mol',18,1,[18]],['Massa e volume','g','mL',20,10,[2]],
 ['Partículas','mol','partículas',1,6.02214076e23],['Fóton','nm','cm⁻¹',500,20000],
 ['Energia molar','kcal/mol','kJ/mol',10,41.84],['Gás ideal','mol','L',1,22.413969545,[101.325,273.15]],
 ['Informação','MiB','B',1,1048576]
])testar(g+' '+a+' → '+b,()=>perto(Calculo.converter(g,a,b,x,p).valor,y))
for(const [s,n] of [['1,5e-3',.0015],['(250 + 150)',400],['2,5 × 10⁻³',.0025],['-2^2',-4],['√(25)',5],['0',0]])
 testar(s,()=>perto(Calculo.numero(s),n))
for(const s of ['','1/0','abc','1,2,3','1.234,5','1e999','1e-999','2+','√(-1)'])testar('Recusa '+s,()=>recusa(()=>Calculo.numero(s)))
for(const args of [['Temperatura','K','°F',-1],['Massa','g','L',2],['Fóton','nm','Hz',0],['Massa e mol','g','mol',1,[0]]])testar('Recusa '+args,()=>recusa(()=>Calculo.converter(...args)))
testar('Frase',()=>Calculo.frase('250 mL para L').g==='Volume')
testar('Incompatíveis',()=>recusa(()=>Calculo.frase('1 kg para s')))
for(const [x,n,s] of [[1.23456789123456,'','1,23456789123456'],[.25,'3','0,250'],[250,'3','2,50e+2'],[0,'3','0,00'],[9.999,'3','10,0']])testar('Precisão '+x+' '+n,()=>Calculo.formatar(x,n)===s)
for(const n of ['0','16','2.5','-1'])testar('Recusa precisão '+n,()=>recusa(()=>Calculo.formatar(1,n)))
for(const [g,u] of Object.entries(Dados.grupos))testar('Ida e volta · '+g,()=>Object.keys(u).every(a=>Object.keys(u).every(b=>{
 const ida=Calculo.converter(g,a,b,12,[3,298]).valor
 return perto(Calculo.converter(g,b,a,ida,[3,298]).valor,12)
})))
testar('Empate decimal',()=>Calculo.formatar(1.005,'3')==='1,01')
testar('Notação científica',()=>Calculo.formatar(.25,'3',true)==='2,50e-1')
testar('Até 15 algarismos na tela',()=>Calculo.formatar(1/3)==='0,333333333333333')
// Fatores calculados por outros programas: pint 0.26.2 e scipy 1.18.1 (CODATA 2022).
for(const [g,a,b,x,y,p] of [
 ['Pressão','psi','kPa',1,6.894757293168],['Pressão','atm','mmHg',1,759.999891725611],['Potência','hp','W',1,745.699871582],
 ['Volume','gal imp','L',1,4.54609],['Força','lbf','N',1,4.4482216152605],['Velocidade','mph','km/h',60,96.56064],
 ['Fóton','nm','eV',500,2.47968396866],['Fóton','eV','nm',1,1239.84198433],['Fóton','cm⁻¹','THz',1000,29.9792458],
 ['Energia molar','eV/partícula','kJ/mol',1,96.4853321233],['Energia molar','Eh/partícula','kcal/mol',1,627.509474063],
 ['Massa e volume','mL','g',10,7.89,[.789]],['Gás ideal','L','mol',24.77709860209666,1,[100,298]]
])testar('Independente '+g+' '+a+' → '+b,()=>perto(Calculo.converter(g,a,b,x,p).valor,y)||Math.abs(Calculo.converter(g,a,b,x,p).valor/y-1)<1e-8)
for(const [s,a,b] of [['250 ml para l','mL','L'],['250mL para L','mL','L'],['(250+150)mL para L','mL','L'],['25 ºC para K','°C','K'],
 ['5 Kg para g','kg','g'],['5 us para ms','µs','ms'],['5eV para J','eV','J'],['10 min para h','min','h'],['1 mol para particulas','mol','partículas'],
 ['2 x 10^3 g para kg','g','kg'],['5 m2 para cm2','m²','cm²'],['1 gal US para L','gal US','L']])
 testar('Lê '+s,()=>{const r=Calculo.frase(s);return r.a===a&&r.b===b})
for(const s of ['1 Mg para g','1 Cal para J','5 mpa para Pa','(1/0) mL para L'])testar('Recusa '+s,()=>recusa(()=>Calculo.frase(s)))
for(const [a,b,x,s] of [['K','°C',300,'26,85'],['K','°C',273.16,'0,01'],['°F','°C',-40,'-40'],['°C','K',-273.15,'0']])
 testar('Sem resíduo '+x+' '+a,()=>Calculo.formatar(Calculo.converter('Temperatura',a,b,x).valor)===s)
testar('Sem resíduo 5 µm',()=>Calculo.formatar(Calculo.converter('Comprimento','µm','nm',5).valor)==='5000')
for(const [x,n,s] of [[6.02214076e23,'','6,02214076 × 10²³'],[250,'3','2,50 × 10²'],[2.5e-9,'','2,5 × 10⁻⁹']])
 testar('Tela '+s,()=>Calculo.exibir(x,n)===s&&perto(Calculo.numero(s),x))
testar('Ponto duvidoso',()=>Calculo.pontoDuvidoso('1.234')==='1.234'&&!Calculo.pontoDuvidoso('0.123')&&!Calculo.pontoDuvidoso('1.2345'))
document.querySelector('#resumo').textContent=total+' testes, '+falhas+' falhas'
})()



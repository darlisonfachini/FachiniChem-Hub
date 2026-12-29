// BIPM, constantes definidoras do SI. NIST SP 811 B.8 e CODATA 2022 (links no README).
const Dados=(()=>{
 const N=6.02214076e23,h=6.62607015e-34,c=299792458,e=1.602176634e-19,Eh=4.359744722206e-18
 const grupos={
 Volume:{mL:.001,L:1,'µL':1e-6,nL:1e-9,dL:.1,'cm³':.001,'dm³':1,'m³':1000,'mm³':1e-6,'gal US':3.785411784,'gal imp':4.54609},
 Massa:{g:1,kg:1000,mg:.001,'µg':1e-6,ng:1e-9,pg:1e-12,t:1e6,lb:453.59237,oz:453.59237/16},
 Comprimento:{m:1,km:1000,cm:.01,mm:.001,'µm':1e-6,nm:1e-9,pm:1e-12,'Å':1e-10,in:.0254,ft:.3048,mi:1609.344},
 Área:{'m²':1,'cm²':1e-4,'mm²':1e-6,'km²':1e6,ha:1e4,acre:4046.8564224},
 Tempo:{s:1,ms:.001,'µs':1e-6,ns:1e-9,min:60,h:3600,d:86400,'ano juliano':31557600},
 Temperatura:{'°C':1,K:1,'°F':5/9,'°R':5/9},
 'Quantidade de matéria':{mol:1,mmol:.001,'µmol':1e-6,nmol:1e-9,kmol:1000},
 Densidade:{'g/cm³':1,'kg/m³':.001,'g/mL':1,'g/L':.001,'mg/mL':.001},
 Velocidade:{'m/s':1,'km/h':1/3.6,mph:.44704,kn:1852/3600},
 Aceleração:{'m/s²':1,'g₀':9.80665,Gal:.01},
 Pressão:{atm:101325,Pa:1,hPa:100,kPa:1000,MPa:1e6,bar:1e5,mbar:100,Torr:101325/760,mmHg:133.322387415,psi:6894.757293168},
 Energia:{J:1,kJ:1000,cal:4.184,kcal:4184,eV:e,'kW·h':36e5,Eh},
 Potência:{W:1,kW:1000,mW:.001,hp:745.699871582,cv:735.49875},
 Força:{N:1,dyn:1e-5,kgf:9.80665,lbf:4.4482216152605},
 'Viscosidade dinâmica':{'Pa·s':1,P:.1,cP:.001,'mPa·s':.001},
 'Viscosidade cinemática':{'m²/s':1,St:1e-4,cSt:1e-6,'mm²/s':1e-6},
 Frequência:{Hz:1,kHz:1e3,MHz:1e6,GHz:1e9,THz:1e12},
 Ângulo:{'°':Math.PI/180,rad:1,gon:Math.PI/200},
 'Carga elétrica':{C:1,'A·h':3600,'mA·h':3.6},
 Tensão:{V:1,mV:.001,kV:1000},Corrente:{A:1,mA:.001,'µA':1e-6},
 Resistência:{Ω:1,kΩ:1e3,MΩ:1e6},
 'Indução magnética':{T:1,G:1e-4,mT:.001},'Fluxo magnético':{Wb:1,Mx:1e-8},
 Radioatividade:{Bq:1,Ci:3.7e10},'Dose absorvida':{Gy:1,rad:.01},'Dose equivalente':{Sv:1,rem:.01},
 Informação:{B:1,bit:.125,kB:1e3,MB:1e6,GB:1e9,KiB:1024,MiB:1024**2,GiB:1024**3},
 'Massa e mol':{g:1,mol:1,mg:.001,mmol:.001,kg:1000,'µmol':1e-6},
 'Massa e volume':{g:1,mL:1,mg:.001,L:1000,kg:1000,'µL':.001},
 Partículas:{mol:1,partículas:1/N,mmol:.001,'µmol':1e-6},
 'Energia molar':{'kcal/mol':4184,'kJ/mol':1000,'J/mol':1,'eV/partícula':e*N,'Eh/partícula':Eh*N,'J/partícula':N},
 'Fóton':{nm:c*1e9,'cm⁻¹':c*100,'µm':c*1e6,'Å':c*1e10,Hz:1,THz:1e12,J:1/h,eV:e/h},
 'Gás ideal':{mol:1,L:1,mmol:.001,mL:.001}
 }
 const parametros={'Massa e mol':['Massa molar (g/mol)'],'Massa e volume':['Densidade (g/mL)'],'Gás ideal':['Pressão absoluta (kPa)','Temperatura (K)']}
 return {grupos,parametros,R:N*1.380649e-23}
})()

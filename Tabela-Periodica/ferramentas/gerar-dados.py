"""Gera os arquivos de dados da Tabela Periódica a partir do banco do pacote
mendeleev 1.4.0 (licença MIT). Uso: python gerar-dados.py elements.db xi.txt elementos.js pasta_saida"""
import sqlite3, re, sys, json
banco, arq_xi, arq_nomes, saida = sys.argv[1:5]
c = sqlite3.connect(banco)
q = lambda s: c.execute(s).fetchall()
NOMES = dict(re.findall(r'(\b[A-Z][a-z]?): "([^"]+)"', open(arq_nomes, encoding="utf8").read()))
FAM = {1:"nao-metal",2:"gas-nobre",3:"alcalino",4:"alcalinoterroso",5:"semimetal",6:"halogenio",
       7:"outro-metal",8:"transicao",9:"lantanideo",10:"actinideo"}
# afinidades mais novas que as do banco (eV), conferidas em lista que cita as medidas originais
AFIN = {31:.301166,49:.38392,57:.557546,58:.60016,59:.10923,60:.09749,63:.116,65:.13131,66:.015,71:.2388,72:.178,
        75:.060396,76:1.077661,81:.320053,85:2.41578,90:.60769,92:.31497}
SEM_AFIN = {84,87,88,89,118}              # valores só calculados
DENS = {19:.862}                      # 0,89 do banco não bate com a estrutura cristalina
SEM_RAIO = {2,10,18}                  # o banco traz números para He, Ne e Ar que não têm fonte conhecida
COND = {19:102.5,35:.122,52:None}     # K e Br destoavam das outras tabelas; no Te o valor depende da direção do cristal
ALOTROPO = {6:"graphite",15:"white",16:"monoclinic",34:"gray",50:"white",33:"gray",51:"gray",97:"β form"}
NOME_ALO = {6:"grafita",15:"fósforo branco",16:"enxofre monoclínico",34:"selênio cinza",50:"estanho branco",33:"arsênio cinza"}
SEG = {"ysec":1e-24,"zsec":1e-21,"asec":1e-18,"psec":1e-12,"nsec":1e-9,"usec":1e-6,"msec":1e-3,"sec":1,"minute":60,
       "hour":3600,"day":86400,"year":31556926}
for p,f in (("k",1e3),("M",1e6),("G",1e9),("T",1e12),("P",1e15),("E",1e18),("Z",1e21),("Y",1e24)): SEG[p+"year"]=f*SEG["year"]
r = lambda x,n=6: None if x is None else float(f"{x:.{n}g}")
fase = {}
for z,m,b,a,s in q("select atomic_number,melting_point,boiling_point,allotrope,is_sublimation_point from phasetransitions"):
    if z in ALOTROPO and a != ALOTROPO[z]: continue
    fase[z] = (r(m), r(b), bool(s))
ei = {}
for z,k,e in q("select atomic_number,ion_charge,ionization_energy from ionizationenergies order by 1,2"): ei.setdefault(z,[]).append((k,e))
for z in ei:  # só a sequência sem buracos: 1ª, 2ª, 3ª...
    n = next((k for k,e in enumerate(ei[z]) if e[0]!=k), len(ei[z])); ei[z] = ei[z][:n]
ox = {}
for z,n in q("select atomic_number,oxidation_state from oxidationstates where category='main' order by 1,2"): ox.setdefault(z,[]).append(n)
ion = {}
for z,ch,cn,sp,ri in q("select atomic_number,charge,coordination,spin,ionic_radius from ionicradii order by 1,2,3"):
    ion.setdefault(z,[]).append([ch,cn,sp or "",r(ri,4)])
iso, dec = {}, {}
for i,m,rel,x in q("select isotope_id,mode,relation,intensity from isotopedecaymodes order by id"):
    if x is not None: dec.setdefault(i,[]).append([m,rel.strip(),r(x,5)])
for i,z,a,m,ab,h,u,s,p,g,Q in q("select id,atomic_number,mass_number,mass,abundance,half_life,half_life_unit,spin,parity,g_factor,quadrupole_moment from isotopes order by 2,3"):
    seg = h*SEG[u] if h is not None else None
    iso.setdefault(z,[]).append(dict(A=a,massa=round(m,8),abundancia=ab,estavel=ab is not None and h is None,meiaVida=h,unidade=u if h is not None else None,
        segundos=r(seg,5),spin=s,paridade=p,decaimentos=dec.get(i,[])[:4]))
els = []
for z,s,w,gr,per,bl,fam,cfg,d,ea,ep,al,rc,rv,ra,cp,kt,cr,sea,ano,hv,hf in q("""select atomic_number,symbol,atomic_weight,group_id,period,block,series_id,electronic_configuration,density,electron_affinity,
  en_pauling,en_allen,covalent_radius_cordero,vdw_radius,atomic_radius,specific_heat_capacity,thermal_conductivity,abundance_crust,abundance_sea,discovery_year,evaporation_heat,fusion_heat from elements order by 1"""):
    natural = any(i["abundancia"] for i in iso[z])
    longo = None if natural else round(w)
    if longo:
        m = max((i for i in iso[z] if i["segundos"]), key=lambda i:i["segundos"])["A"]
        if z<104: longo = m
        elif m != longo: print("massa entre colchetes", s, "banco", longo, "maior meia-vida", m)
    if z in (57,89): gr,bl=None,"f"        # La e Ac abrem o bloco f; Lu e Lr ficam no d
    if z in (71,103): bl="d"; fam=9 if z==71 else 10
    familia = "indefinida" if z>108 else FAM[fam]
    ea = AFIN.get(z, ea);  ea = None if (z in SEM_AFIN or ea is None or ea<=0) else ea
    if z>99 or z==85: d=None
    ra = None if z in SEM_RAIO else ra;  kt = COND.get(z,kt)
    d = DENS.get(z,d); f = fase.get(z,(None,None,False))
    cfg = " ".join(t if t[0]=="[" or len(t)>2 else t+"1" for t in cfg.split())
    els.append(dict(Z=z,simbolo=s,nome=NOMES[s],grupo=gr,periodo=per,bloco=bl,familia=familia,
      massa=r(w,8) if natural else None,massaIsotopo=longo,configuracao=cfg,fusao=f[0],ebulicao=f[1],sublima=f[2],forma=NOME_ALO.get(z),
      densidade=r(d,5),eletronegatividade=r(ep,4),eletronegatividadeAllen=r(al,4),afinidade=None if ea is None else round(ea*96.48533,2),
      ionizacao=[round(e*96.48533,1) for k,e in ei.get(z,[])[:30]],raioCovalente=r(rc,4),raioVdw=r(rv,4),raioAtomico=r(ra,4),
      calorEspecifico=r(cp,4),condutividade=r(kt,5),crosta=r(cr,4),mar=r(sea,4),descoberta=ano,oxidacao=ox.get(z,[]),raiosIonicos=ion.get(z,[])))
nuc=[]
sim={s:z for z,s in q("select atomic_number,symbol from elements")}
for t in open(arq_xi).read().strip().split("|"):
    n,x=t.split(); a,s=re.match(r"(\d+)(\w+)",n).groups(); a=int(a); ap=x[0]=="("; x=float(x.strip("()")); z=sim[s]
    g,sp,ab,Q=q(f"select g_factor,spin,abundance,quadrupole_moment from isotopes where atomic_number={z} and mass_number={a}")[0]
    if g is None or not .97<abs(g)/5.585694713*100/x<1.03: print("conferir",n,g,x,g and abs(g)/5.585694713*100/x)
    nuc.append(dict(Z=z,A=a,simbolo=s,spin=sp,abundancia=ab,xi=x,xiAproximado=ap,g=r(g,7),quadrupolo=r(Q,5) if sp!="1/2" else 0))
nuc.sort(key=lambda n:(n["Z"],n["A"]))
def grava(nome,cab,var,linhas):
    j=lambda o:json.dumps(o,ensure_ascii=False,separators=(",",":"))
    open(f"{saida}/{nome}","w",encoding="utf8",newline="\n").write(cab+f"const {var} = "+linhas(j)+";\n")
cab="// Arquivo gerado por ferramentas/gerar-dados.py. Não edite à mão. Fontes em docs/fontes.md.\n"
grava("dados-elementos.js",cab,"DADOS_ELEMENTOS",lambda j:"[\n"+",\n".join(j(e) for e in els)+"\n]")
grava("dados-isotopos.js",cab,"DADOS_ISOTOPOS",lambda j:"{\n"+",\n".join(f"{z}:"+j([list(i.values()) for i in v]) for z,v in iso.items())+"\n}")
grava("dados-nucleos.js",cab,"DADOS_NUCLEOS",lambda j:"[\n"+",\n".join(j(n) for n in nuc)+"\n]")
print(len(els),sum(map(len,iso.values())),len(nuc),"estáveis",sum(i["estavel"] for v in iso.values() for i in v))
print({k:sum(e[k] not in (None,[]) for e in els) for k in els[0]})

"""Amostragem dos gráficos. Valores ausentes representam lacunas."""
import math
import sympy as s
import calculo as c

def interpolar(a,b,i,n):
    return a+(b-a)*i/n

def _borda(fn,*argumentos):
    numero = complex(fn(*argumentos))
    if not (math.isfinite(numero.real) and math.isfinite(numero.imag)) or abs(numero.imag)>1e-6:
        raise ValueError()
    return numero.real

def _valor_real(fn,*argumentos):
    try:
        return _borda(fn,*argumentos)
    except (ValueError,ZeroDivisionError,OverflowError,TypeError):
        return None

def regiao(f,limites,d):
    vs = [v for v,a,b in reversed(limites)]
    bordas = []
    for i,(v,a,b) in enumerate(reversed(limites)):
        par = (s.lambdify(vs[:i],a.subs(d),'mpmath'),s.lambdify(vs[:i],b.subs(d),'mpmath'))
        bordas.append(lambda *args,par=par:(_borda(par[0],*args),_borda(par[1],*args)))
    a,b = bordas[0]()
    altura = s.lambdify(vs,f.subs(d),'mpmath')
    malhas = [[] for _ in range(len(vs)-1)]
    n = 20
    for i in range(n+1):
        x = interpolar(a,b,i,n)
        baixo,alto = bordas[1](x)
        for malha in malhas:
            malha.append([])
        for j in range(n+1):
            y = interpolar(baixo,alto,j,n)
            zs = [_valor_real(altura,x,y)] if len(vs)==2 else bordas[2](x,y)
            for malha,z in zip(malhas,zs):
                if z is not None and not math.isfinite(z):
                    raise ValueError()
                malha[-1].append([x,y,z])
    return dict(malhas=malhas,eixos=list(map(str,vs)))

def gerar(p,f,resultados,vs,d,limites):
    if limites and len(limites)>1:
        return regiao(f,limites,d)
    a,b = map(float,p.get('faixa',[-10,10]))
    if not math.isfinite(b-a) or a>=b:
        raise ValueError()
    letras = list(vs)
    if p['modo'] in ('Parcial','Total df'):
        letras += sorted(f.free_symbols-set(vs),key=str)
    nomes = list(map(str,letras))
    eixos = p.get('eixos') or nomes[:2]
    if len(set(eixos))!=min(2,len(letras)):
        raise ValueError()
    e = [letras[nomes.index(v)] for v in eixos]
    fixos = {v:n for v,n in d.items() if v not in e}
    dados = dict(eixos=eixos,letras=nomes,faixa=[a,b],fixos={str(v):float(n) for v,n in fixos.items()})
    formas = [g.subs(fixos) for g in [f]+resultados]
    if len(e)==1:
        dados['linhas'] = [c.amostra(g,e[0],a,b) for g in formas]
        if limites:
            dados['area'] = [c.valor(z,d) for z in limites[0][1:]]
        else:
            dados['ponto'] = float(d[e[0]])
    else:
        dados['grades'] = [c.superficie(g,*e,(a,b),(a,b),20) for g in formas]
        dados['pontos'] = [[float(d[v]) for v in e]+[c.valor(g,d)] for g in formas]
    return dados

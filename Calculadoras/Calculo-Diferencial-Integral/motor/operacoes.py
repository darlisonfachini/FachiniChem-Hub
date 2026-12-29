import re
import math
import graficos
import passos_integral as pi
"""Preparação das contas e conferência independente."""
import sympy as s
import calculo as c
import leitura as l
import passos_derivada as pd

erro = l.ErroDeLeitura

def tex(f):
    return s.latex(f, ln_notation=True)

def letra(nome):
    v = l.ler(nome)
    if not v.is_Symbol:
        raise erro('Escolha uma variável real, como x ou y.')
    return v

def dados(p, letras, eixos, ponto, distintos=False):
    valores = {}
    parametros = sorted((v for v in letras if v not in eixos), key=str)
    for v in sorted(letras, key=str):
        inicial = parametros.index(v)+1 if distintos and v in parametros else 1
        texto = p['valores'].get(str(v), ponto if v in eixos else inicial)
        try:
            if not re.fullmatch(r'[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?',str(texto)):
                raise ValueError()
            if not math.isfinite(float(texto)) or (float(texto)==0 and re.search('[1-9]',str(texto).lower().split('e')[0])):
                raise ValueError()
            valores[v] = s.Rational(str(texto))
        except (ValueError, TypeError, ZeroDivisionError):
            raise erro(f'Informe um número real para {v}.')
    return valores

def perto(a,b):
    """Exata zero e numérica com só o resto do arredondamento também conferem."""
    if min(abs(a),abs(b))<=1e-20 and max(abs(a),abs(b))<=1e-12:
        return True
    return abs(a-b) <= 1e-6*max(abs(a),abs(b),1e-14)

PONTOS = (1,2,'0.5',-1,3,'0.1',10,30,100,-10,-100)

def conferir(p, r, letras, eixos, comparar):
    primeiros = None
    for distintos,ponto in [(d,ponto) for d in (False,True) for ponto in PONTOS]:
        valores = dados(p, letras, eixos, ponto, distintos)
        primeiros = primeiros or valores
        pares = comparar(valores)
        r['valores'] = {str(v):float(n) for v,n in valores.items()}
        if pares and all(a is not None and b is not None for a,b in pares):
            r['pares'] = pares
            r['confere'] = all(perto(a,b) for a,b in pares)
            return valores
    r['valores'] = {str(v):float(n) for v,n in primeiros.items()}
    r['aviso'] = 'Ponto fora do domínio ou sem conferência real. Altere os valores.'
    return None

def em_quina(resultados,d):
    """Em um zero de |u| a derivada não existe, mas a diferença central devolve um número."""
    return any(c.valor(t.args[0],d)==0 for f in resultados for t in f.atoms(s.sign,s.Abs))

def derivar(p,f,vs,r):
    atual = f
    for i,v in enumerate(vs):
        passos, atual = pd.passos(atual,v)
        titulo = f'{i+1}ª derivada em {v}'
        if p['modo']=='Parcial':
            fixas = sorted(map(str,f.free_symbols-{v}))
            if fixas:
                titulo += ' mantendo constantes '+', '.join(fixas)
        r['grupos'].append([titulo,passos])
    r['exata'] = tex(atual)
    r['conta'] = tex(s.Derivative(f,*vs,evaluate=False))
    def comparar(d):
        if c.valor(f,d) is None or em_quina([atual],d):
            return []
        return [[c.valor(atual,d),c.derivada_numerica(f,vs,d)]]
    valores = conferir(p,r,f.free_symbols|set(vs),set(vs),comparar)
    return finalizar(p,r,f,[atual],list(dict.fromkeys(vs)),valores)

def finalizar(p,r,f,resultados,vs,valores,limites=None):
    if r.get('confere') and valores is not None:
        try:
            r['grafico'] = graficos.gerar(p,f,resultados,vs,valores,limites)
        except (ValueError,TypeError,ZeroDivisionError,OverflowError,NameError):
            r['semGrafico'] = 'Confira a faixa, os eixos e o domínio. O gráfico exige limites finitos.'
    return r

def resolver(p):
    lido = l.ler_pedido(p['arvore'])
    f = lido['funcao']
    modo = p['modo']
    a = p['campos']
    r = dict(grupos=[],modo=modo)
    if f.has(s.nan,s.zoo,s.oo,-s.oo):
        raise erro('Use infinito somente nos limites de integração.')
    if modo=='Ordinária':
        if a['ordem'] not in map(str,range(1,11)):
            raise erro('Use uma ordem inteira de 1 a 10.')
        return derivar(p,f,[letra(a['v'])]*int(a['ordem']),r)
    if modo=='Parcial':
        vs = [letra(v.strip()) for v in a['v'].split(',')]
        if len(vs)>10:
            raise erro('Escolha de 1 a 10 variáveis em sequência.')
        return derivar(p,f,vs,r)
    if modo.startswith('Total'):
        return total(p,f,r)
    if modo=='Indefinida':
        v = lido['limites'][0][0] if lido['limites'] else letra(a['v0'])
        if not v.is_Symbol:
            raise erro('Escolha uma variável real, como x ou y.')
        return indefinida(p,r,f,v)
    quantidade = {'Definida':1,'Dupla':2,'Tripla':3}[modo]
    brutos = lido['limites'] if len(lido['limites'])==quantidade and all(x is not None and y is not None for _,x,y in lido['limites']) else [
        (letra(a[f'v{i}']),l.ler(a[f'a{i}']),l.ler(a[f'b{i}'])) for i in range(quantidade)
    ]
    limites = []
    for v,inf,sup in brutos:
        if not v.is_Symbol:
            raise erro('Escolha uma variável real, como x ou y.')
        if any(v==outro[0] for outro in limites):
            raise erro('Use uma variável diferente em cada integral.')
        limites.append((v,inf,sup))
    return definida(p,r,f,limites)

def passo(regra,antes,depois,explicacao,formula='',escolhas=None):
    return dict(regra=regra,antes=antes,depois=depois,explicacao=explicacao,
                formula=formula,escolhas=escolhas or [])

def total(p,f,r):
    x,y,t = map(letra,'xyt')
    vs = [x,y]
    parciais = []
    for v in vs:
        lista, parcial = pd.passos(f,v)
        parciais.append(parcial)
        r['grupos'].append([f'Parcial em {v}, demais letras constantes',lista])
    if p['modo']=='Total df':
        r['conta'] = 'd\\left('+tex(f)+'\\right)'
        r['exata'] = 'df='+ '+'.join(r'\left('+tex(a)+r'\right)d'+str(v) for a,v in zip(parciais,vs))
        r['rotulos'] = ['∂f/∂x','∂f/∂y']
        def comparar(d):
            if c.valor(f,d) is None or em_quina(parciais,d):
                return []
            return [[c.valor(a,d),c.derivada_numerica(f,[v],d)] for a,v in zip(parciais,vs)]
        valores = conferir(p,r,f.free_symbols|set(vs),set(vs),comparar)
        antes = 'df=f_x dx+f_y dy'
    else:
        curvas = {v:l.ler(p['campos'][str(v)+'t']) for v in vs}
        if t in f.free_symbols or any(a.has(x,y) for a in curvas.values()):
            raise erro('Use f(x,y) sem t e curvas em t sem x ou y.')
        termos = []
        for v,a in zip(vs,parciais):
            lista, velocidade = pd.passos(curvas[v],t)
            r['grupos'].append([f'Derivada de {v}(t)',lista])
            termos.append(a.subs(curvas)*velocidade)
        f = f.subs(curvas)
        resultado = c.arrumar(sum(termos))
        r['conta'] = tex(s.Derivative(f,t,evaluate=False))
        r['exata'] = tex(resultado)
        antes = r"f_x x'+f_y y'="+tex(s.Add(*termos,evaluate=False))
        def comparar(d):
            if c.valor(f,d) is None or em_quina([resultado],d):
                return []
            return [[c.valor(resultado,d),c.derivada_numerica(f,[t],d)]]
        valores = conferir(p,r,f.free_symbols|{t},{t},comparar)
        vs = [t]
        parciais = [resultado]
    r['grupos'].append(['Soma',[passo('Diferencial total',antes,r['exata'],
        'Multiplicamos cada parcial pelo diferencial ou pela velocidade correspondente e simplificamos a soma.')]])
    return finalizar(p,r,f,parciais,vs,valores)

SEM_PASSOS = 'Ainda não sei explicar este caso passo a passo.'

def indefinida(p,r,f,v):
    r['conta'] = tex(s.Integral(f,v))
    # Sem saber que a ≠ 0, o SymPy abre casos falsos ou com números complexos.
    informados = dados(p,f.free_symbols-{v},[],1)
    nulos = {a:0 for a,n in informados.items() if n==0}
    f = f.subs(nulos)
    if f.has(s.nan,s.zoo,s.oo,-s.oo):
        raise erro('A função não existe com '+', '.join(f'{a} = 0' for a in nulos)+'. Altere o valor.')
    trocas = {a:s.Symbol(a.name,real=True,nonzero=True) for a,n in informados.items() if n!=0}
    volta = {novo:a for a,novo in trocas.items()}
    F,regra = pi.primitiva(f.subs(trocas),v)
    original = f
    f = f.subs(trocas)
    if F is None:
        r['aviso'] = 'Não encontrei primitiva em forma fechada.'
        return r
    r['exata'] = tex(F)+' + C'
    excluidas = [str(a) for a in sorted(volta,key=str) if F.subs(a,0).has(s.nan,s.zoo,s.oo,-s.oo)]
    if excluidas:
        r['condicao'] = 'Vale para '+', '.join(a+' ≠ 0' for a in excluidas)+'.'
    elif nulos:
        r['condicao'] = 'Resposta só para '+', '.join(f'{a} = 0' for a in nulos)+'.'
    r['rotulos'] = ['f e derivada numérica de F ·']
    passos = pi.passos(regra,F,v)
    f = original
    F = F.subs(volta)
    def comparar(d):
        if c.valor(F,d) is None:
            return []
        return [[c.valor(f,d),c.derivada_numerica(F,[v],d)]]
    valores = conferir(p,r,f.free_symbols|{v}|set(nulos),{v},comparar)
    if passos:
        passos.append(passo('Constante de integração',tex(F),r['exata'],'Somar uma constante não altera a derivada.'))
        r['grupos'].append(['Primitiva',passos])
    elif valores:
        r['aviso'] = SEM_PASSOS
    return finalizar(p,r,f,[F],[v],valores)

def extremos(F,v,a,b):
    termos = []
    formas = []
    for extremo,direcao in [(b,'-'),(a,'+')]:
        if (b-a).is_negative:
            direcao = '+' if direcao=='-' else '-'
        valor = F.subs(v,extremo)
        if extremo.is_infinite or valor.has(s.nan,s.zoo,s.oo,-s.oo):
            limite = s.Limit(F,v,extremo,dir=direcao)
            formas.append(tex(limite))
            valor = limite.doit()
        else:
            formas.append(tex(s.Subs(F,v,extremo)))
        termos.append(valor)
    return termos[0]-termos[1],formas[0]+r'-\left('+formas[1]+r'\right)'

def grupos(f,limites,exata):
    saida = []
    atual = f
    for i,(v,a,b) in enumerate(limites):
        F,regra = pi.primitiva(atual,v)
        passos = pi.passos(regra,F,v)
        if not passos:
            return []
        atual,antes = extremos(F,v,a,b)
        passos.append(passo('Aplicar os limites',antes,tex(atual),
                      'Subtraímos o valor inferior do superior e simplificamos. Em extremos impróprios usamos limites.',
                      r'F(b)-F(a)'))
        saida.append([f'{i+1}ª integral em {v}',passos])
    if not c.iguais(atual,exata):
        return []
    if atual!=exata:
        passos.append(passo('Simplificação final',tex(atual),tex(exata),'Reunimos termos equivalentes.'))
    return saida

def definida(p,r,f,limites):
    vs = [v for v,a,b in limites]
    proibidas = set()
    for v,a,b in limites:
        proibidas.add(v)
        if proibidas & (a.free_symbols|b.free_symbols):
            raise erro('Use apenas parâmetros ou variáveis das integrais externas nos limites.')
    conta = s.Integral(f,*limites)
    r['conta'] = tex(conta)
    d = dados(p,conta.free_symbols,[],1)
    if any(a!=b and a.subs(d)==b.subs(d) for v,a,b in limites):  # ∫ de a até b com a = b = 1 não confere nada
        d = dados(p,conta.free_symbols,[],1,True)
    r['valores'] = {str(v):float(n) for v,n in d.items()}
    if d:
        estado_d,_ = c.definida(f.subs(d),[(v,a.subs(d),b.subs(d)) for v,a,b in limites])
        if estado_d=='diverge':
            r['aviso'] = 'A integral diverge.'
            return r
    estado,exata = c.definida(f,limites)
    sinais = {}
    if estado!='certo' and d:
        sinais = {k:s.Symbol(k.name,positive=True) if val>0 else s.Symbol(k.name,negative=True) for k,val in d.items() if val!=0}
        volta = {novo:k for k,novo in sinais.items()}
        estado,exata_s = c.definida(f.subs(sinais),[(v,a.subs(sinais),b.subs(sinais)) for v,a,b in limites])
        exata = None if exata_s is None else exata_s.subs(volta)
        if estado=='diverge':
            estado,exata = 'sem forma fechada',None
    if estado=='diverge':
        r['aviso'] = 'A integral diverge.'
        return r
    try:
        numero,incerteza = c.integral_numerica(f,limites,d)
    except (ZeroDivisionError,ValueError,OverflowError,TypeError):
        numero = None
    if numero is None or incerteza>1e-6:
        r['aviso'] = 'Não obtive uma aproximação real com erro estimado até 10⁻⁶.'
        return r
    if exata is None:
        r['aviso'] = 'Sem forma fechada. Não verifiquei se converge.'
        r['numerica'] = numero
        return r
    r['exata'] = tex(exata)
    p = {**p,'valores':{str(v):str(float(n)) for v,n in d.items()}}
    conferir(p,r,conta.free_symbols,[],lambda valores:[[c.valor(exata,valores),numero]])
    if r.get('confere'):
        try:
            r['grupos'] = grupos(f.subs(sinais),[(v,a.subs(sinais),b.subs(sinais)) for v,a,b in limites],exata.subs(sinais))
        except (ValueError,TypeError,NotImplementedError,ArithmeticError):
            r['grupos'] = []
        if not r['grupos']:
            r['aviso'] = SEM_PASSOS
    return finalizar(p,r,f,[exata],vs,d,limites)

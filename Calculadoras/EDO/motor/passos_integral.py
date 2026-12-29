"""Cartões obtidos das regras de integração manual do SymPy."""
from dataclasses import replace
import sympy as s
import calculo as c

# O SymPy dá o mesmo nome, u, a cada substituição. Uma letra para cada uma evita cartões como "u = u + 1/2".
nomes_das_trocas = {}

def nomear(troca,proibidas,opcoes):
    if troca not in nomes_das_trocas:
        usadas = {str(p) for p in proibidas}|{str(n) for n in nomes_das_trocas.values()}
        livre = next((n for n in opcoes if n not in usadas),opcoes[0])
        nomes_das_trocas[troca] = s.Symbol(livre,real=True)

def tex(f):
    return s.latex(s.sympify(f).xreplace(nomes_das_trocas),ln_notation=True)

def dif(f,dx):
    return (r'\left('+tex(f)+r'\right)' if s.sympify(f).is_Add else tex(f))+dx

def acertar(no):
    """O SymPy guarda, em uma troca linear, o integrando já com a letra nova."""
    if type(no).__name__=='URule' and no.u_var!=no.variable and no.u_var in s.sympify(no.integrand).free_symbols:
        return replace(no,integrand=s.cancel(no.integrand.subs(no.u_var,no.u_func)))
    return no

def integral(no):
    no = acertar(escolher(no))
    return tex(s.Integral(no.integrand,no.variable))

def filhos(no):
    for nome in ('substep','v_step','second_step'):
        filho = getattr(no,nome,None)
        if filho:
            yield filho
    for nome in ('substeps','parts_rules'):
        yield from getattr(no,nome,[])

def escolher(no):
    if hasattr(no,'alternatives'):
        opcoes = [a for a in no.alternatives if not a.contains_dont_know()]
        return escolher(min(opcoes,key=custo))
    return no

def custo(no):
    no = escolher(no)
    return 1+sum(custo(filho) for filho in filhos(no))+int(hasattr(no,'u_func'))

def cartao(nome,antes,depois,texto,formula='',escolhas=None):
    return dict(regra=nome,antes=antes,depois=depois,explicacao=texto,
                formula=formula,escolhas=escolhas or [])

def percorrer(no,lista):
    no = acertar(escolher(no))
    x = no.variable
    if type(no).__name__ in ('URule','TrigSubstitutionRule'):
        letras = no.integrand.free_symbols|{x}
        if type(no).__name__=='URule':
            nomear(no.u_var,letras,'uwsrqpm')
        else:
            nomear(no.theta,letras,['theta','phi','alpha'])
    dx = r'\,d'+tex(x)
    tipo = type(no).__name__
    antes = integral(no)
    escolhas = []
    formula = ''
    nomes = {'AddRule':'Soma','ConstantTimesRule':'Constante fora da integral',
             'ConstantRule':'Constante','PowerRule':'Potência','ReciprocalRule':'Recíproco'}
    nome = nomes.get(tipo,'Integral tabelada')
    texto = 'Aplicamos a fórmula indicada e simplificamos os fatores.'
    volta = False
    if tipo=='PartsRule':
        nome = 'Integração por partes'
        v = no.v_step.eval()
        du = s.diff(no.u,x)
        a,b = ('p','q') if {'u','v'}&{str(n.xreplace(nomes_das_trocas)) for n in no.integrand.free_symbols} else ('u','v')
        escolhas = [[a,tex(no.u)],['d'+b,dif(no.dv,dx)],['d'+a,dif(du,dx)],[b,tex(v)]]
        formula = rf'\int {a}\,d{b}={a}{b}-\int {b}\,d{a}'
        depois = tex(no.u*v)+'-'+tex(s.Integral(v*du,x))
        texto = f'Derivamos {a} e integramos d{b} para reduzir a integral.'
    elif tipo=='CyclicPartsRule':
        for filho in no.parts_rules:
            percorrer(replace(filho,integrand=filho.u*filho.dv,variable=x),lista)
        soma = sum((-1)**i*a.u*a.v_step.eval() for i,a in enumerate(no.parts_rules))
        lista.append(cartao('Isolar a integral','I='+tex(soma)+'+('+tex(no.coefficient)+')I',
                            'I='+tex(no.eval()),'Reunimos os termos com I e dividimos pelo coeficiente líquido.'))
        return
    elif tipo in ('URule','TrigSubstitutionRule'):
        volta = True
        depois = integral(no.substep)
        if tipo=='URule':
            nome = 'Substituição'
            escolhas = [[tex(no.u_var),tex(no.u_func)],['d'+tex(no.u_var),dif(s.diff(no.u_func,x),dx)]]
        else:
            nome = 'Substituição trigonométrica'
            escolhas = [[tex(x),tex(no.func)],['d'+tex(x),dif(s.diff(no.func,no.theta),r'\,d'+tex(no.theta))]]
            formula = '' if no.restriction in (True,s.S.true) else tex(no.restriction)
        texto = 'Trocamos a variável e o diferencial, agrupando os fatores.'
    elif tipo=='PiecewiseRule':
        for filho,condicao in no.subfunctions:
            rotulo = r'\text{caso contrário}' if condicao in (True,s.S.true) else tex(condicao)
            lista.append(cartao('Caso do parâmetro',rotulo,integral(filho),'Aplicamos a condição indicada.'))
            percorrer(filho,lista)
        return
    elif hasattr(no,'rewritten'):
        nome = 'Reescrever'
        depois = integral(no.substep)
        formula = tex(no.integrand)+'='+tex(no.rewritten)
        texto = 'Usamos a identidade indicada antes de integrar.'
        if tipo=='CompleteSquareRule':
            texto = 'Completamos o quadrado.'
        elif no.rewritten.is_Add and no.integrand.is_rational_function(x):
            texto = 'Separamos os termos da fração racional por divisão ou frações parciais.'
    elif tipo=='AddRule':
        depois = '+'.join(integral(a) for a in filhos(no))
        texto = 'Integramos cada parcela separadamente.'
    elif tipo=='ConstantTimesRule':
        alvo = escolher(no.substep)
        if alvo.integrand!=no.other:
            no = replace(no,substep=replace(alvo,integrand=no.other))
        depois = ('-' if no.constant==-1 else tex(no.constant)+r'\,')+integral(no.substep)
        texto = 'O fator independente da variável pode sair da integral.'
    else:
        depois = tex(c.com_modulo(no.eval(),s.sympify(no.integrand)))
        formula = antes+'='+depois
        if tipo=='PowerRule':
            formula = r'\int x^n dx=\frac{x^{n+1}}{n+1},\quad n\ne-1'
            escolhas = [['n',tex(no.exp)]]
        if tipo=='ReciprocalRule':
            formula = r'\int\frac{dx}{x}=\ln|x|'
    lista.append(cartao(nome,antes,depois,texto,formula,escolhas))
    for filho in filhos(no):
        percorrer(filho,lista)
    if volta:
        antes_volta = tex(c.com_modulo(no.substep.eval(),s.sympify(no.substep.integrand)))
        lista.append(cartao('Voltar à variável inicial',antes_volta,tex(c.com_modulo(no.eval(),s.sympify(no.integrand))),
                            'Desfazemos a substituição e simplificamos.'))
    elif list(filhos(no)) and not (tipo=='PartsRule' and not no.second_step):
        final_tex = tex(c.com_modulo(no.eval(),s.sympify(no.integrand)))
        if not (lista and lista[-1]['antes']==depois and lista[-1]['depois']==final_tex):
            lista.append(cartao('Juntar e simplificar',depois,final_tex,
                                'Substituímos as integrais calculadas e agrupamos os termos.'))

def primitiva(f,x):
    """A primitiva da alternativa que os cartões mostram, para o último cartão chegar à resposta."""
    F,regra = c.primitiva(f,x)
    if regra is not None:
        G = c.com_modulo(s.piecewise_fold(escolher(regra).eval()),f)
        if G!=F and c.conferir_primitiva(G,f,x)[0]=='certo':
            F = G
    return F,regra

def passos(regra,F,x):
    if regra is None:
        return []
    lista = []
    nomes_das_trocas.clear()
    try:
        raiz = escolher(regra)
        obtida = c.com_modulo(raiz.eval(),raiz.integrand)
        if not c.iguais(s.diff(obtida-F,x),s.S.Zero):
            return []
        percorrer(raiz,lista)
        if obtida!=F:
            lista.append(cartao('Ajustar a constante',tex(obtida),tex(F),
                                'As formas têm a mesma derivada no intervalo considerado.'))
    except (AttributeError,ValueError,TypeError,NotImplementedError):
        return []
    return lista

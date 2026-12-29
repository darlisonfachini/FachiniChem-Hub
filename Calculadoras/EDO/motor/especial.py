"""Transformada unilateral e polinômios locais, mantidos fora da reserva exata."""
import sympy as sp
from classificar import coeficientes_lineares, tem_forma_tabelada
from passos_edo import cartao, constante, tex
from conferir_edo import conferir, conferir_condicoes
from edo import concorda_com_a_numerica


def aceita_laplace(p):
    dados = normalizada(p)
    return bool(dados and p.condicoes and p.condicoes[0][1] == 0
                and not any(c.has(p.x) for c in dados[0]) and tem_forma_tabelada(dados[1],p.x))


def normalizada(p):
    """Coeficientes divididos pelo maior. Em y' + y = e^{-x}, a leitura multiplica tudo por e^x."""
    dados = coeficientes_lineares(p)
    if not dados:
        return None
    coef,g = dados
    return [sp.simplify(c/coef[-1]) for c in coef],sp.expand(sp.simplify(g/coef[-1]))


def laplace(p):
    if not aceita_laplace(p):
        raise ValueError("Laplace exige coeficientes constantes e condições na origem.")
    x = p.x
    s = sp.Symbol("s",positive=True)
    Y = sp.Symbol("Y")
    coef, g = normalizada(p)
    iniciais = [v for _,_,v in p.condicoes]
    esquerda = sp.S.Zero
    passos = []
    for k,c in enumerate(coef):
        if c == 0:
            continue
        transformada = s**k*Y-sum(s**(k-1-i)*iniciais[i] for i in range(k))
        esquerda += c*transformada
        passos.append(cartao("Transformar a derivada de ordem "+str(k),
            tex(c*p.derivada(k),p),tex(c*transformada),
            "Y representa a transformada da função. Subtraímos os termos iniciais da derivada."))
    direita = sp.laplace_transform(g,x,s,noconds=True)
    forma = sp.cancel((direita-esquerda.subs(Y,0))/esquerda.diff(Y))
    parcelas = sp.apart(forma,s)
    passos.append(cartao("Isolar Y(s)",tex(esquerda)+"="+tex(direita),"Y(s)="+tex(forma),
        "Transformamos o lado direito, reunimos os termos com Y e dividimos pelo coeficiente."))
    passos.append(cartao("Decompor em frações parciais",tex(forma),tex(parcelas),
        "Cada parcela pode ser invertida separadamente."))
    resultado = sp.S.Zero
    for termo in sp.Add.make_args(parcelas):
        volta = sp.inverse_laplace_transform(termo,s,x).subs(sp.Heaviside(x),1)
        if volta.has(sp.InverseLaplaceTransform,sp.Heaviside,sp.DiracDelta):
            raise ValueError("Não consegui inverter esta transformada sem degrau ou impulso.")
        resultado += volta
        passos.append(cartao("Aplicar a tabela inversa",tex(termo),tex(volta),
            "Recuperamos a função no semieixo positivo, com o valor na origem por continuidade."))
    return sp.simplify(resultado),[["Laplace",passos]]


def serie(p):
    x = p.x
    coef,g = coeficientes_lineares(p)
    if p.condicoes and p.condicoes[0][1] != 0:
        raise ValueError("Esta série usa condições em zero.")
    normais = [sp.cancel(c/coef[-1]) for c in [*coef,g]]
    if any(v.subs(x,0).is_finite is not True for v in normais):
        nome = ""
        if p.ordem == 2 and sp.simplify(normais[1]*x-1) == 0 and not sp.cancel((normais[0]-1)*x*x).has(x):
            nome = "Bessel. "
        raise ValueError(nome+"A origem é singular. A série ordinária não se aplica.")
    letras = sp.symbols("a_0:9")
    tentativa = sum(a*x**i for i,a in enumerate(letras))
    expr = sum(v*tentativa.diff(x,i) for i,v in enumerate(normais[:-1]))-normais[-1]
    residuos = sp.series(expr,x,0,9-p.ordem).removeO().expand()
    if not residuos.is_polynomial(x):
        raise ValueError("Não obtive uma série ordinária em zero.")
    valores = {}
    for i in range(p.ordem):
        dado = p.condicoes[i][2] if p.condicoes else constante(p,i+1)
        valores[letras[i]] = dado/sp.factorial(i)
    passos = [cartao("Substituir a série",tex(p.expressao,p)+"=0",tex(tentativa),
        "Usamos os termos até grau oito. As primeiras derivadas em zero fixam os coeficientes iniciais.",
        r"a_n=\frac{y^{(n)}(0)}{n!}")]
    for n in range(9-p.ordem):
        letra = letras[n+p.ordem]
        relacao = residuos.coeff(x,n)
        regra = sp.solve(relacao,letra)[0]
        valores[letra] = sp.simplify(regra.subs(valores))
        passos.append(cartao("Igualar o coeficiente de grau "+str(n),
            tex(relacao)+"=0",tex(letra)+"="+tex(valores[letra]),
            "Isolamos o próximo coeficiente e usamos os já calculados.",tex(letra)+"="+tex(regra)))
    nome = "Série ordinária"
    if p.ordem == 2:
        q,r = normais[:2]
        if q == -x and r == 0:
            nome = "Airy"
        elif sp.simplify(r*(1-x*x)+2*x) == 0 and not sp.cancel(q*(1-x*x)).has(x):
            nome = "Legendre"
    return tentativa.subs(valores),[[nome,passos]]


def resposta(p,metodo):
    if metodo == "séries":
        forma, grupos = serie(p)
        return dict(serie=tex(p.y)+r"\approx "+tex(forma),grupos=grupos,metodo=metodo,avisos=[])
    forma, grupos = laplace(p)
    if conferir(p,forma)[0] != "certo" or not conferir_condicoes(p,forma) or concorda_com_a_numerica(p,forma) is False:
        raise ValueError("Não consegui conferir a inversão de Laplace.")
    return dict(geral=tex(p.y)+"="+tex(forma),grupos=grupos,metodo=metodo,avisos=[],
                confere="certo",condicao=tex(p.x)+r"\ge 0",outras=[],perdidas=[])

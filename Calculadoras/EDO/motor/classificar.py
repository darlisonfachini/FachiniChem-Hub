"""Diz o que a equação é e quais métodos servem, na ordem em que se ensina.

classificar(problema) devolve {"ordem", "linear", "homogenea", "autonoma", "metodos"}. Cada método é um
dicionário com "nome" e os pedaços já separados, prontos para os passos. A lista pode sair vazia.
"""
import sympy as sp

from leitura import simbolo

CONSTANTE = sp.Symbol("C", real=True)


def classificar(problema):
    x, y, ordem = problema.x, problema.y, problema.ordem
    coeficientes = coeficientes_lineares(problema)
    dados = {
        "ordem": ordem,
        "linear": coeficientes is not None,
        "homogenea": coeficientes is not None and coeficientes[1] == 0,
        "autonoma": not problema.expressao.has(x),
        "metodos": [],
    }
    if ordem == 1:
        dados["ramos"] = isolar(problema)
        if len(dados["ramos"]) == 1:
            dados["metodos"] = _primeira_ordem(problema, dados["ramos"][0], coeficientes)
        elif len(dados["ramos"]) > 1:
            dados["metodos"].append({"nome": "ramos", "raizes": dados["ramos"]})
    elif coeficientes is not None:
        dados["metodos"] = _ordem_maior(problema, *coeficientes)
        lista, g = coeficientes
        if not any(lista[:-1]):
            dados["metodos"].insert(0, {"nome":"integração direta", "f":g/lista[-1]})
    if ordem == 2 and coeficientes is None:
        if not problema.expressao.has(y):
            dados["metodos"].append({"nome": "sem y"})
        elif not problema.expressao.has(x):
            dados["metodos"].append({"nome": "sem x"})
    return dados


def coeficientes_lineares(problema):
    """([a0, a1, ..., an], g) de a_n y^(n) + ... + a0 y = g, já sem fatores comuns, ou None."""
    derivadas = problema.derivadas
    expressao = sp.expand(sp.numer(sp.together(problema.expressao)))
    coeficientes = [sp.simplify(sp.diff(expressao, letra)) for letra in derivadas]
    if any(coeficiente.has(*derivadas) for coeficiente in coeficientes):
        return None
    resto = expressao - sum(c * letra for c, letra in zip(coeficientes, derivadas))
    g = sp.simplify(-sp.expand(resto))
    return None if g.has(*derivadas) else (coeficientes, g)


def isolar(problema):
    """Todas as formas de y' = f(x, y). Mais de uma quando y' aparece elevado, como em (y')² = y."""
    y1 = problema.derivada(1)
    if problema.expressao.is_polynomial(y1) and sp.degree(problema.expressao, y1) == 1:
        m = problema.expressao.subs(y1, 0)
        n = sp.diff(problema.expressao, y1)
        return [enxugar(-m / n)]
    try:
        return [enxugar(raiz) for raiz in sp.solve(problema.expressao, y1)]
    except NotImplementedError:
        return []


def enxugar(expressao):
    formas = [expressao, sp.cancel(expressao) if expressao.is_rational_function() else sp.simplify(expressao),
              sp.factor(expressao)]
    return min(formas, key=sp.count_ops)


def nulo(expressao):
    return sp.simplify(expressao) == 0


def _primeira_ordem(problema, f, coeficientes):
    x, y = problema.x, problema.y
    metodos = []
    if not f.has(y):
        return [{"nome": "integração direta", "f": f}]
    partes = separar(f, x, y)
    if partes:
        metodos.append({"nome": "separável", "g": partes[0], "h": partes[1]})
    if coeficientes:
        (a0, a1), g = coeficientes
        metodos.append({"nome": "linear", "a1": a1, "p": enxugar(a0 / a1), "q": enxugar(g / a1)})
    elif (bernoulli := achar_bernoulli(f, y)):
        metodos.append({"nome": "Bernoulli", **bernoulli})
    exata = achar_exata(problema, f)
    if exata and exata["fator"] == 1:
        metodos.append({"nome": "exata", **exata})
    v = simbolo("v_troca")
    if not partes and nulo(f.subs({x: 2 * x, y: 2 * y}, simultaneous=True) - f):
        de_v = enxugar(f.subs(y, v * x))
        if not de_v.has(x):
            metodos.append({"nome": "homogênea", "v": v, "fv": de_v})
    if not partes and not coeficientes:
        razao = sp.simplify(sp.diff(f, x) / sp.diff(f, y))
        if not razao.has(x, y) and razao != 0:  # f depende só de razao·x + y
            u = simbolo("u_troca")
            metodos.append({"nome": "troca linear", "u": u, "a": razao, "fu": enxugar(f.subs(y, u - razao * x))})
    if exata and exata["fator"] != 1 and not coeficientes and not partes:
        metodos.append({"nome": "fator integrante", **exata})
    if not coeficientes and f.is_polynomial(y) and sp.degree(f, y) == 2:
        riccati = achar_riccati(f, x, y)
        if riccati:
            metodos.append({"nome": "Riccati", **riccati})
    return metodos


def separar(f, x, y):
    """(g(x), h(y)) com f = g·h, ou None."""
    if not f.has(x):
        return sp.Integer(1), f
    partes = sp.separatevars(sp.factor(f), symbols=[x, y], dict=True) or \
        sp.separatevars(sp.powsimp(sp.expand(f, power_exp=True)), symbols=[x, y], dict=True)
    if not partes:
        return None
    g, h = partes[x] * partes["coeff"], partes[y]
    return (g, h) if nulo(g * h - f) else None


def achar_bernoulli(f, y):
    """p, q, n de y' + p·y = q·yⁿ, ou None."""
    grupos = {}
    for termo in sp.Add.make_args(sp.expand(f)):
        coeficiente, potencia = termo.as_independent(y)
        expoente = {sp.Integer(1): 0}.get(potencia, potencia.as_base_exp()[1])
        if potencia != 1 and potencia.as_base_exp()[0] != y or sp.sympify(expoente).has(y):
            return None
        grupos[expoente] = grupos.get(expoente, 0) + coeficiente
    if len(grupos) != 2 or 1 not in grupos:
        return None
    n = next(expoente for expoente in grupos if expoente != 1)
    return {"n": sp.sympify(n), "p": enxugar(-grupos[1]), "q": enxugar(grupos[n])} if n != 0 else None


def achar_exata(problema, f):
    """M, N e o fator integrante (1 quando já é exata). O fator só é procurado em x ou só em y."""
    x, y = problema.x, problema.y
    if problema.diferencial:
        m, n = problema.diferencial
    else:
        numerador, denominador = sp.fraction(sp.together(f))
        m, n = -numerador, denominador
    diferenca = sp.simplify(sp.diff(m, y) - sp.diff(n, x))
    if diferenca == 0:
        return {"m": m, "n": n, "fator": sp.Integer(1)}
    for divisor, sinal, letra, outra in ((n, 1, x, y), (m, -1, y, x)):
        taxa = sp.simplify(sinal * diferenca / divisor)
        if taxa.has(outra):
            continue
        potencia = sp.integrate(taxa, letra)
        if not potencia.has(sp.Integral):
            fator = sp.simplify(sp.exp(potencia))
            return {"m": m, "n": n, "fator": fator, "taxa": taxa, "letra": letra}
    return None


def achar_riccati(f, x, y):
    """Uma solução particular simples: c, a·x + b ou c/x. Sem ela, não há método."""
    a, b = simbolo("a_teste"), simbolo("b_teste")
    for tentativa in (a, a * x + b, a / x):
        resto = sp.numer(sp.together(sp.diff(tentativa, x) - f.subs(y, tentativa)))
        if not resto.is_polynomial(x):
            continue
        incognitas = sorted(tentativa.free_symbols - {x}, key=str)
        for achada in sp.solve(sp.Poly(resto, x).coeffs(), incognitas, dict=True):
            particular = tentativa.subs(achada)
            if not particular.has(a, b, sp.I):
                return {"particular": particular}
    return None


def _ordem_maior(problema, coeficientes, g):
    x, y, ordem = problema.x, problema.y, problema.ordem
    lider = coeficientes[-1]
    normais = [enxugar(c / lider) for c in coeficientes]
    direita = enxugar(g / lider)
    if not any(c.has(x) for c in normais):
        nome = "coeficientes constantes"
        dados = {"coeficientes": normais, "g": direita}
        if direita == 0:
            return [{"nome": nome, **dados}]
        metodos = [{"nome": "coeficientes a determinar", **dados}] if tem_forma_tabelada(direita, x) else []
        return [*metodos, {"nome": "variação dos parâmetros", **dados}]
    euler = [enxugar(c * x ** (ordem - k)) for k, c in enumerate(normais)]
    if not any(c.has(x) for c in euler):
        return [{"nome": "Euler-Cauchy", "coeficientes": euler, "g": direita}]
    metodos = []
    if normais[0] == 0:
        metodos.append({"nome": "sem y"})
    if ordem == 2:
        metodos.append({"nome": "séries", "coeficientes": normais, "g": direita})
    return metodos


def tem_forma_tabelada(g, x):
    """Soma de polinômio × exponencial × seno ou cosseno, a forma que os coeficientes a determinar aceitam."""
    for termo in sp.Add.make_args(sp.expand(g, trig=False)):
        for fator in sp.Mul.make_args(termo):
            if not fator.has(x) or fator.is_polynomial(x):
                continue
            base, expoente = fator.as_base_exp()
            if isinstance(fator, (sp.sin, sp.cos)):
                expoente = fator.args[0]
            elif not (fator.is_Pow or isinstance(fator, sp.exp)) or base.has(x):
                return False
            if not expoente.is_polynomial(x) or sp.degree(expoente, x) != 1:
                return False
    return True

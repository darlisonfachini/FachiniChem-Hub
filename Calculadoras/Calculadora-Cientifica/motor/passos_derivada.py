"""Passos da derivada, do lado de fora da expressão para o de dentro, com o nome de cada regra.

Cada passo é um dicionário com texto e LaTeX, pronto para virar um cartão:
  regra      nome da regra
  formula    a regra em LaTeX
  antes      o que se deriva neste passo
  depois     o resultado deste passo, com as derivadas que ainda faltam indicadas
  escolhas   lista [nome, LaTeX] do que é u, v, n...
  explicacao frase em português
"""
import sympy as sp

from calculo import arrumar, iguais


def passos(funcao, variavel):
    lista = []
    resultado = _derivar(funcao, variavel, lista)
    final = arrumar(resultado)
    esperado = sp.diff(funcao, variavel)
    if not iguais(resultado, esperado) or not iguais(final, esperado):
        raise ArithmeticError("Os passos não chegaram à derivada do SymPy.")
    if len(lista) > 1:
        lista.append(_passo("Juntar os resultados", "", funcao, resultado, variavel, [],
                            "Pomos cada derivada encontrada no lugar em que estava indicada."))
    if final != resultado:
        lista.append({
            "regra": "Simplificar", "formula": "", "antes": sp.latex(resultado, ln_notation=True),
            "depois": sp.latex(final, ln_notation=True), "escolhas": [],
            "explicacao": "Reescrevemos em uma forma mais curta. As duas expressões são iguais.",
        })
    return lista, final


def _passo(regra, formula, antes, depois, variavel, escolhas, explicacao):
    operador = r"\frac{d}{d %s}" % sp.latex(variavel)
    return {
        "regra": regra,
        "formula": formula,
        "antes": operador + r"\left[" + sp.latex(antes, ln_notation=True) + r"\right]",
        "depois": depois if isinstance(depois, str) else sp.latex(depois, ln_notation=True),
        "escolhas": escolhas,
        "explicacao": explicacao,
    }


def _d(expressao, variavel):
    return r"\frac{d}{d %s}\left[%s\right]" % (sp.latex(variavel), sp.latex(expressao, ln_notation=True))


def _derivar(f, x, lista):
    tex = lambda expressao: sp.latex(expressao, ln_notation=True)
    if not f.has(x):
        lista.append(_passo("Derivada de constante", r"\frac{d}{dx}[c]=0", f, sp.Integer(0), x, [],
                            f"Esta parte não depende de {x}."))
        return sp.Integer(0)
    if f == x:
        lista.append(_passo("Derivada da variável", r"\frac{d}{dx}[x]=1", f, sp.Integer(1), x, [],
                            "A variável cresce no mesmo ritmo que ela própria."))
        return sp.Integer(1)
    if f.is_Add:
        termos = f.as_ordered_terms()
        lista.append(_passo("Regra da soma", "(u+v)'=u'+v'", f, "+".join(_d(t, x) for t in termos), x, [],
                            "Derivamos cada termo em separado."))
        return sp.Add(*[_derivar(termo, x, lista) for termo in termos])
    if f.is_Mul:
        return _produto(f, x, lista, tex)
    if f.is_Pow:
        return _potencia(f, x, lista, tex)
    if f.is_Function and len(f.args) == 1:
        return _funcao(f, x, lista, tex)
    raise NotImplementedError(str(f.func))


def _produto(f, x, lista, tex):
    constante, resto = f.as_independent(x)
    if constante != 1:
        lista.append(_passo("Constante que multiplica", "(c\\,u)'=c\\,u'", f, tex(constante) + r"\cdot " + _d(resto, x), x,
                            [["c", tex(constante)], ["u", tex(resto)]], "A constante sai da derivada."))
        return constante * _derivar(resto, x, lista)
    numerador, denominador = sp.fraction(f)
    if denominador.has(x):
        if not numerador.has(x):
            return _potencia(sp.Pow(denominador, -1, evaluate=False), x, lista, tex) * numerador
        lista.append(_passo("Regra do quociente", r"\left(\frac{u}{v}\right)'=\frac{u'v-uv'}{v^2}", f,
                            r"\frac{%s\,(%s)-(%s)\,%s}{(%s)^2}" % (_d(numerador, x), tex(denominador), tex(numerador),
                                                                     _d(denominador, x), tex(denominador)), x,
                            [["u", tex(numerador)], ["v", tex(denominador)]], "Há a variável em cima e embaixo da fração."))
        du = _derivar(numerador, x, lista)
        dv = _derivar(denominador, x, lista)
        return (du * denominador - numerador * dv) / denominador ** 2
    u, v = f.as_two_terms()
    lista.append(_passo("Regra do produto", "(uv)'=u'v+uv'", f,
                        r"%s\,(%s)+(%s)\,%s" % (_d(u, x), tex(v), tex(u), _d(v, x)), x,
                        [["u", tex(u)], ["v", tex(v)]], "Os dois fatores dependem da variável."))
    return _derivar(u, x, lista) * v + u * _derivar(v, x, lista)


def _potencia(f, x, lista, tex):
    base, expoente = f.base, f.exp
    if not expoente.has(x):
        local = expoente * base ** (expoente - 1)
        if base == x:
            lista.append(_passo("Regra da potência", "(x^n)'=n\\,x^{n-1}", f, local, x, [["n", tex(expoente)]],
                                "O expoente desce multiplicando e perde uma unidade."))
            return local
        lista.append(_passo("Potência com regra da cadeia", "(u^n)'=n\\,u^{n-1}\\,u'", f,
                            tex(local) + r"\cdot " + _d(base, x), x, [["u", tex(base)], ["n", tex(expoente)]],
                            "A base é outra função, então multiplicamos pela derivada dela."))
        return local * _derivar(base, x, lista)
    if not base.has(x):
        local = f * sp.log(base)
        if expoente == x:
            lista.append(_passo("Derivada da exponencial", r"(a^x)'=a^x\ln a", f, local, x, [["a", tex(base)]],
                                "A base é constante e o expoente é a variável."))
            return local
        lista.append(_passo("Exponencial com regra da cadeia", r"(a^u)'=a^u\ln(a)\,u'", f,
                            tex(local) + r"\cdot " + _d(expoente, x), x, [["a", tex(base)], ["u", tex(expoente)]],
                            "O expoente é outra função, então multiplicamos pela derivada dela."))
        return local * _derivar(expoente, x, lista)
    interno = expoente * sp.log(base)
    lista.append(_passo("Derivação logarítmica", r"(u^v)'=u^v\,(v\ln u)'", f, tex(f) + r"\cdot " + _d(interno, x), x,
                        [["u", tex(base)], ["v", tex(expoente)]],
                        "A variável está na base e no expoente. Escrevemos u^v como e elevado a v ln u, com u positivo."))
    return f * _derivar(interno, x, lista)


def _funcao(f, x, lista, tex):
    u = f.args[0]
    letra = sp.Symbol("u", real=True)
    geral = sp.simplify(f.func(letra).diff(letra)) if f.func is not sp.Abs else sp.sign(letra)
    local = f.func(letra).diff(letra).subs(letra, u) if f.func is not sp.Abs else sp.sign(u)
    nome = tex(f.func(letra))
    if u == x:
        lista.append(_passo("Derivada tabelada", r"\frac{d}{du}\left[%s\right]=%s" % (nome, tex(geral)), f, local, x, [],
                            "É uma derivada conhecida, da tabela."))
        return local
    lista.append(_passo("Regra da cadeia", r"\frac{d}{dx}\left[%s\right]=%s\cdot u'" % (nome, tex(geral)), f,
                        tex(local) + r"\cdot " + _d(u, x), x, [["u", tex(u)]],
                        "Derivamos a função de fora e multiplicamos pela derivada da de dentro."))
    return local * _derivar(u, x, lista)

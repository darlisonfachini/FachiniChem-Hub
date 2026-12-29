"""Resolve g(x) = 0 nos reais, com passos, e diz se a lista de raízes é completa.

O solve do SymPy perde raízes sem avisar e às vezes não termina. Aqui ele não é usado: a equação é desmontada
(produto, polinômio, troca de variável, função inversa) e, se isso não basta, as raízes são procuradas com números.
"""
import math

import mpmath
import sympy as sp

from funcao import calcular, cartao, mpf, numerica, tex
from raiz import RaizImpar

JANELA = 50  # onde se procura quando não há método exato
MAXIMO = 40  # sen(x²) tem centenas de zeros na janela; ficam os mais perto de x = 0
TRIGONOMETRICAS = (sp.sin, sp.cos, sp.tan, sp.cot, sp.sec, sp.csc)
_k = sp.Symbol("k", integer=True)


class SemMetodo(Exception):
    pass


class Raizes:
    """pontos: raízes isoladas, em ordem. familias: pares (base, T), que são base + kT com k inteiro.

    todos: a equação vale para todo x. faixa: None quando não falta nenhuma; um número f quando a busca foi só de −f a f.
    numericas: raízes sem forma exata simples; a tela usa ≈.
    """

    def __init__(self, pontos=(), familias=(), todos=False, faixa=None, cartoes=(), numericas=()):
        self.pontos = ordenar(pontos)
        self.familias = juntar_familias(familias)
        self.todos = todos
        self.faixa = faixa
        self.cartoes = list(cartoes)
        self.numericas = set(numericas)

    def __add__(self, outra):
        return Raizes(self.pontos + outra.pontos, self.familias + outra.familias, self.todos or outra.todos,
                      menor_faixa(self.faixa, outra.faixa), self.cartoes + outra.cartoes, self.numericas | outra.numericas)


def menor_faixa(*faixas):
    return min((faixa for faixa in faixas if faixa is not None), default=None)


def ordenar(pontos):
    unicos = []
    for ponto in sorted((sp.sympify(p) for p in pontos), key=lambda p: float(sp.N(p, 30))):
        if not unicos or abs(sp.N(ponto - unicos[-1], 30)) > 1e-15 * (1 + abs(sp.N(ponto, 20))):
            unicos.append(ponto)
    return unicos


def juntar_familias(familias):
    """0 + 2kπ e π + 2kπ viram kπ."""
    por_periodo = {}
    for base, periodo in familias:
        reduzida = no_primeiro_periodo(base, periodo)
        por_periodo.setdefault(periodo, []).append(reduzida)
    saida = []
    for periodo, bases in por_periodo.items():
        bases = ordenar(bases)
        if len(bases) > 1 and abs(sp.N(bases[-1] - bases[0] - periodo, 30)) < 1e-15:
            bases.pop()
        n = len(bases)
        for divisor in range(n, 0, -1):
            if n % divisor:
                continue
            passo = periodo / divisor
            grupo = n // divisor
            if all(abs(sp.N(bases[(i + grupo) % n] + (periodo if i + grupo >= n else 0) - bases[i] - passo, 30)) < 1e-15
                   for i in range(n)):
                saida += [(base, sp.nsimplify(passo) if passo.is_Rational else passo) for base in bases[:grupo]]
                break
    return saida


def familias_no_dominio(familias, dominio):
    """sen(x)/(1 − cos x): dos zeros kπ do seno, só π + 2kπ está no domínio."""
    for T, _ in dominio.periodicas:
        saida = []
        for base, P in familias:
            razao = sp.nsimplify(sp.simplify(T / P))
            if not razao.is_Rational:
                saida.append((base, P))
                continue
            comum = P * razao.p
            for volta in range(int(razao.p)):
                ponto = sp.simplify(base + volta * P)
                if dominio.na_periodica(ponto, T):
                    saida.append((ponto, comum))
        familias = juntar_familias(saida)
    return familias


def no_primeiro_periodo(base, periodo):
    voltas = math.floor(float(sp.N(base / periodo, 30)) + 1e-12)
    return sp.simplify(base - voltas * periodo)


def tex_familia(base, periodo):
    passo = tex(periodo * _k).replace(r"\pi k", r"k\pi")
    return passo if base == 0 else tex(base) + "+" + passo


def tex_raizes(raizes, x):
    if raizes.todos:
        return r"\text{todo } %s" % tex(x)
    partes = [("%s \\approx %s" if ponto in raizes.numericas else "%s=%s") % (tex(x), tex_numero(ponto, raizes))
              for ponto in raizes.pontos]
    partes += ["%s=%s" % (tex(x), tex_familia(*familia)) for familia in raizes.familias]
    return r"\;\text{ ou }\;".join(partes) if partes else r"\text{nenhuma raiz real}"


def tex_numero(ponto, raizes):
    return "%.8g" % float(ponto) if ponto in raizes.numericas else tex(ponto)


def resolver(g, x):
    """Raizes de g(x) = 0. Não olha o domínio da função de origem: filtre depois com Funcao.no_dominio."""
    try:
        return _resolver(sp.sympify(g), x, 0)
    except (SemMetodo, NotImplementedError, sp.PolynomialError, RecursionError):
        return com_numeros(g, x)


def _resolver(g, x, fundo):
    if fundo > 12:
        raise SemMetodo()
    if not g.has(x):
        return Raizes(todos=sp.simplify(g) == 0)
    dentro = g.args[0] if isinstance(g, RaizImpar) else g.base if g.is_Pow and g.exp.is_Rational and g.exp > 0 else None
    if dentro is not None:
        antes = cartao("Elevar os dois lados", tex(g) + "=0", tex(dentro) + "=0", "Uma raiz ou potência só é zero quando a base é zero.")
        return Raizes(cartoes=[antes]) + _resolver(dentro, x, fundo + 1)
    numerador = sp.fraction(sp.together(g))[0]
    cartoes = []
    if sp.fraction(sp.together(g))[1].has(x):
        cartoes.append(cartao("Igualar o numerador a zero", tex(g) + "=0", tex(numerador) + "=0",
                              "Uma fração é zero quando o numerador é zero e o denominador não é."))
        if not numerador.has(x):
            return Raizes(todos=numerador == 0, cartoes=cartoes)
        g = numerador
    fatores = [fator for fator in sp.Mul.make_args(sp.factor(g)) if fator.has(x)]
    fatores = [fator.base if fator.is_Pow and fator.exp.is_Rational and fator.exp > 0 else fator for fator in fatores]
    if len(fatores) > 1:
        cartoes.append(cartao("Produto igual a zero", tex(g) + "=0",
                              r"\;\text{ ou }\;".join(tex(fator) + "=0" for fator in fatores),
                              "Pomos em fatores. Um produto é zero quando pelo menos um dos fatores é zero."))
        total = Raizes(cartoes=cartoes)
        for fator in fatores:
            total += _resolver(fator, x, fundo + 1)
        return total
    if fatores and fatores[0] != g:
        cartoes.append(cartao("Simplificar a equação", tex(g) + "=0", tex(fatores[0]) + "=0",
                              "Dividimos pela constante que multiplica e tiramos a potência: as raízes são as mesmas."))
        g = fatores[0]
        if g.is_Pow or not g.is_Add:
            return Raizes(cartoes=cartoes) + _resolver_um(g, x, fundo)
    return Raizes(cartoes=cartoes) + _resolver_um(g, x, fundo)


def _resolver_um(g, x, fundo):
    if g.is_polynomial(x):
        return polinomio(g, x)
    return trocar(g, x, fundo)


# Polinômios: a lista é sempre completa.

def polinomio(g, x):
    pol = sp.Poly(g, x)
    if pol.degree() == 1:
        a, b = pol.all_coeffs()
        raiz = sp.simplify(-b / a)
        if g == x:
            return Raizes([raiz])
        return Raizes([raiz], cartoes=[cartao("Equação do 1º grau", tex(g) + "=0", f"{tex(x)}={tex(raiz)}",
                                              f"Isolamos {x}.", r"ax+b=0 \Rightarrow x=-\frac{b}{a}")])
    if pol.degree() == 2:
        return _segundo_grau(g, x, pol)
    pontos, numericas = raizes_do_polinomio(pol)
    achadas = Raizes(pontos, numericas=numericas)
    explicacao = "Este polinômio não se fatora com números racionais. As raízes reais foram contadas e calculadas com números."
    if not numericas:
        explicacao = "Isolamos a potência e calculamos as raízes reais."
    achadas.cartoes = [cartao(f"Polinômio de grau {pol.degree()}", tex(g) + "=0", tex_raizes(achadas, x), explicacao)]
    return achadas


def _segundo_grau(g, x, pol):
    a, b, c = pol.all_coeffs()
    delta = sp.simplify(b ** 2 - 4 * a * c)
    contas = cartao("Calcular o discriminante", tex(g) + "=0", r"\Delta=" + tex(delta),
                    "O sinal de Δ diz quantas raízes reais existem.", r"\Delta=b^2-4ac",
                    [["a", tex(a)], ["b", tex(b)], ["c", tex(c)]])
    if sp.N(delta, 30) < 0:
        contas["explicacao"] = "Δ é negativo, então não há raiz real."
        return Raizes(cartoes=[contas])
    pontos = [sp.simplify((-b + sinal * sp.sqrt(delta)) / (2 * a)) for sinal in (-1, 1)]
    achadas = Raizes(pontos)
    achadas.cartoes = [contas, cartao("Fórmula de Bhaskara", r"\Delta=" + tex(delta), tex_raizes(achadas, x),
                                      "Usamos os dois sinais da raiz." if delta != 0 else "Com Δ = 0, há uma só raiz, dupla.",
                                      r"x=\frac{-b\pm\sqrt{\Delta}}{2a}")]
    return achadas


def raizes_do_polinomio(pol):
    """(raízes reais, as que só têm valor numérico)."""
    x = pol.gen
    if pol.degree() <= 2:
        achadas = polinomio(pol.as_expr(), x)
        return achadas.pontos, set()
    termos = pol.all_coeffs()
    if not any(termos[1:-1]):  # ax^n + c = 0
        n, alvo = pol.degree(), -termos[-1] / termos[0]
        if n % 2:
            return [sp.real_root(alvo, n)], set()
        return ([] if alvo < 0 else sorted({-sp.root(alvo, n), sp.root(alvo, n)}, key=sp.N)), set()
    exatas, numericas = [], set()
    if pol.domain.is_ZZ or pol.domain.is_QQ:
        for fator, _ in pol.factor_list()[1]:
            if fator.degree() <= 2 or not any(fator.all_coeffs()[1:-1]):
                exatas += raizes_do_polinomio(fator)[0]
            else:
                numericas |= {sp.Float(raiz.evalf(35), 30) for raiz in fator.real_roots()}
    else:
        for raiz in pol.nroots(n=35, maxsteps=200):
            if abs(sp.im(raiz)) < 1e-15:
                numericas.add(sp.Float(sp.re(raiz), 30))
    return exatas + list(numericas), numericas


# Troca de variável: g é um polinômio em u(x).

def trocar(g, x, fundo):
    t = sp.Symbol("t", real=True)
    for u, polinomial in _trocas_possiveis(g, x, t):
        pol = sp.Poly(polinomial, t)
        cartoes = []
        if pol.degree() == 0:
            raise SemMetodo()
        if pol.degree() == 1:
            valores, numericas = [sp.simplify(-pol.all_coeffs()[1] / pol.all_coeffs()[0])], set()
            if g != u:
                cartoes.append(cartao("Isolar", tex(g) + "=0", f"{tex(u)}={tex(valores[0])}", "Deixamos sozinha a parte que tem a variável."))
        else:
            dentro = resolver(polinomial, t)
            valores, numericas = dentro.pontos, dentro.numericas
            cartoes.append(cartao("Trocar de variável", tex(g) + "=0", tex(polinomial) + "=0",
                                  "Com a troca, a equação vira um polinômio.", "", [["t", tex(u)]]))
            cartoes += dentro.cartoes
        total = Raizes(cartoes=cartoes, numericas=numericas if u == x else ())
        for valor in valores:
            total += desfazer(u, valor, x, fundo + 1, valor in numericas)
        return total
    raise SemMetodo()


def _trocas_possiveis(g, x, t):
    """Pares (u, g escrita com t no lugar de u) em que não sobra x."""
    exponenciais = [no for no in g.atoms(sp.Pow, sp.exp) if no.exp.has(x) and not no.base.has(x)]
    if exponenciais:
        expoentes = [sp.expand_log(sp.expand(no.exp * sp.log(no.base)), factor=True) for no in exponenciais]
        menor = min(expoentes, key=lambda e: (sp.count_ops(e), abs(sp.N(e.subs(x, 1)))))
        razoes = [sp.simplify(e / menor) for e in expoentes]
        if all(razao.is_Rational for razao in razoes):
            divisor = sp.gcd_list(razoes) if len(razoes) > 1 else sp.Abs(razoes[0])
            u = sp.exp(menor * divisor)
            base = exponenciais[expoentes.index(menor)]
            if divisor == 1:
                u = base
            escrita = g.subs({no: t ** (razao / divisor) for no, razao in zip(exponenciais, razoes)})
            escrita = sp.fraction(sp.together(escrita))[0]
            if not escrita.has(x) and escrita.is_polynomial(t):
                yield u, escrita
    # √u ou ∛u junto de x: x = (tⁿ − b)/a, se u = ax + b
    for no in sorted(g.atoms(sp.Pow, RaizImpar), key=sp.count_ops):
        if isinstance(no, RaizImpar):
            dentro, n = no.args
        elif no.exp.is_Rational and no.exp.q > 1:
            dentro, n = no.base, sp.Integer(no.exp.q)
            no = dentro ** (1 / n)
        else:
            continue
        if not dentro.is_polynomial(x) or sp.degree(dentro, x) != 1:
            continue
        a, b = sp.Poly(dentro, x).all_coeffs()
        positivo = sp.Symbol("t", positive=True)
        escrita = sp.expand(sp.powdenest(g.replace(lambda e: e == no, lambda e: positivo).subs(x, (positivo ** n - b) / a), force=True))
        escrita = sp.fraction(sp.together(escrita))[0].subs(positivo, t)
        if not escrita.has(x) and escrita.is_polynomial(t):
            yield no, escrita
    for u in sorted((no for no in g.atoms(sp.Function, sp.Pow) if no.has(x)), key=lambda no: -sp.count_ops(no)):
        if u.is_Pow and u.exp.is_Integer:
            continue
        escrita = g.subs(u, t)
        if not escrita.has(x) and escrita.is_polynomial(t):
            yield u, escrita


def desfazer(u, valor, x, fundo, numerica_=False):
    """Resolve u(x) = valor, com a função inversa."""
    if u == x:
        return Raizes([valor], numericas=[valor] if numerica_ else ())
    numero = sp.N(valor, 30)
    alvo, motivo = None, ""
    if isinstance(u, TRIGONOMETRICAS):
        return _desfazer_trigonometrica(u, valor, x, numerica_)
    w = u.args[0]
    if isinstance(u, sp.exp) or (u.is_Pow and not u.base.has(x)):
        w = u.exp
        if numero > 0:
            alvo, motivo = [sp.simplify(sp.log(valor) / sp.log(u.base))], "Aplicamos o logaritmo dos dois lados."
        else:
            motivo = "Uma exponencial é sempre positiva, então não há solução."
    elif isinstance(u, sp.log):
        alvo, motivo = [sp.exp(valor)], "Aplicamos a exponencial dos dois lados."
    elif isinstance(u, RaizImpar):
        alvo, motivo = [valor ** u.args[1]], "Elevamos os dois lados ao índice da raiz."
    elif u.is_Pow and u.exp.is_Rational:
        w = u.base
        if numero > 0 or numero == 0 and u.exp > 0:
            alvo, motivo = [valor ** (1 / u.exp)], "Elevamos os dois lados ao índice da raiz."
        else:
            motivo = "Uma raiz de índice par nunca é negativa, então não há solução."
    elif isinstance(u, sp.Abs):
        if numero < 0:
            motivo = "Um módulo nunca é negativo, então não há solução."
        else:
            alvo, motivo = sorted({valor, -valor}, key=sp.N), "O que está dentro do módulo pode ser positivo ou negativo."
    elif type(u) in INVERSAS:
        inversa, aceita = INVERSAS[type(u)]
        if aceita(numero):
            alvo, motivo = inversa(valor), "Aplicamos a função inversa dos dois lados."
        else:
            motivo = "Este valor está fora da imagem da função, então não há solução."
    else:
        raise SemMetodo()
    antes = f"{tex(u)}={tex(valor)}"
    if alvo is None:
        return Raizes(cartoes=[cartao("Sem solução", antes, r"\text{nenhuma raiz real}", motivo)])
    total = Raizes(cartoes=[cartao("Desfazer a função", antes, r"\;\text{ ou }\;".join(f"{tex(w)}={tex(a)}" for a in alvo), motivo)])
    for a in alvo:
        a = sp.sympify(a)
        if w == x:
            total += Raizes([a], numericas=[a] if numerica_ else ())
            continue
        dentro = _resolver(w - a, x, fundo + 1)
        if numerica_:
            dentro.numericas |= set(dentro.pontos)
        total += dentro
    return total


_sempre = lambda numero: True
INVERSAS = {
    sp.asin: (lambda v: [sp.sin(v)], lambda n: abs(n) <= sp.N(sp.pi / 2, 30)),
    sp.acos: (lambda v: [sp.cos(v)], lambda n: 0 <= n <= sp.N(sp.pi, 30)),
    sp.atan: (lambda v: [sp.tan(v)], lambda n: abs(n) < sp.N(sp.pi / 2, 30)),
    sp.sinh: (lambda v: [sp.asinh(v)], _sempre),
    sp.asinh: (lambda v: [sp.sinh(v)], _sempre),
    sp.cosh: (lambda v: sorted({sp.acosh(v), -sp.acosh(v)}, key=sp.N), lambda n: n >= 1),
    sp.acosh: (lambda v: [sp.cosh(v)], lambda n: n >= 0),
    sp.tanh: (lambda v: [sp.atanh(v)], lambda n: abs(n) < 1),
    sp.atanh: (lambda v: [sp.tanh(v)], _sempre),
}


def _desfazer_trigonometrica(u, valor, x, numerica_):
    w = u.args[0]
    if not w.is_polynomial(x) or sp.degree(w, x) != 1 or numerica_:
        raise SemMetodo()
    if isinstance(u, (sp.cot, sp.sec, sp.csc)):
        if valor == 0:
            if isinstance(u, sp.cot):
                return _desfazer_trigonometrica(sp.cos(w), sp.Integer(0), x, False)
            return Raizes(cartoes=[cartao("Sem solução", f"{tex(u)}=0", r"\text{nenhuma raiz real}", "sec e cossec nunca são zero.")])
        trocada = {sp.cot: sp.tan, sp.sec: sp.cos, sp.csc: sp.sin}[type(u)](w)
        return _desfazer_trigonometrica(trocada, sp.radsimp(1 / valor), x, False)
    antes = f"{tex(u)}={tex(valor)}"
    if isinstance(u, sp.tan):
        angulos, volta = [sp.atan(valor)], sp.pi
        motivo = "A tangente se repete a cada π."
    else:
        if abs(sp.N(valor, 30)) > 1:
            return Raizes(cartoes=[cartao("Sem solução", antes, r"\text{nenhuma raiz real}", "O seno e o cosseno ficam entre −1 e 1.")])
        angulos = [sp.asin(valor), sp.pi - sp.asin(valor)] if isinstance(u, sp.sin) else [sp.acos(valor), -sp.acos(valor)]
        volta = 2 * sp.pi
        motivo = "Há dois ângulos em cada volta, e eles se repetem a cada 2π."
    a, b = sp.Poly(w, x).all_coeffs()
    familias = juntar_familias([((angulo - b) / a, volta / sp.Abs(a)) for angulo in angulos])
    achadas = Raizes(familias=familias)
    achadas.cartoes = [cartao("Ângulos da volta", antes, tex_raizes(achadas, x), motivo + " k é qualquer número inteiro.")]
    return achadas


# Busca com números, quando nenhum método serve.

def com_numeros(g, x):
    g = sp.sympify(g)
    T = periodo(g, x)
    if T is not None:
        fim = float(T)
        pontos = [exato(p, g, x, T) for p in varrer(g, x, 0, fim, 4000, ciclo=True)]
        achadas = Raizes(familias=[(p, T) for p in pontos])
        numericas = {base for base, _ in achadas.familias if base.has(sp.Float)}
        achadas.numericas = numericas
        achadas.cartoes = [cartao("Procurar em um período", tex(g) + "=0", tex_raizes(achadas, x),
                                  "A função se repete. Procuramos as raízes em um período, com números, e somamos as voltas.",
                                  "T=" + tex(T))]
        return achadas
    pontos = [exato(p, g, x) for p in varrer(g, x, -JANELA, JANELA, 10000)]
    faixa = JANELA if len(pontos) < MAXIMO else float("%.2g" % (0.99 * max(abs(float(p)) for p in pontos)))
    achadas = Raizes([p for p in pontos if abs(p) <= faixa], faixa=faixa, numericas=[p for p in pontos if p.has(sp.Float)])
    achadas.cartoes = [cartao("Procurar com números", tex(g) + "=0", tex_raizes(achadas, x),
                              f"Não há um método exato simples. Procuramos trocas de sinal entre −{faixa:g} e {faixa:g} e refinamos cada uma. "
                              "Pode haver outras raízes fora dessa faixa.")]
    return achadas


def varrer(g, x, inicio, fim, divisoes, ciclo=False):
    """Zeros com troca de sinal e zeros em que a curva só encosta no eixo. Devolve mpf."""
    rapida = numerica(g, x)
    exata = lambda ponto: calcular(rapida, ponto)
    passo = mpmath.mpf(fim - inicio) / divisoes
    grade = [inicio + passo * (i + mpmath.mpf("0.3719")) for i in range(-1, divisoes + 1)]
    with mpmath.workdps(15):
        valores = [_leve(rapida, ponto) for ponto in grade]
    suspeitos = []  # (posição, como refinar)
    for i in range(len(grade) - 1):
        y1, y2 = valores[i], valores[i + 1]
        if y1 is None or y2 is None:
            if (y1 is None) != (y2 is None):
                suspeitos.append((grade[i], lambda i=i: _zero_na_borda(exata, grade[i], valores[i], grade[i + 1])))
        elif y1 * y2 < 0:
            suspeitos.append((grade[i], lambda i=i: _bisseccao(exata, grade[i], grade[i + 1])))
        elif 0 < i and valores[i - 1] is not None and valores[i - 1] * y1 > 0 and abs(y1) <= abs(valores[i - 1]) and abs(y1) <= abs(y2):
            suspeitos.append((grade[i], lambda i=i: _minimo(exata, grade[i - 1], grade[i + 1])))
    achados = []
    for _, refinar in sorted(suspeitos, key=lambda par: abs(par[0]))[:5 * MAXIMO]:
        ponto = refinar()
        if ponto is not None and (inicio - 1e-12 <= ponto < fim - 1e-12 if ciclo else inicio <= ponto <= fim):
            achados.append(ponto)
        if len(achados) >= MAXIMO:
            break
    return achados


def _leve(funcao, ponto):
    try:
        numero = funcao(ponto)
        if isinstance(numero, mpmath.mpc):
            return numero.real if abs(numero.imag) <= 1e-12 * abs(numero.real) else None
        return numero if mpmath.isfinite(numero) else None
    except (ValueError, ZeroDivisionError, OverflowError, TypeError):
        return None


def _bisseccao(f, a, b):
    with mpmath.workdps(40):
        a, b = mpmath.mpf(a), mpmath.mpf(b)
        sinal, inicial = f(a), max(abs(f(a) or 1), abs(f(b) or 1))
        if sinal is None:
            return None
        for _ in range(120):
            meio = (a + b) / 2
            y = f(meio)
            if y is None:
                return None
            if y == 0:
                return meio
            a, b = (meio, b) if y * sinal > 0 else (a, meio)
        y = f((a + b) / 2)
        return (a + b) / 2 if y is not None and abs(y) < 1e-9 * (1 + inicial) else None  # troca de sinal em um polo não é zero


def _minimo(f, a, b):
    """Raiz em que a curva encosta no eixo: o menor |f| precisa ser zero."""
    with mpmath.workdps(40):
        a, b = mpmath.mpf(a), mpmath.mpf(b)
        altura = max(abs(f(a) or 0), abs(f(b) or 0))
        razao = (mpmath.sqrt(5) - 1) / 2
        for _ in range(100):
            c, d = b - razao * (b - a), a + razao * (b - a)
            yc, yd = f(c), f(d)
            if yc is None or yd is None:
                return None
            a, b = (a, d) if abs(yc) < abs(yd) else (c, b)
        y = f((a + b) / 2)
        return (a + b) / 2 if y is not None and abs(y) < 1e-24 * (1 + altura) else None


def _zero_na_borda(f, x1, y1, x2):
    """√x é zero na ponta do domínio, sem trocar de sinal."""
    with mpmath.workdps(40):
        fora, dentro = (mpmath.mpf(x1), mpmath.mpf(x2)) if y1 is None else (mpmath.mpf(x2), mpmath.mpf(x1))
        for _ in range(130):
            meio = (fora + dentro) / 2
            fora, dentro = (meio, dentro) if f(meio) is None else (fora, meio)
        y = f(dentro)
        return dentro if y is not None and abs(y) < 1e-9 else None


def exato(ponto, g, x, T=None):
    """Troca 1,5000 por 3/2 e 0,7853 por π/4, só se a substituição der zero de verdade."""
    with mpmath.workdps(40):
        if abs(ponto) < mpmath.mpf("1e-25"):
            return sp.Integer(0)
        for fator in (sp.Integer(1), sp.pi):
            razao = mpmath.mpf(ponto) / mpf(fator)
            for q in range(1, 61):
                p = int(mpmath.nint(razao * q))
                if abs(razao - mpmath.mpf(p) / q) < mpmath.mpf("1e-18"):
                    candidata = sp.Rational(p, q) * fator
                    valor = calcular(numerica(g, x), candidata)
                    if valor is not None and abs(valor) < mpmath.mpf("1e-25"):
                        return candidata
                    break
    return sp.Float(ponto, 30)


def periodo(g, x):
    """Menor período de uma função só de senos, cossenos e afins com ângulos ax + b, ou None."""
    partes = [no for no in g.atoms(*TRIGONOMETRICAS) if no.has(x)]
    if not partes:
        return None
    marcas = {no: sp.Dummy() for no in partes}
    if g.xreplace(marcas).has(x):
        return None
    coeficientes = []
    for no in partes:
        if not no.args[0].is_polynomial(x) or sp.degree(no.args[0], x) != 1:
            return None
        coeficientes.append(sp.Abs(sp.Poly(no.args[0], x).all_coeffs()[0]))
    razoes = [sp.simplify(a / coeficientes[0]) for a in coeficientes]
    if not all(razao.is_Rational for razao in razoes):
        return None
    T = 2 * sp.pi / (coeficientes[0] * sp.gcd_list(razoes) if len(razoes) > 1 else coeficientes[0])
    funcao = numerica(g, x)
    for divisor in (6, 4, 3, 2):
        if _repete(funcao, T / divisor):
            return T / divisor
    return T


def _repete(funcao, T):
    usados = 0
    for ponto in ("0.137", "0.911", "1.733", "2.619", "3.407", "4.273", "5.581"):
        um = calcular(funcao, mpmath.mpf(ponto))
        outro = calcular(funcao, mpmath.mpf(ponto) + mpf(T))
        if (um is None) != (outro is None):
            return False
        if um is not None:
            if abs(um - outro) > 1e-15 * (1 + abs(um)):
                return False
            usados += 1
    return usados >= 2

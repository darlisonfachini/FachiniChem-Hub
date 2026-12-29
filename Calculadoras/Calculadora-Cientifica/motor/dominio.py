"""Domínio: resolve cada condição e junta. O resultado tem uma parte comum e partes que se repetem (seno, tangente...)."""
import itertools

import mpmath
import sympy as sp

import equacao
from funcao import Condicao, calcular, cartao, condicoes_da, numerica, tex

SINAIS = {"!=": r"\neq", ">=": r"\geq", ">": ">"}


class Dominio:
    """conjunto: conjunto do SymPy na reta. periodicas: lista de (T, conjunto dentro de [0, T)), que se repete.

    Um ponto está no domínio quando está no conjunto e em todas as periódicas.
    faixa: None, ou o número f quando alguma condição só foi resolvida com números, de −f a f. A tela precisa dizer isso.
    """

    def __init__(self, conjunto=sp.S.Reals, periodicas=(), faixa=None, numericas=()):
        self.conjunto = sp.S.Reals if conjunto == sp.Interval(-sp.oo, sp.oo) else conjunto
        self.periodicas = [(T, parte) for T, parte in periodicas if parte != sp.Interval.Ropen(0, T)]
        self.faixa = faixa
        self.numericas = set(numericas)

    @property
    def vazio(self):
        return self.conjunto is sp.S.EmptySet or any(parte is sp.S.EmptySet for _, parte in self.periodicas)

    def na_periodica(self, ponto, periodo):
        """Se o ponto atende à condição que se repete com este período."""
        return all(_contem(parte, equacao.no_primeiro_periodo(ponto, T)) for T, parte in self.periodicas if T == periodo)

    def pontos_de_borda(self):
        """Pontos onde o domínio começa, acaba ou tem um furo, sem os que se repetem."""
        return equacao.ordenar(p for p in bordas(self.conjunto) if p.is_finite)

    def bordas_periodicas(self):
        """Pares (base, T)."""
        familias = []
        for T, parte in self.periodicas:
            familias += [(p, T) for p in bordas(sp.Union(sp.Interval.Ropen(0, T) - parte, sp.FiniteSet(*bordas(parte))))
                         if self._e_borda(p, T, parte)]
        return equacao.juntar_familias(familias)

    @staticmethod
    def _e_borda(ponto, T, parte):
        """0 e T só são bordas se o domínio muda ali, e não porque o período foi cortado ali."""
        if ponto not in (0, T):
            return True
        inicio = _intervalos(parte)
        return not (inicio and 0 in parte and inicio[0].start == 0 and inicio[-1].end == T and inicio[0] is not None
                    and inicio[0].measure > 0 and inicio[-1].measure > 0)

    def vai_ao_infinito(self, sinal):
        return self.conjunto.sup is sp.oo if sinal > 0 else self.conjunto.inf is -sp.oo


def _intervalos(conjunto):
    if conjunto is sp.S.EmptySet:
        return []
    partes = conjunto.args if isinstance(conjunto, sp.Union) else [conjunto]
    saida = []
    for parte in partes:
        if isinstance(parte, sp.FiniteSet):
            saida += [_Ponto(p) for p in parte]
        elif parte is sp.S.Reals:
            saida.append(sp.Interval(-sp.oo, sp.oo))
        else:
            saida.append(parte)
    return sorted(saida, key=lambda i: (float(sp.N(i.start)), float(sp.N(i.end))))


class _Ponto:
    """Intervalo de um ponto só: [a, a]."""
    left_open = right_open = False
    measure = 0

    def __init__(self, ponto):
        self.start = self.end = ponto


def bordas(conjunto):
    return [p for intervalo in _intervalos(conjunto) for p in (intervalo.start, intervalo.end)]


def achar(funcao):
    """(Dominio, grupos de cartões) de uma Funcao."""
    if not funcao.condicoes:
        cartoes = [cartao("Procurar restrições", funcao.escrita, r"D=\mathbb{R}",
                          "Não há denominador, raiz de índice par nem logaritmo com a variável. Todo número real serve.")]
        return Dominio(), [["Condições", cartoes]]
    grupos, partes = [], []
    for condicao in funcao.condicoes:
        parte, cartoes = resolver_condicao(condicao, funcao.x)
        partes.append((condicao, parte))
        titulo = f"{tex(condicao.expressao)} {SINAIS[condicao.sinal]} 0"
        grupos.append([titulo, [cartao("Condição de existência", funcao.escrita, titulo, condicao.motivo), *cartoes]])
    total = juntar([parte for _, parte in partes])
    if len(partes) > 1:
        antes = r"\;\text{ e }\;".join(em_palavras(parte, funcao.x) for _, parte in partes)
        grupos.append(["Juntar", [cartao("Interseção", antes, "D=" + escrever(total, funcao.x), "O domínio tem os números que atendem a todas as condições ao mesmo tempo.")]])
    return total, grupos


def resolver_condicao(condicao, x):
    """(Dominio, cartões) de uma condição só, sem as condições que há dentro dela: essas já estão na lista da função."""
    g = condicao.expressao
    raizes = equacao.resolver(g, x)
    raizes.pontos = [p for p in raizes.pontos if _e_zero(g, x, p)]
    T = equacao.periodo(g, x)
    if condicao.sinal == "!=":
        if raizes.todos:
            return Dominio(sp.S.EmptySet), raizes.cartoes
        periodicas = [(P, sp.Interval.Ropen(0, P) - sp.FiniteSet(base)) for base, P in raizes.familias]
        parte = Dominio(sp.S.Reals - sp.FiniteSet(*raizes.pontos) if raizes.pontos else sp.S.Reals,
                        juntar_periodicas(periodicas), raizes.faixa, raizes.numericas)
        return parte, [*raizes.cartoes, _final(condicao, parte, x, "Tiramos do domínio os números que zeram esta parte.")]
    de_dentro = juntar([resolver_condicao(c, x)[0] for c in condicoes_da(condicao.arvore, condicao.trocas)]) if condicao.arvore else Dominio()
    if T is not None:
        pontos = [base for base, P in raizes.familias for base in _repetir(base, P, T)]
        for base, P in de_dentro.bordas_periodicas():
            pontos += _repetir(base, P, T)
        parte = _por_sinais(condicao, x, [p for p in equacao.ordenar(pontos) if 0 <= sp.N(p, 30) < sp.N(T, 30)], sp.Integer(0), T)
        achado = Dominio(sp.S.Reals, [(T, parte)], equacao.menor_faixa(raizes.faixa, de_dentro.faixa), raizes.numericas)
    else:
        if raizes.familias or de_dentro.periodicas:  # x·sen x ≥ 0: os trechos não se repetem
            raizes = equacao.com_numeros(g, x)
            de_dentro.conjunto = intersecao(de_dentro.conjunto, _bordas_na_faixa(de_dentro, raizes.faixa))
        pontos = equacao.ordenar(raizes.pontos + de_dentro.pontos_de_borda())
        parte = _por_sinais(condicao, x, pontos, -sp.oo, sp.oo)
        achado = Dominio(parte, (), equacao.menor_faixa(raizes.faixa, de_dentro.faixa), raizes.numericas | de_dentro.numericas)
    explicacao = "Entre dois pontos marcados o sinal não muda. Testamos um número em cada trecho."
    if not raizes.pontos and not raizes.familias:
        explicacao = "Esta parte nunca é zero, então o sinal não muda. Basta testar um número."
    return achado, [*raizes.cartoes, _final(condicao, achado, x, explicacao)]


def _bordas_na_faixa(dominio, faixa):
    """As bordas que se repetem, listadas uma a uma dentro da faixa."""
    pontos = []
    for base, T in dominio.bordas_periodicas():
        voltas = int(faixa / float(T)) + 1
        pontos += [base + k * T for k in range(-voltas, voltas + 1) if abs(float(base + k * T)) <= faixa]
    return sp.S.Reals - sp.FiniteSet(*pontos) if pontos else sp.S.Reals


def _e_zero(g, x, ponto):
    """Tira a raiz que cai fora do domínio de g, como x = 0 em x·ln x."""
    numero = calcular(numerica(g, x), ponto)
    return numero is not None and abs(numero) < mpmath.mpf("1e-15")


def _final(condicao, parte, x, explicacao):
    return cartao("Resolver a condição", f"{tex(condicao.expressao)} {SINAIS[condicao.sinal]} 0", em_palavras(parte, x), explicacao)


def _repetir(base, P, T):
    voltas = int(sp.nsimplify(T / P)) if (T / P).is_Rational else 0
    return [sp.simplify(base + i * P) for i in range(max(voltas, 1))]


def _por_sinais(condicao, x, pontos, inicio, fim):
    funcao = numerica(condicao.expressao, x)
    marcos = [p for p in pontos if p != inicio]
    if fim is not sp.oo:
        marcos.insert(0, inicio)
        limites = [*marcos, fim]
    else:
        limites = [inicio, *marcos, fim]
    abertos = [condicao.vale(calcular(funcao, no_meio(a, b))) for a, b in zip(limites, limites[1:])]
    return unir(limites, abertos, {p for p in marcos if condicao.vale(calcular(funcao, p))})


def unir(limites, abertos, aceitos):
    """União dos trechos ]limites[i], limites[i+1][ marcados e dos pontos aceitos. O Union do SymPy leva segundos com 60 trechos."""
    partes = []
    atual = None  # [início, fim, aberto à esquerda, aberto à direita]
    for i, limite in enumerate(limites):
        if limite in aceitos:
            if atual is None:
                atual = [limite, limite, False, False]
            atual[1], atual[3] = limite, False
        elif atual is not None:
            partes.append(atual)
            atual = None
        if i < len(abertos) and abertos[i]:
            atual = atual or [limite, limite, True, True]
            atual[1], atual[3] = limites[i + 1], True
        elif atual is not None:
            partes.append(atual)
            atual = None
    if atual is not None:
        partes.append(atual)
    prontos = [sp.FiniteSet(a) if a == b else sp.Interval(a, b, esquerda, direita) for a, b, esquerda, direita in partes]
    if not prontos:
        return sp.S.EmptySet
    return prontos[0] if len(prontos) == 1 else sp.Union(*prontos, evaluate=False)


def no_meio(a, b):
    """Um número qualquer entre a e b, que podem ser infinitos. Não é redondo, para não cair em um caso especial."""
    if a is -sp.oo and b is sp.oo:
        return sp.Rational(137, 1000)
    if a is -sp.oo:
        return b - sp.Rational(1137, 1000)
    if b is sp.oo:
        return a + sp.Rational(1137, 1000)
    return a + (b - a) * sp.Rational(487, 1000)


def juntar(partes):
    conjunto = sp.S.Reals
    for parte in partes:
        conjunto = intersecao(conjunto, parte.conjunto)
    return Dominio(conjunto, juntar_periodicas([p for parte in partes for p in parte.periodicas]),
                   equacao.menor_faixa(*[parte.faixa for parte in partes]), set().union(*[parte.numericas for parte in partes]))


def intersecao(a, b):
    """Ordena os extremos com números. A interseção do SymPy pode ficar sem resposta com raízes e logaritmos."""
    if a is sp.S.Reals:
        return b
    if b is sp.S.Reals:
        return a
    marcos = equacao.ordenar(p for p in bordas(a) + bordas(b) if p.is_finite)
    dentro = lambda p: _contem(a, p) and _contem(b, p)
    limites = [-sp.oo, *marcos, sp.oo]
    return unir(limites, [dentro(no_meio(p, q)) for p, q in zip(limites, limites[1:])], {p for p in marcos if dentro(p)})


def _contem(conjunto, ponto):
    p = sp.N(ponto, 30)
    for intervalo in _intervalos(conjunto):
        a, b = sp.N(intervalo.start, 30), sp.N(intervalo.end, 30)
        perto_a = a.is_finite and abs(p - a) < 1e-18 * (1 + abs(a))
        perto_b = b.is_finite and abs(p - b) < 1e-18 * (1 + abs(b))
        if perto_a and not intervalo.left_open or perto_b and not intervalo.right_open:
            return True
        if not perto_a and not perto_b and a < p < b:
            return True
    return False


def juntar_periodicas(periodicas):
    """Leva ao mesmo período as que combinam, para a interseção ser feita uma vez só."""
    grupos = []
    for T, parte in periodicas:
        for grupo in grupos:
            razao = sp.nsimplify(sp.simplify(T / grupo[0]))
            if razao.is_Rational:
                comum = grupo[0] * razao.p
                grupo[1] = intersecao(_estender(grupo[0], grupo[1], comum), _estender(T, parte, comum))
                grupo[0] = comum
                break
        else:
            grupos.append([T, parte])
    return [_menor_periodo(T, parte) for T, parte in grupos]


def _estender(T, parte, comum):
    copias = []
    for volta in range(int(sp.nsimplify(comum / T))):
        for i in _intervalos(parte):
            a, b = i.start + volta * T, i.end + volta * T
            copias.append(sp.FiniteSet(a) if i.measure == 0 else sp.Interval(a, b, i.left_open, i.right_open))
    return sp.Union(*copias) if copias else sp.S.EmptySet


def _menor_periodo(T, parte):
    """[0, 2π) sem 0 e π é o mesmo que [0, π) sem 0."""
    for divisor in (12, 8, 6, 4, 3, 2):
        curto = T / divisor
        inicio = intersecao(parte, sp.Interval.Ropen(0, curto))
        volta = _estender(curto, inicio, T)
        if len(_intervalos(volta)) == len(_intervalos(parte)) and all(
                abs(sp.N(p - q, 30)) < 1e-15 for p, q in zip(bordas(volta), bordas(parte))):
            return curto, inicio
    return T, parte


# Escrita

def escrever(dominio, x):
    """O domínio em LaTeX: intervalos quando não há parte periódica, ou {x ∈ R | condições}."""
    if dominio.vazio:
        return r"\varnothing"
    if not dominio.periodicas:
        return intervalos_em_tex(dominio.conjunto, dominio.numericas)
    return r"\left\{%s\in\mathbb{R} \mid %s\right\}" % (tex(x), em_palavras(dominio, x))


def intervalos_em_tex(conjunto, numericas=()):
    if conjunto is sp.S.Reals:
        return r"\mathbb{R}"
    partes = _intervalos(conjunto)
    furos = [p for p in bordas(conjunto) if p.is_finite]
    if len(partes) > 1 and partes[0].start is -sp.oo and partes[-1].end is sp.oo and all(i.left_open and i.right_open for i in partes) \
            and all(a.end == b.start for a, b in itertools.pairwise(partes)):
        return r"\mathbb{R}\setminus\left\{%s\right\}" % ";\\ ".join(_ponto(p, numericas) for p in equacao.ordenar(furos))
    escritos = []
    for i in partes:
        if i.measure == 0:
            escritos.append(r"\left\{%s\right\}" % _ponto(i.start, numericas))
        else:
            escritos.append(r"\left%s%s;\ %s\right%s" % ("(" if i.left_open else "[", _ponto(i.start, numericas),
                                                         _ponto(i.end, numericas), ")" if i.right_open else "]"))
    return r"\cup ".join(escritos)


def _ponto(ponto, numericas):
    return r"\approx %.8g" % float(ponto) if ponto in numericas or ponto.has(sp.Float) else tex(ponto)


def em_palavras(dominio, x):
    """Desigualdades: x ≠ 1, 0 < x ≤ 3, x ≠ π/2 + kπ."""
    if dominio.vazio:
        return r"\text{nenhum número real}"
    escritos = []
    if dominio.conjunto is not sp.S.Reals:
        escritos.append(_desigualdades(dominio.conjunto, x, dominio.numericas))
    for T, parte in dominio.periodicas:
        escritos.append(_desigualdades_periodicas(T, parte, x))
    return r"\;\text{ e }\;".join(escritos) if escritos else r"%s\in\mathbb{R}" % tex(x)


def _desigualdades(conjunto, x, numericas):
    partes = _intervalos(conjunto)
    if len(partes) > 1 and partes[0].start is -sp.oo and partes[-1].end is sp.oo and all(a.end == b.start for a, b in itertools.pairwise(partes)):
        return r"\;\text{ e }\;".join(r"%s\neq %s" % (tex(x), _ponto(a.end, numericas)) for a in partes[:-1])
    escritos = []
    for i in partes:
        if i.measure == 0:
            escritos.append(f"{tex(x)}={_ponto(i.start, numericas)}")
            continue
        texto = tex(x)
        if i.start.is_finite and i.end.is_finite:
            texto = _ponto(i.start, numericas) + ("<" if i.left_open else r"\leq ") + texto
        elif i.start.is_finite:
            texto += (">" if i.left_open else r"\geq ") + _ponto(i.start, numericas)
        if i.end.is_finite:
            texto += ("<" if i.right_open else r"\leq ") + _ponto(i.end, numericas)
        escritos.append(texto)
    return r"\;\text{ ou }\;".join(escritos)


def _desigualdades_periodicas(T, parte, x):
    fora = [p for p in bordas(sp.Interval.Ropen(0, T) - parte)] if parte is not sp.S.EmptySet else []
    tirados = sp.Interval.Ropen(0, T) - parte
    if isinstance(tirados, sp.FiniteSet):
        return r"\;\text{ e }\;".join(r"%s\neq %s" % (tex(x), equacao.tex_familia(p, T)) for p in equacao.ordenar(fora))
    trechos = _intervalos(parte)
    # O trecho cortado pelo começo do período é um só: cos x ≥ 0 vai de −π/2 a π/2.
    if len(trechos) > 1 and trechos[0].start == 0 and not trechos[0].left_open and trechos[-1].end == T:
        ultimo = trechos.pop()
        primeiro = trechos.pop(0)
        trechos.insert(0, sp.Interval(ultimo.start - T, primeiro.end, ultimo.left_open, primeiro.right_open))
    escritos = []
    for i in trechos:
        if i.measure == 0:
            escritos.append(f"{tex(x)}={equacao.tex_familia(i.start, T)}")
        else:
            escritos.append(equacao.tex_familia(i.start, T) + ("<" if i.left_open else r"\leq ") + tex(x)
                            + ("<" if i.right_open else r"\leq ") + equacao.tex_familia(i.end, T))
    return r"\;\text{ ou }\;".join(escritos)

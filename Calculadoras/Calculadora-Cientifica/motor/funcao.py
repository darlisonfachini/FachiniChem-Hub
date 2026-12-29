"""A função digitada, com as condições de existência tiradas da árvore, antes de qualquer simplificação.

O SymPy troca (x−1)²/(x−1) por x−1 e √x·√x por x assim que lê. Por isso o domínio nunca sai da expressão pronta.
Use sempre Funcao.valor para calcular um ponto: ela devolve None fora do domínio.
"""
import re

import mpmath
import sympy as sp

import leitura
from raiz import MODULOS

PRECISAO = 30


def tex(expressao):
    return sp.latex(sp.sympify(expressao), ln_notation=True)


def quase_zero():
    """O resto do arredondamento, conforme a precisão em vigor: 1e−20 com 30 algarismos."""
    return mpmath.mpf(10) ** (-2 * max(PRECISAO, mpmath.mp.dps) // 3)


def cartao(regra, antes, depois, explicacao, formula="", escolhas=None):
    """Um passo pronto para a tela. antes e depois podem ser LaTeX ou expressão."""
    antes, depois = (lado if isinstance(lado, str) else tex(lado) for lado in (antes, depois))
    return {"regra": regra, "antes": antes, "depois": depois, "explicacao": explicacao,
            "formula": formula, "escolhas": escolhas or []}


class Condicao:
    """expressao sinal 0, com sinal em "!=", ">=" e ">". motivo explica de onde ela veio."""

    def __init__(self, expressao, sinal, motivo, arvore=None, trocas=None):
        self.expressao = sp.sympify(expressao)
        self.sinal = sinal
        self.motivo = motivo
        self.arvore = arvore  # de onde saiu a expressão: serve para achar as condições que há dentro dela
        self.trocas = trocas or {}

    def vale(self, numero):
        """numero já é o valor da expressão, ou None fora do domínio dela."""
        if numero is None:
            return False
        if abs(numero) <= quase_zero():
            return self.sinal == ">="
        return self.sinal == "!=" or numero > 0


class Funcao:
    def __init__(self, expressao, variavel, condicoes=()):
        self.expressao = sp.sympify(expressao)
        self.x = variavel
        self.escrita = tex(self.expressao)  # ler_funcao troca pela forma sem simplificar
        self.condicoes = list(condicoes)
        self._numerica = numerica(self.expressao, variavel)
        self._testes = [(condicao, numerica(condicao.expressao, variavel)) for condicao in self.condicoes]

    def no_dominio(self, ponto):
        return all(condicao.vale(calcular(funcao, ponto)) for condicao, funcao in self._testes)

    def valor(self, ponto):
        return calcular(self._numerica, ponto) if self.no_dominio(ponto) else None


def numerica(expressao, variavel):
    return sp.lambdify(variavel, expressao, MODULOS)


def mpf(numero):
    """Número do SymPy para mpmath, na precisão em vigor."""
    return mpmath.mpf(sp.Float(sp.N(numero, mpmath.mp.dps + 5), mpmath.mp.dps + 5)._mpf_)


def calcular(funcao, ponto):
    """Número real (mpf) ou None. Usa a precisão que estiver em vigor, com pelo menos 30 algarismos."""
    with mpmath.workdps(max(PRECISAO, mpmath.mp.dps)):
        try:
            if isinstance(ponto, sp.Basic):
                ponto = mpf(ponto)
            numero = mpmath.mpmathify(funcao(mpmath.mpf(ponto)))
        except (ValueError, ZeroDivisionError, OverflowError, TypeError, AttributeError, mpmath.libmp.NoConvergence):
            return None
        if isinstance(numero, mpmath.mpc):
            if abs(numero.imag) > quase_zero() * abs(numero):
                return None
            numero = numero.real
        return numero if mpmath.isfinite(numero) else None


def ler_funcao(arvore, variavel=None, valores=None):
    """Funcao lida da árvore. As letras que não são a variável precisam de um número em valores."""
    arvore = tirar_nome(arvore)
    expressao = leitura.ler(arvore)
    if expressao.has(sp.zoo, sp.nan, sp.oo, -sp.oo):
        raise leitura.ErroDeLeitura("Esta função não existe para nenhum número. Confira divisões e infinitos.")
    letras = letras_de(arvore)
    x = escolher_variavel(letras, variavel)
    faltam = [letra for letra in letras if letra != x and str(letra) not in (valores or {})]
    if faltam:
        raise leitura.ErroDeLeitura("Dê um número para " + ", ".join(map(str, faltam)) + ".")
    trocas = {letra: sp.Rational(str(valores[str(letra)])) for letra in letras if letra != x}
    expressao = expressao.subs(trocas)
    if expressao.has(sp.zoo, sp.nan):
        raise leitura.ErroDeLeitura("Com estes valores das letras, a função não existe. Troque um deles.")
    funcao = Funcao(expressao, x, condicoes_da(arvore, trocas))
    funcao.escrita = como_digitada(arvore) or funcao.escrita
    return funcao


def como_digitada(arvore):
    """x/x, e não 1. É escrita pelo SymPy, e não copiada do campo, porque texto digitado não pode ir para formula.js."""
    try:
        with sp.evaluate(False):
            return sp.latex(leitura.ler(arvore), ln_notation=True, order="none")
    except Exception:  # sem isso, os cartões mostram a forma simplificada
        return ""


def arrumar(arvore):
    """A(x+1) é A vezes (x+1), e [x+1] são parênteses. O leitor entende aplicação de função e lista."""
    if not isinstance(arvore, list) or not arvore:
        return arvore
    nome, partes = arvore[0], [arrumar(parte) for parte in arvore[1:]]
    if isinstance(nome, str) and nome != "D" and re.fullmatch(r"[A-Z](_\w+)?", nome) and partes:
        return ["Multiply", nome, *partes]
    if nome == "List" and len(partes) == 1:
        return ["Delimiter", *partes]
    return [nome, *partes]


def tirar_nome(arvore):
    """f(x) = ... e y = ... valem só pelo lado direito. Também arruma a leitura das letras maiúsculas."""
    arvore = arrumar(arvore)
    if isinstance(arvore, list) and arvore[0] == "Equal" and len(arvore) == 3:
        nome = arvore[1]
        chamada = isinstance(nome, list) and nome[0] in ("InvisibleOperator", "Multiply", "f", "g", "h")
        if nome == "y" or (chamada and any(parte in leitura.NOMES_DE_FUNCAO for parte in nome if isinstance(parte, str))):
            return arvore[2]
        raise leitura.ErroDeLeitura("Escreva a função como f(x) = …, y = … ou só a expressão.")
    return arvore


def letras_de(arvore):
    """Da árvore, porque x/x já perdeu o x na expressão."""
    achadas = set()

    def andar(no):
        if isinstance(no, list):
            for parte in no[1:]:
                andar(parte)
        elif isinstance(no, str) and no not in leitura.CONSTANTES:
            try:
                achadas.update(leitura.ler(no).free_symbols)
            except leitura.ErroDeLeitura:
                pass

    andar(arvore)
    return sorted(achadas, key=str)


def escolher_variavel(letras, pedida=None):
    if pedida:
        return leitura.simbolo(pedida)
    for nome in ("x", "t", "z", "r", "theta", "T", "S"):
        if leitura.simbolo(nome) in letras:
            return leitura.simbolo(nome)
    return letras[0] if letras else leitura.simbolo("x")


def condicoes_da(arvore, trocas=None):
    """Percorre a árvore e junta o que cada operação exige. Condições sem a variável viram recusa."""
    trocas = trocas or {}
    achadas = []

    def exigir(expressao, sinal, motivo, origem):
        expressao = sp.sympify(expressao).subs(trocas)
        if not expressao.free_symbols:
            numero = calcular(lambda _: sp.N(expressao, 40)._to_mpmath(40), 0) if expressao.is_number else None
            if expressao.has(sp.zoo, sp.nan) or not Condicao(expressao, sinal, motivo).vale(numero):
                raise leitura.ErroDeLeitura("Esta função não existe para nenhum número: " + motivo[0].lower() + motivo[1:])
            return
        expressao, sinal = _sem_potencias(expressao, sinal)
        if sinal == "!=" and expressao.is_number:
            return
        nova = Condicao(expressao, sinal, motivo, origem, trocas)
        if not any(c.expressao == nova.expressao and c.sinal == nova.sinal for c in achadas):
            achadas.append(nova)

    def andar(no):
        if not isinstance(no, list):
            return
        nome, partes = no[0], no[1:]
        for parte in partes:
            andar(parte)
        if nome in ("Divide", "Rational"):
            exigir(leitura.ler(partes[1]), "!=", "O denominador não pode ser zero.", partes[1])
        elif nome in ("Sqrt", "Root"):
            indice = leitura.ler(partes[1]) if len(partes) > 1 else sp.Integer(2)
            if indice % 2 == 0:
                exigir(leitura.ler(partes[0]), ">=", "O radicando de uma raiz de índice par não pode ser negativo.", partes[0])
        elif nome == "Power":
            _da_potencia(partes, exigir)
        elif nome in ("Ln", "Log", "Lb"):
            exigir(leitura.ler(partes[0]), ">", "O logaritmando precisa ser positivo.", partes[0])
            if len(partes) > 1:
                exigir(leitura.ler(partes[1]), ">", "A base do logaritmo precisa ser positiva.", partes[1])
                exigir(leitura.ler(partes[1]) - 1, "!=", "A base do logaritmo não pode ser 1.", partes[1])
        elif nome in DAS_FUNCOES:
            u = leitura.ler(partes[0])
            for expressao, sinal, motivo in DAS_FUNCOES[nome](u):
                exigir(expressao, sinal, motivo, partes[0])

    andar(arvore)
    return achadas


def _sem_potencias(expressao, sinal):
    """r¹² ≠ 0 é o mesmo que r ≠ 0. Com a potência, r = 0,001 daria 10⁻³⁶ e passaria por zero."""
    if sinal == ">":
        base, expoente = expressao.as_base_exp()
        if base.is_real and expoente.is_Integer and expoente > 0:
            return (base, ">") if expoente % 2 else _sem_potencias(base, "!=")
    if sinal != "!=":
        return expressao, sinal
    fatores = []
    for fator in sp.Mul.make_args(sp.factor_terms(expressao)):
        base, expoente = fator.as_base_exp()
        fator = base if expoente.is_Rational and expoente > 0 else fator
        if not (fator.is_positive or fator.is_negative or fator in fatores):
            fatores.append(fator)
    return sp.Mul(*fatores), sinal


def _da_potencia(partes, exigir):
    base, expoente = leitura.ler(partes[0]), leitura.ler(partes[1])
    if expoente.is_Rational:
        if expoente.q % 2 == 0:
            exigir(base, ">=", "O radicando de uma raiz de índice par não pode ser negativo.", partes[0])
        if expoente < 0:
            exigir(base, "!=", "Com expoente negativo, a base vai para o denominador e não pode ser zero.", partes[0])
    elif not (base.is_number and base.is_positive):
        exigir(base, ">", "Com expoente variável ou irracional, a base precisa ser positiva.", partes[0])


def _entre(u):
    return [(u + 1, ">=", "O argumento precisa ser maior ou igual a −1."),
            (1 - u, ">=", "O argumento precisa ser menor ou igual a 1.")]


def _cosseno(u):
    return [(sp.cos(u), "!=", "tg e sec têm o cosseno no denominador, e ele não pode ser zero.")]


def _seno(u):
    return [(sp.sin(u), "!=", "cotg e cossec têm o seno no denominador, e ele não pode ser zero.")]


def _fora(u):
    return [(u ** 2 - 1, ">=", "O argumento precisa ser menor ou igual a −1, ou maior ou igual a 1.")]


DAS_FUNCOES = {
    "Tan": _cosseno, "Sec": _cosseno, "Cot": _seno, "Csc": _seno,
    "Arcsin": _entre, "Arccos": _entre, "Arcsec": _fora, "Arccsc": _fora,
    "Arcosh": lambda u: [(u - 1, ">=", "O argumento precisa ser maior ou igual a 1.")],
    "Artanh": lambda u: [(1 - u ** 2, ">", "O argumento precisa ficar entre −1 e 1.")],
}

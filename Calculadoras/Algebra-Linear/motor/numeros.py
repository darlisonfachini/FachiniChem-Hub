"""Decisões sobre números: o que é zero, o que é grande demais e quanto vale uma expressão em decimais."""
import mpmath
import sympy as sp

from leitura import ErroDeLeitura

PONTOS = ["1.37", "-0.83", "2.71", "0.59", "-1.93", "3.17", "0.23", "4.41"]
TOLERANCIA = 1e-18
DIGITOS = 40


def arrumar(expressao):
    """Forma curta e única o bastante para o zero aparecer como 0."""
    expressao = sp.sympify(expressao)
    if expressao.is_Rational:
        return expressao
    if expressao.is_number:
        expandida = sp.expand(sp.radsimp(sp.expand_complex(expressao) if expressao.has(sp.I) else expressao))
        simples = sp.nsimplify(expandida) if expandida.is_Rational else sp.simplify(expandida)
        return min((expandida, simples), key=_custo)
    if expressao.is_rational_function(*expressao.free_symbols) and all(x.is_Rational for x in expressao.atoms(sp.Number)) and not expressao.has(sp.Pow(2, sp.S.Half), sp.I):
        return min((sp.factor(expressao), sp.cancel(sp.together(expressao))), key=_custo)  # simplify não ajuda aqui e é lento
    return min((sp.factor(expressao), sp.cancel(sp.together(expressao)), sp.simplify(expressao)), key=_custo)


def _custo(expressao):
    return (sp.count_ops(expressao), len(str(expressao)))


def e_zero(expressao):
    """True ou False. A dúvida vira erro: um pivô errado estraga a conta inteira."""
    expressao = sp.sympify(expressao)
    if expressao.is_Rational:
        return expressao == 0
    if expressao.is_zero is not None:
        return expressao.is_zero
    usados = 0
    for valores in pontos_de_teste(expressao.free_symbols):
        numero = valor(expressao, valores)
        if numero is None:
            continue
        if abs(numero) > TOLERANCIA:
            return False
        usados += 1
        if not expressao.free_symbols or usados >= 3:
            break
    if usados and arrumar(expressao) == 0:
        return True
    raise ErroDeLeitura("Não consegui decidir se um dos valores é zero. Tente uma forma mais simples.")


def pontos_de_teste(letras):
    """Alguns conjuntos de valores para as letras. n e k recebem inteiros positivos."""
    letras = sorted(letras, key=str)
    for volta in range(len(PONTOS)):
        valores = {}
        for posicao, letra in enumerate(letras):
            if letra.is_integer:
                valores[letra] = sp.Integer(2 + volta + posicao)
            else:
                valores[letra] = sp.Rational(PONTOS[(volta + posicao) % len(PONTOS)]) + sp.Rational(posicao, 13)
        yield valores


def valor(expressao, valores=None):
    """Número complexo do mpmath, com 40 dígitos, ou None fora do domínio."""
    try:
        numero = sp.N(sp.sympify(expressao).subs(valores or {}), DIGITOS)
        numero = mpmath.mpmathify(numero)
    except (TypeError, ValueError, ZeroDivisionError, OverflowError):
        return None
    if isinstance(numero, mpmath.mpf):
        numero = mpmath.mpc(numero)
    if not isinstance(numero, mpmath.mpc) or not mpmath.isfinite(numero):
        return None
    return numero


def matriz_numerica(matriz, valores=None):
    """Matriz do mpmath, ou None se alguma posição não tiver valor."""
    numeros = [[valor(matriz[i, j], valores) for j in range(matriz.cols)] for i in range(matriz.rows)]
    if any(numero is None for linha in numeros for numero in linha):
        return None
    return mpmath.matrix(numeros)


def proximas(primeira, segunda, folga=1e-15):
    """Compara duas matrizes do mpmath pela maior diferença, em relação ao tamanho dos números."""
    if (primeira.rows, primeira.cols) != (segunda.rows, segunda.cols):
        return False
    escala = 1 + max([abs(x) for x in primeira] + [abs(x) for x in segunda])
    return max(abs(a - b) for a, b in zip(primeira, segunda)) <= folga * escala

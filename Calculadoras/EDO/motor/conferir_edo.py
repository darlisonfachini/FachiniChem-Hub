"""Conferência das soluções, sem usar o caminho que as achou.

Uma solução geral é conferida por substituição numérica na equação, com as constantes em vários valores.
Uma solução com condição inicial é comparada também com a solução numérica (numerico.py).
"""
import math

import sympy as sp

from calculo import valor

PONTOS = ["0.37", "1.63", "-0.71", "2.9", "-2.3", "0.08", "0.92", "-1.4", "4.3", "7.1"]
CONSTANTES = [("0.7", "-1.3", "0.45", "1.9", "-0.6", "0.8"), ("-1.1", "0.6", "1.7", "-0.35", "0.9", "-1.6"),
              ("2.3", "1.2", "-0.8", "0.55", "-1.9", "0.4")]
TOLERANCIA = 1e-7
MINIMO = 4


def conferir(problema, solucao, constantes=()):
    """solucao: expressão de x (y = solucao) ou sp.Eq(G(x, y), c), implícita.

    Devolve (situação, pontos certos, pontos errados):
      "certo"      satisfaz a equação em todos os pontos em que existe
      "em parte"   satisfaz só em alguns; falta uma condição, como em raiz de y
      "diferente"  não satisfaz
      "sem pontos" não existe em pontos suficientes; não diga que confere
    """
    certos = errados = 0
    for sorteio in CONSTANTES:
        valores = {letra: sp.Rational(numero) for letra, numero in zip(constantes, sorteio)}
        valores |= valores_dos_parametros(problema)
        residuo = _residuo_implicito if isinstance(solucao, sp.Equality) else _residuo_explicito
        bons, maus = residuo(problema, solucao, valores)
        certos += bons
        errados += maus
        if not constantes:
            break
    if errados:
        return ("em parte" if certos else "diferente"), certos, errados
    return ("certo" if certos >= MINIMO else "sem pontos"), certos, errados


def valores_dos_parametros(problema):
    return {letra: sp.Rational(13 + 4 * posicao, 10) for posicao, letra in enumerate(problema.parametros)}


def _comparar(problema, trocas):
    """None fora do domínio. Compara os dois lados da equação, com tolerância relativa ao maior termo."""
    esquerda, direita = valor(problema.esquerda, trocas), valor(problema.direita, trocas)
    if esquerda is None or direita is None:
        return None
    termos = [valor(termo, trocas) for lado in (problema.esquerda, problema.direita) for termo in sp.Add.make_args(lado)]
    tamanho = max([1.0, *(abs(termo) for termo in termos if termo is not None)])
    return abs(esquerda - direita) <= TOLERANCIA * tamanho


def _contar(respostas):
    lista = [resposta for resposta in respostas if resposta is not None]
    return lista.count(True), lista.count(False)


def _residuo_explicito(problema, solucao, valores):
    formas = [solucao.subs(valores)]
    for _ in range(problema.ordem):
        formas.append(sp.diff(formas[-1], problema.x))

    def no_ponto(ponto):
        local = {problema.x: sp.Rational(ponto)}
        numeros = [valor(forma, local) for forma in formas]
        if any(numero is None or abs(numero) > 1e12 for numero in numeros):
            return None
        trocas = {letra: sp.Float(numero, 17) for letra, numero in zip(problema.derivadas, numeros)}
        return _comparar(problema, {**valores, **local, **trocas})

    return _contar(map(no_ponto, PONTOS))


def _residuo_implicito(problema, solucao, valores):
    """Em G(x, y) = c, vale y' = -Gx/Gy em qualquer ponto. Não é preciso isolar y nem conhecer c."""
    if problema.ordem != 1:
        return 0, 0
    x, y = problema.x, problema.y
    funcao = (solucao.lhs - solucao.rhs).subs(valores)
    inclinacao = -sp.diff(funcao, x) / sp.diff(funcao, y)

    def no_ponto(par):
        local = {x: sp.Rational(par[0]), y: sp.Rational(par[1])}
        if valor(funcao, local) is None:  # fora do domínio de G
            return None
        numero = valor(inclinacao, local)
        if numero is None:
            return None
        return _comparar(problema, {**valores, **local, problema.derivada(1): sp.Float(numero, 17)})

    return _contar(map(no_ponto, zip(PONTOS, PONTOS[3:] + PONTOS[:3])))


def conferir_condicoes(problema, solucao):
    """A solução passa pelos valores pedidos? Usa limite quando a fórmula não existe bem no ponto."""
    for ordem, onde, esperado in problema.condicoes:
        if isinstance(solucao, sp.Equality):
            diferenca = (solucao.lhs - solucao.rhs).subs({problema.x: onde, problema.y: esperado})
        else:
            diferenca = sp.diff(solucao, problema.x, ordem).subs(problema.x, onde) - esperado
        numero = valor(diferenca, valores_dos_parametros(problema))
        if numero is None or not math.isfinite(numero) or abs(numero) > TOLERANCIA:
            return False
    return True


def pode_ter_varias(problema, f):
    """Em y' = f(x, y), avisa quando ∂f/∂y não existe no ponto: aí a solução pode não ser única."""
    if problema.ordem != 1 or not problema.condicoes:
        return False
    _, onde, inicial = problema.condicoes[0]
    ponto = {problema.x: onde, problema.y: inicial, **valores_dos_parametros(problema)}
    return valor(f, ponto) is not None and valor(sp.diff(f, problema.y), ponto) is None

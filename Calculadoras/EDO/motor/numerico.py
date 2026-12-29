"""Solução numérica com condição inicial, para conferir a exata e para desenhar quando não há exata.

resolver usa Dormand-Prince de ordem 5 com passo variável e para onde a solução deixa de existir.
tabela mostra Euler, Euler melhorado e Runge-Kutta 4 com passo fixo, que são os métodos de ensino.
"""
import math

import sympy as sp

A = [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9],
     [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
     [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656],
     [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]]
C = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1]
QUARTA = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40]
PASSOS_MAXIMOS = 4000
GRANDE = 1e8


class ForaDoDominio(ArithmeticError):
    """A equação não tem valor real neste ponto."""


def campo_de(problema, valores, isolada):
    """Função (x, [y, y', ...]) -> [y', y'', ...]. isolada é a derivada de maior ordem, já isolada."""
    letras = problema.derivadas[:-1]
    conta = sp.lambdify([problema.x, *letras], isolada.subs(valores), ["math", "mpmath"])

    def campo(x, estado):
        return [*estado[1:], _real(conta, x, *estado)]

    return campo


def _real(conta, *argumentos):
    try:
        numero = complex(conta(*argumentos))
    except (ValueError, ZeroDivisionError, OverflowError, TypeError) as erro:
        raise ForaDoDominio from erro
    if not math.isfinite(numero.real) or abs(numero.imag) > 1e-9 * (1 + abs(numero.real)):
        raise ForaDoDominio
    return numero.real


def resolver(campo, x0, inicial, fim, precisao=1e-9, por_faixa=200):
    """Pontos [x, y, y', ...] de x0 até fim, para os dois sentidos. Devolve (pontos, motivo).

    motivo: "" quando chegou ao fim, "cresce sem limite", "fora do domínio" ou "passos demais".
    """
    x, estado = float(x0), [float(numero) for numero in inicial]
    pontos = [[x, *estado]]
    sentido = 1 if fim >= x0 else -1
    maior = abs(fim - x0) / por_faixa
    if maior == 0:
        return pontos, ""
    passo = maior / 10
    menor = max(abs(fim - x0), abs(x0), 1) * 1e-13
    motivo = "fora do domínio"
    for _ in range(PASSOS_MAXIMOS):
        falta = abs(fim - x)
        if falta <= menor:
            return pontos, ""
        passo = min(passo, maior, falta)
        try:
            novo, erro = _um_passo(campo, x, estado, sentido * passo, precisao)
        except ForaDoDominio:
            passo /= 4
            if passo < menor:
                return pontos, _motivo(estado, pontos)
            continue
        if erro <= 1:
            x, estado = x + sentido * passo, novo
            pontos.append([x, *estado])
            if max(map(abs, estado)) > GRANDE:
                return pontos, "cresce sem limite"
        passo *= min(5, max(0.2, 0.9 * (erro + 1e-30) ** -0.2))
        if passo < menor:
            return pontos, _motivo(estado, pontos)
    return pontos, "passos demais"


def _motivo(estado, pontos):
    return "cresce sem limite" if max(map(abs, estado)) > 1e4 else "fora do domínio"


def _um_passo(campo, x, estado, h, precisao):
    inclinacoes = []
    for pesos, c in zip(A, C):
        aqui = [y + h * sum(a * k[i] for a, k in zip(pesos, inclinacoes)) for i, y in enumerate(estado)]
        inclinacoes.append(campo(x + c * h, aqui))
    novo = aqui  # o último estágio já é a resposta de ordem 5
    quarta = [y + h * sum(b * k[i] for b, k in zip(QUARTA, inclinacoes)) for i, y in enumerate(estado)]
    erro = max(abs(a - b) / (precisao * (1 + max(abs(a), abs(y)))) for a, b, y in zip(novo, quarta, estado))
    if not math.isfinite(erro):
        raise ForaDoDominio
    return novo, erro


def tabela(campo, x0, inicial, h, quantidade, metodo):
    """Linhas {"x", "estado", "inclinacoes"}. A última linha não tem inclinações."""
    fazer = {"Euler": _euler, "Euler melhorado": _heun, "Runge-Kutta 4": _rk4}[metodo]
    estado = [float(numero) for numero in inicial]
    linhas = []
    for passo in range(quantidade):
        x = x0 + passo * h
        novo, inclinacoes = fazer(campo, x, estado, h)
        linhas.append({"x": x, "estado": estado, "inclinacoes": inclinacoes})
        estado = novo
    return [*linhas, {"x": x0 + quantidade * h, "estado": estado, "inclinacoes": []}]


def _andar(estado, inclinacao, h):
    return [y + h * k for y, k in zip(estado, inclinacao)]


def _euler(campo, x, estado, h):
    k1 = campo(x, estado)
    return _andar(estado, k1, h), [k1]


def _heun(campo, x, estado, h):
    k1 = campo(x, estado)
    k2 = campo(x + h, _andar(estado, k1, h))
    return [y + h * (a + b) / 2 for y, a, b in zip(estado, k1, k2)], [k1, k2]


def _rk4(campo, x, estado, h):
    k1 = campo(x, estado)
    k2 = campo(x + h / 2, _andar(estado, k1, h / 2))
    k3 = campo(x + h / 2, _andar(estado, k2, h / 2))
    k4 = campo(x + h, _andar(estado, k3, h))
    novo = [y + h * (a + 2 * b + 2 * c + d) / 6 for y, a, b, c, d in zip(estado, k1, k2, k3, k4)]
    return novo, [k1, k2, k3, k4]


def campo_de_direcoes(campo, faixa_x, faixa_y, colunas=21, linhas=15):
    """[x, y, inclinação] em uma grade, para equações de 1ª ordem. Os pontos fora do domínio ficam de fora."""
    marcas = []
    for i in range(colunas):
        x = faixa_x[0] + (faixa_x[1] - faixa_x[0]) * i / (colunas - 1)
        for j in range(linhas):
            y = faixa_y[0] + (faixa_y[1] - faixa_y[0]) * j / (linhas - 1)
            try:
                marcas.append([x, y, campo(x, [y])[0]])
            except ForaDoDominio:
                continue
    return marcas

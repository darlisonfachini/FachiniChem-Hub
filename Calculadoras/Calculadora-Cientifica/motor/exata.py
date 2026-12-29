"""Forma exata das contas da aba Calculadora Científica: 1/3 + 1/6 = 1/2, sen 60° = √3/2.

O número decimal sai na hora em js/cientifica.js. Aqui só se procura uma forma curta e exata para mostrar junto.
Sem forma curta, ou com constante física, variável ou Ans, a resposta é {"exato": None}, sem erro: o decimal já está na tela.
"""
import math

import sympy as sp

import leitura
from funcao import tex

TRIGONOMETRICAS = {"Sin", "Cos", "Tan", "Sec", "Csc", "Cot"}
INVERSAS = {"Arcsin", "Arccos", "Arctan"}
MEIA_VOLTA = {"graus": 180, "radianos": sp.pi, "grados": 200}
POR_EXTENSO = {"mdc": "MDC", "mmc": "MMC", "nCr": "Choose", "nPr": "Permutar", "int": "Inteira", "frac": "Fracionaria"}
TAMANHO = 60  # letras do LaTeX: acima disso o decimal é mais legível
MAIOR = 1000  # expoente, fatorial e número de termos: acima disso o número exato não cabe na tela


SEM_GRACA = (sp.functions.elementary.trigonometric.TrigonometricFunction, sp.functions.elementary.trigonometric.InverseTrigonometricFunction,
             sp.functions.elementary.hyperbolic.HyperbolicFunction, sp.functions.elementary.hyperbolic.InverseHyperbolicFunction)


class SemForma(Exception):
    """Não vale a pena, ou não dá, mostrar a forma exata."""


def calcular(arvore, angulo):
    try:
        valor = _ler(arvore, angulo, {})
        if valor.free_symbols or valor.has(sp.zoo, sp.nan, sp.oo, sp.I) or not valor.is_real:
            raise SemForma
        valor = sp.radsimp(valor) if valor.is_algebraic else _encurtar(valor)
        if valor.atoms(*SEM_GRACA):  # sen(π/9) no lugar de sen 20° não diz nada de novo
            raise SemForma
        escrito = tex(valor)
    except Exception:  # aqui nenhuma falha importa: o decimal já está na tela
        return {"exato": None}
    inteiro_comprido = valor.is_Integer and len(escrito) <= 40
    if valor.has(sp.Float) or math.isinf(float(valor)) or (len(escrito) > TAMANHO and not inteiro_comprido):
        return {"exato": None}
    resposta = {"exato": escrito, "valor": float(valor), "fracao": bool(valor.is_Rational and not valor.is_Integer)}
    if resposta["fracao"] and abs(valor) > 1:  # número misto: 7/3 = 2 1/3
        inteira = int(abs(valor))
        resposta["misto"] = ("-" if valor < 0 else "") + f"{inteira}\\,{tex(abs(valor) - inteira)}"
    return resposta


def _encurtar(valor):
    formas = [valor, sp.logcombine(valor), sp.cancel(sp.expand_log(valor, force=True, factor=True))]
    return min((f for f in formas if abs(sp.N(f - valor, 30)) < 1e-20 * (1 + abs(sp.N(valor)))), key=lambda f: len(tex(f)))


def _ler(no, angulo, locais):
    if isinstance(no, str):
        if no in locais:
            return locais[no]
        if no not in leitura.CONSTANTES or no.endswith("Infinity"):
            raise SemForma
        return leitura.ler(no)
    if not isinstance(no, list) or not no:
        return leitura.ler(no)
    nome, partes = no[0], no[1:]
    if nome in ("Sum", "Product"):
        return _repetir(nome, partes, angulo, locais)
    if nome in ("Multiply", "InvisibleOperator"):
        return _multiplicar(partes, angulo, locais)
    if nome in ("Delimiter", "List"):
        return _ler(partes[0], angulo, locais)
    if nome in TRIGONOMETRICAS and isinstance(partes[0], list) and partes[0][0] == "Degrees":
        return leitura.ler([nome, _ler(partes[0][1], angulo, locais) * sp.pi / 180])
    valores = [_ler(parte, angulo, locais) for parte in _argumentos(partes)]
    if nome in TRIGONOMETRICAS:
        return leitura.ler([nome, valores[0] * sp.pi / MEIA_VOLTA[angulo]])
    if nome in INVERSAS:
        return leitura.ler([nome, valores[0]]) * MEIA_VOLTA[angulo] / sp.pi
    if nome == "Degrees":
        return valores[0]
    if nome == "Power" and isinstance(partes[0], list) and partes[0][0] in TRIGONOMETRICAS and valores[1] == -1:
        raise SemForma  # ambíguo: js/cientifica.js já recusou
    if nome in ("Power", "Square"):
        expoente = valores[1] if nome == "Power" else sp.Integer(2)
        if abs(expoente) > MAIOR or (valores[0] == 0 and expoente <= 0):
            raise SemForma
    if nome in DE_INTEIROS:
        return DE_INTEIROS[nome](*valores)
    return leitura.ler([nome, *valores])


def _argumentos(partes):
    if len(partes) == 1 and isinstance(partes[0], list):
        if partes[0][0] == "Sequence":
            return partes[0][1:]
        if partes[0][0] == "Delimiter":
            return _argumentos([partes[0][1]])
    return partes


def _multiplicar(partes, angulo, locais):
    total, i = sp.Integer(1), 0
    while i < len(partes):
        parte = partes[i]
        if isinstance(parte, str) and parte in POR_EXTENSO and i + 1 < len(partes):
            parte = [POR_EXTENSO[parte], partes[i + 1]]
            i += 1
        elif i + 2 < len(partes) and partes[i + 1] == "Mod":
            parte = ["Mod", parte, partes[i + 2]]
            i += 2
        total *= _ler(parte, angulo, locais)
        i += 1
    return total


def _inteiros(*valores):
    if not all(v.is_Integer and abs(v) <= 10 ** 15 for v in valores):
        raise SemForma
    return [int(v) for v in valores]


def _fatorial(n):
    n, = _inteiros(n)
    if not 0 <= n <= MAIOR:
        raise SemForma
    return sp.Integer(math.factorial(n))


def _contar(conta):
    def contar(n, r):
        n, r = _inteiros(n, r)
        if not 0 <= r <= n or min(r, n - r if conta is math.comb else r) > MAIOR:
            raise SemForma
        return sp.Integer(conta(n, r))
    return contar


def _varios(conta):
    def contar(*valores):
        if len(valores) < 2:
            raise SemForma
        return sp.Integer(conta(*_inteiros(*valores)))
    return contar


def _resto(a, b):
    if b == 0:
        raise SemForma
    return a - b * sp.floor(a / b)


def _inteira(a):
    return sp.sign(a) * sp.floor(abs(a))


DE_INTEIROS = {
    "Factorial": _fatorial, "Binomial": _contar(math.comb), "Choose": _contar(math.comb), "Permutar": _contar(math.perm),
    "MDC": _varios(math.gcd), "MMC": _varios(math.lcm),
    "Mod": _resto, "Inteira": _inteira, "Fracionaria": lambda a: a - _inteira(a),
}


def _repetir(nome, partes, angulo, locais):
    if len(partes) != 2 or not isinstance(partes[1], list) or len(partes[1]) != 4:
        raise SemForma
    _, letra, de, ate = partes[1]
    inicio, fim = _inteiros(_ler(de, angulo, locais), _ler(ate, angulo, locais))
    if fim - inicio > MAIOR:
        raise SemForma
    termos = [_ler(partes[0], angulo, {**locais, letra: sp.Integer(i)}) for i in range(inicio, fim + 1)]
    return sp.Add(*termos) if nome == "Sum" else sp.Mul(*termos)

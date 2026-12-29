"""Transforma a árvore do leitor de LaTeX (js/bibliotecas/leitor-latex.js) em expressão do SymPy.

Nada é executado como código: só entram os nomes das listas abaixo. O que não se conhece é recusado.
"""
import sympy as sp

from raiz import raiz


class ErroDeLeitura(ValueError):
    """Mensagem pronta para mostrar ao lado do campo."""


CONSTANTES = {
    "Pi": sp.pi,
    "e": sp.E,
    "ExponentialE": sp.E,
    "PositiveInfinity": sp.oo,
    "NegativeInfinity": -sp.oo,
}

FUNCOES = {
    "Sin": sp.sin, "Cos": sp.cos, "Tan": sp.tan, "Sec": sp.sec, "Csc": sp.csc, "Cot": sp.cot,
    "Arcsin": sp.asin, "Arccos": sp.acos, "Arctan": sp.atan,
    "Arcsec": sp.asec, "Arccsc": sp.acsc, "Arccot": lambda u: sp.pi / 2 - sp.atan(u),  # o acot do SymPy dá um salto em 0
    "Sinh": sp.sinh, "Cosh": sp.cosh, "Tanh": sp.tanh,
    "Arsinh": sp.asinh, "Arcosh": sp.acosh, "Artanh": sp.atanh,
    "Exp": sp.exp, "Ln": sp.log, "Sqrt": sp.sqrt, "Abs": sp.Abs,
}

COM_INVERSA = {"Sin", "Cos", "Tan", "Sec", "Csc", "Cot", "Sinh", "Cosh", "Tanh"}
NOMES_DE_FUNCAO = {"f", "g", "h"}


def simbolo(nome):
    """Toda letra é um número real. Use sempre esta função, para os símbolos serem os mesmos."""
    return sp.Symbol(nome, real=True)


def ler(arvore):
    """Expressão sem derivada nem integral. Números decimais viram frações exatas."""
    if isinstance(arvore, sp.Expr):  # parte já calculada por exata.py
        return arvore
    if isinstance(arvore, bool):
        raise ErroDeLeitura("Não entendi esta parte da expressão.")
    if isinstance(arvore, int):
        return sp.Integer(arvore)
    if isinstance(arvore, float):
        return sp.Rational(str(arvore))
    if isinstance(arvore, dict):
        return _ler_dicionario(arvore)
    if isinstance(arvore, str):
        return _ler_nome(arvore)
    if isinstance(arvore, list) and arvore:
        return _ler_operacao(arvore[0], arvore[1:])
    raise ErroDeLeitura("Não entendi esta parte da expressão.")


def _ler_dicionario(arvore):
    if "num" in arvore:
        return sp.Rational(arvore["num"])
    raise ErroDeLeitura("A expressão está incompleta. Confira parênteses, frações e sinais.")


def _ler_nome(nome):
    if nome == "Nothing":
        raise ErroDeLeitura("Escreva uma função.")
    if nome == "topic_marker":  # função sem argumento, como "cos" sozinho
        raise ErroDeLeitura("Falta dizer sobre o que a função age, como em cos(x).")
    if nome in CONSTANTES:
        return CONSTANTES[nome]
    if nome == "i":
        raise ErroDeLeitura("Números complexos ficam de fora. Use outra letra no lugar de i.")
    if nome.startswith("cte") and len(nome) == 5:
        raise ErroDeLeitura("As constantes físicas funcionam na aba Calculadora Científica.")
    partes = nome.split("_")
    if len(partes[0]) == 1 or partes[0] in LETRAS_GREGAS:
        return simbolo(nome)
    raise ErroDeLeitura(f"Não conheço “{nome}”.")


EM_PORTUGUES = {
    "Factorial": "fatorial", "Factorial2": "fatorial", "Binomial": "combinações", "Choose": "combinações", "Sum": "somatório",
    "Product": "produtório", "Matrix": "matrizes", "List": "listas", "Limit": "limite dentro da função", "Tuple": "pares de números",
}

LETRAS_GREGAS = {
    "alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta", "kappa", "lambda",
    "mu", "nu", "xi", "rho", "sigma", "tau", "phi", "chi", "psi", "omega",
}


def _ler_operacao(nome, partes):
    if nome in ("Multiply", "InvisibleOperator"):
        _recusar_funcao_sem_definicao(partes)
        return sp.Mul(*[ler(parte) for parte in partes])
    if nome == "Add":
        return sp.Add(*[ler(parte) for parte in partes])
    if nome == "Subtract":
        resto = [ler(parte) for parte in partes[1:]]
        return ler(partes[0]) - (resto[0] if len(resto) == 1 else sp.Add(*resto))
    if nome == "Negate":
        return -ler(partes[0])
    if nome in ("Divide", "Rational"):
        if isinstance(partes[0], list) and partes[0][:2] == ["Power", "d"] and isinstance(partes[1], list) and "d" in partes[1]:
            raise ErroDeLeitura("Use uma ordem inteira de 1 a 10.")
        return _dividir(ler(partes[0]), ler(partes[1]))
    if nome == "Power":
        return _potencia(partes[0], ler(partes[1]))
    if nome == "Square":
        return ler(partes[0]) ** 2
    if nome == "Degrees":
        return ler(partes[0]) * sp.pi / 180
    if nome == "Root":
        return _raiz(ler(partes[0]), ler(partes[1]))
    if nome == "Delimiter" and len(partes) == 1:
        return ler(partes[0])
    if nome == "Log":
        base = ler(partes[1]) if len(partes) > 1 else sp.Integer(10)
        return sp.log(ler(partes[0])) / sp.log(base)
    if nome == "Lb":
        return sp.log(ler(partes[0])) / sp.log(2)
    if nome in FUNCOES and len(partes) == 1:
        return FUNCOES[nome](ler(partes[0]))
    if nome in ("D", "Derivative", "Integrate"):
        raise ErroDeLeitura("Deixe a derivada ou a integral por fora de toda a expressão.")
    if nome in ("Equal", "Less", "LessEqual", "Greater", "GreaterEqual"):
        raise ErroDeLeitura("Escreva só a função, sem igualdade nem desigualdade.")
    if nome in ("Error", "Sequence"):
        raise ErroDeLeitura("A expressão está incompleta. Confira parênteses, frações e sinais.")
    raise ErroDeLeitura(f"A aba Funções não trabalha com {EM_PORTUGUES.get(nome, 'uma parte desta expressão')}.")


def _dividir(numerador, denominador):
    if denominador == 0:
        raise ErroDeLeitura("Há uma divisão por zero.")
    return numerador / denominador


def _potencia(base, expoente):
    if isinstance(base, list) and base[0] in COM_INVERSA and expoente == -1:
        raise ErroDeLeitura("O expoente −1 em uma função é ambíguo. Escreva arcsen(x) ou 1/sen(x).")
    base_lida = ler(base)
    if base_lida == 0 and expoente.is_negative:
        raise ErroDeLeitura("Há uma divisão por zero.")
    if expoente.is_Rational and expoente.q % 2 == 1 and expoente.q > 1:  # x^(2/3) é a raiz cúbica de x, ao quadrado
        return raiz(base_lida, expoente.q) ** expoente.p
    return base_lida ** expoente


def _raiz(radicando, indice):
    if not (indice.is_Integer and indice >= 2):
        raise ErroDeLeitura("O índice da raiz precisa ser um número inteiro, 2 ou maior.")
    return raiz(radicando, int(indice))


def _recusar_funcao_sem_definicao(partes):
    for atual, seguinte in zip(partes, partes[1:]):
        abre_parenteses = isinstance(seguinte, list) and seguinte[0] == "Delimiter"
        if isinstance(atual, str) and atual in NOMES_DE_FUNCAO and abre_parenteses:
            raise ErroDeLeitura(f"{atual}(…) não tem definição. Escreva a função por extenso.")


def ler_pedido(arvore):
    """Lê também a derivada ou a integral escrita por fora.

    Devolve um dicionário:
      tipo      "derivada", "integral" ou None (só a função foi escrita)
      funcao    expressão do SymPy
      variaveis na derivada, a lista de símbolos, na ordem em que se deriva; vazia quando escrita com '
      limites   na integral, a lista (variável, inferior, superior), de dentro para fora; None sem limite
    """
    arvore = _sem_parenteses(arvore)
    if isinstance(arvore, list) and arvore[0] == "Prime":  # x' sem parênteses
        arvore = ["Derivative", *arvore[1:]]
    if isinstance(arvore, list) and arvore[0] in ("D", "Derivative"):
        return _ler_derivada(arvore)
    if isinstance(arvore, list) and arvore[0] == "Integrate":
        return _ler_integral(arvore)
    return {"tipo": None, "funcao": ler(arvore), "variaveis": [], "limites": []}


def _sem_parenteses(arvore):
    while isinstance(arvore, list) and arvore[0] == "Delimiter" and len(arvore) == 2:
        arvore = arvore[1]
    return arvore


def _ler_derivada(arvore):
    camadas = []
    linhas = 0
    while isinstance(arvore, list) and arvore[0] in ("D", "Derivative"):
        if arvore[0] == "D":
            if not arvore[2:] or any(isinstance(parte, list) and parte[:1] == ["Set"] for parte in arvore[2:]):
                raise ErroDeLeitura("Use uma ordem inteira de 1 a 10.")
            # Em ∂²/∂x∂y deriva-se primeiro na variável da direita.
            camadas.append([ler(parte) for parte in reversed(arvore[2:])])
        else:
            linhas += arvore[2] if len(arvore) > 2 else 1
        arvore = _sem_parenteses(arvore[1])
    variaveis = [variavel for camada in reversed(camadas) for variavel in camada]
    if linhas and variaveis:
        raise ErroDeLeitura("Use só uma forma de derivada: d/dx ou o sinal ′.")
    return {"tipo": "derivada", "funcao": ler(arvore), "variaveis": variaveis, "limites": [], "linhas": linhas}


def _ler_integral(arvore):
    camadas = []
    while isinstance(arvore, list) and arvore[0] == "Integrate":
        if len(arvore) < 3:
            raise ErroDeLeitura("Falta dizer a variável de integração, como dx.")
        camadas.append([_ler_limite(parte) for parte in arvore[2:]])
        arvore = _sem_parenteses(arvore[1])
    limites = [limite for camada in reversed(camadas) for limite in camada]
    return {"tipo": "integral", "funcao": ler(arvore), "variaveis": [], "limites": limites}


def _ler_limite(parte):
    if parte == "Nothing" or (isinstance(parte, list) and parte[1] == "Nothing"):
        raise ErroDeLeitura("Falta dizer a variável de integração, como dx.")
    if isinstance(parte, str):
        return (ler(parte), None, None)
    if parte[0] in ("Tuple", "Limits") and len(parte) == 4:
        inferior = None if parte[2] == "Nothing" else ler(parte[2])
        superior = None if parte[3] == "Nothing" else ler(parte[3])
        if (inferior is None) != (superior is None):
            raise ErroDeLeitura("Preencha os dois limites da integral, ou nenhum.")
        return (ler(parte[1]), inferior, superior)
    raise ErroDeLeitura("Não entendi os limites da integral.")

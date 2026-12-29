"""Calcula a árvore de leitura.py com as matrizes da tela.

Cada operação feita fica em Conta.operacoes, na ordem, para a tela mostrar um grupo de passos por operação.
"""
from dataclasses import dataclass, field

import sympy as sp
from sympy.matrices.dense import DenseMatrix
from sympy.matrices.immutable import ImmutableDenseMatrix

import leitura
import matrizes
from leitura import ErroDeLeitura, simbolo
from numeros import arrumar

ESCALARES = {
    "exp": sp.exp, "ln": sp.log, "log": lambda x: sp.log(x, 10), "raiz": sp.sqrt, "raiz3": lambda x: sp.real_root(x, 3),
    "sen": sp.sin, "cos": sp.cos, "tg": sp.tan, "cotg": sp.cot, "senh": sp.sinh, "cosh": sp.cosh, "tgh": sp.tanh, "cotgh": sp.coth,
    "arcsen": sp.asin, "arccos": sp.acos, "arctg": sp.atan, "arccotg": sp.acot,
    "arsenh": sp.asinh, "arcosh": sp.acosh, "artgh": sp.atanh, "arcotgh": sp.acoth,
    "abs": sp.Abs, "conjugado": sp.conjugate, "arg": sp.arg, "fatorar": sp.factor,
}


@dataclass(frozen=True)
class Identidade:
    """k·I antes de se saber o tamanho."""
    fator: sp.Expr = sp.Integer(1)


@dataclass
class Conta:
    matrizes: dict                                 # nome: ImmutableMatrix
    operacoes: list = field(default_factory=list)  # {"nome", "entradas", "saida", "resultado"}

    def registrar(self, nome, entradas, saida, resultado=None):
        self.operacoes.append({"nome": nome, "entradas": entradas, "saida": saida, "resultado": resultado})
        return saida


def e_matriz(valor):
    return isinstance(valor, (DenseMatrix, ImmutableDenseMatrix))


def matriz_de_textos(linhas):
    """Matriz a partir das células da tela. Célula vazia entre outras preenchidas vale 0; as vazias da borda são cortadas."""
    usadas = [[j for j, texto in enumerate(linha) if texto.strip()] for linha in linhas]
    alturas = [i for i, linha in enumerate(usadas) if linha]
    if not alturas:
        raise ErroDeLeitura("está vazia.")
    largura = max(linha[-1] for linha in usadas if linha) + 1
    celulas = []
    for i in range(alturas[-1] + 1):
        linha = []
        for j in range(largura):
            texto = linhas[i][j] if j < len(linhas[i]) else ""
            try:
                linha.append(calcular(leitura.ler_celula(texto), Conta({})) if texto.strip() else sp.Integer(0))
            except ErroDeLeitura as erro:
                raise ErroDeLeitura(f"linha {i + 1}, coluna {j + 1}: {erro}") from None
        celulas.append(linha)
    return sp.ImmutableMatrix(celulas)


def calcular(arvore, conta):
    """Devolve um número, uma matriz, uma Identidade ou um matrizes.Resultado (decomposições)."""
    tipo = arvore[0]
    if tipo == "numero":
        return arvore[1]
    if tipo == "constante":
        return leitura.CONSTANTES[arvore[1]]
    if tipo == "letra":
        return simbolo(arvore[1])
    if tipo == "identidade":
        return Identidade()
    if tipo == "matriz":
        if arvore[1] not in conta.matrizes:
            raise ErroDeLeitura(f"A matriz {arvore[1]} está vazia.")
        return conta.matrizes[arvore[1]]
    if tipo == "incognita":
        raise ErroDeLeitura(f"{arvore[1]} é uma incógnita. Escreva uma equação, como A*X=B.")
    if tipo == "literal":
        return sp.ImmutableMatrix([[_numero(calcular(celula, conta)) for celula in linha] for linha in arvore[1:]])
    if tipo == "menos":
        return _vezes(sp.Integer(-1), calcular(arvore[1], conta), conta, registrar=False)
    if tipo == "funcao":
        return _funcao(arvore[1], [calcular(parte, conta) for parte in arvore[2:]], conta)
    return OPERADORES[tipo](calcular(arvore[1], conta), calcular(arvore[2], conta), conta)


def _numero(valor):
    if e_matriz(valor) or isinstance(valor, (Identidade, matrizes.Resultado)):
        raise ErroDeLeitura("Aqui só cabe um número.")
    return _finito(arrumar(valor))


def _finito(valor):
    if valor.has(sp.zoo, sp.nan, sp.oo, -sp.oo):
        raise ErroDeLeitura("Há uma divisão por zero ou um valor infinito.")
    return valor


def _operando(valor):
    if isinstance(valor, matrizes.Resultado):
        raise ErroDeLeitura("Uma decomposição devolve várias matrizes. Use-a sozinha, fora de outras contas.")
    return valor


def _mais(sinal):
    def somar(a, b, conta):
        a, b = _operando(a), _operando(b)
        if isinstance(a, Identidade) and isinstance(b, Identidade):
            return Identidade(a.fator + sinal * b.fator)
        a, b = _com_tamanho(a, b), _com_tamanho(b, a)
        if e_matriz(a) != e_matriz(b):
            raise ErroDeLeitura("Não dá para somar um número com uma matriz. Se quis somar na diagonal, escreva 2*I.")
        if not e_matriz(a):
            return _finito(a + sinal * b)
        if a.shape != b.shape:
            raise ErroDeLeitura(f"Para somar ou subtrair, os tamanhos precisam ser iguais: {_tamanho(a)} e {_tamanho(b)}.")
        return conta.registrar("soma" if sinal == 1 else "subtracao", [a, b], (a + sinal * b).applyfunc(arrumar))
    return somar


def _com_tamanho(valor, outro):
    if not isinstance(valor, Identidade):
        return valor
    if not e_matriz(outro):
        raise ErroDeLeitura("Não dá para somar um número com uma matriz.")
    matrizes.exigir_quadrada(outro, "Soma com a identidade")
    return (valor.fator * sp.eye(outro.rows)).as_immutable()


def _vezes(a, b, conta, registrar=True):
    a, b = _operando(a), _operando(b)
    if isinstance(a, Identidade) and isinstance(b, Identidade):
        return Identidade(a.fator * b.fator)
    if isinstance(a, Identidade):
        return _vezes(a.fator, b, conta) if e_matriz(b) else Identidade(a.fator * b)
    if isinstance(b, Identidade):
        return _vezes(b, a, conta)
    if e_matriz(a) and e_matriz(b):
        if a.cols != b.rows:
            raise ErroDeLeitura(f"Para multiplicar, as colunas da primeira precisam ser iguais às linhas da segunda: {_tamanho(a)} e {_tamanho(b)}.")
        return conta.registrar("produto", [a, b], (a * b).applyfunc(arrumar))
    if not e_matriz(a) and not e_matriz(b):
        return _finito(a * b)
    saida = (a * b).applyfunc(arrumar)
    return conta.registrar("por_numero", [a, b], saida) if registrar else saida


def _dividir(a, b, conta):
    if isinstance(_operando(b), Identidade) or e_matriz(b):
        return _vezes(a, _potencia(b, sp.Integer(-1), conta), conta)
    if _finito(b) == 0:
        raise ErroDeLeitura("Há uma divisão por zero.")
    return _vezes(a, 1 / b, conta) if e_matriz(a) or isinstance(a, Identidade) else _finito(a / b)


def _potencia(base, expoente, conta):
    base, expoente = _operando(base), _operando(expoente)
    if e_matriz(expoente) or isinstance(expoente, Identidade):
        raise ErroDeLeitura("O expoente precisa ser um número.")
    if isinstance(base, Identidade):
        return Identidade(_potencia(base.fator, expoente, conta))
    if e_matriz(base):
        if expoente == -1:
            return _guardar("inversa", base, matrizes.inversa(base), conta, "inversa")
        return _guardar("potencia", base, matrizes.potencia(base, expoente), conta, "resultado", [expoente])
    if expoente.is_number and abs(expoente) > 1000:
        raise ErroDeLeitura("O expoente é grande demais. Use até 1000.")
    return _finito(base ** expoente)


def _tensor(a, b, conta):
    if not (e_matriz(a) and e_matriz(b)):
        raise ErroDeLeitura("O produto ⊗ é entre duas matrizes.")
    if a.rows * b.rows > 20 or a.cols * b.cols > 20:
        raise ErroDeLeitura("O resultado de ⊗ passaria de 20 linhas ou colunas.")
    return conta.registrar("tensorial", [a, b], sp.ImmutableMatrix(a.rows * b.rows, a.cols * b.cols, lambda i, j: arrumar(
        a[i // b.rows, j // b.cols] * b[i % b.rows, j % b.cols])))


def _aumentar(a, b, conta):
    if not (e_matriz(a) and e_matriz(b)) or a.rows != b.rows:
        raise ErroDeLeitura("Para juntar em (A|B), as duas precisam ter o mesmo número de linhas.")
    return conta.registrar("aumentada", [a, b], a.row_join(b))


OPERADORES = {
    "+": _mais(1), "-": _mais(-1), "*": _vezes, "/": _dividir, "^": _potencia, "⊗": _tensor, "aumentada": _aumentar,
    "\\": lambda a, b, conta: _vezes(_dividir(sp.Integer(1), a, conta), b, conta),
}


def _tamanho(matriz):
    return f"{matriz.rows}×{matriz.cols}"


def _guardar(nome, entrada, resultado, conta, parte=None, extras=()):
    """Uma função com uma só resposta devolve essa resposta; uma decomposição devolve o Resultado inteiro."""
    saida = resultado.partes[parte] if parte else resultado
    conta.registrar(nome, [entrada, *extras], saida, resultado)
    return saida


DE_MATRIZ = {
    "det": (matrizes.determinante, "det"), "inversa": (matrizes.inversa, "inversa"), "posto": (matrizes.posto, "posto"),
    "pseudoinversa": (matrizes.pseudoinversa, "pseudoinversa"),
    "lu": (matrizes.lu, None), "cholesky": (matrizes.cholesky, None), "qr": (matrizes.qr, None), "svd": (matrizes.svd, None),
    "autovalores": (matrizes.autovetores, None), "autovetores": (matrizes.autovetores, None),
    "diagonal": (matrizes.diagonalizar, None), "jordan": (matrizes.jordan, None),
}


def _funcao(nome, valores, conta):
    valores = [_operando(valor) for valor in valores]
    primeiro = valores[0]
    if len(valores) > 1 or nome in ("min", "max", "mdc", "derivada", "resultante"):
        return _varios_numeros(nome, valores)
    if isinstance(primeiro, Identidade):
        raise ErroDeLeitura("Aqui não dá para saber o tamanho da identidade. Use uma matriz.")
    if not e_matriz(primeiro):
        if nome == "fatorial":
            return _fatorial(primeiro)
        if nome not in ESCALARES:
            raise ErroDeLeitura(f"“{nome}” pede uma matriz.")
        return _finito(ESCALARES[nome](primeiro))
    if nome in DE_MATRIZ:
        funcao, parte = DE_MATRIZ[nome]
        return _guardar(nome, primeiro, funcao(primeiro), conta, parte)
    if nome in matrizes.FUNCOES_DE_MATRIZ:
        return _guardar(nome, primeiro, matrizes.funcao_de_matriz(primeiro, nome), conta, "resultado")
    if nome in SIMPLES:
        return conta.registrar(nome, [primeiro], SIMPLES[nome](primeiro))
    raise ErroDeLeitura(f"“{nome}” não vale para uma matriz inteira.")


def _traco(A):
    matrizes.exigir_quadrada(A, "Traço")
    return arrumar(A.trace())


def _adjunta(A):
    matrizes.exigir_quadrada(A, "Adjunta")
    return A.adjugate().applyfunc(arrumar)


SIMPLES = {
    "transposta": lambda A: A.T, "adjunta_hermitiana": lambda A: A.H.applyfunc(arrumar), "conjugado": lambda A: A.conjugate().applyfunc(arrumar),
    "traco": _traco, "adjunta": _adjunta,
    "triangular": lambda A: matrizes.Reducao(A).escalonar().matriz,
    "hnf": lambda A: matrizes.hermite(A).matriz, "lll": matrizes.lll,
}


def _fatorial(valor):
    if not (valor.is_Integer and 0 <= valor <= 200):
        raise ErroDeLeitura("O fatorial pede um inteiro de 0 a 200.")
    return sp.factorial(valor)


def _varios_numeros(nome, valores):
    if any(e_matriz(valor) or isinstance(valor, Identidade) for valor in valores):
        raise ErroDeLeitura(f"“{nome}” pede números, não matrizes.")
    if nome in ("min", "max"):
        if any(valor.free_symbols or not valor.is_real for valor in valores):
            raise ErroDeLeitura(f"“{nome}” pede números reais.")
        return (sp.Min if nome == "min" else sp.Max)(*valores)
    if nome == "mdc":
        return sp.gcd_list(valores)
    if nome == "derivada" and len(valores) == 2 and valores[1].is_Symbol:
        return arrumar(sp.diff(valores[0], valores[1]))
    if nome == "resultante" and len(valores) == 3 and valores[2].is_Symbol:
        return arrumar(sp.resultant(*valores))
    if nome == "log" and len(valores) == 2:
        return _finito(sp.log(valores[0], valores[1]))
    raise ErroDeLeitura(f"Confira os argumentos de “{nome}”.")

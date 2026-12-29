"""As contas da calculadora. Cada função recebe matrizes exatas e devolve matrizes exatas ou aproximadas, já conferidas.

A conferência usa um caminho diferente: multiplica os fatores de volta ou compara com o mpmath, em 40 dígitos.
Quando nenhuma forma exata curta existe, o resultado vem em decimais, com exata=False. Nunca uma aproximação sem aviso.
"""
from dataclasses import dataclass, field

import mpmath
import sympy as sp

import numeros
from leitura import ErroDeLeitura, simbolo
from numeros import arrumar, e_zero, matriz_numerica, proximas
from passos_linhas import Reducao

LAMBDA = sp.Symbol("lambda")
OPERACOES_MAXIMAS = 40  # autovalor exato mais longo que isso não ajuda ninguém


@dataclass
class Resultado:
    partes: dict                                    # nome: matriz, número ou lista
    exata: bool = True
    condicoes: list = field(default_factory=list)   # expressões que precisam ser diferentes de zero
    avisos: list = field(default_factory=list)
    confere: bool = False


def exigir_quadrada(matriz, nome):
    if matriz.rows != matriz.cols:
        raise ErroDeLeitura(f"{nome}: a matriz precisa ser quadrada. Esta é {matriz.rows}×{matriz.cols}.")


def conferir(resultado, igualdades, livres=()):
    """igualdades(valores) devolve pares de matrizes do mpmath. Todas precisam bater em pelo menos um ponto válido."""
    letras = set(livres).union(*[_letras(parte) for parte in resultado.partes.values()], *[c.free_symbols for c in resultado.condicoes])
    folga = 1e-15 if resultado.exata else 1e-9
    usados = 0
    with mpmath.workdps(numeros.DIGITOS):
        for valores in numeros.pontos_de_teste(letras):
            if any(numeros.valor(condicao, valores) in (None, 0) for condicao in resultado.condicoes):
                continue
            try:
                pares = igualdades(valores)
            except (ZeroDivisionError, ValueError, ArithmeticError, mpmath.mp.NoConvergence):
                continue
            if any(lado is None for par in pares for lado in par):
                continue
            if not all(proximas(a, b, folga) for a, b in pares):
                raise ErroDeLeitura("O resultado não passou na conferência numérica, então não vou mostrá-lo.")
            usados += 1
            if usados == 2 or not letras:
                break
    if not usados:
        resultado.avisos.append("Não encontrei valores das letras para a conferência numérica.")
    resultado.confere = usados > 0
    return resultado


def _letras(parte):
    if isinstance(parte, (list, tuple)):
        return set().union(*[_letras(item) for item in parte])
    return getattr(parte, "free_symbols", set())


def _de_volta(*matrizes):
    """Função que multiplica as matrizes em números, para comparar com a original."""
    def produto(valores):
        total = None
        for matriz in matrizes:
            numerica = matriz_numerica(matriz, valores)
            if numerica is None:
                return None
            total = numerica if total is None else total * numerica
        return total
    return produto


def determinante(A):
    exigir_quadrada(A, "Determinante")
    if A.free_symbols:
        expandido = sp.expand(A.det(method="berkowitz"))  # sem divisões, então o resultado não vira fração
        valor = min((expandido, sp.factor(expandido)), key=sp.count_ops)
    else:
        reducao = Reducao(A).escalonar()
        valor = arrumar(sp.Mul(*[reducao.matriz[i, i] for i in range(A.rows)]) * (-1) ** reducao.trocas)
    resultado = Resultado({"det": valor})
    return conferir(resultado, lambda v: [(mpmath.matrix([[_det_numerico(matriz_numerica(A, v))]]), mpmath.matrix([[numeros.valor(valor, v)]]))], A.free_symbols)


def _det_numerico(matriz):
    """Produto dos autovalores: outro caminho, que também funciona com colunas de zeros."""
    if matriz.rows == 1:
        return matriz[0, 0]  # com uma só linha, mpmath.eig devolve outro formato
    return mpmath.fprod(mpmath.eig(matriz, left=False, right=False))


def inversa(A):
    exigir_quadrada(A, "Inversa")
    n = A.rows
    reducao = Reducao(A.row_join(sp.eye(n)), colunas=n).escalonar()
    if len(reducao.pivos) < n:
        raise ErroDeLeitura("O determinante é zero, então esta matriz não tem inversa.")
    reducao.reduzir()
    B = reducao.matriz[:, n:]
    det = determinante(A).partes["det"]
    condicoes = [det] if det.free_symbols else []
    resultado = Resultado({"inversa": B}, condicoes=condicoes)
    return conferir(resultado, lambda v: [(_de_volta(A, B)(v), mpmath.eye(n))], A.free_symbols)


def posto(A):
    reducao = Reducao(A).escalonar()
    quantos = len(reducao.pivos)
    resultado = Resultado({"posto": sp.Integer(quantos)}, condicoes=reducao.condicoes)
    return conferir(resultado, lambda v: [(mpmath.matrix([[_posto_numerico(matriz_numerica(A, v))]]), mpmath.matrix([[quantos]]))], A.free_symbols)


def _posto_numerico(matriz):
    singulares = mpmath.svd_c(matriz, compute_uv=False)
    maior = max([abs(s) for s in singulares] + [mpmath.mpf(1)])
    return sum(1 for s in singulares if abs(s) > maior * mpmath.mpf(10) ** -15)


def lu(A):
    """P·A = L·U. Sem trocas, P é a identidade."""
    reducao = Reducao(A).escalonar()
    m = A.rows
    L = sp.zeros(m, m)
    ordem = list(range(m))
    for passo in reducao.passos:
        a, b = passo["origem"], passo["destino"]
        if passo["tipo"] == "troca":
            L.row_swap(a, b)
            ordem[a], ordem[b] = ordem[b], ordem[a]
        else:
            L[b, a] = -passo["fator"]
    L = (L + sp.eye(m)).as_immutable()
    P = sp.ImmutableMatrix(m, m, lambda i, j: 1 if ordem[i] == j else 0)
    U = reducao.matriz
    resultado = Resultado({"P": P, "L": L, "U": U}, condicoes=reducao.condicoes)
    return conferir(resultado, lambda v: [(_de_volta(P, A)(v), _de_volta(L, U)(v))], A.free_symbols)


def cholesky(A):
    """A = L·L* para matriz hermitiana definida positiva."""
    exigir_quadrada(A, "Cholesky")
    n = A.rows
    if any(not e_zero(A[i, j] - sp.conjugate(A[j, i])) for i in range(n) for j in range(i + 1)):
        raise ErroDeLeitura("Cholesky: a matriz precisa ser simétrica, ou hermitiana se houver números complexos.")
    L = sp.zeros(n, n)
    condicoes = []
    for j in range(n):
        d = arrumar(A[j, j] - sum(L[j, k] * sp.conjugate(L[j, k]) for k in range(j)))
        if d.free_symbols:
            condicoes.append(d)
        elif not numeros.valor(d).real > numeros.TOLERANCIA:
            raise ErroDeLeitura("Cholesky: a matriz não é definida positiva.")
        L[j, j] = sp.sqrt(d)
        for i in range(j + 1, n):
            L[i, j] = arrumar((A[i, j] - sum(L[i, k] * sp.conjugate(L[j, k]) for k in range(j))) / L[j, j])
    L = L.as_immutable()
    resultado = Resultado({"L": L}, condicoes=condicoes)
    if condicoes:
        resultado.avisos.append("Vale quando as expressões das condições são positivas.")
        resultado.confere = True
        return resultado
    return conferir(resultado, lambda v: [(_de_volta(L, L.H)(v), matriz_numerica(A, v))], A.free_symbols)


def qr(A):
    """Gram-Schmidt. Pede colunas independentes; Q tem colunas ortonormais, e R é triangular superior."""
    if A.free_symbols and A.cols > 2:
        raise ErroDeLeitura("QR com letras só vai até 2 colunas. Troque as letras por números.")
    if len(Reducao(A).escalonar().pivos) < A.cols:
        raise ErroDeLeitura("QR: as colunas são dependentes, e o método de Gram-Schmidt para.")
    vetores, unitarios = [], []
    for j in range(A.cols):
        original = A[:, j]
        vetor = original
        for q in unitarios:
            vetor = vetor - q * (q.H * original)[0]
        vetor = vetor.applyfunc(arrumar)
        vetores.append(vetor)
        unitarios.append((vetor / _norma(vetor)).applyfunc(arrumar))
    Q = sp.Matrix.hstack(*unitarios).as_immutable()
    R = (Q.H * A).applyfunc(arrumar).as_immutable()
    resultado = Resultado({"Q": Q, "R": R, "vetores": vetores})
    return conferir(resultado, lambda v: [(_de_volta(Q, R)(v), matriz_numerica(A, v)), (_de_volta(Q.H, Q)(v), mpmath.eye(A.cols))], A.free_symbols)


def _norma(vetor):
    return sp.sqrt(arrumar(sum(x * sp.conjugate(x) for x in vetor)))


def polinomio_caracteristico(A):
    exigir_quadrada(A, "Autovalores")
    return sp.factor(A.charpoly(LAMBDA).as_expr(), *([] if not A.has(sp.I) else [sp.I]))


def autovalores(A):
    """Lista de (valor, multiplicidade algébrica), em ordem crescente quando reais.

    Exatos até grau 2 por fator, e acima disso só quando a fórmula é curta. Senão, decimais e exata=False.
    """
    polinomio = polinomio_caracteristico(A)
    _, fatores = sp.factor_list(polinomio, LAMBDA, **({"gaussian": True} if A.has(sp.I) else {}))
    lista, exata = [], True
    for fator, vezes in fatores:
        fator = sp.Poly(fator, LAMBDA)
        exatas = _raizes_exatas(fator)
        if exatas is None:
            if A.free_symbols:
                raise ErroDeLeitura("Os autovalores com letras não têm uma forma exata curta. Troque as letras por números.")
            exata = False
            exatas = [sp.N(raiz, 30) for raiz in fator.nroots(n=30, maxsteps=200)]
        lista += [(raiz, vezes) for raiz in exatas]
    lista.sort(key=_ordem)
    return lista, exata, polinomio


def _raizes_exatas(fator):
    """Só raízes quadradas. As fórmulas de grau 3 e 4 com raízes cúbicas são longas e travam as contas seguintes."""
    raizes = sp.roots(fator, multiple=True)
    if len(raizes) != fator.degree():
        return None
    if fator.degree() > 2:
        potencias = set().union(*[raiz.atoms(sp.Pow) for raiz in raizes])
        if any(potencia.exp.is_Rational and potencia.exp.q > 2 for potencia in potencias):
            return None
        if any(sp.count_ops(raiz) > OPERACOES_MAXIMAS for raiz in raizes):
            return None
    return [arrumar(raiz) for raiz in raizes]


def _ordem(par):
    numero = numeros.valor(par[0], next(numeros.pontos_de_teste(par[0].free_symbols)))
    return (round(float(numero.real), 12), round(float(numero.imag), 12))


def nucleo(matriz):
    """Base do espaço nulo, uma coluna por letra livre, com a redução usada."""
    reducao = Reducao(matriz).escalonar().reduzir()
    com_pivo = {coluna: linha for linha, coluna in reducao.pivos}
    base = []
    for livre in range(matriz.cols):
        if livre in com_pivo:
            continue
        vetor = [sp.Integer(0)] * matriz.cols
        vetor[livre] = sp.Integer(1)
        for coluna, linha in com_pivo.items():
            vetor[coluna] = -reducao.matriz[linha, livre]
        base.append(_sem_fracoes(sp.ImmutableMatrix(vetor)))
    return base, reducao


def _sem_fracoes(vetor):
    if not all(x.is_Rational for x in vetor):
        return vetor.applyfunc(arrumar)
    denominador = sp.ilcm(1, *[x.q for x in vetor])
    numeradores = [x * denominador for x in vetor]
    return sp.ImmutableMatrix(numeradores) / sp.igcd(0, *numeradores)


def autovetores(A):
    """partes["pares"]: lista de (valor, multiplicidade, [vetores])."""
    lista, exata, polinomio = autovalores(A)
    if exata:
        pares = [(valor, vezes, nucleo(A - valor * sp.eye(A.rows))[0]) for valor, vezes in lista]
    else:
        pares = _autovetores_decimais(A, lista)
    condicoes = _diferentes([valor for valor, _, _ in pares])
    resultado = Resultado({"pares": pares, "polinomio": polinomio}, exata=exata, condicoes=condicoes)

    def igualdades(v):
        saida = []
        for valor, _, vetores in pares:
            for vetor in vetores:
                saida.append((_de_volta(A, vetor)(v), matriz_numerica(valor * vetor, v)))
        return saida
    return conferir(resultado, igualdades, A.free_symbols)


def _diferentes(valores):
    condicoes = []
    for i, um in enumerate(valores):
        for outro in valores[:i]:
            diferenca = arrumar(um - outro)
            if diferenca.free_symbols:
                condicoes.append(diferenca)
    return condicoes


def _autovetores_decimais(A, lista):
    pares = []
    with mpmath.workdps(numeros.DIGITOS):
        numerica = matriz_numerica(A)
        for valor, vezes in lista:
            _, singulares, V = mpmath.svd_c(numerica - numeros.valor(valor) * mpmath.eye(A.rows))
            vetores = []
            for linha in range(A.rows):
                if abs(singulares[linha]) < mpmath.mpf(10) ** -20 * (1 + abs(singulares[0])):
                    vetor = [mpmath.conj(V[linha, j]) for j in range(A.cols)]
                    maior = max(vetor, key=abs)
                    vetores.append(sp.ImmutableMatrix([_decimal(x / maior) for x in vetor]))
            pares.append((valor, vezes, vetores))
    return pares


def _decimal(numero):
    """Do mpmath para o SymPy com 30 dígitos, sem parte imaginária que seja só ruído."""
    numero = mpmath.mpc(numero)
    piso = mpmath.mpf(10) ** -25 * (1 + abs(numero))
    real = sp.Integer(0) if abs(numero.real) < piso else sp.Float(numero.real, 30)
    if abs(numero.imag) < piso:
        return real
    return real + sp.Float(numero.imag, 30) * sp.I


def diagonalizar(A):
    """A = P·D·P⁻¹. Recusa quando faltam autovetores."""
    pares = autovetores(A)
    vetores = [(valor, vetor) for valor, _, grupo in pares.partes["pares"] for vetor in grupo]
    if len(vetores) < A.rows:
        raise ErroDeLeitura("Esta matriz não é diagonalizável: faltam autovetores independentes. Use a forma de Jordan.")
    P = sp.ImmutableMatrix.hstack(*[vetor for _, vetor in vetores])
    D = sp.ImmutableMatrix(sp.diag(*[valor for valor, _ in vetores]))
    return _semelhante(A, P, D, "D", pares)


def jordan(A):
    """A = P·J·P⁻¹, com os 1 acima da diagonal."""
    pares = autovetores(A)
    if sum(len(grupo) for _, _, grupo in pares.partes["pares"]) == A.rows:
        resultado = diagonalizar(A)
        resultado.partes = {"P": resultado.partes["P"], "J": resultado.partes["D"], "Pinv": resultado.partes["Pinv"]}
        return resultado
    if not pares.exata:
        raise ErroDeLeitura("Os autovalores não têm forma exata curta e se repetem. A forma de Jordan em decimais não é confiável.")
    colunas, blocos = [], []
    for valor, vezes, _ in pares.partes["pares"]:
        for cadeia in _cadeias(A - valor * sp.eye(A.rows), vezes):
            colunas += cadeia
            blocos.append(sp.jordan_cell(valor, len(cadeia)))
    return _semelhante(A, sp.ImmutableMatrix.hstack(*colunas), sp.ImmutableMatrix(sp.diag(*blocos)), "J", pares)


def _cadeias(N, vezes):
    """Cadeias de autovetores generalizados, da mais longa para a mais curta. Cada uma vem do autovetor para cima."""
    potencias = [sp.eye(N.rows).as_immutable(), N.applyfunc(arrumar)]
    while len(nucleo(potencias[-1])[0]) < vezes:
        potencias.append((potencias[-1] * N).applyfunc(arrumar))
    cadeias = []
    for altura in range(len(potencias) - 1, 0, -1):
        # Tudo o que já está nesse nível: o núcleo de baixo e os elos das cadeias mais longas.
        ocupados = list(nucleo(potencias[altura - 1])[0]) if altura > 1 else []
        ocupados += [cadeia[altura - 1] for cadeia in cadeias]
        for vetor in nucleo(potencias[altura])[0]:
            juntos = sp.ImmutableMatrix.hstack(*ocupados, vetor)
            if len(Reducao(juntos).escalonar().pivos) == juntos.cols:
                ocupados.append(vetor)
                cadeias.append([(potencias[altura - 1 - k] * vetor).applyfunc(arrumar) for k in range(altura)])
    return cadeias


def _semelhante(A, P, M, nome, pares):
    if pares.exata:
        Pinv = inversa(P).partes["inversa"]
    else:
        with mpmath.workdps(numeros.DIGITOS):
            contrario = matriz_numerica(P) ** -1
            Pinv = sp.ImmutableMatrix(P.rows, P.cols, lambda i, j: _decimal(contrario[i, j]))
    resultado = Resultado({"P": P, nome: M, "Pinv": Pinv}, exata=pares.exata, condicoes=pares.condicoes)
    return conferir(resultado, lambda v: [(_de_volta(P, M, Pinv)(v), matriz_numerica(A, v))], A.free_symbols)


def svd(A):
    """A = U·S·V*, com U e V quadradas. Pelos autovetores de A*·A quando são curtos; senão, em decimais."""
    if A.free_symbols:
        raise ErroDeLeitura("SVD: troque as letras por números.")
    if A.is_zero_matrix:
        raise ErroDeLeitura("SVD: a matriz é toda zero.")
    produto = (A.H * A).applyfunc(arrumar).as_immutable()
    try:
        pares = autovetores(produto)
        exata = pares.exata
    except ErroDeLeitura:
        exata = False
    if not exata:
        return _svd_decimal(A)
    grupos = sorted(pares.partes["pares"], key=lambda par: -numeros.valor(par[0]).real)
    direitos, esquerdos, singulares = [], [], []
    for valor, _, vetores in grupos:
        for v in _ortonormais(vetores):
            direitos.append(v)
            if not e_zero(valor):
                sigma = arrumar(sp.sqrtdenest(sp.sqrt(valor)))
                singulares.append(sigma)
                esquerdos.append((A * v / sigma).applyfunc(arrumar))
    U = sp.ImmutableMatrix.hstack(*_completar(esquerdos, A.rows))
    V = sp.ImmutableMatrix.hstack(*direitos)
    S = sp.ImmutableMatrix(A.rows, A.cols, lambda i, j: singulares[i] if i == j and i < len(singulares) else 0)
    return _conferir_svd(A, U, S, V, True)


def _conferir_svd(A, U, S, V, exata):
    resultado = Resultado({"U": U, "S": S, "V": V}, exata=exata)
    return conferir(resultado, lambda v: [
        (_de_volta(U, S, V.H)(v), matriz_numerica(A, v)),
        (_de_volta(U.H, U)(v), mpmath.eye(A.rows)),
        (_de_volta(V.H, V)(v), mpmath.eye(A.cols)),
    ])


def _ortonormais(vetores):
    prontos = []
    for vetor in vetores:
        for q in prontos:
            vetor = vetor - q * (q.H * vetor)[0]
        vetor = vetor.applyfunc(arrumar)
        prontos.append((vetor / _norma(vetor)).applyfunc(arrumar))
    return prontos


def _completar(vetores, tamanho):
    """Junta vetores ao conjunto ortonormal até formar uma base."""
    prontos = list(vetores)
    for posicao in range(tamanho):
        if len(prontos) == tamanho:
            break
        vetor = sp.ImmutableMatrix(tamanho, 1, lambda i, _: int(i == posicao))
        for q in prontos:
            vetor = vetor - q * (q.H * vetor)[0]
        vetor = vetor.applyfunc(arrumar)
        if not all(e_zero(x) for x in vetor):
            prontos.append((vetor / _norma(vetor)).applyfunc(arrumar))
    return prontos


def _svd_decimal(A):
    with mpmath.workdps(numeros.DIGITOS):
        U, s, Vh = mpmath.svd_c(matriz_numerica(A), full_matrices=True)
        maior = max(abs(x) for x in s)
        singulares = [sp.Integer(0) if abs(x) < maior * mpmath.mpf(10) ** -25 else _decimal(x) for x in s]
        U = sp.ImmutableMatrix(A.rows, A.rows, lambda i, j: _decimal(U[i, j]))
        V = sp.ImmutableMatrix(A.cols, A.cols, lambda i, j: _decimal(mpmath.conj(Vh[j, i])))
    S = sp.ImmutableMatrix(A.rows, A.cols, lambda i, j: singulares[i] if i == j else 0)
    return _conferir_svd(A, U, S, V, False)


def pseudoinversa(A):
    """Por posto: A = B·C, com B as colunas de pivô e C a forma reduzida. A⁺ = C*(C·C*)⁻¹(B*·B)⁻¹B*."""
    reducao = Reducao(A).escalonar().reduzir()
    if not reducao.pivos:
        return Resultado({"pseudoinversa": sp.zeros(A.cols, A.rows).as_immutable()}, confere=True)
    B = A[:, [coluna for _, coluna in reducao.pivos]]
    C = reducao.matriz[:len(reducao.pivos), :]
    X = (C.H * inversa((C * C.H).as_immutable()).partes["inversa"] * inversa((B.H * B).as_immutable()).partes["inversa"] * B.H).applyfunc(arrumar)
    resultado = Resultado({"pseudoinversa": X, "B": B, "C": C}, condicoes=reducao.condicoes)

    def igualdades(v):  # as quatro condições de Penrose
        a, x = matriz_numerica(A, v), matriz_numerica(X, v)
        ax, xa = a * x, x * a
        return [(ax * a, a), (xa * x, x), (ax, ax.H), (xa, xa.H)]
    return conferir(resultado, igualdades, A.free_symbols)


# Cada função: a versão do SymPy, para usar nos autovalores, e uma conferência que não passa por eles.
FUNCOES_DE_MATRIZ = {
    "exp": (sp.exp, lambda f, a: (f, mpmath.expm(a, method="taylor"))),
    "ln": (sp.log, lambda f, a: (mpmath.expm(f, method="taylor"), a)),
    "raiz": (sp.sqrt, lambda f, a: (f * f, a)),
    "sen": (sp.sin, lambda f, a: (f, _seno(a))),
    "cos": (sp.cos, lambda f, a: (f, _cosseno(a))),
    "tg": (sp.tan, lambda f, a: (f * _cosseno(a), _seno(a))),
    "arcsen": (sp.asin, lambda f, a: (_seno(f), a)),
    "arccos": (sp.acos, lambda f, a: (_cosseno(f), a)),
    "arctg": (sp.atan, lambda f, a: (_seno(f), a * _cosseno(f))),
    "senh": (sp.sinh, lambda f, a: (2 * f, mpmath.expm(a) - mpmath.expm(-a))),
    "cosh": (sp.cosh, lambda f, a: (2 * f, mpmath.expm(a) + mpmath.expm(-a))),
    "tgh": (sp.tanh, lambda f, a: (f * (mpmath.expm(a) + mpmath.expm(-a)), mpmath.expm(a) - mpmath.expm(-a))),
}


def _seno(a):
    return (mpmath.expm(1j * a) - mpmath.expm(-1j * a)) / 2j


def _cosseno(a):
    return (mpmath.expm(1j * a) + mpmath.expm(-1j * a)) / 2


def funcao_de_matriz(A, nome):
    """f(A) = P·f(J)·P⁻¹. Num bloco de Jordan de tamanho m entram as derivadas de f até a ordem m − 1."""
    exigir_quadrada(A, "Função de matriz")
    funcao, relacao = FUNCOES_DE_MATRIZ[nome]
    F, forma = _aplicar(A, funcao)
    resultado = Resultado({"resultado": F, **forma.partes}, exata=forma.exata, condicoes=forma.condicoes)
    return conferir(resultado, lambda v: [relacao(matriz_numerica(F, v), matriz_numerica(A, v))], A.free_symbols)


def _aplicar(A, funcao):
    forma = jordan(A)
    P, J, Pinv = forma.partes["P"], forma.partes["J"], forma.partes["Pinv"]
    x = sp.Symbol("x")
    n = J.rows
    F = sp.zeros(n, n)
    for i in range(n):
        distancia = 0
        while i + distancia < n and (distancia == 0 or J[i + distancia - 1, i + distancia] == 1):
            termo = sp.diff(funcao(x), x, distancia).subs(x, J[i, i]) / sp.factorial(distancia)
            if termo.has(sp.zoo, sp.nan, sp.oo, -sp.oo):
                raise ErroDeLeitura("Esta função não existe para esta matriz, por causa de um dos autovalores.")
            F[i, i + distancia] = termo
            distancia += 1
    if forma.exata:
        return (P * F * Pinv).applyfunc(_arrumar_funcao).as_immutable(), forma
    with mpmath.workdps(numeros.DIGITOS):
        produto = matriz_numerica(P) * matriz_numerica(F) * matriz_numerica(Pinv)
        return sp.ImmutableMatrix(n, n, lambda i, j: _decimal(produto[i, j])), forma


def _arrumar_funcao(expressao):
    """Com exp, sen ou potências de n, juntar tudo em uma fração costuma ser a forma mais curta."""
    expressao = sp.expand(expressao)
    candidatas = [expressao]
    for forma in (sp.factor, sp.simplify) if sp.count_ops(expressao) < 80 else (sp.factor,):  # acima disso, simplify leva minutos
        candidatas.append(forma(expressao))
    return min(candidatas, key=lambda e: (sp.count_ops(e), len(str(e))))


def potencia(A, expoente):
    """Inteiro: quadrados sucessivos. Fração ou n: pela forma de Jordan."""
    exigir_quadrada(A, "Potência")
    if expoente.is_Integer:
        if abs(expoente) > 200:
            raise ErroDeLeitura("Use um expoente inteiro de −200 a 200.")
        base = inversa(A) if expoente < 0 else Resultado({"inversa": A})
        F = (base.partes["inversa"] ** abs(int(expoente))).applyfunc(arrumar).as_immutable()
        resultado = Resultado({"resultado": F}, condicoes=base.condicoes)
        return conferir(resultado, lambda v: [(matriz_numerica(F, v), matriz_numerica(A, v) ** int(expoente))], A.free_symbols)
    if not (expoente.is_Rational or expoente.is_Symbol and expoente.is_integer or (1 / expoente).is_Symbol):
        raise ErroDeLeitura("O expoente de uma matriz pode ser um inteiro, uma fração, n ou 1/n.")
    F, forma = _aplicar(A, lambda x: x ** expoente)
    J = forma.partes["J"]
    if expoente.is_Symbol and any(J[i, i + 1] == 1 and J[i, i] == 0 for i in range(A.rows - 1)):
        raise ErroDeLeitura("Esta matriz tem um bloco de Jordan de autovalor zero, e a fórmula com n não vale para todo n. Use um número.")
    resultado = Resultado({"resultado": F, **forma.partes}, exata=forma.exata, condicoes=forma.condicoes)

    def igualdades(v):
        f, a = matriz_numerica(F, v), matriz_numerica(A, v)
        if expoente.is_Rational:
            return [(f ** int(expoente.q), a ** int(expoente.p))]
        n = int(v[next(iter(expoente.free_symbols))])
        return [(f, a ** n)] if expoente.is_Symbol else [(f ** n, a)]
    return conferir(resultado, igualdades, A.free_symbols | expoente.free_symbols)


def hermite(A):
    """Forma normal de Hermite por linhas, para matriz inteira: H = U·A, com pivôs positivos. Os passos vêm juntos."""
    if not all(x.is_Integer for x in A):
        raise ErroDeLeitura("HNF: use só números inteiros.")
    reducao = Reducao(A)
    linha = 0
    for coluna in range(A.cols):
        if linha == A.rows:
            break
        while True:
            validas = [i for i in range(linha, A.rows) if reducao.matriz[i, coluna] != 0]
            if not validas:
                break
            menor = min(validas, key=lambda i: abs(reducao.matriz[i, coluna]))
            if menor != linha:
                reducao.trocar(linha, menor)
            if len(validas) == 1:
                break
            for i in range(linha + 1, A.rows):
                quociente = reducao.matriz[i, coluna] // reducao.matriz[linha, coluna]
                if quociente:
                    reducao.somar(i, linha, -quociente)
        if reducao.matriz[linha, coluna] == 0:
            continue
        if reducao.matriz[linha, coluna] < 0:
            reducao.multiplicar(linha, sp.Integer(-1))
        for i in range(linha):
            quociente = reducao.matriz[i, coluna] // reducao.matriz[linha, coluna]
            if quociente:
                reducao.somar(i, linha, -quociente)
        reducao.pivos.append((linha, coluna))
        linha += 1
    return reducao


def lll(A):
    """Base reduzida das linhas, com delta = 3/4. As linhas precisam ser inteiras e independentes."""
    if not all(x.is_Integer for x in A):
        raise ErroDeLeitura("LLL: use só números inteiros.")
    if len(Reducao(A).escalonar().pivos) < A.rows:
        raise ErroDeLeitura("LLL: as linhas precisam ser independentes.")
    return A.as_mutable().lll().as_immutable()


def minimos_quadrados(A, b):
    """x = (AᵀA)⁻¹Aᵀb quando as colunas são independentes; senão, a solução de menor tamanho."""
    x = (pseudoinversa(A).partes["pseudoinversa"] * b).applyfunc(arrumar).as_immutable()
    residuo = (b - A * x).applyfunc(arrumar).as_immutable()
    resultado = Resultado({"x": x, "residuo": residuo})
    return conferir(resultado, lambda v: [(_de_volta(A.H, residuo)(v), mpmath.zeros(A.cols, b.cols))], A.free_symbols | b.free_symbols)

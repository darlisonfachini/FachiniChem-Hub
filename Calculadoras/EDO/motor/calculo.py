"""Contas de derivada e integral, com conferência numérica. Sem tela e sem textos dos passos."""
import math

import mpmath
import sympy as sp
from sympy.integrals.manualintegrate import integral_steps

PONTOS_DE_TESTE = ["0.37", "1.63", "-0.71", "2.9", "-2.3", "0.08", "7.1", "4.3", "-5.9", "12.7"]
# Só entram quando os de cima ficam fora do domínio, como em √(x − 20).
PONTOS_DISTANTES = ["25.3", "-31.7", "120.9", "-140.3", "1013.7", "-1017.1"]
TOLERANCIA = 1e-8


def derivar(funcao, variaveis):
    """Deriva em cada variável, na ordem da lista."""
    resultado = funcao
    for variavel in variaveis:
        resultado = sp.diff(resultado, variavel)
    return arrumar(resultado)


def arrumar(expressao):
    """A forma mais curta entre as simplificações comuns, sem trocar as funções que a pessoa escreveu."""
    candidatas = [expressao]
    if expressao.has(sp.sign):  # sgn(x)/|x| = 1/x
        candidatas.append(sp.simplify(expressao.replace(sp.sign, lambda u: sp.Abs(u) / u)))
    for simplificar in (sp.simplify, sp.factor, sp.expand, sp.trigsimp):
        try:
            forma = simplificar(expressao)
        except Exception:  # uma simplificação que falha não pode derrubar a conta
            continue
        if _funcoes(forma) <= _funcoes(expressao):
            candidatas.append(forma)
    return min(candidatas, key=lambda forma: (sp.count_ops(forma), len(str(forma))))


def _funcoes(expressao):
    return {termo.func for termo in expressao.atoms(sp.Function)}


def regra_de(funcao, variavel):
    """A árvore de regras do SymPy, ou None quando ele não tem todos os passos."""
    regra = integral_steps(funcao, variavel)
    return None if regra.contains_dont_know() else regra


def primitiva(funcao, variavel):
    """Devolve (primitiva sem o +C, árvore de regras ou None), já conferida. (None, None): sem forma fechada.

    A primitiva sai dos próprios passos, para a resposta e os cartões nunca divergirem.
    Quando os passos não passam na conferência, vale a integração direta, sem cartões.
    """
    regra = regra_de(funcao, variavel)
    if regra:
        resultado = _aceitar(regra.eval(), funcao, variavel)
        if resultado is not None:
            return resultado, regra
    return _aceitar(sp.integrate(funcao, variavel), funcao, variavel), None


def _aceitar(resultado, funcao, variavel):
    if resultado.has(sp.Integral, sp.RootSum):
        return None
    resultado = com_modulo(sp.piecewise_fold(resultado), funcao)
    situacao, _ = conferir_primitiva(resultado, funcao, variavel)
    return resultado if situacao == "certo" else None


def com_modulo(resultado, funcao):
    """Escreve ln|u| no lugar de ln(u), menos nos logaritmos que já estavam na função e quando u é sempre positivo."""
    da_funcao = {termo.args[0] for termo in sp.sympify(funcao).atoms(sp.log)}

    def trocar(argumento):
        if argumento in da_funcao or not argumento.free_symbols or _sempre_positivo(argumento):
            return sp.log(argumento)
        return sp.log(sp.Abs(argumento))

    return sp.sympify(resultado).replace(sp.log, trocar)


def _sempre_positivo(expressao):
    if expressao.is_positive:
        return True
    letras = expressao.free_symbols
    if len(letras) != 1 or not expressao.is_polynomial(*letras) or sp.degree(expressao) != 2:
        return False
    return bool(sp.discriminant(expressao) < 0 and expressao.subs(letras.pop(), 0) > 0)


def valor(expressao, valores):
    """Número real da expressão, ou None fora do domínio."""
    try:
        numero = complex(sp.N(expressao.subs(valores), 20))
    except (TypeError, ValueError, ZeroDivisionError, OverflowError):
        return None
    if not (math.isfinite(numero.real) and math.isfinite(numero.imag)):
        return None
    if abs(numero.imag) > TOLERANCIA * (1 + abs(numero.real)):
        return None
    return numero.real


def parametros(expressao, variaveis):
    """Letras que não são variáveis, em ordem alfabética."""
    return sorted(expressao.free_symbols - set(variaveis), key=str)


def valores_de_teste(expressao, variaveis):
    """Um valor positivo e diferente para cada parâmetro."""
    letras = parametros(expressao, variaveis)
    return {letra: sp.Rational(13 + 4 * posicao, 10) for posicao, letra in enumerate(letras)}


def conferir_primitiva(resultado, funcao, variavel):
    """Compara a derivada da primitiva com a função em vários pontos.

    Devolve ("certo" | "diferente" | "sem pontos", quantidade de pontos usados).
    """
    derivada = sp.diff(resultado, variavel)
    fixos = valores_de_teste(funcao, [variavel])
    usados = 0
    for ponto in PONTOS_DE_TESTE + PONTOS_DISTANTES:
        if usados >= 2 and ponto in PONTOS_DISTANTES:
            break
        valores = {**fixos, variavel: sp.Rational(ponto)}
        esperado = valor(funcao, valores)
        obtido = valor(derivada, valores)
        if obtido is None and esperado is not None:
            obtido = derivada_numerica(resultado, [variavel], valores)
        if esperado is None or obtido is None:
            continue
        if abs(esperado - obtido) > TOLERANCIA * (1 + abs(esperado)):
            return "diferente", usados
        usados += 1
    return ("certo" if usados >= 2 else "sem pontos"), usados


def iguais(primeira, segunda):
    """Compara duas expressões com números. A comparação algébrica do SymPy pode falhar em expressões iguais."""
    if primeira == segunda:
        return True
    letras = sorted(primeira.free_symbols | segunda.free_symbols, key=str)
    usados = 0
    for ponto in PONTOS_DE_TESTE:
        valores = {letra: sp.Rational(ponto) + sp.Rational(posicao, 7) for posicao, letra in enumerate(letras)}
        um, outro = valor(primeira, valores), valor(segunda, valores)
        if um is None or outro is None:
            continue
        if abs(um - outro) > TOLERANCIA * (1 + abs(um)):
            return False
        usados += 1
    return usados >= 2 or (usados == 1 and not letras)


def derivada_numerica(funcao, variaveis, valores):
    """Derivada por diferenças, sem usar o resultado exato. None fora do domínio."""
    ordem = [variaveis.count(letra) for letra in dict.fromkeys(variaveis)]
    letras = list(dict.fromkeys(variaveis))
    fixos = {letra: numero for letra, numero in valores.items() if letra not in letras}
    funcao_numerica = sp.lambdify(letras, funcao.subs(fixos), "mpmath")
    ponto = tuple(mpmath.mpf(str(sp.N(valores[letra], 30))) for letra in letras)
    try:
        with mpmath.workdps(30):
            numero = mpmath.diff(funcao_numerica, ponto, tuple(ordem))
    except (ValueError, ZeroDivisionError, TypeError, NameError):
        return None
    return _real(numero)


def integral_numerica(funcao, limites, valores=None):
    """Integral definida, simples, dupla ou tripla, por quadratura.

    limites: (variável, inferior, superior), de dentro para fora. Devolve (número, erro estimado).
    Só chame depois de saber que a integral converge: a quadratura não percebe divergência.
    """
    valores = valores or {}
    funcao = funcao.subs(valores)
    ordem = list(reversed(limites))
    letras = [variavel for variavel, _, _ in ordem]
    integrando = sp.lambdify(letras, funcao, "mpmath")
    bordas = []
    for posicao, (_, inferior, superior) in enumerate(ordem):
        de_fora = letras[:posicao]
        par = (sp.sympify(inferior).subs(valores), sp.sympify(superior).subs(valores))
        bordas.append(sp.lambdify(de_fora, par, "mpmath"))
    quinas = [termo.args[0] for termo in funcao.atoms(sp.Abs, sp.sign)]
    por_camada = [[sp.lambdify(letras[:posicao + 1], quina, "mpmath") for quina in quinas
                   if quina.has(letra) and quina.free_symbols <= set(letras[:posicao + 1])]
                  for posicao, letra in enumerate(letras)]
    maior_erro = mpmath.mpf(0)

    def camada(posicao, de_fora):
        nonlocal maior_erro
        if posicao == len(ordem):
            return integrando(*de_fora)
        partes = _partir_nas_quinas([lambda t, fn=fn: fn(*de_fora, t) for fn in por_camada[posicao]],
                                    *bordas[posicao](*de_fora))
        numero, erro = mpmath.quad(lambda t: camada(posicao + 1, (*de_fora, t)), partes, error=True, maxdegree=6)
        maior_erro = max(maior_erro, erro)
        return numero

    precisao = 15 if len(limites) == 1 else 10
    with mpmath.workdps(precisao):
        numero = camada(0, ())
    return _real(numero), float(maior_erro)


def _partir_nas_quinas(funcoes, inferior, superior, divisoes=200):
    """Extremos do intervalo e, entre eles, os zeros do que está dentro de | |. A quadratura erra em quinas."""
    if not funcoes or inferior == superior:
        return [inferior, superior]
    a, b = (mpmath.mpf(ponta) for ponta in (inferior, superior))
    finito = mpmath.isfinite(a) and mpmath.isfinite(b)
    de, ate = (a, b) if finito else (mpmath.atan(a), mpmath.atan(b))
    achados = set()
    for funcao in funcoes:
        def altura(s):
            return _calcular(funcao, s if finito else mpmath.tan(s))

        # Grade deslocada, para uma quina não cair bem em cima de um ponto dela.
        grade = [de + (ate - de) * (i + mpmath.mpf("0.3719")) / divisoes for i in range(divisoes)]
        grade = [de + (ate - de) * mpmath.mpf("1e-9")] + grade
        valores = [altura(s) for s in grade]
        for s1, y1, s2, y2 in zip(grade, valores, grade[1:], valores[1:]):
            if y1 is None or y2 is None or y1 * y2 >= 0:
                continue
            for _ in range(60):
                meio = (s1 + s2) / 2
                y = altura(meio)
                if y is None or y == 0:
                    s1 = s2 = meio
                    break
                s1, s2 = (meio, s2) if y * y1 > 0 else (s1, meio)
            achados.add((s1 + s2) / 2 if finito else mpmath.tan((s1 + s2) / 2))
    return [a, *sorted(achados, reverse=a > b), b]


def _real(numero):
    numero = complex(numero)
    if not math.isfinite(numero.real) or abs(numero.imag) > 1e-8 * (1 + abs(numero.real)):
        return None
    return numero.real


def definida(funcao, limites):
    """Integral exata, camada por camada. Devolve ("certo" | "diverge" | "sem forma fechada", expressão)."""
    parcial = funcao
    for variavel, inferior, superior in limites:
        if inferior == superior:
            return "certo", sp.Integer(0)
        parcial = sp.integrate(parcial, (variavel, inferior, superior))
        if parcial.has(sp.nan, sp.zoo, sp.oo, -sp.oo, sp.AccumBounds):
            return "diverge", None
        if parcial.has(sp.Integral):
            return "sem forma fechada", None
    return "certo", arrumar(parcial)


def amostra(expressao, variavel, inicio, fim, quantidade=600):
    """Pontos [x, y] para o gráfico. y é None fora do domínio e nas assíntotas, para a linha se partir."""
    funcao = sp.lambdify(variavel, expressao, ["math", "mpmath"])
    pontos = []
    for posicao in range(quantidade + 1):
        x = inicio + (fim - inicio) * posicao / quantidade
        pontos.append([x, _calcular(funcao, x)])
    return _partir_nas_assintotas(pontos, funcao)


def _calcular(funcao, *argumentos):
    try:
        numero = complex(funcao(*argumentos))
    except (ValueError, ZeroDivisionError, OverflowError, TypeError):
        return None
    if not math.isfinite(numero.real) or abs(numero.imag) > 1e-9:
        return None
    return numero.real


def _partir_nas_assintotas(pontos, funcao):
    """Entre dois pontos de sinais opostos, uma função contínua passa perto de zero; em um polo, ela cresce."""
    partidos = [pontos[0]]
    for (x1, y1), (x2, y2) in zip(pontos, pontos[1:]):
        if y1 is not None and y2 is not None and y1 * y2 < 0 and _tem_polo(funcao, x1, y1, x2, y2):
            partidos.append([(x1 + x2) / 2, None])
        partidos.append([x2, y2])
    return partidos


def _tem_polo(funcao, x1, y1, x2, y2):
    limite = max(abs(y1), abs(y2))
    for _ in range(30):
        meio = (x1 + x2) / 2
        y = _calcular(funcao, meio)
        if y is None or abs(y) > 4 * limite:
            return True
        if y * y1 > 0:
            x1 = meio
        else:
            x2 = meio
    return False


def superficie(expressao, variavel_x, variavel_y, faixa_x, faixa_y, divisoes=30):
    """Grade z[j][i] para o gráfico 3D. None fora do domínio."""
    funcao = sp.lambdify((variavel_x, variavel_y), expressao, ["math", "mpmath"])
    grade = []
    for j in range(divisoes + 1):
        y = faixa_y[0] + (faixa_y[1] - faixa_y[0]) * j / divisoes
        linha = []
        for i in range(divisoes + 1):
            x = faixa_x[0] + (faixa_x[1] - faixa_x[0]) * i / divisoes
            linha.append(_calcular(funcao, x, y))
        grade.append(linha)
    return grade

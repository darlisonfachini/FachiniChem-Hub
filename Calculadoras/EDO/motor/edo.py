"""Junta leitura, classificação, método, conferência e solução numérica."""
import sympy as sp

import numerico
from calculo import valor
from classificar import classificar, isolar
from conferir_edo import conferir, conferir_condicoes, pode_ter_varias, valores_dos_parametros
from passos_edo import METODOS, SemFormaFechada, Solucao, aplicar_condicoes, solucoes_constantes


def com_letras_positivas(problema):
    """Letras que não são a função nem a variável valem como números positivos. A tela diz isso."""
    trocas = {letra: sp.Symbol(letra.name, positive=True) for letra in problema.parametros}
    problema.expressao = problema.expressao.subs(trocas)
    problema.esquerda = problema.esquerda.subs(trocas)
    problema.direita = problema.direita.subs(trocas)
    if problema.diferencial:
        problema.diferencial = tuple(parte.subs(trocas) for parte in problema.diferencial)
    problema.condicoes = [(ordem, onde, inicial.subs(trocas)) for ordem, onde, inicial in problema.condicoes]
    return problema


def solucao_geral(problema, metodo=None, reserva=True):
    """(Solucao conferida ou None, classificação). Sem método escolhido, usa o primeiro que der certo.

    reserva=False dispensa o dsolve, que não dá passos e pode levar minutos.
    """
    dados = classificar(problema)
    for opcao in dados["metodos"]:
        if metodo and opcao["nome"] != metodo or opcao["nome"] not in METODOS:
            continue
        try:
            solucao = METODOS[opcao["nome"]](problema, opcao)
        except (SemFormaFechada, ArithmeticError, NotImplementedError, ValueError, TypeError):
            continue
        solucao.situacao = conferir(problema, solucao.geral, solucao.constantes)[0]
        if solucao.situacao == "certo" or solucao.situacao == "em parte" and solucao.condicao:
            return solucao, dados
    if metodo or not reserva:
        return None, dados
    if problema.ordem >= 2 and not dados["linear"]:
        return None, dados
    return pelo_sympy(problema), dados


def pelo_sympy(problema):
    """Reserva, sem passos: o dsolve do SymPy. Ele perde soluções e às vezes devolve série; aqui se recusa o que não confere."""
    equacao, funcao = problema.como_funcao()
    try:
        achadas = sp.dsolve(equacao, funcao)
    except Exception:  # o dsolve falha de muitas formas: NotImplementedError, TypeError, IndexError...
        return None
    formas = []
    for achada in achadas if isinstance(achadas, list) else [achadas]:
        if achada.has(sp.Order, sp.Integral, sp.I):
            return None
        constantes = sorted((s for s in achada.free_symbols if s.name[:1] == "C" and s.name[1:].isdigit()), key=str)
        trocas = {c: sp.Symbol(f"C_{posicao + 1}", real=True) for posicao, c in enumerate(constantes)}
        forma = achada.rhs if achada.lhs == funcao else sp.Eq(achada.lhs - achada.rhs, 0)
        forma = forma.subs(trocas).subs(funcao, problema.y)
        if conferir(problema, forma, list(trocas.values()))[0] != "certo":
            return None
        formas.append((forma, list(trocas.values())))
    if not formas:
        return None
    solucao = Solucao("sem passos", formas[0][0], formas[0][1], [], situacao="certo")
    solucao.outras = [forma for forma, _ in formas[1:]]
    if problema.ordem == 1:  # y = c resolve quando a equação vale com y' = 0
        parada = sp.simplify(problema.expressao.subs(problema.derivada(1), 0))
        solucao.perdidas = [c for c in solucoes_constantes(parada, problema.y) if not c.has(problema.x)]
    return solucao


def solucao_particular(problema, solucao):
    """(solução que passa pelo ponto ou None, cartões, avisos)."""
    avisos = []
    ramos = isolar(problema) if problema.ordem == 1 else []
    if len(ramos) == 1 and pode_ter_varias(problema, ramos[0]):
        avisos.append("Neste ponto, a solução pode não ser única.")
    if solucao is None:
        return None, [], avisos
    if problema.ordem == 1:
        _, onde, inicial = problema.condicoes[0]
        for parada in solucao.perdidas:
            if conferir_condicoes(problema, parada) and conferir(problema, parada)[0] == "certo":
                return parada, [], avisos
    familias = [solucao]
    if solucao.metodo == "sem x":  # y = ±√(...): a condição escolhe o sinal
        familias += [Solucao(solucao.metodo, forma, solucao.constantes, []) for forma in getattr(solucao, "outras", [])]
    for particular, cartoes in [par for familia in familias for par in aplicar_condicoes(problema, familia)]:
        if not conferir_condicoes(problema, particular) or concorda_com_a_numerica(problema, particular) is False:
            continue
        if conferir(problema, particular)[0] in ("certo", "em parte"):
            if solucao.metodo in ("homogênea", "separável") and isinstance(particular,sp.Equality):
                from passos_edo import cartao, tex
                formas = explicitas(problema,particular)
                if len(formas)==1 and concorda_com_a_numerica(problema,formas[0]) is True:
                    cartoes.append(cartao("Escolher o ramo inicial",tex(particular),tex(problema.y)+"="+tex(formas[0]),
                        "A condição inicial seleciona o sinal da raiz no intervalo do ponto."))
                    particular = formas[0]
            return particular, cartoes, avisos
    return None, [], avisos


def curva_numerica(problema, fim, por_faixa=200):
    """(pontos, motivo) a partir das condições. Precisa de uma condição por ordem e de y⁽ⁿ⁾ isolável."""
    maior = problema.derivada(problema.ordem)
    raizes = isolar(problema) if problema.ordem == 1 else sp.solve(problema.expressao, maior)
    if len(raizes) != 1:
        return [], "a derivada tem mais de um valor"
    valores = valores_dos_parametros(problema)
    campo = numerico.campo_de(problema, valores, raizes[0])
    onde = valor(problema.condicoes[0][1], valores)
    inicial = [valor(sp.sympify(v), valores) for _, _, v in problema.condicoes]
    # Perto de uma raiz, a incerteza em x é amplificada em y. Mantemos a tolerância da conferência.
    return numerico.resolver(campo, onde, inicial, fim, precisao=1e-13, por_faixa=por_faixa)


def concorda_com_a_numerica(problema, solucao):
    """True, False, ou None quando a comparação não é possível. Olha perto do ponto, dos dois lados."""
    valores = valores_dos_parametros(problema)
    onde = valor(problema.condicoes[0][1], valores)
    comparados = 0
    for lado in (-1, 1):
        pontos, _ = curva_numerica(problema, onde + lado * 0.5, 20)
        for x, y, *_ in pontos[1:]:
            trocas = {**valores, problema.x: sp.Float(x, 17)}
            if isinstance(solucao, sp.Equality):
                numero = valor((solucao.lhs - solucao.rhs).subs(problema.y, sp.Float(y, 17)), trocas)
                diferenca = numero
            else:
                numero = valor(solucao, trocas)
                diferenca = None if numero is None else numero - y
            if diferenca is None or abs(y) > 1e4:
                break
            if abs(diferenca) > 1e-6 * (1 + abs(y)):
                return False
            comparados += 1
    return True if comparados else None


def casos_delta(problema):
    from classificar import coeficientes_lineares
    from passos_edo import constante
    dados = coeficientes_lineares(problema)
    if problema.ordem != 2 or not dados or dados[1] != 0:
        return []
    c,b,a = dados[0]
    x = problema.x
    delta = sp.factor(b*b-4*a*c)
    if delta.has(x) or delta.is_positive or delta.is_negative or delta.is_zero:
        return []
    u,v = constante(problema,1), constante(problema,2)
    meio = -b/(2*a)
    real = sp.sqrt(delta)/(2*a)
    imag = sp.sqrt(-delta)/(2*a)
    fator = sp.exp(meio*x)
    return [(delta, u*sp.exp((meio+real)*x)+v*sp.exp((meio-real)*x)),
            (delta, fator*(u+v*x)),
            (delta, fator*(u*sp.cos(imag*x)+v*sp.sin(imag*x)))]


def validar_ponto(problema):
    if not problema.condicoes:
        return
    ponto = problema.condicoes[0][1]
    trocas = {problema.x:ponto}
    trocas.update({problema.derivada(i):v for i,_,v in problema.condicoes})
    for lado in [problema.esquerda,problema.direita]:
        if lado.subs(trocas).has(sp.zoo,sp.nan,sp.oo,-sp.oo):
            raise ValueError("O ponto inicial está fora do domínio da equação. Escolha um ponto regular.")


def intervalo(p,forma):
    if isinstance(forma,sp.Equality) or p.parametros or not p.condicoes:
        return None
    ponto = p.condicoes[0][1]
    try:
        dominio = sp.calculus.util.continuous_domain(forma,p.x,sp.S.Reals)
        for lado in (p.esquerda,p.direita):
            denominador = sp.denom(sp.together(lado))
            if denominador.free_symbols == {p.x}:
                dominio -= sp.solveset(denominador,p.x,domain=sp.S.Reals)
        for parte in dominio.args if isinstance(dominio,sp.Union) else [dominio]:
            if isinstance(parte,sp.Interval) and parte != sp.S.Reals and parte.contains(ponto) == sp.true:
                return parte.interior  # na borda, a raiz ou o logaritmo não tem derivada
    except (NotImplementedError,ValueError,TypeError):
        return None
    return None


def explicitas(problema, forma):
    if not isinstance(forma,sp.Equality):
        return [forma]
    if not (forma.lhs-forma.rhs).is_rational_function(problema.y):
        return []
    try:
        if sp.degree(sp.fraction(sp.together(forma.lhs-forma.rhs))[0],problema.y) > 2:
            return []  # as fórmulas das raízes de grau 3 e 4 são ilegíveis
        candidatas = [sp.simplify(f) for f in sp.solve(forma,problema.y)]
    except NotImplementedError:
        return []
    return [f for f in candidatas if conferir_condicoes(problema,f) and conferir(problema,f)[0]=="certo"]


def particulares_dos_ramos(problema,solucao):
    formas = []
    for geral in [solucao.geral,*solucao.outras]:
        ramo = Solucao("ramos",geral,solucao.constantes,[])
        for forma,_ in aplicar_condicoes(problema,ramo):
            if not conferir_condicoes(problema,forma):
                continue
            try:
                candidatas = sp.solve(forma,problema.y) if isinstance(forma,sp.Equality) else [forma]
            except NotImplementedError:
                candidatas = [forma]
            for f in candidatas:
                if conferir(problema,f)[0]=="certo" and conferir_condicoes(problema,f) and f not in formas:
                    formas.append(f)
    return formas

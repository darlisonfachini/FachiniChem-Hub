"""Assíntotas, furos e saltos. Tudo sai dos limites conferidos de limites.py."""
import mpmath
import sympy as sp

from equacao import juntar_familias, periodo
from funcao import Funcao, mpf, tex
from limites import lateral


def achar(funcao, dominio, janela=(-10, 10)):
    """janela: onde listar uma a uma as marcas que se repetem no lugar, mas não no valor. Dicionário com:
      verticais     [(x0, T ou None, esquerda, direita)]; T é o período, quando a assíntota se repete
      furos         [(x0, T ou None, altura)]: os dois lados chegam à mesma altura, mas a função não existe ali
      saltos        [(x0, T ou None, esquerda, direita)]
      no_infinito   [(sinal, "horizontal" | "obliqua", m, b)]
      duvidas       frases sobre o que não se conseguiu calcular
    """
    saida = {"verticais": [], "furos": [], "saltos": [], "no_infinito": [], "duvidas": []}
    if dominio.vazio:
        return saida
    for ponto in dominio.pontos_de_borda():
        _classificar(funcao, ponto, None, ponto, saida)
    for ponto, T in dominio.bordas_periodicas():
        _familia(funcao, dominio, ponto, T, janela, saida)
    for sinal in (-1, 1):
        if dominio.vai_ao_infinito(sinal):
            _no_infinito(funcao, sinal, saida)
    return saida


def _familia(funcao, dominio, ponto, T, janela, saida):
    """O domínio se repete, mas a função pode não se repetir: sen(3x)/sen(5x) tem furo em kπ e assíntota nos outros kπ/5."""
    volta = _volta_completa(funcao, dominio, T)
    repeticoes = range(volta) if volta else range(-30, 31)
    if _todas_iguais([_assinatura(funcao, ponto + k * T) for k in repeticoes]):
        _classificar(funcao, ponto, T, _dentro_do_resto(ponto, T, funcao), saida)
        return
    if volta:
        for k in repeticoes:
            _classificar(funcao, ponto + k * T, volta * T, ponto + k * T, saida)
        for nome in ("verticais", "furos", "saltos"):
            saida[nome] = _juntar(saida[nome])
        return
    primeira, ultima = int(sp.ceiling((janela[0] - ponto) / T)), int(sp.floor((janela[1] - ponto) / T))
    if ultima - primeira >= 40:
        saida["duvidas"].append("Há muitas marcas diferentes nesta faixa. Reduza a faixa.")
        return
    ja_vistos = dominio.pontos_de_borda()
    for k in range(primeira, ultima + 1):
        if not any(sp.simplify(ponto + k * T - visto) == 0 for visto in ja_vistos):
            _classificar(funcao, ponto + k * T, None, ponto + k * T, saida)
    inicio = "" if ponto == 0 else _curto(ponto) + " + "
    saida["duvidas"].append(f"Os pontos {funcao.x} = {inicio}k·{_curto(T)} não são todos do mesmo tipo. "
                            f"Mostro só os de {janela[0]:g} a {janela[1]:g}.".replace("-", "−"))


def _juntar(marcas):
    """kπ/5 com período 2π e kπ/5 + π com período 2π são uma família só, de período π, se o que acontece nelas é igual."""
    grupos = {}
    for marca in marcas:
        ponto, T, *resto = marca
        valores = tuple(str(r.valor) if hasattr(r, "valor") else str(r) for r in resto)
        grupos.setdefault((T is None, valores), []).append(marca)
    saida = []
    for (soltas, _), grupo in grupos.items():
        if soltas:
            saida += grupo
        else:
            saida += [(base, periodo_, *grupo[0][2:]) for base, periodo_ in juntar_familias([(m[0], m[1]) for m in grupo])]
    return saida


def _volta_completa(funcao, dominio, T):
    """Quantas repetições de T cabem até a função e o domínio recomeçarem juntos, ou None."""
    P = periodo(funcao.expressao, funcao.x)
    if P is None:
        return None
    razoes = [sp.simplify(outro / T) for outro in [P, *(t for t, _ in dominio.periodicas)]]
    if not all(razao.is_Rational for razao in razoes):
        return None
    volta = sp.ilcm(*[razao.p for razao in razoes])
    return int(volta) if volta <= 60 else None


def _assinatura(funcao, ponto):
    """O que a função faz dos dois lados, só com números: ("vertical",), ("dois lados", y1, y2), ("borda",) ou None."""
    longe, perto = ("1e-6", "1e-12") if ponto.has(sp.Float) else ("1e-12", "1e-24")
    alturas, sobe = [], False
    with mpmath.workdps(80):
        for lado in (-1, 1):
            antes, depois = (funcao.valor(mpf(ponto) + lado * mpmath.mpf(d)) for d in (longe, perto))
            if depois is not None and antes is not None:
                alturas.append(depois)
                sobe = sobe or (abs(depois) > 10 and abs(depois) > 1.3 * abs(antes))
    if not alturas:
        return None
    if sobe:
        return ("vertical",)
    return ("dois lados", *alturas) if len(alturas) == 2 else ("borda",)


def _todas_iguais(assinaturas):
    validas = [a for a in assinaturas if a is not None]
    if not validas:
        return True
    primeira = validas[0]
    return all(a[0] == primeira[0] and all(abs(p - q) < 1e-6 * (1 + abs(p)) for p, q in zip(a[1:], primeira[1:])) for a in validas)


def _curto(numero):
    return str(numero).replace("pi", "π").replace("*", "·").replace("sqrt", "√")


def _dentro_do_resto(ponto, T, funcao):
    """Em ln(x)/sen(x), a volta de x = 0 fica na beira do domínio. Escolhe uma repetição com a função dos dois lados."""
    if T is None:
        return ponto
    melhor = ponto
    for volta in (0, 1, 2, -1, -2, 5, -5):
        lugar = ponto + volta * T
        lados = [funcao.valor(sp.N(lugar + passo, 30)) is not None for passo in (-sp.Float("1e-9", 30), sp.Float("1e-9", 30))]
        if all(lados):
            return lugar
        if any(lados):
            melhor = lugar
    return melhor


def _classificar(funcao, ponto, T, lugar, saida):
    esquerda, direita = lateral(funcao, lugar, -1), lateral(funcao, lugar, 1)
    lados = (esquerda, direita)
    if any(lado.situacao == "sem resposta" for lado in lados):
        saida["duvidas"].append(f"Não consegui calcular o limite perto de {funcao.x} = {_curto(ponto)}.")
    if any(lado.situacao == "certo" and lado.valor in (sp.oo, -sp.oo) for lado in lados):
        saida["verticais"].append((ponto, T, esquerda, direita))
    elif all(lado.situacao == "certo" for lado in lados):
        if not esquerda == direita:
            saida["saltos"].append((ponto, T, esquerda, direita))
        elif funcao.valor(lugar) is None:
            saida["furos"].append((ponto, T, esquerda.valor))


def _no_infinito(funcao, sinal, saida):
    infinito = sp.oo if sinal > 0 else -sp.oo
    x, f = funcao.x, funcao.expressao
    altura = lateral(funcao, infinito, -sinal)
    if altura.situacao == "certo" and altura.valor.is_finite:
        if sp.simplify(f - altura.valor) != 0:  # uma reta não é assíntota de si mesma
            saida["no_infinito"].append((sinal, "horizontal", sp.Integer(0), altura.valor))
        return
    if altura.situacao == "sem resposta":
        saida["duvidas"].append(f"Não consegui calcular o limite quando {x} vai para {'+' if sinal > 0 else '−'}∞.")
    if altura.situacao != "certo" or f.is_polynomial(x):
        return
    inclinacao = lateral(Funcao(f / x, x, funcao.condicoes), infinito, -sinal)
    if inclinacao.situacao != "certo" or not inclinacao.valor.is_finite or inclinacao.valor == 0:
        return
    sobra = lateral(Funcao(f - inclinacao.valor * x, x, funcao.condicoes), infinito, -sinal)
    if sobra.situacao == "certo" and sobra.valor.is_finite and sp.simplify(f - inclinacao.valor * x - sobra.valor) != 0:
        saida["no_infinito"].append((sinal, "obliqua", inclinacao.valor, sobra.valor))


def equacao_da_reta(m, b, x):
    return "y=" + tex(m * x + b)

"""Pontos do gráfico em trechos separados: nenhuma linha atravessa um furo, um salto ou uma assíntota."""
import mpmath
import sympy as sp

from funcao import calcular


def trechos(funcao, dominio, inicio, fim, quantidade=800):
    """Lista de trechos, cada um uma lista de [x, y]. Os cortes são as bordas do domínio, que já se conhecem."""
    cortes = [float(p) for p in dominio.pontos_de_borda()]
    for base, T in dominio.bordas_periodicas():
        base, T = float(base), float(T)
        primeira = int((inicio - base) // T)
        cortes += [base + k * T for k in range(primeira, primeira + min(int((fim - inicio) / T) + 3, 400))]
    marcos = sorted({inicio, fim, *[c for c in cortes if inicio < c < fim]})
    saida = []
    for a, b in zip(marcos, marcos[1:]):
        if b - a < 1e-9 * (fim - inicio):
            continue
        n = max(24, round(quantidade * (b - a) / (fim - inicio)))
        saida += _um_trecho(funcao, a, b, n)
    pontas = {x for parte in saida if len(parte) > 1 for x in (parte[0][0], parte[-1][0])}
    # Um trecho de um ponto só é um ponto isolado do domínio, como x = 0 em √(−x²). A tela o marca com uma bolinha.
    return [parte for parte in saida if len(parte) > 1 or parte[0][0] not in pontas]


def _um_trecho(funcao, a, b, n):
    """Mais pontos perto das pontas, onde a curva muda depressa."""
    folga = (b - a) * 1e-6
    pontas = [(b - a) * 10 ** -e for e in (5, 4, 3.5, 3)]
    xs = sorted({a, a + folga, *[a + p for p in pontas], *[a + (b - a) * i / n for i in range(1, n)], *[b - p for p in pontas], b - folga, b})
    pedacos, atual = [], []
    with mpmath.workdps(15):
        for x in xs:
            y = funcao.valor(x)
            if y is None:
                if atual:
                    pedacos.append(atual)
                atual = []
            else:
                atual.append([x, max(-1e300, min(1e300, float(y)))])
    return pedacos + [atual] if atual else pedacos


def altura_boa(partes, inicio, fim):
    """Faixa vertical que mostra a forma da curva: um polo ou uma exponencial não achata o resto."""
    passo = (fim - inicio) / 1000
    ys, ultimo = [], None
    for parte in partes:
        for x, y in parte:  # pula os pontos extras das pontas, que pesariam demais
            if ultimo is None or x - ultimo >= passo or x < ultimo:
                ys.append(y)
                ultimo = x
    if not ys:
        return [-5, 5]
    ys.sort()
    parte = lambda lista, fracao: lista[int(fracao * (len(lista) - 1))]
    baixo, alto = parte(ys, 0.05), parte(ys, 0.95)
    if ys[-1] - ys[0] <= 3 * (alto - baixo):
        baixo, alto = ys[0], ys[-1]
    comum = 8 * parte(sorted(map(abs, ys)), 0.75)
    if comum > 0:
        baixo, alto = max(baixo, -comum), min(alto, comum)
    folga = 0.12 * (alto - baixo) or max(1, abs(alto) / 2)
    return [baixo - folga, alto + folga]

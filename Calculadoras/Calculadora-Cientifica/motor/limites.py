"""Limites, um lado por vez, com conferência numérica e passos.

Resultado de um lado: Lado(valor, situacao). situacao:
  "certo"       valor é número, oo ou −oo, e os números perto do ponto concordam
  "oscila"      não existe: a função não se aproxima de um valor só
  "fora"        a função não existe desse lado
  "sem resposta" o SymPy não achou, ou achou algo que os números desmentem. A tela diz que não sabe
"""
import mpmath
import sympy as sp

from equacao import periodo
from funcao import Funcao, calcular, cartao, mpf, numerica, tex
from raiz import RaizImpar

PERTO = (8, 16, 32)  # distâncias 10^−n do ponto, ou x = 10^n no infinito


class Lado:
    def __init__(self, valor, situacao):
        self.valor = valor
        self.situacao = situacao

    def __eq__(self, outro):
        return self.situacao == outro.situacao == "certo" and (
            self.valor == outro.valor or (self.valor.is_finite and outro.valor.is_finite
                                          and abs(sp.N(self.valor - outro.valor, 30)) < 1e-15))


def pontos_perto(ponto, lado):
    """Três pontos cada vez mais perto. lado: +1 pela direita, −1 pela esquerda. No infinito, o lado não importa."""
    if ponto in (sp.oo, -sp.oo):
        return [mpmath.mpf(10) ** n * (1 if ponto is sp.oo else -1) for n in PERTO]
    return [mpf(ponto) + lado * mpmath.mpf(10) ** -n for n in PERTO]


def lateral(funcao, ponto, lado):
    """Limite de uma Funcao em um lado do ponto."""
    ponto = sp.sympify(ponto)
    if not ponto.is_finite and periodo(funcao.expressao, funcao.x) is not None and sp.simplify(sp.diff(funcao.expressao, funcao.x)) != 0:
        return Lado(None, "oscila")
    if ponto.has(sp.Float):
        return _lateral_com_numeros(funcao, ponto, lado)
    with mpmath.workdps(300):
        perto = pontos_perto(ponto, lado)
        dentro = [funcao.no_dominio(p) for p in perto]
        if not any(dentro):
            # √(cos x)/x existe em pedaços até o infinito: três pontos podem cair todos nos buracos.
            aos_pedacos = not ponto.is_finite and any(funcao.no_dominio(perto[0] + n * mpmath.mpf("0.37")) for n in range(60))
            return Lado(None, "sem resposta" if aos_pedacos else "fora")
        if not all(dentro):
            return Lado(None, "sem resposta")
        alturas = [calcular(funcao._numerica, p) for p in perto]
    try:
        valor = sp.limit(sem_quinas(funcao.expressao, funcao.x, perto[1]), funcao.x, ponto, "+" if lado > 0 else "-")
    except Exception:  # o limit falha de muitas formas: NotImplementedError, PoleError, ValueError, RecursionError...
        return Lado(None, "sem resposta")
    if valor.has(sp.AccumBounds):
        return Lado(None, "oscila")
    if valor.has(sp.Limit, sp.nan, sp.zoo, sp.I) or valor.free_symbols:
        return Lado(None, "sem resposta")
    return Lado(valor, "certo" if _concorda(valor, alturas) else "sem resposta")


def _lateral_com_numeros(funcao, ponto, lado):
    """O ponto só é conhecido com 30 algarismos, como a raiz de cos x = x. O limite sai dos números, sem forma exata."""
    alturas = [funcao.valor(mpf(ponto) + lado * mpmath.mpf(10) ** -n) for n in (6, 9, 12)]
    if alturas == [None] * 3:
        return Lado(None, "fora")
    if None in alturas:
        return Lado(None, "sem resposta")
    antes, depois = alturas[1] - alturas[0], alturas[2] - alturas[1]
    if abs(depois) < 1e-6 * (1 + abs(alturas[2])) and abs(depois) <= abs(antes):
        return Lado(sp.Float(alturas[2], 9), "certo")
    if antes * depois > 0 and abs(depois) > 0.9 * abs(antes) and alturas[2] * depois > 0:
        return Lado(sp.oo if depois > 0 else -sp.oo, "certo")
    return Lado(None, "sem resposta")


def sem_quinas(expressao, x, perto):
    """Perto do ponto, |u| é u ou −u, e a raiz ímpar é ±(±u)^(1/n). O SymPy erra limites com elas."""
    def sinal(u):
        numero = calcular(numerica(u, x), perto)
        return 0 if numero is None or numero == 0 else (1 if numero > 0 else -1)

    def abrir(no):
        if not no.args or not no.has(x):
            return no
        partes = [abrir(parte) for parte in no.args]
        if isinstance(no, (sp.Abs, RaizImpar, sp.sign)):
            s = sinal(no.args[0])
            if s:
                if isinstance(no, sp.Abs):
                    return s * partes[0]
                return sp.Integer(s) if isinstance(no, sp.sign) else s * (s * partes[0]) ** (1 / no.args[1])
        return no.func(*partes)

    return abrir(expressao)


def _concorda(valor, alturas):
    """Alguns limites chegam muito devagar, como 1/ln x em 0. Por isso basta que a distância encolha."""
    if any(altura is None for altura in alturas):
        return False
    with mpmath.workdps(300):
        if valor in (sp.oo, -sp.oo):
            certos = [altura if valor is sp.oo else -altura for altura in alturas]
            return certos[0] > 0 and certos[1] > 1.02 * certos[0] and certos[2] > 1.02 * certos[1]
        erros = [abs(altura - mpf(valor)) for altura in alturas]
        return erros[2] < mpmath.mpf("1e-15") or erros[2] < 0.7 * erros[1] < 0.5 * erros[0]


def limite(funcao, ponto):
    """(valor ou None, frase, esquerda, direita). No infinito, só um lado conta."""
    ponto = sp.sympify(ponto)
    if ponto in (sp.oo, -sp.oo):
        unico = lateral(funcao, ponto, -1 if ponto is sp.oo else 1)
        return (unico.valor, _frase(unico), unico, unico)
    esquerda, direita = lateral(funcao, ponto, -1), lateral(funcao, ponto, 1)
    if "fora" in (esquerda.situacao, direita.situacao):
        existe = direita if esquerda.situacao == "fora" else esquerda
        if existe.situacao == "fora":
            return None, "A função não existe perto deste ponto.", esquerda, direita
        de = "direita" if existe is direita else "esquerda"
        return existe.valor, f"A função só existe à {de} deste ponto: vale o limite pela {de}. " + _frase(existe), esquerda, direita
    if esquerda == direita:
        return esquerda.valor, "Os dois lados chegam ao mesmo valor.", esquerda, direita
    if esquerda.situacao == direita.situacao == "certo":
        return None, "O limite não existe: cada lado chega a um valor.", esquerda, direita
    if "sem resposta" in (esquerda.situacao, direita.situacao):
        return None, "Não consegui calcular este limite com segurança.", esquerda, direita
    return None, "O limite não existe: a função oscila perto do ponto.", esquerda, direita


def _frase(lado):
    return {"certo": "", "fora": "A função não existe perto deste ponto.",
            "oscila": "O limite não existe: a função oscila.",
            "sem resposta": "Não consegui calcular este limite com segurança."}[lado.situacao]


# Passos. Cada método devolve os cartões, ou None quando não serve. O último "depois" tem de ser o valor já conferido.

def lim(expressao, x, ponto, lado=0):
    """expressao pode ser um LaTeX pronto, como funcao.escrita."""
    marca = {1: "^{+}", -1: "^{-}", 0: ""}[lado if sp.sympify(ponto).is_finite else 0]
    if isinstance(expressao, str):
        return r"\lim_{%s\to %s%s}\left(%s\right)" % (tex(x), tex(ponto), marca, expressao)
    return r"\lim_{%s\to %s%s}%s" % (tex(x), tex(ponto), marca, sp.latex(expressao, ln_notation=True, mul_symbol=None)
                                     if not sp.sympify(expressao).is_Add else r"\left(%s\right)" % tex(expressao))


def substituir(funcao, ponto, lado, valor):
    """Função contínua no ponto: basta trocar x por ele."""
    if not ponto.is_finite or not funcao.no_dominio(ponto):
        return None
    direto = funcao.expressao.subs(funcao.x, ponto)
    if not direto.is_finite or abs(sp.N(direto - valor, 30)) > 1e-15:
        return None
    return [cartao("Substituição direta", lim(funcao.escrita, funcao.x, ponto, lado), tex(valor),
                   f"A função existe e é contínua em {funcao.x} = {_curto(ponto)}. Basta trocar {funcao.x} por esse número.",
                   r"\lim_{x\to a}f(x)=f(a)")]


def fatorar(funcao, ponto, lado, valor):
    """0/0 com polinômios: o fator (x − a) aparece em cima e embaixo."""
    x, f = funcao.x, funcao.expressao
    n, d = sp.fraction(sp.together(f))
    if not ponto.is_finite or not (n.is_polynomial(x) and d.is_polynomial(x)) or n.subs(x, ponto) != 0 or d.subs(x, ponto) != 0:
        return None
    cortada = sp.cancel(f)
    if sp.fraction(cortada)[1].subs(x, ponto) == 0:
        return None
    juntos = sp.Mul(sp.factor(n), 1 / sp.factor(d), evaluate=False)
    return [_indeterminacao(f, x, ponto, lado, r"\frac{0}{0}"),
            cartao("Fatorar", lim(f, x, ponto, lado), r"\lim_{%s\to %s}\frac{%s}{%s}" % (tex(x), tex(ponto), tex(sp.factor(n)), tex(sp.factor(d))),
                   f"{_curto(ponto)} zera os dois polinômios, então os dois têm o fator {x} − ({_curto(ponto)})."),
            cartao("Cancelar o fator comum", lim(juntos, x, ponto, lado), lim(cortada, x, ponto, lado),
                   f"Podemos cancelar porque, no limite, {x} chega perto de {_curto(ponto)} mas é diferente dele."),
            cartao("Substituição direta", lim(cortada, x, ponto, lado), tex(valor), "Agora a função é contínua no ponto.")]


def l_hopital(funcao, ponto, lado, valor):
    """0/0 ou ∞/∞: deriva em cima e embaixo, até 4 vezes."""
    x = funcao.x
    atual = funcao.expressao
    cartoes = []
    for vez in range(5):
        n, d = sp.fraction(sp.together(atual))
        if not d.has(x):
            return None
        pontas = [_ponta(parte, x, ponto, lado) for parte in (n, d)]
        if None in pontas:
            return None
        if pontas == [0, 0] or all(p in (sp.oo, -sp.oo) for p in pontas):
            if vez == 4:
                return None
            dn, dd = sp.diff(n, x), sp.diff(d, x)
            if dd == 0:
                return None
            forma = r"\frac{0}{0}" if pontas == [0, 0] else r"\frac{\infty}{\infty}"
            nova = sp.cancel(dn / dd) if dn.is_polynomial(x) and dd.is_polynomial(x) else sp.simplify(dn / dd)
            cartoes += [_indeterminacao(atual, x, ponto, lado, forma),
                        cartao("Regra de L’Hôpital", lim(atual, x, ponto, lado),
                               lim(nova, x, ponto, lado), "Derivamos o numerador e o denominador, cada um em separado, e simplificamos.",
                               r"\lim\frac{u}{v}=\lim\frac{u'}{v'}", [["u'", tex(dn)], ["v'", tex(dd)]])]
            atual = nova
            if not sp.fraction(sp.together(atual))[1].has(x):
                break
            continue
        break
    if not cartoes:
        return None
    if _ponta(atual, x, ponto, lado) != valor:
        return None
    cartoes.append(cartao("Calcular o limite que sobrou", lim(atual, x, ponto, lado), tex(valor), "Já não há indeterminação."))
    return cartoes


def _ponta(expressao, x, ponto, lado):
    """Limite de um pedaço, conferido como os outros."""
    resposta = lateral(Funcao(expressao, x), ponto, lado or 1)
    return resposta.valor if resposta.situacao == "certo" else None


def _indeterminacao(f, x, ponto, lado, forma):
    return cartao("Reconhecer a indeterminação", lim(f, x, ponto, lado), r"\text{forma }" + forma,
                  "Esta forma não diz quanto vale o limite. É preciso reescrever a função.")


def _curto(ponto):
    return str(ponto).replace("pi", "π").replace("sqrt", "√").replace("oo", "∞").replace("*", "·")


METODOS = {"substituição direta": substituir, "fatorar": fatorar, "L’Hôpital": l_hopital}


def passos(funcao, ponto, lado=0):
    """{nome do método: cartões}, só com os que servem. lado 0: o limite dos dois lados, que já se sabe que são iguais."""
    ponto = sp.sympify(ponto)
    resposta = lateral(funcao, ponto, lado or 1)
    if resposta.situacao != "certo":
        return {}
    achados = {}
    for nome, metodo in METODOS.items():
        try:
            cartoes = metodo(funcao, ponto, lado, resposta.valor)
        except Exception:  # o SymPy falha de muitas formas, e um método que falha não pode esconder o limite já conferido
            continue
        if cartoes:
            achados[nome] = cartoes
        if nome == "substituição direta" and cartoes:
            break  # sem indeterminação, os outros métodos só complicam
    return achados


def _indeterminada(n, d, x, ponto, lado):
    """0/0, ∞/∞ ou, sem denominador, ∞ − ∞."""
    if d.has(x):
        a, b = _ponta(n, x, ponto, lado), _ponta(d, x, ponto, lado)
        return a == b == 0 or (a in (sp.oo, -sp.oo) and b in (sp.oo, -sp.oo))
    pontas = [_ponta(termo, x, ponto, lado) for termo in sp.Add.make_args(n)]
    return sp.oo in pontas and -sp.oo in pontas


def _conjugado(parte, x):
    """De √u − v para √u + v. None quando a parte não é uma soma de dois termos com raiz quadrada."""
    if not parte.is_Add or len(parte.args) != 2:
        return None
    for termo in parte.args:
        if any(p.exp == sp.S.Half and p.has(x) for p in termo.atoms(sp.Pow)):
            conjugado = 2 * termo - parte
            return -conjugado if conjugado.could_extract_minus_sign() else conjugado
    return None


def racionalizar(funcao, ponto, lado, valor):
    x, f = funcao.x, funcao.expressao
    n, d = sp.fraction(sp.together(f))
    de_cima, de_baixo = _conjugado(n, x), _conjugado(d, x)
    if (de_cima is None and de_baixo is None) or not _indeterminada(n, d, x, ponto, lado):
        return []
    a, b = de_cima or sp.Integer(1), de_baixo or sp.Integer(1)
    nova = sp.cancel(sp.expand(n * a) / sp.expand(d * b)) * b / a
    if _ponta(nova, x, ponto, lado) != valor:
        return []
    resto = []
    if _indeterminada(*sp.fraction(nova), x, ponto, lado):
        resto = maior_potencia(Funcao(nova, x), ponto, lado, valor)
        if not resto:
            return []
    fatores = "".join(r"\cdot\frac{%s}{%s}" % (tex(c), tex(c)) for c in (de_cima, de_baixo) if c is not None)
    inicio, fim = lim(f, x, ponto, lado), lim(nova, x, ponto, lado)
    meio = lim((r"\left(%s\right)" if f.is_Add else "%s") % tex(f) + fatores, x, ponto, lado)
    return [cartao("Multiplicar pelo conjugado", inicio, meio, "O conjugado troca o sinal do meio. Multiplicar e dividir por ele é multiplicar por 1."),
            cartao("Simplificar", meio, fim, "Usamos (a − b)(a + b) = a² − b² e cancelamos os fatores comuns.")] + (
            resto or [cartao("Calcular o limite", fim, tex(valor), "Já não há indeterminação.")])


def maior_potencia(funcao, ponto, lado, valor):
    if ponto not in (sp.oo, -sp.oo):
        return []
    x, f = funcao.x, funcao.expressao
    if not f.replace(sp.Abs, lambda u: u).is_algebraic_expr(x):  # com eˣ ou ln x, a maior potência não decide
        return []
    n, d = sp.fraction(sp.together(f))
    if not d.has(x):
        return []
    t = sp.Dummy("t", positive=True)
    sinal = 1 if ponto == sp.oo else -1
    grau = -d.subs(x, sinal / t).as_leading_term(t).as_powers_dict().get(t, 0)
    if not sp.sympify(grau).is_positive:
        return []
    com_raiz = bool(f.atoms(sp.Abs)) or any(not p.exp.is_Integer for p in f.atoms(sp.Pow) if p.has(x))
    fator = t ** grau if com_raiz or sinal > 0 else (-t) ** grau  # sem raiz, divide-se por xⁿ, com o sinal dele

    def dividir(parte):
        return sp.simplify(parte.subs(x, sinal / t) * fator).subs(t, sinal / x)

    a, b = dividir(n), dividir(d)
    if b == 0 or _ponta(b, x, ponto, lado) in (None, 0) or (b == 1 and sp.simplify(a - f) == 0 and tex(a) == tex(f)):
        return []
    potencia = str(x) if grau == 1 else f"{x}^({grau})" if not sp.sympify(grau).is_Integer else f"{x}^{grau}"
    regra = f"Dividimos o numerador e o denominador por {potencia}."
    if com_raiz and sinal < 0:
        potencia = f"|{x}|" + ("" if grau == 1 else f"^{grau}")
        regra = f"Dividimos o numerador e o denominador por {potencia}. Cuidado: para {x} < 0, √({x}²) = |{x}| = −{x}."
    meio = lim(a, x, ponto, lado) if b == 1 else lim(r"\frac{%s}{%s}" % (tex(a), tex(b)), x, ponto, lado)
    return [cartao("Dividir pela maior potência do denominador", lim(f, x, ponto, lado), meio, regra),
            cartao("Termos que desaparecem", meio, tex(valor), f"Os termos com {x} no denominador tendem a zero.") if a.has(x) or b.has(x)
            else cartao("Calcular", meio, tex(valor), "Sobrou só uma constante.")]


def fundamental(funcao, ponto, lado, valor):
    """Separa cada sen(u)/u, tg(u)/u e (1 − cos u)/u² com u → 0."""
    x, f = funcao.x, funcao.expressao
    solto, peso = f, sp.Integer(1)  # f = fatores · solto; peso é o limite do produto dos fatores
    fatores, regras = [], []
    for termo in sorted(f.atoms(sp.sin, sp.tan, sp.cos), key=str):
        u = termo.args[0]
        if not u.has(x) or _ponta(u, x, ponto, lado) != 0:
            continue
        com_cosseno = termo.func == sp.cos
        cima, baixo = (1 - termo, u ** 2) if com_cosseno else (termo, u)
        limite_do_fator = sp.S.Half if com_cosseno else sp.S.One
        em_tex = (tex(cima), tex(sp.expand(baixo)))
        for direto in (True, False):
            tentativa = sp.cancel(solto * baixo / cima if direto else solto * cima / baixo)
            if tentativa.has(termo):
                continue
            solto = tentativa
            peso *= limite_do_fator if direto else 1 / limite_do_fator
            fatores.append(r"\frac{%s}{%s}" % (em_tex if direto else em_tex[::-1]))
            regras.append(lim(r"\frac{%s}{%s}" % em_tex, x, ponto, lado) + "=" + tex(limite_do_fator))
            break
    if not fatores or _ponta(solto * peso, x, ponto, lado) != valor or _indeterminada(*sp.fraction(sp.together(solto)), x, ponto, lado):
        return []
    inicio = lim(f, x, ponto, lado)
    ultimo = "Cada fração destacada tende ao valor da fórmula acima. Multiplicamos pelo limite do que sobrou."
    if solto == 1 and len(fatores) == 1:
        return [cartao("Aplicar o limite fundamental", inicio, tex(valor), "O argumento tende a zero, em radianos.", regras[0])]
    produto = r"\cdot ".join(fatores + ([] if solto == 1 else [(r"\left(%s\right)" if solto.is_Add else "%s") % tex(solto)]))
    meio = lim(produto, x, ponto, lado)
    return [cartao("Isolar o limite fundamental", inicio, meio, "Multiplicamos e dividimos pelo argumento, que tende a zero, em radianos."),
            cartao("Aplicar o limite fundamental", meio, tex(valor), ultimo, r",\quad ".join(regras))]


def numero_e(funcao,ponto,lado,valor):
    x, f = funcao.x, funcao.expressao
    if not f.is_Pow or not f.exp.has(x):
        return []
    u,v = f.args
    a,b = [_ponta(parte,x,ponto,lado) for parte in (u,v)]
    if not ((a == 1 and b in (sp.oo,-sp.oo)) or (a in (0,sp.oo) and b == 0)):
        return []
    expoente = v*sp.log(u)
    l = _ponta(expoente,x,ponto,lado)
    if l is None or sp.exp(l) != valor:
        return []
    meio = "e^{"+lim(expoente,x,ponto,lado)+"}"
    return [cartao("Usar o logaritmo",lim(f,x,ponto,lado),meio,"Para base positiva, escrevemos a potência como exponencial do expoente vezes o logaritmo da base."),
            cartao("Limite do expoente",meio,tex(valor),"O expoente tende a "+_curto(l)+". Aplicamos a exponencial.")]


def confronto(funcao,ponto,lado,valor):
    if valor != 0:
        return []
    x, f = funcao.x, funcao.expressao
    for termo in sp.Mul.make_args(f):
        if termo.func not in (sp.sin,sp.cos):
            continue
        resto = sp.cancel(f/termo)
        if _ponta(resto,x,ponto,lado) != 0:
            continue
        cota = sp.Abs(resto)
        return [cartao("Limitar o produto",tex(sp.Abs(f)),r"\leq "+tex(cota),"O módulo do seno ou do cosseno não ultrapassa 1."),
                cartao("Teorema do confronto",lim(f,x,ponto,lado),"0","As duas cotas tendem a zero.",lim(cota,x,ponto,lado)+"=0")]
    return []


def sinais_laterais(funcao,ponto,lado,valor):
    if valor not in (-sp.oo,sp.oo) or not ponto.is_finite:
        return []
    x, f = funcao.x, funcao.expressao
    n,d = sp.fraction(sp.together(f))
    k = _ponta(n,x,ponto,lado)
    if k is None or not k.is_finite or k == 0 or _ponta(d,x,ponto,lado) != 0:
        return []
    sinal = "+" if (k>0) == (valor==sp.oo) else "−"
    return [cartao("Sinal do denominador",lim(f,x,ponto,lado),tex(valor),
                   "O numerador tende a "+_curto(k)+" e o denominador a zero com sinal "+sinal+".")]


METODOS.update({"Racionalizar": racionalizar, "Maior potência": maior_potencia,
                "Limite fundamental": fundamental, "Número e": numero_e,
                "Confronto": confronto, "Sinais laterais": sinais_laterais})
METODOS["L’Hôpital"] = METODOS.pop("L’Hôpital")  # por último: os outros mostram melhor de onde vem o valor

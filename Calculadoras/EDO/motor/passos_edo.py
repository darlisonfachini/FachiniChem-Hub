"""Métodos com passo a passo. A solução sai dos próprios passos, para a resposta e os cartões nunca divergirem.

Três métodos servem de modelo: separável, linear de 1ª ordem e coeficientes constantes. Cada um é uma função
(problema, dados) -> Solucao, registrada em METODOS com o nome que classificar.py usa.
"""
from dataclasses import dataclass, field

import sympy as sp

import calculo
import passos_integral
from classificar import enxugar
from conferir_edo import conferir
from leitura import ErroDeLeitura, simbolo


class SemFormaFechada(ArithmeticError):
    """O método serve, mas uma das integrais não tem forma fechada."""


@dataclass
class Solucao:
    metodo: str
    geral: object  # expressão de x, ou sp.Eq(G(x, y), C) quando não dá para isolar y
    constantes: list
    grupos: list  # [título, [cartões]]
    perdidas: list = field(default_factory=list)  # soluções y = c que nenhum valor de C alcança
    condicao: str = ""  # LaTeX: onde a fórmula vale, quando não vale em todo x
    aproximada: bool = False
    situacao: str = ""


def tex(expressao, problema=None):
    nomes = {}
    if problema:
        for ordem in range(1, problema.ordem + 1):
            linhas = "'" * ordem if ordem <= 3 else "^{(%d)}" % ordem
            nomes[problema.derivada(ordem)] = sp.latex(problema.y) + linhas
    return sp.latex(expressao, ln_notation=True, symbol_names=nomes)


def cartao(regra, antes, depois, explicacao, formula="", escolhas=None):
    return {"regra": regra, "antes": antes, "depois": depois, "explicacao": explicacao,
            "formula": formula, "escolhas": escolhas or []}


def constante(problema, posicao=None):
    """C, ou C_1, C_2... Usa K quando a equação já tem a letra C."""
    letra = "K" if any(p.name.split("_")[0] == "C" for p in problema.parametros) else "C"
    return simbolo(letra if posicao is None else f"{letra}_{posicao}")


def integrar(funcao, variavel, titulo, grupos):
    """Primitiva sem o + C, com os cartões da calculadora de cálculo em um grupo próprio."""
    if not funcao.has(variavel) or funcao == 0:
        primitiva, cartoes = funcao * variavel, []
    else:
        primitiva, regra = passos_integral.primitiva(funcao, variavel)
        if primitiva is None:
            raise SemFormaFechada(titulo)
        primitiva = enxugar(sem_casos(primitiva, variavel)) if primitiva.has(sp.Piecewise) else primitiva
        cartoes = passos_integral.passos(regra, primitiva, variavel)
    if not cartoes:
        cartoes = [cartao("Integrar", sp.latex(sp.Integral(funcao, variavel), ln_notation=True), tex(primitiva),
                          "Calculamos a primitiva. A constante entra no fim, uma vez só.")]
    grupos.append([titulo, cartoes])
    return primitiva


def sem_casos(expressao, variavel):
    """Tira o caso especial de uma letra (C = 0), que o SymPy separa. Os casos em x ficam."""
    def geral(*pares):
        condicoes = [condicao for _, condicao in pares]
        if pares[-1][1] == sp.true and not any(c.has(variavel) for c in condicoes) \
                and all(isinstance(c, sp.Eq) for c in condicoes[:-1]):
            return pares[-1][0]
        return sp.Piecewise(*pares)
    return expressao.replace(sp.Piecewise, geral)


def sem_modulo(expressao):
    return expressao.replace(sp.Abs, lambda dentro: dentro)


def _igual(esquerda, direita, problema):
    return f"{tex(esquerda, problema)}={tex(direita, problema)}"


# ---------------------------------------------------------------- linear de 1ª ordem

def linear(problema, dados):
    x, y, y1 = problema.x, problema.y, problema.derivada(1)
    p, q = dados["p"], dados["q"]
    grupos = []
    original = _igual(problema.esquerda, problema.direita, problema)
    padrao = _igual(y1 + p * y, q, problema)
    grupos.append(["Forma padrão", [cartao(
        "Escrever na forma padrão", original, padrao,
        "Deixamos y' com coeficiente 1, os termos com y à esquerda e o resto à direita.", "y'+p(x)\\,y=q(x)",
        [["p(x)", tex(p)], ["q(x)", tex(q)]])]])
    potencia = integrar(p, x, "Integral de p(x)", grupos)
    fator = enxugar(sp.powsimp(sp.expand_log(sp.exp(sem_modulo(potencia)), force=True)))
    produto = enxugar(fator * q)
    grupos.append(["Fator integrante", [
        cartao("Calcular o fator integrante", r"\mu=e^{%s}" % tex(potencia), r"\mu=%s" % tex(fator),
               "Basta uma primitiva de p, sem constante. Trocar o sinal do fator não muda a equação, então o módulo sai.",
               r"\mu(x)=e^{\int p(x)\,dx}"),
        cartao("Multiplicar pelo fator", padrao,
               r"\left[%s\right]'=%s" % (tex(fator * y), tex(produto)),
               "Com esse fator, o lado esquerdo vira a derivada de um produto.", r"(\mu y)'=\mu y'+\mu p\,y"),
    ]])
    c = constante(problema)
    primitiva = integrar(produto, x, "Integrar o lado direito", grupos)
    geral = sp.expand((primitiva + c) / fator)
    geral = min((geral, enxugar((primitiva + c) / fator)), key=sp.count_ops)
    grupos.append(["Isolar a função", [cartao(
        "Dividir pelo fator integrante", _igual(fator * y, primitiva + c, problema), _igual(y, geral, problema),
        "A constante aparece ao integrar e também é dividida pelo fator.")]])
    return Solucao("linear", geral, [c], grupos)


# ---------------------------------------------------------------- separável

def separavel(problema, dados):
    x, y, y1 = problema.x, problema.y, problema.derivada(1)
    g, h = dados["g"], dados["h"]
    grupos = []
    dx, dy = r"\,d" + tex(x), r"\,d" + tex(y)
    separada = tex(1 / h) + dy + "=" + tex(g) + dx
    cartoes = [cartao("Separar as variáveis", _igual(problema.esquerda, problema.direita, problema), separada,
                      f"Passamos tudo que tem {y} para o lado de d{y} e tudo que tem {x} para o lado de d{x}.",
                      r"\frac{dy}{dx}=g(x)\,h(y)", [["g", tex(g)], ["h", tex(h)]])]
    paradas = solucoes_constantes(h, y)
    if paradas:
        cartoes.append(cartao(
            "Guardar as soluções constantes", _igual(h, sp.Integer(0), problema),
            r",\;".join(_igual(y, valor, problema) for valor in paradas),
            "Dividir por zero não vale. Onde h é zero, a função constante já resolve a equação."))
    grupos.append(["Separar", cartoes])
    inverso = 1 / h
    if inverso.is_rational_function(y) and (parcelas := sp.apart(inverso, y)).is_Add:
        cartoes.append(cartao("Frações parciais", tex(inverso), tex(parcelas),
                              "Escrevemos a fração como soma de frações mais simples, fáceis de integrar."))
        inverso = parcelas
    lado_y = integrar(inverso, y, f"Integral em {y}", grupos)
    lado_x = integrar(g, x, f"Integral em {x}", grupos)
    c = constante(problema)
    implicita = sp.Eq(lado_y - lado_x, c)
    juntos = [cartao("Juntar os dois lados", tex(sp.Integral(1 / h, y)) + "=" + tex(sp.Integral(g, x)),
                     _igual(lado_y, lado_x + c, problema), "As duas constantes viram uma só, C.")]
    geral, condicao = _isolar_y(problema, lado_y, lado_x, c, juntos)
    grupos.append(["Juntar e isolar", juntos])
    if geral is None:
        geral = implicita
    perdidas = [valor for valor in paradas if not _alcanca(geral, c, valor, y)]
    return Solucao("separável", geral, [c], grupos, perdidas, condicao)


def solucoes_constantes(h, y):
    try:
        raizes = sp.solve(h, y)
    except NotImplementedError:
        return []
    return [raiz for raiz in raizes if not raiz.has(sp.I, y) and raiz.is_real is not False
            and sp.simplify(h.subs(y, raiz)) == 0]  # y ln y não existe em y = 0


def _alcanca(geral, c, valor, y=None):
    """A solução constante já está na família, para C = 0?"""
    if isinstance(geral, sp.Equality):
        return bool(y) and sp.simplify(geral.lhs.subs(y, valor)) == 0
    try:
        return sp.simplify(geral.subs(c, 0) - valor) == 0
    except (ValueError, ZeroDivisionError):
        return False


def _isolar_y(problema, lado_y, lado_x, c, cartoes):
    """(solução explícita ou None, condição em LaTeX). Só aceita o que passa na conferência."""
    y = problema.y
    antes = cartoes[-1]["depois"]
    w, a = _um_so_logaritmo(lado_y)
    if w is not None:
        direita = c * enxugar(sp.powsimp(sp.expand_log(sp.exp(sem_modulo(lado_x / a)), force=True)))
        depois = _igual(w, direita, problema)
        cartoes.append(cartao(
            "Aplicar a exponencial", antes, depois,
            "O módulo dá os dois sinais, e a exponencial da constante é uma constante nova. Ela pode ter qualquer sinal, "
            "e continuamos a chamá-la de C.", r"\ln|w|=F+C\;\Rightarrow\;w=\pm e^{C}e^{F}"))
        equacao = w - direita
        antes = depois
        cima, baixo = sp.fraction(sp.together(w)) if w.is_rational_function(y) else (y, sp.S.One)
        graus = {grau for grau, in sp.Poly(cima, y).monoms()} - {0}
        raiz_unica = not baixo.has(y) and len(graus) == 1 and max(graus) % 2  # y³ = ... tem uma raiz real só
        if not raiz_unica and max(sp.degree(cima, y), sp.degree(baixo, y)) > 1:
            implicita = sp.Eq(enxugar(w * c / direita), c)
            cartoes.append(cartao("Isolar a constante", antes, tex(implicita, problema),
                                  "Esta forma guarda todos os ramos de uma vez."))
            return implicita, ""
    else:
        equacao = lado_y - lado_x - c
    if not (y - equacao).has(y):  # já está isolada
        return enxugar(y - equacao), ""
    try:
        formas = sp.solve(equacao, y)
    except NotImplementedError:
        return None, ""
    formas = [enxugar(forma) for forma in formas if not forma.has(sp.I, sp.LambertW)]
    if len(formas) != 1:  # duas raízes: a forma implícita guarda as duas
        return None, ""
    situacao = conferir(problema, formas[0], [c])[0]
    if situacao not in ("certo", "em parte") or formas[0].has(sp.nan):
        return None, ""
    cartoes.append(cartao("Isolar a função", antes, _igual(y, formas[0], problema), "Resolvemos a equação para a função."))
    return formas[0], (antes if situacao == "em parte" else "")


def _um_so_logaritmo(expressao):
    """(w, a) quando expressao = a·ln|w|, juntando logaritmos de coeficientes proporcionais. Senão, (None, None)."""
    parcelas = []
    for termo in sp.Add.make_args(sp.expand(expressao)):
        numero, resto = termo.as_independent(sp.log)
        if not isinstance(resto, sp.log) or numero.has(sp.log):
            return None, None
        parcelas.append((numero, sem_modulo(resto.args[0])))
    if not parcelas:
        return None, None
    coeficiente = parcelas[0][0]
    razoes = [sp.simplify(numero / coeficiente) for numero, _ in parcelas]
    if not all(razao.is_Rational for razao in razoes):
        return None, None
    menor = sp.gcd_list(razoes)  # -ln|y| + ½ln|y - 1| + ½ln|y + 1| = ½ ln|(y² - 1)/y²|
    produto = sp.prod([dentro ** (razao / menor) for razao, (_, dentro) in zip(razoes, parcelas)])
    return sp.factor(produto), coeficiente * menor


# ---------------------------------------------------------------- coeficientes constantes, g = 0

def constantes_homogenea(problema, dados):
    x, y = problema.x, problema.y
    coeficientes = dados["coeficientes"]
    r = simbolo("r")
    polinomio = sum(a * r ** k for k, a in enumerate(coeficientes))
    equacao = _igual(sum(a * letra for a, letra in zip(coeficientes, problema.derivadas)), sp.Integer(0), problema)
    grupos = [["Equação característica", [cartao(
        "Supor uma exponencial", equacao, _igual(polinomio, sp.Integer(0), problema),
        "Cada derivada de e elevado a rx multiplica a função por r. A exponencial nunca é zero, então pode ser cortada.",
        r"y=e^{rx},\quad y'=re^{rx},\quad y''=r^2e^{rx}")]]]
    raizes, aproximada = raizes_da_caracteristica(polinomio, r)
    fatorada = sp.factor(polinomio)
    if fatorada != polinomio and not aproximada:
        grupos[0][1].append(cartao("Fatorar", _igual(polinomio, sp.Integer(0), problema),
                                   _igual(fatorada, sp.Integer(0), problema), "Cada fator igualado a zero dá uma raiz."))
    sinal = r"\approx " if aproximada else "="
    grupos[0][1].append(cartao(
        "Achar as raízes", _igual(fatorada, sp.Integer(0), problema),
        r",\;".join("r" + sinal + tex(raiz) + (r"\;(\text{%d vezes})" % vezes if vezes > 1 else "") for raiz, vezes in raizes),
        "As raízes foram calculadas numericamente." if aproximada else "Uma equação de grau n tem n raízes, contando as repetidas."))
    base, cartoes = [], []
    for raiz, vezes in raizes:
        real, imaginaria = raiz.as_real_imag()
        if imaginaria.is_negative:  # o par conjugado já entrou
            continue
        exponencial = sp.exp(real * x)
        partes = [exponencial] if imaginaria == 0 else [exponencial * sp.cos(imaginaria * x), exponencial * sp.sin(imaginaria * x)]
        novas = [x ** k * parte for k in range(vezes) for parte in partes]
        base += novas
        texto = "Uma raiz real dá uma exponencial." if imaginaria == 0 else \
            "Um par de raízes complexas dá uma exponencial com cosseno e seno, que são reais."
        if vezes > 1:
            texto += " Como a raiz se repete, multiplicamos por x para obter soluções diferentes."
        cartoes.append(cartao(
            "Raiz real" if imaginaria == 0 else "Par de raízes complexas",
            "r=" + ("" if real == 0 and imaginaria != 0 else tex(real)) + ("" if imaginaria == 0 else r"\pm " + tex(imaginaria) + "i"),
            r",\;".join(tex(nova) for nova in novas), texto,
            "e^{rx}" if imaginaria == 0 else r"r=\alpha\pm\beta i:\;e^{\alpha x}\cos\beta x,\;e^{\alpha x}\sin\beta x"))
    if len(base) != problema.ordem:
        raise ArithmeticError("Faltam soluções na base.")
    constantes = [constante(problema, posicao + 1) for posicao in range(len(base))]
    geral = sum(c * parte for c, parte in zip(constantes, base))
    cartoes.append(cartao("Somar as soluções", r",\;".join(map(tex, base)), _igual(y, geral, problema),
                          "A equação é linear: qualquer combinação das soluções também é solução."))
    grupos.append(["Soluções de cada raiz", cartoes])
    return Solucao("coeficientes constantes", geral, constantes, grupos, aproximada=aproximada)


def raizes_da_caracteristica(polinomio, r):
    """[(raiz, multiplicidade)] e se são aproximadas. Raízes exatas longas também viram decimais."""
    grau = sp.degree(polinomio, r)
    exatas = sp.roots(sp.Poly(polinomio, r))
    if sum(exatas.values()) == grau and all(sp.count_ops(raiz) <= 25 and _partes_claras(raiz) for raiz in exatas):
        return sorted(exatas.items(), key=lambda par: sp.default_sort_key(par[0])), False
    if polinomio.free_symbols != {r}:
        raise SemFormaFechada("As raízes da equação característica não têm forma curta com essas letras.")
    achadas = []
    for fator, vezes in sp.sqf_list(polinomio, r)[1]:
        achadas += [(sp.nsimplify(0) if raiz == 0 else _limpar(raiz), vezes) for raiz in sp.Poly(fator, r).nroots(n=20, maxsteps=200)]
    return achadas, True


def _partes_claras(raiz):
    """Com letras, é preciso saber se a raiz é real: r² + br + c depende do sinal de b² − 4c."""
    real, imaginaria = raiz.as_real_imag()
    return not real.has(sp.re, sp.im, sp.arg) and (imaginaria.is_zero or imaginaria.is_positive or imaginaria.is_negative)


def _limpar(raiz):
    real, imaginaria = raiz.as_real_imag()
    return real if abs(imaginaria) < 1e-15 else raiz


# ---------------------------------------------------------------- condição inicial

def aplicar_condicoes(problema, solucao):
    """Lista de (solução particular, cartões). Vazia quando a família não passa pelo ponto.

    Pode haver mais de uma, porque elevar ao quadrado cria candidatas falsas. Quem chama confere cada uma.
    """
    x, y = problema.x, problema.y
    if isinstance(solucao.geral, sp.Equality):
        _, onde, valor = problema.condicoes[0]
        numero = sp.simplify(solucao.geral.lhs.subs({x: onde, y: valor}))
        if not numero.is_finite:
            return []
        particular = sp.Eq(solucao.geral.lhs, numero)
        return [(particular, [cartao("Achar a constante", tex(solucao.geral, problema), tex(particular, problema),
                                     "Pomos o ponto dado na equação e obtemos o valor de C.")])]
    equacoes, linhas = [], []
    for ordem, onde, valor in problema.condicoes:
        # A derivada de ln|w| é w'/w. Sem o módulo, o SymPy não deixa sinais dentro da conta.
        forma = sem_modulo(solucao.geral) if ordem else solucao.geral
        no_ponto = sp.simplify(sp.diff(forma, x, ordem).subs(x, onde))
        if no_ponto.has(sp.zoo, sp.nan, sp.oo, -sp.oo):
            return []
        equacoes.append(sp.Eq(no_ponto, valor))
        linhas.append(_igual(no_ponto, valor, problema))
    if any(equacao == sp.false for equacao in equacoes):
        return []
    try:
        achadas = sp.solve(equacoes, solucao.constantes, dict=True)
    except NotImplementedError:
        return []
    sistema = r"\begin{cases}%s\end{cases}" % r"\\".join(linhas) if len(linhas) > 1 else linhas[0]
    candidatas = []
    for valores in achadas:
        if len(valores) != len(solucao.constantes) or any(numero.has(sp.I) for numero in valores.values()):
            continue
        particular = solucao.geral.subs(valores)
        # Ordem alta e ponto fora de zero: senos de número por toda parte, e o simplify passa de 30 segundos.
        if problema.ordem < 3 or problema.condicoes[0][1] == 0:
            particular = enxugar(particular)
        else:
            particular = solucao.geral.subs({c: sp.trigsimp(v) if sp.count_ops(v) < 60 else v for c, v in valores.items()})
            if sp.count_ops(particular) > 300:  # ilegível e lenta de conferir; a tabela e o gráfico atendem
                continue
        candidatas.append((particular, [
            cartao("Achar a constante" if len(valores) == 1 else "Achar as constantes", sistema,
                   r",\;".join(f"{tex(c)}={tex(v)}" for c, v in valores.items()),
                   "Pomos as condições na solução geral e nas derivadas dela."),
            cartao("Escrever a solução pedida", _igual(y, solucao.geral, problema), _igual(y, particular, problema),
                   "Trocamos as constantes pelos valores encontrados."),
        ]))
    return candidatas


METODOS = {
    "separável": separavel,
    "linear": linear,
    "coeficientes constantes": constantes_homogenea,
}

def direta(problema, dados):
    grupos = []
    constantes = []
    forma = dados["f"]
    for n in reversed(range(problema.ordem)):
        anterior = forma
        c = constante(problema, len(constantes)+1 if problema.ordem > 1 else None)
        constantes.append(c)
        forma = integrar(forma, problema.x, "Integral em " + str(problema.x), grupos) + c
        grupos.append(["Primitiva", [cartao("Acrescentar a constante",
            _igual(problema.derivada(n+1), anterior, problema),
            _igual(problema.derivada(n), forma, problema),
            "Cada integração introduz uma constante independente.")]])
    return Solucao(dados["nome"], forma, constantes, grupos)


def exata(problema, dados):
    x, y = problema.x, problema.y
    m, n, fator = dados["m"], dados["n"], dados["fator"]
    grupos = []
    if fator != 1:
        letra = dados["letra"]
        taxa = dados["taxa"]
        razao = r"\frac{M_y-N_x}{N}" if letra == x else r"\frac{N_x-M_y}{M}"
        grupos.append(["Teste de exatidão", [cartao("Comparar as parciais",
            "M_y="+tex(m.diff(y))+r",\quad N_x="+tex(n.diff(x)), razao+"="+tex(taxa),
            f"As derivadas diferem. A razão depende no máximo de {letra}.")]])
        potencia = integrar(taxa, letra, "Integral da razão", grupos)
        grupos.append(["Fator integrante", [cartao("Multiplicar M e N pelo fator",
            r"\mu=e^{"+tex(potencia)+"}", r"\mu="+tex(fator),
            "Escolhemos o sinal do fator em cada intervalo onde ele é não nulo.")]])
        m = sp.expand(m*fator)
        n = sp.expand(n*fator)
    if sp.simplify(m.diff(y)-n.diff(x)) != 0:
        raise ArithmeticError()
    grupos.append(["Exatidão", [cartao("Testar a igualdade das parciais",
        "M="+tex(m)+r",\quad N="+tex(n), "M_y=N_x="+tex(m.diff(y)),
        "Buscamos uma função F com essas derivadas parciais.")]])
    base = integrar(m, x, "Integral de M", grupos)
    resto = sp.simplify(n-base.diff(y))
    grupos.append(["Parcela em y", [cartao("Comparar com N", "F="+tex(base)+"+h(y)",
        "h'(y)="+tex(resto), "Subtraímos de N a derivada em y da parcela conhecida.")]])
    extra = integrar(resto, y, "Integral em " + str(y), grupos)
    c = constante(problema)
    forma = sp.Eq(base+extra, c)
    grupos.append(["Potencial", [cartao("Fixar o nível", "dF=0", tex(forma),
        "F é constante ao longo da solução.")]])
    return Solucao(dados["nome"], forma, [c], grupos)


def auxiliar(x, y, f):
    from leitura_edo import Problema, derivada
    linha = derivada(y, 1)
    return Problema(x, y, 1, linha-f, linha, f)


def voltar(problema, dados, sub, nova, troca, perdidas):
    y = problema.y
    relacao = sub.geral
    if isinstance(relacao, sp.Equality):
        forma = relacao.subs(nova, troca)
        if forma.lhs.is_rational_function(y):
            forma = sp.Eq(min((forma.lhs, sp.expand(forma.lhs), sp.factor(forma.lhs)), key=sp.count_ops), forma.rhs)
    else:
        candidatas = sp.solve(troca-relacao, y)
        forma = candidatas[0] if len(candidatas) == 1 else sp.Eq(troca-relacao.subs(sub.constantes[0], 0), sub.constantes[0]) if sp.diff(relacao, sub.constantes[0]) == 1 else sp.Eq(troca-relacao, 0)
    texto = tex(forma) if isinstance(forma, sp.Equality) else _igual(y, forma, problema)
    antes = tex(relacao) if isinstance(relacao, sp.Equality) else _igual(nova, relacao, problema)
    sub.grupos.append(["Retorno", [cartao("Desfazer a substituição", antes, texto,
        "Substituímos a variável auxiliar e isolamos a função quando há um único ramo.",
        _igual(nova, troca, problema))]])
    return Solucao(dados["nome"], forma, sub.constantes, sub.grupos, perdidas)


def mudar_linear(problema, dados):
    from classificar import isolar
    x, y = problema.x, problema.y
    v = simbolo("v" if str(y) != "v" and str(x) != "v" else "w")
    perdidas = []
    if dados["nome"] == "Bernoulli":
        grau = 1-dados["n"]
        troca = y**grau
        p, q = grau*dados["p"], grau*dados["q"]
        if dados["n"].is_positive:
            perdidas.append(sp.S.Zero)
    else:
        particular = dados["particular"]
        perdidas.append(particular)
        troca = 1/(y-particular)
        f = isolar(problema)[0]
        p = f.diff(y).subs(y, particular)
        q = -f.diff(y, 2)/2
    novo = auxiliar(x, v, q-p*v)
    sub = linear(novo, {"p":p, "q":q})
    passos = [cartao("Transformar em uma equação linear", _igual(v, troca, problema),
        _igual(novo.esquerda, novo.direita, novo),
        "Derivamos a troca pela regra da cadeia e substituímos a derivada original.",
        tex(v)+"'="+tex(troca.diff(x)+troca.diff(y)*problema.derivada(1), problema))]
    if dados["nome"] == "Riccati":
        passos.insert(0, cartao("Testar uma solução particular", _igual(y, particular, problema),
            _igual(particular.diff(x), sp.simplify(f.subs(y, particular)), problema),
            "O teste por substituição permite reduzir a equação."))
    sub.grupos.insert(0, ["Mudança de função", passos])
    return voltar(problema, dados, sub, v, troca, perdidas)


def mudar_separavel(problema, dados):
    x, y = problema.x, problema.y
    if "fv" in dados:
        nova = dados["v"]
        troca = y/x
        g, h = 1/x, dados["fv"]-nova
        inversa = x*nova
    else:
        nova = dados["u"]
        troca = dados["a"]*x+y
        g, h = sp.S.One, dados["a"]+dados["fu"]
        inversa = nova-dados["a"]*x
    novo = auxiliar(x, nova, g*h)
    sub = separavel(novo, {"g":g, "h":h})
    sub.grupos.insert(0, ["Substituição", [cartao("Separar após a troca",
        _igual(y, inversa, problema), _igual(novo.esquerda, novo.direita, novo),
        "Derivamos a expressão e isolamos a derivada da nova função.")]])
    perdidas = [inversa.subs(nova, r) for r in sub.perdidas]
    return voltar(problema, dados, sub, nova, troca, perdidas)


def ramos(problema, dados):
    from edo import solucao_geral
    grupos = []
    formas = []
    paradas = []
    for raiz in dados["raizes"]:
        novo = auxiliar(problema.x, problema.y, raiz)
        sub, _ = solucao_geral(novo, reserva=False)
        if not sub or conferir(problema, sub.geral, sub.constantes)[0] != "certo":
            raise ArithmeticError()
        grupos.append(["Ramo", [cartao("Isolar uma raiz", tex(problema.expressao, problema)+"=0",
            _igual(novo.esquerda, raiz, novo), "Verificamos este ramo na equação original.")]])
        grupos.extend(sub.grupos)
        formas.append(sub.geral)
        paradas.extend(sub.perdidas)
    resultado = Solucao("ramos", formas[0], sub.constantes, grupos, list(dict.fromkeys(paradas)))
    resultado.outras = formas[1:]
    return resultado


METODOS.update({
    "integração direta": direta,
    "exata": exata,
    "fator integrante": exata,
    "Bernoulli": mudar_linear,
    "Riccati": mudar_linear,
    "homogênea": mudar_separavel,
    "troca linear": mudar_separavel,
    "ramos": ramos,
})

def aplicar_operador(forma, coeficientes, x):
    return sum(c*forma.diff(x, i) for i, c in enumerate(coeficientes))


def completar(problema, solucao, dados, particular):
    solucao.metodo = dados["nome"]
    completa = solucao.geral + particular
    solucao.grupos.append(["Superposição", [cartao("Somar a solução particular",
        "y_p="+tex(particular), _igual(problema.y, completa, problema),
        "A parte homogênea acrescenta zero ao lado direito.")]])
    solucao.geral = completa
    return solucao


def determinar(problema, dados):
    from sympy.solvers.ode.nonhomogeneous import _undetermined_coefficients_match
    x = problema.x
    g = dados["g"]
    coef = dados["coeficientes"]
    solucao = constantes_homogenea(problema, dados)
    conjunto = _undetermined_coefficients_match(g, x).get("trialset")
    if not conjunto:
        raise ArithmeticError()
    bases = []
    tabela = []
    for termo in sorted(conjunto, key=sp.default_sort_key):
        novo = termo
        s = 0
        while sp.simplify(aplicar_operador(novo, coef, x)) == 0 or novo in bases:
            novo *= x
            s += 1
            if s > problema.ordem + len(conjunto):
                raise ArithmeticError()
        if s:
            tabela.append(["", tex(termo)+r"\;\to\;"+tex(novo)])
        bases.append(novo)
    letras = sp.symbols("a_1:"+str(len(bases)+1), cls=sp.Dummy)
    tentativa = sum(a*f for a,f in zip(letras,bases))
    passos = [cartao("Escolher a forma de tentativa", tex(g), "y_p="+tex(tentativa),
        "Usamos termos independentes da solução homogênea. Na ressonância multiplicamos por x para cada repetição.",
        "x^s y_p", tabela)]
    for i in range(1,problema.ordem+1):
        passos.append(cartao("Derivar a tentativa", tex(tentativa.diff(x,i-1)),
            tex(tentativa.diff(x,i)), "Derivamos cada parcela em relação à variável independente."))
    residuo = sp.expand(aplicar_operador(tentativa,coef,x)-g)
    grupos = {}
    for termo in sp.Add.make_args(residuo):
        valor, base = termo.as_independent(x)
        grupos[base] = grupos.get(base,0)+valor
    achadas = sp.solve(list(grupos.values()),letras,dict=True)
    if not achadas or len(achadas[0]) != len(letras):
        raise ArithmeticError()
    passos.append(cartao("Igualar os coeficientes", tex(residuo)+"=0",
        r",\;".join(tex(a)+"="+tex(v) for a,v in achadas[0].items()), "O coeficiente de cada função independente deve ser zero.",
        escolhas=[[r"\text{coeficiente de }"+tex(base) if base != 1 else r"\text{termo constante}",tex(v)+"=0"] for base,v in grupos.items()]))
    solucao.grupos.append(["Tentativa", passos])
    return completar(problema, solucao, dados, tentativa.subs(achadas[0]))


def variar(problema, dados, solucao=None):
    solucao = solucao or constantes_homogenea(problema, dados)
    x = problema.x
    base = [solucao.geral.diff(c) for c in solucao.constantes]
    matriz = sp.Matrix([[f.diff(x,i) for f in base] for i in range(len(base))])
    w = sp.simplify(matriz.det())
    solucao.grupos.append(["Wronskiano", [cartao("Calcular o determinante", tex(matriz),
        "W="+tex(w), "As colunas são as soluções da homogênea e suas derivadas.")]])
    particular = sp.S.Zero
    for i, f in enumerate(base):
        alterada = matriz.copy()
        alterada[:,i] = sp.Matrix([0]*(len(base)-1)+[dados["g"]])
        taxa = sp.trigsimp(sp.simplify(alterada.det()/w))
        solucao.grupos.append(["Cramer", [cartao("Substituir a coluna "+str(i+1),
            tex(alterada), "u_{%d}'="% (i+1)+tex(taxa),
            "Dividimos o determinante da matriz alterada pelo wronskiano.")]])
        particular += f*integrar(taxa, x, "Integral de u′"+str(i+1), solucao.grupos)
    return completar(problema,solucao,dados,sp.simplify(particular))


def euler_cauchy(problema, dados):
    x = problema.x
    r = simbolo("r")
    poli = sp.expand(sum(a*sp.ff(r,i) for i,a in enumerate(dados["coeficientes"])))
    coef = [poli.coeff(r,i) for i in range(problema.ordem+1)]
    solucao = constantes_homogenea(problema, {"coeficientes":coef})
    solucao.metodo = dados["nome"]
    solucao.condicao = tex(x)+">0"
    solucao.grupos.insert(0,["Euler-Cauchy",[cartao("Usar potências", "y=x^r",
        tex(poli)+"=0", "Cada derivada introduz um fator decrescente. Na equação auxiliar, x representa o logaritmo da variável original.")]])
    geral = sp.simplify(solucao.geral.subs(x,sp.log(x)))
    solucao.grupos.append(["Retorno",[cartao("Voltar à variável positiva",tex(solucao.geral),
        tex(geral),"Substituímos o argumento das exponenciais por ln x, com x positivo.")]])
    solucao.geral = geral
    return variar(problema,dados,solucao) if dados["g"] != 0 else solucao


def reduzir(problema, dados):
    from edo import solucao_geral
    from leitura_edo import Problema, derivada
    x,y = problema.x, problema.y
    p = simbolo("p")
    sem_x = dados["nome"] == "sem x"
    if sem_x:
        expr = problema.expressao.subs({problema.derivada(2):p*derivada(p,1), problema.derivada(1):p})
        novo = Problema(y,p,1,expr,expr,sp.S.Zero)
    else:
        expr = problema.expressao.subs({d:derivada(p,i) for i,d in enumerate(problema.derivadas[1:])})
        novo = Problema(x,p,problema.ordem-1,expr,expr,sp.S.Zero)
    sub,_ = solucao_geral(novo, reserva=False)
    if not sub or isinstance(sub.geral,sp.Equality):
        raise ArithmeticError()
    grupos = [["Redução", [cartao("Baixar a ordem",tex(problema.expressao,problema)+"=0",
        tex(expr,novo)+"=0","Usamos a regra da cadeia em p(y)." if sem_x else "Cada derivada passa a ter uma ordem a menos.",
        "p=y',\\quad y''=p\\,dp/dy" if sem_x else "p=y'")]],*sub.grupos]
    if sem_x:
        if sub.geral.has(sp.Integral):
            raise ArithmeticError()
        # O símbolo C da primeira integração não pode colidir com o da segunda.
        if sub.geral == sub.constantes[0]*y:
            a,b = constante(problema,1), constante(problema,2)
            geral = b*sp.exp(a*x)
            grupos.append(["Segunda integração",[cartao("Separar e integrar", "y'=C_1 y",
                "y="+tex(geral),"De ln|y| = C₁x + constante, o sinal entra em C₂, incluindo a solução zero.")]])
            return Solucao(dados["nome"], geral, [a,b], grupos)
        a,b = constante(problema,1), constante(problema,2)
        taxa = sub.geral.subs(sub.constantes[0], a)
        segunda = separavel(auxiliar(x,y,taxa), {"g":sp.S.One, "h":taxa})
        grupos.extend(segunda.grupos)
        if isinstance(segunda.geral,sp.Equality):
            if not segunda.geral.lhs.is_polynomial(y):
                raise ArithmeticError()
            relacao = segunda.geral.subs(segunda.constantes[0],b)
            formas = [f for f in sp.solve(relacao,y) if not f.has(sp.I)]
            if len(formas) != 2:
                raise ArithmeticError()
            formas.reverse()
            grupos.append(["Retorno",[cartao("Isolar a função",tex(relacao),
                r",\;".join(_igual(y,f,problema) for f in formas),
                "A raiz tem dois sinais. A condição inicial escolhe um deles.")]])
            solucao = Solucao(dados["nome"],formas[0],[a,b],grupos)
            solucao.outras = formas[1:]
            return solucao
        geral = segunda.geral.subs(segunda.constantes[0],b)
        grupos.append(["Retorno",[cartao("Distinguir as duas constantes",tex(segunda.geral),
            tex(geral),"A segunda constante é independente da primeira.")]])
        return Solucao(dados["nome"],geral,[a,b],grupos)
    primeiras = [constante(problema,i+1) for i in range(len(sub.constantes))]
    forma_p = sub.geral.subs(dict(zip(sub.constantes,primeiras)),simultaneous=True)
    if primeiras != sub.constantes:
        grupos.append(["Primeira constante",[cartao("Dar nome à primeira constante","p="+tex(sub.geral),
            "p="+tex(forma_p),"Haverá outra constante no fim, então numeramos.")]])
    primitiva = integrar(forma_p,x,"Integral de p",grupos)
    c = constante(problema,problema.ordem)
    geral = primitiva+c
    grupos.append(["Retorno",[cartao("Recuperar a função","y'="+tex(forma_p),
        "y="+tex(geral),"Somamos uma nova constante de integração.")]])
    return Solucao(dados["nome"],geral,[*primeiras,c],grupos)


METODOS.update({
    "coeficientes a determinar": determinar,
    "variação dos parâmetros": variar,
    "Euler-Cauchy": euler_cauchy,
    "sem y": reduzir,
    "sem x": reduzir,
})

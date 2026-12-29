"""Porta de entrada do motor: recebe um pedido em JSON e devolve a resposta em JSON.

Cada ação é uma função em ACOES. Um erro de leitura volta como {"erro": mensagem}, pronto para a tela.
Pedido: {"acao", "arvore", "variavel", "valores": {"a": "2"}}. Os dois últimos podem faltar.
As ações são separadas para uma demorada não segurar as outras: a tela pede uma por vez e mostra o que já chegou.
"""
import copy
import json

import sympy as sp

import assintotas
import curva
import dominio
import equacao
import exata
import limites
import leitura
from funcao import cartao, como_digitada, letras_de, escolher_variavel, ler_funcao, tex, tirar_nome


def atender(texto):
    pedido = json.loads(texto)
    try:
        resposta = ACOES[pedido["acao"]](pedido)
    except leitura.ErroDeLeitura as erro:
        resposta = {"erro": str(erro)}
    except Exception as erro:  # nenhuma mensagem em inglês do SymPy chega à tela
        resposta = {"erro": "Não consegui fazer esta conta.", "detalhe": repr(erro)}
    return json.dumps(resposta, ensure_ascii=False)


_ultima = {}  # a tela pede sete partes da mesma função: domínio e raízes são achados uma vez só


def _guardado(pedido, nome, fazer):
    chave = json.dumps([pedido["arvore"], pedido.get("variavel"), pedido.get("valores")], sort_keys=True)
    if _ultima.get("chave") != chave:
        _ultima.clear()
        _ultima["chave"] = chave
    if nome not in _ultima:
        _ultima[nome] = fazer()
    return _ultima[nome]


def _funcao(pedido):
    return _guardado(pedido, "funcao", lambda: ler_funcao(pedido["arvore"], pedido.get("variavel"), pedido.get("valores")))


def _dominio(pedido):
    """(Dominio, grupos de cartões)."""
    return _guardado(pedido, "dominio", lambda: dominio.achar(_funcao(pedido)))


def _raizes(pedido):
    """Uma cópia, porque achar_zeros tira dela as raízes que estão fora do domínio."""
    return copy.copy(_guardado(pedido, "raizes", lambda: _resolver(_funcao(pedido), _dominio(pedido)[0])))


def _resolver(funcao, achado):
    """A busca com números não vê um zero em ponto isolado do domínio, como x = 0 em √(x² + 3x) − √(x² − x)."""
    raizes = equacao.resolver(funcao.expressao, funcao.x)
    for p in achado.pontos_de_borda():
        novo = all(abs(sp.N(p - outro, 30)) > 1e-15 for outro in raizes.pontos)
        if novo and not p.has(sp.Float) and funcao.no_dominio(p) and funcao.expressao.subs(funcao.x, p) == 0:
            raizes.pontos = equacao.ordenar([*raizes.pontos, p])
    return raizes


def entender(pedido):
    """O que foi digitado, para a pessoa conferir, e as letras que precisam de um número."""
    arvore = tirar_nome(pedido["arvore"])
    expressao = leitura.ler(arvore)
    letras = letras_de(arvore)
    x = escolher_variavel(letras, pedido.get("variavel"))
    return {"funcao": como_digitada(arvore) or tex(expressao), "variavel": str(x), "letras": [str(letra) for letra in letras if letra != x]}


def achar_dominio(pedido):
    funcao = _funcao(pedido)
    achado, grupos = _dominio(pedido)
    return {"dominio": dominio.escrever(achado, funcao.x), "palavras": dominio.em_palavras(achado, funcao.x),
            "faixa": achado.faixa, "grupos": grupos}


def achar_zeros(pedido):
    """Zeros que estão no domínio, os que foram recusados, e f(0)."""
    funcao = _funcao(pedido)
    achado, _ = _dominio(pedido)
    if achado.vazio:
        return {"zeros": r"\text{nenhuma raiz real}", "todos": False, "fora": [], "faixa": None, "cartoes": [], "em_zero": None}
    raizes = _raizes(pedido)
    fora = [p for p in raizes.pontos if not funcao.no_dominio(p)]
    raizes.pontos = [p for p in raizes.pontos if funcao.no_dominio(p)]
    raizes.familias = [(base, T) for base, T in equacao.familias_no_dominio(raizes.familias, achado)
                       if any(funcao.no_dominio(sp.N(base + k * T, 40)) for k in range(-6, 7))]
    em_zero = funcao.expressao.subs(funcao.x, 0) if funcao.no_dominio(sp.Integer(0)) else None
    return {"zeros": equacao.tex_raizes(raizes, funcao.x), "todos": raizes.todos,
            "numeros": [float(p) for p in raizes.pontos], "familias": [[float(b), float(T)] for b, T in raizes.familias],
            "so_no_dominio": bool(raizes.familias) and achado.conjunto is not sp.S.Reals,
            "fora": [_rotulo(p) for p in fora], "faixa": raizes.faixa, "cartoes": candidatos(funcao) + completar_zeros(funcao,raizes),
            "em_zero": None if em_zero is None else tex(em_zero)}


def achar_limite(pedido):
    """ponto é uma árvore, como 2, π/2 ou ∞. lado: −1, 0 ou 1."""
    funcao = _funcao(pedido)
    ponto = leitura.ler(pedido["ponto"])
    if ponto.free_symbols or not (ponto.is_extended_real):
        raise leitura.ErroDeLeitura("Escreva um número, ∞ ou −∞ no lugar para onde a variável vai.")
    lado = pedido.get("lado", 0) if ponto.is_finite else 0
    valor, frase, esquerda, direita = limites.limite(funcao, ponto)
    if lado:
        escolhido = esquerda if lado < 0 else direita
        valor, frase = escolhido.valor, limites._frase(escolhido)
    um_lado = lado or (1 if esquerda.situacao == "fora" else -1 if direita.situacao == "fora" else 0)
    cartoes = {} if valor is None else limites.passos(funcao, ponto, um_lado)
    if valor is None and not lado:
        for direcao, resposta in [(-1, esquerda),(1, direita)]:
            if resposta.valor in (sp.oo,-sp.oo):
                itens = limites.sinais_laterais(funcao,ponto,direcao,resposta.valor)
                if itens:
                    cartoes["Sinais pela "+("esquerda" if direcao<0 else "direita")] = itens
    return {"conta": limites.lim(funcao.escrita, funcao.x, ponto, lado), "valor": None if valor is None else tex(valor), "frase": frase,
            "esquerda": _lado(esquerda), "direita": _lado(direita), "metodos": cartoes}


def _lado(lado):
    return {"valor": None if lado.valor is None else tex(lado.valor), "situacao": lado.situacao}


def achar_assintotas(pedido):
    funcao = _funcao(pedido)
    achado, _ = _dominio(pedido)
    a = assintotas.achar(funcao, achado)
    lugar = lambda p, T: equacao.tex_familia(p, T) if T else ("%.8g" % float(p) if p.has(sp.Float) else tex(p))
    numeros = lambda p, T: {"x": float(p), "T": float(T) if T else None}
    return {
        "verticais": [{"reta": f"{tex(funcao.x)}={lugar(p, T)}", "esquerda": _lado(e), "direita": _lado(d), **numeros(p, T)}
                      for p, T, e, d in a["verticais"]],
        "furos": [{"x_tex": lugar(p, T), "y_tex": tex(y), "y": float(y), **numeros(p, T)} for p, T, y in a["furos"]],
        "saltos": [{"x_tex": lugar(p, T), "esquerda": _lado(e), "direita": _lado(d), **numeros(p, T)} for p, T, e, d in a["saltos"]],
        "no_infinito": [{"sinal": s, "tipo": tipo, "reta": assintotas.equacao_da_reta(m, b, funcao.x), "m": float(m), "b": float(b)}
                        for s, tipo, m, b in a["no_infinito"]],
        "cartoes": passos_retas(funcao,a), "duvidas": a["duvidas"], "faixa": achado.faixa,
    }


def tabela(pedido):
    funcao = _funcao(pedido)
    a,b,h = [sp.Rational(str(pedido[chave])) for chave in ("de","ate","passo")]
    if h <= 0 or b<a:
        raise leitura.ErroDeLeitura("Use passo positivo e fim maior ou igual ao início.")
    n = int((b-a)//h)+1
    if n>200:
        raise leitura.ErroDeLeitura("A tabela aceita até 200 linhas. Aumente o passo.")
    linhas = []
    for i in range(n):
        p = a+i*h
        y = funcao.valor(p)
        if not funcao.no_dominio(p):
            valor = None
        elif y is None or abs(y)>1e308 or (y and not float(y)):
            valor = "Não consegui calcular"
        else:
            valor = float(y)
        linhas.append([float(p),valor])
    return {"linhas":linhas}


def repeticoes(base,periodo,a,b):
    if not periodo:
        return [base] if a<=base<=b else []
    inicio = int(sp.ceiling((a-base)/periodo))
    fim = int(sp.floor((b-base)/periodo))
    if fim-inicio>=398:
        raise leitura.ErroDeLeitura("Há muitas repetições para o gráfico. Reduza a faixa.")
    return [base+k*periodo for k in range(inicio,fim+1)]


def marcas(funcao,achado,raizes,a,b):
    pontos = [p for p in raizes.pontos if a<=p<=b]
    for base,periodo in raizes.familias:
        pontos.extend(repeticoes(base,periodo,a,b))
    zeros = [[float(p),0] for p in pontos if funcao.no_dominio(sp.N(p,40))]
    y = funcao.valor(0)
    if a<=0<=b and y is not None and abs(y)<=1e308 and [0,0] not in zeros:
        zeros.append([0,float(y)])
    retas = assintotas.achar(funcao,achado,(a,b))
    verticais = []
    furos = []
    for base,periodo,_,_ in retas["verticais"]:
        for p in repeticoes(base,periodo,a,b):
            if any(funcao.no_dominio(sp.N(p,40)+s*sp.Float("1e-12",40)) for s in (-1,1)):
                verticais.append(float(p))
    for base,periodo,y in retas["furos"]:
        for p in repeticoes(base,periodo,a,b):
            if any(funcao.no_dominio(sp.N(p,40)+s*sp.Float("1e-12",40)) for s in (-1,1)):
                furos.append([float(p),float(y)])
    obliquas = [[float(m),float(c),assintotas.equacao_da_reta(m,c,funcao.x)] for _,_,m,c in retas["no_infinito"]]
    return {"marcas":zeros,"verticais":verticais,"furos":furos,"retas":obliquas,"faixa":raizes.faixa}


def desenhar(pedido):
    funcao = _funcao(pedido)
    inicio, fim = pedido["de"], pedido["ate"]
    if not (isinstance(inicio, (int, float)) and isinstance(fim, (int, float)) and -1e6 <= inicio < fim <= 1e6):
        raise leitura.ErroDeLeitura("Na faixa do gráfico, o início precisa ser menor que o fim.")
    achado, _ = _dominio(pedido)
    detalhes = marcas(funcao,achado,_raizes(pedido),inicio,fim)
    partes = curva.trechos(funcao, achado, float(inicio), float(fim))
    return {**detalhes, "de":inicio,"ate":fim,"trechos": partes, "altura": curva.altura_boa(partes, inicio, fim)}


def conta_exata(pedido):
    """Forma exata de uma conta da aba Calculadora Científica. exato vem None quando não há forma curta."""
    return exata.calcular(pedido["arvore"], pedido.get("angulo", "graus"))


def sinais(pedido):
    funcao = _funcao(pedido)
    achado, _ = _dominio(pedido)
    raizes = _raizes(pedido)
    faixa = equacao.menor_faixa(raizes.faixa,achado.faixa)
    familias = raizes.familias + achado.bordas_periodicas()
    pontos = achado.pontos_de_borda() + list(raizes.pontos)
    if familias:
        faixa = min(faixa or 10,10)
        for base,periodo in familias:
            inicio = int(sp.ceiling((-faixa-base)/periodo))
            fim = int(sp.floor((faixa-base)/periodo))
            if fim-inicio > 200:
                raise leitura.ErroDeLeitura("Há mais de 200 mudanças possíveis de sinal. Não consegui calcular o quadro.")
            pontos.extend(base+k*periodo for k in range(inicio,fim+1))
    if faixa:
        pontos = [p for p in pontos if abs(p)<=faixa] + [sp.sympify(-faixa),sp.sympify(faixa)]
    zeros = list(raizes.pontos)
    for base, periodo in raizes.familias:
        zeros.extend(base + k * periodo for k in range(int(sp.floor((-faixa - base) / periodo)), int(sp.ceiling((faixa - base) / periodo)) + 1))
    pontos = equacao.ordenar(pontos)
    linhas = []

    def no_ponto(p):
        if not funcao.no_dominio(p):
            return "não existe"
        if raizes.todos or any(abs(sp.N(p - zero, 30)) < 1e-15 for zero in zeros):
            return "≈ 0" if p.has(sp.Float) else "0"
        return _sinal(funcao.valor(sp.N(p, 40)))

    def marcar(a, b):
        linhas.append([f"({_rotulo(a)}; {_rotulo(b)})", "0" if raizes.todos else _sinal_do_intervalo(funcao, a, b, len(pontos))])

    anterior = None if faixa else -sp.oo
    for p in pontos:
        if anterior is not None:
            marcar(anterior, p)
        linhas.append([_rotulo(p), no_ponto(p)])
        anterior = p
    if not faixa:
        marcar(anterior, sp.oo)
    return {"linhas": linhas, "faixa": faixa}


def _rotulo(p):
    return tex(sp.Float(p, 8)) if p.has(sp.Float) else tex(p)


def _sinal(valor):
    if valor is None:
        return "Não consegui calcular"
    return "≈ 0" if abs(valor) < 1e-20 else "+" if valor > 0 else "−"


def _sinal_do_intervalo(funcao, a, b, quantos):
    """Confere vários pontos, e não só o do meio: se a busca perdeu uma raiz, o quadro não pode afirmar um sinal só."""
    n = 15 if quantos > 40 else 60
    if a.is_finite and b.is_finite:
        amostras = [a + (b - a) * sp.Rational(i, n) for i in range(1, n)] + [a + (b - a) / 1000, b - (b - a) / 1000]
    elif a.is_finite or b.is_finite:
        ponta, lado = (a, 1) if a.is_finite else (b, -1)
        amostras = [ponta + lado * sp.Float(10) ** sp.Rational(i, 10) for i in range(-30, 31)]
    else:
        amostras = [sp.Integer(0)] + [s * sp.Float(10) ** sp.Rational(i, 10) for i in range(-30, 31) for s in (-1, 1)]
    vistos = set()
    for p in amostras:
        p = sp.N(p, 40)
        vistos.add(_sinal(funcao.valor(p)) if funcao.no_dominio(p) else "não existe")
    certos = vistos - {"≈ 0", "Não consegui calcular"}
    if len(certos) == 1:
        return certos.pop()
    return "muda de sinal" if certos else "≈ 0" if "≈ 0" in vistos else "Não consegui calcular"


def passos_retas(funcao, a):
    lista = []
    x, f = funcao.x, funcao.expressao
    for p,T,e,d in a["verticais"]:
        lugar = assintotas._dentro_do_resto(p,T,funcao)
        for lado,resposta in [(-1,e),(1,d)]:
            if resposta.valor in (sp.oo,-sp.oo):
                lista.append(cartao("Assíntota vertical",limites.lim(f,x,lugar,lado),tex(resposta.valor),
                                    "A função diverge por este lado. A reta vertical passa pelo ponto de aproximação."))
    for sinal,tipo,m,b in a["no_infinito"]:
        ponto = sinal*sp.oo
        if m:
            lista.append(cartao("Inclinação",limites.lim(f/x,x,ponto),tex(m),"Dividimos a função pela variável para achar a inclinação da reta."))
        lista.append(cartao("Assíntota "+("oblíqua" if m else "horizontal"),limites.lim(f-m*x,x,ponto),tex(b),
                            "A diferença entre a função e a reta tende a zero."))
    return lista


def candidatos(funcao):
    """Transformações auxiliares. A decisão final continua com o motor e o domínio original."""
    f, x = funcao.expressao, funcao.x
    radicais = [p for p in f.atoms(sp.Pow) if p.exp == sp.S.Half and p.has(x)]
    logs = [p for p in f.atoms(sp.log) if p.has(x)]
    if len(radicais) == 1 and f.coeff(radicais[0]) == 1:
        radical = radicais[0]
        outro = sp.expand(radical-f)
        g = sp.expand(radical.base-outro**2)
        motivo = "Isolamos a raiz e elevamos ao quadrado. O outro lado precisa ser não negativo."
        titulo = "Elevar ao quadrado"
    elif len(logs) == 2 and all(f.coeff(p)==1/sp.log(10) for p in logs):
        resto = sp.simplify(f-sum(logs)/sp.log(10))
        if not resto.is_Integer or abs(resto)>100:
            return []
        g = sp.expand(logs[0].args[0]*logs[1].args[0]-10**(-resto))
        motivo = "Somamos os logaritmos pelo produto e aplicamos a potência de base 10. Cada argumento precisa ser positivo."
        titulo = "Juntar os logaritmos"
    else:
        return []
    if not g.is_polynomial(x) or sp.degree(g,x)!=2:
        return []
    possibilidades = equacao.polinomio(g,x)
    descartados = []
    for p in possibilidades.pontos:
        if not funcao.no_dominio(p) or sp.simplify(f.subs(x,p)).is_zero is False:
            descartados.append(limites._curto(p))
    if not descartados:
        return []
    return [cartao(titulo,tex(f)+"=0",tex(sp.factor(g))+"=0",motivo),
            cartao("Verificar os candidatos",tex(g)+"=0",equacao.tex_raizes(possibilidades,x),
                   "Na equação original, descartamos "+", ".join(descartados)+" por não satisfazer a igualdade ou o domínio.")]


def completar_zeros(funcao,raizes):
    if raizes.cartoes:
        return raizes.cartoes
    f = funcao.expressao
    lista = [cartao("Condição de zero",tex(f)+"=0",tex(sp.factor(f))+"=0","Fatoramos quando possível e consideramos somente o domínio original.")]
    for p in raizes.pontos:
        lista.append(cartao("Conferir a raiz",tex(f.subs(funcao.x,p)),tex(sp.simplify(f.subs(funcao.x,p))),
                            "Substituímos "+str(funcao.x)+" por "+limites._curto(p)+" na expressão."))
    lista.append(cartao("Resolver no domínio",tex(f)+"=0",equacao.tex_raizes(raizes,funcao.x),
                        "Uma constante só se anula se for zero." if not f.has(funcao.x) else "Conservamos as soluções reais permitidas pelas condições de existência."))
    return lista


ACOES = {"tabela": tabela, "sinais": sinais, "exato": conta_exata, "entender": entender, "dominio": achar_dominio, "zeros": achar_zeros, "limite": achar_limite,
         "assintotas": achar_assintotas, "curva": desenhar}

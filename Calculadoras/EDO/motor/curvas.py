"""Amostragem para a tela, sem executar texto fornecido pelo usuário."""
import math
import sympy as sp
import numerico
import edo
from classificar import isolar
from passos_edo import METODOS, tex
from classificar import classificar


def numero(v):
    try:
        n = float(v)
    except (ValueError,TypeError,OverflowError):
        raise ValueError("Informe um número real finito.") from None
    if not math.isfinite(n):
        raise ValueError("Informe um número real finito.")
    return n


def parametros(letras, pedido):
    resultado = {}
    for letra in letras:
        valor = numero(pedido.get("valores",{}).get(str(letra)))
        if valor <= 0:
            raise ValueError(f"Use um valor positivo para {letra}.")
        resultado[letra] = valor
    return resultado


def integrar(campo, ponto, inicial, fim, avisos):
    trecho, motivo = numerico.resolver(campo,ponto,inicial,fim)
    if motivo:
        limite = format(trecho[-1][0],".7g").replace(".",",")
        avisos.append(f"A integração parou perto de {limite} ({motivo}).")
    return trecho


def tabela(campo,ponto,inicial,pedido,exata=None,avisos=None):
    h = numero(pedido["h"])
    fim = numero(pedido.get("fim"))
    if h <= 0 or fim == ponto:
        raise ValueError("Use h positivo e um ponto final diferente do inicial.")
    tamanho = abs(fim-ponto)/h
    if not 0 < tamanho <= 1000+1e-10:
        raise ValueError("Escolha h para obter entre 1 e 1000 passos.")
    quantidade = math.ceil(tamanho-1e-10) or 1
    metodo = pedido.get("algoritmo","Runge-Kutta 4")
    passo = math.copysign(h,fim-ponto)
    referencia, motivo = numerico.resolver(campo,ponto,inicial,fim)
    if motivo:
        quantidade = math.floor(abs(referencia[-1][0]-ponto)/h)
        fim = ponto+quantidade*passo
        if avisos is not None:
            avisos.append("Tabela interrompida antes do limite numérico. Último ponto em "+format(fim,".7g").replace(".",",")+".")
        if quantidade == 0:
            return []
    linhas = numerico.tabela(campo,ponto,inicial,passo,quantidade-1,metodo)
    ultima = linhas.pop()
    linhas.extend(numerico.tabela(campo,ultima["x"],ultima["estado"],fim-ultima["x"],1,metodo))
    for linha in linhas:
        if not all(math.isfinite(v) for v in linha["estado"]):
            raise ValueError("O método divergiu. Reduza o passo.")
        if exata:
            try:
                valor = numerico._real(exata,linha["x"])
                linha.update(exata=valor,erro=abs(valor-linha["estado"][0]))
            except numerico.ForaDoDominio:
                pass
    return linhas


def altura(pontos,indice,inicial):
    """Faixa vertical que mostra a curva sem deixar um polo esmagar o resto. Cada valor pesa pelo trecho de x que ocupa."""
    trechos = sorted((b[indice],b[0]-a[0]) for a,b in zip(pontos,pontos[1:]))
    if not trechos:
        return [-5,5]
    total = sum(largura for _,largura in trechos)
    def quantil(parte):
        soma = 0
        for valor,largura in trechos:
            soma += largura
            if soma >= parte*total:
                return valor
        return trechos[-1][0]
    baixo,alto = trechos[0][0],trechos[-1][0]
    q1,q9 = quantil(0.1),quantil(0.9)
    folga = 1.5*(q9-q1)
    if alto-baixo > 4*(q9-q1) > 0:
        baixo,alto = max(baixo,q1-folga),min(alto,q9+folga)
    baixo,alto = min(baixo,inicial),max(alto,inicial)
    if 0 < baixo <= 0.5*alto:
        baixo = 0
    if 0.5*baixo <= alto < 0:
        alto = 0
    margem = 0.1*(alto-baixo) or max(1,abs(alto))
    return [baixo-margem,alto+margem]


def dados_curva(campo,ponto,inicial,pedido,exata=None):
    inicio = numero(pedido.get("de",ponto-3))
    fim = numero(pedido.get("ate",ponto+3))
    if inicio >= fim:
        raise ValueError("A extremidade esquerda deve ser menor que a direita.")
    avisos = []
    resposta = dict(faixa=[inicio,fim],pontos=[],avisos=avisos,familia=[],direcoes=[])
    if inicial:
        campo(ponto,inicial)
        esquerda = integrar(campo,ponto,inicial,min(ponto,inicio),avisos)
        direita = integrar(campo,ponto,inicial,max(ponto,fim),avisos)
        pontos = esquerda[:0:-1]+direita
        resposta.update(pontos=pontos,inicial=[ponto,*inicial],
            alturas=[altura(pontos,i+1,valor) for i,valor in enumerate(inicial)])
        if "h" in pedido:
            resposta["linhas"] = tabela(campo,ponto,inicial,pedido,exata,avisos)
        if "avaliar" in pedido:
            alvo = numero(pedido["avaliar"])
            pontos,motivo = numerico.resolver(campo,ponto,inicial,alvo)
            if not motivo:
                resposta["valor"] = pontos[-1][1:]
    return resposta


def familia(solucao,p,faixa,valores):
    if isinstance(solucao.geral,sp.Equality) or len(solucao.constantes) != 1:
        return []
    funcao = sp.lambdify([p.x,solucao.constantes[0]],solucao.geral.subs(valores),"math")
    curvas = []
    for c in [-2,-1,0,1,2]:
        trecho = []
        for i in range(361):
            x = faixa[0]+(faixa[1]-faixa[0])*i/360
            try:
                y = numerico._real(funcao,x,c)
            except numerico.ForaDoDominio:
                y = None
            if y is None or abs(y)>1000 or trecho and abs(trecho[-1][1]-y)>10:
                if len(trecho)>1:
                    curvas.append(trecho)
                trecho = []
            if y is not None and abs(y)<=1000:
                trecho.append([x,y])
        if len(trecho)>1:
            curvas.append(trecho)
    return curvas


def calcular(p,pedido):
    valores = parametros(p.parametros,pedido)
    raizes = isolar(p) if p.ordem == 1 else sp.solve(p.expressao,p.derivada(p.ordem))
    if len(raizes) != 1:
        raise ValueError("Escolha uma derivada explícita única para calcular a curva.")
    campo = numerico.campo_de(p,valores,raizes[0])
    inicial = [numero(v.subs(valores)) for _,_,v in p.condicoes]
    ponto = numero(p.condicoes[0][1]) if inicial else 0
    solucao = None
    exata = None
    metodo = pedido.get("metodo")
    if metodo is None and ("h" in pedido or not inicial):
        metodo = next((d["nome"] for d in classificar(p)["metodos"] if d["nome"] in METODOS),None)
    if metodo in METODOS:
        solucao,_ = edo.solucao_geral(p,metodo)
        if solucao and inicial:
            particular = edo.solucao_particular(p,solucao)[0]
            if particular is not None and not isinstance(particular,sp.Equality) and not solucao.aproximada:
                exata = sp.lambdify(p.x,particular.subs(valores),"math")
    dados = dados_curva(campo,ponto,inicial,pedido,exata)
    if p.ordem == 1:
        dados["direcoes"] = numerico.campo_de_direcoes(campo,dados["faixa"],dados.get("alturas",[[-5,5]])[0])
        if solucao and solucao.situacao == "certo":
            dados["familia"] = familia(solucao,p,dados["faixa"],valores)
    return dados

"""Porta de entrada do motor: recebe um pedido em JSON e devolve a resposta em JSON.

Cada ação é uma função em ACOES. Um erro de leitura volta como {"erro": mensagem}, pronto para a tela.
Pedido: {"acao", "arvore", "condicoes": [árvores], "funcao", "variavel", "metodo"}. Os quatro últimos podem faltar.
"""
import json

import sympy as sp

import edo
import especial
import leitura
import leitura_edo
from classificar import classificar
from passos_edo import tex


def atender(texto):
    pedido = json.loads(texto)
    try:
        if "sistema" in pedido:
            import sistemas
            resposta = sistemas.processar(pedido)
        else:
            resposta = ACOES[pedido["acao"]](pedido)
    except leitura.ErroDeLeitura as erro:
        resposta = {"erro": str(erro)}
    except Exception as erro:  # um erro do SymPy não pode chegar à tela em inglês, com o rastro do Python
        resposta = {"erro": "Não consegui terminar esta conta.", "detalhe": repr(erro)}
    return json.dumps(resposta, ensure_ascii=False)


def _problema(pedido):
    arvore, junto = leitura_edo.separar_condicoes(pedido["arvore"])
    problema = leitura_edo.ler_equacao(arvore, pedido.get("funcao"), pedido.get("variavel"))
    leitura_edo.ler_condicoes([*junto, *pedido.get("condicoes", [])], problema)
    try:
        edo.validar_ponto(problema)
    except ValueError as erro:
        raise leitura.ErroDeLeitura(str(erro)) from erro
    return edo.com_letras_positivas(problema)


def entender(pedido):
    """O que foi digitado, para a pessoa conferir antes do resultado, e os métodos possíveis."""
    problema = _problema(pedido)
    dados = classificar(problema)
    if especial.aceita_laplace(problema):
        dados["metodos"].append({"nome":"Laplace"})
    return {
        "inicio": float(problema.condicoes[0][1]) if problema.condicoes else None,
        "equacao": f"{tex(problema.esquerda, problema)}={tex(problema.direita, problema)}",
        "funcao": str(problema.y), "variavel": str(problema.x), "ordem": problema.ordem,
        "linear": dados["linear"], "homogenea": dados["homogenea"], "autonoma": dados["autonoma"],
        "metodos": [metodo["nome"] for metodo in dados["metodos"]],
        "positivas": [str(letra) for letra in problema.parametros],
    }


def resolver(pedido):
    """Solução geral, soluções constantes, solução com a condição e passos, pelo método pedido ou pelo primeiro que serve."""
    problema = _problema(pedido)
    metodo = pedido.get("metodo")
    if not metodo:
        opcoes = classificar(problema)["metodos"]
        if opcoes and opcoes[0]["nome"] == "séries":
            metodo = "séries"
    if metodo in ("Laplace","séries"):
        try:
            return especial.resposta(problema,metodo)
        except (ValueError,NotImplementedError,ArithmeticError) as erro:
            if pedido.get("metodo"):
                raise leitura.ErroDeLeitura(str(erro)) from erro
            return {"geral": None, "grupos": [], "avisos": [str(erro)]}  # ainda há a solução numérica
    casos = edo.casos_delta(problema)
    if casos and pedido.get("metodo") in (None,"coeficientes constantes"):
        return apresentar_delta(problema, casos, int(pedido.get("caso",0)))
    solucao, _ = edo.solucao_geral(problema, pedido.get("metodo"))
    resposta = {"geral": None, "grupos": [], "avisos": []}
    if solucao:
        resposta |= {
            "metodo": solucao.metodo, "geral": _escrever(solucao.geral, problema), "grupos": solucao.grupos,
            "outras": [_escrever(forma, problema) for forma in getattr(solucao, "outras", [])],
            "perdidas": [_escrever(valor, problema) for valor in solucao.perdidas],
            "condicao": solucao.condicao, "aproximada": solucao.aproximada, "confere": solucao.situacao,
        }
    if problema.condicoes:
        particular, cartoes, avisos = edo.solucao_particular(problema, solucao)
        if solucao and solucao.metodo=="ramos":
            formas = edo.particulares_dos_ramos(problema,solucao)
            if formas:
                particular = formas[0]
                resposta["demais"] = [_escrever(f,problema) for f in formas[1:]]
                avisos.append("Há mais de uma derivada possível. Para o gráfico, informe um ramo explícito.")
        resposta["particular"] = None if particular is None else _escrever(particular, problema)
        resposta["avisos"] = avisos
        if particular is not None:
            faixa = edo.intervalo(problema,particular)
            if faixa is not None:
                resposta["intervalo"] = tex(faixa.as_relational(problema.x))
        elif solucao:
            avisos.append("A fórmula particular não foi confirmada. Use a aproximação numérica dentro do domínio.")
        if cartoes:
            resposta["grupos"] = [*resposta["grupos"], ["Condição inicial", cartoes]]
    resposta["grupos"] = _sem_repetidos(resposta["grupos"])
    return resposta


def _sem_repetidos(grupos):
    """Tira o cartão que não muda nada, como pôr na forma padrão o que já estava nela."""
    limpos = [[titulo, [c for c in cartoes if c["antes"] != c["depois"]]] for titulo, cartoes in grupos]
    return [grupo for grupo in limpos if grupo[1]]


def _escrever(forma, problema):
    if isinstance(forma, sp.Equality):
        return tex(forma, problema)
    if forma.has(sp.Float):
        forma = forma.xreplace({v:v.evalf(6) for v in forma.atoms(sp.Float)})
    return f"{tex(problema.y)}={tex(forma, problema)}"


def apresentar_delta(problema, casos, indice):
    from passos_edo import constante, cartao, aplicar_condicoes, Solucao
    from classificar import coeficientes_lineares
    from conferir_edo import conferir
    from leitura_edo import Problema
    delta, forma = casos[indice]
    c,b,a = coeficientes_lineares(problema)[0]
    x,y = problema.x, problema.y
    constantes = [constante(problema,i) for i in (1,2)]
    sinais = [">","=","<"]
    from itertools import product
    parametros = problema.parametros
    if len(parametros) > 4:
        raise leitura.ErroDeLeitura("Informe valores para reduzir o número de parâmetros do discriminante.")
    verificada = False
    for valores in product((1,2,4,8,16),repeat=len(parametros)):
        trocas = dict(zip(parametros,valores))
        if sp.sign(delta.subs(trocas)) != [1,0,-1][indice]:
            continue
        expr = problema.expressao.subs(trocas)
        instancia = Problema(x,y,2,expr,problema.esquerda.subs(trocas),problema.direita.subs(trocas))
        verificada = conferir(instancia,forma.subs(trocas),constantes)[0] == "certo"
        break
    residuo = sp.simplify(a*forma.diff(x,2)+b*forma.diff(x)+c*forma)
    if indice == 1:
        residuo = sp.simplify(residuo+delta*forma/(4*a))
    if residuo != 0 or not verificada:
        raise leitura.ErroDeLeitura("Não consegui conferir o regime escolhido.")
    passos = [cartao("Calcular o discriminante",tex(a)+"r^2+("+tex(b)+")r+"+tex(c)+"=0",
        r"\Delta="+tex(delta),"O sinal determina se há raízes distintas, repetidas ou complexas."),
        cartao("Montar a família",r"r=\frac{-b\pm\sqrt{\Delta}}{2a}",tex(forma),
        ["Somamos duas exponenciais.","Multiplicamos a segunda solução por x.","Usamos as partes real e imaginária."][indice])]
    resposta = dict(geral=_escrever(forma,problema),metodo="coeficientes constantes",caso=indice,
        confere="certo",condicao=tex(delta)+sinais[indice]+"0",outras=[],perdidas=[],avisos=[],
        grupos=[["Discriminante",passos]])
    if problema.condicoes:
        particulares = aplicar_condicoes(problema,Solucao("delta",forma,constantes,[]))
        if particulares:
            resposta["particular"] = _escrever(particulares[0][0],problema)
            resposta["grupos"].append(["Condição inicial",particulares[0][1]])
    return resposta


def grafico(pedido):
    import curvas
    try:
        return curvas.calcular(_problema(pedido),pedido)
    except (ValueError,ArithmeticError,TypeError) as erro:
        raise leitura.ErroDeLeitura(str(erro) or "O ponto está fora do domínio da equação.") from erro


ACOES = {
    "grafico":grafico,
    "entender": entender,
    "resolver": resolver,
}

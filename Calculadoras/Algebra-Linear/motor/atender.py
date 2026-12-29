"""Porta de entrada do motor: recebe um pedido em JSON e devolve a resposta em JSON.

Cada ação é uma função em ACOES. Um erro de leitura volta como {"erro": mensagem}, pronto para a tela.
"""
import json

import escrita
import expressao
import leitura
import matrizes
from passos_linhas import Reducao


def atender(texto):
    pedido = json.loads(texto)
    try:
        resposta = ACOES[pedido["acao"]](pedido)
    except leitura.ErroDeLeitura as erro:
        resposta = {"erro": str(erro)}
    return json.dumps(resposta, ensure_ascii=False)


def _matrizes(pedido):
    prontas = {}
    for nome, linhas in pedido["matrizes"].items():
        if not any(texto.strip() for linha in linhas for texto in linha):
            continue
        try:
            prontas[nome] = expressao.matriz_de_textos(linhas)
        except leitura.ErroDeLeitura as erro:
            raise leitura.ErroDeLeitura(f"Matriz {nome}, {erro}") from None
    return prontas


def calcular(pedido):
    """Uma expressão sem igualdade, como 2A+3B ou det(A). Exemplo de ação: a versão completa é das etapas 2 e 3."""
    itens = leitura.ler_expressao(pedido["texto"])
    if len(itens) != 1 or itens[0][1] is not None:
        raise leitura.ErroDeLeitura("Equações ficam para a etapa 6.")
    conta = expressao.Conta(_matrizes(pedido))
    saida = expressao.calcular(itens[0][0], conta)
    if isinstance(saida, expressao.Identidade):
        raise leitura.ErroDeLeitura("Aqui não dá para saber o tamanho da identidade. Use uma matriz.")
    decimais = pedido.get("decimais")
    if isinstance(saida, matrizes.Resultado):
        return {"exata": saida.exata, "partes": {nome: escrita.tex(parte, decimais) for nome, parte in saida.partes.items() if expressao.e_matriz(parte)}}
    return {
        "exata": all(operacao["resultado"] is None or operacao["resultado"].exata for operacao in conta.operacoes),
        "resposta": escrita.tex(saida, decimais),
        "operacoes": [operacao["nome"] for operacao in conta.operacoes],
    }


def escalonar(pedido):
    """Exemplo de ação com passos."""
    reducao = Reducao(_matrizes(pedido)["A"]).escalonar()
    return {
        "resposta": escrita.tex(reducao.matriz),
        "condicoes": [escrita.tex(condicao) + r" \neq 0" for condicao in reducao.condicoes],
        "passos": [{"operacao": passo["operacao"], "antes": escrita.tex(passo["antes"]), "depois": escrita.tex(passo["depois"])} for passo in reducao.passos],
    }


ACOES = {"calcular": calcular, "escalonar": escalonar}

def grade(pedido):
    linhas = leitura.ler_tabela(pedido["texto"]) if "texto" in pedido else pedido["linhas"]
    if not linhas or len(linhas) > 10 or any(not 1 <= len(l) <= 10 for l in linhas):
        raise leitura.ErroDeLeitura("Use de 1 a 10 linhas e colunas.")
    largura = max(map(len, linhas))
    try:
        expressao.matriz_de_textos(linhas)
    except leitura.ErroDeLeitura as erro:
        return {"erro": str(erro), "linhas": linhas}
    return {"linhas": [l + [""]*(largura-len(l)) for l in linhas]}


ACOES["grade"] = grade

import relato


def resolver(pedido):
    return relato.resolver(pedido,_matrizes(pedido))


ACOES["resolver"] = resolver
import eliminacao
import sistemas
ACOES["sistema"] = sistemas.resolver
import fatores
import avancadas

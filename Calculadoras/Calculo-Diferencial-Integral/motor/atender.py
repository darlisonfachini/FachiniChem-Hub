"""Porta de entrada do motor: recebe um pedido em JSON e devolve a resposta em JSON.

Cada ação é uma função em ACOES. Um erro de leitura volta como {"erro": mensagem}, pronto para a tela.
"""
import json

import sympy as sp

import leitura
import passos_derivada


def atender(texto):
    pedido = json.loads(texto)
    try:
        resposta = ACOES[pedido["acao"]](pedido)
    except leitura.ErroDeLeitura as erro:
        resposta = {"erro": str(erro)}
    return json.dumps(resposta, ensure_ascii=False)


def entender(pedido):
    """O que foi digitado, em LaTeX, para a pessoa conferir antes do resultado."""
    lido = leitura.ler_pedido(pedido["arvore"])
    return {
        "tipo": lido["tipo"], "linhas": lido.get("linhas", 0),
        "funcao": sp.latex(lido["funcao"], ln_notation=True),
        "letras": sorted(str(letra) for letra in lido["funcao"].free_symbols),
        "variaveis": [str(letra) for letra in lido["variaveis"]],
        "limites": [[str(limite[0]), *(None if parte is None else sp.latex(parte, ln_notation=True) for parte in limite[1:])] for limite in lido["limites"]],
    }


def derivar_uma_vez(pedido):
    """Exemplo de ação com passos. A versão completa faz parte da etapa 2."""
    funcao = leitura.ler_pedido(pedido["arvore"])["funcao"]
    lista, final = passos_derivada.passos(funcao, leitura.simbolo(pedido["variavel"]))
    return {"exata": sp.latex(final, ln_notation=True), "passos": lista}


ACOES = {
    "entender": entender,
    "derivar_uma_vez": derivar_uma_vez,
}


import operacoes
ACOES["resolver"] = operacoes.resolver

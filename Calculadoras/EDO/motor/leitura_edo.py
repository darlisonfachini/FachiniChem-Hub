"""Lê uma equação diferencial escrita em LaTeX e devolve um Problema.

Dentro do motor, y, y', y''... são símbolos comuns: y, y_linha1, y_linha2. Assim, separar, isolar e derivar
usam a álgebra normal do SymPy. A forma com função, y(x), só existe em Problema.como_funcao.
"""
from dataclasses import dataclass, field

import sympy as sp

import leitura
from leitura import ErroDeLeitura, simbolo

ORDEM_MAXIMA = 6


@dataclass
class Problema:
    """A equação é expressao = 0, com expressao escrita em x, y e nas derivadas."""
    x: sp.Symbol
    y: sp.Symbol
    ordem: int
    expressao: sp.Expr
    esquerda: sp.Expr
    direita: sp.Expr
    diferencial: tuple = None  # (M, N), quando a pessoa escreveu M dx + N dy = 0
    condicoes: list = field(default_factory=list)  # (ordem da derivada, x0, valor)

    def derivada(self, ordem):
        return derivada(self.y, ordem)

    @property
    def derivadas(self):
        """[y, y', y'', ...], até a ordem da equação."""
        return [self.derivada(ordem) for ordem in range(self.ordem + 1)]

    @property
    def parametros(self):
        proprios = {self.x, *self.derivadas}
        letras = self.expressao.free_symbols.union(*(valor.free_symbols for _, _, valor in self.condicoes))
        return sorted(letras - proprios, key=str)

    def como_funcao(self):
        """(equação, y(x)) na forma do dsolve do SymPy."""
        funcao = sp.Function(self.y.name)(self.x)
        trocas = {self.derivada(ordem): funcao.diff(self.x, ordem) for ordem in range(self.ordem, 0, -1)}
        return self.expressao.subs(trocas).subs(self.y, funcao), funcao


def derivada(y, ordem):
    return y if ordem == 0 else simbolo(f"{y.name}_linha{ordem}")


def maiusculas_sao_letras(arvore):
    """O leitor toma A(0) e N(1 - N/K) por uma função aplicada, ["A", 0]. Aqui, A e N são letras, como y."""
    if not isinstance(arvore, list) or not arvore:
        return arvore
    nome, partes = arvore[0], [maiusculas_sao_letras(parte) for parte in arvore[1:]]
    if isinstance(nome, str) and len(nome.split("_")[0]) == 1 and nome[0].isupper() and len(partes) == 1:
        return ["InvisibleOperator", nome, ["Delimiter", partes[0]]]
    if nome != "InvisibleOperator":
        return [nome, *partes]
    soltas = []  # r·[N(1 - N/K)] vira r·N·(1 - N/K), para uma letra e o parêntese dela ficarem lado a lado
    for parte in partes:
        soltas.extend(parte[1:] if isinstance(parte, list) and parte[:1] == ["InvisibleOperator"] else [parte])
    return [nome, *soltas]


def ler_equacao(arvore, funcao=None, variavel=None):
    """funcao e variavel são letras escolhidas na tela; sem elas, a escrita decide."""
    arvore = leitura._sem_parenteses(maiusculas_sao_letras(arvore))
    if not (isinstance(arvore, list) and arvore[0] == "Equal" and len(arvore) == 3):
        raise ErroDeLeitura("Escreva uma equação, com um sinal de igual, como y' = x·y.")
    achadas = _procurar(arvore)
    if achadas["diferenciais"] and achadas["funcoes"]:
        raise ErroDeLeitura("Use uma só forma: y', dy/dx ou M dx + N dy = 0.")
    if achadas["diferenciais"]:
        return _ler_diferencial(arvore, achadas["diferenciais"], funcao, variavel)
    if not achadas["funcoes"]:
        raise ErroDeLeitura("Não há derivada na equação. Escreva y', y'' ou dy/dx.")
    if len(achadas["funcoes"]) > 1:
        nomes = " e ".join(sorted(achadas["funcoes"]))
        raise ErroDeLeitura(f"Há mais de uma função derivada: {nomes}. Use a página Sistemas.")
    nome = next(iter(achadas["funcoes"]))
    if funcao and funcao != nome:
        raise ErroDeLeitura(f"A função derivada na equação é {nome}, e não {funcao}.")
    if len(achadas["variaveis"]) > 1:
        raise ErroDeLeitura("Há derivadas em variáveis diferentes. Equações parciais ficam de fora.")
    escrita = next(iter(achadas["variaveis"]), None)
    if escrita and variavel and escrita != variavel:
        raise ErroDeLeitura(f"A equação deriva em {escrita}, e não em {variavel}.")
    letra = escrita or variavel or _variavel_provavel(nome, _letras(arvore))
    if letra == nome:
        raise ErroDeLeitura("A função e a variável precisam ser letras diferentes.")
    lados = [leitura.ler(_trocar(parte, nome, letra)) for parte in arvore[1:]]
    return _montar(nome, letra, *lados)


def _montar(nome, letra, esquerda, direita, diferencial=None):
    y = simbolo(nome)
    expressao = esquerda - direita
    ordem = max((n for n in range(1, ORDEM_MAXIMA + 1) if expressao.has(derivada(y, n))), default=0)
    if ordem == 0:
        raise ErroDeLeitura("As derivadas se cancelam. Não sobra uma equação diferencial.")
    if expressao.has(sp.oo, -sp.oo, sp.zoo, sp.nan):
        raise ErroDeLeitura("Infinito não entra em uma equação.")
    return Problema(simbolo(letra), y, ordem, expressao, esquerda, direita, diferencial)


def _variavel_provavel(nome, letras):
    if nome == "y":
        return "t" if "t" in letras and "x" not in letras else "x"
    return "t" if nome == "x" or "t" in letras or "x" not in letras else "x"


def _letras(arvore):
    if isinstance(arvore, str):
        return {arvore}
    if isinstance(arvore, list):
        return set().union(*(_letras(parte) for parte in arvore[1:]), set())
    return set()


def _derivada_escrita(arvore):
    """(função, ordem, variável ou None) quando este nó é uma derivada; senão, None."""
    if not isinstance(arvore, list):
        return None
    nome, partes = arvore[0], arvore[1:]
    if nome == "Apply" and len(partes) == 2:  # y'(x)
        dentro = _derivada_escrita(partes[0])
        if dentro and isinstance(partes[1], str):
            return dentro[0], dentro[1], partes[1]
        return None
    if nome in ("Prime", "Derivative") and isinstance(partes[0], str):
        return partes[0], partes[1] if len(partes) > 1 else 1, None
    if nome == "Power" and isinstance(partes[0], str) and isinstance(partes[1], list) \
            and partes[1][0] == "Delimiter" and isinstance(partes[1][1], int):  # y^{(4)}
        return partes[0], partes[1][1], None
    if nome == "D":
        ordem = 0
        while isinstance(arvore, list) and arvore[0] == "D":
            variaveis = arvore[2:]
            if len(set(map(str, variaveis))) != 1 or not isinstance(variaveis[0], str):
                raise ErroDeLeitura("Use uma só variável em cada derivada, como dy/dx.")
            ordem += len(variaveis)
            variavel = variaveis[0]
            arvore = leitura._sem_parenteses(arvore[1])
        if _aplicada(arvore):
            arvore = arvore[1]
        if not isinstance(arvore, str):
            raise ErroDeLeitura("Derive só a função, como dy/dx. Abra antes a derivada de um produto ou de uma soma.")
        return arvore, ordem, variavel
    return None


def _aplicada(arvore):
    """y(x): função seguida de uma letra entre parênteses."""
    return (isinstance(arvore, list) and arvore[0] == "InvisibleOperator" and len(arvore) == 3
            and isinstance(arvore[1], str) and isinstance(arvore[2], list)
            and arvore[2][0] == "Delimiter" and isinstance(arvore[2][1], str))


def _procurar(arvore):
    achadas = {"funcoes": set(), "variaveis": set(), "diferenciais": []}

    def andar(no):
        if not isinstance(no, list):
            return
        escrita = _derivada_escrita(no)
        if escrita:
            nome, ordem, variavel = escrita
            if not isinstance(ordem, int) or not 1 <= ordem <= ORDEM_MAXIMA:
                raise ErroDeLeitura(f"A ordem da derivada vai de 1 a {ORDEM_MAXIMA}.")
            achadas["funcoes"].add(nome)
            if variavel:
                achadas["variaveis"].add(variavel)
            return
        if no[0] == "InvisibleOperator":
            for atual, seguinte in zip(no[1:], no[2:]):
                if atual == "d" and isinstance(seguinte, str) and seguinte not in achadas["diferenciais"]:
                    achadas["diferenciais"].append(seguinte)
        for parte in no[1:]:
            andar(parte)

    andar(arvore)
    return achadas


def _trocar(arvore, nome, letra):
    """Põe os símbolos y_linha1, y_linha2... no lugar das derivadas, e y no lugar de y(x)."""
    if not isinstance(arvore, list):
        return arvore
    escrita = _derivada_escrita(arvore)
    if escrita:
        return f"{nome}_linha{escrita[1]}" if escrita[0] == nome else arvore
    if arvore[0] == "InvisibleOperator":
        partes = arvore[1:]
        novas = []
        posicao = 0
        while posicao < len(partes):
            seguinte = partes[posicao + 1] if posicao + 1 < len(partes) else None
            abre = isinstance(seguinte, list) and seguinte[0] == "Delimiter" and len(seguinte) == 2
            if partes[posicao] == nome and abre and seguinte[1] == letra:
                novas.append(nome)
                posicao += 2
                continue
            if partes[posicao] == nome and abre and not _letras([None, seguinte[1]]) - leitura.CONSTANTES.keys():
                raise ErroDeLeitura(f"Escreva {nome}(…) = valor no campo das condições. Para multiplicar, use ·.")
            novas.append(_trocar(partes[posicao], nome, letra))
            posicao += 1
        return novas[0] if len(novas) == 1 else ["InvisibleOperator", *novas]
    return [arvore[0], *(_trocar(parte, nome, letra) for parte in arvore[1:])]


def _ler_diferencial(arvore, letras, funcao, variavel):
    if len(letras) != 2:
        raise ErroDeLeitura("Na forma M dx + N dy = 0, use dois diferenciais, como dx e dy.")
    if funcao is None:
        funcao = "y" if "y" in letras else next((a for a in letras if a not in ("x", "t") and a != variavel), letras[1])
    if funcao not in letras:
        raise ErroDeLeitura(f"Não há d{funcao} na equação.")
    letra = next(outra for outra in letras if outra != funcao)
    if variavel and variavel != letra:
        raise ErroDeLeitura(f"Não há d{variavel} na equação.")
    lados = [leitura.ler(_trocar_diferenciais(parte)) for parte in arvore[1:]]
    dx, dy = simbolo(f"d_dif{letra}"), simbolo(f"d_dif{funcao}")
    soma = sp.expand(sp.together(lados[0] - lados[1]))
    m, n = sp.simplify(soma.coeff(dx, 1)), sp.simplify(soma.coeff(dy, 1))
    if sp.simplify(soma - m * dx - n * dy) != 0 or m.has(dx, dy) or n.has(dx, dy):
        raise ErroDeLeitura("Cada termo precisa ter um só diferencial, dx ou dy.")
    if n == 0 or m == 0 and not n.free_symbols:
        raise ErroDeLeitura("Os diferenciais se cancelam. Não sobra uma equação diferencial.")
    return _montar(funcao, letra, m + n * derivada(simbolo(funcao), 1), sp.Integer(0), (m, n))


def _trocar_diferenciais(arvore):
    if not isinstance(arvore, list):
        return arvore
    if arvore[0] != "InvisibleOperator":
        return [arvore[0], *map(_trocar_diferenciais, arvore[1:])]
    novas = []
    partes = arvore[1:]
    posicao = 0
    while posicao < len(partes):
        if partes[posicao] == "d" and posicao + 1 < len(partes) and isinstance(partes[posicao + 1], str):
            novas.append(f"d_dif{partes[posicao + 1]}")
            posicao += 2
        else:
            novas.append(_trocar_diferenciais(partes[posicao]))
            posicao += 1
    return novas[0] if len(novas) == 1 else ["InvisibleOperator", *novas]


def separar_condicoes(arvore):
    """(equação, [condições]) de "y' = x + y, y(0) = 1", digitado em um campo só."""
    if isinstance(arvore, list) and arvore[0] == "Delimiter" and isinstance(arvore[1], list) and arvore[1][0] == "Sequence":
        return arvore[1][1], arvore[1][2:]
    return arvore, []


def ler_sistema(arvores, variavel=None):
    """Sistema de 1ª ordem, uma equação por função. Devolve (variável, [funções], [f1, f2...]) com y_i' = f_i."""
    arvores = [leitura._sem_parenteses(maiusculas_sao_letras(arvore)) for arvore in arvores]
    achadas = [_procurar(arvore) for arvore in arvores]
    nomes = sorted(set().union(*(achada["funcoes"] for achada in achadas)))
    escritas = set().union(*(achada["variaveis"] for achada in achadas))
    if len(nomes) != len(arvores) or not 2 <= len(nomes) <= 3:
        raise ErroDeLeitura("Um sistema tem 2 ou 3 equações, com uma função derivada para cada uma.")
    if len(escritas) > 1:
        raise ErroDeLeitura("Todas as derivadas precisam ser na mesma variável.")
    letra = next(iter(escritas), None) or variavel or "t"
    if letra in nomes:
        raise ErroDeLeitura("A função e a variável precisam ser letras diferentes.")
    equacoes = []
    for arvore in arvores:
        if arvore[0] != "Equal" or len(arvore) != 3:
            raise ErroDeLeitura("Escreva cada equação com um sinal de igual, como x' = x + 2y.")
        for nome in nomes:
            arvore = _trocar(arvore, nome, letra)
        equacoes.append(leitura.ler(arvore[1]) - leitura.ler(arvore[2]))
    if any(equacao.has(derivada(simbolo(nome), 2)) for equacao in equacoes for nome in nomes):
        raise ErroDeLeitura("Use só derivadas primeiras. Para y'', crie outra função: v = y'.")
    derivadas = [derivada(simbolo(nome), 1) for nome in nomes]
    try:
        achada = sp.solve(equacoes, derivadas, dict=True)
    except NotImplementedError:
        achada = []
    if len(achada) != 1 or len(achada[0]) != len(nomes):
        raise ErroDeLeitura("Não consegui isolar cada derivada do sistema.")
    return simbolo(letra), [simbolo(nome) for nome in nomes], [sp.simplify(achada[0][d]) for d in derivadas]


def ler_condicoes(arvores, problema):
    """Cada árvore é y(x0) = valor, y'(x0) = valor... Todas no mesmo x0, uma por ordem."""
    condicoes = {}
    for arvore in arvores:
        ordem, onde, valor = _ler_condicao(arvore, problema)
        if ordem in condicoes:
            raise ErroDeLeitura("Há duas condições para a mesma derivada.")
        if ordem >= problema.ordem:
            raise ErroDeLeitura(f"Em uma equação de ordem {problema.ordem}, a condição vai até a derivada de ordem {problema.ordem - 1}.")
        condicoes[ordem] = (onde, valor)
    pontos = {onde for onde, _ in condicoes.values()}
    if len(pontos) > 1:
        raise ErroDeLeitura("As condições precisam estar todas no mesmo ponto. Condições de contorno ficam de fora.")
    if condicoes and len(condicoes) < problema.ordem:
        raise ErroDeLeitura(f"Faltam condições: são {problema.ordem}, uma para a função e uma para cada derivada anterior à ordem.")
    problema.condicoes = [(ordem, *condicoes[ordem]) for ordem in sorted(condicoes)]
    return problema


def _ler_condicao(arvore, problema):
    recusa = ErroDeLeitura(f"Escreva a condição como {problema.y}(0) = 1.")
    arvore = leitura._sem_parenteses(maiusculas_sao_letras(arvore))
    if not (isinstance(arvore, list) and arvore[0] == "Equal" and len(arvore) == 3):
        raise recusa
    lado = arvore[1]
    if not isinstance(lado, list) or len(lado) != 3:
        raise recusa
    if lado[0] == "Apply" and _derivada_escrita(lado[1]):
        nome, ordem, _ = _derivada_escrita(lado[1])
        onde = lado[2]
    elif lado[0] == "InvisibleOperator" and isinstance(lado[2], list) and lado[2][0] == "Delimiter":
        nome, ordem, onde = lado[1], 0, lado[2][1]
    else:
        raise recusa
    if nome != problema.y.name:
        raise recusa
    onde, valor = leitura.ler(onde), leitura.ler(arvore[2])
    proibidas = {problema.x, *problema.derivadas}
    if (onde.free_symbols | valor.free_symbols) & proibidas:
        raise ErroDeLeitura("Na condição, use números ou letras que não sejam a função nem a variável.")
    if onde.free_symbols:
        raise ErroDeLeitura("O ponto inicial precisa ser um número. Só o valor da função pode ser uma letra.")
    if onde.is_finite is False or valor.is_finite is False:
        raise ErroDeLeitura("A condição precisa de números finitos.")
    return ordem, onde, valor

"""Lê o que a pessoa digitou: uma célula, uma tabela colada ou uma expressão com matrizes, como 2A+3B.

Nada é executado como código: o texto vira peças, as peças viram uma árvore, e só entram os nomes das listas abaixo.
A árvore é feita de tuplas, como ("+", ("*", ("numero", 2), ("matriz", "A")), ("matriz", "B")).
Quem calcula a árvore é expressao.py.
"""
import re

import sympy as sp


class ErroDeLeitura(ValueError):
    """Mensagem pronta para mostrar ao lado do campo."""


TAMANHO_MAXIMO = 4000
MATRIZES = "ABCDFGH"  # E e I são a identidade; X e Y são as incógnitas
INCOGNITAS = "XY"
CONSTANTES = {"pi": sp.pi, "e": sp.E, "i": sp.I}
GREGAS = {
    "alpha", "beta", "gamma", "delta", "epsilon", "eta", "theta", "kappa", "lambda", "mu", "nu",
    "rho", "sigma", "tau", "phi", "chi", "psi", "omega",
}

# Nome digitado, em português ou em inglês, e o nome usado no resto do programa.
FUNCOES = {
    "det": "det", "determinante": "det", "determinant": "det",
    "inversa": "inversa", "inv": "inversa", "inverse": "inversa",
    "transposta": "transposta", "transpose": "transposta",
    "posto": "posto", "rank": "posto",
    "traco": "traco", "traço": "traco", "tr": "traco", "trace": "traco",
    "adjunta": "adjunta", "adj": "adjunta", "adjugate": "adjunta",
    "pseudoinversa": "pseudoinversa", "pseudoinverse": "pseudoinversa",
    "triangular": "triangular", "escalonada": "triangular", "gauss": "triangular",
    "autovalores": "autovalores", "eigenvalues": "autovalores",
    "autovetores": "autovetores", "eigenvectors": "autovetores",
    "diagonal": "diagonal", "diagonalizar": "diagonal", "diagonalize": "diagonal",
    "jordan": "jordan", "lu": "lu", "cholesky": "cholesky", "qr": "qr", "svd": "svd",
    "lll": "lll", "hnf": "hnf",
    "exp": "exp", "ln": "ln", "log": "log",
    "raiz": "raiz", "sqrt": "raiz", "cbrt": "raiz3",
    "sen": "sen", "sin": "sen", "cos": "cos", "tg": "tg", "tan": "tg", "cotg": "cotg", "cot": "cotg",
    "senh": "senh", "sinh": "senh", "cosh": "cosh", "tgh": "tgh", "tanh": "tgh", "coth": "cotgh", "cotgh": "cotgh",
    "arcsen": "arcsen", "arcsin": "arcsen", "arccos": "arccos", "arctg": "arctg", "arctan": "arctg",
    "arccotg": "arccotg", "arccot": "arccotg",
    "arsenh": "arsenh", "arsinh": "arsenh", "arcosh": "arcosh", "artgh": "artgh", "artanh": "artgh",
    "arcotgh": "arcotgh", "arcoth": "arcotgh",
    "abs": "abs", "modulo": "abs", "conjugado": "conjugado", "conjugate": "conjugado", "arg": "arg",
    "min": "min", "max": "max", "mdc": "mdc", "gcd": "mdc",
    "derivada": "derivada", "derivative": "derivada", "fatorar": "fatorar", "factor": "fatorar",
    "resultante": "resultante", "resultant": "resultante",
}

PECA = re.compile(
    r"(?P<espaco>\s+)"
    r"|(?P<numero>(?:\d*\.\d*\(\d+\)|\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)"
    r"|(?P<nome>[^\W\d_]+(?:_\{?[0-9a-z]+\}?)?)"
    r"|(?P<sinal>[-+*/\\^!'(){}\[\],;=|⊗°])"
)
TROCAS = {"−": "-", "–": "-", "·": "*", "×": "*", "÷": "/", "⋅": "*", "π": "pi", "λ": "lambda", "θ": "theta", "√": "raiz", "²": "^2", "³": "^3", "ᵀ": "^T"}


def simbolo(nome):
    """Toda letra é um número real; n e k são inteiros positivos. Use sempre esta função."""
    if nome in ("n", "k"):
        return sp.Symbol(nome, integer=True, positive=True)
    return sp.Symbol(nome, real=True)


def ler_celula(texto):
    """Árvore de uma célula. Vírgula entre algarismos é decimal, e matrizes não entram."""
    arvore = _Leitor(_trocar(texto), virgula_decimal=True).tudo()
    if _tem_matriz(arvore):
        raise ErroDeLeitura("Dentro de uma célula vão só números, letras minúsculas e funções.")
    return arvore


def ler_expressao(texto):
    """Lista de equações ou expressões: cada item é (lado esquerdo, lado direito ou None)."""
    return _Leitor(_trocar(texto)).linha()


def ler_tabela(texto):
    """Linhas de textos de células, a partir do que foi colado: planilha, texto, {{1,2},{3,4}}, [1 2; 3 4] ou LaTeX."""
    texto = texto.strip()
    if len(texto) > TAMANHO_MAXIMO:
        raise ErroDeLeitura("O texto colado é grande demais.")
    latex = re.search(r"\\begin\{[a-z]*matrix\*?\}(.*?)\\end\{[a-z]*matrix\*?\}", texto, re.S)
    if latex:
        linhas = [linha for linha in re.split(r"\\\\", latex[1]) if linha.strip()]
        return [[celula.strip() for celula in linha.split("&")] for linha in linhas]
    if re.match(r"[\[{(]\s*[\[{(]", texto):
        partes = re.findall(r"[\[{(]([^\[\]{}]*)[\]})]", texto[1:-1])
        return [_separar(parte, com_virgula=True) for parte in partes]
    texto = texto.strip("[]{}")
    linhas = texto.splitlines()
    if len(linhas) == 1 and ";" in texto:
        linhas = texto.split(";")
    return [_separar(linha) for linha in linhas if linha.strip()]


def _separar(linha, com_virgula=False):
    if "\t" in linha:
        partes = linha.split("\t")
    elif ";" in linha:
        partes = linha.split(";")
    elif com_virgula and "," in linha:
        partes = linha.split(",")
    else:
        partes = linha.split()
    return [parte.strip() for parte in partes]


def _trocar(texto):
    if len(texto) > TAMANHO_MAXIMO:
        raise ErroDeLeitura("O texto é grande demais.")
    for antigo, novo in TROCAS.items():
        texto = texto.replace(antigo, novo)
    texto = _sem_latex(texto) if "\\" in texto else texto
    return re.sub(r"\^\{([^{}*]*)\}", r"^(\1)", texto)


def _sem_latex(texto):
    """Aceita o LaTeX mais comum, para poder colar. A barra invertida sozinha continua sendo a divisão à esquerda."""
    texto = re.sub(r"\\begin\{[a-z]*matrix\*?\}(.*?)\\end\{[a-z]*matrix\*?\}", _matriz_de_latex, texto, flags=re.S)
    texto = re.sub(r"_\{([0-9a-z]+)\}", r"_\1 ", texto)
    texto = re.sub(r"\\left\s*\|", " abs(", texto)
    texto = re.sub(r"\\right\s*\|", ")", texto)
    texto = re.sub(r"\\(?:left|right|,|;|!|:|quad)", "", texto)
    texto = re.sub(r"\\(?:cdot|times)(?![a-z])", "*", texto)
    texto = re.sub(r"\\(?:mathrm|operatorname|text)\{([^{}]*)\}", r"\\\1", texto)
    texto = _sem_chaves_de_argumento(texto)
    anterior = None
    while anterior != texto:
        anterior = texto
        texto = re.sub(r"\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}", r"((\1)/(\2))", texto)
        texto = re.sub(r"\\sqrt\[([^\[\]{}]*)\]\{([^{}]*)\}", r"((\2)^(1/(\1)))", texto)
        texto = re.sub(r"\\sqrt\{([^{}]*)\}", r"raiz(\1)", texto)
        texto = re.sub(r"\\overline\{([^{}]*)\}", r"conjugado(\1)", texto)
        texto = re.sub(r"abs\(\{([^{}]*)\}\)", r"abs(\1)", texto)
        texto = re.sub(r"\^\{([^{}*]*)\}", r"^(\1)", texto)
    return re.sub(r"\\([a-z]+)", r" \1 ", texto)


def _sem_chaves_de_argumento(texto):
    """O SymPy escreve \\ln{\\left(x \\right)}^{2} e \\left|{x}\\right|. Tira as chaves em volta do argumento."""
    inicio = re.compile(r"(?:\\(?![dt]?frac|sqrt)[a-z]+(?:\^\{[^{}]*\})?(?=\{\()|\|(?=\{))")
    posicao = 0
    while achado := inicio.search(texto, posicao):
        abre, fundo = achado.end(), 0
        for fecha in range(abre, len(texto)):
            fundo += (texto[fecha] == "{") - (texto[fecha] == "}")
            if fundo == 0:
                texto = texto[:abre] + (texto[abre + 1:fecha]) + texto[fecha + 1:]
                break
        posicao = achado.end()
    return texto


def _matriz_de_latex(achado):
    linhas = [linha.split("&") for linha in re.split(r"\\\\", achado[1]) if linha.strip()]
    return "[" + ",".join("[" + ",".join(linha) + "]" for linha in linhas) + "]"


def _tem_matriz(arvore):
    if not isinstance(arvore, tuple):
        return False
    return arvore[0] in ("matriz", "identidade", "incognita", "literal") or any(_tem_matriz(parte) for parte in arvore[1:])


def numero(texto):
    """Fração exata. 1.3(56) é a dízima 1,3565656..., e 1.2e-4 é 0,00012."""
    achado = re.fullmatch(r"(\d*)\.?(\d*)(?:\((\d+)\))?(?:e([+-]?\d+))?", texto)
    inteiro, decimais, periodo, expoente = achado.groups()
    valor = sp.Rational(int((inteiro + decimais) or 0), 10 ** len(decimais))
    if periodo:
        valor += sp.Rational(int(periodo), (10 ** len(periodo) - 1) * 10 ** len(decimais))
    if expoente:
        if abs(int(expoente)) > 300:
            raise ErroDeLeitura("O expoente do número é grande demais.")
        valor *= sp.Integer(10) ** int(expoente)
    return valor


class _Leitor:
    """Da menor para a maior prioridade: soma, produto, sinal, potência."""

    def __init__(self, texto, virgula_decimal=False):
        if virgula_decimal:
            texto = re.sub(r"(\d),(\d)", r"\1.\2", texto)
        else:
            texto = _virgulas_de_fora(texto)
        self.pecas = _pecas(texto)
        self.posicao = 0

    def _atual(self):
        return self.pecas[self.posicao] if self.posicao < len(self.pecas) else ("fim", "")

    def _avancar(self):
        peca = self._atual()
        self.posicao += 1
        return peca

    def _se(self, sinal):
        if self._atual() == ("sinal", sinal):
            self.posicao += 1
            return True
        return False

    def _exigir(self, sinal):
        if not self._se(sinal):
            raise ErroDeLeitura(f"Falta “{sinal}” na expressão.")

    def tudo(self):
        arvore = self._soma()
        self._exigir_fim()
        return arvore

    def _exigir_fim(self):
        if self._atual()[0] != "fim":
            raise ErroDeLeitura(f"Não entendi a partir de “{self._atual()[1]}”.")

    def linha(self):
        itens = []
        while True:
            esquerda = self._soma()
            itens.append((esquerda, self._soma() if self._se("=") else None))
            if not (self._se(",") or self._se(";")):
                break
        self._exigir_fim()
        return itens

    def _soma(self):
        arvore = self._produto()
        while self._atual() in (("sinal", "+"), ("sinal", "-")):
            sinal = self._avancar()[1]
            arvore = (sinal, arvore, self._produto())
        return arvore

    def _produto(self):
        arvore = self._com_sinal()
        while True:
            tipo, texto = self._atual()
            if tipo == "sinal" and texto in "*/\\⊗":
                self.posicao += 1
                arvore = (texto, arvore, self._com_sinal())
            elif tipo == "numero":  # "1..2", "1 2" e "x2" são quase sempre erro de digitação
                raise ErroDeLeitura(f"Falta um sinal antes de “{texto}”.")
            elif tipo == "nome" or (tipo == "sinal" and texto in "({["):
                arvore = ("*", arvore, self._potencia())
            else:
                return arvore

    def _com_sinal(self):
        if self._se("-"):
            return ("menos", self._com_sinal())
        if self._se("+"):
            return self._com_sinal()
        return self._potencia()

    def _potencia(self):
        arvore = self._com_sufixo()
        while self._se("^"):
            especial = self._expoente_especial()
            if especial:
                arvore = ("funcao", especial, arvore)
                continue
            expoente = self._com_sinal()  # 2^3^2 = 2^(3^2)
            arvore = ("^", arvore, expoente)
        return arvore

    def _expoente_especial(self):
        if self._atual() == ("nome", "T"):  # x^t é potência; só o T maiúsculo transpõe
            self.posicao += 1
            return "transposta"
        if self._atual() == ("sinal", "{"):
            miolo = [texto for _, texto in self.pecas[self.posicao + 1:self.posicao + 3]]
            if miolo == ["*", "}"]:
                self.posicao += 3
                return "adjunta_hermitiana"
        return None

    def _com_sufixo(self):
        arvore = self._atomo()
        while True:
            if self._se("!"):
                arvore = ("funcao", "fatorial", arvore)
            elif self._se("'"):
                arvore = ("funcao", "transposta", arvore)
            elif self._se("°"):
                arvore = ("*", arvore, ("/", ("constante", "pi"), ("numero", sp.Integer(180))))
            else:
                return arvore

    def _atomo(self):
        tipo, texto = self._avancar()
        if tipo == "numero":
            return ("numero", numero(texto))
        if tipo == "nome":
            return self._nome(texto)
        if texto == "(":
            arvore = self._soma()
            if self._se("|"):
                arvore = ("aumentada", arvore, self._soma())
            self._exigir(")")
            return arvore
        if texto == "|":
            arvore = self._soma()
            self._exigir("|")
            return ("funcao", "abs", arvore)
        if texto in ("{", "[") and self._atual() != ("sinal", texto):  # [x+1] agrupa; [[1,2],[3,4]] é matriz
            arvore = self._soma()
            self._exigir({"{": "}", "[": "]"}[texto])
            return arvore
        if texto in ("{", "["):
            return self._literal(texto)
        if tipo == "fim":
            raise ErroDeLeitura("A expressão está incompleta.")
        raise ErroDeLeitura(f"Não esperava “{texto}” aqui.")

    def _nome(self, texto):
        if texto.lower() in FUNCOES and (len(texto) > 1):
            return self._funcao(texto)
        if texto in ("rad", "deg"):
            return ("numero", sp.Integer(1)) if texto == "rad" else ("/", ("constante", "pi"), ("numero", sp.Integer(180)))
        if texto in CONSTANTES:
            return ("constante", texto)
        if texto in ("I", "E"):
            return ("identidade",)
        if texto in INCOGNITAS:
            return ("incognita", texto)
        if len(texto) == 1 and texto in MATRIZES:
            return ("matriz", texto)
        base = texto.split("_")[0]
        if base in GREGAS or (len(base) == 1 and base.islower()):
            return ("letra", re.sub(r"[{}]", "", texto))
        if base.islower() and len(base) > 1:
            raise ErroDeLeitura(f"Não conheço “{texto}”. Para multiplicar letras, escreva {'*'.join(base[:3])}.")
        raise ErroDeLeitura(f"Não conheço “{texto}”.")

    def _funcao(self, texto):
        nome = FUNCOES[texto.lower()]
        expoente = None
        if self._se("^"):  # sen^2(x) é (sen x)^2
            expoente = self._com_sufixo()
            if expoente[0] != "numero" or expoente[1] < 2:
                raise ErroDeLeitura(f"Para elevar “{texto}”, escreva ({texto}(x))^n. Para a função inversa, use o nome dela, como arcsen(x).")
        if self._se("("):
            argumentos = [self._soma()]
            while self._se(",") or self._se(";"):
                argumentos.append(self._soma())
            self._exigir(")")
        else:
            argumentos = [self._argumento_sem_parenteses(texto)]
        arvore = ("funcao", nome, *argumentos)
        return ("^", arvore, expoente) if expoente else arvore

    def _argumento_sem_parenteses(self, texto):
        """sen 2x é sen(2x). O argumento para em um sinal, em um parêntese ou em outra função."""
        arvore = None
        while self._atual()[0] == "numero" and arvore is None or self._atual()[0] == "nome" and (
                len(self._atual()[1]) == 1 or self._atual()[1].lower() not in FUNCOES):
            parte = self._potencia()
            arvore = ("*", arvore, parte) if arvore else parte
        if arvore is None:
            raise ErroDeLeitura(f"Ponha parênteses depois de “{texto}”, como em {texto}(A).")
        return arvore

    def _literal(self, abre):
        fecha = {"{": "}", "[": "]"}[abre]
        linhas = []
        while True:
            self._exigir(abre)
            linha = [self._soma()]
            while self._se(","):
                linha.append(self._soma())
            self._exigir(fecha)
            linhas.append(tuple(linha))
            if not self._se(","):
                break
        self._exigir(fecha)
        if len({len(linha) for linha in linhas}) != 1:
            raise ErroDeLeitura("As linhas da matriz têm tamanhos diferentes.")
        if any(_tem_matriz(celula) for linha in linhas for celula in linha):
            raise ErroDeLeitura("Não use uma matriz dentro de outra.")
        return ("literal", *linhas)


def _virgulas_de_fora(texto):
    """Fora de parênteses e chaves, 0,5 é decimal. Dentro delas, a vírgula separa."""
    fundo = 0
    letras = list(texto)
    for posicao, letra in enumerate(letras):
        fundo += (letra in "({[") - (letra in ")}]")
        cercada = 0 < posicao < len(letras) - 1 and letras[posicao - 1].isdigit() and letras[posicao + 1].isdigit()
        if letra == "," and fundo == 0 and cercada:
            letras[posicao] = "."
    return "".join(letras)


def _pecas(texto):
    pecas = []
    posicao = 0
    while posicao < len(texto):
        achado = PECA.match(texto, posicao)
        if not achado:
            raise ErroDeLeitura(f"Não entendi o símbolo “{texto[posicao]}”.")
        tipo, trecho = achado.lastgroup, achado[0]
        if tipo == "nome" and trecho.isupper() and trecho.lower() not in FUNCOES:
            pecas += [("nome", letra) for letra in trecho]  # AB é A vezes B
        elif tipo != "espaco":
            pecas.append((tipo, trecho))
        posicao = achado.end()
    if not pecas:
        raise ErroDeLeitura("Escreva uma expressão.")
    return pecas

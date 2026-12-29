"""Redução por linhas, passo a passo. Serve a: triangular, posto, inversa, LU, sistemas, determinante e autovetores.

Um passo é {"tipo", "origem", "pivo", "fator", "destino", "operacao", "antes", "depois"}.
"operacao" já vem em LaTeX, como L_{2} - 4 L_{1} \\to L_{2}. As linhas são contadas a partir de 0 nos números e de 1 no texto.
"""
import sympy as sp

from numeros import arrumar, e_zero


class Reducao:
    """Guarda a matriz, os passos, as posições dos pivôs e as condições sobre as letras."""

    def __init__(self, matriz, colunas=None):
        self.matriz = matriz.applyfunc(arrumar)
        self.colunas = matriz.cols if colunas is None else colunas  # numa aumentada, só as primeiras viram pivô
        self.passos = []
        self.pivos = []
        self.condicoes = []
        self.trocas = 0

    def _registrar(self, nova, **dados):
        nova = nova.applyfunc(arrumar)
        self.passos.append({"antes": self.matriz, "depois": nova, **dados})
        self.matriz = nova

    def trocar(self, a, b):
        ordem = list(range(self.matriz.rows))
        ordem[a], ordem[b] = ordem[b], ordem[a]
        self.trocas += 1
        self._registrar(self.matriz[ordem, :], tipo="troca", origem=a, destino=b, fator=None, operacao=rf"L_{{{a + 1}}} \leftrightarrow L_{{{b + 1}}}")

    def multiplicar(self, linha, fator):
        nova = self.matriz.as_mutable()
        nova[linha, :] = fator * nova[linha, :]
        self._registrar(nova.as_immutable(), tipo="multiplicar", origem=linha, destino=linha, fator=fator,
                        operacao=rf"{_vezes(fator)}L_{{{linha + 1}}} \to L_{{{linha + 1}}}")

    def somar(self, destino, origem, fator):
        nova = self.matriz.as_mutable()
        nova[destino, :] = nova[destino, :] + fator * nova[origem, :]
        sinal = "-" if fator.could_extract_minus_sign() else "+"
        self._registrar(nova.as_immutable(), tipo="somar", origem=origem, destino=destino, fator=fator,
                        operacao=rf"L_{{{destino + 1}}} {sinal} {_vezes(-fator if sinal == '-' else fator)}L_{{{origem + 1}}} \to L_{{{destino + 1}}}")

    def _escolher_pivo(self, linha, coluna):
        """A primeira linha com pivô numérico. Um pivô com letra só entra se não houver outro, e vira condição."""
        com_letra = None
        for candidata in range(linha, self.matriz.rows):
            celula = self.matriz[candidata, coluna]
            if e_zero(celula):
                continue
            if not celula.free_symbols:
                return candidata
            if com_letra is None:
                com_letra = candidata
        if com_letra is not None:
            self._anotar(self.matriz[com_letra, coluna])
        return com_letra

    def _anotar(self, celula):
        if celula not in self.condicoes and -celula not in self.condicoes:
            self.condicoes.append(celula)

    def escalonar(self):
        """Eliminação de Gauss, sem mudar o tamanho das linhas: serve também ao determinante."""
        linha = 0
        for coluna in range(self.colunas):
            if linha == self.matriz.rows:
                break
            escolhida = self._escolher_pivo(linha, coluna)
            if escolhida is None:
                continue
            if escolhida != linha:
                self.trocar(linha, escolhida)
            for abaixo in range(linha + 1, self.matriz.rows):
                if not e_zero(self.matriz[abaixo, coluna]):
                    self.somar(abaixo, linha, arrumar(-self.matriz[abaixo, coluna] / self.matriz[linha, coluna]))
            self.pivos.append((linha, coluna))
            linha += 1
        return self

    def reduzir(self):
        """Gauss-Jordan: cada pivô vira 1, e o resto da coluna vira 0."""
        if not self.pivos:
            self.escalonar()
        for linha, coluna in reversed(self.pivos):
            pivo = self.matriz[linha, coluna]
            if pivo != 1:
                self.multiplicar(linha, arrumar(1 / pivo))
            for acima in range(linha):
                if not e_zero(self.matriz[acima, coluna]):
                    self.somar(acima, linha, arrumar(-self.matriz[acima, coluna]))
        return self


def montante(matriz, colunas=None):
    """Método de Montante (Bareiss): sem frações quando a matriz é inteira. Devolve (matriz final, passos, pivôs, trocas).

    Fora da linha do pivô, cada célula vira (pivô * célula - célula da coluna * célula da linha) / pivô anterior.
    """
    atual = matriz.applyfunc(arrumar)
    colunas = matriz.cols if colunas is None else colunas
    passos, pivos, trocas = [], [], 0
    anterior = sp.Integer(1)
    linha = 0
    for coluna in range(colunas):
        if linha == atual.rows:
            break
        candidatas = [i for i in range(linha, atual.rows) if not e_zero(atual[i, coluna])]
        if not candidatas:
            continue
        candidatas.sort(key=lambda i: len(atual[i, coluna].free_symbols))
        if candidatas[0] != linha:
            ordem = list(range(atual.rows))
            ordem[linha], ordem[candidatas[0]] = ordem[candidatas[0]], ordem[linha]
            nova = atual[ordem, :]
            passos.append({"tipo": "troca", "origem": linha, "destino": candidatas[0], "antes": atual, "depois": nova,
                           "operacao": rf"L_{{{linha + 1}}} \leftrightarrow L_{{{candidatas[0] + 1}}}"})
            atual, trocas = nova, trocas + 1
        pivo = atual[linha, coluna]
        base, divisor, fixa = atual, anterior, linha
        nova = sp.ImmutableMatrix(atual.rows, atual.cols, lambda i, j: base[i, j] if i == fixa else arrumar(
            (pivo * base[i, j] - base[i, coluna] * base[fixa, j]) / divisor))
        passos.append({"tipo": "montante", "pivo": pivo, "divisor": divisor, "origem": linha, "coluna": coluna, "antes": atual, "depois": nova})
        atual, anterior = nova, pivo
        pivos.append((linha, coluna))
        linha += 1
    return atual, passos, pivos, trocas


def _vezes(fator):
    if fator == 1:
        return ""
    if fator == -1:
        return "-"
    texto = sp.latex(fator)
    return rf"\left({texto}\right) " if fator.is_Add else texto + r" \cdot "

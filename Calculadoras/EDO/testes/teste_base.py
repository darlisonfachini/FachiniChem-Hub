"""Testes das partes prontas. Os valores esperados foram achados à mão ou são fórmulas de livro.

Rodar na pasta da ferramenta: .venv\\Scripts\\python -m unittest discover -s testes -p "teste_*.py"
"""
import json
import math
import pathlib
import sys
import unittest

import sympy as sp

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "motor"))

import atender
import edo
import leitura
import leitura_edo
import numerico
from classificar import classificar
from conferir_edo import conferir

x, y = leitura.simbolo("x"), leitura.simbolo("y")
y1, y2, y3, y4 = (leitura_edo.derivada(y, ordem) for ordem in range(1, 5))
C = leitura.simbolo("C")


def problema(expressao, *condicoes):
    ordem = max(n for n in range(1, 5) if expressao.has(leitura_edo.derivada(y, n)))
    novo = leitura_edo.Problema(x, y, ordem, expressao, expressao, sp.Integer(0))
    novo.condicoes = [(n, sp.sympify(onde), sp.sympify(valor)) for n, onde, valor in condicoes]
    return edo.com_letras_positivas(novo)


def nomes(expressao):
    return [metodo["nome"] for metodo in classificar(problema(expressao))["metodos"]]


class Classificacao(unittest.TestCase):
    def test_metodos(self):
        casos = [
            (y1 - x ** 2, ["integração direta"]),
            (y1 - 2 * x * y, ["separável", "linear"]),
            (y1 + 2 * y - x, ["linear"]),
            (y1 + y - x * y ** 2, ["Bernoulli", "Riccati"]),
            (2 * x + y + (x + 2 * y) * y1, ["exata", "homogênea"]),
            (y1 - (x + y) / (x - y), ["homogênea"]),
            (y1 - sp.cos(x + y), ["troca linear"]),
            (y + (2 * x - y * sp.exp(y)) * y1, ["fator integrante"]),
            (y1 + y ** 2 - 1 - x ** 2, ["Riccati"]),
            (y2 - 3 * y1 + 2 * y, ["coeficientes constantes"]),
            (y2 + y - sp.cos(x), ["coeficientes a determinar", "variação dos parâmetros"]),
            (y2 + y - 1 / sp.cos(x), ["variação dos parâmetros"]),
            (y2 + y - sp.exp(x ** 2), ["variação dos parâmetros"]),
            (x ** 2 * y2 + x * y1 - y, ["Euler-Cauchy"]),
            (y2 - x * y, ["séries"]),
            (y2 + y1 ** 2, ["sem y"]),
            (y * y2 - y1 ** 2, ["sem x"]),
            (y1 - sp.sin(x * y), []),
        ]
        for expressao, esperado in casos:
            with self.subTest(expressao=expressao):
                self.assertEqual(nomes(expressao), esperado)

    def test_partes(self):
        bernoulli = classificar(problema(y1 + y / x - x * y ** 3))["metodos"][0]
        self.assertEqual((bernoulli["n"], bernoulli["p"], bernoulli["q"]), (3, 1 / x, x))
        fator = classificar(problema(y + (2 * x - y * sp.exp(y)) * y1))["metodos"][0]
        self.assertEqual(fator["fator"], y)


class Solucoes(unittest.TestCase):
    def geral(self, expressao):
        return edo.solucao_geral(problema(expressao))[0]

    def test_gerais(self):
        c1, c2, c3 = (leitura.simbolo(f"C_{n}") for n in (1, 2, 3))
        casos = [
            (y1 + 2 * y - x, C * sp.exp(-2 * x) + x / 2 - sp.Rational(1, 4)),
            (x * y1 + y - x, C / x + x / 2),
            (y1 - 2 * x * y, C * sp.exp(x ** 2)),
            (y1 - y ** 2, -1 / (x + C)),
            (y2 - 3 * y1 + 2 * y, c1 * sp.exp(x) + c2 * sp.exp(2 * x)),
            (y2 - 2 * y1 + y, c1 * sp.exp(x) + c2 * x * sp.exp(x)),
            (y2 + 2 * y1 + 5 * y, sp.exp(-x) * (c1 * sp.cos(2 * x) + c2 * sp.sin(2 * x))),
            (y3 - y2 + y1 - y, c1 * sp.exp(x) + c2 * sp.cos(x) + c3 * sp.sin(x)),
        ]
        for expressao, esperada in casos:
            with self.subTest(expressao=expressao):
                achada = self.geral(expressao)
                self.assertEqual(sp.simplify(achada.geral - esperada), 0)
                self.assertEqual(achada.situacao, "certo")
                self.assertTrue(achada.grupos)

    def test_solucoes_constantes_nao_se_perdem(self):
        self.assertEqual(self.geral(y1 - y * (1 - y)).perdidas, [0])  # y = 1 é C = 0
        self.assertEqual(self.geral(y1 - y * sp.log(y)).perdidas, [])  # y = 1 é C = 0; em y = 0 não há ln
        self.assertEqual(self.geral(y1 - sp.sqrt(y)).perdidas, [0])
        self.assertEqual(self.geral(y1 ** 2 - y).perdidas, [0])
        self.assertEqual(self.geral(y1 - 2 * x * y).perdidas, [])  # y = 0 é C = 0

    def test_formula_que_vale_so_em_parte(self):
        achada = self.geral(y1 - sp.sqrt(y))
        self.assertEqual(achada.situacao, "em parte")
        self.assertTrue(achada.condicao)

    def test_raizes_aproximadas_sao_avisadas(self):
        self.assertTrue(self.geral(y3 - 3 * y1 + y).aproximada)

    def test_sem_forma_fechada(self):
        for expressao in (y1 - sp.sin(x * y), y1 - x ** 2 - y ** 2):
            with self.subTest(expressao=expressao):
                self.assertIsNone(self.geral(expressao))


class CondicaoInicial(unittest.TestCase):
    def particular(self, expressao, *condicoes):
        pedido = problema(expressao, *condicoes)
        solucao, _ = edo.solucao_geral(pedido)
        return edo.solucao_particular(pedido, solucao)

    def test_particulares(self):
        k = leitura.simbolo("k")
        positivo = sp.Symbol("k", positive=True)
        casos = [
            (y1 + k * y, [(0, 0, 3)], 3 * sp.exp(-positivo * x)),
            (y1 - y * (1 - y), [(0, 0, sp.Rational(1, 2))], 1 / (1 + sp.exp(-x))),
            (y1 - y * (1 - y), [(0, 0, 1)], sp.Integer(1)),
            (y1 - y ** 2, [(0, 0, 1)], 1 / (1 - x)),
            (y1 - sp.sqrt(y), [(0, 0, 1)], (x + 2) ** 2 / 4),  # C = −2 também resolve y(0) = 1, mas é falsa
            (y2 + 4 * y, [(0, 0, 1), (1, 0, 2)], sp.cos(2 * x) + sp.sin(2 * x)),
            (y2 + 2 * y1 + y, [(0, 0, 1), (1, 0, 0)], (1 + x) * sp.exp(-x)),
        ]
        for expressao, condicoes, esperada in casos:
            with self.subTest(expressao=expressao, condicoes=condicoes):
                self.assertEqual(sp.simplify(self.particular(expressao, *condicoes)[0] - esperada), 0)

    def test_avisa_quando_pode_haver_varias(self):
        achada, _, avisos = self.particular(y1 - sp.sqrt(y), (0, 0, 0))
        self.assertEqual(achada, 0)
        self.assertTrue(avisos)


class Conferencia(unittest.TestCase):
    def test_recusa_o_errado(self):
        pedido = problema(y1 + 2 * y - x)
        self.assertEqual(conferir(pedido, C * sp.exp(-2 * x) + x / 2, [C])[0], "diferente")
        self.assertEqual(conferir(pedido, sp.exp(-2 * x) + x / 2 - sp.Rational(1, 4))[0], "certo")

    def test_implicita(self):
        pedido = problema(y * y1 - x)
        self.assertEqual(conferir(pedido, sp.Eq(y ** 2 - x ** 2, C), [C])[0], "certo")
        self.assertEqual(conferir(pedido, sp.Eq(y ** 2 + x ** 2, C), [C])[0], "diferente")


class Numerica(unittest.TestCase):
    def curva(self, fim, expressao, *condicoes):
        return edo.curva_numerica(problema(expressao, *condicoes), fim)

    def test_precisao(self):
        pontos, motivo = self.curva(2, y1 - y, (0, 0, 1))
        self.assertEqual(motivo, "")
        self.assertAlmostEqual(pontos[-1][1], math.exp(2), delta=1e-7)
        pontos, _ = self.curva(-3, y2 + y, (0, 0, 0), (1, 0, 1))
        self.assertAlmostEqual(pontos[-1][1], math.sin(-3), delta=1e-7)

    def test_para_onde_a_solucao_acaba(self):
        pontos, motivo = self.curva(3, y1 - y ** 2, (0, 0, 1))
        self.assertEqual(motivo, "cresce sem limite")
        self.assertAlmostEqual(pontos[-1][0], 1, delta=1e-3)
        pontos, motivo = self.curva(3, y * y1 + x, (0, 0, 1))  # semicírculo
        self.assertNotEqual(motivo, "")
        self.assertAlmostEqual(pontos[-1][0], 1, delta=1e-3)

    def test_tabelas_de_passo_fixo(self):
        # y' = y, y(0) = 1, h = 0,1: um passo de cada método, à mão.
        campo = lambda x, estado: [estado[0]]
        for metodo, esperado in (("Euler", 1.1), ("Euler melhorado", 1.105), ("Runge-Kutta 4", 1.1051708333333333)):
            self.assertAlmostEqual(numerico.tabela(campo, 0, [1], 0.1, 1, metodo)[1]["estado"][0], esperado, places=14)


class Leitura(unittest.TestCase):
    """As árvores são as que js/escrita.js devolve. A leitura do LaTeX é testada em testes/base.html."""

    def pedir(self, acao, arvore, **resto):
        return json.loads(atender.atender(json.dumps({"acao": acao, "arvore": arvore, **resto})))

    def test_escolhe_a_variavel(self):
        lido = self.pedir("entender", ["Equal", ["Prime", "A"], ["InvisibleOperator", ["Negate", "k"], "A"]])
        self.assertEqual((lido["funcao"], lido["variavel"], lido["positivas"]), ("A", "t", ["k"]))
        lido = self.pedir("entender", ["Equal", ["Prime", "A"], "A"], variavel="x")
        self.assertEqual(lido["variavel"], "x")

    def test_condicao_no_mesmo_campo(self):
        equacao = ["Equal", ["Prime", "y"], ["Add", "x", "y"]]
        condicao = ["Equal", ["InvisibleOperator", "y", ["Delimiter", {"num": "0"}]], 1]
        resposta = self.pedir("resolver", ["Delimiter", ["Sequence", equacao, condicao], {"str": ","}])
        self.assertEqual(resposta["particular"], "y=- x + 2 e^{x} - 1")

    def test_sistema(self):
        primeira = ["Equal", ["Prime", "x"], ["Add", "x", ["InvisibleOperator", 2, "y"]]]
        segunda = ["Equal", ["Prime", "y"], ["Subtract", "x", "y"]]
        letra, funcoes, lados = leitura_edo.ler_sistema([primeira, segunda])
        self.assertEqual((str(letra), list(map(str, funcoes))), ("t", ["x", "y"]))
        self.assertEqual(lados, [x + 2 * y, x - y])
        with self.assertRaises(leitura.ErroDeLeitura):
            leitura_edo.ler_sistema([primeira, primeira])

    def test_recusas(self):
        for arvore in ("y", ["Equal", "y", "x"], ["Equal", ["Prime", "y"], ["Prime", "x"]],
                       ["Equal", ["Prime", "y", 9], "y"], ["Equal", ["Prime", "y"], ["Prime", "y"]]):
            with self.subTest(arvore=arvore):
                self.assertIn("erro", self.pedir("entender", arvore))


if __name__ == "__main__":
    unittest.main()

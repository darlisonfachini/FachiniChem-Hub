"""Defeitos achados na revisão do Claude. Cada teste falhava antes da correção."""
import json
import unittest

import sympy as sp

import sistemas
from curvas import altura
from teste_base import atender, edo, leitura, leitura_edo, problema, x, y

y1, y2 = sp.symbols("y_linha1 y_linha2", real=True)
ZERO = {"num": "0"}


def condicao(funcao, valor):
    return ["Equal", [funcao, ZERO], valor]




def resolver(expressao, *condicoes):
    p = problema(expressao, *condicoes)
    solucao = edo.solucao_geral(p)[0]
    return p, solucao, edo.solucao_particular(p, solucao)[0]


class Letras(unittest.TestCase):
    decaimento = ["Equal", ["Prime", "A"], ["Negate", ["InvisibleOperator", "k", "A"]]]

    def pedir(self, acao, **extra):
        return json.loads(atender.atender(json.dumps({"acao": acao, "arvore": self.decaimento, **extra})))

    def test_condicao_com_maiuscula(self):
        r = self.pedir("resolver", condicoes=[condicao("A", 1)])
        self.assertNotIn("erro", r)
        self.assertIn("e^{- k t}", r["particular"])

    def test_valor_inicial_e_letra(self):
        r = self.pedir("resolver", condicoes=[condicao("A", "A_0")])
        self.assertIn("A_{0}", r["particular"])
        g = self.pedir("grafico", condicoes=[condicao("A", "A_0")], valores={"A_0": 2, "k": 1})
        self.assertEqual(g["inicial"], [0, 2])

    def test_ponto_inicial_e_numero(self):
        r = self.pedir("entender", condicoes=[["Equal", ["A", "a"], 1]])
        self.assertIn("ponto inicial", r["erro"])

    def test_logistica(self):
        arvore = ["Equal", ["Prime", "N"], ["InvisibleOperator", "r", ["N", ["Subtract", 1, ["Divide", "N", "K"]]]]]
        p = leitura_edo.ler_equacao(arvore)
        self.assertEqual({s.name for s in p.parametros}, {"r", "K"})


class Formulas(unittest.TestCase):
    def test_logaritmos_de_coeficientes_diferentes(self):
        p, solucao, particular = resolver(y1 - y**3 + y, (0, 0, 2))
        self.assertEqual(solucao.perdidas, [0])
        self.assertAlmostEqual(float(particular.subs(x, 0)), 2)

    def test_sem_y(self):
        _, solucao, particular = resolver(y2 - y1**2 - 1, (0, 0, 0), (1, 0, 0))
        self.assertEqual([str(c) for c in solucao.constantes], ["C_1", "C_2"])
        self.assertAlmostEqual(float(particular.subs(x, 1)), 0.6156265, 6)

    def test_sem_x_com_dois_sinais(self):
        for inicial, esperado in [((1, 1), 3**0.5), ((-1, 1), None)]:
            _, _, particular = resolver(y * y2 + y1**2, (0, 0, inicial[0]), (1, 0, inicial[1]))
            self.assertEqual(particular.subs(x, 0), inicial[0])
            if esperado:
                self.assertAlmostEqual(float(particular.subs(x, 1)), esperado)

    def test_reducao_sem_dsolve(self):
        self.assertIsNone(edo.solucao_geral(problema(y2 + y1 - y**2))[0])  # antes levava 28 s

    def test_laplace_so_quando_serve(self):
        import especial
        zero = [(0, 0, 0), (1, 0, 0)]
        self.assertFalse(especial.aceita_laplace(problema(y2 + y - sp.sec(x), *zero)))
        self.assertTrue(especial.aceita_laplace(problema(y2 + 3*y1 + 2*y - sp.exp(-x), *zero)))


class Sistemas(unittest.TestCase):
    t = sp.Symbol("t", real=True)

    def test_forma_por_exponenciais(self):
        a, b = sp.symbols("a b", real=True, nonzero=True)
        final = sistemas.linear(self.t, [x, y], [-a*x + b*y, a*x - b*y], 0, [1, 0])[1]
        esperado = b/(a + b) + a/(a + b)*sp.exp(-self.t*(a + b))
        self.assertEqual(final[0], esperado)

    def test_entrada_exponencial(self):
        self.assertTrue(sistemas.linear(self.t, [x, y], [x + 2*y + sp.exp(self.t), 2*x + y], 0, [0, 0])[1])

    def test_equilibrio_com_letras(self):
        a, b, c, d = sp.symbols("a b c d", real=True, nonzero=True)
        pontos = sistemas.equilibrios(self.t, [x, y], [a*x - b*x*y, c*x*y - d*y])
        self.assertEqual([p[0] for p in pontos], [[0, 0], [d/c, a/b]])
        self.assertEqual(sistemas.equilibrios(self.t, [x, y], [y, -x])[0][1], "centro")


class Grafico(unittest.TestCase):
    def test_polo_nao_esmaga(self):
        pontos = [[i/100, 1/(1 - i/100)] for i in range(100)]
        self.assertLess(altura(pontos, 1, 1)[1], 30)


if __name__ == "__main__":
    unittest.main()

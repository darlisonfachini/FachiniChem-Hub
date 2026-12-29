from teste_base import problema, x, y, y1
import unittest
import sympy as sp
import edo


class Primeira(unittest.TestCase):
    def test_metodos(self):
        casos = [
            ("integração direta", y1-x, 0, 1),
            ("Bernoulli", y1+y-x*y**2, 0, sp.Rational(1,2)),
            ("homogênea", y1-(x*x+y*y)/(x*y), 1, 1),
            ("exata", 2*x+y+(x+2*y)*y1, 0, 1),
            ("fator integrante", y+(2*x-y*sp.exp(y))*y1, 0, 1),
            ("troca linear", y1-(x+y+1)**2, 0, 0),
            ("Riccati", y1-1-x*x+y*y, 0, 1),
            ("ramos", y1**2-y, 0, 1)
        ]
        for nome, expr, ponto, inicial in casos:
            with self.subTest(nome=nome):
                p = problema(expr)
                s, _ = edo.solucao_geral(p, nome)
                self.assertIsNotNone(s)
                self.assertTrue(s.grupos)
                p.condicoes = [(0, sp.Integer(ponto), sp.sympify(inicial))]
                self.assertIsNotNone(edo.solucao_particular(p, s)[0])

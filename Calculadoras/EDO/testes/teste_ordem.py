import unittest
import sympy as sp
from teste_base import problema, x, y, y1, y2, y3, y4
import edo


class Ordem(unittest.TestCase):
    def test_ordem(self):
        casos = [
            ("coeficientes a determinar", y2+y-sp.cos(x), x*sp.sin(x)/2, 0),
            ("coeficientes a determinar", y2+3*y1+2*y-sp.exp(-x), (x-1)*sp.exp(-x)+sp.exp(-2*x), 0),
            ("variação dos parâmetros", y2+y-sp.sec(x), x*sp.sin(x)+sp.cos(x)*sp.log(sp.cos(x)), 0),
            ("Euler-Cauchy", x*x*y2+x*y1-y, x+1/x, 1),
            ("sem y", y2+y1**2, sp.log(1+x), 0),
            ("sem x", y*y2-y1**2, sp.exp(2*x), 0),
            ("integração direta", y2-2, x*x, 0),
        ]
        for metodo, expr, esperado, inicio in casos:
            with self.subTest(metodo=metodo, expr=expr):
                p = problema(expr)
                s, _ = edo.solucao_geral(p, metodo)
                self.assertTrue(s and s.grupos)
                p.condicoes = [(n,sp.Integer(inicio),esperado.diff(x,n).subs(x,inicio)) for n in range(2)]
                particular = edo.solucao_particular(p,s)[0]
                self.assertIsNotNone(particular)
                for ponto in (0.3, 0.8):
                    self.assertAlmostEqual(float(particular.subs(x,ponto)),float(esperado.subs(x,ponto)))

    def test_repetidas(self):
        for expr in [y3-3*y2+3*y1-y, y4+2*y2+y]:
            self.assertIsNotNone(edo.solucao_geral(problema(expr),"coeficientes constantes")[0])

    def test_delta(self):
        b,c = sp.symbols("b c", positive=True)
        self.assertEqual(len(edo.casos_delta(problema(y2+b*y1+c*y))),3)

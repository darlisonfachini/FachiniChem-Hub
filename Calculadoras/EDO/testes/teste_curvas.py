import unittest
from teste_base import problema,x,y,y1,y2
import sympy as sp
import curvas


class Curvas(unittest.TestCase):
    def test_tabela(self):
        p = problema(y1-x-y,(0,0,1))
        for metodo, alvo in zip(["Euler","Euler melhorado","Runge-Kutta 4"],[3.1874849,3.4281617,3.4365595]):
            r = curvas.calcular(p,dict(h=0.1,fim=1,algoritmo=metodo))
            self.assertAlmostEqual(r["linhas"][-1]["estado"][0],alvo,delta=5e-8)
            self.assertAlmostEqual(r["linhas"][-1]["exata"],3.4365637,delta=5e-8)
        for h in [0,-1,0.0009]:
            with self.assertRaises(ValueError):
                curvas.calcular(p,dict(h=h,fim=1))
        for h in [1,0.001]:
            self.assertEqual(len(curvas.calcular(p,dict(h=h,fim=1))["linhas"]),1+round(1/h))

    def test_aproximacoes(self):
        for expr,fim,alvo in [(y1-x**2-y**2,0.5,2.0669997),(y1-sp.sin(x*y),1,1.5340998),
                              (y2+sp.sin(y),1,0.60008537),(y2+sp.sin(y),6.6999757,1)]:
            p = problema(expr,(0,0,1))
            if expr.has(y2):
                p.condicoes.append((1,sp.S.Zero,sp.S.Zero))
            r = curvas.calcular(p,dict(ate=fim,de=0))
            self.assertAlmostEqual(r["pontos"][-1][1],alvo,delta=5e-8)

    def test_polo(self):
        p = problema(y1-y*y,(0,0,1))
        r = curvas.calcular(p,dict(ate=2))
        self.assertLess(r["pontos"][-1][0],1)
        self.assertTrue(r["avisos"])

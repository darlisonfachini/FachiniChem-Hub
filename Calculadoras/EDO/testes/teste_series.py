import unittest
import sympy as sp
from teste_base import problema,x,y,y1,y2
import especial


class Especial(unittest.TestCase):
    def test_laplace(self):
        p = problema(y2+y-sp.cos(x),(0,0,0),(1,0,0))
        self.assertEqual(sp.simplify(especial.laplace(p)[0]-x*sp.sin(x)/2),0)
        p.condicoes = []
        self.assertFalse(especial.aceita_laplace(p))

    def test_airy(self):
        p = problema(y2-x*y,(0,0,1),(1,0,0))
        self.assertEqual(especial.serie(p)[0],1+x**3/6+x**6/180)

    def test_legendre(self):
        p = problema((1-x**2)*y2-2*x*y1+2*y,(0,0,0),(1,0,1))
        self.assertEqual(especial.serie(p)[0],x)

    def test_singular(self):
        with self.assertRaises(ValueError):
            especial.serie(problema(x*x*y2+x*y1+(x*x-1)*y))

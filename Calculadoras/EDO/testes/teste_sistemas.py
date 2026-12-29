import unittest
from teste_base import x,y
import sympy as sp
import sistemas

t = sp.Symbol("t",real=True)


class Sistemas(unittest.TestCase):
    def test_simetrico(self):
        formas = sistemas.linear(t,[x,y],[x+2*y,2*x+y],0,[1,0])[1]
        for f,sinal in zip(formas,[1,-1]):
            self.assertEqual(sp.simplify(f-(sp.exp(3*t)+sinal*sp.exp(-t))/2),0)

    def test_serie(self):
        b = sistemas.linear(t,[x,y],[-2*x,2*x-y],0,[1,0])[1][1]
        self.assertEqual(sp.simplify(b-2*(sp.exp(-t)-sp.exp(-2*t))),0)
        self.assertEqual(b.subs(t,sp.log(2)),sp.Rational(1,2))
        self.assertEqual(b.diff(t).subs(t,sp.log(2)),0)

    def test_duplo(self):
        for f in [[x,y],[x+y,y],[-y,x],[x+1,y+t]]:
            r = sistemas.linear(t,[x,y],f,0,[0,1])
            self.assertEqual(r[1][0].subs(t,0),0)
            self.assertTrue(r[2])

    def test_nao_linear(self):
        self.assertEqual(sistemas.equilibrios(t,[x,y],[x+x*x,-y])[0][1] in ["sela","nó estável"],True)

    def test_comparar(self):
        f = [x+2*y,2*x+y]
        forma = sistemas.linear(t,[x,y],f,0,[1,0])[1]
        self.assertTrue(sistemas.comparar(t,[x,y],f,0,[1,0],forma))
        self.assertFalse(sistemas.comparar(t,[x,y],f,0,[1,0],forma+sp.Matrix([1,0])))

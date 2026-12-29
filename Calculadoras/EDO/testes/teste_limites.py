from teste_base import problema,x,y,y1
import sympy as sp
import unittest
import edo
import curvas


class Limites(unittest.TestCase):
    def test_intervalo(self):
        p = problema(y1-y*y,(0,0,1))
        self.assertEqual(edo.intervalo(p,1/(1-x)),sp.Interval.open(-sp.oo,1))

    def test_condicao_invalida(self):
        p = problema(y1-y/x,(0,0,1))
        with self.assertRaises(ValueError):
            edo.validar_ponto(p)

    def test_valor(self):
        p = problema(y1-x-y,(0,0,1))
        self.assertAlmostEqual(curvas.calcular(p,{"avaliar":1})["valor"][0],3.4365637,delta=5e-8)

    def test_tabela_parcial(self):
        p = problema(y1-x*x-y*y,(0,0,1))
        r = curvas.calcular(p,dict(h=0.1,fim=1))
        self.assertTrue(r["avisos"])
        self.assertEqual(len(r["linhas"]),10)
        self.assertLess(r["pontos"][-1][0],1)

    def test_unicidade(self):
        p = problema(y1-sp.sqrt(y),(0,0,0))
        s,_ = edo.solucao_geral(p)
        resp = edo.solucao_particular(p,s)
        self.assertEqual(resp[0],0)
        self.assertTrue(resp[2])

    def test_ramos(self):
        p = problema(y1**2-y,(0,0,1))
        s,_ = edo.solucao_geral(p)
        self.assertEqual(len(edo.particulares_dos_ramos(p,s)),2)

    def test_ramo_inicial(self):
        p = problema(y1-(x*x+y*y)/(x*y),(0,1,1))
        s,_ = edo.solucao_geral(p,"homogênea")
        f = edo.solucao_particular(p,s)[0]
        self.assertFalse(isinstance(f,sp.Equality))
        self.assertAlmostEqual(float(f.subs(x,2)),float(2*sp.sqrt(1+2*sp.log(2))))

    def test_sistema_complexo(self):
        import sistemas
        t = sp.Symbol("t",real=True)
        self.assertTrue(sistemas.linear(t,[x,y],[-y,x],0,[1,0])[1][1]==sp.sin(t))

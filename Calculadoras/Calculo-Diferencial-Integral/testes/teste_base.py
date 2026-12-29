"""Testes do motor pronto. Rode na pasta da ferramenta: py -m unittest testes/teste_base.py"""
import pathlib
import sys
import unittest

import sympy as sp

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "motor"))
import calculo  # noqa: E402
import leitura  # noqa: E402
import passos_derivada  # noqa: E402

x, y, z, a, b = [leitura.simbolo(letra) for letra in "xyzab"]


def expressao(texto):
    return sp.sympify(texto, locals=dict(x=x, y=y, z=z, a=a, b=b))


class Leitura(unittest.TestCase):
    def test_ordem_da_derivada_mista(self):
        pedido = leitura.ler_pedido(["D", ["Delimiter", ["InvisibleOperator", ["Power", "x", 2], ["Power", "y", 3]]], "x", "y"])
        self.assertEqual(pedido["variaveis"], [y, x])
        self.assertEqual(pedido["funcao"], x**2 * y**3)

    def test_segunda_derivada(self):
        pedido = leitura.ler_pedido(["D", ["D", ["Power", "x", 2], "x"], "x"])
        self.assertEqual(pedido["variaveis"], [x, x])

    def test_ordem_zero_recusada(self):
        for arvore in (
            ["D", ["Delimiter", ["Power", "x", 2]], ["Set", "x", 0]],
            ["InvisibleOperator", ["Divide", ["Power", "d", 0], ["InvisibleOperator", "d", ["Power", "x", 0]]], ["Delimiter", ["Power", "x", 2]]],
        ):
            with self.subTest(arvore=arvore), self.assertRaisesRegex(leitura.ErroDeLeitura, "1 a 10"):
                leitura.ler_pedido(arvore)

    def test_integral_dupla_de_dentro_para_fora(self):
        arvore = ["Integrate", ["Integrate", ["InvisibleOperator", "x", "y"], ["Tuple", "y", 0, "x"]], ["Tuple", "x", 0, 1]]
        self.assertEqual(leitura.ler_pedido(arvore)["limites"], [(y, 0, x), (x, 0, 1)])

    def test_decimal_vira_fracao(self):
        self.assertEqual(leitura.ler({"num": "0.1"}), sp.Rational(1, 10))

    def test_graus(self):
        self.assertEqual(leitura.ler(["Sin", ["Degrees", 30]]), sp.Rational(1, 2))

    def test_recusas(self):
        for arvore in ("Nothing", "i", ["InvisibleOperator", "f", ["Delimiter", "x"]], ["Power", ["Sin", "x"], ["Negate", 1]],
                       ["Divide", 1, 0], ["Equal", "x", 1], ["Factorial", "x"], ["Sequence", "x"], ["__import__", "x"], []):
            with self.subTest(arvore=arvore), self.assertRaises(leitura.ErroDeLeitura):
                leitura.ler(arvore)


class Derivadas(unittest.TestCase):
    CASOS = """x**2;7;x;x**2*sin(x);x**x;atan(x**2);exp(-x**2)*log(x);(x**2+1)/(x-1);sin(cos(x**2));sqrt(1+x**3);log(sin(x))/x;
    2**x*x**3;tan(x)**2;a*exp(-b*x);x*exp(x)*cos(x);1/(1+exp(-x));asin(sqrt(x));sec(x)*csc(x);log(x+sqrt(x**2+1));sinh(x)/x;
    x**(1/x);1/x;1/sin(x);3/(x**2+1);x**2*y**3;Abs(x)*x;acos(2*x);tanh(x)*exp(3*x);log(x,10);(x+1)*(x+2)*(x+3);1/(x*(x+1));2*x/(3*sin(x));sin(3);sin(x)**2+cos(x)**2"""

    def test_passos_chegam_ao_resultado(self):
        for texto in self.CASOS.split(";"):
            with self.subTest(texto=texto.strip()):
                funcao = expressao(texto.strip())
                lista, final = passos_derivada.passos(funcao, x)
                self.assertTrue(lista)
                self.assertTrue(calculo.iguais(final, funcao.diff(x)))

    def test_numerica(self):
        numero = calculo.derivada_numerica(x**2 * y**3, [y, x], {x: 2, y: 1})
        self.assertAlmostEqual(numero, 12, places=8)


class Integrais(unittest.TestCase):
    def test_ln_com_modulo(self):
        self.assertEqual(calculo.primitiva(1 / x, x)[0], sp.log(sp.Abs(x)))
        self.assertFalse(calculo.primitiva(sp.log(x), x)[0].has(sp.Abs))

    def test_primitivas_conferidas(self):
        for texto in "1/x;x*exp(x);exp(x)*cos(x);1/(x**2-4);x**2*sqrt(4-x**2);tan(x);sec(x);log(x);a*exp(-b*x);1/sqrt(x**2-9);1/(2+cos(x));1/(x**2+2*x+5)".split(";"):
            with self.subTest(texto=texto):
                funcao = expressao(texto)
                resultado, _ = calculo.primitiva(funcao, x)
                self.assertEqual(calculo.conferir_primitiva(resultado, funcao, x)[0], "certo")

    def test_sem_forma_fechada(self):
        # Na segunda, o SymPy devolve uma primitiva que só vale onde a função não é real: a conferência recusa.
        for funcao in (sp.sqrt(sp.tan(x)), 1 / (x * sp.sqrt(x**2 - 1))):
            self.assertEqual(calculo.primitiva(funcao, x), (None, None))

    def test_definidas(self):
        casos = [(x**2, [(x, 0, 1)], sp.Rational(1, 3)), (x * y, [(y, 0, x), (x, 0, 1)], sp.Rational(1, 8)),
                 (x * y * z, [(z, 0, 1), (y, 0, 2), (x, 0, 3)], sp.Rational(9, 2)), (sp.exp(-x**2), [(x, -sp.oo, sp.oo)], sp.sqrt(sp.pi))]
        for funcao, limites, esperado in casos:
            with self.subTest(funcao=funcao):
                self.assertEqual(calculo.definida(funcao, limites), ("certo", esperado))
                self.assertAlmostEqual(calculo.integral_numerica(funcao, limites)[0], float(esperado), places=7)

    def test_divergentes_e_iguais(self):
        for funcao, limites in ((1 / x, [(x, -1, 1)]), (1 / x**2, [(x, -1, 1)]), (1 / x, [(x, 0, 1)])):
            self.assertEqual(calculo.definida(funcao, limites)[0], "diverge")
        self.assertEqual(calculo.definida(1 / x, [(x, 2, 2)]), ("certo", 0))


class Graficos(unittest.TestCase):
    def test_linha_se_parte_na_assintota(self):
        quebras = [ponto for ponto in calculo.amostra(sp.tan(x), x, -4.0, 4.0) if ponto[1] is None]
        self.assertEqual(len(quebras), 2)
        self.assertFalse([p for p in calculo.amostra(x**3 - x, x, -4.0, 4.0) if p[1] is None])

    def test_fora_do_dominio(self):
        pontos = calculo.amostra(sp.log(x), x, -1.0, 1.0, 10)
        self.assertIsNone(pontos[0][1])
        self.assertAlmostEqual(pontos[-1][1], 0)


if __name__ == "__main__":
    unittest.main()

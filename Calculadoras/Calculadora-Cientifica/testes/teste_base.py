"""Testes das partes prontas do motor. Rode na pasta da ferramenta:
.venv\\Scripts\\python -m unittest discover -s testes -p "teste_*.py"

As árvores são o que js/bibliotecas/leitor-latex.js devolve. Os valores esperados foram feitos à mão.
"""
import json
import pathlib
import random
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "motor"))

import sympy as sp

import assintotas
import dominio
import equacao
import limites
from atender import atender
from funcao import ler_funcao
from leitura import ErroDeLeitura
from raiz import raiz

x = sp.Symbol("x", real=True)
menos = lambda a, b: ["Subtract", a, b]
sobre = lambda a, b: ["Divide", a, b]
ao = lambda a, b: ["Power", a, b]
QUADRADO = ao("x", 2)


def escrito(arvore):
    funcao = ler_funcao(arvore)
    return dominio.escrever(dominio.achar(funcao)[0], x)


class Dominio(unittest.TestCase):
    CASOS = [
        (sobre(ao(["Delimiter", menos("x", 1)], 2), menos("x", 1)), r"\mathbb{R}\setminus\left\{1\right\}"),
        (sobre("x", "x"), r"\mathbb{R}\setminus\left\{0\right\}"),
        (["InvisibleOperator", ["Sqrt", "x"], ["Sqrt", "x"]], r"\left[0;\ \infty\right)"),
        (["Sqrt", menos(QUADRADO, 4)], r"\left(-\infty;\ -2\right]\cup \left[2;\ \infty\right)"),
        (["Add", ["Ln", menos("x", 2)], ["Sqrt", menos(5, "x")]], r"\left(2;\ 5\right]"),
        (["Root", menos("x", 1), 3], r"\mathbb{R}"),
        (ao("x", sobre(2, 3)), r"\mathbb{R}"),
        (["Sqrt", ["Negate", QUADRADO]], r"\left\{0\right\}"),
        (["Sqrt", menos(["Negate", QUADRADO], 1)], r"\varnothing"),
        (["Ln", ["Ln", "x"]], r"\left(1;\ \infty\right)"),
        (ao("x", "x"), r"\left(0;\ \infty\right)"),
        (["Log", 2, "x"], r"\left(0;\ 1\right)\cup \left(1;\ \infty\right)"),
        (["Tan", "x"], r"\left\{x\in\mathbb{R} \mid x\neq \frac{\pi}{2}+k\pi\right\}"),
        (["Sqrt", ["Cos", "x"]], r"\left\{x\in\mathbb{R} \mid - \frac{\pi}{2}+2 k\pi\leq x\leq \frac{\pi}{2}+2 k\pi\right\}"),
        (sobre(["Ln", "x"], ["Sin", "x"]), r"\left\{x\in\mathbb{R} \mid x>0\;\text{ e }\;x\neq k\pi\right\}"),
        (["Arcsin", sobre(menos("x", 1), 2)], r"\left[-1;\ 3\right]"),
    ]

    def test_escrita(self):
        for arvore, esperado in self.CASOS:
            with self.subTest(arvore=arvore):
                self.assertEqual(escrito(arvore), esperado)

    def test_ponto_a_ponto(self):
        """O conjunto achado concorda com as condições, calculadas em pontos sorteados."""
        sorteio = random.Random(1)
        for arvore, _ in self.CASOS:
            funcao = ler_funcao(arvore)
            achado, _ = dominio.achar(funcao)
            for _ in range(60):
                ponto = sorteio.uniform(-9, 9)
                esperado = achado.conjunto is sp.S.Reals or dominio._contem(achado.conjunto, sp.Float(ponto))
                esperado = esperado and all(dominio._contem(parte, sp.Float(ponto % float(T))) for T, parte in achado.periodicas)
                self.assertEqual(esperado, funcao.no_dominio(ponto), (arvore, ponto))

    def test_recusas(self):
        for arvore in (sobre("x", 0), sobre(1, menos("x", "x")), ao(["Delimiter", -2], "x"), ["Error"], ["Equal", QUADRADO, 4]):
            with self.subTest(arvore=arvore), self.assertRaises(ErroDeLeitura):
                ler_funcao(arvore)


class Zeros(unittest.TestCase):
    def numeros(self, g):
        return [round(float(p), 6) for p in equacao.resolver(g, x).pontos]

    def test_pontos(self):
        casos = [
            (x ** 2 - 4, [-2, 2]), (x ** 2 + 1, []), (x ** 3 - 2 * x - 5, [2.094551]), (x ** 5 - x - 1, [1.167304]),
            (sp.exp(2 * x) - 3 * sp.exp(x) + 2, [0, 0.693147]), (sp.Integer(4) ** x - 3 * 2 ** x + 2, [0, 1]),
            (sp.sqrt(x + 1) - x + 1, [3]), (x - sp.sqrt(x) - 2, [4]), (sp.log(x) ** 2 - 1, [0.367879, 2.718282]),
            (sp.Abs(x - 3) - 2, [1, 5]), (raiz(x, 3) + 2, [-8]), (sp.exp(-x ** 2), []),
            (sp.cos(x) - x, [0.739085]), (sp.exp(x) - x - 5, [-4.993216, 1.936847]), (x ** x - 2, [1.55961]),
        ]
        for g, esperado in casos:
            with self.subTest(g=g):
                self.assertEqual(self.numeros(g), esperado)

    def test_familias(self):
        pi = sp.pi
        casos = [
            (sp.sin(2 * x), [(0, pi / 2)]), (sp.sin(x) + sp.cos(x), [(3 * pi / 4, pi)]), (2 * sp.cos(x) - 1, [(pi / 3, 2 * pi), (5 * pi / 3, 2 * pi)]),
            (sp.sin(x) ** 2 - 1, [(pi / 2, pi)]), (sp.cos(x) - 1, [(0, 2 * pi)]), (sp.sin(x) - 2, []),
        ]
        for g, esperado in casos:
            with self.subTest(g=g):
                self.assertEqual(equacao.resolver(g, x).familias, esperado)

    def test_diz_quando_a_busca_tem_faixa(self):
        self.assertIsNone(equacao.resolver(x ** 5 - x - 1, x).faixa)
        self.assertEqual(equacao.resolver(sp.cos(x) - x, x).faixa, 50)

    def test_so_os_do_dominio(self):
        pedir = lambda arvore: json.loads(atender(json.dumps({"acao": "zeros", "arvore": arvore})))
        furo = pedir(sobre(menos(QUADRADO, 1), menos("x", 1)))
        self.assertEqual((furo["zeros"], furo["fora"]), ("x=-1", ["1"]))
        meia = pedir(sobre(["Sin", "x"], menos(1, ["Cos", "x"])))
        self.assertEqual(meia["zeros"], r"x=\pi+2 k\pi")


class Limites(unittest.TestCase):
    CASOS = [
        (sobre(menos(QUADRADO, 1), menos("x", 1)), 1, 2), (sobre(["Sin", "x"], "x"), 0, 1),
        (sobre(menos(1, ["Cos", "x"]), QUADRADO), 0, sp.Rational(1, 2)), (sobre(menos("x", ["Sin", "x"]), ao("x", 3)), 0, sp.Rational(1, 6)),
        (ao(["Delimiter", ["Add", 1, sobre(1, "x")]], "x"), sp.oo, sp.E), (["Multiply", "x", ["Ln", "x"]], 0, 0),
        (menos(["Sqrt", ["Add", QUADRADO, "x"]], "x"), sp.oo, sp.Rational(1, 2)), (sobre(menos(["Root", "x", 3], 2), menos("x", 8)), 8, sp.Rational(1, 12)),
        (sobre(1, QUADRADO), 0, sp.oo), (sobre(["Abs", "x"], "x"), 0, None), (sobre(1, "x"), 0, None),
        (["Sin", sobre(1, "x")], 0, None), (["Sin", "x"], sp.oo, None), (sobre(1, ["Ln", "x"]), 0, 0),
    ]

    def test_valores(self):
        for arvore, ponto, esperado in self.CASOS:
            with self.subTest(arvore=arvore):
                self.assertEqual(limites.limite(ler_funcao(arvore), ponto)[0], esperado)

    def test_passos_terminam_no_valor(self):
        for arvore, ponto, esperado in self.CASOS:
            if esperado is None:
                continue
            for nome, cartoes in limites.passos(ler_funcao(arvore), ponto).items():
                with self.subTest(arvore=arvore, metodo=nome):
                    self.assertEqual(cartoes[-1]["depois"], sp.latex(sp.sympify(esperado), ln_notation=True))


class Assintotas(unittest.TestCase):
    def achar(self, arvore):
        funcao = ler_funcao(arvore)
        return assintotas.achar(funcao, dominio.achar(funcao)[0])

    def test_casos(self):
        # (função, x das verticais, furos, retas no infinito como (sinal, m, b))
        casos = [
            (sobre(["Add", QUADRADO, 1], menos("x", 1)), [1], [], [(-1, 1, 1), (1, 1, 1)]),
            (sobre(menos(QUADRADO, 1), menos("x", 1)), [], [(1, 2)], []),
            (["Sqrt", ["Add", QUADRADO, 1]], [], [], [(-1, -1, 0), (1, 1, 0)]),
            (["Root", ["Add", ao("x", 3), QUADRADO], 3], [], [], [(-1, 1, sp.Rational(1, 3)), (1, 1, sp.Rational(1, 3))]),
            (ao("e", sobre(1, "x")), [0], [], [(-1, 0, 1), (1, 0, 1)]),
            (["Ln", "x"], [0], [], []), (["Tan", "x"], [sp.pi / 2], [], []), (["Add", "x", 1], [], [], []),
            (sobre(["Sin", "x"], "x"), [], [(0, 1)], [(-1, 0, 0), (1, 0, 0)]),
        ]
        for arvore, verticais, furos, retas in casos:
            with self.subTest(arvore=arvore):
                a = self.achar(arvore)
                self.assertEqual([v[0] for v in a["verticais"]], verticais)
                self.assertEqual([(p, y) for p, _, y in a["furos"]], furos)
                self.assertEqual([(s, m, b) for s, _, m, b in a["no_infinito"]], retas)

    def test_salto(self):
        a = self.achar(sobre(["Abs", "x"], "x"))
        self.assertEqual([(p, e.valor, d.valor) for p, _, e, d in a["saltos"]], [(0, -1, 1)])

    def test_curva_nao_atravessa_a_assintota(self):
        r = json.loads(atender(json.dumps({"acao": "curva", "arvore": sobre(1, menos("x", 2)), "de": -10, "ate": 10})))
        self.assertEqual(len(r["trechos"]), 2)
        self.assertTrue(all(p[0] < 2 for p in r["trechos"][0]) and all(p[0] > 2 for p in r["trechos"][1]))
        self.assertLess(r["altura"][1], 20)



class Exata(unittest.TestCase):
    CASOS = [
        (["Add", ["Rational", 1, 3], ["Rational", 1, 6]], "graus", r"\frac{1}{2}"),
        (["Sin", 60], "graus", r"\frac{\sqrt{3}}{2}"),
        (["Sin", ["Degrees", 30]], "radianos", r"\frac{1}{2}"),
        (["Arctan", 1], "radianos", r"\frac{\pi}{4}"),
        (["Log", 8, 4], "graus", r"\frac{3}{2}"),
        (["Divide", ["Sqrt", 2], ["Add", 1, ["Sqrt", 3]]], "graus", r"\frac{- \sqrt{2} + \sqrt{6}}{2}"),
    ]
    SEM_FORMA = [["Sin", 20], "cteab", "A", ["Divide", 1, 0], ["Power", 2, 1000000000], ["Factorial", 1000000], ["Power", ["Sin", 1], -1], ["Sequence"]]

    def test_formas(self):
        for arvore, angulo, esperado in self.CASOS:
            with self.subTest(esperado):
                self.assertEqual(json.loads(atender(json.dumps({"acao": "exato", "arvore": arvore, "angulo": angulo})))["exato"], esperado)

    def test_sem_forma_nao_e_erro(self):
        for arvore in self.SEM_FORMA:
            with self.subTest(arvore):
                self.assertEqual(json.loads(atender(json.dumps({"acao": "exato", "arvore": arvore}))), {"exato": None})


class Quimica(unittest.TestCase):
    def test_lennard_jones(self):
        """r⁻¹² vira número minúsculo perto de zero, e não pode ser tomado por zero."""
        arvore = menos(sobre(1, ao("r", 12)), sobre(1, ao("r", 6)))
        resposta = json.loads(atender(json.dumps({"acao": "limite", "arvore": arvore, "ponto": 0})))
        self.assertEqual(resposta["valor"], r"\infty")
        self.assertIsNotNone(ler_funcao(arvore).valor(0.001))

    def test_dominio_vazio(self):
        arvore = ["Sqrt", menos(["Negate", QUADRADO], 1)]
        for acao in ("dominio", "zeros", "limite", "assintotas", "curva"):
            with self.subTest(acao):
                self.assertNotIn("erro", json.loads(atender(json.dumps({"acao": acao, "arvore": arvore, "ponto": 0, "de": -5, "ate": 5}))))

    def test_maiusculas_sao_letras(self):
        pedido = {"arvore": ["A", ["Add", "x", 1]], "valores": {"A": "2"}, "acao": "zeros"}
        self.assertEqual(json.loads(atender(json.dumps(pedido)))["zeros"], "x=-1")


class Cartoes(unittest.TestCase):
    def test_mostram_o_digitado(self):
        resposta = json.loads(atender(json.dumps({"acao": "dominio", "arvore": sobre("x", "x")})))
        self.assertEqual(resposta["grupos"][0][1][0]["antes"], r"\frac{x}{x}")


if __name__ == "__main__":
    unittest.main()

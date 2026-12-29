import json
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "motor"))
import sympy as sp
from atender import atender
from funcao import Funcao
from limites import METODOS

x = sp.Symbol("x", real=True)


def pedir(acao, arvore, **opcoes):
    return json.loads(atender(json.dumps(dict(acao=acao, arvore=arvore, **opcoes))))


class TestarPassos(unittest.TestCase):
    def test_metodos(self):
        casos = [
            ("Racionalizar", (sp.sqrt(x+4)-2)/x, 0, sp.Rational(1,4)),
            ("Maior potência", x/sp.sqrt(x**2-9), -sp.oo, -1),
            ("Limite fundamental", sp.sin(3*x)/x, 0, 3),
            ("Limite fundamental", (1-sp.cos(x))/x**2, 0, sp.Rational(1,2)),
            ("Limite fundamental", sp.tan(x)/x, 0, 1),
            ("Número e", (1+1/x)**x, sp.oo, sp.E),
            ("Número e", x**x, 0, 1),
            ("Número e", x**(1/x), sp.oo, 1),
            ("Confronto", x*sp.sin(1/x), 0, 0),
            ("Sinais laterais", 1/x, 0, -sp.oo)
        ]
        for nome, f, ponto, valor in casos:
            with self.subTest(nome=nome, f=f):
                lado = -1 if valor == -sp.oo else 1
                lista = METODOS[nome](Funcao(f,x),sp.sympify(ponto),lado,sp.sympify(valor))
                self.assertTrue(lista)
                self.assertEqual(lista[-1]["depois"], sp.latex(sp.sympify(valor)))
                self.assertFalse(METODOS[nome](Funcao(x,x),sp.Integer(2),1,sp.Integer(2)))

    def test_sinais(self):
        r = pedir("sinais",["Divide",1,"x"])
        self.assertEqual([i[1] for i in r["linhas"]],["−","não existe","+"])

    def test_passos(self):
        self.assertTrue(pedir("assintotas",["Divide",1,"x"])["cartoes"])
        self.assertTrue(pedir("zeros",3)["cartoes"])

    def test_tabela(self):
        r = pedir("tabela",["Divide","x","x"],de=-1,ate=1,passo=1)
        self.assertEqual(r["linhas"],[[-1,1],[0,None],[1,1]])
        for fim in [0,199]:
            self.assertEqual(len(pedir("tabela","x",de=0,ate=fim,passo=1)["linhas"]),fim+1)
        self.assertEqual(len(pedir("tabela","x",de=0,ate=0.3,passo=0.1)["linhas"]),4)
        for fim,passo in [(200,1),(1,0),(1,-1),(-1,1)]:
            self.assertIn("erro",pedir("tabela","x",de=0,ate=fim,passo=passo))

    def test_marcas(self):
        r = pedir("curva",["Divide",["Subtract",["Power","x",2],4],["Subtract","x",2]],de=-5,ate=5)
        self.assertEqual(r["marcas"],[[-2,0],[0,2]])
        self.assertEqual(r["furos"],[[2,4]])
        self.assertEqual(len(pedir("curva",["Tan","x"],de=-10,ate=10)["verticais"]),6)
        for a,b in [(-1000001,0),(0,1000001),(0,0)]:
            self.assertIn("erro",pedir("curva","x",de=a,ate=b))

    def test_cartoes_de_candidatos(self):
        f = ["Add",["Sqrt",["Add","x",3]],["Negate","x"],3]
        r = pedir("zeros",f)
        self.assertTrue(any("1" in c["explicacao"] and "descart" in c["explicacao"] for c in r["cartoes"]))
        f = ["Subtract",["Add",["Log","x"],["Log",["Subtract","x",3]]],1]
        r = pedir("zeros",f)
        self.assertTrue(any("-2" in c["explicacao"] for c in r["cartoes"]))


class TestarRevisao(unittest.TestCase):
    """Erros achados na última revisão. Cada valor sai de conta feita à mão."""

    def test_limite_nao_some_quando_um_metodo_falha(self):
        quadrado = ["Power", "x", 2]
        casos = [
            (["Multiply", quadrado, ["Exp", ["Negate", "x"]]], "0"),
            (["Subtract", ["Exp", ["Negate", quadrado]], ["Rational", 1, 2]], r"- \frac{1}{2}"),
            (["Divide", ["Subtract", quadrado, 1], ["Abs", ["Subtract", "x", 1]]], r"\infty"),
        ]
        for arvore, valor in casos:
            with self.subTest(arvore=arvore):
                self.assertEqual(pedir("limite", arvore, ponto="PositiveInfinity").get("valor"), valor)

    def test_repeticoes_diferentes(self):
        # sen(3x)/sen(5x): 3/5 só em kπ; nos outros kπ/5 o numerador não zera
        r = pedir("assintotas", ["Divide", ["Sin", ["Multiply", 3, "x"]], ["Sin", ["Multiply", 5, "x"]]])
        self.assertEqual([f["x_tex"] for f in r["furos"]], [r"k\pi"])
        self.assertEqual(len(r["verticais"]), 4)
        # x·sen(x)/sen(x): furo em (kπ, kπ), cada um com a sua altura
        r = pedir("assintotas", ["Divide", ["Multiply", "x", ["Sin", "x"]], ["Sin", "x"]])
        self.assertEqual(len(r["furos"]), 7)
        self.assertTrue(all(abs(f["x"] - f["y"]) < 1e-12 for f in r["furos"]))
        self.assertTrue(r["duvidas"])
        # tg x continua uma família só
        self.assertEqual(len(pedir("assintotas", ["Tan", "x"])["verticais"]), 1)

    def test_sinais_conferidos(self):
        linhas = pedir("sinais", ["Sin", ["Divide", 1, "x"]])["linhas"]
        self.assertIn("muda de sinal", [sinal for _, sinal in linhas])
        linhas = dict(pedir("sinais", ["Sqrt", ["Sin", "x"]])["linhas"])
        self.assertEqual([linhas[p] for p in (r"- 2 \pi", "0", r"\pi", r"2 \pi")], ["0"] * 4)
        self.assertEqual(pedir("sinais", 0)["linhas"], [[r"(-\infty; \infty)", "0"]])

    def test_conjugado_termina_sem_indeterminacao(self):
        f = Funcao((x - 1) / (sp.sqrt(x) - 1), x)
        cartoes = METODOS["Racionalizar"](f, sp.Integer(1), 1, sp.Integer(2))
        self.assertIn(r"\sqrt{x} + 1", cartoes[-1]["antes"])
        self.assertNotIn("frac", cartoes[-1]["antes"])
        f = Funcao(sp.sqrt(x**2 + x) - x, x)
        cartoes = METODOS["Racionalizar"](f, sp.oo, 0, sp.Rational(1, 2))
        self.assertIn("potência", cartoes[2]["regra"])

    def test_zero_em_ponto_isolado(self):
        quadrado = ["Power", "x", 2]
        f = ["Subtract", ["Sqrt", ["Add", quadrado, ["Multiply", 3, "x"]]], ["Sqrt", ["Subtract", quadrado, "x"]]]
        self.assertEqual(pedir("zeros", f)["zeros"], "x=0")

    def test_outra_funcao_nao_usa_o_que_foi_guardado(self):
        self.assertEqual(pedir("zeros", ["Subtract", "x", "a"], variavel="x", valores={"a": "2"})["zeros"], "x=2")
        self.assertEqual(pedir("zeros", ["Subtract", "x", "a"], variavel="x", valores={"a": "3"})["zeros"], "x=3")
        self.assertEqual(pedir("zeros", ["Divide", ["Subtract", ["Power", "x", 2], 4], ["Subtract", "x", 2]])["fora"], ["2"])
        self.assertEqual(pedir("zeros", ["Divide", ["Subtract", ["Power", "x", 2], 4], ["Subtract", "x", 2]])["fora"], ["2"])


if __name__ == "__main__":
    unittest.main()

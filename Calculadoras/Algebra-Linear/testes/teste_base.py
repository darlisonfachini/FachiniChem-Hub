"""Confere as partes prontas. Rode na pasta da ferramenta: python -m unittest discover -s testes -p "teste_*.py" """
import json
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "motor"))

import sympy as sp

import atender
import escrita
import expressao
import leitura
import matrizes
from leitura import ErroDeLeitura
from passos_linhas import Reducao, montante

N = sp.ImmutableMatrix([[1, 2, 3], [4, 5, 6], [7, 2, 9]])
M = sp.ImmutableMatrix([[2, 1], [1, 2]])


def celula(texto):
    return expressao.calcular(leitura.ler_celula(texto), expressao.Conta({}))


def conta(texto, **nomes):
    return expressao.calcular(leitura.ler_expressao(texto)[0][0], expressao.Conta(nomes))


class Leitura(unittest.TestCase):
    def test_numeros(self):
        casos = {
            "1/3": sp.Rational(1, 3), "0,5": sp.Rational(1, 2), "3.14": sp.Rational(157, 50), "-1.3(56)": -sp.Rational(1343, 990),
            "1.2e-4": sp.Rational(3, 25000), "2/3+3*(10-4)": sp.Rational(56, 3), "2^0.5": sp.sqrt(2), "-2^2": -4, "2^3^2": 512,
            "2(3)": 6, "sen(30°)": sp.Rational(1, 2), "cos(pi)": -1, r"\frac{1}{2}": sp.Rational(1, 2), r"\sqrt{8}": 2 * sp.sqrt(2), "i^2": -1, "4!": 24,
        }
        for texto, esperado in casos.items():
            with self.subTest(texto):
                self.assertEqual(sp.simplify(celula(texto) - esperado), 0)

    def test_letras(self):
        x, y = leitura.simbolo("x"), leitura.simbolo("y")
        self.assertEqual(celula("(1+x)/y^2"), (1 + x) / y**2)
        self.assertEqual(celula("2a_1"), 2 * leitura.simbolo("a_1"))

    def test_recusas(self):
        for texto in ("", "1/0", "xy", "__import__", "2+", "(1", "1..2", "10^10^10", "A", "sen", "3 $ 4", "300!", "ln(0)"):
            with self.subTest(texto), self.assertRaises(ErroDeLeitura):
                celula(texto)

    def test_tabela_colada(self):
        for texto in ("1 2\n3 4", "1\t2\n3\t4", "{{1,2},{3,4}}", "[1 2; 3 4]", "[[1, 2], [3, 4]]", r"\begin{pmatrix}1&2\\3&4\end{pmatrix}", "1;2\n3;4"):
            with self.subTest(texto):
                self.assertEqual(leitura.ler_tabela(texto), [["1", "2"], ["3", "4"]])

    def test_bordas_vazias(self):
        self.assertEqual(expressao.matriz_de_textos([["1", "", ""], ["", "2,5", ""], ["", "", ""]]), sp.ImmutableMatrix([[1, 0], [0, sp.Rational(5, 2)]]))


class Expressoes(unittest.TestCase):
    def test_operacoes(self):
        A, B = M, sp.ImmutableMatrix([[0, 1], [1, 0]])
        casos = {
            "2A+3B": 2 * A + 3 * B, "AB": A * B, "A*B-B*A": A * B - B * A, "A^2": A * A, "A^-1": A.inv(), "A^T": A.T, "A'B": A.T * B, "A-2I": A - 2 * sp.eye(2),
            "{{1,2},{3,4}}*A": sp.Matrix([[1, 2], [3, 4]]) * A, "A/B": A * B.inv(), r"A\B": A.inv() * B, "(A|B)": A.row_join(B), "0,5A": A / 2,
        }
        for texto, esperado in casos.items():
            with self.subTest(texto):
                self.assertEqual(conta(texto, A=A, B=B), esperado.as_immutable())
        self.assertEqual(conta("det(A)", A=A), 3)
        self.assertEqual(conta("traco(A)+1", A=A), 5)

    def test_recusas(self):
        for texto in ("A+1", "A*C", "A+N", "det", "lu(A)+A", "2^A", "A*X", "posto(3)", "A^x", "I"):
            with self.subTest(texto), self.assertRaises(ErroDeLeitura):
                if isinstance(conta(texto, A=M, B=N), expressao.Identidade):
                    raise ErroDeLeitura("sem tamanho")

    def test_varias_equacoes(self):
        itens = leitura.ler_expressao("A*X=B, Y+A=B")
        self.assertEqual(len(itens), 2)
        self.assertTrue(all(direita is not None for _, direita in itens))


class Contas(unittest.TestCase):
    """matrizes.py confere cada resultado sozinho; aqui se confere contra valores de fora."""

    def test_valores_conhecidos(self):
        self.assertEqual(matrizes.determinante(N).partes["det"], -36)
        self.assertEqual(matrizes.inversa(N).partes["inversa"], sp.ImmutableMatrix([[-33, 12, 3], [-6, 12, -6], [27, -12, 3]]) / 36)
        self.assertEqual(matrizes.posto(N).partes["posto"], 3)
        self.assertEqual([valor for valor, _, _ in matrizes.autovetores(M).partes["pares"]], [1, 3])
        self.assertEqual(matrizes.hermite(N).matriz, sp.ImmutableMatrix([[1, 2, 3], [0, 3, 6], [0, 0, 12]]))
        self.assertEqual(matrizes.lll(N), sp.ImmutableMatrix([[2, 1, 0], [-1, 1, 3], [1, -4, 3]]))
        self.assertEqual(matrizes.svd(M).partes["S"], sp.ImmutableMatrix([[3, 0], [0, 1]]))

    def test_jordan(self):
        J = matrizes.jordan(sp.ImmutableMatrix([[5, 4, 2, 1], [0, 1, -1, -1], [-1, -1, 3, 0], [1, 1, -1, 2]])).partes["J"]
        self.assertEqual(J, sp.ImmutableMatrix([[1, 0, 0, 0], [0, 2, 0, 0], [0, 0, 4, 1], [0, 0, 0, 4]]))

    def test_minimos_quadrados(self):
        partes = matrizes.minimos_quadrados(sp.ImmutableMatrix([[1, 1], [1, 2], [1, 3]]), sp.ImmutableMatrix([1, 2, 2])).partes
        self.assertEqual(partes["x"], sp.ImmutableMatrix([sp.Rational(2, 3), sp.Rational(1, 2)]))

    def test_aproximado_e_avisado(self):
        resultado = matrizes.autovetores(N)
        self.assertFalse(resultado.exata)
        self.assertTrue(resultado.confere)
        for (valor, _, _), esperado in zip(resultado.partes["pares"], (-1.0386863, 2.5740975, 13.4645889)):
            self.assertAlmostEqual(float(valor), esperado, places=6)

    def test_funcoes_de_matriz(self):
        exp = matrizes.funcao_de_matriz(M, "exp").partes["resultado"]
        self.assertEqual(sp.simplify(exp[0, 0] - (sp.E**3 + sp.E) / 2), 0)
        for nome in matrizes.FUNCOES_DE_MATRIZ:
            with self.subTest(nome):
                self.assertTrue(matrizes.funcao_de_matriz(M, nome).confere)
        n = leitura.simbolo("n")
        potencia = matrizes.potencia(M, n).partes["resultado"]
        self.assertEqual(sp.simplify(potencia[0, 1] - (3**n - 1) / 2), 0)

    def test_letras_e_condicoes(self):
        x = leitura.simbolo("x")
        resultado = matrizes.inversa(sp.ImmutableMatrix([[x, 1], [1, x]]))
        self.assertEqual(resultado.condicoes, [x**2 - 1])

    def test_uma_so_celula(self):
        A = sp.ImmutableMatrix([[4]])
        for funcao in (matrizes.determinante, matrizes.inversa, matrizes.posto, matrizes.lu, matrizes.cholesky, matrizes.qr,
                       matrizes.autovetores, matrizes.jordan, matrizes.svd, matrizes.pseudoinversa):
            with self.subTest(funcao.__name__):
                self.assertTrue(funcao(A).confere)
        self.assertEqual(matrizes.funcao_de_matriz(A, "raiz").partes["resultado"], sp.ImmutableMatrix([[2]]))

    def test_recusas(self):
        singular = sp.ImmutableMatrix([[1, 2], [2, 4]])
        casos = [
            lambda: matrizes.inversa(singular), lambda: matrizes.cholesky(sp.ImmutableMatrix([[1, 2], [2, 1]])), lambda: matrizes.qr(singular),
            lambda: matrizes.diagonalizar(sp.ImmutableMatrix([[3, 1], [-1, 1]])), lambda: matrizes.determinante(sp.ones(2, 3).as_immutable()),
            lambda: matrizes.funcao_de_matriz(singular, "ln"), lambda: matrizes.hermite(M / 2),
        ]
        for posicao, caso in enumerate(casos):
            with self.subTest(posicao), self.assertRaises(ErroDeLeitura):
                caso()


class Linhas(unittest.TestCase):
    def test_cada_passo_parte_do_anterior(self):
        for A in (N, sp.ImmutableMatrix([[0, 2, 1], [0, 0, 3], [4, 1, 1]]), sp.ImmutableMatrix([[1, 2], [2, 4], [3, 6]])):
            reducao = Reducao(A).escalonar().reduzir()
            atual = A
            for passo in reducao.passos:
                self.assertEqual(passo["antes"], atual)
                atual = passo["depois"]
            self.assertEqual(atual, A.rref()[0].as_immutable())

    def test_operacao_escrita(self):
        self.assertEqual(Reducao(N).escalonar().passos[0]["operacao"], r"L_{2} - 4 \cdot L_{1} \to L_{2}")

    def test_montante(self):
        final, passos, pivos, trocas = montante(N)
        self.assertEqual(final, -36 * sp.eye(3))
        self.assertEqual([passo["pivo"] for passo in passos], [1, -3, -36])
        self.assertEqual((len(pivos), trocas), (3, 0))


class Escrita(unittest.TestCase):
    def test_numeros(self):
        self.assertEqual(escrita.tex(sp.Rational(1, 3), {"modo": "fracionarios", "digitos": 3}), "0{,}333")
        self.assertEqual(escrita.tex(sp.sqrt(2), {"modo": "significativos", "digitos": 4}), "1{,}414")
        self.assertEqual(escrita.tex(sp.sin(1)), r"\operatorname{sen}{\left(1 \right)}")
        self.assertEqual(escrita.numero(1 - 2 * sp.I), r"1 - 2\,i")

    def test_ida_e_volta_em_json(self):
        pedido = {"acao": "calcular", "texto": "2A+3B", "matrizes": {"A": [["1", "2"], ["3", "4"]], "B": [["0", "1"], ["1", "0"]]}}
        resposta = json.loads(atender.atender(json.dumps(pedido)))
        self.assertEqual(resposta["resposta"], r"\begin{pmatrix}2 & 7 \\ 9 & 8\end{pmatrix}")
        pedido["matrizes"]["B"][0][1] = "1/0"
        self.assertEqual(json.loads(atender.atender(json.dumps(pedido)))["erro"], "Matriz B, linha 1, coluna 2: Há uma divisão por zero.")


class VoltaDoLatex(unittest.TestCase):
    """O LaTeX copiado da resposta tem de voltar com o mesmo valor."""

    def test_ida_e_volta(self):
        x, a = leitura.simbolo("x"), leitura.simbolo("a")
        for valor in (sp.log(x)**2, sp.log(x**2 + 1), sp.sin(x)**2 / 3, sp.tan(x / 2), sp.Abs(x), sp.exp(sp.I * x),
                      sp.log(2) / sp.log(3), sp.sqrt((x + 1) / (a + 2)), sp.atan(x)**2,
                      sp.sqrt((x + 1)**2 + sp.Rational(1, 4)), (x + 1)**2 / (a + 2) + 1,
                      leitura.simbolo("x_3") / 3 + a / (leitura.simbolo("x_10") + 1),
                      8 * sp.Abs(x**2 - a) / sp.sqrt(a**2 + 16)):
            with self.subTest(valor=valor):
                lido = expressao.calcular(leitura.ler_celula(escrita.tex(valor)), expressao.Conta({}))
                self.assertEqual(sp.simplify(lido - valor), 0)

    def test_digitar_sem_parenteses(self):
        x = leitura.simbolo("x")
        for texto, valor in (("sen 2x", sp.sin(2 * x)), ("sen^2(x)", sp.sin(x)**2), ("ln x + 1", sp.log(x) + 1), ("[x+1]*2", 2 * x + 2)):
            with self.subTest(texto=texto):
                lido = expressao.calcular(leitura.ler_celula(texto), expressao.Conta({}))
                self.assertEqual(sp.simplify(lido - valor), 0)


if __name__ == "__main__":
    unittest.main()

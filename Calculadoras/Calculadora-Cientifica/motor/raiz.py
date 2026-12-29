"""Raiz de índice ímpar que vale também para radicando negativo: ∛(−8) = −2.

No SymPy, (−8)**(1/3) é um número complexo. Com ele, o domínio de ∛x sairia errado.
"""
import mpmath
import sympy as sp


class RaizImpar(sp.Function):
    nargs = 2

    @classmethod
    def eval(cls, radicando, indice):
        if radicando.is_number and radicando.is_extended_real:
            return sp.real_root(radicando, indice)
        if radicando.is_nonnegative:
            return radicando ** (1 / indice)
        return None

    def _eval_is_extended_real(self):
        return self.args[0].is_extended_real

    def _eval_is_finite(self):
        return self.args[0].is_finite

    def _eval_power(self, expoente):
        radicando, indice = self.args
        if expoente.is_Integer and expoente % indice == 0:
            return radicando ** (expoente // indice)
        return None

    def fdiff(self, posicao=1):
        return 1 / (self.args[1] * self ** (self.args[1] - 1))

    def _latex(self, impressora, exp=None):
        texto = r"\sqrt[%s]{%s}" % (self.args[1], impressora._print(self.args[0]))
        return texto if exp is None else r"\left(%s\right)^{%s}" % (texto, exp)

    def _eval_evalf(self, precisao):
        numero = self.args[0]._eval_evalf(precisao)
        return sp.real_root(numero, self.args[1]) if numero is not None and numero.is_number else None


def raiz(radicando, indice):
    if indice % 2 == 1:
        return RaizImpar(sp.sympify(radicando), sp.Integer(indice))
    return sp.sympify(radicando) ** sp.Rational(1, indice)


def raiz_numerica(radicando, indice):
    """Para o lambdify."""
    if isinstance(radicando, (complex, mpmath.mpc)):
        raise ValueError("radicando complexo")
    modulo = mpmath.root(abs(radicando), int(indice))
    return modulo if radicando >= 0 else -modulo


MODULOS = [{"RaizImpar": raiz_numerica}, "mpmath"]

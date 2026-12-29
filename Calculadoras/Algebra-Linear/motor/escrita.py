"""Do resultado para o LaTeX. As matrizes viram pmatrix, e os decimais usam vírgula."""
import sympy as sp

NOMES = {
    r"\sin": r"\operatorname{sen}", r"\tan": r"\operatorname{tg}", r"\cot": r"\operatorname{cotg}",
    r"\sinh": r"\operatorname{senh}", r"\tanh": r"\operatorname{tgh}", r"\coth": r"\operatorname{cotgh}",
    r"\operatorname{asin}": r"\operatorname{arcsen}", r"\operatorname{acos}": r"\arccos", r"\operatorname{atan}": r"\operatorname{arctg}",
    r"\operatorname{acot}": r"\operatorname{arccotg}", r"\operatorname{asinh}": r"\operatorname{arsenh}",
    r"\operatorname{acosh}": r"\operatorname{arcosh}", r"\operatorname{atanh}": r"\operatorname{artgh}", r"\operatorname{acoth}": r"\operatorname{arcotgh}",
}


def tex(valor, decimais=None):
    """decimais: None para a forma exata, ou {"modo": "fracionarios" | "significativos", "digitos": n}."""
    if isinstance(valor, sp.MatrixBase):
        linhas = [" & ".join(tex(celula, decimais) for celula in valor.row(i)) for i in range(valor.rows)]
        return r"\begin{pmatrix}" + r" \\ ".join(linhas) + r"\end{pmatrix}"
    valor = sp.sympify(valor)
    if decimais and valor.is_number:
        return numero(valor, **decimais)
    if valor.has(sp.Float):
        return numero(valor) if valor.is_number else sp.latex(valor.evalf(6))
    texto = sp.latex(valor, ln_notation=True, imaginary_unit="i")
    for antigo in sorted(NOMES, key=len, reverse=True):
        texto = _trocar_comando(texto, antigo, NOMES[antigo])
    return texto


def _trocar_comando(texto, antigo, novo):
    """Troca \\sin sem estragar \\sinh."""
    partes = texto.split(antigo)
    saida = partes[0]
    for parte in partes[1:]:
        saida += (antigo if antigo[-1].isalpha() and parte[:1].isalpha() else novo) + parte
    return saida


def numero(valor, modo="significativos", digitos=6):
    """Número com vírgula decimal. Complexos saem como a + bi."""
    real, imaginaria = sp.N(valor, 30).as_real_imag()
    texto_real, texto_imaginario = _decimal(real, modo, digitos), _decimal(abs(imaginaria), modo, digitos)
    if float(texto_imaginario.replace("{,}", ".").split(r" \cdot")[0]) == 0:
        return texto_real
    parte = ("" if texto_imaginario == "1" else texto_imaginario + r"\,") + "i"
    if float(texto_real.replace("{,}", ".").split(r" \cdot")[0]) == 0:
        return ("-" if imaginaria < 0 else "") + parte
    return texto_real + (" - " if imaginaria < 0 else " + ") + parte


def _decimal(valor, modo, digitos):
    if valor == 0:
        return "0"
    if modo == "fracionarios":
        texto = f"{sp.Float(valor, 30):.{digitos}f}"
    else:
        texto = f"{sp.Float(valor, 30):.{digitos}g}"
    if "e" in texto:
        base, expoente = texto.split("e")
        return _sem_zeros(base).replace(".", "{,}") + rf" \cdot 10^{{{int(expoente)}}}"
    texto = _sem_zeros(texto)
    return "0" if texto in ("-0", "") else texto.replace(".", "{,}")


def _sem_zeros(texto):
    return texto.rstrip("0").rstrip(".") if "." in texto else texto

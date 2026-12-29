"""Sistemas de primeira ordem com duas ou três componentes."""
import sympy as sp
import curvas
import numerico
from leitura_edo import ler_sistema
from leitura import ErroDeLeitura
from passos_edo import cartao, tex


def conferir(t, nomes, f, forma):
    trocas = dict(zip(nomes, forma))
    for i, lado in enumerate(f):
        if sp.simplify(forma[i].diff(t)-lado.xreplace(trocas)) != 0:
            raise ValueError("Não consegui confirmar todas as equações do sistema.")


def arrumar(forma, t):
    """Junta por exponenciais: k₂/(k₁+k₂) + k₁/(k₁+k₂)·e^{-(k₁+k₂)t}, em vez de um quociente só."""
    def uma(expressao):
        cima, baixo = sp.fraction(sp.together(sp.powsimp(expressao)))
        fatores = sp.Mul.make_args(sp.factor(sp.expand(baixo, power_exp=True)))
        baixo = sp.Mul(*[f for f in fatores if not isinstance(f, sp.exp)])
        if baixo.has(t):
            return sp.simplify(expressao)
        cima = sp.expand(cima * sp.exp(-sum(f.exp for f in fatores if isinstance(f, sp.exp))), power_exp=True)
        aberta = sp.powsimp(sp.expand_mul(cima), deep=True)
        aberta = aberta.replace(lambda e: isinstance(e, sp.exp), lambda e: sp.exp(sp.factor(sp.expand(e.exp))))
        exponenciais = sorted((e for e in aberta.atoms(sp.exp) if e.has(t)), key=sp.default_sort_key)
        if not exponenciais:
            return sp.simplify(expressao)
        junta = sp.collect(aberta, exponenciais, evaluate=False)
        if any(chave != 1 and chave not in exponenciais for chave in junta):
            return sp.simplify(expressao)
        # Com seno e cosseno, um coeficiente fatorado fica mais curto que o aberto
        partes = [min((sp.factor(v / baixo), sp.simplify(v / baixo)), key=sp.count_ops) * chave for chave, v in junta.items()]
        return sp.Add(*partes)
    return forma.applyfunc(uma)


def linear(t, nomes, f, inicio, inicial):
    vetor = sp.Matrix(f)
    matriz = vetor.jacobian(nomes)
    livre = sp.simplify(vetor-matriz*sp.Matrix(nomes))
    if matriz.has(t,*nomes):
        raise ValueError("A matriz precisa ser constante.")
    r = sp.Symbol("r")
    poli = matriz.charpoly(r).as_expr()
    passos = [cartao("Organizar a matriz",tex(vetor),"A="+tex(matriz)+r",\quad b="+tex(livre),
        "Separamos os coeficientes das funções dos termos independentes."),
        cartao("Calcular o polinômio característico",r"\det(rI-A)",tex(poli)+"=0",
        "Os autovalores são as raízes deste determinante.")]
    P,J = matriz.jordan_form()
    for i in range(len(nomes)):
        valor = J[i,i]
        generalizado = i > 0 and J[i-1,i] == 1
        titulo = "Autovetor generalizado" if generalizado else "Autovetor"
        passos.append(cartao(titulo,r"\lambda="+tex(valor),tex(P[:,i]),
            "A imagem por A − λI é o vetor anterior." if generalizado else "O vetor pertence ao núcleo de A − λI."))
        if valor.is_real is False:
            partes = P[:,i].as_real_imag()
            passos.append(cartao("Separar as partes",tex(P[:,i]),tex(partes[0])+", "+tex(partes[1]),
                "As partes real e imaginária da solução complexa geram duas soluções reais."))
    fundamental = sp.simplify((matriz*t).exp())
    passos.append(cartao("Montar a matriz fundamental",tex(J),tex(fundamental),
        "Exponenciamos os blocos de Jordan e voltamos à base original.",r"\Phi=P e^{Jt}P^{-1}"))
    particular = sp.zeros(len(nomes),1)
    if livre != particular:
        if not livre.has(t) and matriz.det()!=0:
            particular = -matriz.inv()*livre
            passos.append(cartao("Encontrar o equilíbrio","A X_*=-b",tex(particular),
                "No equilíbrio as derivadas são nulas."))
        else:
            integrando = (fundamental.subs(t,-t)*livre).applyfunc(  # a inversa de e^{At} é e^{-At}
                lambda expr:sp.powsimp(sp.expand(sp.expand(expr),power_exp=True)))
            primitiva = integrando.applyfunc(lambda expr:sp.integrate(expr,t))
            particular = sp.simplify(fundamental*primitiva)
            passos.append(cartao("Variar os parâmetros",tex(integrando),tex(particular),
                "Integramos cada componente e multiplicamos pela matriz fundamental.",
                r"X_p=\Phi\int\Phi^{-1}b\,dt"))
    letras = sp.Matrix([sp.Symbol("C_"+str(i+1),real=True) for i in range(len(nomes))])
    geral = arrumar(fundamental*letras+particular,t)
    conferir(t,nomes,f,geral)
    passos.append(cartao("Somar as soluções",r"\Phi C+X_p",tex(geral),
        "Cada coluna recebe uma constante independente."))
    final = None
    if inicial:
        valores = sp.simplify(fundamental.subs(t,inicio).inv()*(sp.Matrix(inicial)-particular.subs(t,inicio)))
        final = arrumar(fundamental*valores+particular,t)
        conferir(t,nomes,f,final)
        if sp.simplify(final.subs(t,inicio)-sp.Matrix(inicial)) != sp.zeros(len(nomes),1):
            raise ValueError("As condições não conferem.")
        passos.append(cartao("Resolver as condições",tex(letras)+"="+tex(valores),
            tex(final),"Substituímos as constantes determinadas no ponto inicial."))
    return geral, final, [["Sistema linear",passos]]


def tipo(j,linear=False):
    raizes = list(j.eigenvals())
    reais = [sp.re(r) for r in raizes]
    if any(r.is_negative for r in reais) and any(r.is_positive for r in reais):
        return "sela"
    nome = "foco" if any(r.is_real is False for r in raizes) else "nó"
    if all(r.is_negative for r in reais):
        return nome+" estável"
    if all(r.is_positive for r in reais):
        return nome+" instável"
    if all(r.is_zero for r in reais) and nome == "foco":
        return "centro" if linear else "centro na linearização, não conclusivo"
    return "linearização inconclusiva"


def equilibrios(t,nomes,f):
    if any(v.has(t) for v in f):
        return []
    # As letras valem números positivos no gráfico. Sem isso, o SymPy não decide sinais nem se d/c existe.
    letras = set().union(*(v.free_symbols for v in f))-{t,*nomes}
    positivas = {letra:sp.Symbol(letra.name,positive=True) for letra in letras}
    voltar = {nova:letra for letra,nova in positivas.items()}
    f = [v.subs(positivas) for v in f]
    jac = sp.Matrix(f).jacobian(nomes)
    pontos = []
    for raiz in sp.solve(f,nomes,dict=True):
        if len(raiz)==len(nomes) and all(v.is_real is True for v in raiz.values()):
            j = jac.subs(raiz)
            pontos.append(([raiz[n].subs(voltar) for n in nomes],tipo(j,not jac.has(*nomes)),j.subs(voltar)))
    return pontos


def dados(pedido):
    t,nomes,f = ler_sistema(pedido["sistema"],pedido.get("variavel"))
    letras = sorted(set().union(*(v.free_symbols for v in f))-{t,*nomes},key=str)
    valores = pedido.get("inicial",[])
    if valores and len(valores)!=len(nomes):
        raise ValueError("Informe uma condição por função no mesmo ponto.")
    inicial = [sp.Rational(str(curvas.numero(v))) for v in valores]
    inicio = sp.Rational(str(curvas.numero(pedido.get("inicio",0))))
    return t,nomes,f,letras,inicio,inicial


def comparar(t,nomes,f,inicio,inicial,forma):
    letras = sorted(set().union(*(v.free_symbols for v in f))-{t,*nomes},key=str)
    valores = {letra:sp.Rational(13+4*i,10) for i,letra in enumerate(letras)}
    funcoes = [sp.lambdify([t,*nomes],v.subs(valores),"math") for v in f]
    exatas = [sp.lambdify(t,v.subs(valores),"math") for v in forma]
    def campo(tempo,estado):
        return [numerico._real(funcao,tempo,*estado) for funcao in funcoes]
    for sentido in [-1,1]:
        pontos,motivo = numerico.resolver(campo,float(inicio),inicial,float(inicio)+sentido*0.25,por_faixa=12)
        if motivo:
            return False
        for tempo,*estado in pontos:
            for funcao,valor in zip(exatas,estado):
                if abs(numerico._real(funcao,tempo)-valor)>1e-6*(1+abs(valor)):
                    return False
    return True


def descrever(pedido):
    t,nomes,f,letras,inicio,inicial = dados(pedido)
    resposta = dict(funcoes=list(map(str,nomes)),variavel=str(t),positivas=list(map(str,letras)),
        inicio=float(inicio) if inicial else None,ordem=1,grupos=[],avisos=[],equilibrios=[],
        equacao=tex(sp.Matrix(nomes))+"'="+tex(sp.Matrix(f)))
    if pedido.get("somenteNomes"):
        return resposta
    j = sp.Matrix(f).jacobian(nomes)
    if not j.has(t,*nomes):
        try:
            geral,final,grupos = linear(t,nomes,f,inicio,inicial)
        except (ArithmeticError,ValueError,NotImplementedError,sp.SympifyError):
            final = None
            resposta["avisos"].append("Não achei uma fórmula conferida para este sistema.")
        else:
            resposta.update(geral=tex(sp.Matrix(nomes))+"="+tex(geral),grupos=grupos,
                confere="certo",outras=[],perdidas=[],metodo="sistema")
        if final is not None:
            if comparar(t,nomes,f,inicio,inicial,final):
                resposta["particular"] = tex(sp.Matrix(nomes))+"="+tex(final)
            else:
                resposta["grupos"] = []
                resposta["avisos"].append("O sistema não passou na comparação numérica. Use a tabela.")
    else:
        resposta["grupos"].append(["Linearização",[cartao("Derivar o campo",tex(sp.Matrix(f)),
            tex(j),"Cada coluna reúne as derivadas em relação a uma função.")]])
    if not any(v.has(t) for v in f):
        for raiz in sp.solve(f,nomes,dict=True):
            if len(raiz)<len(nomes):
                resposta["equilibrios"].append([r",\;".join(tex(a)+"="+tex(b) for a,b in raiz.items()),
                    "infinitos pontos",tex(sp.simplify(j.subs(raiz)))])
    for ponto,nome,jac in equilibrios(t,nomes,f):
        resposta["equilibrios"].append([tex(sp.Matrix(ponto)),nome,tex(jac)])
    return resposta


def grafico(pedido):
    t,nomes,f,letras,inicio,inicial = dados(pedido)
    valores = curvas.parametros(letras,pedido)
    lados = [v.subs(valores) for v in f]
    funcoes = [sp.lambdify([t,*nomes],v,"math") for v in lados]
    def campo(tempo,estado):
        return [numerico._real(funcao,tempo,*estado) for funcao in funcoes]
    resposta = curvas.dados_curva(campo,float(inicio),list(map(float,inicial)),pedido)
    if "linhas" in resposta and not sp.Matrix(lados).jacobian(nomes).has(t,*nomes):
        try:
            _,forma,_ = linear(t,nomes,lados,inicio,inicial)
            if comparar(t,nomes,lados,inicio,inicial,forma):
                funcoes_exatas = [sp.lambdify(t,v,"math") for v in forma]
                for linha in resposta["linhas"]:
                    linha["referencias"] = [numerico._real(fn,linha["x"]) for fn in funcoes_exatas]
        except (ArithmeticError,ValueError,NotImplementedError):
            resposta["avisos"].append("Não foi possível obter o erro em relação à fórmula.")
    resposta["fixos"] = [[float(v) for v in ponto] for ponto,_,_ in equilibrios(t,nomes,lados)]
    return resposta


def processar(pedido):
    try:
        return grafico(pedido) if pedido["acao"]=="grafico" else descrever(pedido)
    except (ArithmeticError,TypeError,ValueError,NotImplementedError) as erro:
        raise ErroDeLeitura(str(erro) or "Não consegui resolver o sistema.") from erro

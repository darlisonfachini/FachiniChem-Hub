"""Transforma operações já calculadas em cartões de leitura."""
import re
from functools import lru_cache
import sympy as sp
import expressao
import matrizes
from escrita import tex
from leitura import ErroDeLeitura, ler_expressao

metodos = {}
explicadores = {}
conferencias = {}
rotulos = {"transposta":"Transposta", "adjunta_hermitiana":"Transposta conjugada", "conjugado":"Conjugada", "tensorial":"Produto tensorial",
           "aumentada":"Matriz aumentada", "triangular":"Forma triangular", "exp":"Exponencial", "ln":"Logaritmo natural",
           "raiz":"Raiz quadrada", "sen":"Seno", "cos":"Cosseno", "tg":"Tangente", "cotg":"Cotangente", "senh":"Seno hiperbólico",
           "cosh":"Cosseno hiperbólico", "tgh":"Tangente hiperbólica", "arcsen":"Arco-seno", "arccos":"Arco-cosseno", "arctg":"Arco-tangente",
           "por_numero":"Multiplicação por escalar", "produto":"Produto", "soma":"Soma",
           "subtracao":"Subtração", "traco":"Traço", "potencia":"Potência"}


NOMES_DIGITADOS = {"log":"ln", "Abs":"abs", "sin":"sen", "tan":"tg", "cot":"cotg", "sinh":"senh", "tanh":"tgh", "coth":"cotgh",
                   "asin":"arcsen", "acos":"arccos", "atan":"arctg", "acot":"arccotg", "asinh":"arsenh", "acosh":"arcosh",
                   "atanh":"artgh", "acoth":"arcotgh", "conjugate":"conjugado", "I":"i", "E":"e"}


def texto(x):
    """Texto que leitura.py lê de volta com o mesmo valor. Os decimais saem com 15 algarismos."""
    x = sp.sympify(x)
    if x.has(sp.Float):
        x = x.xreplace({f:sp.Float(f,15) for f in x.atoms(sp.Float)})
    escrito = re.sub(r"(?<![A-Za-z_])[A-Za-z]+",lambda m:NOMES_DIGITADOS.get(m[0],m[0]),sp.sstr(x,full_prec=False).replace("**","^"))
    return escrito.replace(" ","")


@lru_cache(maxsize=4096)
def formatos(x,modo):
    if not x.is_number:
        return [tex(x)]*15
    return [tex(x,dict(modo=modo,digitos=n)) for n in range(1,16)]


def decimais(linhas):
    return {modo:[[[formatos(sp.sympify(x),modo)[i] for x in l] for l in linhas] for i in range(15)]
            for modo in ["fracionarios","significativos"]}


def parte(nome, valor):
    linhas = valor.tolist() if isinstance(valor, sp.MatrixBase) else [[valor]]
    celulas = [[texto(x) for x in l] for l in linhas]
    return dict(nome=nome, decimais=decimais(linhas), latex=tex(valor), texto="\n".join("\t".join(l) for l in celulas),
                linhas=celulas if isinstance(valor, sp.MatrixBase) else None)


def passo(titulo, motivo, *formulas):
    return dict(titulo=titulo, motivo=motivo, formulas=[x if isinstance(x,str) else tex(x) for x in formulas])


def grade(m,n,celula):
    linhas = [" & ".join(celula(i,j) for j in range(n)) for i in range(m)]
    return r"\begin{pmatrix}" + r" \\ ".join(linhas) + r"\end{pmatrix}"


def termo(x):
    return "("+tex(x)+")" if x.is_Add or x.could_extract_minus_sign() else tex(x)


def produto(a,b):
    return grade(a.rows,b.cols,lambda i,j:" + ".join(
        termo(a[i,k])+r"\cdot "+termo(b[k,j]) for k in range(a.cols)))


def potencias(a,n):
    passos = []
    if n < 0:
        passos.append(passo("Inverter a base","O expoente negativo pede a inversa.",a,a.inv()))
        a = a.inv()
        n = -n
    total = sp.eye(a.rows)
    if not n:
        return [passo("Expoente zero","A potência zero é a identidade.",a,total)]
    while n:
        if n % 2:
            passos.append(passo("Incluir o fator","O expoente é ímpar. Separe um fator antes de dividir por dois.",
                                tex(total)+r"\cdot "+tex(a),produto(total,a),total*a))
            total *= a
        n //= 2
        if n:
            passos.append(passo("Elevar ao quadrado","Cada quadrado dobra o expoente do fator.",a,produto(a,a),a*a))
            a *= a
    return passos


def simples(op,metodo,pedido):
    nome = op["nome"]
    a,*resto = op["entradas"]
    b = resto[0] if resto else None
    s = op["saida"]
    antes = tex(a)
    if nome in ("soma","subtracao"):
        sinal = "+" if nome=="soma" else "-"
        conta = grade(*a.shape,lambda i,j:tex(a[i,j])+sinal+termo(b[i,j]))
        return [passo("Combinar posições iguais","Calcule cada par de entradas e reduza as frações.",antes+sinal+tex(b),conta,s)]
    if nome=="produto":
        return [passo("Multiplicar linhas por colunas","Multiplique os termos correspondentes e some os produtos.",antes+ r"\cdot "+tex(b),produto(a,b),s)]
    if nome=="por_numero":
        if isinstance(a,sp.MatrixBase):
            a,b = b,a
        conta = grade(*b.shape,lambda i,j:termo(a)+r"\cdot "+termo(b[i,j]))
        return [passo("Distribuir o escalar","Multiplique cada entrada pelo mesmo número e simplifique.",b,conta,s)]
    if nome=="tensorial":
        conta = grade(*s.shape,lambda i,j:termo(a[i//b.rows,j//b.cols])+r"\cdot "+termo(b[i%b.rows,j%b.cols]))
        return [passo("Formar os blocos","Cada entrada da primeira matriz multiplica a segunda.",antes+r"\otimes "+tex(b),conta,s)]
    if nome=="traco":
        return [passo("Somar a diagonal","O traço soma apenas entradas com índices iguais.",a,"+".join(map(termo,a.diagonal())),s)]
    if nome=="potencia" and b.is_Integer:
        return potencias(a,int(b))
    motivos = {"transposta":"A linha i passa a ser a coluna i.",
               "aumentada":"Acrescente as colunas da direita preservando as linhas.",
               "adjunta_hermitiana":"Transponha e troque o sinal da parte imaginária.",
               "conjugado":"Troque o sinal da parte imaginária em cada posição."}
    if nome in motivos:
        return [passo("Reorganizar as entradas",motivos[nome],*op["entradas"],s)]
    return []


def grupo(op,pedido,indice):
    nome = op["nome"]
    opcoes = metodos[nome](op) if nome in metodos else []
    escolha = pedido.get("escolhas",{}).get(str(indice))
    metodo = escolha or (opcoes[0] if opcoes else "")
    if escolha and escolha not in opcoes:
        raise ErroDeLeitura("Método incompatível com as dimensões desta matriz.")
    passos = explicadores.get(nome,simples)(op,metodo,pedido)
    return dict(nome=rotulos.get(nome,nome.capitalize()),opcoes=opcoes,metodo=metodo,passos=passos)


def notacao(t):
    tipo = t[0]
    if tipo in ("numero","constante","letra"):
        return tex(expressao.calcular(t,expressao.Conta({})))
    if tipo in ("matriz","incognita"):
        return t[1]
    if tipo=="identidade":
        return "I"
    if tipo=="literal":
        return tex(expressao.calcular(t,expressao.Conta({})))
    if tipo=="funcao":
        return r"\operatorname{"+t[1].replace("_"," ")+r"}\left("+",".join(map(notacao,t[2:]))+r"\right)"
    if tipo=="menos":
        return "-"+notacao(t[1]) if t[1][0] in ("numero","constante","letra","matriz","identidade","funcao") or t[1][0] in SINAIS else "-("+notacao(t[1])+")"
    a,b = map(notacao,t[1:])
    if tipo=="^":
        sozinha = t[1][0] in ("letra","matriz","identidade") or t[1][0] in SINAIS and a[0]=="("
        return (a if sozinha else "("+a+")")+"^{"+b+"}"
    sinais = {"*":r"\cdot ","⊗":r"\otimes ","aumentada":"|","\\":r"\backslash "}
    return "("+a+sinais.get(tipo,tipo)+b+")"


def inteira(t):
    """A notação sem os parênteses de fora, que não fazem falta."""
    escrita = notacao(t)
    return escrita[1:-1] if t[0] in SINAIS and t[0] not in ("^","aumentada") else escrita


def juntar(arvore,grades,saida):
    """Último cartão de contas como det(A)+1 e −A, que terminam fora de uma operação de matriz."""
    def pronto(t):
        if t[0] in ("numero","constante","letra"):
            return notacao(t)
        valor = expressao.calcular(t,expressao.Conta(grades))
        return notacao(t) if isinstance(valor,expressao.Identidade) else termo(valor) if isinstance(valor,sp.Expr) else tex(valor)
    if arvore[0]=="menos":
        troca = "-"+pronto(arvore[1])
        motivo = "Troque o sinal de cada entrada." if isinstance(saida,sp.MatrixBase) else "Troque o sinal."
    elif arvore[0] in SINAIS:
        a,b = map(pronto,arvore[1:])
        troca = a+"^{"+b+"}" if arvore[0]=="^" else r"\frac{"+a+"}{"+b+"}" if arvore[0]=="/" else a+SINAIS[arvore[0]]+b
        motivo = "Ponha no lugar os valores já calculados e simplifique."
    else:
        troca = notacao(arvore)
        motivo = "Calcule o valor da função e simplifique."
    return passo("Chegar ao resultado",motivo,inteira(arvore),troca,saida)


SINAIS = {"+":"+","-":"-","*":r"\cdot ","/":"/","^":"^","⊗":r"\otimes ","aumentada":"|","\\":r"\backslash "}


def resolver(pedido,grades):
    itens = ler_expressao(pedido["texto"])
    if len(itens)!=1 or itens[0][1] is not None:
        from equacoes import resolver_equacoes
        return resolver_equacoes(itens,grades)
    arvore = itens[0][0]
    conta = expressao.Conta(grades)
    saida = expressao.calcular(arvore,conta)
    if isinstance(saida,expressao.Identidade):
        raise ErroDeLeitura("Indique o tamanho da identidade usando uma matriz.")
    grupos = [grupo(op,pedido,i) for i,op in enumerate(conta.operacoes)]
    if not isinstance(saida,matrizes.Resultado) and arvore[0] not in ("numero","constante","letra","matriz","literal"):
        if not conta.operacoes or conta.operacoes[-1]["saida"]!=saida:
            grupos.append(dict(nome="Juntar os resultados",opcoes=[],metodo="",passos=[juntar(arvore,grades,saida)]))
    rs = [op["resultado"] for op in conta.operacoes if op["resultado"] is not None]
    condicoes = [c for r in rs for c in r.condicoes]
    for op in conta.operacoes:
        if op["nome"]=="triangular":
            condicoes.extend(matrizes.Reducao(op["entradas"][0]).escalonar().condicoes)
    partes = listar(saida) if isinstance(saida,matrizes.Resultado) else [parte("Resultado",saida)]
    nome = conta.operacoes[-1]["nome"] if conta.operacoes else ""
    return dict(entendi=inteira(arvore),partes=partes,grupos=grupos,
                exata=all(r.exata for r in rs),confere=all(r.confere for r in rs) if rs else None,
                prova=("A = L·U" if nome=="lu" and saida.partes["P"].is_Identity else conferencias.get(nome,"verificação numérica")),
                avisos=[a for r in rs for a in r.avisos],
                condicoes=list(dict.fromkeys(tex(c)+r"\ne 0" for c in condicoes)))


def listar(resultado):
    from fatores import listar as listar_fatores
    return listar_fatores(resultado)




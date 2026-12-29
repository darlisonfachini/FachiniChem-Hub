"""Equações em X ou Y. Expande as incógnitas por célula, sem avaliar texto como código."""
import sympy as sp
import matrizes
from numeros import matriz_numerica, arrumar
from relato import tex, parte, passo, inteira, produto, ErroDeLeitura
from expressao import Conta, calcular, e_matriz
from eliminacao import linhas, inversa
from passos_linhas import Reducao


def procurar(t):
    if not isinstance(t,tuple):
        return set()
    if t[0]=="incognita":
        return {t[1]}
    return set().union(*(procurar(f) for f in t[1:]))


def substituir(t):
    if not isinstance(t,tuple):
        return t
    if t[0]=="incognita":
        return ("matriz",t[1])
    if procurar(t) and t[0] not in ("+","-","*","menos"):
        raise ErroDeLeitura("Use soma, diferença e multiplicação com X ou Y.")
    if t[0]=="*" and procurar(t[1]) and procurar(t[2]):
        raise ErroDeLeitura("A equação precisa ser linear nas células.")
    return tuple(substituir(f) for f in t)


def dimensoes(t,grades,m,n):
    if t[0]=="incognita":
        return m,n
    if not procurar(t):
        valor = calcular(t,Conta(grades))
        return valor.shape if e_matriz(valor) else None
    if t[0]=="menos":
        return dimensoes(t[1],grades,m,n)
    a,b = [dimensoes(f,grades,m,n) for f in t[1:]]
    if t[0]=="*":
        if not a or not b:
            return a or b
        if a[1]==b[0]:
            return a[0],b[1]
    elif a==b:
        return a
    raise sp.ShapeError()


def tamanho(lados,grades):
    tamanhos = []
    for m in range(1,11):
        for n in range(1,11):
            try:
                a,b = [dimensoes(l,grades,m,n) for l in lados]
                if a and a==b:
                    tamanhos.append((m,n))
            except sp.ShapeError:
                continue
    if len(tamanhos)!=1:
        raise ErroDeLeitura("Não há tamanho único compatível entre 1×1 e 10×10. Confira os fatores.")
    return tamanhos[0]


def resolver_uma(lados,grades,r):
    nomes = set().union(*(procurar(t) for t in lados))
    if len(nomes)!=1 or lados[1] is None:
        raise ErroDeLeitura("Cada equação deve conter só X ou só Y e um sinal de igualdade.")
    nome = nomes.pop()
    arvores = [substituir(t) for t in lados]
    m,n = tamanho(lados,grades)
    simbolos = sp.symbols("u_1:"+str(m*n+1),cls=sp.Dummy)
    x = sp.ImmutableMatrix(m,n,simbolos)
    def avaliar(valor):
        return [calcular(t,Conta({**grades,nome:valor})) for t in arvores]
    esq,dir = avaliar(x)
    a,b = sp.linear_eq_to_matrix(list(esq-dir),simbolos)
    aumentado = a.row_join(b)
    red = Reducao(aumentado,a.cols).reduzir()
    completa = Reducao(aumentado).escalonar()
    contradiz = len(completa.pivos)>len(red.pivos)
    r["condicoes"].extend(tex(c)+r"\ne 0" for c in (completa if contradiz else red).condicoes)
    passos = []
    r["grupos"].append(dict(nome="Resolver "+nome,passos=passos))
    if contradiz:
        r["avisos"].append(nome+" sem solução. Uma linha contradiz a igualdade.")
        passos.extend(linhas(red.passos))
        passos.append(passo("Detectar a contradição","Uma linha nula nos coeficientes tem termo independente não nulo.",red.matriz))
        return
    livres = sorted(set(range(m*n))-{j for _,j in red.pivos})
    simbolos_usados = {s.name for s in aumentado.free_symbols}
    parametros = []
    for k in range(1,201):
        if "t_"+str(k) not in simbolos_usados:
            parametros.append(sp.Symbol("t_"+str(k), real=True))
    valores = dict(zip(livres,parametros))
    for i,j in red.pivos:
        valores[j] = arrumar(red.matriz[i,-1]-sum(red.matriz[i,k]*valores[k] for k in livres))
    sol = sp.ImmutableMatrix(m,n,[valores[j] for j in range(m*n)])
    e,d = avaliar(sol)
    resultado = matrizes.Resultado({nome:sol},condicoes=red.condicoes)
    matrizes.conferir(resultado,lambda z:[(matriz_numerica(e,z),matriz_numerica(d,z))],aumentado.free_symbols)
    r["confere"] = resultado.confere and r["confere"] is not False
    r["partes"].append(parte(nome,sol))
    r["avisos"].append(nome+(" tem infinitas soluções. Parâmetros livres: "+", ".join(str(valores[j]) for j in livres) if livres else " tem solução única."))
    esquerda = lados[0]
    if esquerda[0]=="+" and not procurar(esquerda[2]):
        termo = calcular(esquerda[2],Conta(grades))
        dir = dir-termo
        passos.append(passo("Isolar o produto","Subtraia a mesma matriz dos dois lados.",termo,dir))
        esquerda = esquerda[1]
    usar_inversa = False
    if esquerda[0]=="*" and not procurar(lados[1]):
        indice = 1 if esquerda[2][0]=="incognita" else 2
        if not procurar(esquerda[indice]) and esquerda[3-indice][0]=="incognita":
            fator = calcular(esquerda[indice],Conta(grades))
            usar_inversa = e_matriz(fator) and fator.is_square and fator.det()!=0
    if usar_inversa:
        passos.extend(inversa(fator,"Gauss-Jordan"))
        par = (fator.inv(),dir) if indice==1 else (dir,fator.inv())
        passos.append(passo("Cancelar o fator","Multiplique pela inversa no mesmo lado em que o fator aparece.",produto(*par),sol))
    else:
        passos.append(passo("Numerar as entradas por linha","Cada posição gera uma equação. A última coluna guarda os termos independentes.",aumentado))
        passos.extend(linhas(red.passos))
    passos.append(passo("Conferir por substituição","Os lados coincidem ao recolocar a solução na equação.",e,d,sol))


def igual_a_zero(a,b):
    """A*X−B=0 vira A*X=B, porque o 0 sozinho não diz o tamanho da matriz nula."""
    if b==("numero",0) and a[0] in ("+","-"):
        return a[1],(a[2] if a[0]=="-" else ("menos",a[2]))
    return a,b


def resolver_equacoes(itens,grades):
    if len(itens)>2 or any(d is None for e,d in itens):
        raise ErroDeLeitura("Escreva uma ou duas equações separadas por vírgula.")
    itens = [igual_a_zero(*lados) for lados in itens]
    nomes = [procurar(a) | procurar(b) for a,b in itens]
    if len(itens)==2 and nomes[0] & nomes[1]:
        raise ErroDeLeitura("Use incógnitas distintas nas duas equações.")
    r = dict(partes=[],grupos=[],avisos=[],condicoes=[],confere=None,exata=True,prova="substituição nas equações",
             entendi=r",\quad ".join(inteira(a)+"="+inteira(b) for a,b in itens))
    for lados in itens:
        resolver_uma(lados,grades,r)
    return r


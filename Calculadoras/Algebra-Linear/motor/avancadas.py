"""Cartões de decomposição, funções e operações com matrizes inteiras."""
import sympy as sp
import matrizes
from eliminacao import linhas
from passos_linhas import Reducao
from fatores import semelhanca
from relato import passo, tex, explicadores, rotulos, conferencias, simples


def singulares(a,d):
    u,s,v = d["U"],d["S"],d["V"]
    base = a.H*a
    passos = [passo("Formar A*·A","Os autovetores ortonormais deste produto dão as colunas de V.",a,base)]
    for j in range(v.cols):
        sigma = s[j,j] if j<s.rows else sp.Integer(0)
        passos.append(passo(f"Valor singular {j+1}","Ordene os autovalores em ordem decrescente e tire a raiz não negativa.",
                            v[:,j],base*v[:,j],r"\lambda="+tex(sigma**2),r"\sigma=\sqrt{\lambda}="+tex(sigma)))
        if sigma!=0:
            passos.append(passo("Calcular o vetor esquerdo","Divida a imagem do vetor direito pelo valor singular.",a*v[:,j],r"u=Av/\sigma",u[:,j]))
    passos.append(passo("Completar as bases","Complete as colunas restantes por vetores unitários ortogonais aos anteriores. Reconstrua por UΣV*.",
                        "U="+tex(u),r"\Sigma="+tex(s),"V="+tex(v),u*s*v.H))
    return passos


def pseudo(a,d):
    if "B" not in d:
        return [passo("Reconhecer a matriz nula","A pseudoinversa da matriz zero é zero com dimensões invertidas.",a,d["pseudoinversa"])]
    b,c = d["B"],d["C"]
    passos = linhas(Reducao(a).reduzir().passos)
    passos.append(passo("Fatorar pelo posto","B reúne colunas de pivô da matriz original. C reúne as linhas não nulas da reduzida.",b,c,b*c))
    passos.append(passo("Inverter os produtos de Gram","B tem colunas independentes e C tem linhas independentes.",
                        c*c.H,(c*c.H).inv(),b.H*b,(b.H*b).inv()))
    passos.append(passo("Multiplicar os fatores","A ordem garante as quatro identidades de Penrose.",r"A^+=C^*(CC^*)^{-1}(B^*B)^{-1}B^*",d["pseudoinversa"]))
    return passos


def funcao(op,a,d):
    passos = semelhanca(a,d)
    j = d["J"]
    x = sp.Dummy("x")
    nome = op["nome"]
    f = x**op["entradas"][1] if nome=="potencia" else matrizes.FUNCOES_DE_MATRIZ[nome][0](x)
    bloco = sp.zeros(j.rows)
    for i in range(j.rows):
        for k in range(j.cols-i):
            if k and j[i+k-1,i+k]!=1:
                break
            derivada = sp.diff(f,x,k)
            valor = derivada.subs(x,j[i,i])/sp.factorial(k)
            bloco[i,i+k] = valor
            passos.append(passo(f"Bloco na linha {i+1}, ordem {k}","No valor principal, aplique a derivada de ordem k ao autovalor e divida por k!.",
                                tex(derivada),rf"\frac{{f^{{({k})}}({tex(j[i,i])})}}{{{k}!}}="+tex(valor)))
    passos.append(passo("Voltar à base inicial","Multiplique na ordem indicada e simplifique as entradas.",r"f(A)=P f(J) P^{-1}",d["P"],bloco,d["Pinv"],op["saida"]))
    return passos


def ortogonalizar(m):
    base = []
    normas = []
    coef = {}
    for i,v in enumerate(m.tolist()):
        original = sp.Matrix(v)
        atual = original
        for j,u in enumerate(base):
            coef[i,j] = original.dot(u)/normas[j]
            atual = atual-coef[i,j]*u
        base.append(atual)
        normas.append(atual.dot(atual))
    return normas,coef


def passos_lll(a,saida):
    # Reconstitui só as operações didáticas. A resposta vem de matrizes.lll.
    r = Reducao(a)
    k = 1
    passos = []
    def reduzir(j):
        _,coef = ortogonalizar(r.matriz)
        if abs(coef[k,j])>sp.S.Half:
            fator = sp.floor(coef[k,j]+sp.S.Half)
            r.somar(k,j,-fator)
            p = linhas(r.passos[-1:])[0]
            p["motivo"] = "Subtraia o múltiplo inteiro mais próximo do coeficiente de projeção "+str(coef[k,j])+"."
            passos.append(p)
    while k<a.rows:
        reduzir(k-1)
        normas,coef = ortogonalizar(r.matriz)
        if normas[k] >= (sp.Rational(3,4)-coef[k,k-1]**2)*normas[k-1]:
            for j in reversed(range(k-1)):
                reduzir(j)
            k += 1
        else:
            r.trocar(k,k-1)
            p = linhas(r.passos[-1:])[0]
            p["motivo"] = "Troque as linhas vizinhas porque a condição de Lovász com δ = 3/4 falhou."
            passos.append(p)
            k = max(1,k-1)
    if r.matriz!=saida:
        return []
    return passos+[passo("Ler a base reduzida","As reduções inteiras e trocas preservam o conjunto de combinações inteiras.",saida)]


def explicar(op,metodo,pedido):
    a = op["entradas"][0]
    nome = op["nome"]
    if nome=="hnf":
        return linhas(matrizes.hermite(a).passos)+[passo("Ler a forma de Hermite","Os pivôs positivos deixam restos reduzidos acima.",op["saida"])]
    if nome=="lll":
        return passos_lll(a,op["saida"])
    d = op["resultado"].partes
    if nome=="svd":
        return singulares(a,d)
    if nome=="pseudoinversa":
        return pseudo(a,d)
    if nome=="potencia" and op["entradas"][1].is_Integer:
        return simples(op,metodo,pedido)
    return funcao(op,a,d)


rotulos.update(svd="SVD",lll="LLL",hnf="HNF")
conferencias.update(svd="UΣV* = A",pseudoinversa="quatro identidades de Penrose")
for nome in ["svd","pseudoinversa","hnf","lll","potencia",*matrizes.FUNCOES_DE_MATRIZ]:
    explicadores[nome] = explicar

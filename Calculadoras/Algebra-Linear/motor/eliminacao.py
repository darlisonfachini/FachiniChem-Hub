"""Métodos de determinantes, inversas e posto."""
from itertools import permutations
import sympy as sp
from passos_linhas import Reducao, montante
from numeros import e_zero
from relato import passo, tex, termo, metodos, explicadores, rotulos, ErroDeLeitura, conferencias


def titulo(r):
    i,j = r["origem"],r["destino"] if r["tipo"]!="montante" else None
    if r["tipo"]=="troca":
        return f"Trocar as linhas {i+1} e {j+1}"
    if r["tipo"]=="multiplicar":
        return f"Dividir a linha {i+1} pelo pivô"
    if r["tipo"]=="montante":
        return f"Aplicar o pivô da linha {i+1}"
    antes,depois = r["antes"],r["depois"]
    for c in range(antes.cols):
        if antes[i,c]!=0:
            if antes[j,c]!=0 and depois[j,c]==0:
                return f"Zerar a linha {j+1} na coluna {c+1}"
            break
    return f"Somar à linha {j+1} um múltiplo da linha {i+1}"


def linhas(registros):
    motivos = {"troca":"Traga um pivô não nulo para a posição. Cada troca inverte o sinal do determinante.",
               "somar":"Adicione um múltiplo de outra linha para anular a entrada na coluna do pivô.",
               "multiplicar":"Divida pelo pivô para obter 1.",
               "montante":"Fora da linha do pivô, subtraia os produtos cruzados e divida pelo pivô anterior, inicialmente 1."}
    passos = []
    for r in registros:
        if r["tipo"]=="montante":
            formula = r"a'_{ij}=\frac{"+termo(r["pivo"])+r"a_{ij}-a_{i,"+str(r["coluna"]+1)+r"}a_{"+str(r["origem"]+1)+",j}}{"+tex(r["divisor"])+"}"
        else:
            formula = r["operacao"]
        passos.append(passo(titulo(r),motivos[r["tipo"]],r["antes"],formula,r["depois"]))
    return passos


def opcoes(n):
    lista = ["Fórmula"] if n<=2 else []
    lista += ["Gauss","Montante","Expandir linha","Expandir coluna","Zeros na linha","Zeros na coluna"]
    if n==3:
        lista.extend(["Triângulo","Sarrus"])
    if n<=4:
        lista.append("Leibniz")
    return lista


def expandir(a,metodo,k):
    por_linha = metodo.endswith("linha")
    passos = []
    if not 0 <= k < a.rows:
        raise ErroDeLeitura(f"Índice de 1 até {a.rows} para esta matriz.")
    if metodo.startswith("Zeros"):
        base = a.T if por_linha else a
        red = Reducao(base)
        pivo = red._escolher_pivo(0,k)
        if pivo is not None:
            for i in range(a.rows):
                if i!=pivo and not e_zero(base[i,k]):
                    red.somar(i,pivo,-base[i,k]/base[pivo,k])
        if por_linha:
            passos.append(passo("Transpor","Trabalhar em linhas da transposta equivale a operar nas colunas.",a,base))
        passos += linhas(red.passos)
        a = red.matriz.T if por_linha else red.matriz
        if por_linha:
            passos.append(passo("Voltar à orientação inicial","A transposição preserva o determinante.",red.matriz,a))
    termos = []
    for l in range(a.rows):
        i,j = (k,l) if por_linha else (l,k)
        menor = a.minor_submatrix(i,j)
        d = menor.det()
        termos.append(termo(a[i,j])+r"\cdot "+termo((-1)**(i+j)*d))
        passos.append(passo(f"Cofator ({i+1}, {j+1})","Retire a linha e a coluna indicadas. O sinal alterna com a soma dos índices.",
                            a,menor if menor.rows else r"\det(\varnothing)=1",
                            rf"(-1)^{{{i+1}+{j+1}}}\cdot "+termo(d)+"="+tex((-1)**(i+j)*d)))
    return passos+[passo("Expandir","Some os produtos das entradas pelos cofatores.","+".join(termos),a.det())]


def parcelas(a,metodo):
    passos = []
    termos = []
    ordem = list(permutations(range(a.rows)))
    if metodo=="Sarrus":
        ordem = [(0,1,2),(1,2,0),(2,0,1),(2,1,0),(0,2,1),(1,0,2)]
        passos.append(passo("Repetir as duas primeiras colunas","Some as diagonais descendentes e subtraia as ascendentes.",a,a.row_join(a[:,:2])))
    if metodo=="Triângulo":
        passos.append(passo("Traçar os triângulos","Use a diagonal principal e os dois triângulos cíclicos com sinal positivo. Inverta a ordem para os negativos.",a))
    for perm in ordem:
        inversoes = sum(x>y for i,x in enumerate(perm) for y in perm[i+1:])
        fatores = [a[i,j] for i,j in enumerate(perm)]
        termo_atual = ("-" if inversoes%2 else "+")+r"\cdot ".join(map(termo,fatores))
        termos.append(termo_atual)
        if metodo=="Leibniz":
            passos.append(passo("Colunas "+", ".join(str(i+1) for i in perm),
                f"A permutação tem {inversoes} inversões. Cada uma troca o sinal.",a,termo_atual,(-1)**inversoes*sp.prod(fatores)))
    return passos+[passo("Somar os termos","Calcule os produtos antes da soma com sinais.",a,"".join(termos),a.det())]


def determinante(a,metodo,k=0):
    if metodo=="Fórmula":
        if a.rows==1:
            return [passo("Ler a entrada","Na ordem 1, a entrada é o próprio determinante.",a,a[0])]
        return [passo("Subtrair as diagonais","Multiplique em cada diagonal e subtraia o segundo produto.",a,
                      termo(a[0])+r"\cdot "+termo(a[3])+"-"+termo(a[1])+r"\cdot "+termo(a[2]),a.det())]
    if metodo in ["Leibniz","Triângulo","Sarrus"]:
        return parcelas(a,metodo)
    if metodo.startswith(("Expandir","Zeros")):
        return expandir(a,metodo,k)
    if metodo=="Gauss":
        r = Reducao(a).escalonar()
        formula = rf"(-1)^{{{r.trocas}}}\cdot "+r"\cdot ".join(map(termo,r.matriz.diagonal()))
        return linhas(r.passos)+[passo("Multiplicar a diagonal","Corrija o sinal pelas trocas de linha.",r.matriz,formula,a.det())]
    m,reg,pivos,trocas = montante(a)
    formula = rf"(-1)^{{{trocas}}}\cdot "+termo(m[-1,-1]) if len(pivos)==a.rows else r"\mathrm{posto}<n"
    return linhas(reg)+[passo("Ler o último pivô","Corrija o sinal pelas trocas. Se faltar pivô, o determinante é zero.",m,formula,a.det())]


def adjunta(a):
    passos = []
    for i in range(a.rows):
        for j in range(a.cols):
            m = a.minor_submatrix(i,j)
            passos.append(passo(f"Cofator ({i+1}, {j+1})","Suprima a linha e a coluna e aplique o sinal alternado.",
                                m if m.rows else "1",rf"(-1)^{{{i+1}+{j+1}}}\cdot "+termo(m.det())+"="+tex(a.cofactor(i,j))))
    return passos+[passo("Transpor os cofatores","A adjunta é a transposta da matriz de cofatores.",a.cofactor_matrix(),a.adjugate())]


def inversa(a,metodo):
    if metodo in ("Adjunta","Fórmula"):
        return adjunta(a)+[passo("Dividir pelo determinante","Divida cada entrada pelo determinante não nulo.",
                                 r"\frac{1}{"+tex(a.det())+"}"+tex(a.adjugate()),a.inv())]
    aumentada = a.row_join(sp.eye(a.rows))
    passos = [passo("Acrescentar a identidade","As operações que levam A à identidade produzem a inversa à direita.",a,aumentada)]
    if metodo=="Montante":
        m,reg,_,_ = montante(aumentada,a.cols)
    else:
        r = Reducao(aumentada,a.cols).reduzir()
        m,reg = r.matriz,r.passos
    return passos+linhas(reg)+[passo("Isolar a inversa","Divida cada linha pelo pivô diagonal e leia a metade direita.",m,a.inv())]


def explicar(op,metodo,pedido):
    a = op["entradas"][0]
    nome = op["nome"]
    if nome=="det":
        return determinante(a,metodo,int(pedido.get("indice",1))-1)
    if nome=="inversa":
        return inversa(a,metodo)
    if nome=="adjunta":
        return adjunta(a)
    if metodo=="Montante":
        m,reg,_,_ = montante(a)
    else:
        r = Reducao(a).escalonar()
        m,reg = r.matriz,r.passos
    motivo = "Conte as linhas não nulas." if nome=="posto" else "As entradas abaixo de cada pivô são zero."
    return linhas(reg)+[passo("Ler a forma escalonada",motivo,m,op["saida"])]


metodos["det"] = lambda op:opcoes(op["entradas"][0].rows)
metodos["posto"] = lambda op:["Gauss","Montante"]
metodos["inversa"] = lambda op:(["Fórmula"] if op["entradas"][0].rows<=2 else [])+["Gauss-Jordan","Montante","Adjunta"]
rotulos["det"] = "Determinante"
conferencias["inversa"] = "A · A⁻¹ = I"
for nome in ["det","inversa","adjunta","triangular","posto"]:
    explicadores[nome] = explicar

"""Explicações das fatorações e dos espaços próprios."""
import sympy as sp
import matrizes
from passos_linhas import Reducao
from eliminacao import linhas
from relato import passo, parte, tex, explicadores, rotulos, conferencias


def listar(resultado):
    itens = resultado.partes
    if "pares" in itens:
        grupo = [parte("Polinômio característico",itens["polinomio"])]
        for i,(valor,multiplicidade,vetores) in enumerate(itens["pares"],1):
            grupo.append(parte(f"λ{i} · multiplicidade {multiplicidade}",valor))
            for j,v in enumerate(vetores,1):
                grupo.append(parte(f"Autovetor {i}.{j}",v))
        return grupo
    saida = []
    for nome,v in itens.items():
        if not isinstance(v,sp.MatrixBase):
            continue
        if nome=="P" and "L" in itens and v.is_Identity:
            continue
        saida.append(parte("P⁻¹" if nome=="Pinv" else nome,v))
    return saida


def lu(a,d):
    red = Reducao(a).escalonar()
    passos = linhas(red.passos)
    l = sp.zeros(a.rows)
    for p,s in zip(red.passos,passos):
        i,j = p["origem"],p["destino"]
        if p["tipo"]=="troca":
            l.row_swap(i,j)
            s["motivo"] += " Troque também os multiplicadores já registrados."
        else:
            l[j,i] = -p["fator"]
            s["motivo"] += " Guarde em L o oposto do fator somado."
        s["formulas"].append("L="+tex(l+sp.eye(a.rows)))
    fatores = [d["L"],d["U"]]
    if red.trocas:
        fatores.insert(0,d["P"])
    passos.append(passo("Reunir os fatores","A triangular superior é U. A diagonal de L é unitária.",*fatores))
    return passos


def cholesky(a,d):
    l = d["L"]
    passos = [passo("Verificar simetria hermitiana","Compare com a transposta conjugada. Os pivôs devem ser positivos.",a,a.H)]
    for i in range(a.rows):
        for j in range(i+1):
            soma = sum(l[i,k]*sp.conjugate(l[j,k]) for k in range(j))
            base = tex(a[i,j])+"-("+tex(soma)+")"
            conta = r"\sqrt{"+base+"}" if i==j else r"\frac{"+base+"}{"+tex(l[j,j])+"}"
            passos.append(passo(f"Calcular L({i+1}, {j+1})","Desconte os produtos anteriores de L·L*. Na diagonal tome a raiz positiva. Fora dela divida pelo pivô.",
                                a,rf"\sum_{{k<{j+1}}} l_{{{i+1}k}}\overline{{l_{{{j+1}k}}}}="+tex(soma),conta+"="+tex(l[i,j])))
    return passos+[passo("Montar L","Preencha com zero acima da diagonal.",l)]


def qr(a,d):
    q = d["Q"]
    passos = []
    for j,v in enumerate(d["vetores"]):
        atual = a[:,j]
        for k in range(j):
            u = q[:,k]
            proj = u*(u.H*a[:,j])[0]
            passos.append(passo(f"Retirar projeção {k+1} da coluna {j+1}","Subtraia a componente na direção unitária anterior.",
                                atual,r"q q^*a_j="+tex(proj),atual-proj))
            atual -= proj
        passos.append(passo(f"Normalizar a coluna {j+1}","Divida o vetor ortogonal pela norma.",v,
                            r"\sqrt{v^*v}="+tex(matrizes._norma(v)),q[:,j]))
    return passos+[passo("Formar Q e R","Use os vetores unitários como colunas de Q e projete A.",q,"R=Q^*A="+tex(d["R"]))]


def espectro(a,res):
    p = res.partes["polinomio"]
    matriz = a-matrizes.LAMBDA*sp.eye(a.rows)
    passos = [passo("Formar o polinômio característico","Anule o determinante. O fator de sinal fixa o polinômio mônico.",
                    matriz,r"(-1)^n\det(A-\lambda I)="+tex(sp.expand(p)),tex(p))]
    for valor,vezes,vetores in res.partes["pares"]:
        motivo = f"Raiz de multiplicidade {vezes}. "
        motivo += "Resolva o sistema homogêneo." if res.exata else "Raízes calculadas numericamente. Os vetores são aproximados."
        passos.append(passo("Encontrar a raiz",motivo,tex(p)+"=0",r"\lambda"+("=" if res.exata else r"\approx ")+tex(valor)))
        if res.exata:
            sistema = a-valor*sp.eye(a.rows)
            passos.append(passo("Montar o sistema homogêneo","Procure vetores não nulos no núcleo.",r"(A-\lambda I)v=0",sistema))
            passos += linhas(Reducao(sistema).reduzir().passos)
        passos.append(passo("Escolher uma base","Cada vetor satisfaz a relação de autovetor. Múltiplos não nulos também servem.",*vetores))
    return passos


def semelhanca(a,d):
    passos = espectro(a,matrizes.autovetores(a))
    p = d["P"]
    j = d.get("J",d.get("D"))
    for k in range(1,j.cols):
        if j[k-1,k]==1:
            base = a-j[k,k]*sp.eye(a.rows)
            aumentado = base.row_join(p[:,k-1])
            passos.append(passo("Prolongar a cadeia","A imagem do vetor generalizado deve ser o vetor anterior.",aumentado))
            passos += linhas(Reducao(aumentado,a.cols).reduzir().passos)
            passos.append(passo("Conferir a cadeia","Multiplique pela matriz deslocada.",p[:,k],base*p[:,k],p[:,k-1]))
    passos.append(passo("Mudar de base","Organize as cadeias nas colunas de P. A transformação na nova base é P⁻¹AP.",
                        "P="+tex(p),j,"P^{-1}="+tex(d["Pinv"])))
    return passos


def explicar(op,metodo,pedido):
    a = op["entradas"][0]
    nome = op["nome"]
    res = op["resultado"]
    if nome in ("autovalores","autovetores"):
        return espectro(a,res)
    funcao = {"lu":lu,"qr":qr,"cholesky":cholesky}.get(nome,semelhanca)
    return funcao(a,res.partes)


rotulos.update(lu="LU",qr="QR",diagonal="Diagonalização")
conferencias.update(lu="P·A = L·U",qr="Q·R = A e Q*·Q = I",cholesky="L·L* = A",
                    diagonal="P·D·P⁻¹ = A",jordan="P·J·P⁻¹ = A",autovalores="Av = λv",autovetores="Av = λv")
for nome in ["lu","qr","cholesky","autovalores","autovetores","diagonal","jordan"]:
    explicadores[nome] = explicar

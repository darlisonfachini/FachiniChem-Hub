"""Sistemas escalares e conferência por substituição."""
import re
import sympy as sp
import matrizes
import leitura
from expressao import Conta, calcular, matriz_de_textos
from eliminacao import linhas, inversa
from passos_linhas import Reducao, montante
from relato import passo, parte, tex, produto, ErroDeLeitura
from numeros import matriz_numerica, arrumar

METODOS = ["Gauss","Gauss-Jordan","Cramer","Matriz inversa","Montante","Mínimos quadrados","Rouché-Frobenius"]


def ler(p):
    if "texto" not in p:
        grade = p["grade"]
        if not any(c.strip() for l in grade for c in l):
            raise ErroDeLeitura("Preencha os coeficientes e a coluna depois do sinal de igualdade.")
        m = matriz_de_textos([[c or "0" for c in l] for l in grade])
        if any(re.fullmatch(r"x_\d+",s.name) for s in m.free_symbols):
            raise ErroDeLeitura("x_1, x_2… são as incógnitas. Use outra letra nos coeficientes.")
        return m[:,:-1],m[:,-1],list(sp.symbols("x_1:"+str(m.cols)))
    expressoes = []
    letras = set()
    for i,l in enumerate(p["texto"].strip().splitlines(),1):
        if not l.strip():
            continue
        itens = leitura.ler_expressao(re.sub(r"(?<=\d),(?=\d)",".",l))
        if len(itens)!=1 or itens[0][1] is None:
            raise ErroDeLeitura(f"Linha {i}: escreva uma equação com =.")
        lados = [calcular(t,Conta({})) for t in itens[0]]
        if any(not isinstance(x,sp.Expr) for x in lados):
            raise ErroDeLeitura("Use apenas equações escalares.")
        letras.update(*(x.free_symbols for x in lados))
        expressoes.append(lados[0]-lados[1])
    variaveis = sorted(letras,key=lambda s:(re.sub(r"_?\d+$","",s.name),int((re.findall(r"\d+$",s.name) or [0])[0])))
    if not 1<=len(variaveis)<=10 or not 1<=len(expressoes)<=10:
        raise ErroDeLeitura("Use de 1 a 10 equações e de 1 a 10 incógnitas.")
    try:
        a,b = sp.linear_eq_to_matrix(expressoes,variaveis)
    except ValueError:
        raise ErroDeLeitura("As incógnitas devem aparecer linearmente.") from None
    return a.as_immutable(),b.as_immutable(),variaveis


def resolver(p):
    a,b,v = ler(p)
    metodo = p.get("escolhas",{}).get("0",p.get("metodo","Gauss"))
    m = a.row_join(b)
    passos = [passo("Montar a matriz aumentada","Cada equação ocupa uma linha. A última coluna contém os termos independentes.",m)]
    avisos = []
    partes = []
    r = Reducao(m,a.cols).escalonar()
    posto = len(r.pivos)
    completa = Reducao(m).escalonar()
    maior = len(completa.pivos)
    condicoes = r.condicoes
    prova = "substituição em A·x = b"
    confere = None
    if metodo=="Mínimos quadrados":
        res = matrizes.minimos_quadrados(a,b)
        x = res.partes["x"]
        residuo = res.partes["residuo"]
        passos += [passo("Montar as equações normais","Multiplique ambos os lados pela transposta conjugada.",r"A^*A="+tex(a.H*a),r"A^*b="+tex(a.H*b))]
        passos += linhas(Reducao((a.H*a).row_join(a.H*b),a.cols).reduzir().passos)
        passos.append(passo("Minimizar o resíduo","A pseudoinversa seleciona a solução de menor norma. Subtraia o ajuste dos dados.",x,"b-Ax="+tex(residuo)))
        partes = [parte("Solução de mínimos quadrados",x),parte("Resíduo",residuo)]
        prova = "A* · (b − Ax) = 0"
        confere = res.confere
    elif metodo in ("Cramer","Matriz inversa") and a.rows!=a.cols:
        raise ErroDeLeitura("Este método exige o mesmo número de equações e incógnitas.")
    elif metodo in ("Cramer","Matriz inversa") and posto<a.cols:
        avisos.append("Δ = 0. Este método não se aplica. Use Gauss para classificar o sistema.")
        passos.append(passo("Verificar o determinante",avisos[0],a,r"\Delta=0"))
    else:
        if maior>posto:
            condicoes = completa.condicoes  # "sem solução" também depende das letras de b
        situacao = "sem solução" if maior>posto else "infinitas soluções" if posto<a.cols else "solução única"
        avisos.append(f"Posto de A = {posto}, posto de (A|b) = {maior} · {situacao}.")
        if metodo=="Montante":
            final,reg,pivos,_ = montante(m,a.cols)
            passos += linhas(reg)
        elif metodo=="Matriz inversa":
            passos += inversa(a,"Gauss-Jordan")
            passos.append(passo("Multiplicar por b","A inversa cancela a matriz dos coeficientes.",produto(a.inv(),b),a.inv()*b))
        elif metodo=="Cramer":
            d = arrumar(a.det())
            passos.append(passo("Calcular Δ","O determinante comum precisa ser não nulo.",a,d))
            for j in range(a.cols):
                t = a.as_mutable()
                t[:,j] = b
                passos.append(passo(f"Substituir a coluna {j+1}","Troque a coluna por b e divida o novo determinante por Δ.",t,
                                    rf"\Delta_{{{j+1}}}="+tex(t.det()),tex(v[j])+r"=\frac{"+tex(t.det())+"}{"+tex(d)+"}="+tex(t.det()/d)))
        else:
            if metodo=="Gauss-Jordan":
                r.reduzir()
            passos += linhas(r.passos)
        passos.append(passo("Comparar os postos",avisos[0],r.matriz))
        if maior==posto:
            x = sp.Matrix(v)
            livres = sorted(set(range(a.cols))-{j for _,j in r.pivos})
            if livres:
                avisos.append("Variáveis livres: "+", ".join(str(v[j]) for j in livres))
            if metodo!="Montante":
                final,pivos = r.matriz,r.pivos
            for i,j in reversed(pivos):
                resto = sum(final[i,k]*x[k] for k in range(j+1,a.cols))
                x[j] = arrumar((final[i,-1]-resto)/final[i,j])
                if metodo not in ("Cramer","Matriz inversa"):
                    passos.append(passo("Isolar "+str(v[j]),"Substitua os valores já obtidos e divida pelo pivô.",
                        final.row(i),tex(v[j])+r"=\frac{"+tex(final[i,-1]-resto)+"}{"+tex(final[i,j])+"}="+tex(x[j])))
            res = matrizes.Resultado({"x":x},condicoes=r.condicoes)
            matrizes.conferir(res,lambda z:[(matrizes._de_volta(a,x)(z),matriz_numerica(b,z))],m.free_symbols)
            confere = res.confere
            partes.append(parte("Solução geral" if livres else "Solução",x))
            passos.append(passo("Substituir na equação original","O produto deve reproduzir b.",produto(a,x),a*x,b,x))
    return dict(entendi=tex(a)+tex(sp.Matrix(v))+"="+tex(b),partes=partes,avisos=avisos,
                condicoes=[tex(c)+r"\ne 0" for c in condicoes],confere=confere,prova=prova,exata=True,
                grupos=[dict(nome="Sistemas lineares",metodo=metodo,opcoes=METODOS,passos=passos)])

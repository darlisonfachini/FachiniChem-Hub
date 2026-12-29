"""Lê as tabelas S1 a S12 do material suplementar de Babij e col. (2016) e grava um CSV.

Uso: python3 dados/extrair_babij.py CAMINHO_DO_PDF SAIDA.csv
O PDF não faz parte do repositório.
"""
import csv, re, sys
import pdfplumber

SOLVENTES = ["cdcl3", "acetona", "dmso", "cd3cn", "cd3od", "d2o"]


def linhas(pagina):
    """Agrupa as palavras em linhas de texto; os índices ficam na linha a que pertencem."""
    palavras = pagina.extract_words(x_tolerance=1.5, extra_attrs=["size", "fontname"])
    grandes = [p for p in palavras if p["size"] > 7]
    pequenas = [p for p in palavras if p["size"] <= 7]
    grupos = {}
    for p in grandes:
        chave = next((k for k in grupos if abs(k - p["top"]) < 3), p["top"])
        grupos.setdefault(chave, []).append(p)
    for p in pequenas:
        # O índice desce cerca de 3 pontos; o sobrescrito sobe 2.
        perto = [k for k in grupos if -3 < p["top"] - k < 6]
        if perto:
            grupos[min(perto, key=lambda k: abs(p["top"] - 3 - k))].append(p)
    return [sorted(g, key=lambda p: p["x0"]) for _, g in sorted(grupos.items())]


def marcar(palavra):
    return f"*{palavra['text']}*" if "Italic" in palavra["fontname"] else palavra["text"]


def celulas(linha):
    """Junta palavras vizinhas em células: [(texto, centro)]."""
    grupos = []
    for p in linha:
        if grupos and p["x0"] - grupos[-1][-1]["x1"] < 7:
            grupos[-1].append(p)
        else:
            grupos.append([p])
    saida = []
    for g in grupos:
        texto = marcar(g[0])
        for a, b in zip(g, g[1:]):
            texto += ("" if b["x0"] - a["x1"] < 1.2 else " ") + marcar(b)
        # O itálico diz qual grupo dá o sinal: *CH2*CH3 é o CH2.
        texto = texto.replace("**", "")
        saida.append((texto, (g[0]["x0"] + g[-1]["x1"]) / 2))
    return saida


def extrair(caminho):
    tabela, cabecalho, registros = 0, None, []
    for pagina in pdfplumber.open(caminho).pages:
        for linha in linhas(pagina):
            cs = celulas(linha)
            texto = " ".join(c for c, _ in cs)
            titulo = re.search(r"Table S(\d+)\.", texto)
            if titulo:
                tabela, cabecalho = int(titulo[1]), None
                continue
            if tabela and texto.lower().startswith("shift"):
                cabecalho = [(c.lower(), x) for c, x in cs]
                continue
            if not cabecalho:
                continue
            campos = {}
            for c, x in cs:
                i = min(range(len(cabecalho)), key=lambda i: abs(cabecalho[i][1] - x))
                campos[i] = (campos[i] + " " + c) if i in campos else c
            largura = 4 if tabela % 2 else 3
            for inicio in range(0, len(cabecalho), largura):
                bloco = [campos.get(inicio + k, "") for k in range(largura)]
                bloco[1] = re.sub(r"\*|(?<=\*) (?=-)", "", bloco[1]).replace(" -", "-")
                if any(bloco) and not texto.startswith("SI "):
                    registros.append([tabela, "h" if tabela % 2 else "c", SOLVENTES[(tabela - 1) // 2], *bloco, *([""] if largura == 3 else [])])
    return remendar(registros)


def remendar(registros):
    """O grupo do p-xileno em CD3CN ocupa duas linhas na tabela S8: "CH" acima e "(2,3,5,6)" abaixo."""
    completos = [r for r in registros if re.fullmatch(r"\d+\.\d+(-\d+\.\d+)?", r[3])]
    soltos = [r for r in registros if r not in completos and r[5] and not r[3] and not r[4]]
    vazio = [r for r in completos if not r[5]]
    if [s[5] for s in soltos] != ["CH", "(2,3,5,6)"] or len(vazio) != 1:
        raise ValueError(f"tabela diferente do esperado: {soltos} {vazio}")
    vazio[0][5] = "CH (2,3,5,6)"
    return completos


if __name__ == "__main__":
    r = extrair(sys.argv[1])
    with open(sys.argv[2], "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["tabela", "nucleo", "solvente", "delta", "composto", "grupo", "mult"])
        w.writerows(r)
    print(len(r), "sinais")

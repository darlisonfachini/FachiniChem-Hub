"""Junta as extrações, confere e grava dados/tabela.js.

Uso: python3 dados/montar.py [--sem FONTE ...]
"""
import argparse, csv, json, re, unicodedata
from pathlib import Path

AQUI = Path(__file__).parent
LIMITE = {"h": 0.03, "c": 0.3}  # ppm; diferença entre fontes que precisa ser conferida
OUTROS_NOMES = {"ethyl benzene": "ethylbenzene"}
BAIXO = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")

# Grupos escritos no artigo com uma parte em itálico: a parte que dá o sinal vem primeiro.
PARTES = {
    "OC*HA*HB": "OCH₂, H A", "OCHA*HB*": "OCH₂, H B",
    "Hc, HD, HE": "3 H do anel", "HF": "1 H do anel", "ArH": "CH aromático", "Ar-CH3": "CH₃ aromático",
}
# Observações do Hub sobre valores publicados que destoam. O valor não é alterado.
NOTAS = {
    ("methyl ethyl ketone", "d2o", "h", "3.18"):
        "Destoa dos outros solventes, em que este CH₂ fica perto de 2,46. Está assim no artigo.",
    ("methyl ethyl ketone", "d2o", "h", "1.26"):
        "Destoa dos outros solventes, em que este CH₃ fica entre 0,91 e 1,06. Está assim no artigo.",
    ("diethyl ether", "dmso", "c", "62.05"):
        "Destoa dos outros solventes, em que este CH₂ fica perto de 66. Está assim no artigo.",
    ("limonene", "tolueno", "c", "19.86"):
        "Destoa dos outros solventes, em que este CH₃ fica perto de 23,6. Está assim no artigo.",
    ("benzoic acid", "tolueno", "c", "137.48"):
        "Destoa dos outros solventes, em que este CH fica perto de 134, e coincide com um sinal do tolueno-d₈. Está assim no artigo.",
    ("acetone", "tfe", "c", "32.35"): "No artigo, os valores de CO e CH₃ estão trocados neste solvente.",
    ("acetone", "tfe", "c", "214.98"): "No artigo, os valores de CO e CH₃ estão trocados neste solvente.",
}
# Em ¹³C, a escala de Cseri em D₂O (referência TSP) fica 2,2 ppm acima da de Babij e Fulmer: nos dois compostos
# medidos pelos dois, os sete sinais comuns diferem de 2,20 a 2,31. Os valores ficam como publicados e levam este aviso.
ESCALA = {("cseri2023", "d2o", "c"): 2.2}
NOTAS_DO_COMPOSTO = {
    "cyrene": "Em D₂O, os valores são do diol geminal que ele forma com a água. Em CD₃OD, ele também forma o hemicetal.",
    "cyclohexanone": "Em CD₃OD, forma também o dimetil cetal.",
    "DBN": "Em D₂O, reage com a água e forma a 1-(3-aminopropil)pirrolidin-2-ona.",
    "DBU": "Em D₂O, reage com a água e forma a 1-(3-aminopropil)azepan-2-ona.",
    "Priamine 1071": "Reage com a acetona-d₆ e forma iminas: os valores em acetona são da imina.",
    "bmim OAc": "O H2 do anel troca com o solvente e pode não aparecer. No artigo, os rótulos do CH₃ do acetato e do CH₂ (2) do butil estão trocados em ¹H; aqui a multiplicidade decide.",
    "emim OAc": "O H2 do anel troca com o solvente e pode não aparecer.",
    "dimethyl isosorbide": "Em acetona, CD₃CN, CDCl₃ e DMSO falta um OCH₃ em ¹H: no artigo, a linha dele repete os valores de outro H.",
    "TPGS-750": "Dois valores de ¹H com erro de impressão no artigo ficaram de fora: OCH₂ da cadeia em acetona e um CH₃ aromático em DMSO.",
    "pyrrolidine": "Reage com a acetona-d₆.",
}
# Carbonos chamados de CO no artigo que têm H.
CO_COM_H = {"formic acid"}


def ler(nome):
    with open(AQUI / nome, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def rotulo(grupo):
    if grupo in PARTES:
        return PARTES[grupo]
    limpo = grupo.replace("*", "")
    posicao = re.search(r"\s*(\([\d,]+\))$", limpo)
    base = limpo[: posicao.start()] if posicao else limpo
    texto = base.translate(BAIXO) + (f" {posicao[1]}" if posicao else "")
    if "*" not in grupo:
        return texto
    # Qual CHn tem uma letra em itálico?
    marca = grupo.index("*") - grupo[: grupo.index("*")].count("*")
    for m in re.finditer(r"CH?\d?", limpo):
        if m.start() <= marca < m.end():
            return f"{m[0].translate(BAIXO)} de {texto}"
    raise ValueError(f"grupo sem parte: {grupo}")


def sinal(linha, chave):
    pontas = sorted(float(x) for x in re.findall(r"(?:^-)?\d+\.?\d*", linha["delta"]))
    grupo = linha["grupo"] if "marca" in linha else rotulo(linha["grupo"])  # Cseri e Fulmer já vêm com o texto final
    s = {"grupo": grupo, "de": pontas[0], "ate": pontas[-1]}
    if linha.get("marca"):
        s[linha["marca"]] = True
    if linha["nucleo"] == "h":
        mult, *js = [p.strip() for p in linha["mult"].split(",")]
        s["mult"] = mult
        if js:
            s["j"] = [float(j) for j in js]
        if linha["grupo"] in ("OH", "NH"):
            s["labil"] = True
    elif "marca" not in linha and re.match(r"(CO|CN|C)( \(|$)", linha["grupo"]) and chave not in CO_COM_H:
        s["semH"] = True
    nota = NOTAS.get((chave, linha["solvente"], linha["nucleo"], linha["delta"]))
    if nota:
        s["nota"] = nota
    return s


def juntar_iguais(sinais):
    """Dois grupos publicados na mesma faixa são um sinal só no espectro."""
    saida = []
    for s in sorted(sinais, key=lambda s: -(s["de"] + s["ate"])):
        igual = next((o for o in saida if (o["de"], o["ate"], o.get("mult")) == (s["de"], s["ate"], s.get("mult"))), None)
        if igual:
            if s["grupo"] not in igual["grupo"]:
                igual["grupo"] += " e " + s["grupo"]
            for marca in ("labil", "semH"):  # só vale se valer para todos
                if marca not in s:
                    igual.pop(marca, None)
        else:
            saida.append(s)
    return saida


def montar(sem=()):
    fontes = {k: v for k, v in json.loads((AQUI / "fontes.json").read_text(encoding="utf-8")).items() if k not in sem}
    ordem = sorted(fontes, key=lambda f: fontes[f]["prioridade"])
    meta = {m["chave"]: m for m in ler("compostos.csv")}
    dados, diferencas = {}, []
    for fonte in ordem:
        if not (AQUI / f"extracoes/{fonte}.csv").exists():
            continue
        brutos = {}
        for linha in ler(f"extracoes/{fonte}.csv"):
            chave = OUTROS_NOMES.get(linha["composto"], linha["composto"])
            if chave not in meta:
                raise ValueError(f"composto sem cadastro: {chave}")
            brutos.setdefault((chave, linha["solvente"], linha["nucleo"]), []).append(sinal(linha, chave))
        for lugar, sinais in brutos.items():
            novos = {"sinais": juntar_iguais(sinais), "fonte": fonte}
            desvio = ESCALA.get((fonte, *lugar[1:]))
            if desvio:
                novos["escala"] = desvio
            if lugar in dados and "escala" in dados[lugar] and not desvio:
                dados[lugar], novos = novos, dados[lugar]  # vale a fonte que está na escala comum
            if lugar in dados and dados[lugar] is not novos:
                diferencas += comparar(lugar, dados[lugar], novos)
            else:
                dados[lugar] = novos
    compostos = []
    for chave, m in meta.items():
        por_solvente = {}
        for (c, solvente, nucleo), d in dados.items():
            if c == chave:
                por_solvente.setdefault(solvente, {})[nucleo] = d
        if por_solvente:
            compostos.append({
                "id": re.sub(r"[^a-z0-9]+", "-", chave.lower()).strip("-"), "nome": m["nome"],
                "sinonimos": m["sinonimos"].split(";"), "cas": m["cas"], "formula": m["formula"], "sinais": por_solvente,
            })
            if chave in NOTAS_DO_COMPOSTO:
                compostos[-1]["nota"] = NOTAS_DO_COMPOSTO[chave]
    compostos.sort(key=lambda c: unicodedata.normalize("NFD", c["nome"]).encode("ascii", "ignore").lower())
    solventes = {}
    for s in ler("solventes.csv"):
        conhecida = s["fonte"] in fontes
        pares = lambda d, m: [{"d": float(x), "mult": y} for x, y in zip(s[d].split("|"), s[m].split("|")) if x]
        solventes[s["id"]] = {
            "nome": s["nome"], "sinonimos": s["sinonimos"].split("|"),
            "h": pares("h", "mult_h") if conhecida else [], "c": pares("c", "mult_c") if conhecida else [],
            "agua": float(s["agua"]) if conhecida and s["agua"] else None, "fonte": s["fonte"] if conhecida else None,
        }
    return {"fontes": fontes, "solventes": solventes, "compostos": compostos}, diferencas


def comparar(lugar, aceito, outro):
    limite = LIMITE[lugar[2]]
    fonte, desvio = outro["fonte"], outro.get("escala", 0) - aceito.get("escala", 0)
    fora = []
    for s in outro["sinais"]:
        perto = min(max(o["de"] - s["ate"] + desvio, s["de"] - desvio - o["ate"], 0) for o in aceito["sinais"])
        if perto > limite and not s.get("labil"):
            fora.append(f"{' / '.join(lugar)}: {fonte} tem {s['grupo']} em {s['de']}, a {perto:.2f} ppm de {aceito['fonte']}")
    return fora


def gravar(tabela):
    linha = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    texto = "// Gerado por dados/montar.py. Fontes e licenças em dados/FONTES.md.\nconst TABELA = {\n"
    texto += f'"fontes":{linha(tabela["fontes"])},\n"solventes":{linha(tabela["solventes"])},\n"compostos":[\n'
    texto += ",\n".join(linha(c) for c in tabela["compostos"]) + "\n]};\n"
    (AQUI / "tabela.js").write_text(texto, encoding="utf-8")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--sem", nargs="*", default=[], help="fontes que ficam de fora")
    tabela, diferencas = montar(p.parse_args().sem)
    gravar(tabela)
    for s, v in tabela["solventes"].items():
        n = [sum(1 for c in tabela["compostos"] if nuc in c["sinais"].get(s, {})) for nuc in "hc"]
        print(f"{v['nome']}: {n[0]} compostos em 1H, {n[1]} em 13C")
    print(len(tabela["compostos"]), "compostos;", len(diferencas), "diferenças entre fontes")
    print("\n".join(diferencas))

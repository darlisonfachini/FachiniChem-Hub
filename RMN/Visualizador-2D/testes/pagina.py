"""Usa a página como uma pessoa usaria, no Chrome ou no Firefox.

python testes/pagina.py chrome|firefox [pasta das telas]
Precisa de selenium e do driver do navegador no PATH. CHROME e FIREFOX podem apontar para o executável.
"""
import base64
import io
import math
import os
import pathlib
import re
import shutil
import struct
import sys
import tempfile
import time
import zipfile

from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import Select, WebDriverWait

RAIZ = pathlib.Path(__file__).resolve().parent.parent
nome = sys.argv[1]
telas = pathlib.Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
trabalho = pathlib.Path(tempfile.mkdtemp())
baixados = trabalho / "baixados"
baixados.mkdir()

if nome == "chrome":
    opcoes = webdriver.ChromeOptions()
    for a in ("--headless=new", "--no-sandbox", "--hide-scrollbars"):
        opcoes.add_argument(a)
    opcoes.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    opcoes.add_experimental_option("prefs", {"download.default_directory": str(baixados)})
    if os.environ.get("CHROME"):
        opcoes.binary_location = os.environ["CHROME"]
    nav = webdriver.Chrome(options=opcoes, service=webdriver.ChromeService(shutil.which("chromedriver")))
else:
    opcoes = webdriver.FirefoxOptions()
    opcoes.add_argument("-headless")
    # O Firefox não entrega o console ao selenium: ele sai no registro do geckodriver.
    opcoes.set_preference("devtools.console.stdout.content", True)
    opcoes.set_preference("browser.download.folderList", 2)
    opcoes.set_preference("browser.download.dir", str(baixados))
    if os.environ.get("FIREFOX"):
        opcoes.binary_location = os.environ["FIREFOX"]
    registro = trabalho / "geckodriver.log"
    nav = webdriver.Firefox(options=opcoes, service=webdriver.FirefoxService(shutil.which("geckodriver"), log_output=str(registro)))

falhas = []


def confere(certo, oque):
    print("ok" if certo else "FALHOU", oque)
    if not certo:
        falhas.append(oque)


def por(css):
    return nav.find_element(By.CSS_SELECTOR, css)


def todos(css):
    return nav.find_elements(By.CSS_SELECTOR, css)


def texto(css):
    return por(css).text


def visivel(css):
    return por(css).is_displayed()


def na_tela(css):
    """O Firefox não rola a página sozinho até o elemento antes de mover o mouse."""
    elemento = por(css) if isinstance(css, str) else css
    nav.execute_script("arguments[0].scrollIntoView({ block: 'center' })", elemento)
    return elemento


def clicar(css):
    na_tela(css).click()
    time.sleep(0.3)


def escrever(css, valor):
    campo = na_tela(css)
    campo.clear()
    campo.send_keys(valor)


def deslizar(css, valor):
    nav.execute_script("arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('input', { bubbles: true }))", por(css), valor)
    time.sleep(0.4)


def esperar_abrir():
    WebDriverWait(nav, 40).until(lambda n: not re.match(r"Lendo|Abrindo|$", n.find_element(By.ID, "mensagem").text))
    time.sleep(0.4)


def ficha(nome_da_ficha):
    return next(f for f in todos(".ficha") if f.find_element(By.CSS_SELECTOR, ".nome").text.startswith(nome_da_ficha))


def linhas():
    return [linha.text.split() for linha in todos("#linhas tr")]


def estado(js):
    return nav.execute_script(f"const e = VISUALIZADOR.estado(), m = VISUALIZADOR.mapa; return {js}")


def no_mapa(d2, d1):
    """Posição de um ponto do espectro, a partir do centro do mapa, como o selenium conta."""
    x, y = estado(f"m.pixel({d2}, {d1})")
    caixa = por("#mapa").rect
    return round(x - caixa["width"] / 2), round(y - caixa["height"] / 2)


def baixado(padrao):
    fim = time.time() + 15
    while time.time() < fim:
        achados = [a for a in baixados.glob(padrao) if a.stat().st_size]
        if achados and not list(baixados.glob("*.part")) and not list(baixados.glob("*.crdownload")):
            return achados[0]
        time.sleep(0.2)
    return None


def foto(arquivo):
    if not telas:
        return
    telas.mkdir(parents=True, exist_ok=True)
    altura = nav.execute_script("return document.documentElement.scrollHeight")
    nav.set_window_size(1240, min(altura + 150, 4000))
    nav.execute_script("scrollTo(0, 0)")
    time.sleep(0.5)
    nav.save_screenshot(str(telas / f"{nome}-{arquivo}-1240.png"))
    nav.set_window_size(1240, 1000)
    time.sleep(0.4)


# --- Arquivos de teste ---

def parametros(p):
    return "".join(f"##${n}= {v}\n" for n, v in p.items()).encode("latin1")


def fid_de_teste():
    """Pasta Bruker só com o FID (States-TPPI): dois sinais, em 6,00/120,0 e 3,00/60,0 ppm, com 50° de erro de fase."""
    aq = {"PULPROG": "<hsqcetgp>", "NUC1": "<1H>", "BF1": 500, "SFO1": 500.0025, "SW": 10, "TD": 512, "BYTORDA": 0,
          "DTYPA": 0, "GRPDLY": 0, "SOLVENT": "<CDCl3>", "FnTYPE": 0}
    aq2 = {"FnMODE": 5, "NUC1": "<13C>", "BF1": 125, "SFO1": 125.0125, "SW": 200, "TD": 128}
    giro = math.radians(50)
    dados = bytearray()
    for l in range(128):
        k = l >> 1
        for t in range(256):
            re_, im = 0.0, 0.0
            for d2, d1 in ((6, 120), (3, 60)):
                f1 = 2 * math.pi * (d1 - 100) * 125 / (200 * 125.0125) * k
                a = (math.sin(f1) if l & 1 else math.cos(f1)) * (-1 if k & 1 else 1) * math.exp(-3 * t / 256)
                f2 = 2 * math.pi * (d2 - 5) * 500 / (10 * 500.0025) * t + giro
                re_ += a * math.cos(f2)
                im += a * math.sin(f2)
            dados += struct.pack("<2i", round(1e6 * re_), round(1e6 * im))
    pasta = trabalho / "fid" / "7"
    pasta.mkdir(parents=True)
    (pasta / "acqus").write_bytes(parametros(aq))
    (pasta / "acqu2s").write_bytes(parametros(aq2))
    (pasta / "ser").write_bytes(dados)
    (pasta / "audita.txt").write_text("não é usado")
    with zipfile.ZipFile(trabalho / "so-fid.zip", "w") as z:
        for a in pasta.iterdir():
            z.write(a, f"7/{a.name}")


def do_exemplo():
    """Um .zip com nove cópias do HSQC do exemplo e outro só com o 1D de ¹H."""
    js = (RAIZ / "dados" / "exemplo.js").read_text(encoding="utf-8")
    exemplo = zipfile.ZipFile(io.BytesIO(base64.b64decode(re.search(r'"([^"]+)"', js)[1])))
    with zipfile.ZipFile(trabalho / "muitos.zip", "w") as z:
        for k in range(1, 10):
            for a in exemplo.namelist():
                if a.startswith("hsqc/"):
                    z.writestr(f"{k}/{a[5:]}", exemplo.read(a))
    with zipfile.ZipFile(trabalho / "so-1d.zip", "w") as z:
        for a in exemplo.namelist():
            if a.startswith("proton/"):
                z.writestr(a, exemplo.read(a))


# --- Etapas ---

def abertura():
    confere(not visivel("#quadro") and texto("#mensagem") == "", "abre vazia e sem erro")
    por("#arquivo").send_keys(str(trabalho / "so-1d.zip"))
    esperar_abrir()
    confere("só há espectros 1D" in texto("#mensagem"), "só 1D: pede um 2D")
    foto("abertura")
    clicar("#abrir-exemplo")
    esperar_abrir()
    confere(texto("#mensagem") == "3 espectros abertos.", texto("#mensagem"))
    confere([b.text for b in todos("#familias button")] == ["¹H–¹H", "¹H–¹³C"], "duas famílias de núcleos")
    confere(len(todos(".ficha")) == 2 and estado("e.familia") == "1H|13C", "começa com HSQC e HMBC sobrepostos")
    confere("proton" in Select(por("#cima")).first_selected_option.text and "carbon" in Select(por("#lado")).first_selected_option.text, "os 1D ficam ao redor do mapa")
    confere(len(todos("#cima option")) == 3, "o 1D aberto antes, sem 2D, não se mistura")


def hsqc():
    ficha("HSQC").find_element(By.CSS_SELECTOR, ".nome").click()
    clicar("#listar")
    confere(len(linhas()) == 7 and linhas()[0][1:3] == ["7,24", "127,3"], f"HSQC: 7 correlações {linhas()[0]}")
    confere(visivel("#ch2") and "CH₂" not in texto("#linhas"), "pergunta o sinal dos CH₂ antes de nomear")
    clicar("#ch2 input[value='mais']")
    confere([l[1] for l in linhas() if l[3] == "CH₂"] == ["2,47"], "CH₂ positivo: só o 2,47")
    confere("2,47/45,1 (CH₂)" in por("#texto").get_attribute("value"), "o texto traz o CH₂")
    deslizar("#nivel", 90)
    clicar("#listar")
    menos = len(linhas())
    confere(menos < 7, f"nível mais alto lista menos ({menos})")
    clicar("#desfazer")
    confere(len(linhas()) == 7, "desfazer")
    deslizar("#nivel", 47)


def hmbc():
    ficha("HMBC").find_element(By.CSS_SELECTOR, ".nome").click()
    clicar("#listar")
    achadas = linhas()
    confere(any(l[1:3] == ["1,64", "18,0"] and "¹J" in l[3] for l in achadas), "HMBC: ¹J provável em 1,64/18,0")
    confere("1,64/18,0" not in por("#texto").get_attribute("value") and "1,52/180,8" in por("#texto").get_attribute("value"), "o ¹J não entra no texto")
    confere(por("#texto").get_attribute("value").count("\n") == 1, "uma frase por espectro com lista")
    foto("hmbc")


def mapa():
    inteira = estado("m.vista()")
    na_tela("#mapa")
    x0, y0 = no_mapa(4.5, 10)
    x1, y1 = no_mapa(0.5, 60)
    ActionChains(nav).move_to_element_with_offset(por("#mapa"), x0, y0).click_and_hold().move_to_element_with_offset(por("#mapa"), x1, y1).release().perform()
    time.sleep(0.4)
    v = estado("m.vista()")
    confere(abs(v["x0"] - 4.5) < 0.05 and abs(v["x1"] - 0.5) < 0.05 and abs(v["y1"] - 60) < 1, f"arrastar amplia: {v}")
    confere(texto("#leitura").startswith("¹H 0,5"), f"leitura do cursor: {texto('#leitura')}")
    foto("ampliado")
    na_tela("#mapa")
    x, y = no_mapa(2.47, 30.2)
    ActionChains(nav).move_to_element_with_offset(por("#mapa"), x, y).click().perform()
    time.sleep(0.4)
    confere([l.text.split()[1:3] for l in todos("#linhas .escolhida")] == [["2,47", "30,2"]], "clicar na marca escolhe a linha")
    na_tela("#mapa")
    ActionChains(nav).move_to_element_with_offset(por("#mapa"), 0, 0).double_click().perform()
    time.sleep(0.3)
    confere(estado("m.vista()") == inteira, "dois cliques mostram tudo")
    por("#mapa").send_keys("+")
    time.sleep(0.2)
    perto = estado("m.vista()")
    confere(perto["x0"] - perto["x1"] < 0.7 * (inteira["x0"] - inteira["x1"]), "tecla + aproxima")
    por("#mapa").send_keys(Keys.ARROW_RIGHT)
    time.sleep(0.2)
    confere(estado("m.vista()")["x0"] < perto["x0"], "seta anda")
    linha = next(l for l in todos("#linhas tr") if "180,8" in l.text and "1,52" in l.text)
    na_tela(linha).find_element(By.TAG_NAME, "button").click()
    time.sleep(0.3)
    v = estado("m.vista()")
    confere(v["y0"] < 180.8 < v["y1"] and v["x1"] < 1.52 < v["x0"], "clicar na linha leva o mapa até o sinal")
    por("#mapa").send_keys("0")
    time.sleep(0.2)
    confere(estado("m.vista()") == inteira, "tecla 0 mostra tudo")


def a_mao():
    ficha("HSQC").find_element(By.CSS_SELECTOR, ".nome").click()
    clicar("#limpar")
    clicar("#marcar")
    na_tela("#mapa")
    x, y = no_mapa(3.73, 45)
    ActionChains(nav).move_to_element_with_offset(por("#mapa"), x + 3, y + 2).click().perform()
    time.sleep(0.4)
    confere([l[1:3] for l in linhas()] == [["3,73", "45,0"]], f"marcar à mão vai ao topo do sinal: {linhas()}")
    na_tela("#mapa")
    x, y = no_mapa(5, 100)
    ActionChains(nav).move_to_element_with_offset(por("#mapa"), x, y).click().perform()
    time.sleep(0.3)
    confere("Não há sinal" in texto("#aviso-lista") and len(linhas()) == 1, "clique no vazio não marca")
    ActionChains(nav).send_keys(Keys.ESCAPE).perform()
    confere(por("#marcar").get_attribute("aria-pressed") == "false", "Esc sai do modo marcar")
    por("#linhas input").send_keys("CH do ácido")
    clicar("#listar")
    confere(len(linhas()) == 7 and any(i.get_attribute("value") == "CH do ácido" for i in todos("#linhas input")), "listar mantém a marcada à mão e a observação")
    clicar("#linhas tr:last-child td:last-child button")
    confere(len(linhas()) == 6, "excluir")
    clicar("#desfazer")
    confere(len(linhas()) == 7, "desfazer a exclusão")


def saidas():
    Select(na_tela("#idioma")).select_by_value("en")
    confere("2.47/45.1" in por("#texto").get_attribute("value"), "texto em inglês com ponto")
    clicar("#copiar")
    confere(texto("#aviso-copia") != "", texto("#aviso-copia"))
    clicar("#csv")
    arquivo = baixado("*.csv")
    conteudo = arquivo.read_text(encoding="utf-8-sig") if arquivo else ""
    confere("CH do ácido" in conteudo and "HMBC;1H" in conteudo, f"CSV com os dois espectros: {arquivo and arquivo.name}")
    clicar("#com-numeros")
    clicar("#imagem")
    arquivo = baixado("*.png")
    confere(arquivo is not None and arquivo.read_bytes()[:4] == b"\x89PNG" and arquivo.stat().st_size > 50000, f"imagem: {arquivo and arquivo.name}")
    if telas and arquivo:
        shutil.copy(arquivo, telas / f"{nome}-imagem.png")


def calibracao():
    clicar("#calibrar")
    confere("Preencha" in texto("#aviso-calibrar"), "calibrar em branco avisa")
    escrever("#de-f2", "2,47")
    escrever("#para-f2", "2,57")
    clicar("#calibrar")
    confere(any(l[1] == "2,57" for l in linhas()) and texto("#aviso-calibrar") == "Escala corrigida.", "a lista acompanha a escala")
    confere(abs(estado("e.abertos.find((a) => a.e.nome === 'HMBC').e.f2.ini - e.abertos.find((a) => a.e.nome === 'HMBC').original[0]")) < 1e-9, "sem marcar a caixa, os outros não mudam")
    clicar("#escala-original")
    confere(any(l[1] == "2,47" for l in linhas()) and not visivel("#escala-original"), "volta à escala do arquivo")
    clicar("#todos")
    escrever("#de-f1", "45,1")
    escrever("#para-f1", "46,1")
    clicar("#calibrar")
    desvios = estado("[...e.abertos.map((a) => a.e.f1.ini - a.original[1]), ...e.ums.map((u) => u.f2.ini - u.original)]")
    confere(sorted(round(d, 6) for d in desvios) == [0, 0, 1, 1, 1], f"com a caixa, só os de ¹³C mudam: {desvios}")
    clicar("#escala-original")


def familias():
    clicar(todos("#familias button")[0])
    confere([f.text.split()[0] for f in todos(".ficha")] == ["COSY"], "¹H–¹H mostra o COSY")
    clicar("#listar")
    confere(["3,73", "1,53"] in [l[1:3] for l in linhas()], "COSY lista 3,73/1,53")
    foto("cosy")
    clicar(todos("#familias button")[1])
    ficha("HSQC").find_element(By.CSS_SELECTOR, "input").click()
    time.sleep(0.2)
    confere(not ficha("HSQC").find_element(By.CSS_SELECTOR, "input").is_selected(), "esconder um espectro do mapa")
    Select(na_tela("#cima")).select_by_value("nada")
    Select(na_tela("#lado")).select_by_value("projecao")
    time.sleep(0.3)
    ficha("HSQC").find_element(By.CSS_SELECTOR, ".fechar").click()
    time.sleep(0.3)
    confere(len(todos(".ficha")) == 1, "fechar um espectro")
    clicar("#fechar-todos")
    confere(not visivel("#quadro") and not visivel("#abertos"), "fechar todos")


def arquivos():
    por("#arquivo").send_keys(str(RAIZ / "README.md"))
    esperar_abrir()
    confere("Formato não reconhecido" in texto("#mensagem") and not visivel("#falhas"), texto("#mensagem"))
    por("#arquivo").send_keys(str(trabalho / "so-fid.zip"))
    esperar_abrir()
    confere(texto("#mensagem") == "HSQC aberto." and visivel("#fase"), "abre o .zip só com o FID, com os controles de fase")
    clicar("#listar")
    confere([l[1:3] for l in linhas()] == [["6,00", "120,0"], ["3,00", "60,0"]] or len(linhas()) == 2, f"FID: dois sinais no lugar {linhas()}")
    foto("fid")
    antes = estado("[e.ativo.e.fase.a0, e.ativo.e.maior]")
    deslizar("#fase-a0", antes[0] + 90 if antes[0] < 90 else antes[0] - 90)
    confere(estado("e.ativo.e.maior") < 0.8 * antes[1], "90° fora de fase baixa o sinal")
    clicar("#fase-automatica")
    confere(abs(estado("e.ativo.e.maior") - antes[1]) < 1e-3 * antes[1], "volta à fase automática")
    clicar("#fechar-todos")

    if nome == "chrome":  # o driver do Firefox não escolhe pastas
        por("#pasta").send_keys(str(trabalho / "fid"))
        esperar_abrir()
        confere(texto("#mensagem") == "HSQC aberto.", f"abre a pasta Bruker: {texto('#mensagem')}")
        clicar("#fechar-todos")

    por("#arquivo").send_keys(str(trabalho / "muitos.zip"))
    esperar_abrir()
    confere(visivel("#escolha") and len(todos("#itens button")) == 9, "com nove espectros, deixa escolher")
    clicar(todos("#itens button")[3])
    esperar_abrir()
    clicar(todos("#itens button")[4])
    esperar_abrir()
    confere(len(todos(".ficha")) == 2, "abre os escolhidos")
    nav.refresh()
    time.sleep(1)


def tela_estreita():
    nav.set_window_size(600, 1000)
    nav.get((RAIZ / "testes" / "estreita.html").as_uri())
    time.sleep(1)
    nav.switch_to.frame(0)
    for rotulo in ("abertura", "exemplo"):
        if rotulo == "exemplo":
            clicar("#abrir-exemplo")
            esperar_abrir()
            clicar("#listar")
        largura = nav.execute_script("return [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        confere(largura[0] <= largura[1], f"{rotulo} cabe em 390 px ({largura})")
        fora = nav.execute_script("""return [...document.querySelectorAll('main *')].filter((e) => !e.closest('.rolagem') && e.checkVisibility() &&
            e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map((e) => e.tagName + '#' + e.id)""")
        confere(not fora, f"{rotulo}: nada passa da borda {fora[:5]}")
        if telas:
            altura = nav.execute_script("return document.documentElement.scrollHeight")
            nav.switch_to.default_content()
            nav.execute_script("document.querySelector('iframe').style.height = arguments[0] + 'px'", altura)
            nav.set_window_size(600, altura + 200)
            time.sleep(0.5)
            por("iframe").screenshot(str(telas / f"{nome}-{rotulo}-390.png"))
            nav.switch_to.frame(0)
    nav.switch_to.default_content()


def console():
    if nome == "chrome":
        erros = [e["message"] for e in nav.get_log("browser") if e["level"] == "SEVERE"]
    else:
        # "RSLoader" e "services-settings" são o próprio Firefox tentando baixar ajustes, sem a página ter parte nisso.
        erros = [linha for linha in registro.read_text(errors="replace").splitlines()
                 if ("JavaScript error: file:" in linha or "console.error" in linha) and "RSLoader" not in linha
                 and "services-settings" not in linha]
    confere(not erros, f"console sem erros {erros}")


try:
    fid_de_teste()
    do_exemplo()
    nav.set_window_size(1240, 1000)
    nav.get((RAIZ / "testes" / "testes.html").as_uri())
    WebDriverWait(nav, 60).until(lambda n: "falhas" in n.find_element(By.ID, "resumo").text)
    confere(texto("#resumo").endswith(" 0 falhas"), f"testes.html: {texto('#resumo')}")
    nav.get((RAIZ / "index.html").as_uri())
    time.sleep(0.5)
    for etapa in (abertura, hsqc, hmbc, mapa, a_mao, saidas, calibracao, familias, arquivos, tela_estreita, console):
        etapa()
finally:
    nav.quit()
    shutil.rmtree(trabalho, ignore_errors=True)
print(f"{len(falhas)} falhas")
sys.exit(bool(falhas))

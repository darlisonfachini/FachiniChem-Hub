"""Usa a página como uma pessoa usaria, no Chrome ou no Firefox.

python testes/pagina.py chrome|firefox [pasta das telas]
Precisa de selenium e do driver do navegador no PATH. CHROME e FIREFOX podem apontar para o executável.
"""
import os
import pathlib
import shutil
import sys

from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import Select, WebDriverWait

RAIZ = pathlib.Path(__file__).resolve().parent.parent
nome = sys.argv[1]
telas = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None

if nome == "chrome":
    opcoes = webdriver.ChromeOptions()
    for a in ("--headless=new", "--no-sandbox", "--hide-scrollbars"):
        opcoes.add_argument(a)
    opcoes.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    if os.environ.get("CHROME"):
        opcoes.binary_location = os.environ["CHROME"]
    nav = webdriver.Chrome(options=opcoes, service=webdriver.ChromeService(shutil.which("chromedriver")))
else:
    opcoes = webdriver.FirefoxOptions()
    opcoes.add_argument("-headless")
    if os.environ.get("FIREFOX"):
        opcoes.binary_location = os.environ["FIREFOX"]
    nav = webdriver.Firefox(options=opcoes, service=webdriver.FirefoxService(shutil.which("geckodriver")))

falhas = []


def confere(certo, oque):
    print("ok" if certo else "FALHOU", oque)
    if not certo:
        falhas.append(oque)


por = lambda css: nav.find_element(By.CSS_SELECTOR, css)
todos = lambda css: nav.find_elements(By.CSS_SELECTOR, css)
espere = lambda condicao: WebDriverWait(nav, 5).until(lambda _: condicao())


def identificar(texto):
    por("#sinais").clear()
    por("#sinais").send_keys(texto, Keys.ENTER)


def tela(arquivo):
    if telas:
        telas.mkdir(parents=True, exist_ok=True)
        altura = nav.execute_script("return document.documentElement.scrollHeight")
        if nome == "firefox":
            nav.get_full_page_screenshot_as_file(str(telas / f"{nome}-{arquivo}.png"))
        else:
            largura = nav.get_window_size()["width"]
            nav.set_window_size(largura, altura + 200)
            nav.save_screenshot(str(telas / f"{nome}-{arquivo}.png"))
            nav.set_window_size(largura, 900)


sem_sobra = lambda: nav.execute_script("return document.documentElement.scrollWidth <= innerWidth")
cartoes = lambda: [c.text for c in todos(".origem")]

try:
    nav.set_window_size(1280, 900)
    nav.get((RAIZ / "index.html").as_uri())
    nav.execute_script("window.erros = []; addEventListener('error', (e) => erros.push(e.message))")

    c = cartoes()
    confere("Acetato de etila" in c[0] and "3 de 3" in c[0], "exemplo: acetato de etila combina bem")
    confere(any("Diclorometano" in x and "53,52" in x for x in c), "exemplo: diclorometano, com o ¹³C para confirmar")
    confere(any("próprio solvente" in x for x in c), "exemplo: residual e água")
    ordem = [next(i for i, x in enumerate(c) if t in x) for t in ("Diclorometano", "próprio solvente", "Etilbenzeno")]
    confere(ordem == sorted(ordem) and "origem melhor" in c[ordem[2]], "etilbenzeno, já explicado por outros, vem depois do solvente")
    confere(len(todos("#grafico [data-i]")) == 7, "gráfico: sete linhas")
    confere("Sem explicação" in por("#linhas").text, "3,90 sem explicação")
    confere(not por("#poucos").get_attribute("open"), "pouco prováveis começa recolhido")
    tela("identificar")

    ActionChains(nav).move_to_element(todos(".origem")[0]).perform()
    confere(len(todos("#grafico .aceso")) == 3 and len(todos("#linhas .aceso")) == 3, "apontar acende os três sinais")
    todos(".origem")[0].click()
    ActionChains(nav).move_to_element(por("h1")).perform()
    confere(len(todos("#grafico .aceso")) == 3, "clicar mantém aceso")
    todos(".origem")[1].send_keys(Keys.ENTER)
    confere(por('.origem[aria-pressed="true"]') == todos(".origem")[1], "teclado troca a escolha")
    por("#poucos summary").click()
    confere(any("terc-Butanol" in li.text and "o seu é t" in li.text for li in todos("#poucos li")), "motivo do terc-butanol")

    identificar("RMN de ¹³C (101 MHz, CDCl₃) δ 60,49, 21,04, 14,19.")
    confere(por('#form-sinais [data-nucleo="c"]').get_attribute("aria-pressed") == "true", "texto colado muda o núcleo")
    confere(por("#tolerancia").get_property("value") == "0,20", "núcleo muda a tolerância")
    confere("combina bem" in cartoes()[0] and "171,36" in cartoes()[0], "¹³C sem o C=O, com aviso")

    por('#form-sinais [data-nucleo="h"]').click()
    identificar("7,30 s; 5,34 s; 4,16 q; 2,09 s; 1,30 t")
    confere(por("#calibracao").is_displayed() and "−0,04" in por("#calibracao").text, "oferece corrigir a calibração")
    por("#calibracao button").click()
    confere("Acetato de etila" in cartoes()[0] and "Desfazer" in por("#calibracao").text, "corrigido")
    por("#calibracao button").click()
    confere("Corrigir" in por("#calibracao").text, "desfeito")

    Select(por("#solvente")).select_by_value("d2o")
    confere(not por("#campo-referencia").is_displayed(), "referência só no ¹³C")
    por('#form-sinais [data-nucleo="c"]').click()
    confere(por("#campo-referencia").is_displayed(), "referência em D₂O")
    identificar("44,25; 29,73; 27,00")
    Select(por("#referencia")).select_by_value("tsp")
    confere("Ciclo-hexanona" in cartoes()[0] and "2,2 ppm a mais" in cartoes()[0], "ciclo-hexanona na escala TSP")

    por("#exemplo").click()
    por('#form-sinais [data-nucleo="c"]').click()
    identificar("67,65; 25,35")
    confere("Nenhum composto" in por("#origens").text, "¹³C a 0,33 ppm da tabela: nenhum candidato")
    por("#origens .como-link").click()
    confere("Tetra-hidrofurano" in cartoes()[0] and por("#tolerancia").get_property("value") == "0,40", "tolerância maior acha o THF")

    identificar("1H NMR (400 MHz, Nitromethane-d3) δ 7.26 (s). 13C NMR (101 MHz, CDCl3) δ 67.97, 25.62")
    confere("Nitromethane-d3" in por("#lido").text and "¹³C" in por("#lido").text, "avisa do solvente e do outro núcleo")
    por('#form-sinais [data-nucleo="c"]').click()
    confere("Tetra-hidrofurano" in cartoes()[0], "trocar o núcleo usa a outra lista")
    identificar("1H NMR (400 MHz, CDCl3) δ 7.28-7.13 (m, 5H), 2.36 (s, 3H)")
    confere("Tolueno" in cartoes()[0] and "7,28–7,13" in por("#linhas").text, "faixa do multipleto")

    identificar("nada")
    confere("Escreva" in por("#erro").text and not por("#origens").is_displayed(), "lista sem número")
    por("#exemplo").click()
    por("#tolerancia").clear()
    por("#tolerancia").send_keys("abc")
    confere("tolerância" in por("#erro").text, "tolerância inválida")
    por("#exemplo").click()
    confere("Acetato de etila" in cartoes()[0] and not por("#erro").text, "exemplo volta tudo ao normal")
    identificar("; ".join(f"{8 - k * 0.04:.2f}".replace(".", ",") for k in range(200)))
    confere(len(todos("#linhas tr")) == 200, "200 sinais")

    por("#aba-consultar").click()
    espere(lambda: por("#consultar").is_displayed())
    confere("4,12" in por("#achados").text and "Babij 2016" in por("#achados").text and "Fulmer 2010" in por("#achados").text, "consulta: acetato de etila")
    tela("consultar")
    por("#busca").clear()
    por("#busca").send_keys("dbu")
    confere("DBU" in por("#achados h2").text and "Cseri 2023" in por("#achados").text, "consulta: DBU")
    por("#busca").clear()
    por("#busca").send_keys("xyzw")
    confere("Não achei" in por("#achados").text, "consulta: nada achado")
    nav.execute_script("const b = document.querySelector('#busca'); b.value = ''; b.dispatchEvent(new Event('input'))")
    Select(por("#solvente-consulta")).select_by_value("cdcl3")
    confere("sinais de 115 compostos" in por("#contagem").text, "consulta: tudo em CDCl₃")
    por("#achados .como-link").click()
    confere(len(todos("#achados .painel")) == 1 and len(todos("#achados tbody tr")) == 12, "o nome abre o composto em todos os solventes")
    nav.back()
    espere(lambda: por("#identificar").is_displayed())
    confere(True, "o botão voltar troca a aba")

    # 390 px: o Chrome não abre janela tão estreita, então a página vai em um quadro.
    nav.execute_script("document.querySelector('#exemplo').click()")
    nav.get((RAIZ / "testes/estreita.html").as_uri())
    nav.switch_to.frame(por("iframe"))
    confere(sem_sobra(), "390 px: nada passa da largura (identificar)")
    nav.switch_to.default_content()
    tela("estreita-identificar")
    nav.switch_to.frame(por("iframe"))
    for busca in ("Acetato de etila", "TPGS", "bmim"):
        nav.execute_script("location.hash = 'consultar'; const b = document.querySelector('#busca'); b.value = arguments[0]; b.dispatchEvent(new Event('input'))", busca)
        espere(lambda: por("#consultar").is_displayed())
        confere(sem_sobra(), f"390 px: nada passa da largura (consultar {busca})")
    nav.switch_to.default_content()
    tela("estreita-consultar")

    if nome == "chrome":
        graves = [r["message"] for r in nav.get_log("browser") if r["level"] == "SEVERE"]
        confere(not graves, f"console sem erros {graves}")
finally:
    nav.quit()

print(len(falhas), "falhas")
sys.exit(1 if falhas else 0)

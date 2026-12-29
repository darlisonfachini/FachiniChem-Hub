"""Usa a página como uma pessoa usaria, no Chrome ou no Firefox.

python testes/pagina.py chrome|firefox [pasta das telas]
Precisa de selenium e do driver do navegador no PATH. CHROME e FIREFOX podem apontar para o executável.
"""
import os
import pathlib
import shutil
import sys
import time

from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select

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


def por(css):
    return nav.find_element(By.CSS_SELECTOR, css)


def todos(css):
    return nav.find_elements(By.CSS_SELECTOR, css)


def escrever(css, texto):
    campo = por(css)
    nav.execute_script("arguments[0].value = ''", campo)
    if texto:
        campo.send_keys(texto)
    else:
        nav.execute_script("arguments[0].dispatchEvent(new Event('input', {bubbles: true}))", campo)
    time.sleep(0.4)


def curva(css="#grafico"):
    return por(css + " .curva").get_attribute("d")


def exemplo(texto):
    next(b for b in todos("#exemplos button") if b.text == texto).click()


def foto(arquivo):
    if telas:
        altura = nav.execute_script("return document.documentElement.scrollHeight")
        largura = nav.execute_script("return innerWidth")
        nav.set_window_size(largura + nav.execute_script("return outerWidth - innerWidth"), altura + 150)
        nav.save_screenshot(str(telas / f"{nome}-{arquivo}.png"))


def na_tela(elemento):
    """O Firefox não rola a página sozinho até o elemento antes de mover o mouse."""
    nav.execute_script("arguments[0].scrollIntoView({ block: 'center' })", elemento)
    return elemento


def letras():
    return [e.text for e in todos("#linhas-previstos .nome-sinal")]


def simular(smiles):
    escrever("#busca", smiles)
    por("#form-busca button").click()
    time.sleep(0.3)


def molecula():
    confere(letras() == list("ABCDEFG") and len(todos("#estrutura .letra")) == 9, "exemplo inicial com letras")
    confere("Zoom: 7,8" in por("#titulo-zoom").text and len(todos("#grafico-zoom .curva")) == 1, "zoom na região dos aromáticos")
    foto("molecula")
    saidas()
    antes = curva()
    escrever("#linhas-previstos tr:nth-child(6) td:nth-child(3) input", "4,6")
    confere(curva() != antes and "corrigido" in por("#linhas-previstos tr:nth-child(6)").text, "corrigir δ")
    antes = curva()
    escrever("#linhas-previstos tr:nth-child(6) .celula-j input", "20")
    confere(curva() != antes, "corrigir J")
    confere(por("#linhas-previstos tr:nth-child(7) .celula-j input").get_attribute("value") == "20", "o J muda nas duas linhas")
    escrever("#linhas-previstos tr:nth-child(6) .celula-j input", "x")
    confere("último valor válido" in por("#erro-previstos").text, "J inválido")
    ActionChains(nav).move_to_element(na_tela(por("#linhas-previstos tr:nth-child(7) td"))).perform()
    confere(len(todos("#estrutura .halo.aceso")) == 1, "a linha da tabela acende o H")
    ActionChains(nav).move_to_element(na_tela(por("#grafico .letra[data-letras=E]"))).perform()
    confere([e.text for e in todos("#linhas-previstos tr.aceso .nome-sinal")] == ["E"], "o espectro acende a linha")
    titulo = por("#titulo-zoom").text
    ActionChains(nav).move_to_element_with_offset(na_tela(por("#grafico")), 100, 0).click_and_hold().move_by_offset(150, 0).release().perform()
    confere(por("#titulo-zoom").text != titulo, "arrastar escolhe o zoom")
    ActionChains(nav).double_click(na_tela(por("#grafico-zoom"))).perform()
    confere(por("#titulo-zoom").text == titulo, "dois cliques voltam à região inicial")
    por("#de").clear()
    por("#de").send_keys("4,4")
    por("#ate").clear()
    por("#ate").send_keys("4,0")
    por("#integral").click()
    confere("4,40 a 4,00" in por("#titulo-zoom").text, "zoom digitado")
    por("#integral").click()
    por("#ver-tudo").click()
    confere(por("#titulo-zoom").text == titulo, "voltar à região inicial")
    por("#comparar").click()
    confere(len(todos("#graficos .curva")) == 3 and not por("#ampliado").is_displayed(), "comparar campos na molécula")
    por("#um-campo").click()

    simular("C1CC")
    confere("Não consegui ler" in por("#erro-busca").text and "anterior" in por("#erro-busca").text and len(letras()) == 7, "SMILES inválido")
    simular("CCO")
    confere(letras() == ["A", "B", "C"] and por("#erro-busca").text == "", "etanol")
    antes = curva()
    por("#esconder").click()
    time.sleep(0.3)
    confere(curva() != antes and por("#esconder").is_displayed(), "esconder OH")
    simular("OC1CCCCC1")
    confere("incerto" in por("#linhas-previstos").text and "anel saturado" in por("#avisos-molecula").text, "J incerto em anel")
    foto("anel")
    simular("O")
    confere(letras() == ["A"] and not por("#rotulo-esconder").is_displayed(), "água: não há o que esconder")
    simular("CCOC(C)=O")
    confere(not por("#rotulo-esconder").is_displayed(), "sem OH, sem o controle")
    por("#editar").click()
    confere(por("#linhas-sinais").is_displayed() and [e.text for e in todos("#linhas-sinais .nome-sinal")] == ["A", "B", "C"], "editar em Meus sinais")
    confere(not por("#busca").is_displayed() and not por("#estrutura").is_displayed(), "a aba Molécula some")
    por("#aba-molecula").click()
    confere(por("#estrutura").is_displayed() and len(letras()) == 3, "voltar à molécula")
    por("#aba-sinais").click()
    exemplo("etila")


def saidas():
    # O clique em baixar é observado na página, porque o arquivo iria para a pasta de downloads.
    nav.execute_script("""
        window.baixados = [];
        const clicar = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
          if (!this.download) return clicar.call(this);
          fetch(this.href).then((r) => r.blob()).then((b) => baixados.push([this.download, b.type, b.size]));
        };
    """)
    confere(por("#texto").get_attribute("value").startswith("RMN de ¹H simulado (400 MHz) δ 7,73 (d, J = 16,0 Hz, 1H)"), "texto em português")
    Select(por("#idioma")).select_by_value("en")
    confere("Simulated ¹H NMR" in por("#texto").get_attribute("value"), "texto em inglês")
    Select(por("#idioma")).select_by_value("pt")
    por("#copiar").click()
    time.sleep(0.3)
    confere(por("#aviso-copia").text == "Copiado.", f"copiar ({por('#aviso-copia').text})")
    for tipo in ("png", "svg", "csv", "dx"):
        por(f"#baixar-{tipo}").click()
    time.sleep(1.5)
    baixados = sorted(nav.execute_script("return baixados"))
    confere([b[0] for b in baixados] == [f"simulado-1H-400MHz.{t}" for t in ("csv", "dx", "png", "svg")], f"arquivos {baixados}")
    confere(all(b[2] > 300 for b in baixados), "arquivos com conteúdo")


def meus_sinais():
    antes = curva()
    escrever("#linhas-sinais tr:nth-child(1) input", "4,5")
    confere(curva() != antes, "mudar δ muda o espectro")
    antes = curva()
    escrever("#linhas-sinais tr:nth-child(1) input", "abc")
    confere(por("#linhas-sinais input").get_attribute("aria-invalid") == "true", "δ inválido fica marcado")
    confere("último valor válido" in por("#erro-sinais").text and curva() == antes, "e o espectro anterior permanece")
    escrever("#linhas-sinais tr:nth-child(1) input", "4,12")
    confere(por("#erro-sinais").text == "", "corrigir apaga o erro")
    antes = curva()
    escrever("#tabela-j input", "")
    confere(curva() != antes, "apagar o J desfaz o multipleto")

    exemplo("AB")
    Select(por("#campo")).select_by_value("60")
    confere("Segunda ordem em 60 MHz" in por("#avisos").text and "8,4 Hz" in por("#avisos").text, "aviso de segunda ordem")
    Select(por("#campo")).select_by_value("1200")
    confere(por("#avisos").text == "", "sem aviso em campo alto")
    Select(por("#campo")).select_by_value("400")
    foto("ab")

    tudo = por("#de").get_attribute("value")
    alvo = por("#grafico")
    ActionChains(nav).move_to_element_with_offset(na_tela(alvo), -100, 0).click_and_hold().move_by_offset(150, 0).release().perform()
    confere(por("#de").get_attribute("value") != tudo and por("#ver-tudo").is_enabled(), "arrastar amplia")
    ActionChains(nav).double_click(na_tela(alvo)).perform()
    confere(por("#de").get_attribute("value") == tudo, "dois cliques voltam ao todo")
    por("#de").clear()
    por("#de").send_keys("7,1")
    por("#integral").click()
    confere(por("#ver-tudo").is_enabled() and len(todos("#grafico .integral")) == 1, "faixa digitada e integral")
    por("#integral").click()
    por("#ver-tudo").click()

    por("#comparar").click()
    confere(len(todos("#graficos .curva")) == 3 and "Δν/J = 1,0" in por("#graficos").text, "comparar três campos")
    foto("comparar")
    por("#um-campo").click()

    por("#acrescentar").click()
    confere([e.text for e in todos("#linhas-sinais .nome-sinal")] == ["A", "B", "C"], "acrescentar sinal")
    todos("#linhas-sinais button")[1].click()
    confere([e.text for e in todos("#linhas-sinais .nome-sinal")] == ["A", "C"], "remover sinal")
    for _ in range(2):
        por("#linhas-sinais button").click()
    confere("Acrescente um sinal" in por("#avisos").text, "lista vazia explica o que fazer")
    exemplo("AA′XX′")
    confere("mesmo δ" in por("#avisos").text, "aviso do AA′XX′")


def tela_estreita():
    nav.set_window_size(500, 900)
    # O navegador não aceita janelas de 390 px, então a página é aberta em um quadro dessa largura.
    nav.get("about:blank")
    nav.get((RAIZ / "testes" / "estreita.html").as_uri())
    time.sleep(1)
    nav.switch_to.frame(0)
    largura = nav.execute_script("return [document.documentElement.scrollWidth, innerWidth]")
    confere(largura[0] <= largura[1], f"cabe em 390 px ({largura})")
    nav.switch_to.default_content()
    if telas:
        nav.save_screenshot(str(telas / f"{nome}-390.png"))


try:
    nav.set_window_size(1280, 1000)
    nav.get((RAIZ / "index.html").as_uri())
    molecula()
    meus_sinais()
    if nome == "chrome":
        erros = [e["message"] for e in nav.get_log("browser") if e["level"] == "SEVERE" and "/Hub/js/" not in e["message"]]
        confere(not erros, f"console sem erros {erros}")
    tela_estreita()
finally:
    nav.quit()
print(f"{len(falhas)} falhas")
sys.exit(bool(falhas))

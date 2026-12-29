"""Usa a página como uma pessoa usaria, no Chrome ou no Firefox.

python testes/pagina.py chrome|firefox [pasta das telas]
Precisa de selenium e do driver do navegador no PATH. CHROME e FIREFOX podem apontar para o executável.
"""
import os
import pathlib
import shutil
import sys
import tempfile
import time

from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait

RAIZ = pathlib.Path(__file__).resolve().parent.parent
nome = sys.argv[1]
telas = pathlib.Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
COLESTEROL = "CC(C)CCC[C@@H](C)[C@H]1CC[C@H]2[C@@H]3CC=C4C[C@@H](O)CC[C@]4(C)[C@H]3CC[C@]12C"
C13 = "166,8; 146,5; 131,4; 129,1; 119,5; 119,2; 115,7; 60,8; 14,3"
JUNTO = "1H NMR (400 MHz, CDCl3) δ 7.41 (1H), 4.32 (q, 2H), 1.35 (t, 3H); 13C NMR (100 MHz, CDCl3) δ 166.8, 60.8, 14.3"
SO_H = "1H NMR (400 MHz, DMSO-d6) δ 4.32 (q, 2H), 1.35 (t, 3H)"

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
    # O Firefox não entrega o console ao selenium: ele sai no registro do geckodriver.
    opcoes.set_preference("devtools.console.stdout.content", True)
    if os.environ.get("FIREFOX"):
        opcoes.binary_location = os.environ["FIREFOX"]
    registro = pathlib.Path(tempfile.mkdtemp()) / "geckodriver.log"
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
    time.sleep(0.2)


def escrever(css, valor):
    campo = por(css)
    nav.execute_script("arguments[0].value = ''", campo)
    campo.send_keys(valor)


def esperar_isomeros():
    WebDriverWait(nav, 30).until(lambda n: not n.find_element(By.ID, "andamento").text
                                 and "monta sozinha" in n.find_element(By.ID, "sobre-isomeros").text + n.find_element(By.ID, "erro").text
                                 or "não há outros" in n.find_element(By.ID, "sobre-isomeros").text)
    time.sleep(0.3)


def verificar(smiles, c="", h=""):
    escrever("#busca", smiles)
    for css, valor in (("#sinais-c", c), ("#sinais-h", h)):
        nav.execute_script("arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('input', { bubbles: true }))", por(css), valor)
    clicar("#verificar")


def exemplo(k):
    na_tela(todos("#exemplos button")[k]).click()
    time.sleep(0.3)
    esperar_isomeros()


def cartoes():
    return [c.text for c in todos("#cartoes .cartao")]


def linhas():
    return [linha.text for linha in todos("#linhas tr")]


def acesos():
    return [e.get_attribute("data-letras") for e in todos("#linhas tr.aceso")]


def apontar(css):
    ActionChains(nav).move_to_element(na_tela(css)).perform()
    time.sleep(0.1)


def foto(arquivo):
    if not telas:
        return
    telas.mkdir(parents=True, exist_ok=True)
    # A janela do Firefox sem tela inclui a barra do navegador, então sobra um pouco embaixo.
    altura = nav.execute_script("return document.documentElement.scrollHeight")
    nav.set_window_size(1240, altura + 150)
    nav.execute_script("scrollTo(0, 0)")
    time.sleep(0.5)
    nav.save_screenshot(str(telas / f"{nome}-{arquivo}-1240.png"))
    nav.set_window_size(1240, 1000)
    time.sleep(0.3)


def abertura():
    confere(not visivel("#resultados") and texto("#erro") == "", "abre sem resultado e sem erro")
    confere(len(todos("#exemplos button")) == 2, "dois exemplos")
    confere(por("#solvente").get_attribute("value") == "cdcl3" and len(todos("#solvente option")) > 3, "solvente, com 'não informado'")
    confere(not todos("#abrir-com details") or (RAIZ.parent / "Hub" / "js").is_dir(), "sem o Hub, sem o botão")
    foto("abertura")


def exemplo_que_nao_combina():
    exemplo(0)
    confere(visivel("#resultados") and texto("#titulo-veredito") in ("Não combina", "Duvidoso"), f"benzocaína: {texto('#titulo-veredito')}")
    confere("7 sinais" in texto("#motivos") and len(todos("#motivos li")) <= 4, f"motivos: {texto('#motivos')}")
    confere("não prova a estrutura" in texto("#veredito") and "estereoquímica" in texto("#avisos"), "frase fixa e aviso de estereoquímica")
    confere(len(todos("#desenho-proposta svg")) == 1, "desenho da proposta")
    lista = cartoes()
    confere(len(lista) == 3 and "Isômero" in lista[0] and "Combina" in lista[0] and any("(proposta)" in c for c in lista[1:]),
            f"um isômero fica em 1º, à frente da proposta: {lista}")
    confere(visivel("#aba-c") and not visivel("#aba-h"), "só a aba de ¹³C")
    confere(texto("#previsto-para") == "Previsto para benzocaína", texto("#previsto-para"))
    confere(sum("sobrou" in t for t in linhas()) == 2 and len(linhas()) == 9, f"7 previstos e 2 sobras ({len(linhas())})")
    confere(len(todos("#espelho svg .ligacao")) >= 7 and len(todos("#molecula .letra")) >= 7, "espelho e molécula com letras")
    confere("Li 9 sinais." == texto("#lido-c"), texto("#lido-c"))
    foto("benzocaina")


def exemplo_que_combina():
    exemplo(1)
    confere(texto("#titulo-veredito") == "Combina", f"3-aminobenzoato: {texto('#titulo-veredito')}")
    confere("(proposta)" in cartoes()[0] and "¹H:" in cartoes()[0] and "¹³C: 9 de 9" in cartoes()[0], f"proposta em 1º: {cartoes()[0]}")
    confere(visivel("#aba-c") and visivel("#aba-h"), "as duas abas")
    clicar("#aba-h")
    confere(texto("#coluna-grupo") == "Hidrogênio" or not visivel("#coluna-grupo"), "aba de ¹H")
    confere(any("móvel, não conta" in t for t in linhas()), f"NH₂ móvel: {linhas()}")
    foto("combina-h")
    clicar("#aba-c")


def destaque_e_teclado():
    exemplo(0)
    apontar("#linhas tr[data-letras='A'] td")
    confere(acesos() == ["A"] and todos("#molecula .halo.aceso[data-letras='A']") and todos("#espelho .pico.aceso"), "a linha acende molécula e espelho")
    apontar("#titulo-sinais")
    confere(acesos() == [], "ao sair, apaga")
    apontar("#molecula .letra[data-letras='B']")
    confere(acesos() == ["B"], f"a letra da molécula acende a linha {acesos()}")
    clicar("#linhas tr[data-letras='C'] td")
    apontar("#titulo-sinais")
    confere(acesos() == ["C"], f"clicar fixa {acesos()}")
    clicar("#linhas tr[data-letras='C'] td")
    apontar("#titulo-sinais")
    confere(acesos() == [], "clicar de novo solta")
    por("#linhas tr[data-letras='D'] button").send_keys(Keys.ENTER)
    apontar("#titulo-sinais")
    confere(acesos() == ["D"], f"teclado fixa pela tabela {acesos()}")
    ActionChains(nav).send_keys(Keys.ESCAPE).perform()
    confere(acesos() == [], "Esc solta")

    clicar("#cartoes .cartao:nth-child(1)")
    confere(texto("#previsto-para") == "Previsto para o isômero de posição" and not any("sobrou" in t for t in linhas()), "clicar no cartão mostra a estrutura")
    confere(por("#cartoes .cartao:nth-child(1)").get_attribute("aria-pressed") == "true", "cartão marcado")
    next(c for c in todos("#cartoes .cartao") if "(proposta)" in c.text).send_keys(Keys.ENTER)
    time.sleep(0.3)
    confere(texto("#previsto-para") == "Previsto para benzocaína", "teclado escolhe o cartão")
    confere(nav.execute_script("return document.activeElement.classList.contains('cartao')"), "o foco fica no cartão")


def entrada():
    nav.refresh()
    time.sleep(1)
    clicar("#verificar")
    confere("Escreva a estrutura" in texto("#erro") and not visivel("#resultados"), f"entrada vazia: {texto('#erro')}")
    verificar("CCO")
    confere("Cole os sinais" in texto("#erro"), "sem sinais")
    verificar("CCO", "não medi nada")
    confere("Cole os sinais" in texto("#erro") and "Não achei sinais" in texto("#lido-c"), f"texto sem sinal: {texto('#lido-c')}")
    verificar("CCO", "58,0; 18,0; MHz abc")
    confere(visivel("#resultados") and "Não li: " in texto("#lido-c"), f"o que não foi lido: {texto('#lido-c')}")
    verificar("[Na+].[Cl-]", C13)
    confere("mais de uma substância" in texto("#erro") and not visivel("#resultados"), f"sal: {texto('#erro')}")
    verificar("C1CC", C13)
    confere("Não consegui ler" in texto("#erro") and por("#busca").get_attribute("aria-invalid") == "true", f"SMILES inválido: {texto('#erro')}")
    verificar("O", "20")
    confere("não tem carbono" in texto("#erro"), f"sem carbono: {texto('#erro')}")

    verificar("CCOC(C)=O", JUNTO)
    confere(por("#sinais-h").get_attribute("value").startswith("1H NMR") and texto("#erro") == "", "texto com os dois núcleos preenche as duas caixas")
    confere(texto("#lido-c").startswith("Li 3") and texto("#lido-h").startswith("Li 3"), f"{texto('#lido-c')} / {texto('#lido-h')}")
    confere(visivel("#aba-c") and visivel("#aba-h"), "e compara os dois")
    verificar("CCOC(C)=O", SO_H)
    confere(por("#sinais-c").get_attribute("value") == "" and por("#sinais-h").get_attribute("value") != "", "texto de ¹H vai para a caixa de ¹H")
    confere(por("#solvente").get_attribute("value") == "dmso", "o solvente vem do texto")
    nav.execute_script("document.querySelector('#solvente').value = 'cdcl3'")
    clicar("#verificar")
    confere(por("#solvente").get_attribute("value") == "cdcl3", "o solvente escolhido vale mais que o do texto")

    nav.execute_script("window.original = fetch; window.fetch = () => Promise.reject(new TypeError('sem rede'))")
    verificar("cafeína", C13)
    time.sleep(0.5)
    confere("Não consegui consultar" in texto("#erro"), f"nome sem internet: {texto('#erro')}")
    nav.execute_script("""window.fetch = async (url) => ({ ok: true, status: 200, json: async () => url.includes("opsin")
        ? { status: "SUCCESS", smiles: "CCOC(=O)c1ccc(N)cc1" } : {} })""")
    verificar("benzocaína", C13)
    esperar_isomeros()
    confere("benzocaína (proposta)" in "".join(cartoes()) and "Li como nome" in texto(".achado"), f"por nome: {texto('.achado')}")
    # Mudar o campo enquanto a busca não volta cancela o pedido.
    nav.execute_script("window.pronto = window.fetch; window.fetch = (u) => new Promise((ok) => setTimeout(() => ok(pronto(u)), 700))")
    verificar("benzocaína", C13)
    escrever("#busca", "CCO")
    time.sleep(1.5)
    confere(not visivel("#resultados") and texto(".achado") == "", "mudar o campo durante a busca cancela o pedido")
    nav.execute_script("window.fetch = window.original")


def outras_estruturas():
    nav.refresh()
    time.sleep(1)
    for _ in range(5):
        clicar("#mais")
    confere(len(todos("#outras input")) == 5 and not por("#mais").is_enabled(), "até 5 outras estruturas")
    clicar("#outras .estrutura-campo:last-child button")
    confere(len(todos("#outras input")) == 4 and por("#mais").is_enabled(), "tirar um campo")
    escrever("#outras .estrutura-campo:nth-child(1) input", "CCOC(=O)c1ccccc1")
    escrever("#outras .estrutura-campo:nth-child(2) input", "[Na+].[Cl-]")
    escrever("#outras .estrutura-campo:nth-child(3) input", "CCOC(=O)c1ccc(N)cc1")
    verificar("CCOC(=O)c1ccc(N)cc1", C13)
    esperar_isomeros()
    confere(any("Outra estrutura 1" in t for t in cartoes()), f"a outra estrutura entra na classificação {cartoes()}")
    confere("mais de uma substância" in texto("#avisos") and "mesma estrutura" in texto("#avisos"), f"avisos: {texto('#avisos')}")


def muitos_isomeros():
    nav.refresh()
    time.sleep(1)
    verificar(COLESTEROL, "140,8; 121,7; 71,8; 56,8; 56,2; 50,1; 42,3; 39,8; 39,5; 37,3; 36,5; 36,2; 35,8; 31,9; 31,7; 28,2; 28,0; 24,3; 23,8; 22,8; 22,6; 21,1; 19,4; 18,7; 11,9")
    confere(visivel("#titulo-veredito"), "o veredito aparece antes dos isômeros")
    # Um segundo clique cancela o lote que estava andando.
    clicar("#verificar")
    esperar_isomeros()
    confere(len(cartoes()) == 6 and "compara só 40" in texto("#sobre-isomeros"), f"6 cartões e aviso de corte ({len(cartoes())}; {texto('#sobre-isomeros')})")
    confere(texto("#ver-todas") == "Mostrar as outras 35", texto("#ver-todas"))
    confere("diastereotópicos" in texto("#avisos") or "estereoquímica" in texto("#avisos"), "avisos da previsão")
    foto("colesterol")
    clicar("#ver-todas")
    confere(len(cartoes()) == 41 and not visivel("#ver-todas"), f"todos os cartões ({len(cartoes())})")
    verificar("Cc1ccccc1", "137,8; 129,0; 128,2; 125,3; 21,4")
    esperar_isomeros()
    confere(len(cartoes()) == 1 and "não há outros isômeros" in texto("#sobre-isomeros"), "tolueno não tem isômeros de posição")


def relatorio():
    exemplo(1)
    relato = por("#texto").get_attribute("value")
    confere(relato.startswith("Verificação de estrutura") and "Veredito: Combina" in relato and "Sinais de ¹H" in relato and "Classificação" in relato, "texto do relatório")
    # O clique em baixar é observado na página, porque o arquivo iria para a pasta de downloads.
    nav.execute_script("""
        window.baixados = [];
        const clicar = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
          if (!this.download) return clicar.call(this);
          fetch(this.href).then((r) => r.text()).then((t) => baixados.push([this.download, t]));
        };
    """)
    clicar("#copiar")
    confere(texto("#aviso-copia") == "Copiado.", f"copiar ({texto('#aviso-copia')})")
    clicar("#baixar-csv")
    WebDriverWait(nav, 10).until(lambda n: n.execute_script("return window.baixados.length"))
    arquivo, conteudo = nav.execute_script("return window.baixados[0]")
    confere(arquivo == "verificacao.csv" and "previsto_ppm" in conteudo, f"CSV {arquivo}")


def tela_estreita():
    nav.set_window_size(600, 1000)
    # O navegador não aceita janelas de 390 px, então a página é aberta em um quadro dessa largura.
    nav.get((RAIZ / "testes" / "estreita.html").as_uri())
    time.sleep(1.5)
    nav.switch_to.frame(0)
    for rotulo in ("abertura", "benzocaina", "combina", "erro"):
        if rotulo in ("benzocaina", "combina"):
            exemplo(0 if rotulo == "benzocaina" else 1)
        if rotulo == "erro":
            verificar("[Na+].[Cl-]", C13)
        largura = nav.execute_script("return [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        confere(largura[0] <= largura[1], f"{rotulo} cabe em 390 px ({largura})")
        fora = nav.execute_script("""return [...document.querySelectorAll('main *')].filter((e) => !e.closest('thead, svg') && e.checkVisibility() &&
            e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map((e) => e.tagName + '.' + e.className)""")
        confere(not fora, f"{rotulo}: nada passa da borda {fora[:5]}")
        if telas:
            # Encolhe antes de medir, ou a altura da tela anterior fica.
            nav.switch_to.default_content()
            nav.execute_script("document.querySelector('iframe').style.height = '100px'")
            nav.switch_to.frame(0)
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
        erros = [e["message"] for e in nav.get_log("browser") if e["level"] == "SEVERE" and "/Hub/js/" not in e["message"]]
    else:
        # "RSLoader" e "services-settings" são o próprio Firefox tentando baixar ajustes, sem a página ter parte nisso.
        erros = [linha for linha in registro.read_text(errors="replace").splitlines()
                 if ("JavaScript error: file:" in linha or "console.error" in linha) and "RSLoader" not in linha
                 and "services-settings" not in linha and "/Hub/js/" not in linha]
    confere(not erros, f"console sem erros {erros}")


def abrir(endereco):
    nav.get(endereco)
    nav.execute_script("window.erros = []; addEventListener('error', (e) => erros.push(e.message)); const antes = console.error; console.error = (...a) => { erros.push(a.join(' ')); antes(...a); }")
    time.sleep(1)


try:
    nav.set_window_size(1240, 1000)
    abrir((RAIZ / "index.html").as_uri())
    abertura()
    for etapa in (exemplo_que_nao_combina, exemplo_que_combina, destaque_e_teclado, relatorio):
        etapa()
    confere(nav.execute_script("return window.erros") == [], f"sem erros na página {nav.execute_script('return window.erros')}")
    for etapa in (entrada, outras_estruturas, muitos_isomeros):
        etapa()
    if (RAIZ.parent / "Hub" / "js").is_dir():
        nav.get("about:blank")
        abrir((RAIZ / "index.html").as_uri() + "#smiles=CCO")
        confere(por("#busca").get_attribute("value") == "CCO", "com o Hub: recebe #smiles=")
    tela_estreita()
    console()
finally:
    nav.quit()
print(f"{len(falhas)} falhas")
sys.exit(bool(falhas))

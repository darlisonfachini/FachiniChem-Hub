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
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import Select, WebDriverWait

RAIZ = pathlib.Path(__file__).resolve().parent.parent
nome = sys.argv[1]
telas = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
COLESTEROL = "CC(C)CCC[C@@H](C)[C@H]1CC[C@H]2[C@@H]3CC=C4C[C@@H](O)CC[C@]4(C)[C@H]3CC[C@]12C"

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


def texto(css):
    return por(css).text


def na_tela(css):
    """O Firefox não rola a página sozinho até o elemento antes de mover o mouse."""
    elemento = por(css) if isinstance(css, str) else css
    nav.execute_script("arguments[0].scrollIntoView({ block: 'center' })", elemento)
    return elemento


def escrever(css, valor):
    campo = por(css)
    nav.execute_script("arguments[0].value = ''", campo)
    campo.send_keys(valor)
    time.sleep(0.3)


def prever(smiles):
    escrever("#busca", smiles)
    por("#form-busca button").click()
    time.sleep(0.4)


def exemplo(rotulo):
    next(b for b in todos("#exemplos button") if b.text == rotulo).click()
    time.sleep(0.3)


def letras():
    return [e.text for e in todos("#linhas-previstos th button")]


def linha(letra):
    return f'#linhas-previstos tr[data-letras="{letra}"]'


def pico(letra, traco="c13"):
    return por(f'#grafico .pico[data-traco="{traco}"][data-letras="{letra}"]')


def acesos():
    return [e.get_attribute("data-letras") for e in todos("#linhas-previstos tr.aceso")]


def apontar(css):
    ActionChains(nav).move_to_element(na_tela(css)).perform()
    time.sleep(0.1)


def apontar_nada():
    apontar("#titulo-previstos")


def letras_sobrepostas(css):
    """Pares de letras cujas caixas na tela se cruzam mais que um fio."""
    return nav.execute_script("""
        const caixas = [...document.querySelectorAll(arguments[0])].map((e) => [e.textContent, e.getBoundingClientRect()]);
        return caixas.flatMap(([a, p], i) => caixas.slice(i + 1).filter(([, q]) =>
          Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1.5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3)
          .map(([b]) => a + "/" + b));""", css)


def foto(arquivo):
    if not telas:
        return
    telas.mkdir(parents=True, exist_ok=True)
    altura = nav.execute_script("return document.documentElement.scrollHeight")
    nav.set_window_size(1280, altura + 150)
    time.sleep(0.3)
    nav.save_screenshot(str(telas / f"{nome}-{arquivo}-1280.png"))
    nav.set_window_size(1280, 1000)
    time.sleep(0.3)


def abertura():
    confere(letras() == list("ABCDEFGHI"), "abre com o cinamato de etila previsto")
    confere(len(todos("#estrutura .letra")) == 11, "letra em cada carbono")
    confere(len(todos('#grafico .pico[data-traco="c13"]')) == 9 and "DEPT-90" in texto("#grafico"), "¹³C e DEPT")
    confere(texto("#titulo-apoio") == "Sinal G: =CH" and "menos confiável" in texto("#sobre-apoio"), f"painel no menos confiável ({texto('#titulo-apoio')})")
    confere("até 4 ligações" in texto("#evidencia") and "acima da previsão" in texto("#evidencia"), "parecidos que discordam")
    confere("1,4 ppm" in texto("#erro-medido") and "0,7 ppm" in texto("#erro-medido"), "erro medido na página")
    confere(not todos("#abrir-com details") or (RAIZ.parent / "Hub" / "js").is_dir(), "sem o Hub, sem o botão")
    confere(not letras_sobrepostas("#grafico .letra"), f"letras do espectro {letras_sobrepostas('#grafico .letra')}")
    foto("cinamato")


def destaque():
    apontar(linha("A") + " td")
    confere(acesos() == ["A"] and len(todos('#estrutura .halo.aceso[data-letras="A"]')) == 1, "a linha acende o átomo")
    confere("aceso" in pico("A").get_attribute("class") and texto("#titulo-apoio") == "Sinal A: C=O", "a linha acende o espectro e o painel")
    confere("aponte outro" not in texto("#sobre-apoio"), "com o mouse, o painel é o do sinal")
    apontar_nada()
    confere(acesos() == [] and texto("#titulo-apoio") == "Sinal G: =CH", "ao sair, volta")

    apontar('#grafico .letra[data-letras="H"]')
    confere(acesos() == ["H"], f"a letra do espectro acende a linha {acesos()}")
    apontar('#estrutura .letra[data-letras="B"]')
    confere(acesos() == ["B"] and "aceso" in pico("B").get_attribute("class"), "a letra da molécula acende o espectro")

    na_tela(linha("C") + " td").click()
    apontar_nada()
    confere(acesos() == ["C"] and texto("#titulo-apoio").startswith("Sinal C"), "clicar fixa")
    na_tela(linha("C") + " td").click()
    apontar_nada()
    confere(acesos() == [], "clicar de novo solta")

    na_tela('#grafico .letra[data-letras="I"]')
    ActionChains(nav).move_to_element(por('#grafico .letra[data-letras="I"]')).click().perform()
    apontar_nada()
    confere(acesos() == ["I"], f"clicar na letra do espectro fixa {acesos()}")
    ActionChains(nav).send_keys(Keys.ESCAPE).perform()
    confere(acesos() == [], "Esc solta")

    por(linha("E") + " th button").send_keys(Keys.ENTER)
    apontar_nada()
    confere(acesos() == ["E"], f"teclado fixa pela tabela {acesos()}")
    por('#grafico .letra[data-letras="D"]').send_keys(Keys.ENTER)
    apontar_nada()
    confere(acesos() == ["D"], f"teclado fixa pelo espectro {acesos()}")
    ActionChains(nav).send_keys(Keys.ESCAPE).perform()


def correcao():
    campo = linha("A") + " input"
    antes = pico("A").get_attribute("d")
    previsto = por(campo).get_attribute("value")
    escrever(campo, "150,0")
    confere(pico("A").get_attribute("d") != antes, "corrigir δ move a linha")
    confere("corrigido" in texto(linha("A")) and letras() == list("ABCDEFGHI"), "a tabela mostra corrigido e as letras ficam")
    apontar(linha("A") + " td")
    confere("corrigido por você: 150,0" in texto("#evidencia"), "o painel diz que foi corrigido")
    antes = pico("A").get_attribute("d")
    escrever(campo, previsto)
    confere("corrigido" not in texto(linha("A")) and "corrigido" not in texto("#evidencia"), "escrever o valor previsto desfaz a correção")
    escrever(campo, "150,0")
    escrever(campo, "abc")
    confere(por(campo).get_attribute("aria-invalid") == "true" and "último valor válido" in texto("#erro-previstos"), "valor inválido fica marcado")
    confere(pico("A").get_attribute("d") == antes, "e o valor anterior permanece")
    escrever(campo, "-5,5")
    confere(texto("#erro-previstos") == "" and pico("A").get_attribute("data-x") > "0", "δ negativo vale")


def zoom():
    exemplo("cinamato de etila")
    tudo = texto("#grafico")
    confere(not por("#ver-tudo").is_enabled(), "sem zoom, sem Ver tudo")
    largura = por("#grafico").size["width"]
    arrastar = lambda: ActionChains(nav).move_to_element_with_offset(na_tela("#grafico"), -int(largura * 0.3), 0).click_and_hold().move_by_offset(int(largura * 0.15), 0).release().perform()
    arrastar()
    time.sleep(0.3)
    confere(texto("#grafico") != tudo and por("#ver-tudo").is_enabled(), "arrastar amplia")
    vistos = {t: "".join(e.get_attribute("data-letras") for e in todos(f'#grafico .pico[data-traco="{t}"]')) for t in ("c13", "dept135", "dept90")}
    confere(vistos == {"c13": "CDEF", "dept135": "DEF", "dept90": "DEF"}, f"o zoom vale nos três traçados {vistos}")
    na_tela("#ver-tudo").click()
    confere(texto("#grafico") == tudo, "Ver tudo volta")
    arrastar()
    ActionChains(nav).double_click(na_tela("#grafico")).perform()
    time.sleep(0.3)
    confere(texto("#grafico") == tudo, "dois cliques voltam")
    na_tela("#so-c13").click()
    confere("DEPT" not in texto("#grafico") and por("#so-c13").get_attribute("aria-pressed") == "true", "só ¹³C")
    por("#com-dept").click()


def outras_moleculas():
    for rotulo, n in (("cafeína", 8), ("mentol", 10), ("vanilina", 8)):
        exemplo(rotulo)
        confere(len(letras()) == n, f"{rotulo}: {len(letras())} sinais")
        confere(not letras_sobrepostas("#grafico .letra"), f"{rotulo}: letras do espectro {letras_sobrepostas('#grafico .letra')}")
        confere(not letras_sobrepostas("#estrutura .letra"), f"{rotulo}: letras da molécula {letras_sobrepostas('#estrutura .letra')}")
        foto(rotulo.replace("í", "i"))
    exemplo("mentol")
    confere("diastereotópicos" in texto("#avisos"), "aviso de diastereotópicos")

    prever(COLESTEROL)
    confere(len(letras()) == 27 and not letras_sobrepostas("#grafico .letra"), f"colesterol: {letras_sobrepostas('#grafico .letra')}")
    confere(not letras_sobrepostas("#estrutura .letra"), f"colesterol, molécula: {letras_sobrepostas('#estrutura .letra')}")
    foto("grande")
    prever("CC[Pt](Cl)(Cl)CC")
    confere("Pt" in texto("#avisos") and "extrapola" in texto("#evidencia"), "metal: aviso e rede extrapolando")
    foto("aviso")


def erros():
    exemplo("cinamato de etila")
    prever("C1CC")
    confere("Não consegui ler" in texto("#erro-busca") and "anterior" in texto("#erro-busca") and len(letras()) == 9, "SMILES inválido")
    foto("erro")
    prever("[Na+].[Cl-]")
    confere("mais de uma substância" in texto("#erro-busca"), "sal recusado")
    nav.execute_script("window.original = fetch; window.fetch = () => Promise.reject(new TypeError('sem rede'))")
    prever("cafeína")
    time.sleep(0.5)
    confere("Não consegui consultar" in texto("#erro-busca") and len(letras()) == 9, f"nome sem internet ({texto('#erro-busca')})")
    # Uma busca lenta não pode trocar a página depois de um arquivo MOL com defeito.
    nav.execute_script("window.fetch = () => new Promise((_, recusar) => setTimeout(() => recusar(new TypeError('tarde')), 600))")
    prever("cafeína")
    nav.execute_script("""const dados = new DataTransfer(); dados.items.add(new File(["x\\n\\n\\n  1  0  0  0  0  0            999 V2000\\nruim\\nM  END\\n"], "x.mol"));
        document.querySelector("#busca").dispatchEvent(new DragEvent("drop", { dataTransfer: dados, bubbles: true, cancelable: true }))""")
    time.sleep(0.2)
    aviso = texto("#erro-busca")
    time.sleep(1)
    confere("MOL" in aviso and texto("#erro-busca") == aviso and texto("#achado") == "", f"MOL com defeito encerra a busca ({aviso} / {texto('#erro-busca')})")
    nav.execute_script("window.fetch = window.original")
    # Uma falha no cálculo aparece para a pessoa e não mistura duas moléculas.
    nav.execute_script("window.svgOriginal = OCL.Molecule.prototype.toSVG; OCL.Molecule.prototype.toSVG = () => { throw new Error('teste'); }; window.consola = console.error; console.error = () => {}")
    prever("CCO")
    nav.execute_script("OCL.Molecule.prototype.toSVG = window.svgOriginal; console.error = window.consola")
    confere("Não consegui calcular" in texto("#erro-busca") and len(letras()) == 9, "falha no desenho avisa e mantém a molécula")
    por("#so-c13").click()
    confere(len(todos('#grafico .pico[data-traco="c13"]')) == 9, "e o espectro continua o dela")
    por("#com-dept").click()
    prever("CCCC[CH2]")
    confere("radical" in texto("#erro-busca"), "radical recusado")
    prever("CCO")
    confere(letras() == ["A", "B"] and texto("#erro-busca") == "", "um SMILES bom apaga o erro")


def saidas():
    exemplo("cinamato de etila")
    # O clique em baixar é observado na página, porque o arquivo iria para a pasta de downloads.
    nav.execute_script("""
        window.baixados = [];
        const clicar = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
          if (!this.download) return clicar.call(this);
          fetch(this.href).then((r) => r.blob()).then(async (b) => baixados.push([this.download, b.type, b.size, await b.slice(0, 1500).text()]));
        };
    """)
    listagem = lambda: por("#texto").get_attribute("value")
    confere(listagem().startswith("RMN de ¹³C previsto δ 167,") and "(2CH)" in listagem(), f"texto em português: {listagem()}")
    Select(por("#idioma")).select_by_value("en")
    confere(listagem().startswith("Predicted ¹³C NMR δ 167."), "texto em inglês")
    Select(por("#idioma")).select_by_value("pt")
    escrever(linha("I") + " input", "15,5")
    confere("15,5 (CH₃)." in listagem(), "o texto segue o δ corrigido")
    na_tela("#copiar").click()
    time.sleep(0.3)
    confere(texto("#aviso-copia") == "Copiado.", f"copiar ({texto('#aviso-copia')})")
    for tipo in ("png", "svg", "csv"):
        na_tela(f"#baixar-{tipo}").click()
    WebDriverWait(nav, 10).until(lambda n: n.execute_script("return window.baixados.length") >= 3)
    baixados = sorted(nav.execute_script("return window.baixados"))
    confere([b[0] for b in baixados] == [f"previsto-13C.{t}" for t in ("csv", "png", "svg")], f"arquivos {[b[0] for b in baixados]}")
    confere(all(b[2] > 300 for b in baixados), "arquivos com conteúdo")
    if len(baixados) == 3:
        confere("corrigido" in baixados[0][3] and 'fill="#fff"' in baixados[2][3], "CSV e SVG com o que se espera")
    foto("saidas")


def tela_estreita():
    nav.set_window_size(600, 1000)
    # O navegador não aceita janelas de 390 px, então a página é aberta em um quadro dessa largura.
    nav.get((RAIZ / "testes" / "estreita.html").as_uri())
    time.sleep(1.5)
    nav.switch_to.frame(0)
    for rotulo, smiles in (("cinamato", None), ("cafeina", "Cn1c(=O)c2c(ncn2C)n(C)c1=O"), ("mentol", "CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O"),
                           ("grande", COLESTEROL), ("aviso", "CC[Pt](Cl)(Cl)CC"), ("erro", "C1CC")):
        if smiles:
            prever(smiles)
        largura = nav.execute_script("return [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        confere(largura[0] <= largura[1], f"{rotulo} cabe em 390 px ({largura})")
        confere(not letras_sobrepostas("#grafico .letra"), f"{rotulo}: letras em 390 px {letras_sobrepostas('#grafico .letra')}")
        confere(all(c.is_displayed() for c in todos("#linhas-previstos .confianca")), f"{rotulo}: confiança à vista em 390 px")
        if telas:
            altura = nav.execute_script("return document.documentElement.scrollHeight")
            nav.switch_to.default_content()
            nav.execute_script("document.querySelector('iframe').style.height = arguments[0] + 'px'", altura)
            nav.set_window_size(600, altura + 200)
            time.sleep(0.3)
            por("iframe").screenshot(str(telas / f"{nome}-{rotulo}-390.png"))
            nav.switch_to.frame(0)
    nav.switch_to.default_content()


def console():
    if nome == "chrome":
        erros = [e["message"] for e in nav.get_log("browser") if e["level"] == "SEVERE" and "/Hub/js/" not in e["message"]]
        confere(not erros, f"console sem erros {erros}")


try:
    nav.set_window_size(1280, 1000)
    nav.get((RAIZ / "index.html").as_uri())
    nav.execute_script("window.erros = []; addEventListener('error', (e) => erros.push(e.message))")
    time.sleep(1)
    abertura()
    destaque()
    correcao()
    zoom()
    outras_moleculas()
    erros()
    saidas()
    confere(nav.execute_script("return window.erros") == [], "sem exceções na página")
    nav.get("about:blank")
    nav.get((RAIZ / "index.html").as_uri() + "#smiles=CC%28C%29O")
    time.sleep(1)
    if (RAIZ.parent / "Hub" / "js").is_dir():
        confere(letras() == ["A", "B"] and len(todos("#abrir-com details")) == 1, "com o Hub: #smiles= e Abrir com")
    tela_estreita()
    console()
finally:
    nav.quit()
print(f"{len(falhas)} falhas")
sys.exit(bool(falhas))

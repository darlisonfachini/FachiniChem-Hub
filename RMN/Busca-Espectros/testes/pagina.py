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
JUNTO = "1H NMR (400 MHz, CDCl3) δ 7.85 (d, 2H), 6.63 (d, 2H), 4.31 (q, 2H), 1.36 (t, 3H); 13C NMR (100 MHz, CDCl3) δ 166.8, 150.8, 131.5, 119.9, 113.7, 60.3, 14.4"
SO_H = "1H NMR (400 MHz, DMSO-d6) δ 4.32 (q, 2H), 1.35 (t, 3H)"
OUTRO = "1H NMR (400 MHz, CDCl3) δ 9.82 (s, 1H), 7.42 (m, 2H), 7.04 (d, 1H), 6.36 (s, 1H), 3.96 (s, 3H); 13C NMR (100 MHz, CDCl3) δ 191.1, 151.9, 147.3, 129.8, 127.6, 114.5, 108.9, 56.1"
BERBERINA = "150.4; 149.8; 147.7; 145.5; 143.7; 137.5; 133.0; 130.7; 126.8; 123.6; 121.4; 120.5; 120.2; 108.5; 105.5; 102.1; 62.0; 57.1; 55.2; 26.4"
MENTOL = "70,9; 50,4; 45,6; 35,0; 31,9; 25,8; 23,5; 22,3; 21,0; 16,0"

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


def preencher(**campos):
    for id_, valor in campos.items():
        nav.execute_script("arguments[0].value = arguments[1]; arguments[0].dispatchEvent(new Event('input', { bubbles: true }))",
                           por("#" + id_.replace("_", "-")), valor)


def esperar_busca():
    WebDriverWait(nav, 90).until(lambda n: not n.find_element(By.ID, "andamento").is_displayed())
    time.sleep(0.3)


def buscar(c="", h="", formula="", solvente="cdcl3"):
    preencher(sinais_c=c, sinais_h=h, formula=formula)
    if solvente is not None:
        preencher(solvente=solvente)
    clicar("#buscar")
    esperar_busca()


def exemplo(k):
    na_tela(todos("#exemplos button")[k]).click()
    esperar_busca()


def cartoes():
    return [c.text for c in todos("#cartoes .cartao")]


def linhas():
    return [linha.text for linha in todos("#linhas tr")]


def acesos():
    return [e.get_attribute("data-linhas") for e in todos("#linhas tr.aceso")]


def aberto(tipo):
    """O Firefox não deixa o selenium ver as `const` da página: quem pergunta é um script dentro dela."""
    return nav.execute_script("""const s = document.createElement("script");
        s.textContent = `document.body.dataset.aberto = Base.aberto("nmrexp", "${arguments[0]}")`;
        document.body.append(s);
        s.remove();
        return document.body.dataset.aberto === "true";""", tipo)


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
    confere(not visivel("#resultados") and not visivel("#andamento") and texto("#erro") == "", "abre sem resultado e sem erro")
    confere(len(todos("#exemplos button")) == 3, "três exemplos")
    confere(por("#solvente").get_attribute("value") == "cdcl3" and len(todos("#solvente option")) > 3, "solvente, com 'não informado'")
    confere(not todos("#abrir-com details") or (RAIZ.parent / "Hub" / "js").is_dir(), "sem o Hub, sem o botão")
    confere(not aberto("c") and not aberto("m"), "a base só abre na primeira busca")
    foto("abertura")


def formas_de_escrever():
    """Cada linha do texto "Como escrever" tem de ser lida inteira pela página."""
    formas = [d.text for d in todos("#como dd")]
    for caixa, forma, n in zip(("c", "c", "h", "h"), formas, (7, 6, 4, 4)):
        buscar(**{caixa: forma})
        lido = texto(f"#lido-{caixa}")
        confere(lido.startswith(f"Li {n} sinais.") and "Não li" not in lido and visivel("#resultados"), f"{forma!r}: {lido}")
    confere("Sem as integrais" not in texto("#lido-h"), "a segunda forma de ¹H traz as integrais")
    confere("C₈H₁₀" in cartoes()[0], f"etilbenzeno em 1º: {cartoes()[0]!r}")


def exemplo_de_carbono():
    inicio = time.time()
    exemplo(0)
    print(f"   primeira busca, com a abertura da base: {time.time() - inicio:.1f} s")
    lista = cartoes()
    confere("C₉H₁₁NO₂" in lista[0] and "Quase idêntico" in lista[0] and "7 de 7 sinais com par" in lista[0], f"benzocaína em 1º: {lista[0]!r}")
    confere(len(lista) == 12 and texto("#ver-todas").startswith("Mostrar mais"), f"{len(lista)} cartões e {texto('#ver-todas')}")
    confere(not aberto("h"), "o ¹H não é aberto sem sinais de ¹H")
    confere("Comparado com 1." in texto("#sobre") and " moléculas, em " in texto("#sobre"), texto("#sobre"))
    confere(texto("#aba-c") == "¹³C" and not visivel("#aba-h"), "só a aba de ¹³C")
    confere(len(linhas()) >= 7 and all("par" in t for t in linhas()), f"tabela: {linhas()[:2]}")
    confere(len(todos("#espelho svg .ligacao")) == 7 and len(todos("#molecula svg")) == 1, "espelho e molécula")
    enderecos = [a.get_attribute("href") for a in todos("#fontes a")]
    confere(enderecos and all(e.startswith(("https://doi.org/10.", "https://nmrshiftdb.nmr.uni-koeln.de/molecule/")) for e in enderecos), f"fontes: {enderecos[:2]}")
    confere("não prova a estrutura" in texto("#resultados"), "frase fixa")
    foto("carbono")
    clicar("#ver-todas")
    confere(len(cartoes()) > 12 and not visivel("#ver-todas"), f"todos os cartões ({len(cartoes())})")
    inicio = time.time()
    exemplo(0)
    print(f"   segunda busca: {time.time() - inicio:.1f} s")
    confere(cartoes() == lista, "a segunda busca dá a mesma lista")


def exemplos_de_hidrogenio():
    exemplo(1)
    confere("C₁₃H₁₈O₂" in cartoes()[0], f"ibuprofeno em 1º: {cartoes()[0]!r}")
    confere(visivel("#aba-h") and not visivel("#aba-c"), "só a aba de ¹H")
    confere(any("(6H)" in t for t in linhas()), f"integrais na tabela: {linhas()[:2]}")
    foto("hidrogenio")
    exemplo(2)
    confere("C₈H₈O₃" in cartoes()[0] and "¹³C: " in cartoes()[0] and "¹H: " in cartoes()[0], f"vanilina em 1º: {cartoes()[0]!r}")
    confere(visivel("#aba-h") and visivel("#aba-c"), "as duas abas")
    clicar("#aba-c")
    confere("de ¹³C em" in texto("#qual"), texto("#qual"))


def destaque_e_teclado():
    exemplo(0)
    apontar("#linhas tr[data-linhas='0'] td")
    confere(acesos() == ["0"] and todos("#espelho .pico.aceso") and todos("#espelho .ligacao.aceso"), "a linha acende o espelho")
    apontar("#titulo-sinais")
    confere(acesos() == [], "ao sair, apaga")
    clicar("#linhas tr[data-linhas='2'] td")
    apontar("#titulo-sinais")
    confere(acesos() == ["2"], f"clicar fixa {acesos()}")
    por("#linhas tr[data-linhas='3'] button").send_keys(Keys.ENTER)
    apontar("#titulo-sinais")
    confere(acesos() == ["3"], f"teclado fixa pela tabela {acesos()}")
    ActionChains(nav).send_keys(Keys.ESCAPE).perform()
    confere(acesos() == [], "Esc solta")
    clicar("#cartoes .cartao:nth-child(3)")
    confere(texto("#qual").startswith("3º da lista"), texto("#qual"))
    todos("#cartoes .cartao")[1].send_keys(Keys.ENTER)
    time.sleep(0.3)
    confere(texto("#qual").startswith("2º da lista") and nav.execute_script("return document.activeElement.classList.contains('cartao')"), "teclado escolhe o cartão e o foco fica nele")


def entrada():
    nav.refresh()
    time.sleep(1)
    clicar("#buscar")
    confere("Cole os sinais" in texto("#erro") and not visivel("#resultados"), f"entrada vazia: {texto('#erro')}")
    buscar("não medi nada")
    confere("Cole os sinais" in texto("#erro") and "Não achei sinais" in texto("#lido-c"), f"texto sem sinal: {texto('#lido-c')}")
    buscar("77,16")
    confere("Cole os sinais" in texto("#erro"), "só o sinal do solvente não é um espectro")
    buscar(MENTOL, formula="C10X")
    confere("Não entendi a fórmula" in texto("#erro") and por("#formula").get_attribute("aria-invalid") == "true", texto("#erro"))
    buscar(MENTOL, formula="c10h20o" .upper())
    confere(all("C₁₀H₂₀O" in t for t in cartoes()), f"com a fórmula, só ela: {len(cartoes())} cartões")
    buscar(MENTOL, formula="C99H20O")
    confere("não tem molécula C₉₉H₂₀O" in texto("#erro") and not visivel("#resultados"), texto("#erro"))
    buscar("166,8; 150,8; 131,5; 119,9; 113,7; 77,2; 60,3; 14,4; abc 12x")
    confere("77,2" in texto("#lido-c") and "C₉H₁₁NO₂" in cartoes()[0], f"sinal do solvente na lista: {texto('#lido-c')}")
    confere(any("solvente ou água" in t for t in linhas()), "e ele aparece como do solvente na tabela")
    buscar(JUNTO, solvente=None)
    confere(por("#sinais-h").get_attribute("value").startswith("1H NMR") and visivel("#aba-c") and visivel("#aba-h"), "texto com os dois núcleos preenche as duas caixas")
    # Outro composto colado por cima: o ¹H do primeiro não pode ficar.
    preencher(sinais_c=OUTRO)
    clicar("#buscar")
    esperar_busca()
    confere("C₈H₈O₃" in cartoes()[0] and "9.82" in por("#sinais-h").get_attribute("value"), f"o segundo texto troca as duas caixas: {cartoes()[0]!r}")
    buscar(SO_H, h="7,85 (d, 2H)")
    confere("Troque de caixa" in texto("#erro") and "é de ¹H" in texto("#lido-c"), f"¹H na caixa de ¹³C: {texto('#erro')}")
    preencher(sinais_h="1,20 (t, 3H)")
    preencher(sinais_c=OUTRO)
    confere("Confira se são do mesmo composto" in texto("#lido-c"), "aviso quando a outra caixa tem outros sinais")
    buscar(BERBERINA, formula="C20H18NO4+", solvente="dmso")
    confere("C₂₀H₁₈NO₄" in cartoes()[0], f"íon pela fórmula: {cartoes()[0]!r}")
    buscar(SO_H, solvente=None)
    confere(por("#sinais-c").get_attribute("value") == "" and por("#sinais-h").get_attribute("value") != "", "texto de ¹H vai para a caixa de ¹H")
    confere(por("#solvente").get_attribute("value") == "dmso", "o solvente vem do texto")
    buscar(h="7,85; 6,63; 4,31; 1,36")
    confere("Sem as integrais" in texto("#lido-h") and len(cartoes()) > 0, texto("#lido-h"))
    # Um segundo clique cancela a busca que estava andando.
    preencher(sinais_c=MENTOL, sinais_h="", formula="")
    nav.execute_script("const f = document.querySelector('#form'); f.requestSubmit(); f.requestSubmit(); setTimeout(() => f.requestSubmit(), 150)")
    time.sleep(0.4)
    esperar_busca()
    confere("C₁₀H₂₀O" in cartoes()[0], f"cliques repetidos: {cartoes()[0]!r}")


def relatorio():
    exemplo(2)
    relato = por("#texto").get_attribute("value")
    confere(relato.startswith("Busca de espectros parecidos") and "1º C8H8O3" in relato and "https://doi.org/" in relato and "não prova" in relato, "lista em texto")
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
    confere(arquivo == "espectros-parecidos.csv" and "posicao;formula;smiles" in conteudo, f"CSV {arquivo}")


def tela_estreita():
    nav.set_window_size(600, 1000)
    # O navegador não aceita janelas de 390 px, então a página é aberta em um quadro dessa largura.
    nav.get((RAIZ / "testes" / "estreita.html").as_uri())
    time.sleep(1.5)
    nav.switch_to.frame(0)
    for rotulo in ("abertura", "carbono", "ambos", "erro"):
        if rotulo in ("carbono", "ambos"):
            exemplo(0 if rotulo == "carbono" else 2)
        if rotulo == "erro":
            buscar(MENTOL, formula="C99H20O")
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
    for etapa in (exemplo_de_carbono, formas_de_escrever, exemplos_de_hidrogenio, destaque_e_teclado, relatorio):
        etapa()
    confere(nav.execute_script("return window.erros") == [], f"sem erros na página {nav.execute_script('return window.erros')}")
    entrada()
    if (RAIZ.parent / "Hub" / "js").is_dir():
        nav.refresh()
        time.sleep(1)
        exemplo(0)
        confere(bool(todos("#abrir-com *")), "com o Hub: aparece o Abrir com")
    tela_estreita()
    console()
finally:
    nav.quit()
print(f"{len(falhas)} falhas")
sys.exit(bool(falhas))

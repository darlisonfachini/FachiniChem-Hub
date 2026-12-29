"""Confere a aba Preparar no navegador, com respostas falsas no lugar do OPSIN e do PubChem.

python testes/pagina.py chrome|firefox [pasta das telas]
Precisa de selenium e do driver do navegador no PATH. CHROME e FIREFOX podem apontar para o executável.
"""
import os
import pathlib
import shutil
import sys
import time

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait

nome = sys.argv[1]
raiz = pathlib.Path(__file__).resolve().parents[1]
telas = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
if nome == "chrome":
    opcoes = webdriver.ChromeOptions()
    for a in ("--headless=new", "--no-sandbox", "--hide-scrollbars", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"):
        opcoes.add_argument(a)
    if os.environ.get("CHROME"):
        opcoes.binary_location = os.environ["CHROME"]
    nav = webdriver.Chrome(options=opcoes, service=webdriver.ChromeService(shutil.which("chromedriver")))
else:
    opcoes = webdriver.FirefoxOptions()
    opcoes.add_argument("-headless")
    if os.environ.get("FIREFOX"):
        opcoes.binary_location = os.environ["FIREFOX"]
    nav = webdriver.Firefox(options=opcoes, service=webdriver.FirefoxService(shutil.which("geckodriver")))

REDE = """
window.pedidos = [];
const banco = {
  'ethylbenzene': 'C(C)C1=CC=CC=C1', '100-41-4': 'CCC1=CC=CC=C1', 'YNQLUTRBYVCPMQ-UHFFFAOYSA-N': 'CCC1=CC=CC=C1',
  'benzoic acid': 'C(C1=CC=CC=C1)(=O)O', 'hexaamminecobalt(III) chloride': 'N.N.N.N.N.N.[Cl-].[Cl-].[Cl-].[Co+3]', 'duplo': ['CCCO', 'CC(C)O', 'CCC'],
};
window.fetch = async (url) => {
  const valor = decodeURIComponent(url.match(/(?:ws|name|inchikey)\\/([^/]+?)(?:\\.json|\\/property.*)$/)[1]);
  const opsin = url.includes('ebi.ac.uk');
  pedidos.push((opsin ? 'OPSIN ' : 'PubChem ') + valor);
  const achado = banco[valor];
  if (!achado || (opsin && Array.isArray(achado))) return { ok: false, status: 404, json: async () => ({}) };
  const corpo = opsin ? { status: 'SUCCESS', smiles: achado }
    : { PropertyTable: { Properties: [achado].flat().map((SMILES) => ({ SMILES, IUPACName: 'nome de ' + SMILES })) } };
  return { ok: true, status: 200, json: async () => corpo };
};
window.erros = [];
window.addEventListener('error', (e) => erros.push(e.message));
window.addEventListener('unhandledrejection', (e) => erros.push(String(e.reason)));
"""
MOL = "OCL.Molecule.fromSmiles('CCc1ccccc1').toMolfile()"
falhas = []


def confere(certo, oque):
    print("ok    " if certo else "FALHOU", oque)
    if not certo:
        falhas.append(oque)


def por(css):
    return nav.find_element(By.CSS_SELECTOR, css)


def quando(condicao, segundos=10):
    try:
        return WebDriverWait(nav, segundos, 0.1).until(lambda _: condicao())
    except Exception:  # a conferência que vem depois diz o que faltou
        return False


def campo(rotulo):
    return next(e for e in nav.find_elements(By.CSS_SELECTOR, "form label") if e.text.startswith(rotulo)).find_element(By.CSS_SELECTOR, "input, select")


def por_valor(rotulo, valor):
    e = campo(rotulo)
    if e.tag_name == "select":  # digitar depressa junta esta escolha com a anterior no Firefox
        next(o for o in e.find_elements(By.TAG_NAME, "option") if o.text.startswith(valor)).click()
        return
    e.clear()
    e.send_keys(valor)


def modo(nome_do_modo):
    next(b for b in nav.find_elements(By.CSS_SELECTOR, "form .menu button") if b.text == nome_do_modo).click()


def pesquisar(valor):
    por("#reagente").clear()
    por("#reagente").send_keys(valor)
    por("#pesquisar").click()


def calcular():
    por("form [type=submit]").click()
    return por("#saida").text


def massa():
    return por("#massa-molar").get_property("value")


nav.set_window_size(1366, 1000)
nav.get((raiz / "testes" / "testes.html").as_uri())
quando(lambda: "falhas" in por("#resumo").text, 30)
confere(por("#resumo").text.endswith(" 0 falhas"), por("#resumo").text)
for item in nav.find_elements(By.CSS_SELECTOR, "#lista li"):
    if item.text.startswith("FALHOU"):
        print(item.text)

nav.get((raiz / "index.html").as_uri())
nav.execute_script(REDE)

modo("Pesar sólido")
pesquisar("[Co(NH3)6]Cl3")
confere(massa() == "267,469", "fórmula de complexo: " + por(".achado").text)
por_valor("Massa pesada", "0,5")
por_valor("Volume", "100")
r = calcular()
confere("0,01869 mol/L" in r and "5 g/L" in r, "concentração do complexo: " + r)
if telas:
    nav.save_screenshot(str(telas / f"{nome}-pesar.png"))
por_valor("Massa pesada", "")
campo("Massa pesada").clear()
por_valor("Concentração", "0,1")
confere("2,675 g" in calcular(), "massa a pesar: " + por("#saida").text)
campo("Volume").clear()
confere("só um valor" in calcular() + por("form").text, "dois em branco são recusados")
por_valor("Volume", "100")

modo("Diluir")
confere(massa() == "267,469", "o reagente continua ao trocar de modo")
for k, v in (("C₁", "0,1"), ("C₂", "0,01"), ("V₂", "50")):
    por_valor(k, v)
r = calcular()
confere("V₁ = 5,000 mL" in r and "26,75 g/L" in r, "diluir o complexo: " + r)
if telas:
    nav.save_screenshot(str(telas / f"{nome}-diluir.png"))
por("#reagente").send_keys(Keys.CONTROL, "a", Keys.NULL, Keys.BACKSPACE)
confere(massa() == "", "apagar o reagente apaga a massa dele")
r = calcular()
confere("V₁ = 5,000 mL" in r and "g/L" not in r, "diluir sem reagente")
por_valor("Unidade de C₂", "g/L")
confere("Pesquise o reagente" in calcular() + por("form").text, "unidades diferentes pedem a massa molar")
por("#massa-molar").send_keys("100")
por_valor("C₂", "1")
confere("V₁ = 5,000 mL" in calcular(), "massa molar escrita à mão: " + por("#saida").text)

for forma in ("etilbenzeno", "CCc1ccccc1", "InChI=1S/C8H10/c1-2-8-6-4-3-5-7-8/h3-7H,2H2,1H3", "YNQLUTRBYVCPMQ-UHFFFAOYSA-N", "100-41-4"):
    pesquisar("NaCl")
    pesquisar(forma)
    confere(quando(lambda: massa() == "106,168"), f"lê {forma}: " + por(".achado").text)
confere(nav.execute_script("return pedidos.length") > 0, "nome e CAS usam a rede")
pesquisar("hexaamminecobalt(III) chloride")
confere(quando(lambda: massa() == "267,469"), "complexo pelo nome: " + por(".achado").text)
por("#reagente").clear()
por("#reagente").send_keys("CuSO4.5H2O", Keys.ENTER)
confere(massa() == "249,677" and not por("#saida").is_displayed(), "Enter pesquisa sem calcular")
pesquisar("duplo")
confere(quando(lambda: len(nav.find_elements(By.CSS_SELECTOR, ".busca-opcoes button")) == 2), "duas composições para escolher")
nav.find_elements(By.CSS_SELECTOR, ".busca-opcoes button")[1].click()
confere(massa() == "44,097", "escolher a segunda: " + por(".achado").text)
pesquisar("nada disso")
confere(quando(lambda: "massa molar" in por(".achado").text) and massa() == "", "não achou: " + por(".achado").text)
nav.execute_script("""
  const dados = new DataTransfer();
  dados.items.add(new File([%s], 'x.mol'));
  document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: dados, bubbles: true, cancelable: true }))""" % MOL)
confere(quando(lambda: massa() == "106,168"), "arrastar um MOL: " + por(".achado").text)

modo("Medir líquido")
valor = lambda rotulo: campo(rotulo).get_property("value")
pesquisar("HCl")
por_valor("Teor", "28")
confere(valor("Densidade") == "1,135" and "Laliberté" in por("#fonte-densidade").text and "25 °C" in por("#fonte-densidade").text, "densidade do HCl 28%: " + por("#fonte-densidade").text)
por_valor("Concentração", "0,1")
por_valor("Volume final", "250")
r = calcular()
confere("Medir 2,868 mL" in r and "8,716 mol/L" in r, "HCl 28%: " + r)
if telas:
    nav.save_screenshot(str(telas / f"{nome}-medir.png"))
por_valor("Densidade", "1,14")
confere("você escreveu" in por("#fonte-densidade").text, "densidade do rótulo")
por_valor("Teor", "37")
confere(valor("Densidade") == "1,14", "a densidade escrita fica")
campo("Densidade").send_keys(Keys.CONTROL, "a", Keys.NULL, Keys.BACKSPACE)
por_valor("Teor", "45")
confere(valor("Densidade") == "" and "rótulo" in por("#fonte-densidade").text, "sem valor acima do teor conhecido")
por_valor("Tipo de teor", "% m/v")
confere(not nav.find_elements(By.CSS_SELECTOR, "#fonte-densidade")[0].is_displayed(), "% m/v não pede densidade")
confere("mL" in calcular(), "% m/v calcula: " + por("#saida").text)
por_valor("Tipo de teor", "% v/v")
por_valor("Teor", "70")
pesquisar("etanol")
confere(valor("Densidade") == "0,786" and "pubchem" in por("#fonte-densidade a").get_attribute("href"), "% v/v usa o líquido puro: " + por("#fonte-densidade").text)
confere("11,94 mol/L" in calcular(), "etanol 70% v/v: " + por("#saida").text)
modo("Medir líquido")
confere(valor("Teor") == "100" and valor("Densidade") == "0,786", "líquido puro já vem com 100%")
modo("Pesar sólido")
confere("Medir líquido" in por(".achado").text, "avisa que etanol se mede")
pesquisar("HCl")
modo("Converter")
por_valor("Concentração", "1")
confere("36,46 g/L" in calcular(), "converter: " + por("#saida").text)
por_valor("De", "mg/L")
confere(not por("#reagente").is_displayed(), "sem mol, sem o reagente")

for i in range(1, 4):
    por(f"#aba{i}").click()
    confere(not nav.find_elements(By.CSS_SELECTOR, "#reagente"), "aba sem o campo novo: " + por("form h2").text)
por("#aba0").click()
confere(por("form h2").text == "Diluir", "voltar a Preparar")
confere(nav.execute_script("return erros") == [], f"sem erros {nav.execute_script('return erros')}")
for largura in (1366, 500):
    nav.set_window_size(largura, 900)
    for m in ("Pesar sólido", "Medir líquido", "Diluir"):
        modo(m)
        sobra = nav.execute_script("return document.documentElement.scrollWidth - innerWidth")
        confere(sobra <= 0, f"{m} cabe em {largura} px ({sobra})")
nav.quit()
print(len(falhas), "falhas")
sys.exit(bool(falhas))

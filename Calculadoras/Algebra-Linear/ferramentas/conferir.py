"""Teste local de interface. Requer Playwright com Chrome e Firefox."""
from pathlib import Path
from playwright.sync_api import sync_playwright

raiz = Path(__file__).resolve().parents[1]


def verificar(navegador):
    erros = []
    contexto = navegador.new_context(offline=True)
    contexto.set_default_timeout(30000)
    abas = []
    for arquivo in ['index.html','testes/testes.html','testes/base.html']:
        aba = contexto.new_page()
        aba.on('pageerror', lambda e: erros.append(str(e)))
        aba.on('console',lambda msg: erros.append(msg.text[:160]) if msg.type=='error' else None)
        aba.set_default_timeout(65000)
        aba.goto((raiz / arquivo).as_uri())
        abas.append(aba)
    tela = abas[0]
    tela.set_default_timeout(60000)
    def botao(nome):
        tela.get_by_role('button', name=nome, exact=True).first.click()

    def ver(texto):
        tela.get_by_text(texto, exact=False).first.wait_for()

    tela.fill('#expressao','1+1')
    tela.press('#expressao','Enter')
    botao('Cancelar')
    ver('Conta cancelada')
    tela.fill('#expressao','')
    tela.fill('#A-1-1','1')
    tela.press('#A-1-1','Enter')
    assert tela.locator('#A-1-2').evaluate('e=>document.activeElement===e')
    botao('Alternar entre células e texto de A')
    tela.locator('textarea:visible').fill('{{1,2,3},{4,5,6},{7,2,9}}')
    botao('Alternar entre células e texto de A')
    tela.wait_for_function("()=>document.getElementById('A-3-3')?.value==='9'")
    assert tela.input_value('#A-3-3')=='9'
    print('Grade OK')
    def calcular(texto):
        tela.fill('#expressao',texto)
        tela.press('#expressao','Enter')
        tela.locator('article').first.wait_for()
        tela.wait_for_function("()=>document.querySelector('#cancelar').hidden")
        assert not tela.inner_text('#erro'), tela.inner_text('#erro')
        return tela.locator('article').first

    artigo = calcular('A^2')
    botao('Abrir todos')
    artigo.locator('details .formula').first.wait_for()
    assert artigo.evaluate('e=>e.resposta.partes[0].linhas[0][0]')=='30'
    print('Potência OK')
    def ir(nome):
        tela.locator('a[href="#'+nome+'"]').click()
        tela.locator('a[aria-current][href="#'+nome+'"]').wait_for()
    ir('determinantes')
    tela.select_option('select','Sarrus')
    botao('Calcular determinante')
    tela.locator('article').first.get_by_text('Determinante',exact=True).wait_for()
    assert tela.locator('article').first.evaluate('e=>e.resposta.partes[0].texto')=='-36'
    ir('operacoes')
    print('Sarrus OK')
    ir('sistemas')
    botao('Colar equações')
    tela.fill('textarea','2x+y=3\nx+2y=3')
    botao('Resolver sistema')
    ver('solução única')
    ir('operacoes')
    print('Sistema OK')
    ir('autovalores')
    botao('Autovetores')
    ver('Aproximado')
    assert tela.locator('article').first.evaluate('e=>e.resposta.confere')
    ir('operacoes')
    print('Autovetores OK')
    artigo = calcular('{{1,2},{3,4}}*X={{5,6},{7,8}}')
    ver('X tem solução única')
    assert artigo.evaluate('e=>e.resposta.partes[0].linhas[0][0]')=='-3'
    print('Equação matricial OK')
    botao('Limpar A')
    botao('Desfazer')
    assert tela.input_value('#A-1-1')=='1'
    botao('Refazer')
    assert tela.input_value('#A-1-1')==''
    botao('Desfazer')
    artigo = calcular('inversa(A)')
    tela.get_by_label('Mostrar em decimais').check()
    assert '{,}' in artigo.locator('.parte .formula').first.get_attribute('data-latex')
    tela.get_by_label('Mostrar em decimais').uncheck()
    for formato in ['LaTeX','Texto','MathML']:
        artigo.get_by_label('Formato de cópia').first.select_option(formato)
        assert artigo.evaluate('(e,f)=>Acabamento.paraCopiar(e.resposta.partes[0],f)',formato)
    print('Cópia, decimais e desfazer OK')
    botao('Limpar resultados')
    tela.fill('#expressao','2A+3B')
    tela.fill('#B-1-1','1')
    tela.fill('#B-2-2','1')
    tela.fill('#B-3-3','1')
    pasta = raiz/'docs'/'capturas'
    pasta.mkdir(parents=True,exist_ok=True)
    for largura in [1366,390]:
        tela.set_viewport_size(dict(width=largura,height=912))
        for pagina in ['operacoes','sistemas','determinantes','autovalores']:
            ir(pagina)
            if pagina=='sistemas':
                if tela.locator('textarea').count():
                    botao('Usar grade')
                for c,v in zip(tela.locator('td input').all(),[2,-2,1,-3,1,3,-2,1,3,-1,-1,2]):
                    c.fill(str(v))
            tela.evaluate('window.scrollTo(0,0)')
            tela.evaluate('document.fonts.ready')
            print(largura,pagina,tela.evaluate('document.body.scrollWidth'))
            if navegador.browser_type.name=='chromium':
                tela.screenshot(path=pasta/f'{pagina}-{largura}.png',full_page=True)
            assert tela.evaluate('document.body.scrollWidth<=innerWidth')
    ir('operacoes')
    assert not tela.locator('.ML__error').count()
    def ler_opcoes(seletor):
        controle = tela.locator(seletor).first
        nomes = controle.locator('option').all_text_contents()
        for i in range(len(nomes)):
            controle.select_option(index=i)
        print(nomes)
    tela.set_viewport_size(dict(width=1366,height=912))
    ler_opcoes('#area select')
    ir('sistemas')
    ler_opcoes('#area select')
    ir('determinantes')
    ler_opcoes('#area select')
    ir('operacoes')
    tela.get_by_label('Mostrar em decimais').check()
    ler_opcoes('select[aria-label="Formato decimal"]')
    ler_opcoes('select[aria-label="Precisão"]')
    tela.get_by_label('Mostrar em decimais').uncheck()
    exemplos = [
        'det(A)','posto(A)','triangular(A)','inversa(A)','lu(A)',
        'cholesky({{2,1},{1,2}})','qr({{2,1},{1,2}})','autovalores({{2,1},{1,2}})',
        'autovalores(A)','autovalores({{0,-1},{1,0}})','jordan({{3,1},{-1,1}})',
        'svd({{2,1},{1,2}})','pseudoinversa({{1,2},{2,4},{3,6}})',
        'exp({{2,1},{1,2}})','{{2,1},{1,2}}^(1/2)','{{2,1},{1,2}}^n',
        'hnf(A)','lll(A)','2A+3B']
    for expressao in exemplos:
        artigo = calcular(expressao)
        assert artigo.evaluate('e=>e.pedido.texto')==expressao
        print(expressao,artigo.locator('.parte .formula').evaluate_all("els=>els.map(e=>e.getAttribute('aria-label')).join(' ')")[:125])
        artigo.get_by_text('Abrir todos',exact=True).click()
        artigo.locator('details .formula').first.wait_for()
        erros_tex = artigo.locator('.ML__error').all_text_contents()
        assert not erros_tex,(expressao,erros_tex)
    ir('sistemas')
    for texto,metodo in [('2x-2y+z=-3\nx+3y-2z=1\n3x-y-z=2','Gauss'),
                         ('x+y=1\nx+2y=2\nx+3y=2','Mínimos quadrados'),
                         ('x+2y=3\n2x+4y=7','Gauss')]:
        if not tela.locator('textarea').count():
            botao('Colar equações')
        tela.fill('textarea',texto)
        tela.select_option('#area select',metodo)
        botao('Resolver sistema')
        tela.wait_for_function("()=>document.querySelector('#cancelar').hidden")
        assert not tela.inner_text('#erro')
        print(artigo.locator('.parte .formula').evaluate_all("els=>els.map(e=>e.getAttribute('aria-label'))"),artigo.locator('p').all_text_contents()[:2])
    ir('operacoes')
    botao('Limpar resultados')
    tela.fill('#A-1-2','?')
    botao('Transposta de A')
    tela.locator('#A-1-2[aria-invalid]').wait_for()
    tela.fill('#A-1-2','2')
    tela.fill('#expressao','svd(A)')
    tela.evaluate("()=>{document.querySelector('#expressao').form.requestSubmit();document.getElementById('cancelar').click()}")
    ver('Conta cancelada')
    assert tela.locator('article').count()==0
    print('Cancelamento e erros OK')
    for aba in abas[1:]:
        aba.wait_for_function("()=>document.querySelector('#resumo').innerText.match(/falhas|FALHOU/)")
        print(aba.inner_text('#resumo'))
        if ' 0 falhas' not in aba.inner_text('#resumo'):
            raise AssertionError(aba.inner_text('body')[:1200])
    assert not erros, erros
    print('Interface OK', navegador.version)
    navegador.close()


with sync_playwright() as p:
    verificar(p.chromium.launch(channel='chromium'))
    verificar(p.firefox.launch())

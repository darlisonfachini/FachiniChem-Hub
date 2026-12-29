"""Teste opcional da interface offline com Playwright, executado a partir da pasta da ferramenta."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b=p.firefox.launch() if 'firefox' in sys.argv else p.chromium.launch(channel='chromium')
    t=b.new_page(offline=True,viewport={'width':390,'height':850})
    t.on('pageerror',lambda e:print('ERRO',e))
    t.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
    assert not t.locator('#tipo').count()
    assert not t.locator('form nav').count()
    endereco=t.url
    teclas=t.locator('#teclas button').all_text_contents()
    assert set('sen cos tan eˣ ° ∫ ∫ₐᵇ ∬ ∭ df df/dt'.split())<=set(teclas)
    assert not set(list('0123456789·÷π()')+['a/b']).intersection(t.locator('form button').all_text_contents())
    assert not t.locator('#teclas [aria-pressed=true]').count()
    assert teclas[-8:]==['df','∂/∂x','d/dx','df/dt','∫','∫ₐᵇ','∬','∭']
    for largura in [1200,390]:
        t.set_viewport_size({'width':largura,'height':850})
        alturas=t.locator('#teclas button').evaluate_all('itens=>itens.map(i=>i.offsetTop)')
        assert len(set(alturas[-8:]))==1 and alturas[-9]<alturas[-8]
    assert t.evaluate('document.documentElement.scrollWidth')==390
    t.wait_for_function("document.querySelector('#estado').textContent==='Pronto'",timeout=150000)
    def campo(f):
        t.locator('#campo').evaluate("(c,v)=>{c.value=v;c.dispatchEvent(new Event('input'))}",f)
    campo('x^2')
    t.click('[type=submit]')
    t.wait_for_function("document.querySelector('#erro').textContent.includes('operação')")
    assert t.locator('#leitura').is_hidden()
    campo('')
    for nome in ['∫','∬','∭','d/dx','∂/∂x','df']:
        t.get_by_role('button',name='Tecla '+nome,exact=True).click()
        v=t.locator('#campo').evaluate('c=>c.value')
        print('vazio',nome,v)
        assert v.count('\\int')=={'∫':1,'∬':2,'∭':3}.get(nome,0)
    assert not v
    t.get_by_role('button',name='Tecla df',exact=True).click()
    t.set_viewport_size({'width':1200,'height':850})
    for nome,f,esperado in [('df','x^2y','∂f/∂x'),('df/dt','x^2y','-0,6074188'),('d/dx','x^2','Exata 2'),('∂/∂x','x^2y','Exata 2'),('∫','x^2','Confere'),('∫ₐᵇ','x','0,5'),('∬','xy','0,25'),('∭','xyz','0,125')]:
        campo(f)
        t.get_by_role('button',name='Tecla '+nome,exact=True).click()
        v=t.locator('#campo').evaluate('c=>c.value')
        print(nome,v)
        if nome in ('∫ₐᵇ','∬','∭'):
            assert v.count('\\int')=={'∫ₐᵇ':1,'∬':2,'∭':3}[nome]
            import re
            campo(re.sub(r'([_^])\{\\placeholder(?:\[[^\]]*\])?\{[^}]*\}\}',lambda m:m[1]+('0' if m[1]=='_' else '1'),v))
        t.click('[type=submit]')
        t.wait_for_function("document.querySelector('#erro').textContent || document.querySelector('#saida section')",timeout=90000)
        print(t.inner_text('#erro'),t.inner_text('#saida')[:95])
        assert t.url==endereco
        assert esperado in t.inner_text('#saida')
    campo('')
    t.get_by_role('button',name='Tecla θ',exact=True).click()
    assert t.evaluate("document.activeElement?.id")=='campo'
    t.keyboard.type('+1')
    assert '+1' in t.locator('#campo').evaluate('c=>c.value')
    campo('\\int \\operatorname{sen}(x^2)\\,dx')
    t.click('[type=submit]')
    t.wait_for_function("document.querySelector('#saida section')",timeout=90000)
    assert 'Fresnel' in t.inner_text('#saida')
    # Forçar divergência entre exata e numérica para validar o aviso na tela
    t.evaluate("""() => {
      const orig = Motor.pedir;
      Motor.pedir = async (p) => {
        const r = await orig(p);
        if (p.acao === 'resolver') {
          r.confere = false;
          r.pares = [[2, 9]];
        }
        return r;
      };
    }""")
    campo('\\frac{d}{dx}(x^2)')
    t.click('[type=submit]')
    t.wait_for_function("document.querySelector('#saida section')",timeout=90000)
    assert 'Expressão sem confirmação' in t.inner_text('#saida')
    assert 'Os métodos divergem' in t.inner_text('#saida')
    assert not t.locator('#saida .exata').count()
    b.close()

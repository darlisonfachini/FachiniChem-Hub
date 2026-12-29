import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'motor'))
import atender

class RevisaoFinal(unittest.TestCase):
    """Erros achados na última revisão. Valores esperados calculados à mão."""
    def conta(self, f, modo, valores=None, **campos):
        return atender.ACOES['resolver'](dict(arvore=f,modo=modo,valores=valores or {},campos=campos))

    def definida(self, f, a, b, valores=None):
        return self.conta(f,'Definida',valores,v0='x',a0=a,b0=b)

    def test_definida_com_modulo(self):
        infinito = 'PositiveInfinity'
        for f,a,b,n in [(['Abs','x'],-1,2,5/2),(['Abs','x'],2,-1,-5/2),(['Abs',['Subtract','x',1]],0,3,5/2),
                        (['Abs',['Sin','x']],0,['Multiply',2,'Pi'],4),
                        (['Exp',['Negate',['Abs','x']]],['Negate',infinito],infinito,2)]:
            r = self.definida(f,a,b)
            self.assertTrue(r.get('confere'),f)
            self.assertAlmostEqual(r['pares'][0][1],n,7)
        dupla = dict(v0='y',a0=0,b0=1,v1='x',a1=0,b1=1)
        self.assertAlmostEqual(self.conta(['Abs',['Subtract','x','y']],'Dupla',**dupla)['pares'][0][1],1/3,7)

    def test_zero_com_resto_de_arredondamento(self):
        r = self.conta(['Sqrt',['Subtract',1,['Square','x']]],'Indefinida',v0='x')
        self.assertTrue(r['confere'])
        import operacoes
        self.assertFalse(operacoes.perto(0,1e-9))
        self.assertFalse(operacoes.perto(1e-15,3e-15))

    def test_primitiva_com_parametro(self):
        f = ['Divide',1,['Add',['Square','x'],['Square','a']]]
        r = self.conta(f,'Indefinida',v0='x')
        self.assertNotIn('cases',r['exata'])
        self.assertEqual(r['condicao'],'Vale para a ≠ 0.')
        self.assertFalse([p for g in r['grupos'] for p in g[1] if ' i ' in p['depois']+p['formula']])
        r = self.conta(f,'Indefinida',{'a':'0'},v0='x')
        self.assertEqual(r['exata'],r'- \frac{1}{x} + C')
        self.assertTrue(r['confere'])
        r = self.conta(['Multiply',['Exp',['Multiply','a','x']],['Cos',['Multiply','b','x']]],'Indefinida',v0='x')
        self.assertNotIn('cases',r['exata'])

    def test_trocas_encadeadas_tem_letras_diferentes(self):
        r = self.conta(['Divide',1,['Add',['Exp','x'],1]],'Indefinida',v0='x')
        passos = r['grupos'][0][1]
        letras = [p['escolhas'][0][0] for p in passos if p['regra']=='Substituição']
        self.assertEqual(letras,['u','w'])
        self.assertEqual(passos[0]['depois'],passos[1]['antes'])
        r = self.conta(['Multiply','u',['Cos','u']],'Indefinida',v0='u')
        self.assertEqual(r['grupos'][0][1][0]['escolhas'][0],['p','u'])

    def test_resposta_e_a_dos_cartoes(self):
        r = self.conta(['Divide',['Add',['Square','x'],1],'x'],'Indefinida',v0='x')
        self.assertIn(r'\left|{x}\right|',r['exata'])
        self.assertNotIn('Ajustar a constante',[p['regra'] for p in r['grupos'][0][1]])

    def test_derivada_do_modulo(self):
        self.assertEqual(self.conta(['Ln',['Abs','x']],'Ordinária',v='x',ordem='1')['exata'],r'\frac{1}{x}')
        r = self.conta(['Abs','x'],'Ordinária',{'x':'0'},v='x',ordem='1')
        self.assertNotIn('pares',r)

    def test_ponto_inicial_dentro_do_dominio(self):
        raiz = ['Sqrt',['Subtract','x',20]]
        self.assertTrue(self.conta(raiz,'Ordinária',v='x',ordem='1')['confere'])
        self.assertTrue(self.conta(raiz,'Indefinida',v0='x')['confere'])
        r = self.definida(['Square','x'],'a','b')
        self.assertNotEqual(r['valores']['a'],r['valores']['b'])
        self.assertAlmostEqual(r['pares'][0][1],7/3)
        gas = ['Divide',['Multiply','n','R','T'],['Subtract','V',['Multiply','n','b']]]
        self.assertTrue(self.conta(gas,'Parcial',v='T')['confere'])

class Tela(unittest.TestCase):
    def test_linhas(self):
        self.assertEqual(atender.entender(dict(arvore=['Derivative','x',2]))['linhas'],2)
    def conta(self, f, modo='Ordinária', valores=None, **campos):
        return atender.ACOES['resolver'](dict(arvore=f,modo=modo,valores=valores or {},campos=campos))

    def test_ordem(self):
        for n in (1,2,10):
            r=self.conta(['Power','x',2],v='x',ordem=str(n))
            self.assertEqual(r['pares'][0],[2 if n<3 else 0]*2)
        for n in ('0','11'):
            with self.assertRaises(ValueError):
                self.conta('x',v='x',ordem=n)
    def test_total(self):
        f=['Multiply',['Power','x',2],'y']
        self.assertEqual(self.conta(f,'Total df')['pares'],[[2,2],[1,1]])
        r=self.conta(f,'Total df/dt',xt=['Cos','t'],yt=['Sin','t'])
        self.assertAlmostEqual(r['pares'][0][1],-0.607418796,8)
        self.assertEqual(self.conta(['Multiply',['Power','x',2],['Power','y',3]],'Parcial',{'x':2},v='y,x')['pares'],[[12,12]])
    def test_simples(self):
        for a,b,n in [(0,1,1),(1,0,-1),(1,1,0)]:
            r=self.conta(['Multiply','x',['Exp','x']],'Definida',v0='x',a0=a,b0=b)
            self.assertAlmostEqual(r['pares'][0][1],n)
            self.assertTrue(r['confere'])
        for n in (1,2):
            r=self.conta(['Divide',1,['Power','x',n]],'Definida',v0='x',a0=-1,b0=1)
            self.assertIn('diverge',r['aviso'])
        r=self.conta(['Divide',1,'x'],'Indefinida',v0='x')
        self.assertTrue(r['confere'])
        self.assertIn('+ C',r['exata'])
    def test_multiplas(self):
        dupla=dict(v0='y',a0=['Square','x'],b0='x',v1='x',a1=0,b1=1)
        r=self.conta(['Add','x','y'],'Dupla',**dupla)
        self.assertAlmostEqual(r['pares'][0][1],3/20)
        self.assertEqual(len(r['grupos']),2)
        with self.assertRaises(ValueError):
            self.conta(1,'Dupla',**dict(dupla,b1='y'))
        tripla=dict(v0='z',a0=0,b0=1,v1='y',a1=0,b1=2,v2='x',a2=0,b2=3)
        self.assertAlmostEqual(self.conta(['Multiply','x','y','z'],'Tripla',**tripla)['pares'][0][1],4.5)
        tripla.update(b0=['Subtract',1,'x','y'],b1=['Subtract',1,'x'],b2=1)
        self.assertAlmostEqual(self.conta(1,'Tripla',**tripla)['pares'][0][1],1/6)
    def test_graficos(self):
        r=self.conta(['Square','x'],v='x',ordem='1')
        self.assertEqual(r['grafico']['linhas'][1][-1],[10,20])
        r=self.conta(['Multiply','x','y'],'Parcial',v='x')
        self.assertEqual(r['grafico']['grades'][1][-1][-1],10)
        r=self.conta(1,'Dupla',v0='y',a0=0,b0='x',v1='x',a1=0,b1=1)
        self.assertEqual(r['grafico']['malhas'][0][-1][-1],[1,1,1])

    def test_grafico_regiao_circular(self):
        raiz2=['Sqrt',2]
        borda_y=['Sqrt',['Subtract',2,['Square','x']]]
        r=self.conta(1,'Dupla',v0='y',a0=['Negate',borda_y],b0=borda_y,v1='x',a1=['Negate',raiz2],b1=raiz2)
        self.assertTrue(r['confere'])
        self.assertIn('grafico',r)
        self.assertNotIn('semGrafico',r)
    def test_extremos(self):
        for texto in ('','1/2','nan','1e999'):
            with self.assertRaises(ValueError):
                self.conta('x',valores={'x':texto},v='x',ordem='1')
        self.assertEqual(self.conta(['Multiply','a','b','c'],v='x',ordem='1')['pares'],[[0,0]])
        self.assertFalse(self.conta(['Ln','x'],valores={'x':-1},v='x',ordem='1').get('confere'))

    def test_referencias(self):
        casos=[
            (['Multiply',['Square','x'],['Sin',['Multiply',3,'x']]],1,1,-2.687737474),
            (['Power','x','x'],2,1,6.772588722),
            (['Divide',['Add',['Square','x'],1],['Subtract','x',1]],3,1,.5),
            (['Exp',['Multiply',2,'x']],0,3,8)]
        for f,x,n,esperado in casos:
            r=self.conta(f,valores={'x':x},v='x',ordem=str(n))
            self.assertAlmostEqual(r['pares'][0][1],esperado,8)
            self.assertTrue(r['confere'])

    def test_limites_ln_e_variavel_grega(self):
        arvore_ln=['Integrate',['Exp','x'],['Tuple','x',0,['Ln',2]]]
        lido_ln=atender.entender(dict(arvore=arvore_ln))
        self.assertIn('\\ln',lido_ln['limites'][0][2])
        r_ln=self.conta(arvore_ln,'Definida',v0='x',a0=0,b0=['Log',2])
        self.assertAlmostEqual(r_ln['pares'][0][0],1.0,8)
        self.assertAlmostEqual(r_ln['pares'][0][1],1.0,8)
        arvore_theta=['Integrate',['Sin','theta'],'theta']
        lido_theta=atender.entender(dict(arvore=arvore_theta))
        self.assertEqual(lido_theta['limites'][0][0],'theta')
        r_theta=self.conta(arvore_theta,'Indefinida',v0=lido_theta['limites'][0][0])
        self.assertTrue(r_theta['confere'])
        self.assertIn('\\cos{\\left(\\theta \\right)}',r_theta['exata'])

    def test_definida_com_parametro(self):
        exp_ax=['Exp',['Negate',['Multiply','a','x']]]
        r1=self.conta(exp_ax,'Definida',valores={'a':2},v0='x',a0=0,b0='PositiveInfinity')
        self.assertTrue(r1['confere'])
        self.assertAlmostEqual(r1['pares'][0][0],0.5,8)
        self.assertAlmostEqual(r1['pares'][0][1],0.5,8)
        r_div=self.conta(exp_ax,'Definida',valores={'a':-1},v0='x',a0=0,b0='PositiveInfinity')
        self.assertIn('diverge',r_div['aviso'])
        r2=self.conta(['Power','x','a'],'Definida',valores={'a':1},v0='x',a0=0,b0=1)
        self.assertTrue(r2['confere'])
        self.assertAlmostEqual(r2['pares'][0][1],0.5,8)

    def test_passos_substituicao_e_constante(self):
        r_atan=self.conta(['Arctan','x'],'Indefinida',v0='x')
        passos_atan=r_atan['grupos'][0][1]
        const_passo=next(p for p in passos_atan if p['regra']=='Constante fora da integral')
        self.assertIn('2 x',const_passo['depois'])
        r_quad=self.conta(['Divide',1,['Add',['Power','x',2],['Multiply',2,'x'],5]],'Indefinida',v0='x')
        primeiro_quad=r_quad['grupos'][0][1][0]
        self.assertNotIn('u',primeiro_quad['antes'])
        r_soma=self.conta(['Divide',['Add',['Multiply',2,'x'],1],['Add',['Power','x',2],'x',1]],'Indefinida',v0='x')
        passos_soma=r_soma['grupos'][0][1]
        self.assertIn('\\left(2 x + 1\\right)\\,dx',passos_soma[0]['escolhas'][1][1])
        volta=next(p for p in passos_soma if p['regra']=='Voltar à variável inicial')
        self.assertIn('\\left|{u}\\right|',volta['antes'])

    def test_passos_partes_ciclicas(self):
        r=self.conta(['Multiply',['Exp','x'],['Cos','x']],'Indefinida',v0='x')
        self.assertTrue(r['confere'])
        self.assertTrue(r['grupos'])
        regras=[p['regra'] for p in r['grupos'][0][1]]
        self.assertIn('Integração por partes',regras)
        self.assertIn('Isolar a integral',regras)

    def test_sem_ingles_em_casos_e_substituicao_trig(self):
        r_ax=self.conta(['Power','a','x'],'Indefinida',v0='x')
        self.assertTrue(r_ax['grupos'])
        textos_ax=[p['antes'] for p in r_ax['grupos'][0][1]]
        self.assertFalse(any('True' in t for t in textos_ax))
        r_trig=self.conta(['Divide',1,['Power',['Add',['Power','x',2],1],2]],'Definida',v0='x',a0=0,b0=1)
        primeiro=r_trig['grupos'][0][1][0]
        self.assertNotIn('True',primeiro['formula'])
        self.assertEqual(calculo_modulo:=__import__('calculo').com_modulo(1,1),1)

    def test_divergencia_entre_exata_e_numerica(self):
        from unittest.mock import patch
        with patch('calculo.derivada_numerica',return_value=9.0):
            r=self.conta(['Square','x'],'Ordinária',v='x',ordem='1')
        self.assertFalse(r['confere'])
        self.assertEqual(r['pares'],[[2.0,9.0]])

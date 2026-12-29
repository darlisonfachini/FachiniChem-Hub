import unittest
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'motor'))
import atender


def pedir(acao='resolver', **dados):
    return json.loads(atender.atender(json.dumps(dict(acao=acao, **dados))))


N = [['1','2','3'],['4','5','6'],['7','2','9']]
M = [['2','1'],['1','2']]


class Tela(unittest.TestCase):
    def test_grade(self):
        self.assertEqual(pedir('grade', texto='{{1,2},{3,4}}')['linhas'][1], ['3','4'])
        for t in ['', '1 '*11, '1 2\n3 ?', '1\n'*11]:
            self.assertIn('erro', pedir('grade', texto=t))
        for n in [1,10]:
            self.assertEqual(len(pedir('grade', texto='0 '*n)['linhas'][0]), n)

    def test_basicas(self):
        for t, v in [('2A+3B','10'), ('A*B','5'), ('A^T','2'), ('tr(A)','4'), ('A^3','14')]:
            r = pedir(texto=t, matrizes={'A':M,'B':M})
            self.assertEqual(r['partes'][0]['texto'].split()[0],v)
            self.assertTrue(r['grupos'][0]['passos'])
        self.assertIn('erro',pedir(texto='A+B',matrizes={'A':M,'B':N}))

    def test_metodos(self):
        for metodo in ['Gauss','Montante','Sarrus','Triângulo','Leibniz','Expandir linha','Expandir coluna','Zeros na linha','Zeros na coluna']:
            r = pedir(texto='det(A)',matrizes={'A':N},escolhas={'0':metodo},indice=2)
            self.assertEqual(r['partes'][0]['texto'],'-36')
            self.assertTrue(r['grupos'][0]['passos'])
        for f,v in [('triangular','1 2 3 0 -3 -6 0 0 12'),('posto','3'),('inversa','-11/12 1/3 1/12 -1/6 1/3 -1/6 3/4 -1/3 1/12')]:
            self.assertEqual(pedir(texto=f+'(A)',matrizes={'A':N})['partes'][0]['texto'].split(),v.split())
        self.assertIn('erro',pedir(texto='det(A)',matrizes={'A':M},escolhas={'0':'Sarrus'}))

    def test_sistemas(self):
        for metodo in ['Gauss','Gauss-Jordan','Montante','Cramer','Matriz inversa','Rouché-Frobenius']:
            r = pedir('sistema',texto='2x+y=3\nx+2y=3',metodo=metodo)
            self.assertEqual(r['partes'][0]['texto'],'1\n1')
            self.assertTrue(r['confere'])
        r = pedir('sistema',texto='2x-2y+z=-3\nx+3y-2z=1\n3x-y-z=2')
        self.assertEqual(r['partes'][0]['texto'],'-7/5\n-2\n-21/5')
        r = pedir('sistema',texto='x+2y=3\n2x+4y=7')
        self.assertIn('sem solução',r['avisos'][0])
        r = pedir('sistema',texto='x+y=2')
        self.assertIn('infinitas',r['avisos'][0])
        r = pedir('sistema',texto='x+y=1\nx+2y=2\nx+3y=2',metodo='Mínimos quadrados')
        self.assertEqual([p['texto'] for p in r['partes']],['2/3\n1/2','-1/6\n1/3\n-1/6'])

    def test_fatores(self):
        for texto,a in [('lu(A)',N),('qr(A)',M),('cholesky(A)',M),('diagonal(A)',M),('jordan(A)',[['3','1'],['-1','1']]),('autovetores(A)',M)]:
            r = pedir(texto=texto,matrizes={'A':a})
            self.assertTrue(r['confere'])
            self.assertTrue(r['grupos'][0]['passos'])
            valores = {p['nome']:p['texto'] for p in r['partes']}
            if texto=='lu(A)':
                self.assertNotIn('P',valores)
                self.assertEqual(valores['L'].split(),'1 0 0 4 1 0 7 4 1'.split())
            if texto=='jordan(A)':
                self.assertEqual(valores['J'].split(),['2','1','0','2'])
        for a in [M,N,[['0','-1'],['1','0']]]:
            r = pedir(texto='autovalores(A)',matrizes={'A':a})
            self.assertEqual(r['exata'],a!=N)
            self.assertEqual(len([x for x in r['partes'] if 'λ' in x['nome']]),len(a))

    def test_equacoes(self):
        a = [['1','2'],['3','4']]
        b = [['5','6'],['7','8']]
        r = pedir(texto='A*X=B, Y+A=B',matrizes={'A':a,'B':b})
        self.assertTrue(r['confere'])
        self.assertEqual([p['texto'] for p in r['partes']],['-3\t-4\n4\t5','4\t4\n4\t4'])
        r = pedir(texto='X*A=B',matrizes={'A':a,'B':b})
        self.assertEqual(r['partes'][0]['texto'],'-1\t2\n-2\t3')
        r = pedir(texto='A*X=B',matrizes={'A':[['1','2']],'B':[['3']]})
        self.assertIn('infinitas',r['avisos'][0])
        r = pedir(texto='A*X=B',matrizes={'A':[['0']],'B':[['1']]})
        self.assertIn('sem solução',r['avisos'][0])

    def test_avancadas(self):
        for t in ['exp(A)','A^(1/2)','A^n','svd(A)','pseudoinversa(A)','hnf(A)','lll(A)']:
            r = pedir(texto=t,matrizes={'A':N if t in ('hnf(A)','lll(A)') else M})
            self.assertTrue(r['grupos'][0]['passos'])
            if t=='svd(A)':
                self.assertEqual(r['partes'][1]['texto'].split(),['3','0','0','1'])
            if t=='lll(A)':
                self.assertEqual(r['partes'][0]['texto'].split(),'2 1 0 -1 1 3 1 -4 3'.split())
        r = pedir(texto='pseudoinversa(A)',matrizes={'A':[['1','2'],['2','4'],['3','6']]})
        self.assertEqual(r['partes'][0]['texto'].split(),'1/70 1/35 3/70 1/35 2/35 3/35'.split())

    def test_decimais(self):
        p = pedir(texto='A',matrizes={'A':[['1/3']]})['partes'][0]
        self.assertEqual(p['decimais']['fracionarios'][0][0][0],'0{,}3')
        self.assertEqual(p['decimais']['significativos'][-1][0][0],'0{,}'+'3'*15)
        self.assertEqual(p['texto'],'1/3')

    def test_extremos(self):
        for n in (1,10):
            for m in (1,10):
                a = [['0']*n for _ in range(m)]
                self.assertEqual(pedir(texto='posto(A)',matrizes={'A':a})['partes'][0]['texto'],'0')
        for a in [[],[['0']],[['1','2'],['2','4']]]:
            self.assertIn('erro',pedir(texto='inversa(A)',matrizes={'A':a}))
        for n in (1,4,5,10):
            a = [['1' if i==j else '0' for j in range(n)] for i in range(n)]
            r = pedir(texto='det(A)',matrizes={'A':a},escolhas={'0':'Leibniz'})
            self.assertEqual('erro' in r,n>4)
        for t in ['A^200','A^(-200)']:
            self.assertTrue(pedir(texto=t,matrizes={'A':[['1']]})['confere'])
        for t in ['A^201','A^(-201)']:
            self.assertIn('erro',pedir(texto=t,matrizes={'A':[['1']]}))
        r = pedir('sistema',grade=[['2','1','3'],['1','2','3']])
        self.assertEqual(r['partes'][0]['texto'],'1\n1')

    def test_condicoes_e_recusas(self):
        simbolica = [['x','0'],['0','1']]
        for f in ['triangular','posto','inversa']:
            self.assertTrue(pedir(texto=f+'(A)',matrizes={'A':simbolica})['condicoes'])
        for t in ['A*X=B, A*X=B','A*X=B, B=X','A*X=B, Y+A=X']:
            self.assertIn('erro',pedir(texto=t,matrizes={'A':M,'B':M}))
        self.assertIn('erro',pedir('sistema',texto='x^2+y=1'))
        for f in ['Sarrus','Triângulo']:
            for tamanho in [2,3,4]:
                a = [['1']*tamanho for _ in range(tamanho)]
                r = pedir(texto='det(A)',matrizes={'A':a},escolhas={'0':f})
                self.assertEqual('erro' in r,tamanho!=3)

    def test_espectro_e_funcoes(self):
        import sympy as sp
        import matrizes
        from leitura import simbolo
        a = sp.ImmutableMatrix([[2,1],[1,2]])
        n = simbolo('n')
        self.assertEqual(matrizes.cholesky(a).partes['L'],sp.Matrix([[sp.sqrt(2),0],[sp.sqrt(2)/2,sp.sqrt(6)/2]]))
        self.assertEqual(matrizes.qr(a).partes['R'],sp.Matrix([[sp.sqrt(5),4*sp.sqrt(5)/5],[0,3*sp.sqrt(5)/5]]))
        self.assertEqual(sp.simplify(matrizes.funcao_de_matriz(a,'exp').partes['resultado'][0]-(sp.exp(3)+sp.E)/2),0)
        for e,v in [(sp.Rational(1,2),(sp.sqrt(3)+1)/2),(n,(3**n+1)/2)]:
            self.assertEqual(sp.simplify(matrizes.potencia(a,e).partes['resultado'][0]-v),0)
        for valor,esperado in zip(matrizes.autovalores(sp.ImmutableMatrix([[1,2,3],[4,5,6],[7,2,9]]))[0],[-1.039,2.574,13.465]):
            self.assertAlmostEqual(float(valor[0]),esperado,places=3)
        for a,esperado in [([['1','0'],['0','1']],True),([['1','1'],['0','1']],False)]:
            self.assertEqual('erro' not in pedir(texto='diagonal(A)',matrizes={'A':a}),esperado)


class Revisao(unittest.TestCase):
    """Pontos corrigidos na revisão de 29/12/2026."""

    def test_sem_solucao_depende_da_letra(self):
        grade = [['1','1','3'],['1','1','a']]
        self.assertEqual(pedir('sistema',grade=grade)['condicoes'],[r'a - 3\ne 0'])
        self.assertEqual(pedir('sistema',grade=grade,metodo='Mínimos quadrados')['condicoes'],[])
        r = pedir(texto='A*X=B',matrizes={'A':[['1','1'],['1','1']],'B':[['3'],['a']]})
        self.assertIn('sem solução',r['avisos'][0])
        self.assertEqual(r['condicoes'],[r'a - 3\ne 0'])

    def test_letra_igual_a_incognita(self):
        self.assertIn('erro',pedir('sistema',grade=[['x_2','1','1'],['1','1','2']]))

    def test_ultimo_passo_em_conta_com_numero(self):
        for texto,fim in [('det(A)+1','4'),('2*det(A)','6'),('det(A)/2',r'\frac{3}{2}'),('-det(A)','-3')]:
            passos = pedir(texto=texto,matrizes={'A':M})['grupos'][-1]['passos']
            self.assertEqual(passos[-1]['formulas'][-1],fim,texto)
        self.assertTrue(pedir(texto='-A',matrizes={'A':M})['grupos'])

    def test_igual_a_zero(self):
        r = pedir(texto='A*X-B=0',matrizes={'A':M,'B':M})
        self.assertEqual(r['partes'][0]['texto'],'1\t0\n0\t1')

    def test_texto_volta_para_a_grade(self):
        A = [['arcsen(x)','ln(x)^2'],['tg(x)','conjugado(i)']]
        r = pedir(texto='A^T',matrizes={'A':A})
        self.assertNotIn('erro',pedir('grade',linhas=r['partes'][0]['linhas']))
        self.assertEqual(r['partes'][0]['linhas'][0],['arcsen(x)','tg(x)'])

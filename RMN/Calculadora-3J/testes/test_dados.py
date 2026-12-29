"""Testes dos dados gerados pelo RDKit. Rodar: py -3.14 -m unittest discover -s testes -v"""
import json
import sys
import unittest
from pathlib import Path

import numpy as np
from rdkit import Chem

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import gerar_dados as gd


class TesteUniformizarRotulos(unittest.TestCase):
    def test_desfaz_troca_de_dois_cloros(self):
        """Uma cópia com os dois Cl trocados deve voltar ao rótulo original."""
        mol = Chem.AddHs(Chem.MolFromSmiles("C[C@H](Cl)C(Cl)Cl"))
        gd.AllChem.EmbedMolecule(mol, randomSeed=42)
        original = mol.GetConformer().GetPositions()
        trocada = original.copy()
        trocada[[4, 5]] = trocada[[5, 4]]
        ramos = gd.ramos_equivalentes(mol)
        corrigida = gd.uniformizar_rotulos(trocada, original, ramos)
        np.testing.assert_allclose(corrigida, original)


class TesteTricloropropano(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.config = next(c for c in gd.CONFIGS if c["id"] == "tricloropropano")
        cls.m = gd.montar_molecula(cls.config)

    def test_identidade(self):
        mol = Chem.MolFromSmiles(self.m["smiles"])
        self.assertEqual(Chem.MolToInchiKey(mol), "GRSQYISVQKPZCW-REOHCLBHSA-N")
        self.assertEqual(self.m["inchikey"], "GRSQYISVQKPZCW-REOHCLBHSA-N")

    def test_tres_conformeros(self):
        self.assertEqual(len(self.m["conformeros"]), 3)

    def test_energias(self):
        energias = [c["energia"] for c in self.m["conformeros"]]
        self.assertEqual(energias[0], 0)
        self.assertEqual(energias, sorted(energias))
        self.assertLessEqual(energias[-1], 6)

    def test_reprodutivel(self):
        self.assertEqual(gd.montar_molecula(self.config), self.m)

    def test_rotulos(self):
        """Os dois Cl do CHCl2 têm a mesma orientação nos três confôrmeros."""
        sinais = set()
        for c in self.m["conformeros"]:
            xyz = np.array(c["xyz"])
            # carbono 3 (CHCl2), Cl 4, Cl 5, carbono 1
            sinais.add(gd.volume_sinal(xyz[3], xyz[4], xyz[5], xyz[1]))
        self.assertEqual(len(sinais), 1)

    def test_alinhados(self):
        """O lado CHCl2 fica parado; entre confôrmeros só o outro lado gira."""
        lado = [3, 4, 5, 1]
        base = np.array(self.m["conformeros"][0]["xyz"])[lado]
        for c in self.m["conformeros"][1:]:
            distancias = np.linalg.norm(np.array(c["xyz"])[lado] - base, axis=1)
            self.assertLess(distancias.max(), 0.15)

    def test_orientacao(self):
        """No mais estável, a ligação C-C fica deitada e os dois H do par, para cima."""
        xyz = np.array(self.m["conformeros"][0]["xyz"])
        h1, h2 = self.m["parInicial"]
        ligacao = xyz[1] - xyz[3]
        self.assertGreater(ligacao[0], 1.4)
        np.testing.assert_allclose(ligacao[1:], 0, atol=0.001)
        self.assertGreater(xyz[h1][1] - xyz[3][1], 0.7)
        self.assertGreater(xyz[h2][1] - xyz[1][1], 0.7)

    def test_par_inicial(self):
        """O primeiro H é o do CHCl2 e o segundo é o do CHCl."""
        vizinho = {}
        for a, b, _ in self.m["ligacoes"]:
            vizinho[a], vizinho[b] = b, a
        h1, h2 = self.m["parInicial"]
        self.assertEqual((self.m["atomos"][h1], self.m["atomos"][h2]), ("H", "H"))
        self.assertEqual((vizinho[h1], vizinho[h2]), (3, 1))


INCHIKEYS = {
    "tricloropropano": "GRSQYISVQKPZCW-REOHCLBHSA-N",
    "etanol": "LFQSCWFLJHTTHZ-UHFFFAOYSA-N",
    "butano": "IJDNQMDRQITEOD-UHFFFAOYSA-N",
    "mentol": "NOOLISFMXDJSKH-KXUCPTDWSA-N",
    "alfa-glicose": "WQZGKKKJIJFFOK-DVKNGEFBSA-N",
    "beta-glicose": "WQZGKKKJIJFFOK-VFUOTHLCSA-N",
}


class TesteSeisMoleculas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.moleculas = {c["id"]: gd.montar_molecula(c) for c in gd.CONFIGS}

    def test_todas_presentes(self):
        self.assertEqual({i: m["inchikey"] for i, m in self.moleculas.items()}, INCHIKEYS)

    def test_referencias_com_fonte(self):
        """Valores lidos nas fontes; None quando não há valor experimental utilizável."""
        esperado = {
            "tricloropropano": 3.6, "etanol": 7.0, "butano": None,
            "mentol": 10.5, "alfa-glicose": 3.5, "beta-glicose": 7.9,
        }
        for i, m in self.moleculas.items():
            with self.subTest(molecula=i):
                ref = m["referencia"]
                self.assertEqual(ref and ref["valor"], esperado[i])
                if ref:
                    self.assertTrue(ref["url"].startswith("https://"))
                    self.assertTrue(ref["texto"])

    def test_arquivo_atualizado(self):
        """dados/moleculas.js precisa ser gerado de novo quando o script muda."""
        texto = gd.SAIDA.read_text(encoding="utf-8")
        gravadas = json.loads(texto[texto.index("["):texto.rindex("]") + 1])
        for gravada in gravadas:
            with self.subTest(molecula=gravada["id"]):
                atual = json.loads(json.dumps(self.moleculas[gravada["id"]]))
                self.assertTrue(gravada == atual, "rode scripts/gerar_dados.py")

    def test_nomes_dos_h_da_glicose(self):
        """H1 é o do carbono ligado a dois O; H1 a H6 seguem carbonos vizinhos."""
        for i in ("alfa-glicose", "beta-glicose"):
            with self.subTest(molecula=i):
                m = self.moleculas[i]
                mol = Chem.AddHs(Chem.MolFromSmiles(m["smiles"]))
                carbono = {}
                for h, nome in m["nomes"].items():
                    carbono[nome] = mol.GetAtomWithIdx(int(h)).GetNeighbors()[0]
                self.assertEqual(sorted(carbono), ["H1", "H2", "H3", "H4", "H5", "H6"])
                self.assertEqual([m["nomes"][str(h)] for h in m["parInicial"]], ["H1", "H2"])
                oxigenios = [v for v in carbono["H1"].GetNeighbors() if v.GetSymbol() == "O"]
                self.assertEqual(len(oxigenios), 2)
                for n in range(1, 6):
                    a, b = carbono[f"H{n}"].GetIdx(), carbono[f"H{n + 1}"].GetIdx()
                    self.assertIsNotNone(mol.GetBondBetweenAtoms(a, b))

    def test_explicacao_acompanha_referencia(self):
        """Quem tem valor experimental explica a diferença; quem não tem, não compara nada."""
        for i, m in self.moleculas.items():
            with self.subTest(molecula=i):
                self.assertEqual(bool(m["explicacao"]), m["referencia"] is not None)
                if m["explicacao"]:
                    self.assertEqual(sorted(m["explicacao"]), ["haasnoot", "karplus"])

    def test_estereoquimica_da_geometria(self):
        """A quiralidade medida nas coordenadas finais é a do SMILES."""
        for i, m in self.moleculas.items():
            for n, c in enumerate(m["conformeros"]):
                with self.subTest(molecula=i, conformero=n):
                    mol = Chem.AddHs(Chem.MolFromSmiles(m["smiles"]))
                    conf = Chem.Conformer(mol.GetNumAtoms())
                    conf.SetPositions(np.array(c["xyz"], dtype=float))
                    mol.AddConformer(conf)
                    Chem.AssignStereochemistryFrom3D(mol)
                    self.assertEqual(Chem.MolToInchiKey(Chem.RemoveHs(mol)), INCHIKEYS[i])

    def test_par_inicial_vicinal(self):
        for i, m in self.moleculas.items():
            with self.subTest(molecula=i):
                ligados = {frozenset(b[:2]) for b in m["ligacoes"]}
                vizinho = {}
                for a, b, _ in m["ligacoes"]:
                    vizinho[b], vizinho[a] = a, b
                h1, h2 = m["parInicial"]
                self.assertEqual([m["atomos"][h] for h in (h1, h2)], ["H", "H"])
                c1, c2 = vizinho[h1], vizinho[h2]
                self.assertEqual([m["atomos"][c] for c in (c1, c2)], ["C", "C"])
                self.assertIn(frozenset((c1, c2)), ligados)

    def test_rotulos_constantes(self):
        """Cada H de CH2 (e cada CH3 de isopropila) é o mesmo em todos os confôrmeros."""
        for i, m in self.moleculas.items():
            mol = Chem.AddHs(Chem.MolFromSmiles(m["smiles"]))
            for centro, ref, a, b in gd.ramos_equivalentes(mol):
                with self.subTest(molecula=i, centro=centro):
                    sinais = {
                        gd.volume_sinal(*(np.array(c["xyz"])[k] for k in (centro, a[0], b[0], ref)))
                        for c in m["conformeros"]
                    }
                    self.assertEqual(len(sinais), 1)

    def test_gauche_espelhados(self):
        for i in ("butano", "etanol"):
            with self.subTest(molecula=i):
                e = [c["energia"] for c in self.moleculas[i]["conformeros"]]
                self.assertEqual(len(e), 3)
                self.assertLess(min(abs(e[1] - e[0]), abs(e[2] - e[1])), 0.01)

    def test_butano_comeca_com_h_anti(self):
        m = self.moleculas["butano"]
        xyz = np.array(m["conformeros"][0]["xyz"])
        h1, h2 = m["parInicial"]
        # H em lados opostos da ligação C-C: as projeções laterais se cancelam
        lateral = (xyz[h1] - xyz[1]) + (xyz[h2] - xyz[2])
        self.assertLess(np.linalg.norm(lateral), 0.1)


if __name__ == "__main__":
    unittest.main()

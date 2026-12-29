"""Multiplicidade, J, valores do solvente e calibração."""

from dataclasses import replace

import numpy as np
import pytest

from leitor import (achar_sinais, ajustar_fase, calibrar, carregar, medir, multiplicidade,
                    sinal_em, valores_do_solvente)
from sintetico import espectro, pasta_bruker


def unico(acoplamentos, **opcoes):
    """O único sinal de um multipleto em 3 ppm, a 400 MHz."""
    [s] = achar_sinais(espectro([(3.0, acoplamentos, 1)], mhz=400, **opcoes))
    return s


@pytest.mark.parametrize("mult,acoplamentos,j", [
    ("s", [], []),
    ("d", [(2, 7.0)], [7.0]),
    ("t", [(3, 7.1)], [7.1]),
    ("q", [(4, 7.1)], [7.1]),
    ("quint", [(5, 7.0)], [7.0]),
    ("sept", [(7, 6.8)], [6.8]),
    ("dd", [(2, 8.1), (2, 1.6)], [8.1, 1.6]),
    ("td", [(3, 10.8), (2, 4.3)], [10.8, 4.3]),
    ("ddd", [(2, 8.4), (2, 7.0), (2, 1.7)], [8.4, 7.0, 1.7]),
])
def test_padroes(mult, acoplamentos, j):
    s = unico(acoplamentos)
    assert (s["mult"], s["fraco"]) == (mult, False)
    assert s["j"] == pytest.approx(j, abs=0.2)


@pytest.mark.parametrize("mult,acoplamentos", [
    ("dd", [(2, 1.7), (2, 8.0)]),
    ("dt", [(3, 2.5), (2, 9.0)]),
    ("ddd", [(2, 1.7), (2, 7.0), (2, 12.0)]),
])
def test_j_em_ordem_decrescente(mult, acoplamentos):
    s = unico(acoplamentos)
    assert s["mult"] == mult
    assert s["j"] == sorted((j for _, j in acoplamentos), reverse=True)


def picos(*pares, mhz=400, centro=3.0):
    """Picos a partir de (Hz em torno do centro, altura)."""
    return [{"ppm": centro + hz / mhz, "altura": float(a)} for hz, a in pares]


def test_23_picos_sem_padrao():
    hz = np.cumsum(np.random.default_rng(3).uniform(1.5, 4, 23))
    lista = picos(*[(h, 1.0) for h in hz[::-1]])
    assert multiplicidade(lista, 400) == {"mult": "m", "j": [], "fraco": False}


def test_sem_padrao_com_poucos_picos():
    assert multiplicidade(picos((9, 1), (7, 0.3), (-1, 0.9), (-9, 0.6)), 400)["mult"] == "m"


def test_efeito_telhado():
    r = multiplicidade(picos((3.5, 1), (-3.5, 1.3)), 400)
    assert (r["mult"], r["j"]) == ("d", [7.0])
    assert r["fraco"]  # erro de intensidade de 0,23


@pytest.mark.parametrize("alturas", [(1, 3), (3, 1)])
def test_dois_simpletos_de_areas_1_para_3_nao_viram_d(alturas):
    e = espectro([(3.0, [], alturas[0]), (3.0 + 7 / 400, [], alturas[1])], mhz=400)
    [s] = achar_sinais(e)
    assert (s["mult"], s["j"]) == ("m", [])


def test_picos_abaixo_de_4_por_cento_nao_contam():
    r = multiplicidade(picos((12, 0.03), (3.5, 1), (-3.5, 1)), 400)
    assert (r["mult"], r["j"]) == ("d", [7.0])


@pytest.mark.parametrize("j", [0.4, 0.6, 0.9])
def test_j_pequeno_perdido_na_largura(j):
    s = unico([(2, 7.0), (2, j)], largura=1.2)
    assert s["mult"] == "m" or (s["mult"], s["j"]) == ("d", pytest.approx([7.0], abs=0.2))


def test_sem_frequencia_ou_sem_picos():
    nada = {"mult": None, "j": [], "fraco": False}
    assert multiplicidade(picos((0, 1)), None) == nada
    assert multiplicidade([], 400) == nada
    s = achar_sinais(replace(espectro([(3.0, [(2, 7.0)], 1)], mhz=400), mhz=None))[0]
    assert {c: s[c] for c in nada} == nada


def test_13c_e_rotulado_sem_multiplicidade():
    c = espectro([(60.0, [(2, 7.0)], 1)], mhz=100.61, nucleo="13C", janela=(230, -10))
    s = achar_sinais(c) + [medir(c, 61, 59), sinal_em(c, 60.03, 0.1)]
    h = achar_sinais(espectro([(7.26, [], 1), (0.0, [], 1)]))
    assert [x["rotulo"] for x in h] == ["solvente", "TMS"]
    for x in s + h:
        assert (x["mult"], x["j"], x["fraco"]) == (None, [], False)


def test_medir_e_sinal_em_trazem_multiplicidade():
    e = espectro([(3.0, [(3, 7.0)], 1)], mhz=400)
    [s] = achar_sinais(e)
    for x in (s, medir(e, s["de"], s["ate"]), sinal_em(e, 3.0, 0.01)):
        assert (x["mult"], x["j"], x["fraco"]) == ("t", pytest.approx([7.0], abs=0.2), False)
    vazio = medir(e, 6.0, 5.0)
    assert (vazio["mult"], vazio["j"], vazio["fraco"]) == (None, [], False)


@pytest.mark.parametrize("nome,nucleo,valores", [
    ("CDCl3", "1H", [7.26]), ("cdcl3", "13C", [77.16]), ("DMSO", "1H", [2.50]),
    ("acetone", "13C", [29.84, 206.26]), ("D2O", "13C", []), ("D2O", "1H", [4.79]),
    ("CD3CN", "13C", [1.32, 118.26]), ("CCl4", "1H", []), (None, "13C", []),
    ("CDCl3", None, [7.26]),
])
def test_valores_do_solvente(nome, nucleo, valores):
    assert valores_do_solvente(nome, nucleo) == valores


def test_calibrar_move_picos_e_regioes_e_mantem_areas():
    e = espectro([(7.29, [], 1), (3.0, [(2, 7.0)], 2)], mhz=400)
    novo = calibrar(e, 0.03)
    assert np.array_equal(novo.ppm, e.ppm - 0.03)
    assert novo.y is e.y and (novo.mhz, novo.solvente, novo.nucleo) == (e.mhz, e.solvente, None)
    for antes, depois in zip(achar_sinais(e), achar_sinais(novo), strict=True):
        for campo in ("de", "ate", "delta"):
            assert depois[campo] == pytest.approx(antes[campo] - 0.03)
        assert depois["area"] == pytest.approx(antes["area"])
        assert [p["ppm"] for p in depois["picos"]] == pytest.approx(
            [p["ppm"] - 0.03 for p in antes["picos"]])
        medido = medir(novo, depois["de"], depois["ate"])
        assert medido["area"] == pytest.approx(antes["area"])
        assert medido["delta"] == pytest.approx(depois["delta"])
    assert achar_sinais(novo)[0]["rotulo"] == "solvente"
    assert achar_sinais(novo)[0]["delta"] == pytest.approx(7.26, abs=0.001)


def test_calibrar_mantem_complexo_e_fase():
    e = carregar(pasta_bruker(espectro([(5.0, [], 1)], n=4096), com_1r=False, com_fid=True), "1")
    novo = calibrar(e, -0.1)
    assert novo.complexo is e.complexo and novo.fase == e.fase
    assert np.array_equal(ajustar_fase(novo, *novo.fase).ppm, e.ppm + 0.1)

"""Aceitação com os espectros reais: 0,01 ppm em δ, 0,3 Hz em J e 15% nas integrais."""

import pytest

from leitor import achar_sinais
from test_sinais import REAIS, abrir_real

pytestmark = pytest.mark.skipif(not REAIS.is_dir(), reason="sem a pasta de espectros reais")


def amostra(nome):
    """Os sinais sem rótulo: solvente, água e TMS ficam fora da referência de H."""
    return [s for s in achar_sinais(abrir_real(nome)) if s["rotulo"] is None]


def hidrogenios(sinais, total):
    """H de cada sinal, com a soma de todos igual a "total"."""
    soma = sum(s["area"] for s in sinais)
    return [total * s["area"] / soma for s in sinais]


def conferir_tabela(sinais, esperados, total):
    """esperados = [(δ, mult, J, H)], na ordem da listagem."""
    assert [s["delta"] for s in sinais] == pytest.approx([d for d, *_ in esperados], abs=0.01)
    assert [s["mult"] for s in sinais] == [m for _, m, _, _ in esperados]
    for s, (_, mult, j, _) in zip(sinais, esperados):
        if mult != "m":
            assert s["j"] == pytest.approx(j, abs=0.3), s["delta"]
    assert hidrogenios(sinais, total) == pytest.approx([h for *_, h in esperados], rel=0.15)


def test_etilbenzeno_1h():
    s = amostra("Estudo_INPA_ET_benzeno.dx")
    aromaticos = [x for x in s if 7.1 < x["delta"] < 7.4]
    assert aromaticos and {x["mult"] for x in aromaticos} == {"m"}
    resto = [x for x in s if x not in aromaticos]
    assert [x["delta"] for x in resto] == pytest.approx([2.69, 1.28], abs=0.01)
    assert [x["mult"] for x in resto] == ["q", "t"]
    assert [x["j"][0] for x in resto] == pytest.approx([7.6, 7.6], abs=0.3)
    h = hidrogenios(s, 10)
    assert [sum(h[:len(aromaticos)]), *h[len(aromaticos):]] == pytest.approx([5, 2, 3], rel=0.15)


def test_cinamato_1h():
    conferir_tabela(amostra("Ethyl cinnamate 1H.dx"), [
        (7.72, "d", [16.0], 1), (7.55, "m", [], 2), (7.40, "m", [], 3),
        (6.47, "d", [16.0], 1), (4.29, "q", [7.1], 2), (1.37, "t", [7.1], 3)], 12)


def test_antranilato_1h():
    s = amostra("Menthyl-Anthranilate 1h.dx")
    deltas = [7.69, 7.24, 6.77, 6.52, 4.79, 1.90, 1.66, 1.51, 1.07, 0.89, 0.74]
    assert [x["delta"] for x in s] == pytest.approx(deltas, abs=0.01)
    por_delta = dict(zip(deltas, s))
    for delta, mult in ((7.69, "dd"), (7.24, "ddd"), (6.52, "ddd"), (4.79, "td")):
        assert por_delta[delta]["mult"] == mult, delta
    h = dict(zip(deltas, hidrogenios(s, 23)))
    metila = por_delta[0.89]
    assert metila["mult"] not in ("t", "q") or metila["fraco"] or h[0.89] > 3.5
    del h[6.52]  # no teste seguinte
    esperados = [1, 1, 1, 1, 2, 2, 2, 2, 7, 3]
    assert list(h.values()) == pytest.approx(esperados, rel=0.15), h


@pytest.mark.xfail(strict=True, reason="limitação conhecida: o NH2 largo, por baixo, soma área; "
                   "o sinal mede 1,16 H")
def test_antranilato_1h_integral_sobre_o_nh2():
    s = amostra("Menthyl-Anthranilate 1h.dx")
    h = {round(x["delta"], 2): v for x, v in zip(s, hidrogenios(s, 23))}
    assert h[6.52] == pytest.approx(1, rel=0.15)


# Peak picking do TopSpin: pdata/1/peaklist.xml do experimento 11, no .zip do antranilato.
PICOS_DO_TOPSPIN = [
    167.335082, 151.898910, 134.390272, 130.902111, 117.014836, 115.195560, 109.493885,
    73.430507, 47.059927, 41.139446, 40.586510, 40.377443, 40.168602, 39.959888, 39.751217,
    39.542503, 39.332816, 34.223014, 31.384324, 26.659508, 23.708358, 22.371838, 20.932111,
    16.924401, 0.536643,
]


def test_antranilato_13c_picos_do_topspin():
    sinais = achar_sinais(abrir_real("Menthyl-Anthranilate 13c.dx"))
    achados = [p["ppm"] for s in sinais for p in s["picos"]]
    assert achados == pytest.approx(PICOS_DO_TOPSPIN, abs=0.002)

import json
import os
from dataclasses import replace
from pathlib import Path

import numpy as np
import pytest
from scipy.signal import find_peaks

from leitor import (SOLVENTES, Espectro, _ruido, achar_sinais, ajustar_fase, carregar, medir,
                    reconhecer_solvente, sinal_em)
from sintetico import espectro, pasta_bruker

REAIS = Path(os.environ.get("LEITOR_ESPECTROS", "espectros"))
SINAIS = [(7.72, [(2, 16.0)], 1), (4.29, [(4, 7.1)], 2), (1.37, [(3, 7.1)], 3)]


@pytest.fixture(scope="module")
def e():
    return espectro(SINAIS, mhz=700)


def constante(valor, n=4096, mhz=400.13):
    ppm = 14 - np.arange(n) * 16 / n
    return Espectro(ppm, np.full(n, float(valor)), mhz, None, "sintetico", "dx", None, None)


def test_acha_e_integra(e):
    s = achar_sinais(e)
    assert [round(x["delta"], 2) for x in s] == [7.72, 4.29, 1.37]
    assert [len(x["picos"]) for x in s] == [2, 4, 3]
    a = [x["area"] / s[0]["area"] for x in s]
    assert a == pytest.approx([1, 2, 3], rel=0.05)
    assert all(x["de"] > x["ate"] for x in s)


def test_posicao_dos_picos(e):
    # d de 16 Hz a 700 MHz: a parábola acerta a posição bem abaixo do passo do eixo
    d = achar_sinais(e)[0]["picos"]
    assert [p["ppm"] for p in d] == pytest.approx([7.72 + 8 / 700, 7.72 - 8 / 700], abs=2e-5)


def test_valores_sao_do_python(e):
    s = achar_sinais(e)[0]
    valores = [s[c] for c in ("de", "ate", "delta", "area")]
    valores += [v for p in s["picos"] for v in p.values()]
    assert all(type(v) is float for v in valores)
    json.dumps([s, medir(e, 6.0, 5.0)], allow_nan=False)


def test_so_ruido():
    assert achar_sinais(espectro([(5.0, [], 1)], ruido=0)) != []  # controle
    y = np.random.default_rng(1).normal(0, 100, 65536)
    assert achar_sinais(replace(constante(0, n=65536), y=y)) == []


def test_vizinhos_nao_dividem_area():
    e = espectro([(3.0, [], 1), (3.0 + 22 / 400.13, [], 1)])
    s = achar_sinais(e)
    assert len(s) == 2
    assert s[0]["ate"] == pytest.approx(s[1]["de"])
    regiao = medir(e, s[0]["de"], s[1]["ate"])
    assert s[0]["area"] + s[1]["area"] == pytest.approx(regiao["area"], rel=0.02)


def test_medir_regiao(e):
    for s in achar_sinais(e):
        assert medir(e, s["de"], s["ate"]) == s | {"rotulo": None}


def test_medir_sem_pico(e):
    m = medir(e, 6.0, 5.0)
    assert m["picos"] == []
    assert m["delta"] == pytest.approx(5.5)


def test_medir_em_qualquer_ordem(e):
    assert medir(e, 1.2, 1.5) == medir(e, 1.5, 1.2)


def test_medir_corta_nas_bordas(e):
    tudo = medir(e, 100, -100)
    assert (tudo["de"], tudo["ate"]) == (e.ppm[0], e.ppm[-1])
    assert len(tudo["picos"]) == 9


@pytest.mark.parametrize("de,ate", [(30, 20), (-20, -30), (5.00001, 5.000005)])
def test_medir_sem_pontos(e, de, ate):
    m = medir(e, de, ate)
    assert m["area"] == 0.0 and m["picos"] == []
    assert np.isfinite([m["de"], m["ate"], m["delta"]]).all()


def test_area_nao_depende_da_resolucao():
    areas = [achar_sinais(espectro([(3.0, [], 1)], n=n, ruido=0))[0]["area"] for n in (32768, 131072)]
    # o sintético é escalado pelo ponto mais alto, então a altura é a mesma nos dois
    assert areas[0] == pytest.approx(areas[1], rel=0.05)


@pytest.mark.parametrize("valor", [0, 1000, -1000])
def test_espectro_constante(valor):
    e = constante(valor)
    assert achar_sinais(e) == []
    m = medir(e, 5.0, 4.0)
    assert m["picos"] == [] and m["delta"] == pytest.approx(4.5) and np.isfinite(m["area"])


def test_ruido_zero():
    e = constante(0)
    e.y[2000] = 1000.0
    [s] = achar_sinais(e)
    assert s["delta"] == pytest.approx(e.ppm[2000])
    json.dumps(s, allow_nan=False)


SEM_MULTIPLICIDADE = {"mult": None, "j": [], "fraco": False}


def test_sem_frequencia_usa_400_mhz(e):
    # só a multiplicidade precisa da frequência declarada
    com = achar_sinais(replace(e, mhz=400.0))
    assert achar_sinais(replace(e, mhz=None)) == [s | SEM_MULTIPLICIDADE for s in com]


def abrir_real(nome):
    return carregar({nome: (REAIS / nome).read_bytes()}, nome)


@pytest.mark.skipif(not REAIS.is_dir(), reason="sem a pasta de espectros reais")
def test_real_etilbenzeno():
    sinais = achar_sinais(abrir_real("Estudo_INPA_ET_benzeno.dx"))

    def area(baixo, alto):
        grupo = [s for s in sinais if baixo < s["delta"] < alto]
        assert grupo, f"nada entre {baixo} e {alto} ppm"
        return sum(s["area"] for s in grupo)

    arila, ch2, ch3 = area(7.0, 7.4), area(2.55, 2.75), area(1.15, 1.35)
    total = arila + ch2 + ch3
    # 5H, 2H e 3H, com a tolerância de 15% do design
    assert [10 * a / total for a in (arila, ch2, ch3)] == pytest.approx([5, 2, 3], rel=0.15)


@pytest.mark.skipif(not REAIS.is_dir(), reason="sem a pasta de espectros reais")
@pytest.mark.parametrize("nome", [
    "Estudo_INPA_ET_benzeno.dx", "Ethyl cinnamate 1H.dx", "Menthyl-Anthranilate 1h.dx",
])
def test_reais_medir_repete_o_achado(nome):
    e = abrir_real(nome)
    sinais = achar_sinais(e)
    assert sinais
    deltas = [s["delta"] for s in sinais]
    assert deltas == sorted(deltas, reverse=True)
    for s in sinais:
        # medir não rotula, então dá multiplicidade também ao solvente e ao TMS
        m = medir(e, s["de"], s["ate"])
        esperado = s | {"rotulo": None}
        if s["rotulo"]:
            esperado |= {c: m[c] for c in SEM_MULTIPLICIDADE}
        assert s["picos"] and m == esperado
    json.dumps(sinais, allow_nan=False)


# --- listagem: lóbulos, satélites, ¹³C, rótulos e clique ---

C13 = {"mhz": 100.61, "nucleo": "13C", "janela": (230, -10), "largura": 1.5}


def c13(sinais, **opcoes):
    return espectro(sinais, **{**C13, **opcoes})


def deltas(sinais):
    return [s["delta"] for s in sinais]


@pytest.mark.parametrize("nucleo", ["1H", "13C"])
def test_lobulos_do_fid_cortado_nao_sao_sinais(nucleo):
    # 3000 pontos: AQ de 0,47 s, e o zero filling não cai nos zeros das ondulações
    base = espectro([(5.0, [], 1)], n=3000)
    pasta = pasta_bruker(base, com_1r=False, com_fid=True, nucleo=nucleo,
                         sinais=[(5.0, [], 1)], largura=0.05)
    fid = np.frombuffer(pasta["1/fid"], "<i4").copy()
    fid[:2] //= 2  # primeiro ponto pela metade: sem degrau na linha de base
    ruido = np.random.default_rng(0).normal(0, 6000, len(fid))
    pasta["1/fid"] = np.round(fid + ruido).astype("<i4").tobytes()
    # fase certa do sintético: o autofaseamento não é o que se testa aqui
    e = ajustar_fase(carregar(pasta, "1"), 0, 0)
    # controle: há lóbulos acima do corte de altura
    lobulos, _ = find_peaks(e.y, height=0.005 * e.y.max(), prominence=0.005 * e.y.max())
    assert len(lobulos) > 3
    [s] = achar_sinais(e)
    assert len(s["picos"]) == 1 and s["delta"] == pytest.approx(5.0, abs=0.002)


def test_lobulo_desconta_o_ruido_do_ponto():
    # a 20 Hz o limite é 0,3 / 20 = 1,5% do pico forte; o ruído é de 0,1%
    e = c13([(100.0, [], 1)], largura=0.1, ruido=1e-3, solvente=None)

    def com_vizinho(altura):
        y = e.y.copy()
        y[np.abs(e.ppm - (100.0 - 20 / 100.61)).argmin()] = altura * y.max()
        return len(achar_sinais(replace(e, y=y)))

    assert com_vizinho(0.017) == 1  # passa do limite por menos de 3 vezes o ruído
    assert com_vizinho(0.022) == 2


def test_dubleto_fino_e_quinteto_continuam_inteiros():
    e = espectro([(5.0, [(2, 1.5)], 1), (2.0, [(5, 7.0)], 2)], largura=0.5)
    assert [len(s["picos"]) for s in achar_sinais(e)] == [2, 5]


def test_satelites_nao_aparecem():
    d = 62 / 400.13
    e = espectro([(3.0, [], 1), (3.0 + d, [], 0.0055), (3.0 - d, [], 0.0055)])
    assert deltas(achar_sinais(e)) == pytest.approx([3.0], abs=0.001)
    s = sinal_em(e, 3.0 + d, 0.02)  # à mão continua possível
    assert s["picos"] and s["delta"] == pytest.approx(3.0 + d, abs=0.002)


def test_13c_so_ruido():
    y = np.random.default_rng(2).normal(0, 100, 65536)
    assert achar_sinais(replace(c13([(50, [], 1)]), y=y)) == []


def test_13c_cada_pico_e_um_sinal_e_fraco_entra():
    # 10 Hz entre os dois primeiros: no ¹H seriam um sinal só
    e = c13([(130.0, [], 1), (130.0 - 10 / 100.61, [], 1), (20.0, [], 0.005)], solvente=None)
    s = achar_sinais(e)
    assert deltas(s) == pytest.approx([130.0, 130.0 - 10 / 100.61, 20.0], abs=0.01)
    assert [len(x["picos"]) for x in s] == [1, 1, 1]
    assert [x["rotulo"] for x in s] == [None] * 3
    um = medir(e, 130.5, 129.5)
    assert len(um["picos"]) == 2 and um["rotulo"] is None
    for x in s:
        assert medir(e, x["de"], x["ate"]) == x


def test_13c_pico_para_baixo():
    e = c13([(60.0, [], -1), (20.0, [], 2)])
    s = achar_sinais(e)
    assert deltas(s) == pytest.approx([60.0, 20.0], abs=0.01)
    assert s[0]["picos"][0]["altura"] < 0 < s[1]["picos"][0]["altura"]
    assert s[0]["area"] < 0
    # ponderação por |altura|
    assert medir(e, 70, 10)["delta"] == pytest.approx(100 / 3, abs=0.5)


NOMES = {
    "CDCl3": ["CDCl3"], "DMSO-d6": ["DMSO", "DMSO-d6"], "CD3OD": ["MeOD", "CD3OD", "MeOD-d4"],
    "D2O": ["D2O", "H2O+D2O"], "Acetona-d6": ["Acetone", "acetona", "acetone-d6"],
    "C6D6": ["C6D6", "benzeno-d6"], "CD3CN": ["CD3CN", "acetonitrila-d3"], "CD2Cl2": ["CD2Cl2"],
}
RESIDUAL = {"CDCl3": (7.26, 1.56), "DMSO-d6": (2.50, 3.33), "CD3OD": (3.31, 4.87),
            "D2O": (4.79, None), "Acetona-d6": (2.05, 2.84), "C6D6": (7.16, 0.40),
            "CD3CN": (1.94, 2.13), "CD2Cl2": (5.32, 1.52)}
CARBONOS = {"CDCl3": [(77.16, 3, 32)], "DMSO-d6": [(39.52, 7, 21)], "CD3OD": [(49.00, 7, 21.4)],
            "D2O": [], "Acetona-d6": [(29.84, 7, 19.4), (206.26, 1, 0)],
            "C6D6": [(128.06, 3, 24.3)], "CD3CN": [(1.32, 7, 20.7), (118.26, 1, 0)],
            "CD2Cl2": [(53.84, 5, 27.2)]}


def test_nomes_dos_solventes():
    assert SOLVENTES == list(NOMES)
    for mostrado, nomes in NOMES.items():
        for nome in [mostrado, *nomes, f" ({nomes[0].upper()}) ", nomes[0].lower().replace("-", " ")]:
            assert reconhecer_solvente(nome) == mostrado, nome
    for nome in (None, "", "Pyr", "CCl4"):
        assert reconhecer_solvente(nome) is None


@pytest.mark.parametrize("solvente,nome", [(s, n) for s, ns in NOMES.items() for n in ns])
def test_rotulos_no_1h(solvente, nome):
    residual, agua = RESIDUAL[solvente]
    sinais = [(residual + 0.01, [], 1), (0.0, [], 1), (9.0, [], 1)]
    if agua is not None:
        sinais.append((agua + 0.08, [], 1))
    s = achar_sinais(espectro(sinais, solvente=nome))
    esperado = {residual + 0.01: "solvente", 0.0: "TMS", 9.0: None}
    if agua is not None:
        esperado[agua + 0.08] = "água"
    assert [x["rotulo"] for x in s] == [esperado[p] for p in sorted(esperado, reverse=True)]


def linhas_cd(centro, n, j):
    # intensidades do acoplamento com deutério (spin 1)
    pesos = {1: [1], 3: [1, 1, 1], 5: [1, 2, 3, 2, 1], 7: [1, 3, 6, 7, 6, 3, 1]}[n]
    return [(centro + (i - n // 2) * j / 100.61, [], p / max(pesos)) for i, p in enumerate(pesos)]


@pytest.mark.parametrize("solvente,nome", [(s, n) for s, ns in NOMES.items() for n in ns])
def test_rotulos_no_13c(solvente, nome):
    sinais = [(160.0, [], 1), (0.5, [], 1)]
    for centro, n, j in CARBONOS[solvente]:
        sinais += linhas_cd(centro + 0.2, n, j)
    s = achar_sinais(c13(sinais, solvente=nome))
    centros = [c + 0.2 for c, _, _ in CARBONOS[solvente]]
    linhas = {c + 0.2: n for c, n, _ in CARBONOS[solvente]}
    esperado = sorted([160.0, 0.5, *centros], reverse=True)
    assert deltas(s) == pytest.approx(esperado, abs=0.02)
    assert [x["rotulo"] for x in s] == [
        "solvente" if p in centros else "TMS" if p == 0.5 else None for p in esperado]
    assert [len(x["picos"]) for x in s if x["rotulo"] == "solvente"] == [linhas[c] for c in sorted(centros, reverse=True)]


def test_multipleto_do_solvente_sem_as_pontas():
    linhas = linhas_cd(39.52, 7, 21)[1:-1]
    [s] = achar_sinais(c13(linhas, solvente="DMSO"))
    assert s["rotulo"] == "solvente" and len(s["picos"]) == 5
    assert s["delta"] == pytest.approx(39.52, abs=0.01)


def test_carbono_perto_do_dmso_nao_e_engolido():
    s = achar_sinais(c13(linhas_cd(39.96, 7, 21) + [(41.14, [], 1)], solvente="DMSO"))
    assert deltas(s) == pytest.approx([41.14, 39.96], abs=0.01)
    assert [x["rotulo"] for x in s] == [None, "solvente"]


def test_pico_entre_as_linhas_do_solvente():
    # nenhum dos dois sinais pode perder os seus picos para o limite do vizinho
    s = achar_sinais(c13(linhas_cd(39.52, 7, 21) + [(39.52 + 2.6 * 21 / 100.61, [], 1)],
                         solvente="DMSO"))
    assert [(x["rotulo"], len(x["picos"])) for x in s] == [("solvente", 7), (None, 1)] or \
        [(x["rotulo"], len(x["picos"])) for x in s] == [(None, 1), ("solvente", 7)]
    assert all(x["de"] > x["ate"] for x in s)


@pytest.mark.parametrize("nucleo", ["1H", "13C"])
def test_sem_solvente_so_tms(nucleo):
    if nucleo == "1H":
        e = espectro([(7.26, [], 1), (1.56, [], 1), (0.0, [], 1)], solvente=None)
    else:
        e = c13(linhas_cd(77.16, 3, 32) + [(0.0, [], 1)], solvente=None)
    rotulos = [x["rotulo"] for x in achar_sinais(e)]
    assert rotulos == [None] * (len(rotulos) - 1) + ["TMS"]


def test_multipleto_largo_perto_do_solvente_fica_sem_rotulo():
    # 7,19 a 7,34 com CDCl3: o centro cai em 7,26, mas é largo demais
    e = espectro([(p, [], 1) for p in np.arange(7.19, 7.341, 0.03)])
    [s] = achar_sinais(e)
    assert s["delta"] == pytest.approx(7.265, abs=0.01) and s["rotulo"] is None


def test_sinal_em(e):
    quarteto = achar_sinais(e)[1]
    linha = quarteto["picos"][0]["ppm"]
    assert sinal_em(e, linha + 0.003, 0.005) == quarteto
    json.dumps(sinal_em(e, linha, 0.01), allow_nan=False)
    assert sinal_em(e, 6.0, 0.05) is None  # só ruído


@pytest.mark.parametrize("opcoes,hz", [({}, 12), (C13, 3)])
def test_sinal_em_abaixo_do_corte(opcoes, hz):
    e = espectro([(9.0, [], 1)], **opcoes)
    y = e.y.copy()
    i = np.abs(e.ppm - 3.0).argmin()
    y[i] = 6 * _ruido(y)  # acima de 5 vezes e abaixo dos dois cortes
    e = replace(e, y=y)
    assert len(achar_sinais(e)) == 1
    s = sinal_em(e, 3.0, 0.05)
    [pico] = s["picos"]
    assert pico["ppm"] == pytest.approx(e.ppm[i], abs=abs(e.ppm[0] - e.ppm[1]))
    assert (s["de"] - s["ate"]) * e.mhz == pytest.approx(2 * hz, abs=0.1)


def test_sinal_em_pico_para_baixo():
    e = c13([(60.0, [], -1), (20.0, [], 2)])
    assert sinal_em(e, 60.02, 0.1)["picos"][0]["altura"] < 0


ESPERADOS_13C = {
    "Ethyl cinnamate 13C.dx": (
        [167.06, 144.66, 134.60, 130.30, 128.97, 128.14, 118.42, 77.16, 60.58, 14.43],
        {77.16: "solvente"}),
    "Estudo_INPA_ET_benzeno_carbon.dx": (
        [144.41, 128.49, 128.03, 125.77, 77.20, 29.07, 15.80], {77.20: "solvente"}),
    "Menthyl-Anthranilate 13c.dx": (
        [167.34, 151.90, 134.39, 130.90, 117.02, 115.20, 109.49, 73.43, 47.06, 41.14, 39.96,
         34.22, 31.39, 26.66, 23.71, 22.37, 20.93, 16.93, 0.54],
        {39.96: "solvente", 0.54: "TMS"}),
}


@pytest.mark.skipif(not REAIS.is_dir(), reason="sem a pasta de espectros reais")
@pytest.mark.parametrize("nome", ESPERADOS_13C)
def test_reais_13c(nome):
    esperados, rotulos = ESPERADOS_13C[nome]
    s = achar_sinais(abrir_real(nome))
    assert deltas(s) == pytest.approx(esperados, abs=0.01)
    assert [x["rotulo"] for x in s] == [rotulos.get(p) for p in esperados]


@pytest.mark.skipif(not REAIS.is_dir(), reason="sem a pasta de espectros reais")
def test_real_etilbenzeno_1h_limpo():
    s = achar_sinais(abrir_real("Estudo_INPA_ET_benzeno.dx"))
    [t] = [x for x in s if abs(x["delta"] - 1.28) < 0.01]
    assert len(t["picos"]) == 3
    assert min(x["area"] for x in s) >= 0.015 * max(x["area"] for x in s)


@pytest.mark.skipif(not REAIS.is_dir(), reason="sem a pasta de espectros reais")
def test_real_cinamato_1h():
    s = achar_sinais(abrir_real("Ethyl cinnamate 1H.dx"))

    def um(ppm):
        [x] = [x for x in s if abs(x["delta"] - ppm) < 0.01]
        return x

    assert um(7.29)["rotulo"] == "solvente"
    assert [len(um(p)["picos"]) for p in (7.72, 6.47, 4.29, 1.37)] == [2, 2, 4, 3]


@pytest.mark.skipif(not REAIS.is_dir(), reason="sem a pasta de espectros reais")
def test_real_antranilato_1h():
    rotulos = {round(x["delta"], 2): x["rotulo"]
               for x in achar_sinais(abrir_real("Menthyl-Anthranilate 1h.dx"))}
    assert rotulos.get(2.51) == "solvente" and rotulos.get(0.0) == "TMS", rotulos

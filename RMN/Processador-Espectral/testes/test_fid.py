import os
from pathlib import Path

import nmrglue as ng
import numpy as np
import pytest
from scipy.signal import find_peaks

from leitor import ErroDeLeitura, ajustar_fase, carregar, listar
from sintetico import espectro, pasta_bruker

# Fora do centro (6 ppm) e sem simetria: um eixo invertido não passa.
SINAIS = [(7.26, [], 1), (4.12, [], 2), (1.26, [], 3)]
REAIS = Path(os.environ.get("LEITOR_ESPECTROS", "espectros"))


@pytest.fixture(scope="module")
def base():
    return espectro(SINAIS, n=16384)


def pasta_fid(base, **opcoes):
    return pasta_bruker(base, com_1r=False, com_fid=True, sinais=SINAIS, **opcoes)


@pytest.fixture(scope="module")
def e(base):
    return carregar(pasta_fid(base, fase=40), "1")


def posicoes(lido, quantos=3):
    picos, props = find_peaks(lido.y, height=0.05 * lido.y.max(), prominence=0.05 * lido.y.max())
    maiores = picos[np.argsort(props["peak_heights"])[::-1][:quantos]]
    return sorted(lido.ppm[maiores])


def conferir(lido):
    assert posicoes(lido) == pytest.approx([1.26, 4.12, 7.26], abs=0.002)
    assert lido.y.min() > -0.05 * lido.y.max()


def test_fid_posicao_e_fase(e):
    conferir(e)
    assert e.tipo == "fid" and e.origem == "1" and e.solvente == "CDCl3"
    assert e.mhz == pytest.approx(400.13, abs=0.01)
    assert e.ppm[0] > e.ppm[-1]
    assert np.iscomplexobj(e.complexo) and e.complexo.shape == e.y.shape == e.ppm.shape
    assert len(e.y) == 32768  # potência de 2 a partir do dobro dos pontos
    assert len(e.fase) == 2 and all(type(p) is float for p in e.fase)


@pytest.mark.parametrize("fase", [0, 90, 170, 180, 190, 270])
def test_fid_nunca_sai_invertido(base, fase):
    # o "acme" divide pelo máximo e pode parar no espectro de cabeça para baixo
    conferir(carregar(pasta_fid(base, fase=fase, grpdly=68), "1"))


@pytest.mark.parametrize("opcoes", [
    {"grpdly": 68},  # atraso do filtro digital
    {"grpdly": 76, "dtypa": 2},
    {"bytorda": 1},
])
def test_fid_com_filtro_digital_e_formatos(base, opcoes):
    conferir(carregar(pasta_fid(base, fase=40, **opcoes), "1"))


def test_fid_e_deterministico_e_silencioso(base, e, capsys):
    outra_vez = carregar(pasta_fid(base, fase=40), "1")
    assert outra_vez.fase == e.fase
    assert capsys.readouterr() == ("", "")


@pytest.mark.parametrize("com_procs", [True, False])
def test_fid_escala_usa_sf_e_sem_procs_usa_bf1(base, com_procs):
    pasta = pasta_fid(base)
    if com_procs:  # BF1 a 0,09 ppm do SF
        pasta["1/acqus"] = pasta["1/acqus"].replace(b"BF1= 400.13\n", b"BF1= 400.130036\n")
        pasta["1/pdata/1/procs"] = pasta_bruker(base)["1/pdata/1/procs"]
    conferir(carregar(pasta, "1"))


def test_fid_sem_pasta_de_picos_no_sintetico(base):
    # sem "sinais", o FID sintético tem uma linha no maior pico do espectro
    lido = carregar(pasta_bruker(base, com_1r=False, com_fid=True), "1")
    assert lido.ppm[lido.y.argmax()] == pytest.approx(base.ppm[base.y.argmax()], abs=0.002)


def test_ajustar_fase(e):
    assert ajustar_fase(e, *e.fase).y == pytest.approx(e.y)
    invertido = ajustar_fase(e, e.fase[0] + 180, e.fase[1])
    assert invertido.y == pytest.approx(-e.y)
    assert invertido.fase == (e.fase[0] + 180, e.fase[1])


@pytest.mark.parametrize("cortar", [
    lambda fid: fid[:len(fid) // 2],
    lambda fid: fid[:-3],
    lambda fid: b"",
])
def test_fid_cortado(base, cortar):
    pasta = pasta_fid(base)
    pasta["1/fid"] = cortar(pasta["1/fid"])
    assert listar(pasta)[0]["motivo"] == "corrompido"
    with pytest.raises(ErroDeLeitura) as erro:
        carregar(pasta, "1")
    assert erro.value.motivo == "corrompido"


@pytest.mark.parametrize("modo", [0, 2])
def test_fid_de_aquisicao_antiga(base, modo):
    # canal único (0) ou sequencial (2): lido como complexo, o espectro sairia errado
    arquivos = pasta_fid(base)
    arquivos["1/acqus"] = arquivos["1/acqus"].replace(b"##$AQ_mod= 3", b"##$AQ_mod= %d" % modo)
    assert [i["motivo"] for i in listar(arquivos)] == ["formato"]
    with pytest.raises(ErroDeLeitura) as erro:
        carregar(arquivos, "1")
    assert erro.value.motivo == "formato"


def test_listar_nao_processa(base, monkeypatch):
    monkeypatch.setattr("leitor._processar_fid", None)
    assert listar(pasta_fid(base))[0]["motivo"] is None


@pytest.mark.parametrize("amplitude", [0, 1000])
def test_fid_sem_sinal(base, amplitude):
    pasta = pasta_fid(base)
    pontos = len(pasta["1/fid"]) // 4
    ruido = np.random.default_rng(0).normal(0, amplitude, pontos)
    pasta["1/fid"] = ruido.astype("<i4").tobytes()
    lido = carregar(pasta, "1")
    assert np.isfinite(lido.y).all() and np.isfinite(lido.fase).all()


@pytest.mark.skipif(not REAIS.is_dir(), reason="sem a pasta de espectros reais")
@pytest.mark.parametrize("amostra,dx", [
    ("Menthyl-Anthranilate", "Menthyl-Anthranilate 1h.dx"),
    ("Estudo_INPA_ET_benzeno", "Estudo_INPA_ET_benzeno.dx"),
])
def test_reais_iguais_ao_topspin(amostra, dx):
    raiz = REAIS / "brutos" / amostra
    arquivos = {c.relative_to(raiz).as_posix(): c.read_bytes()
                for c in raiz.rglob("*") if c.name in ("acqus", "fid", "procs")}
    lido = carregar(arquivos, "1")
    topspin = carregar({dx: (REAIS / dx).read_bytes()}, dx)
    dentro = (topspin.ppm < lido.ppm[0]) & (topspin.ppm > lido.ppm[-1])
    ppm, y = topspin.ppm[dentro], topspin.y[dentro]

    def correlacao(hz):
        return np.corrcoef(np.interp(ppm, lido.ppm[::-1] + hz / lido.mhz, lido.y[::-1]), y)[0, 1]

    desvios = np.arange(-2, 2.001, 0.02)
    valores = [correlacao(hz) for hz in desvios]
    desvio = desvios[np.argmax(valores)]
    print(f"{amostra}: correlação {correlacao(0):.4f}, desvio {desvio:+.2f} Hz, fase {lido.fase}")
    assert correlacao(0) > 0.97
    assert abs(desvio) < 0.3


@pytest.mark.parametrize("nucleo,lb", [("1H", 0.3), ("13C", 1.0)])
def test_fid_alargamento_por_nucleo(base, nucleo, lb, monkeypatch):
    usados = []
    original = ng.proc_base.em
    monkeypatch.setattr("leitor.ng.proc_base.em",
                        lambda fid, lb: usados.append(lb) or original(fid, lb=lb))
    lido = carregar(pasta_fid(base, nucleo=nucleo), "1")
    sw = len(base.ppm) * (base.ppm[0] - base.ppm[1]) * base.mhz
    assert usados == [pytest.approx(lb / sw)] and lido.nucleo == nucleo

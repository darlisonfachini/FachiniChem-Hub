import io
import zipfile
from dataclasses import replace

import numpy as np
import pytest

from leitor import ErroDeLeitura, carregar, listar
from sintetico import arquivo_dx, espectro, pasta_bruker

SINAIS = [(7.26, [], 1), (1.25, [(3, 7.0)], 3)]


@pytest.fixture(scope="module")
def e():
    return espectro(SINAIS)


def abrir(arquivos):
    return carregar(arquivos, listar(arquivos)[0]["id"])


def compactar(arquivos):
    saida = io.BytesIO()
    with zipfile.ZipFile(saida, "w", zipfile.ZIP_DEFLATED) as z:
        for nome, conteudo in arquivos.items():
            z.writestr(nome, conteudo)
    return saida.getvalue()


def renomear(pasta, novo):
    return {novo + nome.removeprefix("1"): conteudo for nome, conteudo in pasta.items()}


def mesmo_maior_pico(lido, e):
    return abs(lido.ppm[lido.y.argmax()] - e.ppm[e.y.argmax()]) < 0.001


def test_dx_volta_igual(e):
    arq = {"a.dx": arquivo_dx(e)}
    lido = abrir(arq)
    assert mesmo_maior_pico(lido, e)
    assert lido.mhz == pytest.approx(400.13) and lido.solvente == "CDCl3"
    assert lido.ppm[0] > lido.ppm[-1]
    assert lido.tipo == "dx" and lido.origem == "a.dx"
    assert lido.complexo is None and lido.fase is None
    assert listar(arq) == [{"id": "a.dx", "nome": "a.dx", "tipo": "dx", "nucleo": "1H", "motivo": None}]


@pytest.mark.parametrize("invertido", [False, True])
def test_dx_em_ppm_sem_offset(e, invertido):
    campos = {"XUNITS": "PPM", "$OFFSET": None, "$SWP": None, "$SF": None, ".OBSERVE FREQUENCY": None}
    if invertido:  # arquivo gravado do menor para o maior ppm
        e = replace(e, ppm=e.ppm[::-1], y=e.y[::-1])
    lido = abrir({"a.jdx": arquivo_dx(e, **campos)})
    assert mesmo_maior_pico(lido, e)
    assert lido.ppm[0] > lido.ppm[-1]
    assert lido.mhz is None


@pytest.mark.parametrize("unidade", ["HZ", None])
def test_dx_em_hz_sem_escala(e, unidade):
    arq = {"a.dx": arquivo_dx(e, **{"$OFFSET": None, "XUNITS": unidade})}
    with pytest.raises(ErroDeLeitura) as erro:
        abrir(arq)
    assert erro.value.motivo == "sem-escala"


@pytest.mark.parametrize("campos", [{"$SWP": 3000.0}, {"FIRSTX": None}])
def test_dx_com_escala_incoerente(e, campos):
    # exportar só uma região mantém o $OFFSET e o $SWP do espectro inteiro
    with pytest.raises(ErroDeLeitura) as erro:
        abrir({"a.dx": arquivo_dx(e, **campos)})
    assert erro.value.motivo == "sem-escala"


@pytest.mark.parametrize("campos,motivo,nucleo", [
    ({".OBSERVE NUCLEUS": "^19F"}, "nucleo", "19F"),
    ({"NUM DIM": 2}, "2d", None),
    ({"DATA TYPE": "NMR FID"}, "sem-dados", None),
])
def test_dx_que_nao_serve_aparece_na_lista(e, campos, motivo, nucleo):
    arq = {"a.dx": arquivo_dx(e, **campos)}
    item = listar(arq)[0]
    assert (item["motivo"], item["nucleo"]) == (motivo, nucleo)
    with pytest.raises(ErroDeLeitura) as erro:
        carregar(arq, item["id"])
    assert erro.value.motivo == motivo


def dx_cortado():
    inteiro = arquivo_dx(espectro(SINAIS, n=4096))
    return inteiro[:len(inteiro) // 2]


@pytest.mark.parametrize("conteudo,motivo", [(b"abc", "formato"), (dx_cortado(), "corrompido"),
                                             (b"##TITLE= x\n##END=\n", "corrompido")])
def test_recusa(conteudo, motivo):
    with pytest.raises(ErroDeLeitura) as erro:
        abrir({"a.dx": conteudo})
    assert erro.value.motivo == motivo


@pytest.mark.parametrize("arquivos", [{}, {"leiame.txt": b"abc"}, {"a.zip": b"abc"}])
def test_nada_para_abrir(arquivos):
    with pytest.raises(ErroDeLeitura) as erro:
        listar(arquivos)
    assert erro.value.motivo == "formato"


def test_1r_volta_igual(e):
    lido = abrir(pasta_bruker(e))
    assert lido.tipo == "1r" and lido.origem == "1"
    assert lido.ppm == pytest.approx(e.ppm)
    assert lido.y == pytest.approx(e.y, abs=1)
    assert lido.mhz == pytest.approx(400.13) and lido.solvente == "CDCl3"


def test_1r_respeita_nc_proc_e_bytordp(e):
    pasta = pasta_bruker(e)
    pasta["1/pdata/1/procs"] = (pasta["1/pdata/1/procs"]
                                .replace(b"NC_proc= 0", b"NC_proc= 3")
                                .replace(b"BYTORDP= 0", b"BYTORDP= 1"))
    pasta["1/pdata/1/1r"] = np.round(e.y / 8).astype(">i4").tobytes()
    assert abrir(pasta).y == pytest.approx(e.y, abs=4)


@pytest.mark.parametrize("troca,motivo", [
    ({"1/pdata/1/1r": b"\0" * 400}, "corrompido"),
    ({"1/pdata/1/1r": b"abc"}, "corrompido"),
    ({"1/pdata/1/procs": None}, "sem-escala"),
])
def test_1r_estragado(e, troca, motivo):
    pasta = {k: v for k, v in (pasta_bruker(e) | troca).items() if v is not None}
    assert listar(pasta)[0]["motivo"] == motivo


def test_pasta_prefere_1r(e):
    assert [i["tipo"] for i in listar(pasta_bruker(e, com_fid=True))] == ["1r"]


def test_pasta_so_com_fid(e):
    pasta = pasta_bruker(e, com_1r=False, com_fid=True)
    assert listar(pasta) == [{"id": "1", "nome": "1", "tipo": "fid", "nucleo": "1H", "motivo": None}]
    assert carregar(pasta, "1").tipo == "fid"


def test_zip_com_varios_experimentos(e):
    so_acqus = pasta_bruker(e, com_1r=False)
    dois_d = renomear(so_acqus, "3") | {"3/acqu2s": so_acqus["1/acqus"], "3/ser": b"\0" * 8}
    conteudo = compactar(pasta_bruker(e)
                         | renomear(pasta_bruker(e, nucleo="31P"), "2")
                         | dois_d
                         | renomear(so_acqus, "4"))
    motivos = {i["nome"]: i["motivo"] for i in listar({"lab.zip": conteudo})}
    assert motivos == {"1": None, "2": "nucleo", "3": "2d", "4": "sem-dados"}
    assert mesmo_maior_pico(carregar({"lab.zip": conteudo}, "lab.zip/1"), e)


def test_amostras_com_o_mesmo_numero_tem_ids_distintos(e):
    arquivos = renomear(pasta_bruker(e), "A/1") | renomear(pasta_bruker(e), "B/1")
    itens = listar(arquivos)
    assert [(i["id"], i["nome"]) for i in itens] == [("A/1", "1"), ("B/1", "1")]
    assert carregar(arquivos, "B/1").origem == "B/1"


def test_zip_ignora_caminho_com_pontos(e):
    conteudo = compactar(renomear(pasta_bruker(e), "../fora") | pasta_bruker(e))
    assert [i["id"] for i in listar({"lab.zip": conteudo})] == ["lab.zip/1"]


def test_zip_com_arquivo_grande_demais(e, monkeypatch):
    monkeypatch.setattr("leitor.LIMITE_DO_ZIP", 1000)
    assert listar({"lab.zip": compactar(pasta_bruker(e))})[0]["motivo"] == "corrompido"


@pytest.mark.parametrize("nucleo", ["1H", "13C"])
def test_guarda_o_nucleo(nucleo):
    e = espectro(SINAIS, nucleo=nucleo)
    for arquivos in ({"a.dx": arquivo_dx(e)}, pasta_bruker(e, nucleo=nucleo)):
        assert listar(arquivos)[0]["motivo"] is None
        assert abrir(arquivos).nucleo == nucleo


def test_sem_nucleo_declarado(e):
    assert abrir({"a.dx": arquivo_dx(e, **{".OBSERVE NUCLEUS": None})}).nucleo is None

"""Monta espectros e arquivos de teste, sem usar dados reais."""

from math import comb

import numpy as np

from leitor import Espectro


def _linhas(sinais, mhz):
    """[(posição em Hz, área)] de cada linha dos multipletos."""
    todas = []
    for centro, acoplamentos, n_h in sinais:
        linhas = [(centro * mhz, float(n_h))]
        for mult, j in acoplamentos:
            linhas = [(hz + (k - (mult - 1) / 2) * j, area * comb(mult - 1, k) / 2 ** (mult - 1))
                      for hz, area in linhas for k in range(mult)]
        todas += linhas
    return todas


def espectro(sinais, mhz=400.13, n=65536, largura=1.0, ruido=1e-4, semente=0, solvente="CDCl3",
             nucleo=None, janela=(14, -2)):
    """sinais = [(ppm, [(multiplicidade, J)], nH)]; largura e J em Hz."""
    ppm = janela[0] - np.arange(n) * (janela[0] - janela[1]) / n
    y = np.zeros(n)
    meia = largura / 2
    for hz, area in _linhas(sinais, mhz):
        y += area * meia / np.pi / ((ppm * mhz - hz) ** 2 + meia ** 2)
    y *= 1e6 / np.abs(y).max()
    y += np.random.default_rng(semente).normal(0, ruido * 1e6, n)
    return Espectro(ppm, y, mhz, solvente, "sintetico", "dx", None, None, nucleo)


def arquivo_dx(e, **cabecalho):
    """JCAMP-DX como o da Bruker. Um campo do cabeçalho com valor None é omitido."""
    n = len(e.ppm)
    sw = n * (e.ppm[0] - e.ppm[1]) * e.mhz
    em_ppm = cabecalho.get("XUNITS") == "PPM"
    fator = np.abs(e.y).max() / 1e7
    campos = {
        "TITLE": "sintetico",
        "JCAMPDX": "5.00",
        "DATA TYPE": "NMR SPECTRUM",
        ".OBSERVE FREQUENCY": e.mhz,
        ".OBSERVE NUCLEUS": f"^{e.nucleo or '1H'}",
        ".SOLVENT NAME": e.solvente,
        "$OFFSET": e.ppm[0],
        "$SWP": sw,
        "$SF": e.mhz,
        "XUNITS": "HZ",
        "FIRSTX": e.ppm[0] if em_ppm else sw * (n - 1) / n,
        "LASTX": e.ppm[-1] if em_ppm else 0,
        "YFACTOR": fator,
        "NPOINTS": n,
        **cabecalho,
    }
    linhas = [f"##{nome}= {valor}" for nome, valor in campos.items() if valor is not None]
    linhas.append("##XYDATA= (X++(Y..Y))")
    inteiros = np.round(e.y / fator).astype(np.int64)
    for i in range(0, n, 8):
        linhas.append(f"{n - 1 - i} " + " ".join(map(str, inteiros[i:i + 8])))
    linhas.append("##END=")
    return "\n".join(linhas).encode()


def _parametros(**campos):
    linhas = ["##TITLE= Parameter file", "##JCAMPDX= 5.0"]
    linhas += [f"##${nome}= {valor}" for nome, valor in campos.items()]
    return "\n".join(linhas + ["##END=", ""]).encode()


def _fid(sinais, mhz, portadora, sw, n, largura, fase, grpdly):
    """n pontos complexos. Convenção da Bruker, conferida com os FIDs reais: frequência acima
    da portadora (ppm maior) gira como exp(+2πiνt)."""
    t = np.arange(n) / sw
    fid = sum(area * np.exp(2j * np.pi * (hz - portadora) * t) for hz, area in _linhas(sinais, mhz))
    fid *= np.exp(-np.pi * largura * t + 1j * np.radians(fase))
    fid = np.roll(fid, grpdly)  # o filtro digital atrasa o sinal em GRPDLY pontos
    return fid * (1e6 / np.abs(fid).max())


def pasta_bruker(e, com_1r=True, com_fid=False, nucleo="1H", sinais=None, largura=1.0, fase=0.0,
                 grpdly=0, dtypa=0, bytorda=0):
    """Experimento na pasta "1", com os arquivos que o leitor usa.

    As opções depois de "nucleo" valem para o FID; sem "sinais", ele tem uma só linha no maior
    pico de "e". A fase é a inicial, em graus.
    """
    n = len(e.ppm)
    sw = n * (e.ppm[0] - e.ppm[1]) * e.mhz
    # Com FID, a portadora fica no meio da janela de "e", e SF continua sendo e.mhz.
    portadora = e.ppm[0] * e.mhz - sw / 2 if com_fid else 0
    sfo1 = e.mhz + portadora / 1e6
    pasta = {"1/acqus": _parametros(NUC1=f"<{nucleo}>", SFO1=sfo1, BF1=e.mhz,
                                    SOLVENT=f"<{e.solvente}>", SW_h=sw, TD=2 * n, AQ_mod=3,
                                    BYTORDA=bytorda, DTYPA=dtypa, DECIM=2440, DSPFVS=20,
                                    GRPDLY=grpdly)}
    if com_1r:
        pasta["1/pdata/1/procs"] = _parametros(OFFSET=e.ppm[0], SF=e.mhz, SW_p=sw, SI=n, XDIM=n,
                                               NC_proc=0, BYTORDP=0, DTYPP=0)
        pasta["1/pdata/1/1r"] = np.round(e.y).astype("<i4").tobytes()
    if com_fid:
        sinais = sinais or [(e.ppm[e.y.argmax()], [], 1)]
        fid = _fid(sinais, e.mhz, portadora, sw, n, largura, fase, grpdly)
        intercalado = np.column_stack([fid.real, fid.imag]).ravel()
        tipo = (">" if bytorda else "<") + ("f8" if dtypa == 2 else "i4")
        if dtypa != 2:
            intercalado = np.round(intercalado)
        pasta["1/fid"] = intercalado.astype(tipo).tobytes()
    return pasta

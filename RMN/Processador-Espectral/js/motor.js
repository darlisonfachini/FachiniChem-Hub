// Carrega o Python no navegador (Pyodide) e chama o leitor.py.
const Motor = (() => {
  const ORIGEM = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

  // Ponte em Python: um Espectro por aba ("1H" e "13C"); devolve só objetos simples.
  const PONTE = `
from dataclasses import replace

import numpy as np
from js import Object
from pyodide.ffi import jsnull, to_js

import leitor

atual = {}
novo = {}  # lido, mas ainda não adotado pela tela
eixo = {}  # o ppm do arquivo, para calibrar e voltar sem acumular erro


def vetor(a):
    return np.ascontiguousarray(a, float)


def opcional(valor):
    # Campo vazio: o null do JavaScript chega como jsnull, não como None.
    return None if valor is jsnull else valor


def executar(funcao, args):
    if funcao == "solventes":
        return {"nomes": leitor.SOLVENTES}
    if funcao in ("listar", "carregar"):
        arquivos = {nome: bytes(conteudo) for nome, conteudo in args[0].items()}
        if funcao == "listar":
            return leitor.listar(arquivos)
        id, aba = args[1:]
        e = leitor.carregar(arquivos, id)
        e.nucleo = e.nucleo or aba
        novo[aba] = e
        return {"ppm": vetor(e.ppm), "y": vetor(e.y), "mhz": e.mhz, "solvente": e.solvente,
                "reconhecido": leitor.reconhecer_solvente(e.solvente), "origem": e.origem,
                "valores": leitor.valores_do_solvente(e.solvente, aba),
                "tipo": e.tipo, "fase": e.fase and list(e.fase)}
    aba, *args = args
    if funcao == "adotar":
        atual[aba] = novo.pop(aba)
        eixo[aba] = atual[aba].ppm
        return {}
    e = atual[aba]
    if funcao == "campos":
        mhz, solvente = map(opcional, args)
        atual[aba] = replace(e, mhz=mhz, solvente=solvente)
        return {"reconhecido": leitor.reconhecer_solvente(solvente),
                "valores": leitor.valores_do_solvente(solvente, aba)}
    if funcao == "calibrar":  # o desvio conta a partir da escala do arquivo
        atual[aba] = e = leitor.calibrar(replace(e, ppm=eixo[aba]), *args)
        return {"ppm": vetor(e.ppm)}
    if funcao == "ajustar_fase":
        atual[aba] = e = leitor.ajustar_fase(e, *args)
        return {"y": vetor(e.y), "fase": list(e.fase)}
    if funcao == "sinais":
        return leitor.achar_sinais(e)
    if funcao == "medir":
        return leitor.medir(e, *args)
    return {"sinal": leitor.sinal_em(e, *args)}


def chamar(funcao, args):
    try:
        valor = executar(funcao, args.to_py())
    except leitor.ErroDeLeitura as erro:
        valor = {"erro": erro.motivo}
    return to_js(valor, dict_converter=Object.fromEntries)
`;

  let pronto = null;
  let avisar = () => {};
  let chamarNoPython = null;
  let fila = Promise.resolve();

  // Deixa o navegador desenhar a mensagem antes de um trabalho demorado.
  // O segundo relógio vale quando a aba está escondida e não há desenho.
  const pintar = () => new Promise((ok) => {
    requestAnimationFrame(() => setTimeout(ok));
    setTimeout(ok, 200);
  });

  const carregarScript = (endereco) => new Promise((ok, falha) => {
    const script = document.createElement("script");
    script.src = endereco;
    script.onload = ok;
    script.onerror = () => {
      script.remove();
      falha(new Error(`não baixou ${endereco}`));
    };
    document.head.append(script);
  });

  async function montar() {
    avisar("Baixando o Python");
    if (!window.loadPyodide) await carregarScript(`${ORIGEM}pyodide.js`);
    const py = await window.loadPyodide({ indexURL: ORIGEM });
    avisar("Preparando as bibliotecas");
    await pintar();
    await py.loadPackage(["numpy", "scipy"]);
    py.unpackArchive(Uint8Array.from(atob(NMRGLUE_WHL), (c) => c.charCodeAt(0)), "wheel");
    py.FS.writeFile("leitor.py", LEITOR_PY);
    await pintar();
    // Falha aqui se o NumPy ou o SciPy não chegaram: o loadPackage não avisa.
    py.runPython(PONTE);
    chamarNoPython = py.globals.get("chamar");
    avisar("Pronto");
  }

  function iniciar(aoMudar) {
    if (aoMudar) avisar = aoMudar;
    pronto ??= montar().catch((causa) => {
      pronto = null; // permite tentar de novo
      console.error(causa);
      throw Object.assign(new Error("O Python não carregou.", { cause: causa }), { motivo: "sem-internet" });
    });
    return pronto;
  }

  // Uma chamada por vez, na ordem em que foram pedidas.
  function chamar(funcao, ...args) {
    const resposta = fila.then(async () => {
      await iniciar();
      await pintar();
      const valor = chamarNoPython(funcao, args);
      if (valor.erro) throw Object.assign(new Error(valor.erro), { motivo: valor.erro });
      return valor;
    });
    fila = resposta.catch(() => {});
    return resposta;
  }

  return { iniciar, chamar };
})();

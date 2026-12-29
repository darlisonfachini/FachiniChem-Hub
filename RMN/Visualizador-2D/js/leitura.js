// Dos arquivos abertos aos espectros: reconhece JCAMP, .zip e pasta Bruker.
const Leitura = (() => {
  // {itens: [{id, dim, abrir()}], falhas: [{id, motivo}]}. arquivos: {caminho: Uint8Array}.
  async function examinar(arquivos) {
    const itens = [];
    const falhas = [];
    const soltos = {};
    for (const [caminho, bytes] of Object.entries(arquivos)) {
      try {
        if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
          const dentro = await Zip.abrir(bytes, (nome) => Bruker.serve(nome) || /\.j?dx$/i.test(nome));
          const nome = caminho.replace(/\.zip$/i, "");
          const outros = {};
          for (const [c, b] of Object.entries(dentro)) (/\.j?dx$/i.test(c) ? outros : soltos)[`${nome}/${c}`] = b;
          for (const [c, b] of Object.entries(outros)) itens.push(...doJcamp(c, b));
          if (!Object.keys(dentro).length) falhas.push({ id: caminho, motivo: "sem-dados" });
        } else if (Bruker.serve(caminho)) {
          soltos[caminho] = bytes;
        } else {
          itens.push(...doJcamp(caminho, bytes));
        }
      } catch (erro) {
        falhas.push({ id: caminho, motivo: motivoDe(erro) });
      }
    }
    for (const item of Bruker.listar(soltos)) {
      itens.push({ id: item.id, titulo: item.titulo, dim: item.dim, abrir: () => pronto(Bruker.ler(item)) });
    }
    itens.sort((a, b) => a.id.localeCompare(b.id, "pt-BR", { numeric: true }));
    return { itens, falhas };
  }

  function doJcamp(id, bytes) {
    return Jcamp.ler(bytes).map((e) => ({ id, titulo: e.titulo, dim: e.dim, abrir: () => pronto({ ...e, origem: id }) }));
  }

  function motivoDe(erro) {
    if (erro.motivo) return erro.motivo;
    console.error(erro);
    return "corrompido";
  }

  function pronto(e) {
    if (e.dim === 1) return e;
    if (!e.f2.nuc || !e.f1.nuc) throw new ErroDeLeitura("nucleo");
    const medida = Contorno.medir(e.y);
    if (!(medida.maior > 0)) throw new ErroDeLeitura("sem-dados");
    return Experimento.ajustarEixos(Object.assign(e, medida));
  }

  return { examinar, motivoDe };
})();

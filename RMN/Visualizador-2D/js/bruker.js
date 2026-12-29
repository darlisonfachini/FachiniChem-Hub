// Pasta Bruker: 2rr (2D processado), ser (FID 2D) e 1r (1D processado).
const Bruker = (() => {
  const USADOS = /(^|\/)(acqus|acqu2s|ser|nuslist|pdata\/\d+\/(procs|proc2s|2rr|1r|title))$/;
  const serve = (caminho) => USADOS.test(caminho);
  const texto = (bytes) => new TextDecoder("latin1").decode(bytes);

  // "##$NOME= valor" vira {NOME: "valor"}, sem os < > dos textos.
  function parametros(bytes) {
    const p = {};
    for (const [, nome, valor] of texto(bytes).matchAll(/^##\$([^=\s]+)= ?(.*)$/gm)) {
      p[nome] = valor.trim().replace(/^<(.*)>$/, "$1");
    }
    return p;
  }

  // Os experimentos encontrados, em ordem: {id, dim, processado, pasta, motivo}.
  function listar(arquivos) {
    const pastas = new Map();
    for (const caminho of Object.keys(arquivos)) {
      const m = caminho.match(/^(.*?)(acqus|acqu2s|ser|nuslist|pdata\/(\d+)\/(?:procs|proc2s|2rr|1r|title))$/);
      if (!m || (m[1] && !m[1].endsWith("/"))) continue;
      if (!pastas.has(m[1])) pastas.set(m[1], { arquivos: {}, numeros: new Set() });
      const pasta = pastas.get(m[1]);
      pasta.arquivos[m[2]] = arquivos[caminho];
      if (m[3]) pasta.numeros.add(Number(m[3]));
    }
    const itens = [];
    for (const [nome, { arquivos: a, numeros }] of pastas) {
      const com = (arquivo) => [...numeros].sort((x, y) => x - y).find((n) => a[`pdata/${n}/${arquivo}`] && a[`pdata/${n}/procs`]);
      const [n2, n1] = [com("2rr"), com("1r")];
      const id = nome.replace(/\/$/, "") || "experimento";
      const base = { id, arquivos: a, titulo: titulo(a, n2 ?? n1 ?? 1) };
      if (n2 !== undefined && a[`pdata/${n2}/proc2s`]) itens.push({ ...base, dim: 2, n: n2 });
      else if (a.ser && a.acqus && a.acqu2s) itens.push({ ...base, dim: 2, fid: true });
      else if (n1 !== undefined) itens.push({ ...base, dim: 1, n: n1 });
    }
    return itens;
  }

  const titulo = (a, n) => (a[`pdata/${n}/title`] ? texto(a[`pdata/${n}/title`]).trim().split(/\r?\n/)[0] : "");

  function numeros(bytes, p, chave, tipo) {
    const f64 = Number(p[tipo]) === 2;
    const menor = Number(p[chave]) !== 1;
    const largura = f64 ? 8 : 4;
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { n: Math.floor(bytes.length / largura), em: f64 ? (i) => v.getFloat64(i * 8, menor) : (i) => v.getInt32(i * 4, menor) };
  }

  function eixo(p, nuc) {
    const [ini, sw, mhz, n] = [p.OFFSET, p.SW_p, p.SF, p.SI].map(Number);
    if (![ini, sw, mhz].every(Number.isFinite) || !(sw > 0) || !(mhz > 0) || !(n > 1)) throw new ErroDeLeitura("sem-escala");
    return { ini, passo: -sw / mhz / n, n, mhz, nuc: Nucleo.limpar(p.AXNUC) ?? nuc };
  }

  function ler(item) {
    const a = item.arquivos;
    const aq = a.acqus ? parametros(a.acqus) : {};
    const aq2 = a.acqu2s ? parametros(a.acqu2s) : {};
    if (item.dim === 2 && Experimento.pseudo(aq.PULPROG)) throw new ErroDeLeitura("pseudo");
    const comum = { origem: item.id, titulo: item.titulo, solvente: aq.SOLVENT ?? "" };
    const daPasta = (nome) => Object.entries(a).find(([c]) => c.endsWith(`/${nome}`))?.[1];
    for (const [par, nome] of [[aq, "procs"], [aq2, "proc2s"]]) {
      if (item.fid && daPasta(nome)) par.SF = parametros(daPasta(nome)).SF;
    }
    if (item.fid) return { ...comum, dim: 2, ...Fid.preparar(serie(a, aq, aq2), aq, aq2) };
    const pasta = `pdata/${item.n}/`;
    const p = parametros(a[`${pasta}procs`]);
    const f2 = eixo(p, Nucleo.limpar(aq.NUC1));
    if (item.dim === 1) {
      const d = numeros(a[`${pasta}1r`], p, "BYTORDP", "DTYPP");
      if (d.n < f2.n) throw new ErroDeLeitura("corrompido");
      return { ...comum, dim: 1, f2, y: Float32Array.from({ length: f2.n }, (_, i) => d.em(i)) };
    }
    const q = parametros(a[`${pasta}proc2s`]);
    const f1 = eixo(q, Nucleo.limpar(aq2.NUC1));
    const d = numeros(a[`${pasta}2rr`], p, "BYTORDP", "DTYPP");
    if (d.n < f1.n * f2.n) throw new ErroDeLeitura("corrompido");
    // O 2rr vem em blocos de XDIM pontos em cada direção.
    const [b2, b1] = [Number(p.XDIM) || f2.n, Number(q.XDIM) || f1.n];
    const y = new Float32Array(f1.n * f2.n);
    let k = 0;
    for (let i0 = 0; i0 < f1.n; i0 += b1) {
      for (let j0 = 0; j0 < f2.n; j0 += b2) {
        for (let i = i0; i < i0 + b1; i++) for (let j = j0; j < j0 + b2; j++) y[i * f2.n + j] = d.em(k++);
      }
    }
    return { ...comum, dim: 2, nome: Experimento.reconhecer(aq.PULPROG, item.titulo, f2.nuc, f1.nuc), f2, f1, y };
  }

  // As linhas do ser: {np, linhas, re(l, k), im(l, k)}.
  function serie(a, aq, aq2) {
    if (a.nuslist || Number(aq.FnTYPE) === 2) throw new ErroDeLeitura("nus");
    const d = numeros(a.ser, aq, "BYTORDA", "DTYPA");
    const td = Number(aq.TD);
    const bloco = Number(aq.DTYPA) === 2 ? 128 : 256; // cada FID ocupa um múltiplo de 1024 bytes
    const passo = Math.ceil(td / bloco) * bloco;
    const linhas = Math.min(Number(aq2.TD), Math.floor(d.n / passo));
    if (!(td > 1) || !(linhas > 1)) throw new ErroDeLeitura("corrompido");
    return { np: td >> 1, linhas, re: (l, k) => d.em(l * passo + 2 * k), im: (l, k) => d.em(l * passo + 2 * k + 1) };
  }

  return { serve, listar, ler, parametros };
})();

// JCAMP-DX: espectro 2D, FID 2D da Bruker e espectro 1D.
const Jcamp = (() => {
  const SQZ = Object.fromEntries([..."@ABCDEFGHI"].map((c, i) => [c, `+${i}`]).concat([..."abcdefghi"].map((c, i) => [c, `-${i + 1}`])));
  const DIF = Object.fromEntries([..."%JKLMNOPQR"].map((c, i) => [c, `${i}`]).concat([..."jklmnopqr"].map((c, i) => [c, `-${i + 1}`])));
  const DUP = Object.fromEntries([..."STUVWXYZs"].map((c, i) => [c, i + 1]));

  // Decodifica a tabela em saida[inicio...]. Devolve quantos valores vieram e quantas
  // conferências de fim de linha (modo DIF) não bateram.
  function tabela(texto, saida, inicio, n) {
    let pos = inicio;
    let erros = 0;
    let anterior = null;
    let linhaDif = false;
    const por = (v) => {
      if (pos < inicio + n) saida[pos] = v;
      pos++;
    };
    for (const linha of texto.split(/\r?\n/)) {
      const limpa = linha.replace(/\$\$.*/, "").trim();
      if (!limpa) continue;
      // Em ASDF, "E" e "e" são algarismos; expoente só existe em número escrito por extenso.
      const comExpoente = !/[%@A-DF-Za-df-z]/.test(limpa) && /\s|[eE][+-]/.test(limpa);
      const pedacos = limpa.match(comExpoente ? /[+-]?\d*\.?\d+(?:\.(?!\d))?(?:[eE][+-]?\d+)?/g : /[@A-Za-z%+-]?\d*\.?\d*/g) ?? [];
      let conferir = linhaDif;
      let passo = null;
      linhaDif = false;
      for (const pedaco of pedacos.slice(1)) { // o primeiro é o x
        if (!pedaco) continue;
        const c = pedaco[0];
        if (c in DUP) {
          for (let k = Number(DUP[c] + pedaco.slice(1)) - 1; k > 0; k--) {
            if (linhaDif) anterior += passo;
            por(anterior);
          }
          continue;
        }
        let v;
        if (c in DIF) {
          passo = Number(DIF[c] + pedaco.slice(1));
          v = anterior + passo;
          linhaDif = true;
        } else {
          v = Number(c in SQZ ? SQZ[c] + pedaco.slice(1) : pedaco);
          linhaDif = false;
        }
        if (Number.isNaN(v)) throw new ErroDeLeitura("corrompido");
        if (conferir) { // repete o último valor da linha de cima
          conferir = false;
          if (Math.abs(v - anterior) > 1e-6 * Math.max(1, Math.abs(v))) erros++;
          anterior = v;
          continue;
        }
        anterior = v;
        por(v);
      }
    }
    return { valores: pos - inicio, erros };
  }

  const chaveDe = (nome) => nome.replace(/[\s_/-]/g, "").toUpperCase();

  // Um bloco vira {campos: Map(chave, [valores]), texto}. "$OFFSET" pode aparecer duas vezes: F2 e F1.
  function campos(texto) {
    const mapa = new Map();
    for (const [, nome, valor] of texto.matchAll(/^##([^=\r\n]+)=(.*)$/gm)) {
      const chave = chaveDe(nome);
      if (chave === "PAGE") break; // depois daqui são só os dados
      const limpo = valor.replace(/\$\$.*/, "").trim().replace(/^<(.*)>$/, "$1");
      if (mapa.has(chave)) mapa.get(chave).push(limpo);
      else mapa.set(chave, [limpo]);
    }
    return mapa;
  }

  const lista = (c, chave) => (c.get(chave)?.[0] ?? "").split(",").map((s) => s.trim());

  function blocos(texto) {
    const inicios = [...texto.matchAll(/^##TITLE=/gm)].map((m) => m.index);
    if (!inicios.length) throw new ErroDeLeitura("formato");
    return inicios.map((i, k) => texto.slice(i, inicios[k + 1])).map((t) => ({ texto: t, campos: campos(t) }));
  }

  // O eixo em ppm de um lado (0 = F2, 1 = F1) do espectro 2D.
  function eixo(c, lado, n) {
    const k = lado === 0 ? 1 : 0; // nas listas, F1 vem primeiro
    const nuc = Nucleo.limpar(lista(c, ".NUCLEUS")[k]) ?? Nucleo.limpar(c.get("$AXNUC")?.[lado]) ?? Nucleo.limpar(c.get("$NUC1")?.[lado]);
    const [primeiro, ultimo] = ["FIRST", "LAST"].map((f) => Number(lista(c, f)[k]));
    const largura = primeiro - ultimo;
    if (!Number.isFinite(largura) || largura === 0) throw new ErroDeLeitura("sem-escala");
    const unidade = lista(c, "UNITS")[k].toUpperCase();
    const observada = Number(c.get(".OBSERVEFREQUENCY")?.[0]);
    const doNucleo = Nucleo.limpar(c.get(".OBSERVENUCLEUS")?.[0]) ?? "1H";
    const calculada = observada * (Nucleo.RAZAO[nuc] ?? NaN) / (Nucleo.RAZAO[doNucleo] ?? NaN);
    const sf = Number(c.get("$SF")?.[lado]);
    const mhz = sf > 0 ? sf : calculada;
    if (!(mhz > 0)) throw new ErroDeLeitura("sem-escala");
    const escala = unidade === "PPM" ? 1 : mhz;
    const deslocamento = Number(c.get("$OFFSET")?.[lado]);
    // O FIRST em Hz da Bruker pode começar em zero; o $OFFSET já está em ppm.
    const ini = c.get("$OFFSET")?.length >= 2 && Number.isFinite(deslocamento) && unidade !== "PPM" ? deslocamento : primeiro / escala;
    return { ini, passo: -largura / escala / (n - 1), n, mhz, nuc };
  }

  function paginas(texto) {
    return texto.split(/^##PAGE=/m).slice(1).map((p) => {
      const m = p.match(/^##DATA ?TABLE=(.*)$/m);
      if (!m) throw new ErroDeLeitura("corrompido");
      const corpo = p.slice(m.index + m[0].length);
      const fim = corpo.search(/^##/m);
      return { forma: m[1], corpo: fim < 0 ? corpo : corpo.slice(0, fim) };
    });
  }

  function dois({ texto, campos: c }) {
    const [n1, n2] = lista(c, "VARDIM").map(Number);
    const comum = { titulo: c.get("TITLE")?.[0] ?? "", solvente: c.get("$SOLVENT")?.[0] ?? c.get(".SOLVENTNAME")?.[0] ?? "" };
    const programa = c.get("$PULPROG")?.[0] ?? c.get(".PULSESEQUENCE")?.[0] ?? "";
    if (Experimento.pseudo(programa)) throw new ErroDeLeitura("pseudo");
    if (!(n1 > 1) || !(n2 > 1)) throw new ErroDeLeitura("corrompido");
    const pags = paginas(texto);
    const ler = (p, onde, i) => {
      const { valores, erros } = tabela(p.corpo, onde, i * n2, n2);
      if (valores < n2 - 1 || erros) throw new ErroDeLeitura("corrompido");
    };
    if (/FID/.test(c.get("NTUPLES")[0].toUpperCase())) {
      const [aq, aq2] = [0, 1].map((k) => Object.fromEntries([...c].filter(([n]) => n.startsWith("$"))
        .map(([n, v]) => [n.slice(1), v[k] ?? v[0]])));
      if (!aq.GRPDLY || c.get("$FNMODE")?.length !== 2) throw new ErroDeLeitura("fid");
      const partes = ["R", "I"].map((letra) => pags.filter((p) => p.forma.includes(`(${letra}..${letra})`)));
      if (partes.some((p) => p.length < n1)) throw new ErroDeLeitura("corrompido");
      const [re, im] = partes.map((p) => {
        const y = new Float32Array(n1 * n2);
        p.slice(0, n1).forEach((q, i) => ler(q, y, i));
        return y;
      });
      const serie = { np: n2, linhas: n1, re: (l, k) => re[l * n2 + k], im: (l, k) => im[l * n2 + k] };
      const nomes = { FnMODE: "FNMODE", SW_h: "SWH", SW_p: "SWP" };
      for (const p of [aq, aq2]) for (const [certo, chave] of Object.entries(nomes)) p[certo] ??= p[chave];
      return { ...comum, dim: 2, ...Fid.preparar(serie, aq, aq2) };
    }
    if (pags.length < n1) throw new ErroDeLeitura("corrompido");
    const y = new Float32Array(n1 * n2);
    pags.slice(0, n1).forEach((p, i) => ler(p, y, i));
    const [f2, f1] = [eixo(c, 0, n2), eixo(c, 1, n1)];
    return { ...comum, dim: 2, nome: Experimento.reconhecer(programa, comum.titulo, f2.nuc, f1.nuc), f2, f1, y };
  }

  function um({ texto, campos: c }) {
    const m = texto.match(/^##(?:XYDATA|DATA ?TABLE)=.*$/m);
    const ntuplas = c.has("NTUPLES");
    const n = Number(ntuplas ? lista(c, "VARDIM")[0] : c.get("NPOINTS")?.[0]);
    const mhz = Number(c.get("$SF")?.[0]) || Number(c.get(".OBSERVEFREQUENCY")?.[0]);
    const nuc = Nucleo.limpar(c.get(".OBSERVENUCLEUS")?.[0]);
    if (!m || !(n > 1)) throw new ErroDeLeitura("corrompido");
    const [primeiro, ultimo] = ntuplas ? [lista(c, "FIRST")[0], lista(c, "LAST")[0]].map(Number)
      : ["FIRSTX", "LASTX"].map((k) => Number(c.get(k)?.[0]));
    const unidade = (ntuplas ? lista(c, "UNITS")[0] : c.get("XUNITS")?.[0] ?? "").toUpperCase();
    if (!Number.isFinite(primeiro - ultimo) || (unidade !== "PPM" && !(mhz > 0))) throw new ErroDeLeitura("sem-escala");
    const escala = unidade === "PPM" ? 1 : mhz;
    const corpo = texto.slice(m.index + m[0].length);
    const fim = corpo.search(/^##/m);
    let y = new Float32Array(n);
    if (tabela(fim < 0 ? corpo : corpo.slice(0, fim), y, 0, n).valores < n - 1) throw new ErroDeLeitura("corrompido");
    const deslocamento = Number(c.get("$OFFSET")?.[0]);
    let [a, b] = [primeiro, ultimo];
    if (a < b) { // ppm crescente: vira
      y = y.reverse();
      [a, b] = [b, a];
    }
    const ini = Number.isFinite(deslocamento) && unidade !== "PPM" ? deslocamento : a / escala;
    return { dim: 1, titulo: c.get("TITLE")?.[0] ?? "", f2: { ini, passo: -(a - b) / escala / (n - 1), n, mhz, nuc }, y };
  }

  // Os espectros do arquivo. Quando há o FID e o espectro pronto do mesmo 2D, fica o pronto.
  function ler(bytes) {
    const texto = new TextDecoder("latin1").decode(bytes);
    const todos = blocos(texto).map((b) => {
      const tipo = `${b.campos.get("DATATYPE")?.[0] ?? ""} ${b.campos.get("NTUPLES")?.[0] ?? ""}`.toUpperCase();
      const dimensoes = lista(b.campos, "VARNAME").filter((v) => /^(FREQUENCY|TIME)\d/i.test(v)).length;
      if (dimensoes === 2) return { ...b, dim: 2, fid: /FID/.test(tipo) };
      return /NMR SPECTRUM/.test(tipo) && dimensoes < 2 ? { ...b, dim: 1 } : null;
    }).filter(Boolean);
    const pronto = todos.some((b) => b.dim === 2 && !b.fid);
    const usados = todos.filter((b) => !(b.fid && pronto));
    if (!usados.length) throw new ErroDeLeitura(/NMR/i.test(texto.slice(0, 5000)) ? "sem-dados" : "formato");
    return usados.map((b) => (b.dim === 2 ? dois(b) : um(b)));
  }

  return { ler, tabela };
})();

// Lê a lista de sinais que a pessoa digitou ou colou.
const Leitura = (() => {
  const SUBSCRITOS = "₀₁₂₃₄₅₆₇₈₉", SOBRESCRITOS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const NOME = String.raw`quint[td]?|quin|pent|sext|sept|hept|nonet|[sdtqmhp]{1,5}`;
  const MULT = `(?:(?:br|b|l|app?|ap)\\.?\\s*)?(?:${NOME})(?:\\s+(?:largo|larga|l|br)\\b|l|b)?`;
  const IGUAIS = { quin: "quint", pent: "quint", p: "quint", h: "sext", hept: "sept" };
  // Número que não é deslocamento: frequência, J, integral.
  const NAO_E_DELTA = /\d?J(?:[^\d=\n;]{0,3}[\w,'\- ]{0,10}=)?\s*=?\s*(?:\d+(?:[.,]\d+)?(?:\s*[,;e]\s*\d+(?:[.,]\d+)?)*\s*Hz|\d+(?:[.,]\d+)?)|\b[HC]-?\d{1,2}[a-z']?(?=[\s:,(])|\b\d{1,2}\)|\b\d+(?:[,']\d+)*'?-(?=[a-zà-ÿ]{2})|\d+(?:[.,]\d+)?\s*(?:MHz|Hz|°\s*C|K\b|H\b)|(?<![\d.,])\d{1,2}\s*C\b/gi;
  // Multiplicidades por extenso, em português e em inglês.
  const EXTENSO = [[/\b(?:singlet[eo]?s?)\b/gi, "s"], [/\b(?:du[pb]let[eo]s?|doublets?)\b/gi, "d"], [/\b(?:triplet[eo]?s?)\b/gi, "t"], [/\b(?:quartet[eo]?s?|quadruplet[eo]?s?)\b/gi, "q"],
    [/\b(?:quintet[eo]?s?|pentet[eo]?s?|quintuplet[eo]?s?)\b/gi, "quint"], [/\b(?:sextet[eo]?s?)\b/gi, "sext"], [/\b(?:septet[eo]?s?|heptet[eo]?s?)\b/gi, "sept"], [/\b(?:multiplet[eo]?s?)\b/gi, "m"], [/\b(?:broad)\b/gi, "br"],
    [/\b([dtq]) (?:of|de) ([dtq])\b/g, "$1$2"]];
  const OUTRA_TECNICA = /(?:\b(?:HRMS|LRMS|EMAR|HR-?ESI|ESI|MS|EM|FT-?IR|IR|IV|UV|HPLC|CLAE|TLC|CCD|Anal\.|Rf|R_f|mp|m\.p\.|Mp|pf|p\.f\.|PF|m\/z|Yield|yield|Rendimento|rendimento)|\[(?:α|a)\]\s*D?)(?=[\s:(=\d-])/;
  const ELEMENTO = "(?:H|D|Li|B|C|N|O|F|Na|Al|Si|P|S|V|Co|Se|Rh|Ag|Cd|Sn|Te|W|Pt|Hg|Tl|Pb)";
  const LIMITES = { c: [-60, 300], h: [-20, 40] }; // ppm
  // Entre parênteses: "(CH₃)", "(2CH)", "(Cq)" dizem os H do carbono; "2H", a integral.
  const TIPO = /[(,;]\s*(?:\d+\s*[×x]?\s*(?=CH))?(CH3|CH2|CH|Cq|C)\s*(?=[,;)])/;
  const TIPOS = { C: 0, Cq: 0, CH: 1, CH2: 2, CH3: 3 };
  // "0,6H" é uma integral quebrada; em "7,1,2H" a vírgula depois do número só separa.
  const INTEGRAL = /(?:(?<!\d)[(,;]\s*(\d{1,2}[.,]\d+)|[(,;]\s*(\d{1,2}(?:\.\d+)?))\s*H\b/;
  const SOLTA = /^(\d{1,2}(?:[.,]\d+)?)\s*H$/i;

  const simples = (texto) => [...texto].map((c) => {
    const i = Math.max(SUBSCRITOS.indexOf(c), SOBRESCRITOS.indexOf(c));
    return i < 0 ? c : String(i);
  }).join("");

  // "br s", "sl" e "s largo" são a mesma coisa; "p" e "quin" são quinteto.
  function multiplicidade(texto) {
    if (!texto) return "";
    const t = texto.toLowerCase().replace(/[.\s]+/g, " ").trim();
    const partes = /^(?:app? ?)?(?:(br|b|l) ?)?(.*?)(?: (largo|larga|l|br)|(l|b))?$/.exec(t);
    const base = IGUAIS[partes[2]] ?? partes[2];
    return partes[1] || partes[3] || partes[4] ? `${base} largo` : base;
  }

  // A posição logo depois do parêntese que fecha o que abre em `inicio`.
  function fimDoParentese(texto, inicio) {
    let nivel = 0;
    for (let i = inicio; i < texto.length; i++) {
      if (texto[i] === "(") nivel++;
      if (texto[i] === ")" && --nivel === 0) return i + 1;
    }
    // Parêntese esquecido aberto: termina antes do próximo "δ (".
    const proximo = texto.slice(inicio + 1).search(/[,;]\s*\d+[.,]\d+\s*\(/);
    return proximo < 0 ? texto.length : inicio + 1 + proximo;
  }

  // Um trecho por espectro, quando o texto traz ¹H e ¹³C juntos. O que vem depois do RMN fica de fora.
  function trechos(texto) {
    // Todo núcleo conta: o que vem depois de "31P RMN" não é sinal de ¹H nem de ¹³C.
    const titulo = new RegExp(`\\b(\\d{1,3}\\s*${ELEMENTO})\\b(?:\\{[^}]*\\})?[^\\s\\d(]*\\s*(?:RMN|NMR)|(?:RMN|NMR)(?:\\s+de)?[\\s-]*(\\d{1,3}\\s*${ELEMENTO})\\b`, "gi");
    const titulos = [...simples(texto).matchAll(titulo)];
    const inicios = titulos.map((m) => m.index);
    if (!inicios.length) {
      const corte = texto.search(OUTRA_TECNICA);
      return corte > 0 && /\d/.test(texto.slice(0, corte)) ? [{ texto: texto.slice(0, corte), sobra: texto.slice(corte).trim() }] : [{ texto, sobra: "" }];
    }
    return inicios.map((inicio, k) => {
      const isotopo = (titulos[k][1] ?? titulos[k][2]).replace(/\s/g, "").toUpperCase();
      const nucleo = { "13C": "c", "1H": "h" }[isotopo] ?? "outro";
      const trecho = texto.slice(k ? inicio : 0, inicios[k + 1]);
      const corte = trecho.slice(k ? 0 : inicio).search(OUTRA_TECNICA);
      const fim = corte < 0 ? trecho.length : corte + (k ? 0 : inicio);
      return { texto: trecho.slice(0, fim), sobra: trecho.slice(fim).trim(), nucleo };
    });
  }

  // Os H de uma integral escrita. As quebradas vão para o inteiro mais perto, com aviso.
  function integral(texto) {
    const valor = Number(texto.replace(",", "."));
    return valor > 0 ? { nH: Math.max(1, Math.round(valor)), ...(Number.isInteger(valor) ? {} : { quebrada: true }) } : {};
  }

  // "2", "3", "4a", "1'": números dos átomos, que só crescem e não têm decimais.
  function saoRotulos(valores) {
    const n = valores.map((v) => Number(/^(\d{1,3})[a-z]?['’"″]*$/i.exec(v)?.[1] ?? NaN));
    return n.length > 1 && n.every((v, k) => !Number.isNaN(v) && (!k || v >= n[k - 1])) && n.at(-1) > n[0];
  }

  // Tabela copiada com tabulações: fica a coluna de δ, com a multiplicidade e a integral se houver.
  function deTabela(texto, alvo) {
    const linhas = texto.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split("\t").map((v) => v.trim()));
    if (linhas.length < 2 || linhas[0].length < 2 || linhas.some((l) => l.length !== linhas[0].length)) return texto;
    // Um δ pode trazer a multiplicidade ou o tipo na mesma célula: "7,85 d (8,7)", "171,8, C".
    const numero = (v) => /^[-−]?\d*[.,]?\d+(?:\s*,?\s*(?:C|CH\d?|Cq)|\s*[–-]\s*\d.*|\s*,?\s+[a-z].*|\s*\(.*)?$/.test(v);
    const titulos = linhas[0].some(numero) ? null : linhas.shift();
    if (!linhas.length) return texto;
    const doNucleo = alvo === "c" ? /(?:δ|ppm|shift|desloc).*C|C.*(?:δ|ppm|shift|desloc)/ : /(?:δ|ppm|shift|desloc).*H|H.*(?:δ|ppm|shift|desloc)/;
    let coluna = titulos ? titulos.findIndex((t) => doNucleo.test(t)) : -1;
    if (coluna < 0 && titulos) coluna = titulos.findIndex((t) => /ppm|δ|shift|desloc/i.test(t));
    if (coluna < 0) {
      const decimais = (c) => linhas.some((l) => /\d[.,]\d/.test(l[c]));
      const servem = linhas[0].map((_, c) => c).filter((c) => linhas.every((l) => numero(l[c]) || /^\d.*[–-]/.test(l[c])) && !linhas.every((l, i) => l[c] === String(i + 1)));
      coluna = servem.find((c) => !(saoRotulos(linhas.map((l) => l[c])) && servem.some((d) => d > c && decimais(d)))) ?? -1;
      if (coluna < 0) return texto;
    }
    const inteira = new RegExp(`^(?:${MULT})$`, "i"), tipo = /^(?:CH[123]?|Cq?)$/, h = /^\d{1,2}(?:[.,]\d+)?\s*H$/i;
    const daIntegral = titulos ? titulos.findIndex((t) => /^(?:int|(?:n[.ºo°]*|#)\s*(?:de\s*)?H$)/i.test(t)) : -1;
    return linhas.filter((l) => /\d/.test(l[coluna])).map((l) => {
      const outras = l.filter((_, c) => c !== coluna);
      const nH = outras.find((v) => h.test(v)) ?? (daIntegral >= 0 && /^\d/.test(l[daIntegral]) ? `${l[daIntegral]}H` : null);
      const dados = [outras.find((v) => inteira.test(v)), alvo === "c" ? outras.find((v) => tipo.test(v)) : null, nH].filter(Boolean);
      if (!dados.length) return l[coluna];
      return /\)$/.test(l[coluna]) ? `${l[coluna].slice(0, -1)}, ${dados.join(", ")})` : `${l[coluna]} (${dados.join(", ")})`;
    }).join("; ");
  }

  // "RMN de ¹H (400 MHz, CDCl₃) δ ..." vira o cabeçalho e o resto.
  function separarCabecalho(texto) {
    const nome = /\b(?:RMN|NMR)\b/i.exec(texto);
    // O Δδ do quarteto AB não é o cabeçalho.
    const delta = texto.search(/(?<!Δ\s?)[δ∂]/);
    if (delta >= 0) {
      // "δ (ppm) (400 MHz, CDCl₃): 7,26": os parênteses antes do primeiro valor ainda são cabeçalho.
      let fim = delta + 1;
      for (let m; (m = /^[\s:]*(?:[HC]\b)?[\s:]*(?=\()/.exec(texto.slice(fim)));) fim = fimDoParentese(texto, fim + m[0].length);
      return [texto.slice(0, delta) + " " + texto.slice(delta + 1, fim), texto.slice(fim)];
    }
    if (!nome) return ["", texto];
    const abre = texto.indexOf("(", nome.index);
    const numero = texto.slice(nome.index).search(/\d+[.,]\d/);
    const temParentese = abre >= 0 && (numero < 0 || abre < nome.index + numero || /MHz/i.test(texto.slice(abre, fimDoParentese(texto, abre))));
    const fim = temParentese ? fimDoParentese(texto, abre) : nome.index + (numero < 0 ? 3 : numero);
    return [texto.slice(0, fim), texto.slice(fim)];
  }

  function acharSolvente(cabecalho) {
    const limpo = simples(cabecalho).toLowerCase();
    let achado = null;
    for (const [id, { nome, sinonimos }] of Object.entries(TABELA.solventes))
      for (const s of [simples(nome).toLowerCase(), ...sinonimos]) {
        const i = limpo.indexOf(s);
        const solto = i >= 0 && !/[a-z0-9]/.test(limpo[i - 1] ?? " ") && !/[a-z0-9]/.test(limpo[i + s.length] ?? " ");
        // "Tolueno em CDCl₃": o nome com deutério vale mais que o nome comum.
        const peso = s.length + (/(?:^|[^a-z])d\d*$|^d\d|cd|d2o|deut|meod|c6d/.test(s) ? 100 : 0);
        if (solto && peso > (achado?.peso ?? 0)) achado = { id, peso };
      }
    return achado?.id ?? null;
  }

  // O que está no lugar do solvente, entre parênteses, mas não foi reconhecido.
  function solventeEstranho(cabecalho) {
    const dentro = /\(([^()]*\d\s*MHz[^()]*)\)/i.exec(cabecalho)?.[1] ?? "";
    return dentro.split(/[,;]/).map((p) => p.trim()).find((p) => /\p{L}{2}/u.test(p) && !/MHz|ppm|°|^\d+\s*K$|TMS|RMN|NMR|^(?:rt|ta)$/i.test(p)) ?? null;
  }

  // `preferido`: o núcleo a usar quando o texto traz os dois.
  function ler(textoInteiro, preferido = null) {
    const todas = trechos(textoInteiro).map((t) => ({ ...t, nucleo: t.nucleo ?? nucleoDe(t.texto) }));
    const partes = todas.filter((t) => t.nucleo !== "outro");
    const usada = partes.find((t) => t.nucleo === preferido) ?? partes[0];
    const lido = usada ? lerTrecho(usada.texto, usada.nucleo ?? preferido, usada.nucleo) : { sinais: [], nucleo: null, solvente: null, ignorados: [] };
    for (const sobra of [usada?.sobra, ...todas.filter((t) => t.nucleo === "outro").map((t) => t.texto.trim())]) {
      if (sobra) lido.ignorados.push(sobra.length > 40 ? `${sobra.slice(0, 40)}…` : sobra);
    }
    if (!usada) return lido;
    const outro = partes.find((t) => t !== usada && t.nucleo && t.nucleo !== usada.nucleo)?.nucleo;
    return outro ? { ...lido, outro } : lido;
  }

  function nucleoDe(texto) {
    const c = simples(separarCabecalho(texto)[0]);
    return /13\s*C/i.test(c) ? "c" : /1\s*H/i.test(c) ? "h" : null;
  }

  // Tira os números que são rótulo ou contagem: "1. 171,1" em cada linha, "DEPT-135", "Composto 5:", "128,3 x 2".
  function semRotulos(texto) {
    let linhas = texto.split("\n").filter((l) => l.trim());
    if (linhas.length > 1 && linhas.every((l) => /^\s*[-–•*]\s+\d/.test(l))) {
      linhas = linhas.map((l) => l.replace(/^\s*[-–•*]\s+/, "")); // lista com marcadores
      texto = linhas.join("\n");
    }
    const numerada = linhas.length > 1 && linhas.every((l, k) => new RegExp(`^\\s*${k + 1}(?:[.):]\\s*|\\s+)-?\\d`).test(l));
    const rotulos = linhas.map((l) => /^\s*(\d{1,3}[a-z]?['’"″]*)\s+\d+[.,]\d/i.exec(l)?.[1] ?? "");
    if (!numerada && saoRotulos(rotulos)) texto = linhas.map((l) => l.replace(/^\s*\S+\s+/, "")).join("\n");
    return (numerada ? linhas.map((l) => l.replace(/^\s*\d+[.):]?\s*/, "")).join("\n") : texto)
      .replace(/DEPT[\s-]*\d+/gi, "DEPT")
      .replace(/(\p{L}{3,}\s+)\d{1,3}[a-z]?\s*(?=:)/gu, "$1")
      .replace(/(?<![\d.,])\d\s*[x×]\s*(?=\d+[.,]\d)/gi, "")
      .replace(/(\d)\s*[x×]\s*\d{1,2}(?:\s*C)?(?![\w.])/gi, "$1");
  }

  function lerTrecho(texto, alvo, nucleo = null) {
    const [menor, maior] = LIMITES[alvo] ?? [LIMITES.c[0], LIMITES.c[1]];
    const limpo = texto.replace(/\u00a0/g, " ").trim(), tabela = deTabela(limpo, alvo);
    // Uma tabela inteira já traz os títulos na primeira linha: o δ de um título não separa o cabeçalho.
    const [cabecalho, corpo] = tabela !== limpo ? [limpo.split("\n")[0], tabela] : separarCabecalho(limpo);

    // O travessão colado ao número no começo do valor é sinal de menos; entre dois números, é faixa.
    let resto = semRotulos(simples(deTabela(corpo, alvo))).replace(/−/g, "-").replace(/(^|[,;:(\nδ]\s*)[–—‒](?=\d|\.\d)/g, "$1-").replace(/[—‒~]/g, "–").replace(/\[/g, "(").replace(/\]/g, ")");
    for (const [longo, breve] of EXTENSO) resto = resto.replace(longo, breve);
    resto = resto.replace(/(\d)\s+(?:a|to|até)\s+(?=-?\d)/gi, "$1–");
    // Se há ponto decimal, a vírgula só separa. "2,05 (s)" no meio de pontos ainda é um número.
    if (/\d\.\d/.test(resto)) resto = resto.replace(/(^|[\s;])(\d{1,3}),(\d{1,2})(?=\s*\()/g, "$1$2.$3");
    if (/\d\.\d/.test(resto)) resto = resto.replace(/(^|[;\n]\s*)(\d{1,3}),(\d{1,2})(?=\s*(?:[;\n]|$))/g, "$1$2.$3");
    if (alvo === "c") resto = resto.replace(/(\d[.,]\d+)\s*,?\s+(CH[123]?|Cq|C)\b(?![\w-])/g, "$1 ($2)"); // "171,8 C"
    // "166,8,150,8,131,5": colados, mas cada segundo número é uma casa decimal.
    resto = resto.replace(/(?<![\d.,])\d{2,3},\d(?:,\d{2,3},\d)+(?![\d.,])/g, (p) => p.replace(/(\d+,\d),/g, "$1; "));
    // "171,60,21,14": três ou mais números colados, a vírgula só separa.
    resto = resto.replace(/(?<![\d.,])\d{1,3}(?:,\d{1,3}){2,}(?![\d.,])/g, (p) => p.replaceAll(",", ", "));
    const decimal = /\d\.\d/.test(resto) ? "\\." : "[.,]";
    const N = `(?:\\d{1,3}(?:${decimal}\\d+)?|\\.\\d+)`;
    const sinais = [], ignorados = [];
    // Um valor ou uma faixa, com a multiplicidade solta ou o parêntese que vem depois.
    const item = new RegExp(`(?<![\\d.])((?:-\\s?)?${N})(?:\\s*–\\s*(-?${N})|-(${N})|\\s+-\\s+(${N}))?(?![\\d])(?:\\s*ppm)?`, "y");
    const solta = new RegExp(`\\s*(?:,\\s*)?(${MULT})(?![\\wÀ-ÿ])`, "iy");
    const dentro = new RegExp(`[(,;]\\s*(${MULT})\\s*(?=[,;)]|J|$)`, "i");
    const emLista = /[;\n]/.test(resto);

    resto = resto.replace(/\([^()]*\)/g, (p) => p.replace(/\s+/g, " "));
    let i = 0, palavra = "";
    const guardar = () => {
      if (/[\p{L}\d]/u.test(palavra) && !/^(e|and|ppm)$/i.test(palavra.trim())) ignorados.push(palavra.trim());
      palavra = "";
    };
    while (i < resto.length) {
      if (resto[i] === "(") { // parêntese sem valor antes
        const fim = fimDoParentese(resto, i);
        palavra += resto.slice(i, fim);
        i = fim;
        continue;
      }
      NAO_E_DELTA.lastIndex = i;
      const outro = NAO_E_DELTA.exec(resto);
      if (outro?.index === i) {
        // "4,32 q 2H": a integral solta é do sinal que veio antes.
        const solto = alvo !== "c" && SOLTA.exec(outro[0]);
        if (solto && sinais.length && !sinais.at(-1).nH) Object.assign(sinais.at(-1), integral(solto[1]));
        i += outro[0].length;
        continue;
      }
      item.lastIndex = i;
      const m = /[\p{L}]/u.test(resto[i - 1] ?? "") ? null : item.exec(resto);
      if (!m) {
        if (/[\s,;:]/.test(resto[i]) && !/\p{L}\s*$/u.test(palavra)) guardar();
        else if (/[,;:\n]/.test(resto[i])) guardar();
        else palavra += resto[i];
        i++;
        continue;
      }
      guardar();
      i += m[0].length;
      const pontas = [m[1], m[2] ?? m[3] ?? m[4] ?? m[1]].map((v) => Number(v.replace(/\s/g, "").replace(",", ".")));
      let mult = "", dados = {};
      solta.lastIndex = i;
      const livre = solta.exec(resto);
      if (livre) {
        mult = livre[1];
        i += livre[0].length;
        // "4,12 q 7,1;": o número solto depois da multiplicidade é o J.
        const j = emLista && !/^(?:s|m)$/i.test(mult) && /^[ \t]+\d+(?:[.,]\d+)?(?=[ \t]*(?:[;\n]|$))/.exec(resto.slice(i));
        if (j) i += j[0].length;
      }
      const abre = /^\s*\(/.exec(resto.slice(i));
      if (abre) {
        const inicio = i + abre[0].length - 1;
        i = fimDoParentese(resto, inicio);
        const parentese = resto.slice(inicio, i).replace(/J\s*_?\s*(?:\([^()]*\)|\{[^{}]*\}|[A-Z][,–-][A-Z]\b)/g, "J"); // o "C" de J(C,F) não é o tipo
        mult ||= dentro.exec(parentese)?.[1] ?? "";
        const tipo = alvo !== "h" && TIPO.exec(parentese)?.[1];
        const nH = alvo !== "c" && INTEGRAL.exec(parentese);
        dados = { ...(tipo ? { tipo: TIPOS[tipo] } : {}), ...(nH ? integral(nH[1] ?? nH[2]) : {}) };
      }
      const d = Number(((pontas[0] + pontas[1]) / 2).toFixed(4));
      if (d < menor || d > maior) ignorados.push(m[0].trim());
      else {
        const [de, ate] = pontas.sort((a, b) => a - b);
        sinais.push({ d, mult: multiplicidade(mult), ...(de < ate ? { de, ate } : {}), ...dados });
      }
    }
    guardar();
    sinais.sort((a, b) => b.d - a.d);
    const solvente = acharSolvente(cabecalho);
    const estranho = solvente ? null : solventeEstranho(cabecalho);
    return { sinais, nucleo, solvente, ignorados, ...(estranho ? { estranho } : {}) };
  }

  return { ler, multiplicidade, simples };
})();

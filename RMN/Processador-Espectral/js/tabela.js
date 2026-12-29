// Linhas, correções, referência de H e regiões. Nenhuma função muda a tabela recebida.
const Tabela = (() => {
  const FRACO = 0.05; // fração da maior área
  const LARGURA_MINIMA = 0.001; // ppm; uma borda não encosta na outra
  const SEM_REFERENCIA = { id: null, h: null, confirmada: false };

  // Sinal que não é do composto: fica na tabela, sem H, fora da referência.
  const fora = (mult) => mult === "solvente" || mult === "impureza";
  const DO_ROTULO = ["solvente", "água", "TMS"];

  // O campo corrigido não muda; o resto vem do sinal medido.
  // "medido" guarda o δ do espectro, mesmo que a pessoa digite outro; a escala se confere por ele.
  const linha = (id, s, usar, observacao, mult = s.mult ?? "") => ({
    id, usar, de: s.de, ate: s.ate, delta: s.delta, medido: s.delta, area: s.area, integral: null, h: null,
    mult, j: fora(mult) ? [] : [...s.j ?? []], picos: s.picos, observacao, rotulo: s.rotulo ?? null,
    fraco: Boolean(s.fraco), conferir: false, corrigidos: [],
  });

  // t ou q acima disto costuma ser sobreposição.
  const INTEGRAL_DE_SOBREPOSTO = 3.5;
  const duvidoso = (l, integral) => !fora(l.mult) && !l.corrigidos.includes("mult")
    && (l.fraco || ((l.mult === "t" || l.mult === "q") && integral > INTEGRAL_DE_SOBREPOSTO));

  // No 13C (DEPT, APT), o sinal pode ser um pico para baixo.
  const paraBaixo = (s) =>
    (s.picos.reduce((maior, p) => (Math.abs(p.altura) > Math.abs(maior) ? p.altura : maior), 0) || s.area) < 0;

  // t: a tabela (ou as opções dela), com "nucleo" e "solvente".
  function nova(t, id, s, maior, usar) {
    const rotulado = DO_ROTULO.includes(s.rotulo);
    const fraco = t.nucleo !== "13C" && !rotulado && s.area < FRACO * maior;
    let observacao = fraco && !usar ? "fraco" : "";
    if (rotulado) observacao = s.rotulo === "solvente" ? t.solvente ?? "" : s.rotulo;
    else if (t.nucleo === "13C" && paraBaixo(s)) observacao = "para baixo";
    return linha(id, s, !rotulado && (usar ?? !fraco), observacao, rotulado ? "solvente" : undefined);
  }

  const maiorArea = (areas) => Math.max(0, ...areas);
  // A área que decide o que é fraco não conta o solvente, que pode ser enorme.
  const maiorDaAmostra = (sinais) =>
    maiorArea(sinais.filter((s) => !DO_ROTULO.includes(s.rotulo) && !fora(s.mult)).map((s) => s.area));
  const serve = (l) => l !== undefined && l.area > 0 && !fora(l.mult);

  // Ordena por delta e refaz referência, integral e H.
  function recalcular(t) {
    const linhas = [...t.linhas].sort((a, b) => b.delta - a.delta);
    let referencia = t.nucleo === "13C" ? SEM_REFERENCIA : t.referencia;
    const fixa = linhas.find((l) => l.id === referencia.id);
    // A referência fica na mesma linha enquanto serve; a automática precisa também estar marcada.
    if (t.nucleo !== "13C" && (!serve(fixa) || !(referencia.confirmada || fixa.usar))) {
      const menor = linhas.filter((l) => l.usar && serve(l)).sort((a, b) => a.area - b.area)[0];
      referencia = menor ? { id: menor.id, h: 1, confirmada: false } : SEM_REFERENCIA;
    }
    const base = linhas.find((l) => l.id === referencia.id);
    return {
      ...t,
      referencia,
      linhas: linhas.map((l) => {
        const integral = base ? l.area / base.area * referencia.h : null;
        const h = fora(l.mult) ? null : l.corrigidos.includes("h") ? l.h
          : integral === null ? null : Math.max(1, Math.round(integral));
        return { ...l, integral, h, conferir: t.nucleo !== "13C" && duvidoso(l, integral) };
      }),
    };
  }

  // opcoes: {nucleo, solvente}
  function criar(sinais, opcoes = {}) {
    const maior = maiorDaAmostra(sinais);
    return recalcular({
      ...opcoes,
      linhas: sinais.map((s, i) => nova(opcoes, i + 1, s, maior)),
      referencia: SEM_REFERENCIA,
      mexida: false, // regiões criadas, mudadas ou excluídas à mão
    });
  }

  const mudarLinha = (t, id, mudar) => ({ ...t, linhas: t.linhas.map((l) => (l.id === id ? mudar(l) : l)) });

  const corrigir = (t, id, campo, valor) => recalcular(mudarLinha(t, id, (l) => {
    const mudada = { ...l, [campo]: valor, corrigidos: [...new Set([...l.corrigidos, campo])] };
    if (campo !== "mult") return mudada;
    // O J de uma sugestão recusada não vale para outra multiplicidade.
    if (l.conferir && valor !== l.mult && !l.corrigidos.includes("j")) mudada.j = [];
    if (fora(valor)) return { ...mudada, usar: false, corrigidos: mudada.corrigidos.filter((c) => c !== "h") };
    return fora(l.mult) ? { ...mudada, usar: true } : mudada;
  }));

  // O que a tela, o texto e o CSV mostram: em "conferir", m e só o J digitado.
  const mostrada = (l) => (l.conferir ? { mult: "m", j: l.corrigidos.includes("j") ? l.j : [] } : { mult: l.mult, j: l.j });

  // A pessoa aceita a multiplicidade e o J que estão na linha.
  const confirmar = (t, id) => recalcular(mudarLinha(t, id, (l) =>
    ({ ...l, corrigidos: [...new Set([...l.corrigidos, "mult", "j"])] })));

  function referir(t, id, h) {
    if (!serve(t.linhas.find((l) => l.id === id))) return corrigir(t, id, "h", h);
    const solta = mudarLinha(t, id, (l) => ({ ...l, corrigidos: l.corrigidos.filter((c) => c !== "h") }));
    return recalcular({ ...solta, referencia: { id, h, confirmada: true } });
  }

  // O H que a pessoa digita: enquanto a referência não está confirmada, vale como referência.
  const digitarH = (t, id, h) =>
    (!t.referencia.confirmada || t.referencia.id === id ? referir(t, id, h) : corrigir(t, id, "h", h));

  // Um por um é mover borda; nos outros casos (juntar, separar, criar) as linhas são novas.
  function trocar(t, ids, sinais) {
    const saem = t.linhas.filter((l) => ids.includes(l.id));
    const ficam = t.linhas.filter((l) => !ids.includes(l.id));
    const maior = maiorDaAmostra([...ficam, ...sinais]);
    let entram;
    if (saem.length === 1 && sinais.length === 1) {
      const [antiga] = saem;
      const mantidos = Object.fromEntries(antiga.corrigidos.map((c) => [c, antiga[c]]));
      entram = [{
        // Solvente e impureza continuam assim; o resto vem da região nova.
        ...linha(antiga.id, sinais[0], antiga.usar, antiga.observacao, fora(antiga.mult) ? antiga.mult : undefined),
        rotulo: antiga.rotulo,
        ...mantidos,
        corrigidos: antiga.corrigidos,
      }];
    } else {
      const proximo = maiorArea(t.linhas.map((l) => l.id)) + 1;
      // Sinal marcado à mão entra marcado, mesmo fraco.
      const usar = !saem.length || saem.some((l) => l.usar);
      entram = sinais.map((s, i) => nova(t, proximo + i, s, maior, usar));
    }
    return recalcular({ ...t, linhas: [...ficam, ...entram], mexida: true });
  }

  const excluir = (t, id) =>
    recalcular({ ...t, linhas: t.linhas.filter((l) => l.id !== id), mexida: true });

  // Mudou a fase numa listagem à mão: as mesmas regiões, medidas de novo. medidos: Map id -> sinal.
  const remedir = (t, medidos) => recalcular({
    ...t,
    linhas: t.linhas.map((l) => {
      const s = medidos.get(l.id);
      if (!s) return l;
      const novo = { delta: s.delta, mult: fora(l.mult) ? l.mult : s.mult ?? "", j: fora(l.mult) ? [] : [...s.j ?? []] };
      for (const campo of l.corrigidos) delete novo[campo];
      return { ...l, area: s.area, picos: s.picos, medido: s.delta, fraco: Boolean(s.fraco), ...novo };
    }),
  });

  // --- Escala ---
  // Calibrar: o eixo anda "desvio" ppm para baixo. O δ digitado fica como está.
  const deslocar = (t, desvio) => recalcular({
    ...t,
    linhas: t.linhas.map((l) => ({
      ...l,
      de: l.de - desvio,
      ate: l.ate - desvio,
      medido: l.medido - desvio,
      delta: l.corrigidos.includes("delta") ? l.delta : l.delta - desvio,
      picos: l.picos.map((p) => ({ ...p, ppm: p.ppm - desvio })),
    })),
  });

  const digitados = (t) => t.linhas.filter((l) => l.corrigidos.includes("delta")).length;

  const eh = (l, nome) => l.rotulo === nome || l.observacao === nome;

  // valores: os δ do solvente. Devolve {nome, medido, esperado, desvio} do par mais próximo, ou null.
  function escala(t, valores) {
    const marcadas = t.linhas.filter((l) => l.mult === "solvente" && !eh(l, "água"));
    const pares = (linhas, esperados) => linhas.flatMap((l) => esperados.map((esperado) =>
      ({ medido: l.medido, esperado, desvio: l.medido - esperado })));
    let nome = t.solvente;
    let candidatos = pares(marcadas.filter((l) => !eh(l, "TMS")), valores);
    if (!candidatos.length) {
      nome = "TMS";
      candidatos = pares(marcadas.filter((l) => eh(l, "TMS")), [0]);
    }
    const [melhor] = candidatos.sort((a, b) => Math.abs(a.desvio) - Math.abs(b.desvio));
    return melhor ? { nome, ...melhor } : null;
  }

  // numeros: os números das linhas que saíram.
  const excluidos = (numeros) => (numeros.length === 1
    ? `Sinal ${numeros[0]} excluído.` : `${numeros.length} sinais excluídos.`);

  const temCorrecoes = (t) =>
    t.mexida || t.referencia.confirmada || t.linhas.some((l) => l.corrigidos.length > 0);

  // --- Regiões ---
  const noEspectro = (t) => [...t.linhas].sort((a, b) => b.de - a.de);

  function vizinhas(t, ids) {
    const posicoes = noEspectro(t).flatMap((l, i) => (ids.includes(l.id) ? [i] : []));
    return posicoes.length >= 2 && posicoes.at(-1) - posicoes[0] === posicoes.length - 1;
  }

  // Região marcada à mão: {de, ate} sem invadir vizinhos, ou {conflito: número do sinal}.
  function recortar(linhas, a, b) {
    const [baixo, alto] = [a, b].sort((x, y) => x - y);
    let [ate, de, tocada] = [baixo, alto, 0];
    for (const [i, l] of linhas.entries()) {
      if (baixo >= l.de || alto <= l.ate) continue;
      if ((alto >= l.de && baixo <= l.ate) || (alto <= l.de && baixo >= l.ate)) return { conflito: i + 1 };
      tocada ||= i + 1;
      if (alto > l.de) ate = Math.max(ate, l.de); // o vizinho fica abaixo
      else de = Math.min(de, l.ate);
    }
    return de - ate > 0 ? { de, ate } : { conflito: tocada };
  }

  // Até onde a borda "de" (ppm maior) ou "ate" de um sinal pode ir.
  function borda(t, id, lado, ppm) {
    const linhas = noEspectro(t);
    const i = linhas.findIndex((l) => l.id === id);
    const [min, max] = lado === "de"
      ? [linhas[i].ate + LARGURA_MINIMA, linhas[i - 1]?.ate ?? Infinity]
      : [linhas[i + 1]?.de ?? -Infinity, linhas[i].de - LARGURA_MINIMA];
    return Math.min(Math.max(ppm, min), max);
  }

  // --- Texto das células ---
  const numero = (texto) =>
    (/^\s*-?\d+([.,]\d+)?\s*$/.test(texto) ? Number(texto.replace(",", ".")) : undefined);

  // undefined: entrada inválida.
  function ler(campo, texto) {
    if (campo === "delta") return numero(texto);
    if (campo === "h") return /^\s*[1-9]\d*\s*$/.test(texto) ? Number(texto) : undefined;
    if (campo === "j") {
      if (!texto.trim()) return [];
      const valores = texto.split(";").map(numero);
      return valores.every((v) => v > 0) ? valores : undefined;
    }
    return texto.trim();
  }

  // "-0,00" vira "0,00".
  const decimal = (v, casas) => v.toFixed(casas).replace(/^-(?=[0.]+$)/, "").replace(".", ",");

  function formatar(campo, valor) {
    if (valor === null) return "";
    if (campo === "delta" || campo === "integral") return decimal(valor, 2);
    if (campo === "j") return valor.map((v) => decimal(v, 1)).join("; ");
    return String(valor);
  }

  return {
    fora, criar, corrigir, confirmar, mostrada, referir, digitarH, trocar, excluir, remedir, deslocar, digitados, escala,
    excluidos, temCorrecoes,
    vizinhas, recortar, borda, ler, formatar,
  };
})();

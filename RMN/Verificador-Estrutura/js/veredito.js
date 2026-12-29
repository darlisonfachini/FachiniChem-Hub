// Compara uma estrutura com os sinais medidos e diz se combinam, e por quê.
const Veredito = (() => {
  const TOLERANCIA = { c: 0.5, h: 0.05 }; // ppm em volta do residual do solvente e da água
  const LARGOS = { sept: 0.85, quint: 0.7 }; // ¹³C: as linhas de fora do multipleto, que muita gente lista uma a uma
  const INCERTO = 10; // ppm de desvio, acima do qual a previsão de um carbono não julga nada
  const TIPOS = ["C", "CH", "CH₂", "CH₃"];
  const MAX_MOTIVOS = 4;

  // Os sinais do solvente e da água podem sobrar sem custo.
  function marcar(medidos, solvente, nucleo) {
    const dados = TABELA.solventes[solvente];
    const picos = dados ? [...dados[nucleo], ...(nucleo === "h" ? [{ d: dados.agua, mult: "s" }] : [])] : [];
    // Em ¹H, uma faixa larga, 3 H ou mais ou outra multiplicidade é sinal da molécula, mesmo em cima do residual.
    const cabe = (m, pico) => {
      if (nucleo === "c") return Math.abs(m.d - pico.d) <= (LARGOS[pico.mult] ?? TOLERANCIA.c);
      const mult = (m.mult ?? "").replace(" largo", "");
      return Math.abs(m.d - pico.d) <= TOLERANCIA.h && (m.nH ?? 1) <= 2 && (m.ate ?? m.d) - (m.de ?? m.d) <= 2 * TOLERANCIA.h &&
        (["", "s", pico.mult].includes(mult) || (mult === "m" && pico.mult !== "s"));
    };
    return medidos.map((m) => (picos.some((pico) => cabe(m, pico)) ? { ...m, opcional: true } : { ...m }));
  }

  // `comOutro`: há ¹³C para comparar. Aí a molécula sem H entra com zero sinais de ¹H, e os medidos sobram.
  function compararNucleo(smiles, nucleo, medidos, solvente, comOutro) {
    let previsao = (nucleo === "c" ? PrevisaoC : PrevisaoH).prever(smiles);
    if (previsao.semH && comOutro) previsao = { mol: previsao.mol, sinais: [] };
    if (previsao.motivo) return previsao;
    const previstos = previsao.sinais;
    const marcados = marcar(medidos, solvente, nucleo);
    // O residual e a água não costumam vir com integral.
    const integral = nucleo === "h" && marcados.every((m) => m.nH || m.opcional);
    if (integral) for (const m of marcados) m.nH ??= 1;
    const casamento = (integral ? Casamento.protons : Casamento.sinais)(previstos, marcados);
    return { mol: previsao.mol, previstos, medidos: marcados, casamento, integral };
  }

  const numero = (valor, casas) => valor.toFixed(casas).replace("-", "−").replace(".", ",");
  const juntar = (lista) => (lista.length < 2 ? lista.join("") : `${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}`);

  // Número de sinais (ou de H, com integral) diferente do previsto.
  function contagem(nucleo, { previstos, medidos, casamento, integral }) {
    const { pares } = casamento;
    const comTrocavel = (m) => pares.filter((par) => par.m === m && previstos[par.p].trocavel);
    const comOutro = (m) => pares.some((par) => par.m === m && !previstos[par.p].trocavel);
    const fixos = previstos.filter((p) => !p.trocavel);
    // O sinal do solvente só conta se um previsto casou com ele.
    const contados = medidos.map((x, m) => {
      const trocaveis = comTrocavel(m);
      if (x.opcional && !comOutro(m)) return 0;
      if (integral) return x.nH - trocaveis.reduce((total, par) => total + par.n, 0);
      return trocaveis.length ? 0 : 1;
    }).reduce((a, b) => a + b, 0);
    const dobrados = integral ? 0 : fixos.filter((p) => p.dobra && pares.filter((par) => previstos[par.p] === p).length > 1).length;
    const esperados = dobrados + (integral ? fixos.reduce((total, p) => total + p.nH, 0) : fixos.length);
    if (esperados === contados) return null;
    if (integral) return `A estrutura prevê ${esperados} H (sem contar OH, NH e SH), e as integrais somam ${contados}.`;
    return `A estrutura prevê ${esperados} ${esperados === 1 ? "sinal" : "sinais"} de ${nucleo === "c" ? "¹³C" : "¹H"}, e foram medidos ${contados}.`;
  }

  // Pares fora da faixa provável ou com o tipo de carbono trocado, com a gravidade de cada um.
  function desvios(nucleo, { previstos, medidos, casamento }) {
    const fator = nucleo === "c" ? REDE.fatorFaixa : CORTES.fatorH;
    const casas = nucleo === "c" ? 1 : 2;
    return casamento.pares.flatMap(({ p, m }) => {
      const previsto = previstos[p], medido = medidos[m];
      if (previsto.trocavel) return [];
      const distancia = Casamento.distancia(previsto, medido);
      const longe = distancia > fator * previsto.desvio;
      const trocado = medido.tipo !== undefined && medido.tipo !== previsto.nH;
      if (!longe && !trocado) return [];
      const tipo = previsto.tipo.replace(/\.$/, ""); // "C arom." já termina em ponto
      const lado = medido.d < previsto.delta ? "abaixo" : "acima";
      const texto = distancia >= Casamento.TETO * previsto.desvio
        ? `Falta um sinal perto de ${numero(previsto.delta, casas)} ppm, previsto para ${tipo}; ${numero(medido.d, casas)} ppm ficou sem par próximo.`
        : longe
        ? `${numero(medido.d, casas)} ppm está ${numero(distancia, casas)} ppm ${lado} do previsto para ${tipo}.`
        : `${numero(medido.d, casas)} ppm foi marcado como ${TIPOS[medido.tipo]}, mas casa com o previsto para ${tipo}.`;
      return [{ texto, gravidade: distancia / previsto.desvio + (trocado ? 6 : 0) }];
    });
  }

  // OH, NH e SH aceitam qualquer lugar, então o sinal que só casa com eles e não tem cara de móvel é avisado.
  function soMoveis({ previstos, medidos, casamento, integral }) {
    return medidos.filter((x, m) => {
      const donos = casamento.pares.filter((par) => par.m === m).map((par) => previstos[par.p]);
      if (x.opcional || !donos.length || donos.some((p) => !p.trocavel)) return false;
      return !["", "s"].includes((x.mult ?? "").replace(" largo", "")) || (integral && donos.length > 1);
    }).map((x) => numero(x.d, 2));
  }

  function motivosDe(nucleos) {
    const contagens = nucleos.map(([nucleo, r]) => contagem(nucleo, r)).filter(Boolean);
    const fora = nucleos.flatMap(([nucleo, r]) => desvios(nucleo, r)).sort((a, b) => b.gravidade - a.gravidade).map((d) => d.texto);
    const sobras = nucleos.filter(([, r]) => r.casamento.sobras.length).map(([nucleo, { medidos, casamento }]) =>
      `Sem par na estrutura: ${juntar(casamento.sobras.map((m) => numero(medidos[m].d, nucleo === "c" ? 1 : 2)))} ppm.`);
    const moveis = nucleos.flatMap(([nucleo, r]) => (nucleo === "h" ? soMoveis(r) : []));
    const movel = moveis.length ? [`${juntar(moveis)} ppm só ${moveis.length > 1 ? "casam" : "casa"} com OH, NH ou SH: confira se ${moveis.length > 1 ? "são" : "é"} mesmo H móvel.`] : [];
    return [...contagens, ...movel, ...fora, ...sobras].slice(0, MAX_MOTIVOS);
  }

  // `c` e `h`: os sinais medidos de Leitura.ler, ou null. `nota`: menor é melhor.
  // `semNucleo`: por que um dos núcleos pedidos ficou de fora; o outro ainda vale.
  function comparar(smiles, { c = null, h = null, solvente = null }) {
    const saida = { smiles, mol: null, c: null, h: null };
    const nucleos = [], semNucleo = [];
    for (const [nucleo, medidos] of [["c", c], ["h", h]]) {
      if (!medidos?.length) continue;
      const r = compararNucleo(smiles, nucleo, medidos, solvente, Boolean(saida.c));
      if (r.motivo) {
        semNucleo.push(r.motivo);
        continue;
      }
      const { mol, ...resto } = r;
      saida.mol ??= mol;
      saida[nucleo] = resto;
      nucleos.push([nucleo, resto]);
    }
    if (!nucleos.length) return { motivo: semNucleo[0] ?? "Não há sinais medidos para comparar." };

    // Sem nenhum sinal preso à estrutura, medido ou previsto, não há o que julgar.
    if (nucleos.every(([, { previstos, casamento }]) => !casamento.sobras.length && previstos.every((p) => p.trocavel))) {
      return { motivo: "Só há H móveis (OH, NH, SH) ou sinais de solvente para comparar, e eles não dizem se a estrutura combina." };
    }

    const media = nucleos.reduce((total, [, r]) => total + r.casamento.media, 0) / nucleos.length;
    const nota = nucleos.reduce((total, [, { previstos, casamento }]) => total + casamento.custo +
      previstos.reduce((soma, p) => soma + (p.trocavel ? 0 : Math.log(p.desvio)), 0), 0);
    const tipo = saida.c?.medidos.every((m) => m.opcional || m.tipo !== undefined);
    const modo = saida.c ? `c${tipo ? "Tipo" : ""}${saida.h ? "H" : ""}` : saida.h.integral ? "hInt" : "h";
    const cortes = CORTES[modo];
    let nivel = media <= cortes.duvida ? "combina" : media <= cortes.nao ? "duvidoso" : "não combina";
    const motivos = motivosDe(nucleos);
    const incertos = saida.c?.previstos.filter((p) => p.desvio > INCERTO).length ?? 0;
    if (nivel === "combina" && incertos * 2 > saida.c?.previstos.length) {
      nivel = "duvidoso";
      motivos.unshift("A previsão dessa estrutura é incerta demais para dizer que ela combina.");
    }
    return { ...saida, media, nota, nivel, motivos: motivos.slice(0, MAX_MOTIVOS), semNucleo };
  }

  return { comparar };
})();

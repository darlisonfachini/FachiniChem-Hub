// Espelho em SVG: o medido em cima, o previsto embaixo e uma linha ligando cada par.
const Espelho = (() => {
  const ALTURA = 62; // das linhas de sinal
  const MEIO = 36; // entre os dois eixos, onde passam as ligações
  const CORES = { ok: "", divide: "", movel: "fraco", solvente: "fraco", fora: "fora", tipo: "fora", sem: "sem", faltam: "sem", sobrou: "sem" };

  // { de, ate } em ppm, com todos os sinais dentro.
  function eixo(nucleo, deltas) {
    const [base, grade, folga] = nucleo === "c" ? [180, 20, 5] : [10, 1, 0.3];
    return {
      de: Math.max(base, Math.ceil((Math.max(...deltas) + folga) / grade) * grade),
      ate: Math.min(0, Math.floor((Math.min(...deltas) - folga) / (grade / 2)) * (grade / 2)),
    };
  }

  // Distância entre marcas do eixo: 1, 2 ou 5 vezes uma potência de 10, com 50 px ou mais entre elas.
  function passo(faixa, largura) {
    const minimo = (faixa * 50) / largura;
    const potencia = 10 ** Math.floor(Math.log10(minimo));
    return Number(([1, 2, 5, 10].find((f) => f * potencia >= minimo) * potencia).toPrecision(1));
  }

  // `linhas`: saída de Relatorio.linhas. `medidos`: os do mesmo núcleo.
  function svg(linhas, medidos, { nucleo, largura }) {
    const L = largura;
    const { de, ate } = eixo(nucleo, [...medidos.map((m) => m.d), ...linhas.flatMap((l) => (l.previsto ? [l.previsto.delta] : []))]);
    const xDe = (ppm) => (2 + ((ppm - de) / (ate - de)) * (L - 4)).toFixed(1);
    const [cima, baixo] = [ALTURA + 4, ALTURA + 4 + MEIO];
    const partes = [`<path class="linha-eixo" d="M0 ${cima}H${L}M0 ${baixo}H${L}"/>`];
    const sinal = (chave, cor, desenho, classe = "pico") =>
      partes.push(`<path class="${classe} ${cor}" data-letras="${chave}" d="${desenho}"/>`);
    // A área larga em volta de cada linha deixa apontar com o dedo.
    const alvo = (chave, x, topo) => sinal(chave, "", `M${x} ${topo}v${ALTURA}`, "alvo");

    medidos.forEach((m, k) => {
      const donas = linhas.filter((l) => l.pares.includes(k));
      const chave = donas.map((l) => l.chave).join(" ") || `_${k}`;
      const piores = donas.map((l) => CORES[l.estado]);
      const cor = m.opcional && donas.every((l) => !l.previsto || l.previsto.trocavel) ? "fraco"
        : ["fora", "sem"].find((c) => piores.includes(c)) ?? "";
      const x = xDe(m.d);
      if (m.de !== undefined) sinal(chave, cor, `M${xDe(m.de)} 4H${xDe(m.ate)}`);
      sinal(chave, cor, `M${x} ${cima}V4`);
      alvo(chave, x, 4);
    });
    for (const linha of linhas) {
      if (!linha.previsto) continue;
      const x = xDe(linha.previsto.delta), cor = CORES[linha.estado];
      for (const m of linha.junto === null ? linha.pares : [linha.junto]) sinal(linha.chave, cor, `M${xDe(medidos[m].d)} ${cima}L${x} ${baixo}`, "ligacao");
      sinal(linha.chave, cor, `M${x} ${baixo}v${ALTURA}`);
      alvo(linha.chave, x, baixo);
    }

    const y = baixo + ALTURA + 18;
    const intervalo = passo(de - ate, L);
    const casas = Math.max(0, -Math.floor(Math.log10(intervalo) + 1e-9));
    for (let k = Math.ceil(ate / intervalo - 1e-9); k * intervalo <= de + 1e-9; k++) {
      const marca = Number(xDe(k * intervalo));
      if (marca > 12 && marca < L - 44) partes.push(`<text x="${marca}" y="${y}" text-anchor="middle">${Relatorio.numero(k * intervalo, casas)}</text>`);
    }
    partes.push(`<text x="${L}" y="${y}" text-anchor="end">ppm</text>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${y + 4}" width="${L}" height="${y + 4}" role="img" aria-label="Espelho: sinais medidos em cima, previstos embaixo">${partes.join("")}</svg>`;
  }

  return { svg };
})();

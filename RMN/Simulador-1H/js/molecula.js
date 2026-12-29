// Os sinais previstos de uma molécula, com as correções da pessoa. Sem tela.
const Molecula = (() => {
  const NOMES = ["", "d", "t", "q", "quint", "sext", "sept"];
  const J_VISIVEL = 0.3; // Hz

  // `previsto` é o que Previsao.prever devolve.
  function criar(previsto) {
    const { grupos } = previsto;
    const J = previsto.J.map((linha) => linha.map((j) => (j ? { ...j } : null)));
    const sinais = previsto.sinais.map((sinal, k) => ({ ...sinal, letra: Sinais.letra(k), corrigido: false }));

    function mudarDelta(i, texto) {
      const valor = Sinais.lerNumero(texto);
      const motivo = Sinais.recusaDelta(valor);
      if (motivo) return motivo;
      Object.assign(sinais[i], { delta: valor, corrigido: true, confianca: "corrigido" });
      return null;
    }

    const entre = (i, k) => sinais[i].grupos.flatMap((a) => sinais[k].grupos.filter((b) => b !== a && J[a][b]).map((b) => J[a][b]));

    // Os sinais que se acoplam com o sinal i: [{ com, hz, incerto }]. `hz` é null quando há mais de um J
    // entre os dois sinais, como em um anel para-dissubstituído.
    function acoplados(i) {
      return sinais.flatMap((_, k) => {
        const lista = entre(i, k);
        if (!lista.length) return [];
        const unico = k !== i && lista.every((j) => j.hz === lista[0].hz);
        return [{ com: k, hz: unico ? lista[0].hz : null, incerto: lista.some((j) => !j.fonte && !j.corrigido) }];
      }).sort((a, b) => (b.hz ?? Infinity) - (a.hz ?? Infinity));
    }

    function mudarJ(i, k, texto) {
      const valor = Sinais.lerNumero(texto);
      const motivo = Sinais.recusaJ(valor);
      if (motivo) return motivo;
      for (const j of [...entre(i, k), ...entre(k, i)]) Object.assign(j, { hz: valor, corrigido: true });
      return null;
    }

    // Multiplicidade de primeira ordem e os J que a formam. Fora da primeira ordem, "m".
    function forma(i, campo) {
      if (sinais[i].trocavel) return { mult: "sl", j: [] };
      // Se todos os H acoplados entre si têm o mesmo δ, como no benzeno, o J não aparece.
      const parte = Sinais.partes(J.map((linha) => linha.map((j) => j?.hz ?? 0)));
      const juntos = grupos.filter((_, k) => sinais[i].grupos.some((g) => parte[g] === parte[k]));
      if (juntos.every((g) => sinais[g.sinal].delta === sinais[i].delta)) return { mult: "s", j: [] };
      const formas = sinais[i].grupos.map((g) => formaDoNucleo(g, sinais[i].delta, campo));
      const iguais = formas.every((f) => f.mult === formas[0].mult && f.j.join() === formas[0].j.join());
      return iguais ? formas[0] : { mult: "m", j: [] };
    }

    function formaDoNucleo(nucleo, delta, campo) {
      const multipleto = { mult: "m", j: [] };
      const vizinhos = [];
      for (let b = 0; b < grupos.length; b++) {
        const j = J[nucleo][b];
        if (!j || Math.abs(j.hz) < J_VISIVEL) continue;
        const outro = sinais[grupos[b].sinal];
        if ((j.tipo === "anelSaturado" && !j.corrigido) || Math.abs(outro.delta - delta) * campo < 3 * Math.abs(j.hz)) return multipleto;
        const igual = vizinhos.find((v) => Math.abs(v.hz - Math.abs(j.hz)) < J_VISIVEL);
        if (igual) igual.n += grupos[b].n;
        else vizinhos.push({ hz: Math.abs(j.hz), n: grupos[b].n });
      }
      if (vizinhos.length > 3 || vizinhos.some((v) => v.n >= NOMES.length)) return multipleto;
      vizinhos.sort((a, b) => b.hz - a.hz);
      return { mult: vizinhos.map((v) => NOMES[v.n]).join("") || "s", j: vizinhos.map((v) => v.hz) };
    }

    const usadosCom = (trocaveis) => grupos.map((_, k) => k).filter((k) => trocaveis || !sinais[grupos[k].sinal].trocavel);

    // O que o cálculo recebe: { itens: [{ letra, delta, n }], J }.
    function sistema({ trocaveis = true } = {}) {
      const usados = usadosCom(trocaveis);
      return {
        itens: usados.map((k) => ({ letra: sinais[grupos[k].sinal].letra, delta: sinais[grupos[k].sinal].delta, n: grupos[k].n, trocavel: sinais[grupos[k].sinal].trocavel })),
        J: usados.map((a) => usados.map((b) => J[a][b]?.hz ?? 0)),
      };
    }

    // Um item por sinal, com a forma dele. `grupos` são as posições em sistema().
    function listagem(campo, { trocaveis = true } = {}) {
      const usados = usadosCom(trocaveis);
      return sinais.map((s, i) => ({ ...s, ...forma(i, campo), grupos: s.grupos.map((g) => usados.indexOf(g)) }))
        .filter((s) => s.grupos[0] >= 0);
    }

    return { mol: previsto.mol, avisos: previsto.avisos, sinais, mudarDelta, mudarJ, acoplados, forma, sistema, listagem };
  }

  // Sinais digitados, no mesmo formato da previsão. Linhas de mesmo δ são um sinal só, como A e A′.
  function deSinais({ itens, J }) {
    const sinais = [];
    const grupos = itens.map(({ delta, n, trocavel }, k) => {
      const largo = Boolean(trocavel) && !J[k].some(Boolean); // com um J digitado, deixa de ser um OH em troca
      let sinal = sinais.findIndex((s) => s.delta === delta);
      if (sinal < 0) sinal = sinais.push({ delta, n: 0, trocavel: largo, atomos: [], grupos: [] }) - 1;
      sinais[sinal].n += n;
      sinais[sinal].trocavel &&= largo;
      sinais[sinal].grupos.push(k);
      return { n, sinal };
    });
    const digitada = J.map((linha) => linha.map((hz) => (hz ? { hz, tipo: "digitado", fonte: "digitado" } : null)));
    const molecula = criar({ sinais, grupos, J: digitada, avisos: [] });
    molecula.sinais.forEach((s) => (s.letra = s.grupos.map((k) => itens[k].letra).join(" ")));
    return molecula;
  }

  // A região com mais núcleos: { de, ate } em ppm. Sinais a menos de 0,6 ppm um do outro ficam juntos.
  function regiaoCheia({ itens }) {
    const regioes = [];
    for (const { delta } of [...itens].sort((a, b) => b.delta - a.delta)) {
      const ultima = regioes.at(-1);
      if (ultima && ultima.ate - delta < 0.6) {
        ultima.ate = delta;
        ultima.n++;
      } else regioes.push({ de: delta, ate: delta, n: 1 });
    }
    const { de, ate } = regioes.reduce((maior, r) => (r.n > maior.n ? r : maior));
    return { de: de + 0.12, ate: ate - 0.12 };
  }

  return { criar, deSinais, regiaoCheia };
})();

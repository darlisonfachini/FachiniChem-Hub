// Desenha a molécula com a letra de cada sinal ao lado dos átomos.
const Estrutura = (() => {
  const DISTANCIA = 14; // do carbono à letra, na escala do desenho
  const DISTANCIA_HETERO = 23;

  // O meio do maior espaço vazio entre as ligações, em radianos.
  function ladoLivre(angulos) {
    if (!angulos.length) return -Math.PI / 2;
    const ordem = [...angulos].sort((a, b) => a - b);
    let [melhor, maior] = [0, -1];
    ordem.forEach((inicio, k) => {
      const espaco = (ordem[k + 1] ?? ordem[0] + 2 * Math.PI) - inicio;
      if (espaco > maior + 1e-6) [melhor, maior] = [inicio + espaco / 2, espaco];
    });
    return melhor;
  }

  // `sinais`: [{ letra, atomos }]. Devolve o SVG em texto.
  function svg(mol, sinais) {
    const texto = mol.toSVG(600, 400, "estrutura", {
      autoCrop: true, autoCropMargin: 26, suppressChiralText: true, suppressESR: true, suppressCIPParity: true,
    });
    const posicao = new Map([...texto.matchAll(/Atom:(\d+)" class="event" cx="([-\d.]+)" cy="([-\d.]+)"/g)]
      .map(([, atomo, x, y]) => [Number(atomo), [Number(x), Number(y)]]));
    const letras = new Map();
    for (const { letra, atomos } of sinais) for (const a of new Set(atomos)) letras.set(a, [...(letras.get(a) ?? []), letra]);

    const marcas = [...letras].map(([atomo, lista]) => {
      const [x, y] = posicao.get(atomo);
      const angulos = Array.from({ length: mol.getAllConnAtoms(atomo) }, (_, k) => posicao.get(mol.getConnAtom(atomo, k)))
        .filter(Boolean).map(([vx, vy]) => Math.atan2(vy - y, vx - x));
      const lado = ladoLivre(angulos);
      const [dx, dy] = [Math.cos(lado), Math.sin(lado)];
      const longe = mol.getAtomicNo(atomo) === 6 ? DISTANCIA : DISTANCIA_HETERO;
      const dados = `data-letras="${lista.join(" ")}"`;
      return `<circle class="halo" ${dados} cx="${x}" cy="${y}" r="9"/>` +
        `<text class="letra" ${dados} x="${(x + dx * longe).toFixed(1)}" y="${(y + dy * longe + 4).toFixed(1)}" text-anchor="middle">${lista.join(",")}</text>`;
    });
    return texto
      .replace(/<style>[^]*?<\/style>/, "")
      .replace(/<(line|circle) id="[^"]*" class="event"[^>]*>/g, "")
      .replace(/rgb\([\d,]+\)/g, "currentColor")
      // Molécula pequena não estica até encher o painel.
      .replace(/<svg [^>]*?width="(\d+)px"[^>]*?(viewBox="[^"]*")[^>]*>/, (_, largura, quadro) =>
        `<svg xmlns="http://www.w3.org/2000/svg" ${quadro} style="max-width:${largura * 2}px" role="img" aria-label="Estrutura com a letra de cada sinal">`)
      .replace("</svg>", `${marcas.join("")}</svg>`);
  }

  return { svg };
})();

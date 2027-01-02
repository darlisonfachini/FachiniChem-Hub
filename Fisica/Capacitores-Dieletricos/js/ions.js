// O quadro da química: dois íons em um solvente, e a distância em que o calor vence a atração.
const Ions = (() => {
  const D = Desenho;
  const P = Pecas;
  const { u, n4, limita, sorteio, fracao, linha } = Comum;
  const { PI, sin, cos, max, min, floor } = Math;
  const NM = 1e-9;
  const [MENOR, MAIOR] = [0.2 * NM, 5 * NM];
  const inicial = () => ({ nome: "Água", kappa: 80.1, celsius: 20, r: 0.5 * NM });
  const conta = ions => Calculo.ions(ions, ions.r);
  const nm = (metros, algarismos = 3) => (metros >= 1000 * NM ? Comum.metros(metros, algarismos) : `${Unidades.simples(metros / NM, algarismos)} nm`);
  const comArtigo = nome => ({ Água: "água", Outro: "um solvente com este κ" }[nome] || nome.toLowerCase());

  function lugar(espaco, estreito, ions) {
    const { x, y, w, h } = espaco;
    // Embaixo sobra lugar para a frase, que tem mais linhas em tela estreita.
    const topo = y + h * (estreito ? 0.5 : 0.54);
    const area = { x: x + 52, y: topo, w: w - 72, h: y + h - topo - (estreito ? 100 : 62) };
    const porNm = min((w - 90) / 5, 150);
    const r = ions.r / NM * porNm;
    const meio = x + w / 2;
    // Perto da borda, os dois íons continuam no palco.
    return { area, porNm, cy: y + h * (estreito ? 0.2 : 0.23), x0: meio - r / 2, x1: meio + r / 2, raio: max(estreito ? 6 : 8, porNm * 0.09) };
  }
  function desenhar(g, { ions, espaco, estreito, tempo, parado, sobre, s }) {
    const l = lugar(espaco, estreito, { ...ions, r: s.vai("ions.r", ions.r, 5 * NM) });
    const r = conta(ions);
    const lb = r.bjerrum / NM * l.porNm;
    // Moléculas do solvente em volta: mais polar, mais viradas para o íon.
    const giro = min(12, ions.kappa / 6);
    const tamanho = estreito ? 13 : 19;
    for (const [x, sinal, k] of [[l.x0, 1, 0], [l.x1, -1, 1]]) {
      for (let camada = 0; camada < 2; camada++) {
        const longe = l.raio + tamanho * (0.95 + 1.35 * camada);
        const n = floor(2 * PI * longe / (tamanho * 1.25));
        for (let i = 0; i < n; i++) {
          const a = 2 * PI * (i + 0.5 * camada) / n;
          const [px, py] = [x + longe * cos(a), l.cy + longe * sin(a)];
          const outro = k ? l.x0 : l.x1;
          // No meio, cada molécula fica com o íon mais perto dela.
          if (Math.hypot(px - outro, py - l.cy) < longe * (k ? 1.001 : 0.999) || Math.hypot(px - outro, py - l.cy) < l.raio + tamanho * 0.7) continue;
          const desvio = P.desvio(giro / (1 + camada), (((i * 5) % n) + 0.5) / n) * (i % 2 ? 1 : -1);
          const treme = parado ? 0 : 0.2 * sin(tempo * (4 + 3 * sorteio(i, k + 2)) + 9 * sorteio(i, k + 5));
          P.comAlfa(g, camada ? 0.45 : 0.85, () => P.molecula(g, px, py, a + (sinal > 0 ? 0 : PI) + desvio + treme, tamanho));
        }
      }
    }
    if (lb < espaco.w * 0.75) {
      D.anel(g, l.x0, l.cy, lb, D.LARANJA, 1.6, null, [6, 5]);
      const texto = `Bjerrum: ${nm(r.bjerrum)}`;
      D.letra(g, texto, l.x0 + lb * cos(-2.2), max(espaco.y + 8, l.cy + lb * sin(-2.2) - 12), { cor: D.LARANJA, tamanho: 13, lado: lb > 150 ? "center" : "right" });
    }
    if (l.x1 - l.x0 > 2 * l.raio + 24) D.traco(g, [[l.x0 + l.raio, l.cy], [l.x1 - l.raio, l.cy]], D.SUAVE, 1.2, [3, 4]);
    P.carga(g, l.x0, l.cy, l.raio, true);
    P.carga(g, l.x1, l.cy, l.raio, false);
    if (sobre === "ions") D.anel(g, l.x1, l.cy, l.raio + 4, D.BRANCO, 1.6);
    const baixo = l.cy + l.raio + tamanho * 3.1;
    D.traco(g, [[l.x0, baixo - 5], [l.x0, baixo + 5], [l.x0, baixo], [l.x1, baixo], [l.x1, baixo - 5], [l.x1, baixo + 5]], D.SUAVE, 1.2);
    D.letra(g, `r = ${nm(ions.r)}`, (l.x0 + l.x1) / 2, baixo + 16, { tamanho: 14, peso: 600 });

    // U dividida pela energia do calor, em função da distância.
    const teto = limita(Calculo.ions(ions, 0.5 * NM).termica * 1.6, 3, 1e6);
    const { X, Y } = Grafico.eixos(g, l.area, { de: 0, ate: 5, nome: "distância (nm)", marcas: [0, 1, 2, 3, 4, 5] }, { de: 0, ate: teto, nome: "atração ÷ calor" });
    const pontos = [];
    for (let n = 0; n <= 160; n++) {
      const d = 0.05 + 4.95 * n / 160;
      pontos.push([X(d), Y(Calculo.ions(ions, d * NM).termica)]);
    }
    Grafico.curva(g, l.area, pontos, Grafico.CURVAS[0]);
    D.traco(g, [[l.area.x, Y(1)], [l.area.x + l.area.w, Y(1)]], D.BRANCO, 1.4, [6, 5]);
    D.letra(g, "o calor", l.area.x + l.area.w - 4, Y(1) - 10, { lado: "right", tamanho: 12 });
    if (r.termica <= teto) D.disco(g, X(ions.r / NM), Y(r.termica), 5.5, D.LARANJA);
    return s.mexendo;
  }
  function sob(l, x, y, folga) {
    if (Math.hypot(x - l.x1, y - l.cy) < l.raio + 9 + folga) return "anion";
    if (Math.hypot(x - l.x0, y - l.cy) < l.raio + 9 + folga) return "cation";
    return null;
  }
  function frase(ions) {
    const r = conta(ions);
    const vence = r.termica < 1 ? "Aqui, o calor vence." : `Aqui, a atração é ${n4(r.termica, 3)} vezes o calor.`;
    const { nome } = ions;
    if (nome === "Hexano") return `${vence} Em água, o calor vence a partir de 0,71 nm. Em hexano, só a partir de 30 nm: por isso o sal não se separa nele.`;
    return `${vence} Em ${comArtigo(nome)}, o calor vence a partir de ${nm(r.bjerrum, 2)}.${nome === "Água" ? " Em hexano, só a partir de 30 nm: por isso o sal não se separa nele." : ""}`;
  }
  const numero = ions => {
    const r = conta(ions);
    return `<i>U</i> = ${n4(r.termica, 3)} <i>k</i><sub>B</sub><i>T</i> <small>${n4(r.molar / 1000, 3)} kJ/mol</small>`;
  };
  function cartoes(ions) {
    const r = conta(ions);
    const T = ions.celsius + 273.15;
    const [k, d] = [Unidades.paraCampo(ions.kappa, 5), nm(ions.r, 4)];
    return [
      ["A energia da atração", `<p>O solvente enfraquece a atração: a energia fica dividida por κ.</p>${linha(`<i>U</i> = ${fracao("<i>e</i>²", "4πε<sub>0</sub>κ<i>r</i>")} = ${fracao("(1,602 × 10⁻¹⁹ C)²", `4πε<sub>0</sub> · ${k} · ${d}`)} = <b>${u(r.U, "J")}</b>`)}${linha(`Por mol de pares: <b>${n4(r.molar / 1000, 6)} kJ/mol</b>`)}<p>É o tamanho da energia. Como as cargas têm sinais contrários, ela é negativa.</p>`, true],
      ["A comparação com o calor", linha(`<i>k</i><sub>B</sub><i>T</i> = 1,381 × 10⁻²³ J/K · ${n4(T, 5)} K = ${u(Calculo.KB * T, "J")}`) + linha(`${fracao("<i>U</i>", "<i>k</i><sub>B</sub><i>T</i>")} = <b>${n4(r.termica, 6)}</b>`), true],
      ["A distância de Bjerrum", `<p>É a distância em que a atração e o calor empatam.</p>${linha(`<i>ℓ</i><sub>B</sub> = ${fracao("<i>e</i>²", "4πε<sub>0</sub>κ<i>k</i><sub>B</sub><i>T</i>")} = <b>${nm(r.bjerrum, 6)}</b>`)}<p>O κ é o do líquido em grande quantidade. A menos de 1 nm, cabem poucas moléculas entre os íons, e o valor é só uma estimativa.</p>`, true]
    ];
  }
  function ficha(quadro, ler, mudar) {
    const nomes = [...SOLVENTES.map(({ nome }) => [nome, nome]), ["Outro", "Outro"]];
    const lista = Comum.escolha("Solvente", nomes, ler().nome, nome => {
      const achado = SOLVENTES.find(solvente => solvente.nome === nome);
      mudar(achado ? { ...achado } : { nome });
    });
    const kappa = Comum.campo("Constante dielétrica, κ", [["", 1]], [1, 10000], "de 1 a 10 000", ler().kappa, novo => mudar({ kappa: novo, nome: "Outro" }));
    const graus = Comum.campo("Temperatura", [["°C", 1]], [-200, 400], "de −200 a 400 °C", ler().celsius, novo => mudar({ celsius: novo, nome: "Outro" }));
    const r = Comum.campo("Distância entre os íons", [["nm", 1e-9], ["m", 1]].slice(0, 1), [MENOR * 0.9999, MAIOR * 1.0001], "de 0,2 a 5 nm", ler().r, novo => mudar({ r: novo }));
    return Comum.ficha(quadro, "Íons no solvente", [[lista, () => ler().nome], [kappa, () => ler().kappa], [graus, () => ler().celsius], [r, () => ler().r]]);
  }
  const serve = ions => Boolean(ions) && typeof ions.nome === "string" && Comum.entre(ions.kappa, 1, 10000) && Comum.entre(ions.celsius, -200, 400) && Comum.entre(ions.r, MENOR * 0.999, MAIOR * 1.001);
  return { inicial, conta, lugar, desenhar, sob, frase, numero, cartoes, ficha, serve, nm, MENOR, MAIOR };
})();

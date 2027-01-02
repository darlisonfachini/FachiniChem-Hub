// De onde vem a luz: os seis passos, com desenho. Servem à Conta e ao filme do modo Onda.
const Derivacao = (() => {
  const { fracao, raiz, linha } = Formula;
  const LARANJA = "#ff9b71";
  const AZUL = "#86b6d6";
  const parcial = (cima, baixo) => fracao(`∂${cima}`, `∂${baixo}`);
  const E = "<i>E</i>";
  const B = "<i>B</i>";
  const x = "<i>x</i>";
  const t = "<i>t</i>";
  const mue = "μ<sub>0</sub>ε<sub>0</sub>";
  const quadro = (dentro, dito) => `<svg class="figura-conta" viewBox="0 0 300 130" role="img" aria-label="${dito}" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${dentro}</svg>`;
  const seta = (x0, y0, x1, y1, cor) => {
    const a = Math.atan2(y1 - y0, x1 - x0);
    const p = lado => `${(x1 - 9 * Math.cos(a + lado * 0.45)).toFixed(1)} ${(y1 - 9 * Math.sin(a + lado * 0.45)).toFixed(1)}`;
    return `<path stroke="${cor}" d="M${x0} ${y0}L${x1} ${y1}M${p(1)}L${x1} ${y1}L${p(-1)}"/>`;
  };
  const letra = (texto, px, py, cor = "#c9c5c0") => `<text x="${px}" y="${py}" fill="${cor}" stroke="none" font-size="15" font-family="IBM Plex Sans, sans-serif" text-anchor="middle">${texto}</text>`;
  // Um retângulo fino: o campo de um lado, um pouco maior do outro, e o outro campo que o fura.
  const retangulo = (cor, corFura, nome, fura, sai) => quadro(`<path stroke="#7d7974" d="M20 105H280"/><rect x="120" y="25" width="60" height="80" stroke="#f1f0ee" stroke-dasharray="6 5"/>${seta(120, 105, 120, 55, cor)}${seta(180, 105, 180, 38, cor)}${[45, 85].map(y => `<circle cx="150" cy="${y}" r="8" stroke="${corFura}"/>${sai ? `<circle cx="150" cy="${y}" r="2" fill="${corFura}" stroke="none"/>` : `<path stroke="${corFura}" d="M145 ${y - 5}l10 10M155 ${y - 5}l-10 10"/>`}`).join("")}${letra(nome, 100, 70, cor)}${letra(`${nome} + d${nome}`, 218, 60, cor)}${letra("dx", 150, 123)}${letra(fura, 168, 69, corFura)}`, `Um retângulo fino, com ${nome} nos dois lados e ${fura} que o atravessa`);
  const onda = quadro(`<path stroke="#7d7974" d="M15 65H285"/><path stroke="${LARANJA}" d="M20 65C40 5 60 5 80 65S120 125 140 65S180 5 200 65S240 125 260 65"/><path stroke="${AZUL}" stroke-dasharray="5 5" d="M20 65C40 35 60 35 80 65S120 95 140 65S180 35 200 65S240 95 260 65"/>${seta(255, 22, 288, 22, "#f1f0ee")}${letra("c", 270, 14)}`, "E e B passam por zero no mesmo lugar e andam juntos");

  const c = Numeros.formatar(Calculo.C / 1e8, 9);
  const passos = [
    { titulo: "No vácuo, sem carga nem corrente", frase: "1. No vácuo não há carga nem corrente. Sobram só os campos que mudam: E faz B, e B faz E.",
      html: `${quadro(`<circle cx="95" cy="65" r="34" stroke="${LARANJA}"/><circle cx="205" cy="65" r="34" stroke="${AZUL}"/>${letra("E", 95, 71, LARANJA)}${letra("B", 205, 71, AZUL)}${seta(125, 42, 175, 42, LARANJA)}${seta(175, 88, 125, 88, AZUL)}`, "E que muda cria B, e B que muda cria E")}<p>Com Q = 0 e I = 0, ficam as duas últimas equações, quase iguais:</p>${linha(`∇×${E} = −${parcial(B, t)}, ∇×${B} = ${mue} ${parcial(E, t)}`)}` },
    { titulo: "Faraday em um retângulo fino", frase: "2. Faraday em um retângulo fino: se E é maior de um lado que do outro, B está mudando ali.",
      html: `${retangulo(LARANJA, AZUL, "E", "B", true)}<p>Na volta do retângulo, só contam os dois lados altos. A diferença entre eles é a mudança do fluxo de B:</p>${linha(`${parcial(E, x)} = −${parcial(B, t)}`)}` },
    { titulo: "Ampère-Maxwell em outro retângulo", frase: "3. Ampère-Maxwell em outro retângulo, deitado: se B muda de um lado para o outro, E está mudando ali.",
      html: `${retangulo(AZUL, LARANJA, "B", "E", false)}<p>É a mesma conta, em um retângulo no plano de B, furado por E:</p>${linha(`${parcial(B, x)} = −${mue} ${parcial(E, t)}`)}` },
    { titulo: "Derive de novo e junte", frase: "4. Derivando de novo e juntando, B some. Fica a equação de uma onda.",
      html: `<p>Derive a primeira em ${x} e a segunda em ${t}. O termo com ${B} é o mesmo nas duas:</p>${linha(`${fracao(`∂²${E}`, `∂${x}²`)} = −${fracao(`∂²${B}`, `∂${x}∂${t}`)} = ${mue} ${fracao(`∂²${E}`, `∂${t}²`)}`)}<p>É a equação de uma onda: a curvatura no espaço é proporcional à aceleração no tempo.</p>` },
    { titulo: "A velocidade", frase: `5. A velocidade dessa onda é 1/√(μ₀ε₀): 299 792 458 m/s. É a da luz.`,
      html: `<p>Em uma onda de velocidade <i>v</i>, a constante é 1/<i>v</i>². Então:</p>${linha(`<i>v</i> = ${fracao("1", raiz(mue))} = ${c} × 10⁸ m/s = <b>299 792 458 m/s</b>`)}<p>μ<sub>0</sub> e ε<sub>0</sub> se medem com ímãs, fios e capacitores. A conta dá a velocidade da luz: a luz é uma onda de ${E} e ${B}.</p>` },
    { titulo: "E = cB", frase: "6. E e B andam juntos, em fase: passam por zero no mesmo lugar, e E = cB.",
      html: `${onda}<p>Com ${E} = ${E}<sub>0</sub> cos(<i>kx</i> − ω<i>t</i>), o passo 2 obriga ${B} a ter a mesma forma, no mesmo lugar:</p>${linha(`${E}<sub>0</sub> = <i>c</i>${B}<sub>0</sub>`)}<p>Os dois são máximos juntos e somem juntos.</p>` }
  ];
  const cartoes = (aberto = null) => passos.map(({ titulo, html }, n) => [`De onde vem a luz, ${n + 1}: ${/^(Faraday|Ampère|E =)/.test(titulo) ? titulo : titulo[0].toLowerCase() + titulo.slice(1)}`, html, aberto === n]);
  return { passos, cartoes };
})();

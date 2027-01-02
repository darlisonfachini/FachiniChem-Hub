// Os cartões da conta: passos, fórmulas, números no lugar das letras e resultado. Devolve elementos prontos para a página.
const Conta = (() => {
  const { fracao, raiz, letra, linha, tabela, cartao } = Formula;
  const { formatar, comprimento } = Unidades;
  const graus = (valor, casas = 2) => `${Numeros.fixar(valor, casas)}°`;
  const SUBSCRITOS = "₀₁₂₃₄₅₆₇₈₉";
  const indice = numero => [...String(numero)].map(n => SUBSCRITOS[n]).join("");
  const nome = n => letra("q", n + 1);

  // A carga como a pessoa escreveu: em e, ou com o melhor prefixo.
  function valorCarga(carga, algarismos = 3) {
    if (carga.unidade !== "e") return formatar(carga.q, "C", algarismos);
    return `${Unidades.paraCampo(carga.q / Calculo.CARGA_E, 4)} e`;
  }

  // Para onde aponta, em palavras.
  function sentido(fx, fy) {
    const modulo = Math.hypot(fx, fy);
    if (!modulo) return "sem direção";
    const lado = Math.abs(fx) < 0.02 * modulo ? "" : fx > 0 ? "a direita" : "a esquerda";
    const alto = Math.abs(fy) < 0.02 * modulo ? "" : fy > 0 ? "cima" : "baixo";
    return `para ${[alto, lado].filter(Boolean).join(" e para ")}`;
  }

  const paragrafo = html => {
    const p = document.createElement("div");
    p.className = "texto-conta";
    p.innerHTML = html;
    return p;
  };

  function forca(cargas, j) {
    const f = Calculo.forca(cargas, j);
    const eu = nome(j);
    if (!f.partes.length) return [paragrafo(`<p>Sozinha na mesa, ${eu} não sente força. Coloque outra carga.</p>`)];
    const F = i => letra("F", `${i + 1}→${j + 1}`);
    const passo1 = tabela(["Par", "Distância"], f.partes.map(({ i, r }) => [`${nome(i)} e ${eu}`, `<i>r</i> = ${comprimento(r, 4)}`]))
      + linha(`<i>r</i> = ${raiz("Δ<i>x</i>² + Δ<i>y</i>²")}`);
    const passo2 = linha(`<i>F</i> = ${fracao("<i>k</i>·|<i>q</i><sub>1</sub>·<i>q</i><sub>2</sub>|", "<i>r</i>²")}`)
      + f.partes.map(({ i, r, modulo }) => linha(`${F(i)} = ${fracao(`8,988 × 10⁹ · ${valorCarga({ ...cargas[i], q: Math.abs(cargas[i].q) })} · ${valorCarga({ ...cargas[j], q: Math.abs(cargas[j].q) })}`, `(${comprimento(r, 4)})²`)} = <b>${formatar(modulo, "N", 4)}</b>`)).join("");
    const passo3 = f.partes.map(({ i, repele, fx, fy }) => `<p>${nome(i)} e ${eu}: sinais ${repele ? "iguais, repele" : "opostos, atrai"}. A força em ${eu} aponta ${sentido(fx, fy)}.</p>`).join("");
    const passo4 = tabela(["Força", "<i>F</i><sub>x</sub>", "<i>F</i><sub>y</sub>"], [
      ...f.partes.map(({ i, fx, fy }) => [F(i), formatar(limpar(fx, f), "N", 4), formatar(limpar(fy, f), "N", 4)]),
      ["<b>Soma</b>", `<b>${formatar(limpar(f.fx, f), "N", 4)}</b>`, `<b>${formatar(limpar(f.fy, f), "N", 4)}</b>`]
    ]);
    const passo5 = f.nula
      ? `<p>As forças se cancelam: <b>${eu} está em equilíbrio</b>.</p>`
      : linha(`<i>F</i> = ${raiz("<i>F</i><sub>x</sub>² + <i>F</i><sub>y</sub>²")} = <b>${formatar(f.modulo, "N", 4)}</b>`)
        + linha(`ângulo com o eixo <i>x</i> = <b>${graus(f.angulo)}</b>`)
        + `<p>A resultante aponta ${sentido(f.fx, f.fy)}. No palco, as setas se encaixam ponta com cauda até formá-la.</p>`;
    return [
      paragrafo(`<p>Força sobre ${eu} = ${valorCarga(cargas[j])}. Abra os cartões em ordem: as setas aparecem no palco.</p>`),
      cartao(1, "Distância a cada carga", passo1),
      cartao(2, "Módulo de cada força", passo2),
      cartao(3, "Sentido", passo3),
      cartao(4, "Componentes x e y", passo4),
      cartao(5, "Soma, módulo e ângulo", passo5)
    ];
  }
  // Resto de arredondamento vira zero.
  const limpar = (valor, f) => (Math.abs(valor) < 1e-9 * f.partes.reduce((soma, parte) => soma + parte.modulo, 0) ? 0 : valor);

  function todasAsForcas(cargas) {
    const linhas = cargas.map((carga, j) => {
      const f = Calculo.forca(cargas, j);
      return [nome(j), valorCarga(carga), `<b>${formatar(f.modulo, "N", 4)}</b>`, f.nula ? "em equilíbrio" : graus(f.angulo), f.nula ? "" : sentido(f.fx, f.fy)];
    });
    return [paragrafo(`${linha(`${letra("F", "j")} = ${letra("q", "j")} · <i>E</i> das outras cargas`)}${tabela(["Carga", "Valor", "Força", "Ângulo", "Sentido"], linhas)}<p>Pela terceira lei de Newton, a soma de todas é zero. Clique em uma carga e em “Ver a conta” para o passo a passo.</p>`)];
  }

  function energia(cargas) {
    const { pares, total } = Calculo.energia(cargas);
    const emE = cargas.every(carga => carga.unidade === "e");
    const passos = [];
    let soma = 0;
    for (let j = 1; j < cargas.length; j++) {
      const novos = pares.filter(par => par.j === j);
      const trazida = novos.reduce((parcial, par) => parcial + par.u, 0);
      soma += trazida;
      const contas = novos.map(({ i, r, u }) => linha(`${letra("U", `${i + 1},${j + 1}`)} = ${fracao(`<i>k</i>·(${valorCarga(cargas[i])})·(${valorCarga(cargas[j])})`, comprimento(r, 4))} = ${formatar(u, "J", 4)}`)).join("");
      passos.push(cartao(j, `Trazer ${nome(j)}: ${formatar(trazida, "J", 4)}`, `${contas}<p>Total até aqui: <b>${formatar(soma, "J", 4)}</b></p>`, cargas.length < 4));
    }
    const outras = emE ? linha(`<i>U</i> = <b>${formatar(total / Calculo.CARGA_E, "eV", 5)}</b> = <b>${Numeros.formatar(total * Calculo.AVOGADRO / 1000, 5)} kJ/mol</b>`) : "";
    const leitura = total < 0
      ? "O sinal negativo quer dizer que é preciso gastar energia para separar as cargas."
      : total > 0 ? "O sinal positivo quer dizer que foi preciso gastar energia para juntar as cargas: soltas, elas se afastam." : "As parcelas se cancelam.";
    return [
      paragrafo(`${linha(`<i>U</i> = Σ ${fracao("<i>k</i>·<i>q</i><sub>i</sub>·<i>q</i><sub>j</sub>", "<i>r</i><sub>ij</sub>")} = <b>${formatar(total, "J", 5)}</b>`)}${outras}<p>Um termo por par. A primeira carga vem de graça; cada nova sente todas as que já estão lá. ${leitura}</p>`),
      ...passos
    ];
  }

  function nulo(cargas, pontos, lugar) {
    return pontos.map(([x, y], n) => {
      const linhas = cargas.map((carga, i) => {
        const [ex, ey] = Calculo.campo([carga], x, y);
        const limpo = valor => (Math.abs(valor) < 1e-9 * Math.hypot(ex, ey) ? 0 : valor);
        return [nome(i), comprimento(Math.hypot(x - carga.x, y - carga.y), 4), formatar(limpo(ex), "N/C", 4), formatar(limpo(ey), "N/C", 4)];
      });
      const v = Calculo.potencial(cargas, x, y);
      const escala = cargas.reduce((soma, carga) => soma + Calculo.K * Math.abs(carga.q) / Math.hypot(x - carga.x, y - carga.y), 0);
      const texto = tabela(["Carga", "Distância", "<i>E</i><sub>x</sub> ali", "<i>E</i><sub>y</sub> ali"], [...linhas, ["<b>Soma</b>", "", "<b>0</b>", "<b>0</b>"]])
        + `<p>Os campos das cargas se cancelam neste ponto. O potencial é outra conta, sem direção: ali, <i>V</i> = <b>${formatar(Math.abs(v) < 1e-9 * escala ? 0 : v, "V", 4)}</b>.</p>`;
      return cartao(n + 1, `E = 0 em ${lugar(x, y)}`, texto, n === 0);
    });
  }

  function circunferencia(cargas, lugar) {
    const c = Calculo.circunferenciaZero(...cargas);
    return [paragrafo(`${linha(`${fracao("<i>k</i>·|<i>q</i><sub>1</sub>|", "<i>r</i><sub>1</sub>")} = ${fracao("<i>k</i>·|<i>q</i><sub>2</sub>|", "<i>r</i><sub>2</sub>")} &nbsp;⇒&nbsp; ${fracao("<i>r</i><sub>1</sub>", "<i>r</i><sub>2</sub>")} = ${fracao("|<i>q</i><sub>1</sub>|", "|<i>q</i><sub>2</sub>|")} = <b>${Unidades.simples(Math.abs(cargas[0].q / cargas[1].q), 4)}</b>`)}
      <p>Os pontos com essa razão de distâncias formam uma circunferência de centro em <b>${lugar(c.x, c.y)}</b> e raio <b>${comprimento(c.raio, 4)}</b>, em volta da carga de menor módulo.</p>
      <p>Nela, o potencial é zero. O campo, não: as linhas a atravessam em ângulo reto.</p>`)];
  }

  function dipolo(cargas) {
    const p = Calculo.momentoDipolo(...cargas);
    return [paragrafo(`${linha(`<i>p</i> = <i>q</i>·<i>d</i> = ${valorCarga({ ...cargas[0], q: p.q })} · ${comprimento(p.d, 4)} = <b>${Numeros.formatar(p.modulo, 4)} C·m</b>`)}
      <p>O vetor <i>p</i> vai da carga negativa para a positiva: aqui, ${sentido(p.px, p.py)}.</p>
      <p>No plano que corta o dipolo ao meio, <i>V</i> = 0, e o campo aponta no sentido contrário ao de <i>p</i>.</p>`)];
  }

  function equilibrio(cargas) {
    const paradas = cargas.flatMap((_, j) => (Calculo.forca(cargas, j).nula ? [j] : []));
    return [paragrafo(`<p>A força das outras cargas se cancela em ${paradas.map(nome).join(", ")}.</p>`), ...(paradas.length ? forca(cargas, paradas[0]).slice(1) : [])];
  }

  // ---- Corpos carregados
  const TEXTOS = {
    anel: {
      dq: `<p>Cada pedacinho d<i>q</i> do anel está à mesma distância de P.</p>${linha(`<i>r</i> = ${raiz("<i>z</i>² + <i>R</i>²")}`)}`,
      de: `${linha(`d<i>E</i> = ${fracao("<i>k</i> d<i>q</i>", "<i>r</i>²")} &nbsp; d<i>E</i><sub>z</sub> = d<i>E</i> · ${fracao("<i>z</i>", "<i>r</i>")}`)}<p>O pedacinho do lado oposto cria um d<i>E</i> com a parte transversal contrária. Elas se cancelam; sobra a do eixo.</p>`,
      integral: linha(`<i>E</i> = ∫ ${fracao("<i>k</i> <i>z</i> d<i>q</i>", "(<i>z</i>² + <i>R</i>²)<sup>3/2</sup>")} = ${fracao("<i>k</i> <i>z</i>", "(<i>z</i>² + <i>R</i>²)<sup>3/2</sup>")} ∫ d<i>q</i>`) + "<p>Nada na fração muda ao longo do anel, e ∫ d<i>q</i> = <i>Q</i>.</p>",
      campo: fracao("<i>k</i> <i>Q</i> <i>z</i>", "(<i>z</i>² + <i>R</i>²)<sup>3/2</sup>"),
      potencial: fracao("<i>k</i> <i>Q</i>", raiz("<i>z</i>² + <i>R</i>²")),
      perto: `<p>Perto do centro (<i>z</i> ≪ <i>R</i>): <i>E</i> ≈ <i>k</i><i>Q</i><i>z</i>/<i>R</i>³, que vai a zero no centro. O campo é máximo em <i>z</i> = <i>R</i>/√2.</p>`
    },
    disco: {
      dq: `<p>O disco é uma pilha de anéis finos, de raio <i>ρ</i> e largura d<i>ρ</i>.</p>${linha(`d<i>q</i> = σ · 2π<i>ρ</i> d<i>ρ</i> &nbsp; σ = ${fracao("<i>Q</i>", "π<i>R</i>²")}`)}`,
      de: `${linha(`d<i>E</i><sub>z</sub> = ${fracao("<i>k</i> <i>z</i> d<i>q</i>", "(<i>z</i>² + <i>ρ</i>²)<sup>3/2</sup>")}`)}<p>É o campo do anel. As partes transversais de lados opostos se cancelam.</p>`,
      integral: linha(`<i>E</i> = ${fracao("σ <i>z</i>", "2ε<sub>0</sub>")} ∫<sub>0</sub><sup><i>R</i></sup> ${fracao("<i>ρ</i> d<i>ρ</i>", "(<i>z</i>² + <i>ρ</i>²)<sup>3/2</sup>")}`),
      campo: `${fracao("σ", "2ε<sub>0</sub>")} · [1 − ${fracao("<i>z</i>", raiz("<i>z</i>² + <i>R</i>²"))}]`,
      potencial: `${fracao("σ", "2ε<sub>0</sub>")} · [${raiz("<i>z</i>² + <i>R</i>²")} − <i>z</i>]`,
      perto: "<p>Perto do disco (<i>z</i> ≪ <i>R</i>): <i>E</i> ≈ σ/(2ε<sub>0</sub>), o campo de um plano infinito, que não depende de <i>z</i>.</p>"
    },
    fio: {
      dq: `<p>Um pedaço de comprimento d<i>y</i>, à altura <i>y</i> do meio do fio.</p>${linha(`d<i>q</i> = ${fracao("<i>Q</i>", "<i>L</i>")} d<i>y</i> &nbsp; <i>r</i> = ${raiz("<i>d</i>² + <i>y</i>²")}`)}`,
      de: `${linha(`d<i>E</i><sub>x</sub> = ${fracao("<i>k</i> d<i>q</i>", "<i>r</i>²")} · ${fracao("<i>d</i>", "<i>r</i>")}`)}<p>Os pedaços em <i>y</i> e −<i>y</i> têm partes verticais contrárias, que se cancelam.</p>`,
      integral: linha(`<i>E</i> = ${fracao("<i>k</i> <i>Q</i> <i>d</i>", "<i>L</i>")} ∫<sub>−<i>L</i>/2</sub><sup><i>L</i>/2</sup> ${fracao("d<i>y</i>", "(<i>d</i>² + <i>y</i>²)<sup>3/2</sup>")}`),
      campo: fracao("<i>k</i> <i>Q</i>", `<i>d</i> ${raiz("<i>d</i>² + <i>L</i>²/4")}`),
      potencial: `${fracao("2<i>k</i><i>Q</i>", "<i>L</i>")} · arcsenh${fracao("<i>L</i>", "2<i>d</i>")}`,
      perto: "<p>Perto do fio (<i>d</i> ≪ <i>L</i>): <i>E</i> ≈ 2<i>k</i>λ/<i>d</i>, com λ = <i>Q</i>/<i>L</i>, o campo de um fio infinito.</p>"
    },
    esfera: {
      dq: `<p>Um pedacinho de volume d<i>v</i>, com a carga espalhada por igual.</p>${linha(`d<i>q</i> = ρ d<i>v</i> &nbsp; ρ = ${fracao("<i>Q</i>", "4π<i>R</i>³/3")}`)}`,
      de: `${linha(`d<i>E</i> = ${fracao("<i>k</i> d<i>q</i>", "<i>s</i>²")}`)}<p><i>s</i> é a distância de d<i>q</i> a P. Os pedacinhos acima e abaixo do eixo têm partes transversais contrárias.</p>`,
      integral: `<p>A soma é a de cascas finas. Uma casca que envolve P não cria campo nele; uma casca por dentro age como se a carga estivesse no centro.</p>${linha(`<i>E</i> = ${fracao("<i>k</i>", "<i>r</i>²")} ∫ ρ · 4π<i>s</i>² d<i>s</i>, só com as cascas de raio menor que <i>r</i>`)}`,
      perto: "<p>Dentro (<i>r</i> &lt; <i>R</i>): <i>E</i> cresce em linha reta com <i>r</i>, a partir de zero no centro.</p>"
    }
  };

  function corpo(estudo) {
    const { tipo, Q, tamanho, distancia } = estudo;
    const { campo, potencial, eixo, letra: medida } = Corpos.LISTA[tipo];
    const textos = { ...TEXTOS[tipo] };
    const dentro = tipo === "esfera" && distancia < tamanho;
    if (tipo === "esfera") {
      textos.campo = dentro ? fracao("<i>k</i> <i>Q</i> <i>r</i>", "<i>R</i>³") : fracao("<i>k</i> <i>Q</i>", "<i>r</i>²");
      textos.potencial = dentro ? fracao("<i>k</i> <i>Q</i> (3<i>R</i>² − <i>r</i>²)", "2<i>R</i>³") : fracao("<i>k</i> <i>Q</i>", "<i>r</i>");
    }
    const e = campo(Q, tamanho, distancia);
    const v = potencial(Q, tamanho, distancia);
    const [q, m, d] = [formatar(Q, "C", 4), comprimento(tamanho, 4), comprimento(Math.abs(distancia), 4)];
    const cubo = `[(${d})² + (${m})²]<sup>3/2</sup>`;
    const soma = raiz(`(${d})² + (${m})²`);
    const sigma = Q / (Math.PI * tamanho ** 2);
    const placa = fracao(`${formatar(sigma, "C/m²", 4)}`, "2 · 8,854 × 10⁻¹² F/m");
    const K = "8,988 × 10⁹";
    const numeros = {
      anel: [fracao(`${K} · ${q} · ${d}`, cubo), fracao(`${K} · ${q}`, soma)],
      disco: [`${placa} · [1 − ${fracao(d, soma)}]`, `${placa} · [${soma} − ${d}]`],
      fio: [fracao(`${K} · ${q}`, `${d} · ${raiz(`(${d})² + (${m})²/4`)}`), `${fracao(`2 · ${K} · ${q}`, m)} · arcsenh${fracao(m, `2 · ${d}`)}`],
      esfera: dentro
        ? [fracao(`${K} · ${q} · ${d}`, `(${m})³`), fracao(`${K} · ${q} · [3 · (${m})² − (${d})²]`, `2 · (${m})³`)]
        : [fracao(`${K} · ${q}`, `(${d})²`), fracao(`${K} · ${q}`, d)]
    }[tipo];
    const pontual = Calculo.K * Q / distancia ** 2;
    const longe = distancia === 0
      ? "<p>No centro não há comparação com uma carga pontual.</p>"
      : `<p>De longe, o corpo vira uma carga pontual: <i>E</i> → <i>k</i><i>Q</i>/${eixo}². Aqui, <i>k</i><i>Q</i>/${eixo}² daria ${formatar(Math.abs(pontual), "N/C", 4)}, ${Numeros.formatar(100 * Math.abs(Math.abs(e / pontual) - 1), 3)}% de diferença.</p>`;
    const noDisco = tipo === "disco" && distancia === 0 ? "<p>No plano do disco, o campo salta: este é o valor encostado no lado <i>z</i> &gt; 0; do outro lado, o sentido se inverte.</p>" : "";
    const onde = e === 0 ? "" : `<p>O campo ${e * (distancia || 1) > 0 ? "se afasta do" : "aponta para o"} corpo.${distancia < 0 ? " P está do outro lado: o sentido se inverte, e a conta usa |<i>z</i>|." : ""}</p>`;
    return [
      cartao(1, "O pedacinho dq", textos.dq),
      cartao(2, "O campo dE de cada pedacinho", textos.de),
      cartao(3, "A integral", textos.integral),
      cartao(4, "O campo em P", linha(`<i>E</i> = ${textos.campo}`) + linha(`|<i>E</i>| = |${numeros[0]}| = <b>${formatar(Math.abs(e), "N/C", 5)}</b>`) + onde + noDisco, true),
      cartao(5, "O potencial em P", linha(`<i>V</i> = ${textos.potencial}`) + linha(`<i>V</i> = ${numeros[1]} = <b>${formatar(v, "V", 5)}</b>`) + "<p>O potencial é um número com sinal, sem direção. <i>V</i> = 0 no infinito.</p>", true),
      cartao(6, "Perto e longe", textos.perto + longe)
    ].map((quadro, n) => {
      quadro.dataset.passo = `${medida}${n}`;
      return quadro;
    });
  }

  return { indice, valorCarga, sentido, graus, forca, todasAsForcas, energia, nulo, circunferencia, dipolo, equilibrio, corpo };
})();

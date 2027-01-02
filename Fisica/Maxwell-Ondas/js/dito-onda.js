// O que o modo Onda diz com números: selos, frases e cartões da conta. Recebe tudo pronto e não desenha nada.
const DitoOnda = (() => {
  const { u, n4, metros, fracao, linha, tabela } = Comum;
  const { C, HP, pressao, fotonEmEv, areaDe, fotonsPorSegundo, noVidro } = Calculo;
  const graus = angulo => Unidades.paraCampo(angulo, 4);
  // 225407863 vira 225 407 863.
  const inteiro = valor => String(Math.round(valor)).replace(/\B(?=(\d{3})+$)/g, " ");
  // Um tamanho conhecido, para comparar com o comprimento de onda.
  function tamanho(lambda) {
    const casos = [[1e3, "mais longa que um bairro"], [3, "do tamanho de uma casa, ou mais"], [0.01, "cabe em uma antena"], [1e-4, "do tamanho de um grão"], [750e-9, "menor que um fio de cabelo"], [380e-9, "luz que o olho vê"], [1e-8, "menor que uma bactéria"], [5e-11, "do tamanho de um átomo ou molécula"], [0, "menor que um átomo"]];
    return casos.find(([menor]) => lambda >= menor * (1 - 1e-9))[1];
  }
  // dados: { e, I, lambda, trem, pecas, reflete, saida }
  function selos({ e, I, chega, lambda, cruzados, reflete }) {
    const sol = Math.abs(I - 1000) < 1 && Espectro.visivel(e.f) && !e.pecas.length;
    return [
      cruzados && ["meio", "Ponha um no meio"],
      ["campo", `${sol ? "Luz do Sol" : "Campo"}: ${u(e.E0, "V/m", 3)}`],
      ["empurra", `Empurra ${u(pressao(chega, reflete), "Pa", 3)}`],
      ["foton", `Um fóton: ${u(fotonEmEv(e.f), "eV", 3)}`],
      ["lambda", `λ = ${metros(lambda, 3)}: ${tamanho(lambda)}`],
      reflete && ["no", "Nó de E no espelho"],
      ["espaco", "Não é uma cobrinha"]
    ].filter(Boolean);
  }
  const frases = {
    campo: ({ e }) => `E chega a ${u(e.E0, "V/m", 3)}, e B, a ${u(e.E0 / C, "T", 3)}. E = cB, sempre.`,
    empurra: ({ I, chega, reflete }) => (chega < I * 0.999 ? `As peças barram uma parte da luz. A que ${reflete ? "chega ao espelho empurra em dobro, 2I/c" : "sobra empurra com I/c"}: ${u(pressao(chega, reflete), "Pa", 3)}.` : reflete ? "A luz empurra. Ao voltar no espelho, ela empurra em dobro: 2I/c." : `A luz empurra o que a absorve, com pressão I/c = ${u(pressao(I), "Pa", 3)}. Em um espelho, seria o dobro.`),
    foton: ({ e }) => `A luz chega em porções de hf. ${fotonEmEv(e.f) >= 10 ? "Esta porção arranca elétrons de átomos." : fotonEmEv(e.f) >= 1.6 ? "Esta porção muda o estado de elétrons em moléculas." : fotonEmEv(e.f) > 0.01 ? "Esta porção faz ligações vibrarem." : "Esta porção é bem menor que a energia térmica: 26 meV a 25 °C."}`,
    lambda: ({ lambda }) => `Entre duas cristas há ${metros(lambda, 3)}. Na tela, a onda tem sempre o mesmo tamanho: o que muda é a legenda da seta.`,
    no: () => "No metal, E é zero, e B é máximo. A onda que vai e a que volta somam uma onda parada, com um quarto de onda entre E e B.",
    espaco: () => "As setas mostram o campo só em uma linha. No plano transparente inteiro, E e B são os mesmos: a onda enche o espaço. Arraste o plano.",
    meio: () => ""
  };
  function dasPecas({ e, I, trem, lambda }) {
    if (!e.pecas.length) return null;
    const nomes = [];
    let antes = e.natural ? null : e.angulo;
    const linhas = [["entrada", e.natural ? "luz comum, não polarizada" : `luz ${{ reta: "reta", circular: "circular", eliptica: "elíptica" }[e.tipo]}`, "100 %", u(I, "W/m²")]];
    let trecho = 0;
    const depois = () => { const { I: parte } = trem.trechos[Math.min(trecho, trem.trechos.length - 1)]; return [`${n4(parte * 100, 6)} %`, u(parte * I, "W/m²")]; };
    for (const peca of e.pecas) {
      if (peca.tipo === "pol") {
        trecho++;
        const conta = trecho === 1 && e.natural || antes === null ? "metade passa: ½" : e.tipo !== "reta" && !nomes.length ? "a parte ao longo do eixo" : `cos²(${graus(Math.abs(peca.angulo - antes))}°)`;
        linhas.push([`polarizador a ${graus(peca.angulo)}°`, conta, ...depois()]);
        antes = peca.angulo;
        nomes.push("pol");
      } else if (peca.tipo === "vidro") {
        trecho += 2;
        const { v, lambda: dentro } = noVidro(peca.n, e.f);
        linhas.push([`material com n = ${n4(peca.n, 3)}`, `v = ${inteiro(v)} m/s, λ = ${metros(dentro, 6)}`, ...depois()]);
      } else linhas.push(["espelho", "volta tudo", ...depois()]);
    }
    const vidro = e.pecas.find(({ tipo }) => tipo === "vidro");
    return ["As peças no caminho", `${tabela(["Peça", "Conta", "Depois dela", "Intensidade"], linhas)}${vidro ? `<p>Dentro do material, a frequência é a mesma. A velocidade e o comprimento de onda caem por <i>n</i>: ${metros(lambda, 6)} viram ${metros(lambda / vidro.n, 6)}. A reflexão nas faces é desprezada.</p>` : ""}${trem.espelho ? `<p>Diante do espelho, com <i>x</i> medido a partir dele:</p>${linha("<i>E</i> = −2<i>E</i><sub>0</sub> sen(<i>kx</i>) sen(ω<i>t</i>)")}<p>A tabela dá só a luz que vai. A que volta passa de novo pelas mesmas peças.</p>` : ""}`, true];
  }
  function cartoes(dados) {
    const { e, I, chega, lambda, reflete, passo } = dados;
    const partes = Trem.partes(e.natural ? "reta" : e.tipo);
    const area = e.D === "" ? null : areaDe(e.D);
    const energia = HP * e.f;
    return [
      dasPecas(dados),
      ["E e B", `${linha(`<i>B</i><sub>0</sub> = ${fracao("<i>E</i><sub>0</sub>", "<i>c</i>")} = ${fracao(u(e.E0, "V/m", 6), "299 792 458 m/s")} = <b>${u(e.E0 / C, "T", 6)}</b>`)}`, true],
      ["A intensidade", `${linha(`<i>I</i> = ${partes === 1 ? "½" : partes === 2 ? "" : `½ · ${n4(partes, 3)} · `}<i>c</i>ε<sub>0</sub><i>E</i><sub>0</sub>² = <b>${u(I, "W/m²", 6)}</b>`)}<p>É a média no tempo.${partes === 1 ? "" : ` Os dois eixos levam energia: ${partes === 2 ? "por isso, é o dobro da onda reta" : "o segundo tem metade da amplitude e um quarto da energia"}.`}</p>`, true],
      ["Energia e empurrão", `${linha(`<i>u</i> = ${fracao("<i>I</i>", "<i>c</i>")} = ${u(I / C, "J/m³", 6)}`)}<p>A pressão é <i>I</i>/<i>c</i> = <b>${u(pressao(I), "Pa", 6)}</b> se a luz é absorvida, e 2<i>I</i>/<i>c</i> = <b>${u(pressao(I, true), "Pa", 6)}</b> se volta em um espelho.</p>`, true],
      ["Frequência, comprimento de onda e fóton", `${linha(`λ = ${fracao("<i>c</i>", "<i>f</i>")} = ${fracao("299 792 458 m/s", u(e.f, "Hz", 6))} = <b>${metros(lambda, 6)}</b>`)}${linha(`<i>hf</i> = <b>${u(fotonEmEv(e.f), "eV", 6)}</b>`)}<p>É a faixa ${{ "raios X": "dos raios X", "raios gama": "dos raios gama", rádio: "do rádio", "micro-ondas": "das micro-ondas" }[Espectro.faixaDe(e.f)] || `do ${Espectro.faixaDe(e.f)}`}.</p>`, true],
      area && ["O feixe", `<p>Diâmetro de ${metros(e.D)}, com área de ${n4(area, 4)} m²:</p>${linha(`<i>P</i> = <i>I</i>·<i>A</i> = <b>${u(I * area, "W", 6)}</b>`)}${linha(`fótons por segundo = ${fracao("<i>P</i>", "<i>hf</i>")} = ${fracao(u(I * area, "W"), `${n4(energia, 4)} J`)} = <b>${n4(fotonsPorSegundo(I * area, e.f), 6)}</b>`)}<p>Força sobre ${reflete ? "o espelho" : "o que absorve o feixe"}${chega < I * 0.999 ? ", depois das peças" : ""}: <b>${u(pressao(chega, reflete) * area, "N", 6)}</b>.</p>`, true],
      ...Derivacao.cartoes(passo)
    ];
  }
  return { selos, frases, cartoes, tamanho };
})();

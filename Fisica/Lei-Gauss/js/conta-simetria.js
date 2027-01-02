// Os cartões do modo 2: simetria, superfície, fluxo, carga de dentro, E(r) e V(r).
const ContaSimetria = (() => {
  const { linha, cartao, tabela, fracao } = Formula;
  const E0 = "<i>ε</i><sub>0</sub>";
  const { EPS0 } = Superficie;
  const n4 = valor => Numeros.formatar(valor, 4);
  const elevado = (base, p) => (p === 0 ? "" : p === 1 ? base : `${base}<sup>${String(p).replace("-", "−")}</sup>`);

  const TEXTOS = {
    esfera: {
      porque: "Girar a esfera em volta do centro não muda nada. Por isso o campo só pode apontar para fora ou para dentro, ao longo do raio, e ter o mesmo valor em todos os pontos à mesma distância <i>r</i>.",
      qual: "Uma esfera de raio <i>r</i> com o mesmo centro. Nela, <i>E</i> é igual em toda parte e atravessa a superfície de frente.",
      fluxo: "<i>Φ</i> = <i>E</i> · 4π<i>r</i>²", area: "4π<i>r</i>²", q: "<i>q</i>"
    },
    cilindro: {
      porque: "Girar o cilindro em volta do eixo, ou andar ao longo dele, não muda nada. Por isso o campo é perpendicular ao eixo e só depende da distância <i>r</i> até ele.",
      qual: "Um cilindro de raio <i>r</i> e comprimento <i>L</i>, com o mesmo eixo. O campo atravessa a lateral de frente e corre rente às tampas, que não recebem fluxo.",
      fluxo: "<i>Φ</i> = <i>E</i> · 2π<i>rL</i>", area: "2π<i>r</i>", q: "<i>λ</i>"
    },
    plano: {
      porque: "Andar ao longo do plano não muda nada, e o lado esquerdo é o espelho do direito. Por isso o campo é perpendicular ao plano, só depende da distância <i>x</i>, e aponta para lados opostos de cada lado.",
      qual: "Uma caixa com tampas de área <i>A</i>, de −<i>x</i> até <i>x</i>. O campo atravessa as duas tampas de frente e corre rente às laterais.",
      fluxo: "<i>Φ</i> = <i>E</i> · 2<i>A</i>", area: "2", q: "<i>σ</i>"
    }
  };

  // A integral da carga de cada camada, com letras.
  function integral(geometria, { tipo, n = 0 }, r) {
    if (tipo === "volume") {
      const rho = n === 0 ? "<i>ρ</i>" : n === -1 ? `<i>ρ</i><sub>0</sub>·${fracao("<i>R</i>", "<i>r</i>")}` : `<i>ρ</i><sub>0</sub>·(<i>r</i>/<i>R</i>)${n === 1 ? "" : `<sup>${n}</sup>`}`;
      return `∫ ${rho} · ${{ esfera: "4π<i>r</i>² d<i>r</i>", cilindro: "2π<i>r</i> d<i>r</i>", plano: "2 d<i>x</i>" }[geometria]}`;
    }
    if (tipo === "casca") return { esfera: "<i>σ</i> · 4π<i>R</i>²", cilindro: "<i>σ</i> · 2π<i>R</i>", plano: r ? "2<i>σ</i>" : "<i>σ</i>" }[geometria];
    return tipo === "condutor" ? "cancela a de dentro, no metal" : "0";
  }

  function montar(caixa, corpo, resposta, ajuda) {
    const texto = conteudo => Object.assign(document.createElement("p"), { className: "dica", textContent: conteudo });
    if (resposta.erro) return caixa.append(texto(resposta.erro));
    if (ajuda.vazio) return caixa.append(texto("Ponha uma camada com carga: a conta aparece aqui."));
    const cartoes = corpo.geometria === "placas" ? dasPlacas(corpo, resposta, ajuda) : emCamadas(corpo, resposta, ajuda);
    caixa.append(...cartoes.map(([titulo, conteudo, aberto], n) => cartao(n + 1, titulo, conteudo, aberto)));
    return undefined;
  }

  function emCamadas(corpo, resposta, { r, dentro, carga, metros, letra, campo, potencial }) {
    const { geometria } = corpo;
    const t = TEXTOS[geometria];
    const x = `<i>${letra}</i>`;
    const { potencia } = Camadas.GEOMETRIAS[geometria];
    const f = Camadas.GEOMETRIAS[geometria].area(1);
    const maior = Math.max(...resposta.trechos.map(cada => Math.abs(cada.fixa) + (cada.ate < Infinity ? Math.abs(cada.carga(cada.ate)) : 0)), 1e-30);
    const faixa = ({ de, ate }) => (ate === Infinity ? `${x} > ${de ? metros(de) : 0}` : de === 0 ? `${x} &lt; ${metros(ate)}` : `${metros(de)} &lt; ${x} &lt; ${metros(ate)}`);

    // Carga de dentro, camada por camada, até a gaussiana.
    const linhas = [];
    if (geometria === "esfera" && corpo.pontual) linhas.push(["carga no centro", "<i>q</i>", carga(corpo.pontual)]);
    let antes = 0;
    corpo.camadas.forEach((camada, n) => {
      const nome = { volume: "volume", casca: "casca", condutor: "condutor", vazio: "vazio" }[camada.tipo];
      const naTela = camada.tipo === "casca" ? `casca em ${letra} = ${camada.r ? metros(camada.r) : 0}` : `${nome}, até ${metros(camada.r)}`;
      if (camada.tipo === "casca") linhas.push([naTela, integral(geometria, camada, camada.r), r >= camada.r ? carga(resposta.faces.find(face => face.camada === n).carga) : "de fora: não conta"]);
      else if (r <= antes && antes > 0) linhas.push([naTela, integral(geometria, camada, camada.r), "de fora: não conta"]);
      else if (camada.tipo === "condutor") linhas.push([naTela, r < camada.r ? integral(geometria, camada) : "carga total do metal", r < camada.r ? carga(-(resposta.trechos.filter(cada => cada.ate <= antes).at(-1)?.carga(antes) || corpo.pontual || 0)) : carga(camada.carga)]);
      else {
        const trecho = resposta.trechos.find(cada => cada.camada === n);
        linhas.push([naTela, integral(geometria, camada, camada.r), trecho ? carga(trecho.carga(Math.min(r, camada.r)) - trecho.carga(trecho.de)) : carga(0)]);
      }
      antes = camada.r;
    });

    // E(r) com números: A/r^p + B·r^k, com r em metros.
    const formulaE = cada => {
      if (cada.tipo === "metal") return "0";
      const [A, B] = [cada.fixa, cada.cresce].map(valor => (Math.abs(valor) < 1e-10 * maior ? 0 : valor / (EPS0 * f)));
      const termos = [];
      const k = cada.p - potencia;
      if (B) termos.push([B, `${n4(Math.abs(B))}${k ? ` · ${elevado(x, k)}` : ""}`]);
      if (A) termos.push([A, potencia ? fracao(n4(Math.abs(A)), elevado(x, potencia)) : n4(Math.abs(A))]);
      return termos.length ? termos.map(([valor, escrito], n) => `${valor < 0 ? "−" : n ? "+" : ""}${n ? " " : ""}${escrito}`).join(" ") : "0";
    };
    const formulaQ = cada => {
      if (cada.tipo === "metal") return "0";
      const [A, B] = [cada.fixa, cada.cresce].map(valor => (Math.abs(valor) < 1e-10 * maior ? 0 : valor));
      const termos = [];
      if (B) termos.push([B, `${n4(Math.abs(B))} · ${elevado(x, cada.p)}`]);
      if (A) termos.push([A, n4(Math.abs(A))]);
      return termos.length ? termos.map(([valor, escrito], n) => `${valor < 0 ? "−" : n ? "+" : ""}${n ? " " : ""}${escrito}`).join(" ") : "0";
    };
    const u = Camadas.GEOMETRIAS[geometria].unidade;
    const naBorda = [...new Set([0, ...resposta.raios, r])].sort((a, b) => a - b);
    return [
      ["Por que E só depende da distância", `<p>${t.porque}</p>`],
      ["Que superfície usar", `<p>${t.qual}</p>`],
      ["O fluxo nela", `${linha(t.fluxo)}<p>${geometria === "cilindro" ? "O comprimento <i>L</i> aparece também na carga de dentro, <i>λL</i>, e se cancela." : geometria === "plano" ? "A área <i>A</i> aparece também na carga de dentro, <i>σA</i>, e se cancela." : "Como <i>E</i> é o mesmo em toda a esfera, ele sai da integral, e sobra a área."}</p>`],
      ["A carga de dentro", `${tabela(["Parte", "Conta", `Até ${letra} = ${metros(r)}`], linhas)}${corpo.camadas.some(cada => cada.n) ? "<p><i>R</i> é o raio externo da camada, e <i>ρ</i><sub>0</sub>, a densidade ali.</p>" : ""}${linha(`${t.q}<sub>dentro</sub>(${metros(r)}) = <b>${carga(dentro(r))}</b>`)}`, true],
      [`E(${letra}), trecho por trecho`, `${linha(`<i>E</i>(${x}) = ${fracao(`${t.q}<sub>dentro</sub>(${x})`, `${E0} · ${t.area}`)}`)}${tabela(["Trecho", `${t.q}<sub>dentro</sub>, em ${u}`, "<i>E</i>, em N/C"], resposta.trechos.map(cada => [faixa(cada), formulaQ(cada), formulaE(cada)]))}<p>Nas fórmulas da tabela, ${x} vai em metros.</p>${linha(`<i>E</i>(${metros(r)}) = <b>${campo(r)}</b>`)}`, true],
      [`V(${letra}), de fora para dentro`, `${linha(`<i>V</i>(${x}) = <i>V</i>(<i>b</i>) + ∫<sub>${x}</sub><sup><i>b</i></sup> <i>E</i> d${x}`)}<p>${resposta.referencia === Infinity ? "Começa no infinito, onde <i>V</i> = 0, e soma a área embaixo da curva de <i>E</i>, de fora para dentro." : `O zero fica em ${letra} = ${metros(resposta.referencia)}, por escolha: no infinito, a integral não converge.`} Onde <i>E</i> = 0, <i>V</i> não muda.</p>${tabela([`<i>${letra}</i>`, "<i>V</i>"], naBorda.map(cada => [cada === 0 ? (geometria === "plano" ? "no meio" : "no centro") : metros(cada), cada === r ? `<b>${potencial(cada)}</b>` : potencial(cada)]))}`]
    ];
  }

  function dasPlacas({ sigma1, sigma2, distancia }, resposta, { r, metros, campo, potencial, dentro }) {
    const nC = valor => Unidades.formatar(valor, "C/m²", 4);
    const uma = sigma => Unidades.formatar(sigma / (2 * EPS0), "N/C", 4);
    const E = lado => Unidades.formatar(Math.abs(resposta.trechos[lado].E()) < 1e-9 * (Math.abs(sigma1) + Math.abs(sigma2)) / EPS0 ? 0 : resposta.trechos[lado].E(), "N/C", 4);
    return [
      ["Uma placa de cada vez", `<p>Sozinha, cada placa tem a simetria do plano. Uma caixa com tampas de área <i>A</i> em volta dela dá:</p>${linha(`<i>E</i> · 2<i>A</i> = ${fracao("<i>σA</i>", E0)} &emsp; <i>E</i> = ${fracao("<i>σ</i>", `2${E0}`)}`)}${tabela(["Placa", "<i>σ</i>", "Campo à esquerda dela", "Campo à direita dela"], [["esquerda", nC(sigma1), uma(-sigma1), uma(sigma1)], ["direita", nC(sigma2), uma(-sigma2), uma(sigma2)]])}<p>Positivo aponta para a direita.</p>`, true],
      ["Somando os dois campos", `<p>As duas juntas não têm um lado igual ao outro. Mas os campos se somam, região por região:</p>${tabela(["Região", "<i>E</i>"], [["à esquerda das duas", E(0)], ["entre elas", `<b>${E(1)}</b>`], ["à direita das duas", E(2)]])}<p>Com <i>σ</i> e −<i>σ</i>, sobra <i>σ</i>/${E0} entre as placas e nada fora.</p>`, true],
      ["Conferindo com a caixa do desenho", `<p>O fluxo que sai pela direita menos o que entra pela esquerda é a carga de dentro dividida por ${E0}.</p>${linha(`carga de dentro, por área = <b>${nC(dentro(r))}</b>`)}${linha(`<i>E</i>(${metros(r)}) = <b>${campo(r)}</b>`)}`],
      ["O potencial", `<p>Entre as placas, <i>E</i> é constante e <i>V</i> cai em linha reta.</p>${linha(`Δ<i>V</i> = <i>E</i> · <i>d</i> = ${E(1)} · ${metros(distancia)} = <b>${Unidades.formatar(resposta.trechos[1].E() * distancia, "V", 4)}</b>`)}${linha(`<i>V</i>(${metros(r)}) = <b>${potencial(r)}</b>`)}`]
    ];
  }
  return { montar };
})();

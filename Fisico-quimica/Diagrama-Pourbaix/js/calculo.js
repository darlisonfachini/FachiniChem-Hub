// Contas do diagrama de Pourbaix. Não toca na página.
const Calculo = (() => {
  const R = 8.314462618; // J/(mol·K)
  const F = 96485.33212; // C/mol
  const TEMPERATURA = 298.15; // K, a dos dados
  const RT = R * TEMPERATURA;
  const RT_LN10 = RT * Math.LN10;
  const JOULES_POR_KJ = 1000;

  const ATIVIDADES = [1, 1e-2, 1e-4, 1e-6];
  // Diferença de energia, em J/mol, abaixo da qual o ponto conta como em cima da fronteira (cerca de 0,1 mV).
  const EMPATE = 10;
  // Lados menores que isto são sobras de arredondamento, não fronteiras.
  const LADO_MINIMO = 1e-6;

  const PROTON = { formula: "H⁺", metal: 0, oxigenio: 0, hidrogenio: 1, carga: 1 };
  const ELETRON = { formula: "e⁻", metal: 0, oxigenio: 0, hidrogenio: 0, carga: -1 };
  const MOLECULA_AGUA = { formula: "H₂O", metal: 0, oxigenio: 1, hidrogenio: 2, carga: 0 };

  // H₂O → ½ O₂ + 2 H⁺ + 2 e⁻, com os gases a 1 bar.
  const agua = {
    hidrogenio: { a: 0, b: RT_LN10 / F },
    oxigenio: { a: -Dados.AGUA * JOULES_POR_KJ / (2 * F), b: RT_LN10 / F }
  };

  function especiesDe(metal, familia) {
    return Dados.especies[metal].filter(item => !item.familia || item.familia === familia);
  }

  function limites(metal) {
    return { pH: [0, 14], E: Dados.metais[metal].E };
  }

  function dentro(valor, [menor, maior]) {
    return Number.isFinite(valor) && valor >= menor && valor <= maior;
  }

  // G por mol de metal é uma reta em pH e em E: G = fixo + porPH·pH + porE·E, em J/mol.
  function coeficientes(especie, atividade) {
    if (!(atividade > 0)) throw new Error("A atividade precisa ser maior que zero.");
    const { deltaG, metal, oxigenio, hidrogenio, carga, dissolvida } = especie;
    const protons = 2 * oxigenio - hidrogenio;
    const eletrons = protons + carga;
    const parteDaAtividade = dissolvida ? RT * Math.log(atividade) : 0;
    return {
      fixo: ((deltaG - oxigenio * Dados.AGUA) * JOULES_POR_KJ + parteDaAtividade) / metal,
      porPH: -protons * RT_LN10 / metal,
      porE: -eletrons * F / metal
    };
  }

  function energia(especie, pH, E, atividade) {
    const { fixo, porPH, porE } = coeficientes(especie, atividade);
    return fixo + porPH * pH + porE * E;
  }

  // Devolve a espécie de menor G e todas as que empatam com ela.
  function estavel(especies, pH, E, atividade) {
    const lista = especies
      .map(especie => ({ especie, G: energia(especie, pH, E, atividade) }))
      .sort((uma, outra) => uma.G - outra.G);
    const empatadas = lista.filter(item => item.G - lista[0].G < EMPATE).map(item => item.especie);
    return { especie: lista[0].especie, empatadas };
  }

  function classe(especie) {
    if (especie.dissolvida) return "corrosao";
    return especie.oxigenio === 0 ? "imunidade" : "passivacao";
  }

  function situacaoDaAgua(pH, E) {
    if (E > agua.oxigenio.a - agua.oxigenio.b * pH) return "oxida";
    if (E < agua.hidrogenio.a - agua.hidrogenio.b * pH) return "reduz";
    return "estavel";
  }

  // Linha em que as duas espécies têm o mesmo G: E = a − b·pH, ou um pH fixo se não há troca de elétrons.
  function fronteira(uma, outra, atividade) {
    const [primeira, segunda] = [uma, outra].map(especie => coeficientes(especie, atividade));
    const fixo = primeira.fixo - segunda.fixo;
    const porPH = primeira.porPH - segunda.porPH;
    const porE = primeira.porE - segunda.porE;
    // Um elétron por três metais já dá F/3: um valor abaixo de 1 é só arredondamento.
    if (Math.abs(porE) < 1) return { vertical: true, pH: -fixo / porPH };
    return { vertical: false, a: -fixo / porE, b: porPH / porE };
  }

  // Cada região é o retângulo do gráfico cortado por G(espécie) ≤ G(outra), para cada outra espécie.
  function regioes(especies, atividade, { pH, E }) {
    const retangulo = [
      { pH: pH[0], E: E[0] },
      { pH: pH[1], E: E[0] },
      { pH: pH[1], E: E[1] },
      { pH: pH[0], E: E[1] }
    ].map(ponto => ({ ...ponto, vizinha: null }));

    return especies
      .map(especie => {
        const vertices = especies
          .filter(outra => outra !== especie)
          .reduce((poligono, outra) => cortar(poligono, especie, outra, atividade), retangulo);
        return { especie, vertices };
      })
      .filter(regiao => regiao.vertices.length >= 3);
  }

  // Em cada vértice, "vizinha" é a espécie do outro lado da aresta que começa nele (null na borda do gráfico).
  function cortar(vertices, especie, outra, atividade) {
    const sobra = vertices.map(({ pH, E }) => energia(especie, pH, E, atividade) - energia(outra, pH, E, atividade));
    const resultado = [];
    vertices.forEach((atual, i) => {
      const j = (i + 1) % vertices.length;
      const seguinte = vertices[j];
      const atualDentro = sobra[i] <= 0;
      const seguinteDentro = sobra[j] <= 0;
      if (atualDentro) resultado.push(atual);
      if (atualDentro === seguinteDentro) return;
      const fracao = sobra[i] / (sobra[i] - sobra[j]);
      resultado.push({
        pH: atual.pH + fracao * (seguinte.pH - atual.pH),
        E: atual.E + fracao * (seguinte.E - atual.E),
        // Ao sair, a próxima aresta corre sobre o corte; ao entrar, ela continua a aresta antiga.
        vizinha: atualDentro ? outra : atual.vizinha
      });
    });
    return resultado;
  }

  // As fronteiras que aparecem no gráfico, uma vez cada, com o trecho visível.
  function fronteirasVisiveis(listaDeRegioes, atividade) {
    const vistas = [];
    for (const { especie, vertices } of listaDeRegioes) {
      vertices.forEach((inicio, i) => {
        const fim = vertices[(i + 1) % vertices.length];
        const outra = inicio.vizinha;
        const tamanho = Math.hypot(fim.pH - inicio.pH, fim.E - inicio.E);
        if (!outra || tamanho < LADO_MINIMO) return;
        if (vistas.some(item => item.uma === outra && item.outra === especie)) return;
        const [esquerda, direita] = [inicio, fim].sort((x, y) => x.pH - y.pH || x.E - y.E);
        vistas.push({ uma: especie, outra, linha: fronteira(especie, outra, atividade), inicio: esquerda, fim: direita });
      });
    }
    return vistas;
  }

  const mdc = (x, y) => y === 0 ? x : mdc(y, x % y);

  // Com troca de elétrons, a reação sai como redução. Sem ela, sai no sentido em que o pH aumenta.
  function reacao(uma, outra) {
    const metais = uma.metal * outra.metal / mdc(uma.metal, outra.metal);
    const contar = (especie, chave) => especie[chave] * metais / especie.metal;
    const oxidacao = especie => contar(especie, "carga") + 2 * contar(especie, "oxigenio") - contar(especie, "hidrogenio");
    const protonsNaFormacao = especie => 2 * contar(especie, "oxigenio") - contar(especie, "hidrogenio");
    const eletrons = oxidacao(uma) - oxidacao(outra);
    const umaPrimeiro = eletrons === 0 ? protonsNaFormacao(uma) < protonsNaFormacao(outra) : eletrons > 0;
    const [antes, depois] = umaPrimeiro ? [uma, outra] : [outra, uma];

    const lados = { reagentes: [], produtos: [] };
    // Quantidade negativa quer dizer que a espécie está do outro lado da seta.
    const juntar = (especie, quantidade) => {
      if (quantidade === 0) return;
      lados[quantidade > 0 ? "reagentes" : "produtos"].push({ quantidade: Math.abs(quantidade), especie });
    };
    juntar(antes, metais / antes.metal);
    juntar(depois, -metais / depois.metal);
    juntar(PROTON, protonsNaFormacao(antes) - protonsNaFormacao(depois));
    juntar(ELETRON, Math.abs(eletrons));
    juntar(MOLECULA_AGUA, contar(depois, "oxigenio") - contar(antes, "oxigenio"));
    return lados;
  }

  function textoReacao({ reagentes, produtos }) {
    const lado = itens => itens
      .map(({ quantidade, especie }) => (quantidade === 1 ? "" : `${quantidade} `) + especie.formula)
      .join(" + ");
    return `${lado(reagentes)} ⇌ ${lado(produtos)}`;
  }

  return {
    ATIVIDADES, agua, especiesDe, limites, dentro, energia, estavel, classe, situacaoDaAgua,
    fronteira, regioes, fronteirasVisiveis, reacao, textoReacao
  };
})();

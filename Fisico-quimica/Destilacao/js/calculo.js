// Contas do equilíbrio líquido-vapor e da coluna. Não toca na página.
// x e y são frações molares do componente 1 no líquido e no vapor; t em °C; pressão em kPa.
const Calculo = (() => {
  const ZERO_CELSIUS = 273.15;
  const PRESSAO = { minima: 50, maxima: 200, ajuste: 101.325 };
  const MAXIMO_DE_ESTAGIOS = 100;
  // Perto dos componentes puros, y − x vai a zero sem haver azeótropo.
  const BORDA = 0.002;
  const PASSOS_DA_VARREDURA = 500;
  const R_GAS = 8.314462618; // J/(mol·K)
  const JOULES_POR_CALORIA = 4.184;
  const KPA_POR = { kPa: 1, bar: 100, mmHg: 101.325 / 760, atm: 101.325 };
  // Os líquidos do usuário precisam ferver, a 1 atm, dentro destes limites (°C).
  const EBULICAO_ACEITA = { minima: -20, maxima: 300 };
  // Quanto a entalpia de vaporização pode ser levada para longe da ebulição (°C).
  const ALCANCE_DA_ENTALPIA = 40;

  // Raiz de uma função que troca de sinal entre os limites. Não falha, só é mais lenta que outros métodos.
  function bissecao(funcao, menor, maior) {
    const sinal = Math.sign(funcao(menor));
    for (let i = 0; i < 60; i++) {
      const meio = (menor + maior) / 2;
      if (Math.sign(funcao(meio)) === sinal) menor = meio;
      else maior = meio;
    }
    return (menor + maior) / 2;
  }

  // Falsa posição com a correção de Illinois: guarda a troca de sinal, como a bisseção, e chega em poucas voltas.
  // Serve ao ponto de bolha, que é refeito milhares de vezes e em que a função é quase uma reta.
  function raizRapida(funcao, menor, maior) {
    let [naMenor, naMaior] = [funcao(menor), funcao(maior)];
    let anterior = Infinity;
    let ultimoLado = 0;
    for (let i = 0; i < 100; i++) {
      const tentativa = (menor * naMaior - maior * naMenor) / (naMaior - naMenor);
      const valor = funcao(tentativa);
      if (valor === 0 || Math.abs(tentativa - anterior) < 1e-11) return tentativa;
      const lado = Math.sign(valor) === Math.sign(naMenor) ? -1 : 1;
      if (lado < 0) {
        [menor, naMenor] = [tentativa, valor];
        if (ultimoLado === lado) naMaior /= 2;
      } else {
        [maior, naMaior] = [tentativa, valor];
        if (ultimoLado === lado) naMenor /= 2;
      }
      ultimoLado = lado;
      anterior = tentativa;
    }
    return bissecao(funcao, menor, maior);
  }

  // --- Equilíbrio ---

  const pressaoDeVapor = ({ A, B, C }, t) => 10 ** (A - B / (t + C));
  const ebulicao = ({ A, B, C }, pressao) => B / (A - Math.log10(pressao)) - C;

  // "meus" traz o que o usuário informou: meus.liquidos, por nome, e meus.par, que passa na frente do da lista.
  function montar(nomeDoPar, pressao, modelo, meus = {}) {
    const [um, dois] = nomeDoPar.split("/");
    const liquido = nome => (meus.liquidos && meus.liquidos[nome]) || Dados.componentes[nome];
    const sistema = { um: liquido(um), dois: liquido(dois), pressao, modelo };
    const par = meus.par || parDaLista(um, dois);
    return { ...sistema, par: par && par.azeotropo && !par.laar ? { ...par, laar: vanLaar(sistema, par.azeotropo) } : par };
  }

  // O par vale nas duas ordens: ao inverter, o que é do componente 1 passa a ser do 2.
  function parDaLista(um, dois) {
    const direto = Dados.pares.find(item => item.um === um && item.dois === dois);
    if (direto) return direto;
    const trocado = Dados.pares.find(item => item.um === dois && item.dois === um);
    return trocado ? inverter(trocado) : null;
  }

  function inverter(par) {
    const virar = ponto => ponto && ponto.massa !== undefined ? { ...ponto, massa: 100 - ponto.massa } : ponto;
    return { ...par, um: par.dois, dois: par.um, b12: par.b21, b21: par.b12, literatura: virar(par.literatura), azeotropo: virar(par.azeotropo) };
  }

  // "campo" diz à página ao lado de qual campo o erro aparece.
  const erroDePressao = texto => Object.assign(new Error(texto), { campo: "pressao" });

  function criarSistema(nomeDoPar, pressao, modelo, meus) {
    if (!(pressao >= PRESSAO.minima && pressao <= PRESSAO.maxima)) {
      throw erroDePressao("Use uma pressão de 50 a 200 kPa.");
    }
    const sistema = montar(nomeDoPar, pressao, modelo, meus);
    if (modelo !== "ideal" && !sistema.par) throw new Error("Faltam os dados deste par.");
    if (!temBolha(sistema)) throw new Error("Com estes parâmetros, o modelo não dá uma temperatura de ebulição. Confira os valores e as unidades.");
    if (!dentroDaFaixa(sistema)) {
      const faixa = faixaDePressao(nomeDoPar, modelo, meus);
      if (!faixa) throw new Error("Este par não pode ser calculado entre 50 e 200 kPa: a mistura ferve fora das temperaturas em que a pressão de vapor dos dois líquidos é conhecida.");
      const [menor, maior] = [Math.ceil(faixa[0]), Math.floor(faixa[1])];
      throw erroDePressao(pressao > faixa[1]
        ? `Para este par, use até ${maior} kPa. Acima disso, a temperatura sai da faixa em que a pressão de vapor foi ajustada.`
        : `Para este par, use ${menor} kPa ou mais. Abaixo disso, a temperatura sai da faixa em que a pressão de vapor foi ajustada.`);
    }
    if (azeotropos(sistema).length > 1) throw new Error("Com estes dados, o modelo prevê mais de um azeótropo, e esta ferramenta só calcula pares com um.");
    return sistema;
  }

  // As duas equações de Antoine precisam valer em toda a curva, e não só no ponto escolhido.
  function dentroDaFaixa(sistema) {
    const minima = Math.max(sistema.um.minima, sistema.dois.minima);
    const maxima = Math.min(sistema.um.maxima, sistema.dois.maxima);
    for (let i = 0; i <= 50; i++) {
      const { t } = bolha(sistema, i / 50);
      if (t < minima || t > maxima) return false;
    }
    return true;
  }

  // Menor e maior pressão, em kPa, em que o par cabe na faixa de Antoine; null se não couber em nenhuma.
  function faixaDePressao(nomeDoPar, modelo, meus) {
    const cabe = pressao => dentroDaFaixa(montar(nomeDoPar, pressao, modelo, meus));
    const { minima, maxima } = PRESSAO;
    const tentativas = Array.from({ length: 31 }, (_, i) => minima + (maxima - minima) * i / 30);
    const servem = tentativas.filter(cabe);
    if (!servem.length) return null;
    const [primeira, ultima] = [servem[0], servem[servem.length - 1]];
    const passo = (maxima - minima) / 30;
    return [
      primeira === minima ? minima : bissecao(pressao => cabe(pressao) ? 1 : -1, primeira - passo, primeira),
      ultima === maxima ? maxima : bissecao(pressao => cabe(pressao) ? 1 : -1, ultima, ultima + passo)
    ];
  }

  function pressaoMaxima(nomeDoPar, modelo, meus) {
    const faixa = faixaDePressao(nomeDoPar, modelo, meus);
    return faixa && faixa[1];
  }

  // --- Dados do usuário ---

  // Antoine em qualquer das escritas comuns, passada para log10(P/kPa) e °C.
  function liquidoPorAntoine({ nome, massaMolar, A, B, C, minima, maxima, logaritmo, pressao, temperatura }) {
    const porLn = logaritmo === "ln" ? Math.LN10 : 1;
    const desvio = temperatura === "K" ? ZERO_CELSIUS : 0;
    return conferirLiquido({
      nome, massaMolar, A: A / porLn + Math.log10(KPA_POR[pressao]), B: B / porLn, C: C + desvio,
      minima: minima - desvio, maxima: maxima - desvio
    });
  }

  // Clausius-Clapeyron com entalpia constante, que tem a mesma forma de Antoine. Entalpia em kJ/mol.
  function liquidoPorEntalpia({ nome, massaMolar, fervura, entalpia }) {
    const B = 1000 * entalpia / (R_GAS * Math.LN10);
    return conferirLiquido({
      nome, massaMolar, A: Math.log10(PRESSAO.ajuste) + B / (fervura + ZERO_CELSIUS), B, C: ZERO_CELSIUS,
      minima: fervura - ALCANCE_DA_ENTALPIA, maxima: fervura + ALCANCE_DA_ENTALPIA, aproximado: true
    });
  }

  function conferirLiquido(liquido) {
    if (!(liquido.maxima > liquido.minima)) throw new Error("A temperatura máxima precisa ser maior que a mínima.");
    const fervura = ebulicao(liquido, PRESSAO.ajuste);
    const { minima, maxima } = EBULICAO_ACEITA;
    if (!(liquido.B > 0 && liquido.minima + liquido.C > 0 && fervura >= minima && fervura <= maxima)) {
      throw new Error("Com estes valores, o líquido não ferve entre −20 e 300 °C a 1 atm. Confira A, B, C e as unidades.");
    }
    return { ...liquido, fervura };
  }

  // Parâmetros NRTL do usuário: g12 − g22 e g21 − g11, em K (já divididos por R), J/mol ou cal/mol.
  function parPorNrtl({ b12, b21, alfa, unidade }) {
    const divisor = { K: 1, "J/mol": R_GAS, "cal/mol": R_GAS / JOULES_POR_CALORIA }[unidade];
    return { b12: b12 / divisor, b21: b21 / divisor, alfa };
  }

  // Do azeótropo medido saem os dois coeficientes de atividade daquele ponto e, deles, as constantes de van Laar.
  // As constantes não mudam com a temperatura.
  function vanLaar({ um, dois }, { temperatura, massa, fracao, pressao }) {
    const mols = [massa / um.massaMolar, (100 - massa) / dois.massaMolar];
    const x = fracao === undefined ? mols[0] / (mols[0] + mols[1]) : fracao;
    const [ln1, ln2] = [um, dois].map(liquido => Math.log(pressao / pressaoDeVapor(liquido, temperatura)));
    if (!(ln1 * ln2 > 0)) {
      const [menor, maior] = [um, dois].map(liquido => ebulicao(liquido, pressao)).sort((a, b) => a - b);
      const graus = valor => Numeros.formatar(valor, valor >= 100 ? 5 : 4);
      throw new Error(`Um azeótropo ferve abaixo ou acima dos dois líquidos puros, que a esta pressão fervem a ${graus(menor)} e ${graus(maior)} °C. Confira a temperatura e a pressão.`);
    }
    return { A: ln1 * (1 + (1 - x) * ln2 / (x * ln1)) ** 2, B: ln2 * (1 + x * ln1 / ((1 - x) * ln2)) ** 2 };
  }

  // Van Laar, se o par veio de um azeótropo; senão, NRTL. No modelo ideal, os dois coeficientes valem 1.
  function atividades({ par, modelo }, x, t) {
    if (modelo === "ideal") return [1, 1];
    if (par.laar) {
      const { A, B } = par.laar;
      const soma = A * x + B * (1 - x);
      return [Math.exp(A * (B * (1 - x) / soma) ** 2), Math.exp(B * (A * x / soma) ** 2)];
    }
    const temperatura = t + ZERO_CELSIUS;
    const tau12 = par.b12 / temperatura;
    const tau21 = par.b21 / temperatura;
    const G12 = Math.exp(-par.alfa * tau12);
    const G21 = Math.exp(-par.alfa * tau21);
    const x2 = 1 - x;
    const soma1 = x + x2 * G21;
    const soma2 = x2 + x * G12;
    const ln1 = x2 ** 2 * (tau21 * (G21 / soma1) ** 2 + tau12 * G12 / soma2 ** 2);
    const ln2 = x ** 2 * (tau12 * (G12 / soma2) ** 2 + tau21 * G21 / soma1 ** 2);
    return [Math.exp(ln1), Math.exp(ln2)];
  }

  function pressoesParciais(sistema, x, t) {
    const [gama1, gama2] = atividades(sistema, x, t);
    return [x * gama1 * pressaoDeVapor(sistema.um, t), (1 - x) * gama2 * pressaoDeVapor(sistema.dois, t)];
  }

  // Abaixo de −C, a equação de Antoine perde o sentido; a busca começa um pouco acima.
  const limitesDaBusca = ({ um, dois }) => [Math.max(-60, 10 - Math.min(um.C, dois.C)), 350];

  const sobraDePressao = (sistema, x) => t => {
    const [p1, p2] = pressoesParciais(sistema, x, t);
    return Math.log((p1 + p2) / sistema.pressao);
  };

  function temBolha(sistema) {
    const [menor, maior] = limitesDaBusca(sistema);
    for (let i = 0; i <= 50; i++) {
      const sobra = sobraDePressao(sistema, i / 50);
      if (!(sobra(menor) < 0 && sobra(maior) > 0 && Number.isFinite(sobra(menor) - sobra(maior)))) return false;
    }
    return true;
  }

  function bolha(sistema, x) {
    const t = raizRapida(sobraDePressao(sistema, x), ...limitesDaBusca(sistema));
    const [p1, p2] = pressoesParciais(sistema, x, t);
    return { x, t, y: p1 / (p1 + p2) };
  }

  const azeotropo = sistema => azeotropos(sistema)[0] || null;

  function azeotropos(sistema) {
    const diferenca = x => bolha(sistema, x).y - x;
    const passos = 100;
    const achados = [];
    const ponto = i => BORDA + (1 - 2 * BORDA) * i / passos;
    for (let i = 0; i < passos; i++) {
      const [inicio, fim] = [ponto(i), ponto(i + 1)];
      if (Math.sign(diferenca(inicio)) === Math.sign(diferenca(fim))) continue;
      const x = bissecao(diferenca, inicio, fim);
      const { t } = bolha(sistema, x);
      const massa1 = x * sistema.um.massaMolar;
      const massa2 = (1 - x) * sistema.dois.massaMolar;
      const tipo = t < Math.min(ebulicao(sistema.um, sistema.pressao), ebulicao(sistema.dois, sistema.pressao)) ? "minimo" : "maximo";
      achados.push({ x, t, massa: massa1 / (massa1 + massa2), tipo });
    }
    return achados;
  }

  function curva(sistema, passos = 100) {
    return Array.from({ length: passos + 1 }, (_, i) => bolha(sistema, i / passos));
  }

  // Em uma só fase líquida, y sempre cresce com x. Onde o modelo faz y cair, ele prevê duas fases líquidas,
  // que esta ferramenta não calcula. Devolve o trecho em que um mesmo y serve a mais de um x, ou null.
  function duasFasesLiquidas(sistema) {
    const pontos = curva(sistema, 400);
    const comeco = pontos.findIndex((ponto, i) => i > 0 && ponto.y < pontos[i - 1].y);
    if (comeco < 0) return null;
    const pico = pontos[comeco - 1];
    const vale = pontos.slice(comeco).reduce((menor, ponto) => ponto.y < menor.y ? ponto : menor);
    const { y } = curvaDe(sistema);
    return {
      yMenor: vale.y,
      inicio: bissecao(x => y(x) - vale.y, 0, pico.x),
      fim: bissecao(x => y(x) - pico.y, vale.x, 1)
    };
  }

  // De um lado do azeótropo, x, y e t mudam sempre no mesmo sentido. Por isso a busca fica presa no lado de z.
  function ladoDe(sistema, z) {
    const especial = azeotropo(sistema);
    if (!especial) return [0, 1];
    return z <= especial.x ? [0, especial.x] : [especial.x, 1];
  }

  // Líquido em equilíbrio com um vapor de composição z.
  function orvalho(sistema, z) {
    return bolha(sistema, bissecao(x => bolha(sistema, x).y - z, ...ladoDe(sistema, z)));
  }

  // Mistura de composição global z, na temperatura t. A fração de vapor vem da regra da alavanca.
  function separar(sistema, z, t) {
    if (t <= bolha(sistema, z).t) return { fase: "liquido" };
    if (t >= orvalho(sistema, z).t) return { fase: "vapor" };
    const { x, y } = bolha(sistema, bissecao(tentativa => bolha(sistema, tentativa).t - t, ...ladoDe(sistema, z)));
    const trecho = duasFasesLiquidas(sistema);
    if (trecho && x >= trecho.inicio && x <= trecho.fim) return { fase: "indefinida" };
    return { fase: "duas", x, y, vapor: (z - x) / (y - x) };
  }

  // --- Coluna: McCabe-Thiele ---
  // "curva" tem y(x) e a inversa x(y), para o método servir também a uma volatilidade constante.

  function curvaDe(sistema) {
    const y = x => bolha(sistema, x).y;
    return { y, x: valor => bissecao(x => y(x) - valor, 0, 1) };
  }

  // A reta q, escrita sem divisão, vale também para q = 1: (1 − q)·y + q·x = zF.
  function cruzamentoComCurva(curvaXY, { zF, q }) {
    const x = bissecao(tentativa => (1 - q) * curvaXY.y(tentativa) + q * tentativa - zF, 0, 1);
    return { x, y: curvaXY.y(x) };
  }

  const refluxoDaInclinacao = inclinacao => inclinacao / (1 - inclinacao);

  function refluxoNoCruzamento(curvaXY, dados) {
    const { x, y } = cruzamentoComCurva(curvaXY, dados);
    return refluxoDaInclinacao((dados.xD - y) / (dados.xD - x));
  }

  // As retas de operação têm de ficar abaixo da curva inteira, e não só no cruzamento com a reta q.
  function refluxoMinimo(curvaXY, dados) {
    const { zF, xD, xB, q } = dados;
    const cruzamento = cruzamentoComCurva(curvaXY, { zF, q });
    const varrer = (inicio, fim) => Array.from({ length: PASSOS_DA_VARREDURA }, (_, i) => {
      const x = inicio + (fim - inicio) * i / PASSOS_DA_VARREDURA;
      return { x, y: curvaXY.y(x) };
    });
    const inclinacoes = varrer(cruzamento.x, xD).map(({ x, y }) => (xD - y) / (xD - x));
    const minimo = refluxoDaInclinacao(Math.max(...inclinacoes));

    const abaixo = varrer(xB, zF);
    const esgotamentoCabe = R => {
      const { operacao, encontro } = retas({ ...dados, R });
      return abaixo.every(({ x, y }) => x >= encontro.x || operacao(x) <= y + 1e-9);
    };
    if (esgotamentoCabe(minimo * (1 + 1e-6))) return minimo;
    let maior = Math.max(1, 2 * minimo);
    while (!esgotamentoCabe(maior)) maior *= 2;
    return bissecao(R => esgotamentoCabe(R) ? 1 : -1, minimo, maior);
  }

  function retas({ zF, xD, xB, q, R }) {
    const total = R === Infinity;
    const inclinacao = total ? 1 : R / (R + 1);
    const corte = total ? 0 : xD / (R + 1);
    const x = (zF - (1 - q) * corte) / (q + (1 - q) * inclinacao);
    const encontro = { x, y: inclinacao * x + corte };
    const esgotamento = (encontro.y - xB) / (encontro.x - xB);
    const operacao = valor => valor >= encontro.x ? inclinacao * valor + corte : xB + esgotamento * (valor - xB);
    return { encontro, operacao };
  }

  function degraus(curvaXY, dados) {
    const { xD, xB } = dados;
    const { encontro, operacao } = retas(dados);
    const pontos = [{ x: xD, y: xD }];
    let alimentacao = null;
    let anterior = xD;
    let y = xD;
    for (let estagios = 1; estagios <= MAXIMO_DE_ESTAGIOS; estagios++) {
      const x = curvaXY.x(y);
      pontos.push({ x, y });
      if (alimentacao === null && x <= encontro.x) alimentacao = estagios;
      if (x <= xB) {
        pontos.push({ x, y: x });
        return { estagios, comFracao: estagios - 1 + (anterior - xB) / (anterior - x), alimentacao, pontos, encontro };
      }
      y = operacao(x);
      pontos.push({ x, y });
      anterior = x;
    }
    throw new Error("A separação passou de 100 estágios, e a conta parou. O refluxo está perto demais do mínimo, ou as composições pedidas estão perto demais do azeótropo ou de um componente puro.");
  }

  // Aceita R ou "multiplo", que é quantas vezes o refluxo mínimo.
  function coluna(sistema, dados) {
    conferirSeparacao(sistema, dados);
    const curvaXY = curvaDe(sistema);
    // Se o vapor da alimentação já é mais rico que o destilado, a conta dá um mínimo negativo: não é preciso refluxo.
    const minimo = Math.max(0, refluxoMinimo(curvaXY, dados));
    if (minimo === 0 && dados.multiplo !== undefined) {
      throw new Error("Este destilado sai até sem refluxo, porque o vapor da alimentação já é mais rico do que ele. Peça um destilado mais puro, ou informe a razão de refluxo, R.");
    }
    const R = dados.multiplo === undefined ? dados.R : dados.multiplo * minimo;
    if (!(R > minimo)) {
      throw new Error(`O refluxo precisa ser maior que o mínimo, que aqui é ${Numeros.formatar(minimo)}. No mínimo ou abaixo dele, nenhuma coluna faz esta separação.`);
    }
    const total = degraus(curvaXY, { ...dados, R: Infinity }).estagios;
    return { minimo, R, total, ...degraus(curvaXY, { ...dados, R }) };
  }

  function conferirSeparacao(sistema, { zF, xD, xB }) {
    if (!(xB > 0 && xB < zF && zF < xD && xD < 1)) {
      throw new Error("As composições precisam ficar entre 0 e 1 e crescer nesta ordem: fundo, alimentação, destilado.");
    }
    const { nome } = sistema.um;
    if (sistema.modelo === "ideal" && sistema.par && azeotropo({ ...sistema, modelo: "nrtl" })) {
      throw new Error("Este par tem azeótropo, e o modelo ideal não o enxerga: a coluna calculada seria impossível. Use o modelo real.");
    }
    const especial = azeotropo(sistema);
    if (especial && especial.x >= xB && especial.x <= xD) {
      throw new Error(`Nenhuma coluna simples atravessa o azeótropo, que aqui está em x = ${Numeros.formatar(especial.x)}. Deixe o fundo, a alimentação e o destilado do mesmo lado dele.`);
    }
    const trecho = duasFasesLiquidas(sistema);
    if (trecho && xD >= trecho.yMenor) {
      throw new Error(`Com este destilado, a coluna entra no trecho em que o modelo fica ambíguo, por prever duas fases líquidas. Use um destilado abaixo de ${Numeros.formatar(trecho.yMenor)}.`);
    }
    if (bolha(sistema, zF).y < zF) {
      throw new Error(`${especial ? "Deste lado do azeótropo, o" : "O"} líquido 1 (${nome}) é o menos volátil e sairia pelo fundo. Troque a ordem com o botão “Inverter”: a coluna precisa que o líquido 1 saia no destilado.`);
    }
  }

  return {
    PRESSAO, ebulicao, criarSistema, faixaDePressao, pressaoMaxima, parDaLista, dentroDaFaixa, montar,
    liquidoPorAntoine, liquidoPorEntalpia, parPorNrtl, vanLaar, atividades, bolha, orvalho, azeotropo, curva, separar, duasFasesLiquidas,
    curvaDe, cruzamentoComCurva, refluxoNoCruzamento, refluxoMinimo, retas, degraus, coluna
  };
})();

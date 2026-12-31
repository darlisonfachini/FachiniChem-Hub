// Contas da voltametria cíclica de O + e⁻ ⇌ R. Não toca na página.
// Dentro da conta, a corrente de redução é positiva, θ = F(E − E°′)/RT e χ é a corrente sem unidade.
const Calculo = (() => {
  const R = 8.314462618; // J/(mol·K)
  const F = 96485.33212; // C/mol
  const ZERO_CELSIUS = 273.15;
  const GAMA_CINCO_MEIOS = 1.329340388;
  const PICO_REVERSIVEL = 0.4463; // χ do pico de ida no sistema reversível
  const LIMITES = { reversivel: 7, irreversivel: 0.1 }; // em ψ
  const PASSOS = { minimo: 2000, maximo: 8000, volts: 0.0007 };
  const MOLAR_PARA_CM3 = 1e-6; // 1 mmol/L em mol/cm³

  const efeDe = temperatura => F / (R * (temperatura + ZERO_CELSIUS));

  // A conta cresce com o quadrado dos passos: só uma janela larga usa mais de 2000. O número precisa ser par.
  function passosPara(janela) {
    const pedidos = 2 * Math.round(janela / PASSOS.volts);
    return Math.min(PASSOS.maximo, Math.max(PASSOS.minimo, pedidos));
  }

  // Resolve a semi-integral passo a passo, com χ linear dentro de cada passo. psi = Infinity é o caso reversível.
  function varrer({ psi, alfa, inicial, inversao, passos }) {
    const passo = 2 * (inicial - inversao) / passos;
    const c = Math.sqrt(passo) / GAMA_CINCO_MEIOS;
    const pesos = new Float64Array(passos + 1);
    for (let j = 1; j <= passos; j++) pesos[j] = (j + 1) ** 1.5 - 2 * j ** 1.5 + (j - 1) ** 1.5;
    const teta = new Float64Array(passos + 1);
    const chi = new Float64Array(passos + 1);
    teta[0] = inicial;
    for (let n = 1; n <= passos; n++) {
      teta[n] = n <= passos / 2 ? inicial - n * passo : inversao + (n - passos / 2) * passo;
      let historia = 0;
      for (let j = 1; j < n; j++) historia += pesos[j] * chi[n - j];
      chi[n] = psi === Infinity
        ? 1 / (1 + Math.exp(teta[n])) / c - historia
        : comCinetica(psi, alfa, teta[n], c, historia);
    }
    return { teta, chi };
  }

  // χ = [a − (a + b)·c·h] / [1 + (a + b)·c]. Tudo é dividido pelo maior termo, em logaritmo,
  // porque longe de E°′ as exponenciais a e b passam do maior número que o computador guarda.
  function comCinetica(psi, alfa, teta, c, historia) {
    const comum = Math.log(psi * Math.sqrt(Math.PI));
    const lnA = comum - alfa * teta;
    const lnB = comum + (1 - alfa) * teta;
    const maior = Math.max(lnA, lnB, 0);
    const a = Math.exp(lnA - maior);
    const soma = a + Math.exp(lnB - maior);
    return (a - soma * c * historia) / (Math.exp(-maior) + soma * c);
  }

  function picos({ teta, chi }) {
    const meio = (chi.length - 1) / 2;
    const catodico = pico(teta, chi, 0, meio, 1);
    const anodico = pico(teta, chi, meio, chi.length - 1, -1);
    if (catodico) catodico.tetaMetade = metadeDoPico(teta, chi, catodico);
    const resultado = { catodico, anodico, razaoDoZero: null, razaoNicholson: null };
    if (catodico && anodico) {
      resultado.razaoDoZero = Math.abs(anodico.chi / catodico.chi);
      resultado.razaoNicholson = resultado.razaoDoZero + 0.485 * Math.abs(chi[meio] / catodico.chi) + 0.086;
    }
    return resultado;
  }

  // Topo da curva no trecho, refinado por uma parábola em três pontos. Um máximo na ponta do trecho não é pico.
  function pico(teta, chi, inicio, fim, sinal) {
    let topo = inicio;
    for (let i = inicio; i <= fim; i++) if (sinal * chi[i] > sinal * chi[topo]) topo = i;
    if (topo <= inicio + 1 || topo >= fim - 1 || sinal * chi[topo] <= 0) return null;
    const [antes, centro, depois] = [chi[topo - 1], chi[topo], chi[topo + 1]];
    const desvio = (antes - depois) / (2 * (antes - 2 * centro + depois));
    return {
      indice: topo,
      teta: teta[topo] + desvio * (teta[topo + 1] - teta[topo]),
      chi: centro - (antes - depois) * desvio / 4
    };
  }

  // Potencial em que a ida chega à metade da corrente de pico; null se a varredura já começou acima dela.
  function metadeDoPico(teta, chi, { indice, chi: altura }) {
    let i = indice;
    while (i > 1 && chi[i] > altura / 2) i--;
    if (chi[i] > altura / 2) return null;
    const parte = (altura / 2 - chi[i]) / (chi[i + 1] - chi[i]);
    return teta[i] + parte * (teta[i + 1] - teta[i]);
  }

  function classificar(psi) {
    if (psi >= LIMITES.reversivel) return "reversivel";
    return psi <= LIMITES.irreversivel ? "irreversivel" : "quase";
  }

  // Amperes por unidade de χ. Área em cm², D em cm²/s, concentração em mmol/L.
  function escalaDeCorrente({ area, concentracao, difusao, velocidade, temperatura }) {
    return F * area * concentracao * MOLAR_PARA_CM3 * Math.sqrt(difusao * efeDe(temperatura) * velocidade);
  }

  const correnteReversivel = dados => PICO_REVERSIVEL * escalaDeCorrente(dados);

  // Recebe os campos da tela e devolve potenciais em V, correntes em A (redução positiva) e tempo em s.
  function simular(dados) {
    const { formal, inicial, inversao, velocidade, k0, alfa, difusao, temperatura } = dados;
    if (!(inicial > formal)) throw new Error("O potencial inicial precisa ficar acima de E°′: a varredura começa com só O na solução e desce até reduzi-lo.");
    if (!(inversao < formal)) throw new Error("O potencial de inversão precisa ficar abaixo de E°′: antes disso, quase não há redução.");
    const f = efeDe(temperatura);
    const psi = k0 / Math.sqrt(Math.PI * difusao * f * velocidade);
    const passos = passosPara(inicial - inversao);
    const varredura = varrer({ psi, alfa, inicial: f * (inicial - formal), inversao: f * (inversao - formal), passos });
    const escala = escalaDeCorrente(dados);
    const emVolts = teta => formal + teta / f;
    const achados = picos(varredura);
    for (const achado of [achados.catodico, achados.anodico]) {
      if (!achado) continue;
      achado.potencial = emVolts(achado.teta);
      achado.corrente = achado.chi * escala;
    }
    const { catodico } = achados;
    if (catodico) catodico.larguraMetade = catodico.tetaMetade === null ? null : (catodico.tetaMetade - catodico.teta) / f;
    return {
      psi,
      classe: classificar(psi),
      potencial: varredura.teta.map(emVolts),
      corrente: varredura.chi.map(chi => chi * escala),
      passo: 2 * (inicial - inversao) / passos,
      picos: achados
    };
  }

  return { LIMITES, passosPara, varrer, picos, classificar, correnteReversivel, simular };
})();

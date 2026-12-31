const testes = [];
const teste = (nome, funcao) => testes.push({ nome, funcao });

function igual(valor, esperado) {
  const [v, e] = [JSON.stringify(valor), JSON.stringify(esperado)];
  if (v !== e) throw new Error(`esperado ${e}, veio ${v}`);
}
function perto(valor, esperado, tolerancia) {
  if (!(Math.abs(valor - esperado) <= tolerancia)) throw new Error(`esperado ${esperado}, veio ${valor}`);
}

teste("lê as escritas comuns", () =>
  igual(["0,1", " 0.1 ", "1,5e-3", "−2", "2 x 10^3"].map(Numeros.ler), [0.1, 0.1, 0.0015, -2, 2000]));
teste("recusa vazio, texto e separador duplo", () =>
  igual(["", "abc", "1.234,5", "1,2,3", "5 g"].map(Numeros.ler), [null, null, null, null, null]));
teste("mostra números em português", () =>
  igual([0, 24.789570, -0.5, 4e-8, 123456, 9.9999].map(n => Numeros.formatar(n)),
    ["0", "24,79", "−0,5000", "4,000 × 10⁻⁸", "1,235 × 10⁵", "10,00"]));

teste("lê LaTeX", () => igual([
  String.raw`1 \times 10^{-5}`, String.raw`$1{,}5\cdot10^{-3}$`, "10^{-5}", "-10^{2}", String.raw`\num{2.5e-4}`, String.raw`\frac{1}{2}`,
  String.raw`-\dfrac{3}{4}`, String.raw`\( 7{,}6 \, \times \, 10^{ - 6 } \)`, "1 × 10⁻⁵", "10⁻⁵", "2×10³", "10^-5", String.raw`0{,}0707`
].map(Numeros.ler), [1e-5, 1.5e-3, 1e-5, -100, 2.5e-4, 0.5, -0.75, 7.6e-6, 1e-5, 1e-5, 2000, 1e-5, 0.0707]));
teste("recusa LaTeX que não é número", () => igual([
  String.raw`\times 10^{-5}`, String.raw`1 \times 10^{}`, String.raw`\frac{1}{0}`, String.raw`\frac{1}{`, String.raw`\alpha`, "10^{x}", "1 × 10⁻", String.raw`1 \timesx 10^{2}`, "$$"
].map(Numeros.ler), Array(9).fill(null)));
teste("escreve sem notação e", () => igual([
  "1e-5", "2,50E3", String.raw`1{,}5 \times 10^{-3}`, "10^{-5}", "-10^{2}", "0.1", "-0,35", String.raw`\frac{1}{2}`, "abc", "1 × 10⁻⁵"
].map(Numeros.escrever), ["1 × 10⁻⁵", "2,50 × 10³", "1,5 × 10⁻³", "10⁻⁵", "−10²", "0,1", "−0,35", String.raw`\frac{1}{2}`, "abc", "1 × 10⁻⁵"]));
teste("escrever não muda o valor", () => {
  for (const texto of ["1e-5", "3,1416e+2", "−7.60e-6", "10^{12}", "1e0"]) igual(Numeros.ler(Numeros.escrever(texto)), Numeros.ler(texto));
});

// --- Cálculo. Valores de conferência feitos por outro programa. ---
const TOLERANCIA = { milivolts: 0.5, chi: 0.001 };
const F_SOBRE_RT = 96485.33212 / (8.314462618 * 298.15);
// Varredura adimensional a 298,15 K, com os potenciais em volts em torno de E°′.
const varrer = ({ psi, alfa = 0.5, inicial = 0.35, inversao = -0.35, passos }) =>
  Calculo.varrer({ psi, alfa, inicial: inicial * F_SOBRE_RT, inversao: inversao * F_SOBRE_RT, passos: passos || Calculo.passosPara(inicial - inversao) });
const emMilivolts = teta => 1000 * teta / F_SOBRE_RT;

const TABELA = [
  [Infinity, -28.5, 0.4463, 29.0, -0.3402, 57.5],
  [20, -29.2, 0.4448, 29.6, -0.3388, 58.8],
  [7, -30.5, 0.4420, 30.8, -0.3363, 61.3],
  [2, -35.4, 0.4323, 34.9, -0.3271, 70.3],
  [1, -41.9, 0.4208, 40.5, -0.3158, 82.4],
  [0.5, -53.9, 0.4036, 50.5, -0.2973, 104.4],
  [0.25, -73.9, 0.3833, 67.4, -0.2721, 141.3],
  [0.1, -112.8, 0.3626, 102.4, -0.2353, 215.2]
];
for (const [psi, epc, xpc, epa, xpa, separacao] of TABELA) {
  teste(`tabela, ψ = ${psi}, com os passos da tela`, () => {
    const { catodico, anodico } = Calculo.picos(varrer({ psi }));
    perto(emMilivolts(catodico.teta), epc, TOLERANCIA.milivolts);
    perto(catodico.chi, xpc, TOLERANCIA.chi);
    perto(emMilivolts(anodico.teta), epa, TOLERANCIA.milivolts);
    perto(anodico.chi, xpa, TOLERANCIA.chi);
    perto(emMilivolts(anodico.teta - catodico.teta), separacao, TOLERANCIA.milivolts);
  });
}
for (const [inversao, alfa, epc, xpc, metade] of [[-1.1, 0.5, -466.2, 0.3506, 95.4], [-1.5, 0.3, -755.1, 0.2715, 159.1]]) {
  teste(`irreversível, α = ${alfa}`, () => {
    const { catodico } = Calculo.picos(varrer({ psi: 1e-4, alfa, inicial: 0.1, inversao }));
    perto(emMilivolts(catodico.teta), epc, TOLERANCIA.milivolts);
    perto(catodico.chi, xpc, TOLERANCIA.chi);
    perto(emMilivolts(catodico.tetaMetade - catodico.teta), metade, TOLERANCIA.milivolts);
    perto(catodico.chi, 0.4958 * Math.sqrt(alfa), TOLERANCIA.chi);
    perto(emMilivolts(catodico.tetaMetade - catodico.teta), 47.7 / alfa, TOLERANCIA.milivolts);
  });
}
teste("reversível: |Ep − Ep/2| = 56,6 mV, e ΔEp muda com a inversão", () => {
  const { catodico } = Calculo.picos(varrer({ psi: Infinity }));
  perto(emMilivolts(catodico.tetaMetade - catodico.teta), 56.6, TOLERANCIA.milivolts);
  const curta = Calculo.picos(varrer({ psi: Infinity, inversao: -0.17 }));
  perto(emMilivolts(curta.anodico.teta - curta.catodico.teta), 58.5, TOLERANCIA.milivolts);
});
teste("razão entre os picos: 0,76 medida do zero e perto de 1 pela fórmula de Nicholson", () => {
  const larga = Calculo.picos(varrer({ psi: Infinity }));
  perto(larga.razaoDoZero, 0.762, 0.002);
  perto(larga.razaoNicholson, 1.016, 0.002);
  perto(Calculo.picos(varrer({ psi: Infinity, inversao: -0.17 })).razaoNicholson, 0.998, 0.002);
});
for (const psi of [Infinity, 1, 0.1]) teste(`dobrar os passos muda ΔEp em menos de 0,2 mV, ψ = ${psi}`, () => {
  const separacao = passos => {
    const { catodico, anodico } = Calculo.picos(varrer({ psi, passos }));
    return emMilivolts(anodico.teta - catodico.teta);
  };
  perto(separacao(2000), separacao(4000), 0.2);
});

// Segunda rota: diferenças finitas implícitas, com a grade crescendo ao se afastar do eletrodo.
// c é a concentração de O; a de R é 1 − c, porque os coeficientes de difusão são iguais.
function diferencasFinitas({ psi, alfa = 0.5, inicial = 0.35, inversao = -0.35, passos = 6000 }) {
  const [comeco, volta] = [inicial * F_SOBRE_RT, inversao * F_SOBRE_RT];
  const passo = 2 * (comeco - volta) / passos;
  const alcance = 6 * Math.sqrt(2 * (comeco - volta));
  const espacos = [0.01];
  for (let soma = 0.01; soma < alcance; soma += espacos.at(-1)) espacos.push(espacos.at(-1) * 1.04);
  const pontos = espacos.length; // o ponto seguinte ao último é a solução parada, com c = 1
  let antes = new Float64Array(pontos).fill(1);
  let agora = new Float64Array(pontos).fill(1);
  const teta = [comeco];
  const chi = [0];
  for (let n = 1; n <= passos; n++) {
    const t = n <= passos / 2 ? comeco - n * passo : volta + (n - passos / 2) * passo;
    const ida = psi * Math.sqrt(Math.PI) * Math.exp(-alfa * t);
    const retorno = psi * Math.sqrt(Math.PI) * Math.exp((1 - alfa) * t);
    // Derivada no tempo de segunda ordem; no primeiro passo, de primeira.
    const [peso, passado] = n === 1 ? [1 / passo, i => agora[i] / passo] : [1.5 / passo, i => (2 * agora[i] - 0.5 * antes[i]) / passo];
    const [acima, direita] = [new Float64Array(pontos), new Float64Array(pontos)];
    for (let i = 0; i < pontos; i++) {
      const largura = i === 0 ? espacos[0] / 2 : (espacos[i - 1] + espacos[i]) / 2;
      const fluxoDireita = 1 / espacos[i];
      const fluxoEsquerda = i === 0 ? 0 : 1 / espacos[i - 1];
      let diagonal = largura * peso + fluxoDireita + fluxoEsquerda;
      let valor = largura * passado(i);
      if (i === 0) {
        diagonal += ida + retorno;
        valor += retorno;
      }
      if (i === pontos - 1) valor += fluxoDireita;
      const divisor = diagonal - (i ? fluxoEsquerda * acima[i - 1] : 0);
      acima[i] = fluxoDireita / divisor;
      direita[i] = (valor + (i ? fluxoEsquerda * direita[i - 1] : 0)) / divisor;
    }
    const novo = new Float64Array(pontos);
    for (let i = pontos - 1; i >= 0; i--) novo[i] = direita[i] + (i < pontos - 1 ? acima[i] * novo[i + 1] : 0);
    [antes, agora] = [agora, novo];
    teta.push(t);
    chi.push(ida * novo[0] - retorno * (1 - novo[0]));
  }
  return { teta, chi };
}
for (const psi of [2, 0.5, 0.1]) teste(`as duas rotas concordam na curva inteira, ψ = ${psi}`, () => {
  const passos = 4000;
  const uma = varrer({ psi, passos });
  const outra = diferencasFinitas({ psi, passos });
  let maior = 0;
  for (let i = 10; i <= passos; i++) maior = Math.max(maior, Math.abs(uma.chi[i] - outra.chi[i]));
  perto(maior, 0, 0.002);
  const [a, b] = [Calculo.picos(uma), Calculo.picos(outra)];
  perto(emMilivolts(a.catodico.teta), emMilivolts(b.catodico.teta), TOLERANCIA.milivolts);
  perto(emMilivolts(a.anodico.teta), emMilivolts(b.anodico.teta), TOLERANCIA.milivolts);
});

// --- Unidades reais ---
const INICIAIS = { formal: 0, inicial: 0.35, inversao: -0.35, velocidade: 0.1, k0: 1, alfa: 0.5, difusao: 1e-5, concentracao: 1, area: 0.0707, temperatura: 25 };
const simular = mudancas => Calculo.simular({ ...INICIAIS, ...mudancas });
teste("valores iniciais: ipc perto de 18,99 µA e ψ perto de 90", () => {
  const { picos, psi } = simular({});
  perto(1e6 * picos.catodico.corrente, 18.99, 0.05);
  perto(psi, 90.4, 0.1);
  perto(1e6 * simular({ k0: 1e4 }).picos.catodico.corrente, 18.99, 0.01);
  perto(1e6 * Calculo.correnteReversivel(INICIAIS), 18.99, 0.01);
});
teste("ψ = 1 corresponde a k⁰ = 0,01106 cm/s", () => perto(simular({ k0: 0.01106 }).psi, 1, 0.001));
teste("ν e k⁰² multiplicados pelo mesmo fator não mudam χ", () => {
  const [uma, outra] = [simular({ k0: 0.01 }), simular({ k0: 0.1, velocidade: 10 })];
  perto(uma.psi, outra.psi, 1e-9);
  perto(10 * uma.picos.catodico.corrente, outra.picos.catodico.corrente, 1e-12);
});
teste("o dobro da concentração dobra a corrente e não muda os potenciais", () => {
  const [uma, outra] = [simular({ k0: 0.01 }), simular({ k0: 0.01, concentracao: 2 })];
  perto(outra.picos.catodico.corrente / uma.picos.catodico.corrente, 2, 1e-9);
  perto(outra.picos.catodico.potencial, uma.picos.catodico.potencial, 1e-12);
});
teste("mudar E°′ e a janela juntos só desloca a curva", () => {
  const [uma, outra] = [simular({ k0: 0.01 }), simular({ k0: 0.01, formal: 1, inicial: 1.35, inversao: 0.65 })];
  perto(outra.picos.anodico.potencial - uma.picos.anodico.potencial, 1, 1e-9);
});
teste("classifica pelos limites ψ = 7 e ψ = 0,1", () =>
  igual([Infinity, 7, 6.99, 0.11, 0.1, 1e-9].map(Calculo.classificar), ["reversivel", "reversivel", "quase", "quase", "irreversivel", "irreversivel"]));

// --- Bordas e extremos ---
teste("pico na borda não é pico", () => {
  const lento = simular({ k0: 1e-9 });
  igual([lento.picos.catodico, lento.picos.anodico], [null, null]);
  const { catodico, anodico } = simular({ k0: 1e-6, inicial: 0.1, inversao: -1.1 }).picos;
  if (!catodico) throw new Error("a ida tem pico");
  igual(anodico, null);
});
teste("extremos das faixas dão só números finitos", () => {
  for (const k0 of [1e-12, 1e4]) for (const alfa of [0.2, 0.8]) for (const velocidade of [1e-3, 1e3]) for (const difusao of [1e-7, 1e-3]) for (const temperatura of [0, 100]) {
    const { corrente } = simular({ k0, alfa, velocidade, difusao, temperatura, inicial: 4, inversao: -4 });
    if (!corrente.every(Number.isFinite)) throw new Error(`k⁰ = ${k0}, α = ${alfa}`);
  }
});
teste("os passos crescem com a janela, de 2000 a 8000, e são pares", () =>
  igual([0.1, 0.7, 1.4, 2.8, 8].map(Calculo.passosPara), [2000, 2000, 4000, 8000, 8000]));
teste("recusa potenciais do lado errado de E°′", () => {
  for (const mudanca of [{ inicial: 0 }, { inicial: -0.1 }, { inversao: 0 }, { inversao: 0.1 }, { formal: 1 }, { formal: -1 }]) {
    let mensagem = "";
    try { simular(mudanca); } catch (erro) { mensagem = erro.message; }
    if (!mensagem.includes("E°′")) throw new Error(`não recusou ${JSON.stringify(mudanca)}`);
  }
});

(async () => {
  let falhas = 0;
  for (const { nome, funcao } of testes) {
    const item = document.createElement("li");
    try {
      await funcao();
      item.textContent = `passou: ${nome}`;
    } catch (erro) {
      falhas += 1;
      item.textContent = `FALHOU: ${nome}: ${erro.message}`;
    }
    document.getElementById("lista").append(item);
  }
  document.getElementById("resumo").textContent = `${testes.length} testes, ${falhas} falhas`;
})();

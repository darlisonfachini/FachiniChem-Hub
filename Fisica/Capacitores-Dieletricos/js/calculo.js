// As contas dos capacitores, sempre no SI. Nada aqui toca na página.
const Calculo = (() => {
  const EPS0 = 8.8541878188e-12;
  const E_CARGA = 1.602176634e-19;
  const KB = 1.380649e-23;
  const NA = 6.02214076e23;
  const PI = Math.PI;
  const AR = 3e6; // rigidez do ar, V/m

  // ---- Um capacitor
  // forma "plano": A, d. "cilindro": a, b, L. "esfera": a, b (b null: esfera isolada).
  // material: null ou { kappa, rigidez, t, x }. t e x só valem no plano. fixo: "V" ou "Q", com o valor em V ou Q.
  // A placa tem o dobro do comprimento na direção em que o material entra: comprimento = √(2A).
  const comprimento = A => Math.sqrt(2 * A);
  const largura = A => Math.sqrt(A / 2);

  function capacitancias({ forma, A, d, a, b, L, material }) {
    const kappa = material ? material.kappa : 1;
    if (forma === "cilindro") {
      const vazio = 2 * PI * EPS0 * L / Math.log(b / a);
      return { vazio, cheio: kappa * vazio, C: kappa * vazio };
    }
    if (forma === "esfera") {
      const vazio = b === null ? 4 * PI * EPS0 * a : 4 * PI * EPS0 * a * b / (b - a);
      return { vazio, cheio: kappa * vazio, C: kappa * vazio };
    }
    const vazio = EPS0 * A / d;
    if (!material) return { vazio, cheio: vazio, C: vazio, coberta: 0, descoberta: vazio };
    const { t, x } = material;
    const cheio = EPS0 * A / (d - t + t / kappa);
    if (x === 0) return { vazio, cheio, C: vazio, coberta: 0, descoberta: vazio };
    return { vazio, cheio, C: x * cheio + (1 - x) * vazio, coberta: x * cheio, descoberta: (1 - x) * vazio };
  }

  // Tudo o que a página mostra de um capacitor. regioes: [{ nome, E, rigidez, volume, kappa }].
  function resolver(estado) {
    const c = capacitancias(estado);
    const V = estado.fixo === "V" ? estado.V : estado.Q / c.C;
    const Q = estado.fixo === "V" ? c.C * estado.V : estado.Q;
    const { forma, material } = estado;
    const kappa = material ? material.kappa : 1;
    const saida = { ...c, V, Q, U: 0.5 * Q * V, kappa, presa: 0, regioes: [] };
    const doMaterial = material ? { nome: "material", rigidez: material.rigidez, kappa } : { nome: "ar", rigidez: AR, kappa: 1 };
    if (forma === "plano") {
      const { A, d } = estado;
      const usada = material && material.x > 0;
      if (usada) {
        const { t, x } = material;
        const fora = V / (d - t + t / kappa);
        saida.presa = c.coberta * V * (1 - 1 / kappa);
        saida.regioes.push({ ...doMaterial, E: fora / kappa, volume: x * A * t });
        if (t < d * (1 - 1e-9)) saida.regioes.push({ nome: "ar ao lado do material", rigidez: AR, kappa: 1, E: fora, volume: x * A * (d - t) });
        if (x < 1) saida.regioes.push({ nome: "ar na parte descoberta", rigidez: AR, kappa: 1, E: V / d, volume: (1 - x) * A * d });
      } else saida.regioes.push({ nome: "ar", rigidez: AR, kappa: 1, E: V / d, volume: A * d });
      // A força puxa para onde C cresce: ½V²·dC/dx, com o V de agora, nos dois casos.
      saida.forca = material ? 0.5 * V * V * (c.cheio - c.vazio) / comprimento(A) : 0;
      saida.entrePlacas = usada ? null : EPS0 * A * V * V / (2 * d * d);
      saida.pelasBordas = d > 0.1 * largura(A);
    } else {
      saida.presa = Q * (1 - 1 / kappa);
      const { a, b } = estado;
      const E = r => (forma === "cilindro" ? V / (r * Math.log(b / a)) : b === null ? V * a / (r * r) : V * a * b / ((b - a) * r * r));
      saida.campoEm = E;
      saida.regioes.push({ ...doMaterial, E: E(a), fora: b === null ? 0 : E(b) });
    }
    // A região que cede primeiro manda na tensão máxima.
    let fraca = null;
    for (const regiao of saida.regioes) {
      if (!regiao.rigidez || !regiao.E) continue;
      const maxima = V * regiao.rigidez / regiao.E;
      if (!fraca || maxima < fraca.V) fraca = { V: maxima, regiao };
    }
    saida.semRigidez = saida.regioes.some(regiao => !regiao.rigidez);
    saida.maxima = fraca && { ...fraca, U: 0.5 * c.C * fraca.V * fraca.V };
    saida.faisca = saida.regioes.find(regiao => regiao.rigidez && regiao.E > regiao.rigidez * (1 + 1e-9)) || null;
    return saida;
  }
  // Com V = 0 não há campo para comparar: a tensão máxima sai com 1 V de teste.
  function tensaoMaxima(estado) {
    return resolver({ ...estado, fixo: "V", V: 1 }).maxima;
  }

  // ---- Associação: uma árvore. { tipo: "C", id, C } ou { tipo: "serie" | "paralelo", id, filhos }.
  function equivalente(no) {
    if (no.tipo === "C") return no.C;
    if (no.tipo === "paralelo") return no.filhos.reduce((soma, filho) => soma + equivalente(filho), 0);
    return 1 / no.filhos.reduce((soma, filho) => soma + 1 / equivalente(filho), 0);
  }
  // Map id → { C, Q, V, U }, com V nos terminais da árvore.
  function distribuir(no, V, mapa = new Map()) {
    const C = equivalente(no);
    const Q = C * V;
    mapa.set(no.id, { C, Q, V, U: 0.5 * Q * V });
    if (no.tipo === "paralelo") for (const filho of no.filhos) distribuir(filho, V, mapa);
    if (no.tipo === "serie") for (const filho of no.filhos) distribuir(filho, Q / equivalente(filho), mapa);
    return mapa;
  }
  const folhas = no => (no.tipo === "C" ? [no] : no.filhos.flatMap(folhas));
  // Junta dois blocos por vez, começando pelos grupos de dentro. Cada passo: { arvore, regra, partes, novo }.
  function reducao(arvore) {
    const passos = [];
    let atual = arvore;
    const achar = no => {
      if (no.tipo === "C") return null;
      for (const filho of no.filhos) {
        const dentro = achar(filho);
        if (dentro) return dentro;
      }
      return no;
    };
    for (let grupo = achar(atual); grupo; grupo = achar(atual)) {
      const partes = grupo.filhos.slice(0, 2);
      const novo = { tipo: "C", id: `j${passos.length + 1}`, C: equivalente({ tipo: grupo.tipo, filhos: partes }), junto: true };
      const resto = grupo.filhos.slice(2);
      const troca = resto.length ? { ...grupo, filhos: [novo, ...resto] } : novo;
      atual = trocarNo(atual, grupo.id, troca);
      passos.push({ arvore: atual, regra: grupo.tipo, partes, novo });
    }
    return passos;
  }
  function trocarNo(no, id, novo) {
    if (no.id === id) return novo;
    if (no.tipo === "C") return no;
    return { ...no, filhos: no.filhos.map(filho => trocarNo(filho, id, novo)) };
  }
  // Grupos com um filho só somem, e um grupo dentro de outro igual se abre.
  function arrumar(no) {
    if (!no || no.tipo === "C") return no;
    const filhos = no.filhos.map(arrumar).filter(Boolean).flatMap(filho => (filho.tipo === no.tipo ? filho.filhos : [filho]));
    if (!filhos.length) return null;
    return filhos.length === 1 ? filhos[0] : { ...no, filhos };
  }
  function tirar(no, id) {
    if (!no || no.id === id) return null;
    if (no.tipo === "C") return no;
    return arrumar({ ...no, filhos: no.filhos.map(filho => tirar(filho, id)).filter(Boolean) });
  }
  // Põe um capacitor novo ao lado do nó escolhido.
  function por(arvore, id, tipo, novo, idDoGrupo) {
    if (!arvore) return novo;
    const achar = no => (no.id === id ? no : no.tipo === "C" ? null : no.filhos.map(achar).find(Boolean) || null);
    const alvo = achar(arvore);
    return arrumar(trocarNo(arvore, id, { tipo, id: idDoGrupo, filhos: [alvo, novo] }));
  }

  // ---- Juntar cargas. contrario: o + de um com o − do outro.
  function juntar({ C1, V1, C2, V2, contrario, R }) {
    const [Q1, Q2] = [C1 * V1, (contrario ? -1 : 1) * C2 * V2];
    const V = (Q1 + Q2) / (C1 + C2);
    const serie = C1 * C2 / (C1 + C2);
    const degrau = V1 - (contrario ? -V2 : V2);
    const antes = 0.5 * C1 * V1 * V1 + 0.5 * C2 * V2 * V2;
    const perda = 0.5 * serie * degrau * degrau;
    return { Q1, Q2, Q: Q1 + Q2, V, antes, depois: 0.5 * (C1 + C2) * V * V, perda, serie, degrau, tau: R * serie, corrente: degrau / R };
  }

  // ---- Dois íons de carga e e −e em um solvente
  const energiaDosIons = (kappa, r) => E_CARGA * E_CARGA / (4 * PI * EPS0 * kappa * r);
  const bjerrum = (kappa, celsius) => energiaDosIons(kappa, 1) / (KB * (celsius + 273.15));
  function ions({ kappa, celsius }, r) {
    const U = energiaDosIons(kappa, r);
    return { U, molar: U * NA, termica: U / (KB * (celsius + 273.15)), bjerrum: bjerrum(kappa, celsius) };
  }
  // Alinhamento médio ilustrativo das moléculas.
  const langevin = x => (Math.abs(x) < 1e-3 ? x / 3 : 1 / Math.tanh(x) - 1 / x);

  return { EPS0, E_CARGA, KB, NA, AR, comprimento, largura, capacitancias, resolver, tensaoMaxima, equivalente, distribuir, folhas, reducao, trocarNo, tirar, por, juntar, ions, bjerrum, langevin };
})();

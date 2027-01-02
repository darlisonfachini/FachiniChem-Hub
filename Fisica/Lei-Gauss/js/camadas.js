// Corpos em camadas com simetria: carga de dentro, E(r) e V(r), por trechos e com integrais prontas. Tudo no SI.
// "Carga" é C na esfera, C/m no cilindro e C/m² no plano; no plano, conta a que está entre −r e r.
const Camadas = (() => {
  const { EPS0 } = Superficie;
  const { PI, log, abs } = Math;
  const MAXIMO = 4;
  // dimensao: a potência de r na área. area(r): da superfície gaussiana, por metro no cilindro e por m² no plano.
  const GEOMETRIAS = {
    esfera: { nome: "Esfera", potencia: 2, area: r => 4 * PI * r * r, unidade: "C", letra: "q" },
    cilindro: { nome: "Cilindro infinito", potencia: 1, area: r => 2 * PI * r, unidade: "C/m", letra: "λ" },
    plano: { nome: "Plano", potencia: 0, area: () => 2, unidade: "C/m²", letra: "σ" },
    placas: { nome: "Duas placas", potencia: 0, area: () => 1, unidade: "C/m²", letra: "σ" }
  };

  // corpo: { geometria, pontual, camadas: [{ tipo, r, rho, n, sigma, carga }], referencia }.
  // tipo: volume (ρ = ρ₀·(r/R)ⁿ, com R = r), casca (σ em r), condutor (carga) ou vazio.
  // Devolve { trechos, cargas, total } ou { erro }. trecho: { de, ate, tipo, carga(r), E(r), primitiva(r) }.
  function resolver(corpo) {
    if (corpo.geometria === "placas") return placas(corpo);
    const { potencia, area } = GEOMETRIAS[corpo.geometria];
    const erro = conferir(corpo);
    if (erro) return { erro };
    // E = carga(r)/(ε₀·área). f: o que multiplica r^potencia na área.
    const f = area(1);
    const trechos = [];
    const faces = []; // onde há carga em superfície: { r, carga, sigma, qual }
    let carga = corpo.geometria === "esfera" ? corpo.pontual || 0 : 0;
    let de = 0;
    // Trecho com carga(r) = fixa + cresce·r^p, p > 0. A primitiva de E sai termo a termo.
    function trecho(tipo, ate, fixa, cresce = 0, p = 1, camada = null) {
      if (!(ate > de)) return;
      const cada = r => fixa + (cresce ? cresce * r ** p : 0);
      const E = r => {
        const primeiro = fixa ? fixa / r ** potencia : 0;
        return (primeiro + (cresce ? cresce * r ** (p - potencia) : 0)) / (EPS0 * f);
      };
      const primitiva = r => {
        const primeiro = !fixa ? 0 : potencia === 2 ? -fixa / r : potencia === 1 ? fixa * log(r) : fixa * r;
        return (primeiro + (cresce ? cresce * r ** (p - potencia + 1) / (p - potencia + 1) : 0)) / (EPS0 * f);
      };
      trechos.push({ de, ate, tipo, camada, fixa, cresce, p, carga: cada, E, primitiva });
      de = ate;
    }
    corpo.camadas.forEach((camada, n) => {
      const { tipo, r } = camada;
      if (tipo === "vazio") trecho("vazio", r, carga, 0, 1, n);
      else if (tipo === "volume") {
        const expoente = corpo.geometria === "plano" ? 0 : camada.n || 0;
        const p = expoente + potencia + 1;
        const cresce = f * camada.rho / (r ** expoente * p);
        const inicio = de;
        trecho("volume", r, carga - cresce * inicio ** p, cresce, p, n);
        carga += cresce * (r ** p - inicio ** p);
      } else if (tipo === "casca") {
        trecho("vazio", r, carga, 0, 1, n);
        // No plano, r = 0 é uma placa só; fora de zero, são duas, uma de cada lado.
        const nova = r === 0 ? camada.sigma : camada.sigma * area(r);
        carga += nova;
        faces.push({ r, carga: nova, sigma: camada.sigma, qual: "casca", camada: n });
      } else {
        const inicio = de;
        const naInterna = -carga;
        trecho("metal", r, 0, 0, 1, n);
        if (inicio > 0) faces.push({ r: inicio, carga: naInterna, sigma: naInterna / area(inicio), qual: "interna", camada: n });
        // Cargas iguais e opostas se cancelam de verdade, sem sobra de arredondamento.
        const soma = carga + camada.carga;
        const naExterna = abs(soma) < 1e-13 * (abs(carga) + abs(camada.carga)) ? 0 : soma;
        faces.push({ r, carga: naExterna, sigma: naExterna / area(r), qual: "externa", camada: n });
        carga = naExterna;
      }
    });
    trecho("fora", Infinity, carga);
    return completar(corpo, { trechos, faces, total: carga });
  }

  // Junta V: contínuo, zero no infinito (esfera) ou na superfície de referência.
  function completar(corpo, saida) {
    const { trechos } = saida;
    const raios = [...new Set([...trechos.slice(1).map(t => t.de)])];
    const referencia = corpo.geometria === "esfera" ? Infinity : raios.includes(corpo.referencia) ? corpo.referencia : raios.at(-1) ?? 0;
    const ultimo = trechos.length - 1;
    // V = soma − primitiva. No infinito da esfera, a primitiva vale zero.
    trechos[ultimo].soma = 0;
    for (let n = ultimo - 1; n >= 0; n--) {
      const r = trechos[n].ate;
      trechos[n].soma = trechos[n + 1].soma - trechos[n + 1].primitiva(r) + trechos[n].primitiva(r);
    }
    if (referencia !== Infinity) {
      const noZero = trechos.find(t => referencia >= t.de && referencia <= t.ate);
      const desce = noZero.soma - noZero.primitiva(referencia);
      for (const t of trechos) t.soma -= desce;
    }
    for (const t of trechos) t.V = r => t.soma - t.primitiva(r);
    return { ...saida, raios, referencia };
  }

  // Duas placas paralelas, em x = −d/2 e x = d/2. Cada uma dá σ/(2ε₀) para fora de si, e os campos se somam.
  function placas({ sigma1, sigma2, distancia, referencia }) {
    const h = distancia / 2;
    const E = (s1, s2) => (s1 * sigma1 + s2 * sigma2) / (2 * EPS0);
    const trechos = [[-Infinity, -h, E(-1, -1)], [-h, h, E(1, -1)], [h, Infinity, E(1, 1)]].map(([de, ate, valor], n) => ({ de, ate, tipo: n === 1 ? "entre" : "fora", E: () => valor, primitiva: x => valor * x }));
    trechos[1].soma = 0;
    trechos[0].soma = trechos[0].primitiva(-h) - trechos[1].primitiva(-h);
    trechos[2].soma = trechos[2].primitiva(h) - trechos[1].primitiva(h);
    const zero = referencia === -h ? -h : h;
    const desce = -trechos[1].primitiva(zero);
    for (const t of trechos) {
      t.soma -= desce;
      t.V = x => t.soma - t.primitiva(x);
    }
    return { trechos, faces: [{ r: -h, carga: sigma1, sigma: sigma1, qual: "placa 1" }, { r: h, carga: sigma2, sigma: sigma2, qual: "placa 2" }], total: sigma1 + sigma2, raios: [-h, h], referencia: zero };
  }

  function conferir({ geometria, camadas, pontual }) {
    if (camadas.length > MAXIMO) return `São até ${MAXIMO} camadas.`;
    let antes = 0;
    for (const [n, { tipo, r }] of camadas.entries()) {
      const naOrigem = geometria === "plano" && n === 0 && tipo === "casca" && r === 0;
      if (!naOrigem && !(r > antes)) return "Cada camada precisa terminar depois da anterior.";
      antes = r;
    }
    if (geometria === "esfera" && pontual && camadas[0]?.tipo === "condutor") return "A carga do centro precisa de um espaço: ponha uma camada vazia antes do condutor.";
    return "";
  }

  // O trecho em que está r. Na fronteira, o de fora, ou o de dentro com lado = -1.
  const trechoDe = ({ trechos }, r, lado = 1) => (lado > 0 ? trechos.find(t => r < t.ate) : trechos.find(t => r <= t.ate)) || trechos.at(-1);
  const E = (resposta, r, lado) => trechoDe(resposta, r, lado).E(r);
  const V = (resposta, r) => trechoDe(resposta, r).V(r);
  // Carga dentro da gaussiana de raio r. Em cima de uma casca, conta a carga dela com lado = 1.
  const dentro = (resposta, r, lado = 1) => trechoDe(resposta, r, lado).carga(r);

  // Raio até onde o desenho e os gráficos vão.
  function alcance(corpo) {
    if (corpo.geometria === "placas") return 1.5 * corpo.distancia;
    const ultimo = corpo.camadas.at(-1)?.r || 0;
    return ultimo > 0 ? 1.75 * ultimo : 0.1;
  }
  return { MAXIMO, GEOMETRIAS, resolver, trechoDe, E, V, dentro, alcance, conferir };
})();

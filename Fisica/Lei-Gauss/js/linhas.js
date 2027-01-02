// Linhas do campo total, 12 por nC, e onde cada uma atravessa a casca. A quantidade que nasce e que morre em cada carga
// é exata: por isso a conta "saem menos entram" acompanha a carga de dentro.
const Linhas = (() => {
  const POR_NC = 12;
  const { hypot, round, abs, min, max } = Math;
  const deCarga = q => max(1, round(abs(q) * 1e9 * POR_NC));

  // Segue o campo a partir de p. sinal: 1 a favor, −1 contra. escala: o tamanho da casca.
  // Devolve { pontos, fim }: a carga onde acaba, ou -1 se foi embora.
  function seguir(cargas, p, sinal, escala, longe) {
    const alvos = cargas.map((carga, n) => [carga, n]).filter(([carga]) => carga.q * sinal < 0);
    const direcao = q => {
      const E = Superficie.campo(cargas, ...q);
      const modulo = E ? hypot(...E) : 0;
      return modulo > 0 ? E.map(valor => sinal * valor / modulo) : null;
    };
    const pontos = [p];
    let q = p;
    for (let n = 0; n < 1500; n++) {
      let vizinha = Infinity;
      for (const carga of cargas) vizinha = min(vizinha, hypot(q[0] - carga.x, q[1] - carga.y, q[2] - carga.z));
      for (const [carga, k] of alvos) {
        if (hypot(q[0] - carga.x, q[1] - carga.y, q[2] - carga.z) < 0.03 * escala) {
          pontos.push([carga.x, carga.y, carga.z]);
          return { pontos, fim: k };
        }
      }
      if (hypot(...q) > longe) return { pontos, fim: -1 };
      const h = min(0.25 * vizinha, 0.12 * escala + 0.1 * max(0, hypot(...q) - 2 * escala));
      const anda = (k, passo) => q.map((valor, eixo) => valor + k[eixo] * passo);
      const k1 = direcao(q);
      const k2 = k1 && direcao(anda(k1, h / 2));
      const k3 = k2 && direcao(anda(k2, h / 2));
      const k4 = k3 && direcao(anda(k3, h));
      if (!k4) break;
      q = q.map((valor, eixo) => valor + h * (k1[eixo] + 2 * k2[eixo] + 2 * k3[eixo] + k4[eixo]) / 6);
      pontos.push(q);
    }
    return { pontos, fim: -1 };
  }

  function tracar(cargas, escala) {
    const vivas = cargas.filter(carga => carga.q !== 0);
    if (!vivas.length) return [];
    const soma = vivas.reduce((total, carga) => total + carga.q, 0);
    // Parte das cargas do sinal que sobra: delas saem todas as linhas, inclusive as que vão ao infinito.
    const sinal = soma >= 0 ? 1 : -1;
    const longe = 14 * escala + max(...vivas.map(carga => hypot(carga.x, carga.y, carga.z)));
    const linhas = [];
    const lancar = (carga, u) => {
      const p = [carga.x + u[0] * 0.03 * escala, carga.y + u[1] * 0.03 * escala, carga.z + u[2] * 0.03 * escala];
      const { pontos, fim } = seguir(vivas, p, sinal, escala, longe);
      return { carga, u, fim, pontos: [[carga.x, carga.y, carga.z], ...pontos] };
    };
    for (const carga of vivas) if (carga.q * sinal > 0) for (const u of Superficie.direcoes(deCarga(carga.q), 0.7)) linhas.push(lancar(carga, u));
    acertar(linhas, vivas, sinal, lancar);
    return linhas.map(({ pontos }) => (sinal > 0 ? pontos : [...pontos].reverse()));
  }
  // Cada carga do outro sinal tem de receber o número certo. Uma linha a mais, ou a menos, está perto da fronteira
  // entre dois destinos: basta girar um pouco a direção de saída até passar para o outro lado.
  function acertar(linhas, vivas, sinal, lancar) {
    const quer = new Map([[-1, linhas.length]]);
    vivas.forEach((carga, n) => {
      if (carga.q * sinal > 0) return;
      quer.set(n, deCarga(carga.q));
      quer.set(-1, quer.get(-1) - deCarga(carga.q));
    });
    for (let vez = 0; vez < 40; vez++) {
      const tem = new Map([...quer.keys()].map(fim => [fim, linhas.filter(linha => linha.fim === fim).length]));
      const sobra = [...quer.keys()].filter(fim => tem.get(fim) > quer.get(fim));
      const falta = [...quer.keys()].filter(fim => tem.get(fim) < quer.get(fim));
      if (!sobra.length || !falta.length) return;
      let par = null;
      for (const x of linhas) {
        if (!sobra.includes(x.fim)) continue;
        for (const y of linhas) {
          if (y.carga !== x.carga || !falta.includes(y.fim)) continue;
          const perto = x.u[0] * y.u[0] + x.u[1] * y.u[1] + x.u[2] * y.u[2];
          if (!par || perto > par.perto) par = { x, y, perto };
        }
      }
      if (!par) return;
      const { x, y } = par;
      let [de, ate, nova] = [0, 1, null];
      for (let passo = 0; passo < 7; passo++) {
        const t = (de + ate) / 2;
        const u = x.u.map((valor, eixo) => valor * (1 - t) + y.u[eixo] * t);
        const tamanho = hypot(...u) || 1;
        const tenta = lancar(x.carga, u.map(valor => valor / tamanho));
        if (tenta.fim === y.fim) {
          nova = tenta;
          ate = t;
        } else de = t;
      }
      if (!nova) return;
      linhas[linhas.indexOf(x)] = nova;
    }
  }

  // Onde as linhas atravessam a casca: { saem: [pontos], entram: [pontos] }.
  function travessias(linhas, forma) {
    const [saem, entram] = [[], []];
    for (const pontos of linhas) {
      let antes = Superficie.contem(forma, ...pontos[0]);
      for (let n = 1; n < pontos.length; n++) {
        const agora = Superficie.contem(forma, ...pontos[n]);
        if (agora === antes) continue;
        let [p, q] = [pontos[n - 1], pontos[n]];
        for (let passo = 0; passo < 14; passo++) {
          const meio = p.map((valor, eixo) => (valor + q[eixo]) / 2);
          if (Superficie.contem(forma, ...meio) === antes) p = meio;
          else q = meio;
        }
        (antes ? saem : entram).push(q);
        antes = agora;
      }
    }
    return { saem, entram };
  }
  return { POR_NC, deCarga, tracar, travessias };
})();

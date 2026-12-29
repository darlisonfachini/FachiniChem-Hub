// Contas de RMN: diedro, Karplus, Boltzmann, ³J médio e multipleto.
// Nada aqui mexe na tela. Os testes estão em testes/testes.html.

const Calculo = (() => {
  // ³J(φ) = A·cos²φ + B·cosφ + C, em Hz.
  // Haasnoot, de Leeuw e Altona, Tetrahedron 1980, 36, 2783.
  // Karplus simples: não corrige a eletronegatividade dos substituintes.
  const A = 7.76;
  const B = -1.1;
  const C = 1.4;

  // ³J(φ) = P1·cos²φ + P2·cosφ + P3 + Σ Δχ·[P4 + P5·cos²(ξφ + P6·|Δχ|)], equações 8 e 9
  // e Tabela 2 do mesmo artigo. A chave é o número de substituintes que não são H.
  // Para dois, os autores recomendam o conjunto B, e só em anéis. Com zero ou um não há
  // ajuste, e o B é o mais geral.
  const CONJUNTO_B = { p1: 13.7, p2: -0.73, p3: 0, p4: 0.56, p5: -2.47, p6: 16.9, p7: 0.14 };
  const HAASNOOT = {
    0: CONJUNTO_B,
    1: CONJUNTO_B,
    2: CONJUNTO_B,
    3: { p1: 13.22, p2: -0.99, p3: 0, p4: 0.87, p5: -2.46, p6: 19.9, p7: 0 },
    4: { p1: 13.24, p2: -0.91, p3: 0, p4: 0.53, p5: -2.41, p6: 15.5, p7: 0.19 },
  };

  // Eletronegatividade de Huggins menos a do H (Δχ). C, O, Cl e Br: Tabela 3 do artigo.
  // N e S: Syed e outros, Magn. Reson. 2024, 5, 103, Tabela A2.
  // F e I: calculadora da Universidade de Denver, kgroup.du.edu/resources/karplus.html.
  const DELTA_CHI = { H: 0, C: 0.4, N: 0.85, O: 1.3, F: 1.7, S: 0.4, Cl: 0.95, Br: 0.75, I: 0.45 };

  const R = 0.0019872; // kcal/(mol·K), porque as energias MMFF estão em kcal/mol

  const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vetorial = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];

  // Ângulo entre as ligações p1-p2 e p3-p4 vistas ao longo de p2-p3, em (-180, 180].
  function diedroGraus(p1, p2, p3, p4) {
    const eixo = menos(p3, p2);
    const normal1 = vetorial(menos(p2, p1), eixo);
    const normal2 = vetorial(eixo, menos(p4, p3));
    const seno = escalar(menos(p2, p1), normal2) * Math.hypot(...eixo);
    const graus = (Math.atan2(seno, escalar(normal1, normal2)) * 180) / Math.PI;
    return graus <= -180 ? graus + 360 : graus;
  }

  function karplus(phiGraus) {
    const cos = Math.cos((phiGraus * Math.PI) / 180);
    return A * cos * cos + B * cos + C;
  }

  // Os quatro átomos ligados aos carbonos de um par H-C-C-H, em um confôrmero.
  // sinal: +1 se o átomo está no sentido horário a partir do H do mesmo carbono, visto com
  // esse carbono na frente; -1 no anti-horário. delta: Δχ corrigido pelos átomos seguintes,
  // ou NaN se faltar a eletronegatividade de algum deles.
  function substituintes(mol, conformero, h1, h2) {
    const { xyz } = mol.conformeros[conformero];
    const [c1] = vizinhos(mol, h1);
    const [c2] = vizinhos(mol, h2);
    const lista = [[h1, c1, c2], [h2, c2, c1]].flatMap(([h, carbono, outro]) =>
      vizinhos(mol, carbono)
        .filter((atomo) => atomo !== h && atomo !== outro)
        .map((atomo) => {
          const volta = vetorial(menos(xyz[h], xyz[carbono]), menos(xyz[atomo], xyz[carbono]));
          return { atomo, carbono, sinal: Math.sign(escalar(volta, menos(xyz[outro], xyz[carbono]))) };
        })
    );
    const { p7 } = conjuntoDe(mol, lista);
    const chi = (atomo) => DELTA_CHI[mol.atomos[atomo]] ?? NaN;
    return lista.map((s) => {
      const seguintes = vizinhos(mol, s.atomo).filter((v) => v !== s.carbono);
      const correcao = p7 === 0 ? 0 : p7 * seguintes.reduce((soma, v) => soma + chi(v), 0);
      return { ...s, delta: chi(s.atomo) - correcao };
    });
  }

  const conjuntoDe = (mol, lista) => HAASNOOT[lista.filter((s) => mol.atomos[s.atomo] !== "H").length];

  function haasnoot(phiGraus, lista, { p1, p2, p3, p4, p5, p6 }) {
    const cos = (graus) => Math.cos((graus * Math.PI) / 180);
    return lista.reduce(
      (soma, { delta, sinal }) => soma + delta * (p4 + p5 * cos(sinal * phiGraus + p6 * Math.abs(delta)) ** 2),
      p1 * cos(phiGraus) ** 2 + p2 * cos(phiGraus) + p3
    );
  }

  // Função φ -> ³J do par, com a equação escolhida. Sem a eletronegatividade de algum
  // substituinte, só resta a Karplus simples.
  function curvaDoPar(mol, conformero, h1, h2, equacao) {
    if (equacao !== "haasnoot") return karplus;
    const lista = substituintes(mol, conformero, h1, h2);
    if (lista.some((s) => Number.isNaN(s.delta))) return karplus;
    const conjunto = conjuntoDe(mol, lista);
    return (phi) => haasnoot(phi, lista, conjunto);
  }

  // Verdadeiro se os dois átomos vizinhos continuam unidos por outro caminho.
  function ligacaoEmAnel(mol, a, b) {
    const vistos = new Set([a]);
    const fila = vizinhos(mol, a).filter((v) => v !== b);
    while (fila.length > 0) {
      const atomo = fila.pop();
      if (atomo === b) return true;
      if (vistos.has(atomo)) continue;
      vistos.add(atomo);
      fila.push(...vizinhos(mol, atomo));
    }
    return false;
  }

  // O que a pessoa precisa saber sobre a equação de Haasnoot-Altona neste par, ou null.
  function avisoDaEquacao(mol, h1, h2) {
    const lista = substituintes(mol, 0, h1, h2);
    if (lista.some((s) => Number.isNaN(s.delta))) return "sem-eletronegatividade";
    const quantos = lista.filter((s) => mol.atomos[s.atomo] !== "H").length;
    const emAnel = ligacaoEmAnel(mol, vizinhos(mol, h1)[0], vizinhos(mol, h2)[0]);
    return quantos > 2 || (quantos === 2 && emAnel) ? null : "poucos-substituintes";
  }

  // Fração de cada confôrmero na temperatura T (kelvin), pela distribuição de Boltzmann.
  // `quantas` diz quantas vezes cada forma existe em relação às outras: uma forma simétrica
  // (número de simetria 2) existe metade das vezes de uma sem simetria.
  function populacoes(energias, T, quantas = energias.map(() => 1)) {
    const minimo = Math.min(...energias);
    const pesos = energias.map((e, i) => quantas[i] * Math.exp(-(e - minimo) / (R * T)));
    const total = pesos.reduce((a, b) => a + b, 0);
    return pesos.map((p) => p / total);
  }

  const populacoesDe = (mol, T) =>
    populacoes(mol.conformeros.map((c) => c.energia), T, mol.conformeros.map((c) => c.peso ?? 1));

  function vizinhos(mol, atomo) {
    return mol.ligacoes
      .filter(([a, b]) => a === atomo || b === atomo)
      .map(([a, b]) => (a === atomo ? b : a));
  }

  // A equação vale para H-C-C-H entre carbonos sp3. Devolve o motivo da recusa, ou null.
  // Carbono sp3 é o que só tem ligações simples; num anel aromático, sempre há uma dupla.
  function recusaDoH(mol, atomo) {
    if (mol.atomos[atomo] !== "H") return "nao-h";
    const [carbono] = vizinhos(mol, atomo);
    if (mol.atomos[carbono] !== "C") return "heteroatomo";
    const sp3 = mol.ligacoes.every(([a, b, ordem]) => (a !== carbono && b !== carbono) || ordem === 1);
    return sp3 ? null : "nao-sp3";
  }

  // Diz se dois átomos clicados formam um par H-C-C-H.
  function classificarPar(mol, h1, h2) {
    if (h1 === h2) return "mesmo";
    const recusa = recusaDoH(mol, h1) ?? recusaDoH(mol, h2);
    if (recusa) return recusa;
    const [x1] = vizinhos(mol, h1);
    const [x2] = vizinhos(mol, h2);
    return vizinhos(mol, x1).includes(x2) ? "ok" : "nao-vicinal";
  }

  const indiceDoGrupo = (mol, h) => mol.grupos.findIndex((g) => g.includes(h));

  const saoVicinais = (mol, h1, h2) =>
    vizinhos(mol, vizinhos(mol, h1)[0]).includes(vizinhos(mol, h2)[0]);

  // a: H equivalentes a h1 que acoplam com h2. b: H equivalentes a h2 que acoplam com h1.
  // pares: todos os pares de H que entram na média.
  // comMedia é falso quando h1 e h2 são equivalentes entre si (CH2-CH2 do butano):
  // aí só entram os pares idênticos ao escolhido.
  function gruposDoPar(mol, h1, h2) {
    const g1 = indiceDoGrupo(mol, h1);
    const g2 = indiceDoGrupo(mol, h2);
    const semMedia = mol.paresSemMedia.some(
      ([a, b]) => (a === g1 && b === g2) || (a === g2 && b === g1)
    );
    if (semMedia || (g1 >= 0 && g1 === g2)) {
      const orbita = mol.orbitas?.find((o) => o.some((par) => par.includes(h1) && par.includes(h2)));
      return { a: [h1], b: [h2], pares: orbita ?? [[h1, h2]], comMedia: false };
    }
    const grupo1 = g1 < 0 ? [h1] : mol.grupos[g1];
    const grupo2 = g2 < 0 ? [h2] : mol.grupos[g2];
    return {
      a: grupo1.filter((h) => saoVicinais(mol, h, h2)),
      b: grupo2.filter((h) => saoVicinais(mol, h1, h)),
      pares: grupo1.flatMap((x) => grupo2.filter((y) => saoVicinais(mol, x, y)).map((y) => [x, y])),
      comMedia: true,
    };
  }

  // Par de H para começar numa molécula nova: de preferência, H que não são equivalentes
  // entre si, porque só eles dão um multipleto simples, e fora de CH3, em que o giro livre
  // deixa J sempre perto de 5 Hz. Devolve null se não há H-C-C-H.
  function primeiroPar(mol) {
    const hs = mol.atomos.map((_, i) => i).filter((i) => recusaDoH(mol, i) === null);
    const pares = hs.flatMap((a) => hs.filter((b) => a < b && saoVicinais(mol, a, b)).map((b) => [a, b]));
    const simples = pares.filter((par) => gruposDoPar(mol, ...par).comMedia);
    const emMetila = (h) =>
      vizinhos(mol, vizinhos(mol, h)[0]).filter((v) => mol.atomos[v] === "H").length === 3;
    return simples.find((par) => !par.some(emMetila)) ?? simples[0] ?? pares[0] ?? null;
  }

  // ³J previsto: média dos J (nunca dos ângulos) pelas populações.
  // Cada ponto é um par de H em um confôrmero.
  function calcularJ(mol, h1, h2, T, equacao = "karplus") {
    const { pares } = gruposDoPar(mol, h1, h2);
    const pesos = populacoesDe(mol, T);
    const pontos = [];
    mol.conformeros.forEach(({ xyz }, conformero) => {
      for (const [ha, hb] of pares) {
        const [ca] = vizinhos(mol, ha);
        const [cb] = vizinhos(mol, hb);
        const phi = diedroGraus(xyz[ha], xyz[ca], xyz[cb], xyz[hb]);
        pontos.push({ conformero, phi, j: curvaDoPar(mol, conformero, ha, hb, equacao)(phi), populacao: pesos[conformero] / pares.length });
      }
    });
    return { j: pontos.reduce((soma, p) => soma + p.populacao * p.j, 0), pontos };
  }

  // Curvas φ -> ³J diferentes entre si que os pares da média seguem. H de um mesmo CH2 têm
  // os substituintes em lados opostos, e por isso curvas espelhadas.
  function curvasDoPar(mol, h1, h2, equacao) {
    const curvas = new Map();
    for (const [ha, hb] of gruposDoPar(mol, h1, h2).pares) {
      const curva = curvaDoPar(mol, 0, ha, hb, equacao);
      const chave = [30, 100, 200, 290].map((phi) => curva(phi).toFixed(6)).join();
      if (!curvas.has(chave)) curvas.set(chave, curva);
    }
    return [...curvas.values()];
  }

  // Valor experimental, se o par escolhido for equivalente ao par inicial.
  function referenciaDoPar(mol, h1, h2) {
    const { a, b } = gruposDoPar(mol, ...mol.parInicial);
    const mesmoPar =
      (a.includes(h1) && b.includes(h2)) || (a.includes(h2) && b.includes(h1));
    return mesmoPar ? mol.referencia : null;
  }

  // Previsto menos experimental, em Hz, a partir dos valores com uma casa que a tela mostra.
  function diferenca(previsto, experimental) {
    const decimos = (valor) => Number(valor.toFixed(1)) * 10;
    return Math.round(decimos(previsto) - decimos(experimental)) / 10;
  }

  // Primeira ordem: n vizinhos equivalentes dão n+1 linhas binomiais separadas por J.
  // Posições em Hz a partir do centro do sinal.
  function multipleto(j, n) {
    const linhas = [];
    let coeficiente = 1;
    for (let k = 0; k <= n; k++) {
      linhas.push({ posicao: (k - n / 2) * j, intensidade: coeficiente / 2 ** n });
      coeficiente = (coeficiente * (n - k)) / (k + 1);
    }
    return linhas;
  }

  // Metade do eixo do multipleto, em Hz: 20, ou mais se as linhas não couberem.
  function limiteDoEixo(linhas) {
    const ultima = Math.max(...linhas.map((l) => l.posicao));
    return Math.max(20, Math.ceil((ultima + 3) / 10) * 10);
  }

  // Altura do sinal na posição x (Hz): soma de lorentzianas.
  // `largura` é a largura de cada linha a meia altura, em Hz.
  function sinalEm(linhas, x, largura) {
    const meia = largura / 2;
    return linhas.reduce(
      (soma, l) => soma + (l.intensidade * meia ** 2) / ((x - l.posicao) ** 2 + meia ** 2),
      0
    );
  }

  return {
    diedroGraus,
    karplus,
    substituintes,
    curvaDoPar,
    curvasDoPar,
    avisoDaEquacao,
    populacoes,
    populacoesDe,
    vizinhos,
    recusaDoH,
    classificarPar,
    gruposDoPar,
    primeiroPar,
    calcularJ,
    referenciaDoPar,
    diferenca,
    multipleto,
    limiteDoEixo,
    sinalEm,
  };
})();

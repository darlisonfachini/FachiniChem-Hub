// Calcula o espectro de ¹H de um sistema de spins, com acoplamento forte.
// O hamiltoniano é resolvido inteiro, sem a regra n + 1: o efeito telhado e os sistemas AB, ABX e
// AA′XX′ saem do próprio cálculo. Este arquivo não conhece a página.
const Spins = (() => {
  // Até aqui o sistema é resolvido completo: 1024 estados, ou 10 núcleos soltos.
  const COMPLETO_ATE = 1024;
  // Tamanho do pedaço usado para cada sinal de um sistema maior: 7 núcleos soltos.
  const PEDACO_ATE = 128;
  const AREA_MINIMA = 1e-9;

  class ErroDeSistema extends Error {}

  function conferir(grupos, J, campo) {
    const exigir = (certo, mensagem) => {
      if (!certo) throw new ErroDeSistema(mensagem);
    };
    exigir(grupos.length > 0, "Informe pelo menos um sinal.");
    exigir(Number.isFinite(campo) && campo > 0, "O campo precisa ser maior que zero.");
    for (const { delta, n } of grupos) {
      exigir(Number.isFinite(delta), "Falta o δ de um sinal.");
      exigir(Number.isInteger(n) && n > 0, "O número de H precisa ser inteiro e maior que zero.");
    }
    grupos.forEach((_, i) =>
      grupos.forEach((_, j) => {
        const certo = i === j || (Number.isFinite(J[i]?.[j]) && J[i][j] === J[j][i]);
        exigir(certo, "A tabela de J tem um valor inválido.");
      })
    );
  }

  // Autovalores e autovetores de uma matriz simétrica n × n, pelos algoritmos tred2 e tql2 do
  // EISPACK. O autovetor k fica na linha k de `vetores`.
  function diagonalizar(matriz, n) {
    const V = matriz; // usada como rascunho
    const d = new Float64Array(n);
    const e = new Float64Array(n);
    for (let j = 0; j < n; j++) d[j] = V[(n - 1) * n + j];
    for (let i = n - 1; i > 0; i--) {
      let escala = 0;
      let h = 0;
      for (let k = 0; k < i; k++) escala += Math.abs(d[k]);
      if (escala === 0) {
        e[i] = d[i - 1];
        for (let j = 0; j < i; j++) {
          d[j] = V[(i - 1) * n + j];
          V[i * n + j] = V[j * n + i] = 0;
        }
      } else {
        for (let k = 0; k < i; k++) {
          d[k] /= escala;
          h += d[k] * d[k];
        }
        let f = d[i - 1];
        let g = f > 0 ? -Math.sqrt(h) : Math.sqrt(h);
        e[i] = escala * g;
        h -= f * g;
        d[i - 1] = f - g;
        e.fill(0, 0, i);
        for (let j = 0; j < i; j++) {
          f = d[j];
          V[j * n + i] = f;
          g = e[j] + V[j * n + j] * f;
          for (let k = j + 1; k < i; k++) {
            g += V[k * n + j] * d[k];
            e[k] += V[k * n + j] * f;
          }
          e[j] = g;
        }
        f = 0;
        for (let j = 0; j < i; j++) {
          e[j] /= h;
          f += e[j] * d[j];
        }
        const metade = f / (h + h);
        for (let j = 0; j < i; j++) e[j] -= metade * d[j];
        for (let j = 0; j < i; j++) {
          f = d[j];
          g = e[j];
          for (let k = j; k < i; k++) V[k * n + j] -= f * e[k] + g * d[k];
          d[j] = V[(i - 1) * n + j];
          V[i * n + j] = 0;
        }
      }
      d[i] = h;
    }
    for (let i = 0; i < n - 1; i++) {
      V[(n - 1) * n + i] = V[i * n + i];
      V[i * n + i] = 1;
      const h = d[i + 1];
      if (h !== 0) {
        for (let k = 0; k <= i; k++) d[k] = V[k * n + i + 1] / h;
        for (let j = 0; j <= i; j++) {
          let g = 0;
          for (let k = 0; k <= i; k++) g += V[k * n + i + 1] * V[k * n + j];
          for (let k = 0; k <= i; k++) V[k * n + j] -= g * d[k];
        }
      }
      for (let k = 0; k <= i; k++) V[k * n + i + 1] = 0;
    }
    for (let j = 0; j < n; j++) {
      d[j] = V[(n - 1) * n + j];
      V[(n - 1) * n + j] = 0;
    }
    V[n * n - 1] = 1;

    // Daqui em diante os vetores ficam em linhas, para girar trechos contíguos da memória.
    const vetores = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) vetores[j * n + i] = V[i * n + j];
    e.copyWithin(0, 1);
    e[n - 1] = 0;
    let deslocamento = 0;
    let maior = 0;
    for (let l = 0; l < n; l++) {
      maior = Math.max(maior, Math.abs(d[l]) + Math.abs(e[l]));
      const pequeno = Number.EPSILON * maior;
      let m = l;
      while (Math.abs(e[m]) > pequeno) m++; // e[n - 1] é zero
      if (m > l) {
        do {
          const g = d[l];
          let p = (d[l + 1] - g) / (2 * e[l]);
          let r = p < 0 ? -Math.hypot(p, 1) : Math.hypot(p, 1);
          d[l] = e[l] / (p + r);
          d[l + 1] = e[l] * (p + r);
          const seguinte = d[l + 1];
          const h = g - d[l];
          for (let i = l + 2; i < n; i++) d[i] -= h;
          deslocamento += h;
          p = d[m];
          let [c, c2, c3, s, s2] = [1, 1, 1, 0, 0];
          const antigo = e[l + 1];
          for (let i = m - 1; i >= l; i--) {
            c3 = c2;
            c2 = c;
            s2 = s;
            const a = c * e[i];
            const b = c * p;
            r = Math.hypot(p, e[i]);
            e[i + 1] = s * r;
            s = e[i] / r;
            c = p / r;
            p = c * d[i] - s * a;
            d[i + 1] = b + s * (c * a + s * d[i]);
            for (let k = i * n; k < (i + 1) * n; k++) {
              const x = vetores[k + n];
              const y = vetores[k];
              vetores[k + n] = s * y + c * x;
              vetores[k] = c * y - s * x;
            }
          }
          p = (-s * s2 * c3 * antigo * e[l]) / seguinte;
          e[l] = s * p;
          d[l] = c * p;
        } while (Math.abs(e[l]) > pequeno);
      }
      d[l] += deslocamento;
      e[l] = 0;
    }
    return { valores: d, vetores };
  }

  function binomial(n, k) {
    let valor = 1;
    for (let i = 0; i < k; i++) valor = (valor * (n - i)) / (i + 1);
    return Math.round(valor);
  }

  // n H equivalentes valem por uma soma de spins maiores: 3 H são um spin 3/2 e dois spins 1/2.
  // Devolve [{ dobro, vezes }], em que `dobro` é 2S.
  function compostos(n) {
    const lista = [];
    for (let k = 0; 2 * k <= n; k++) {
      lista.push({ dobro: n - 2 * k, vezes: binomial(n, k) - (k ? binomial(n, k - 1) : 0) });
    }
    return lista;
  }

  // Linhas de um conjunto de spins S. `observados` são os índices cujas linhas interessam.
  // A área sai sem normalizar.
  function resolver(freq, dobros, J, observados, receber) {
    const N = freq.length;
    // Cada estado é a lista dos 2m, guardada como um número de base mista.
    const pesos = [];
    let total = 1;
    for (const dobro of dobros) {
      pesos.push(total);
      total *= dobro + 1;
    }
    const m2 = (estado, i) => 2 * (Math.floor(estado / pesos[i]) % (dobros[i] + 1)) - dobros[i];
    // Elemento de matriz de S+ entre m e m + 1, com tudo em dobro.
    const subir = (i, m) => Math.sqrt(dobros[i] * (dobros[i] + 2) - m * (m + 2)) / 2;

    // Blocos de mesmo spin total em z: o hamiltoniano não mistura um com o outro.
    const blocos = Array.from({ length: dobros.reduce((a, b) => a + b, 0) + 1 }, () => []);
    const posicao = new Int32Array(total);
    for (let estado = 0; estado < total; estado++) {
      let nivel = 0;
      for (let i = 0; i < N; i++) nivel += (m2(estado, i) + dobros[i]) / 2;
      posicao[estado] = blocos[nivel].length;
      blocos[nivel].push(estado);
    }

    const niveis = blocos.map((estados) => {
      const n = estados.length;
      const H = new Float64Array(n * n);
      estados.forEach((estado, a) => {
        for (let i = 0; i < N; i++) {
          const mi = m2(estado, i);
          H[a * n + a] += (freq[i] * mi) / 2;
          for (let j = 0; j < N; j++) {
            if (i === j || !J[i][j]) continue;
            const mj = m2(estado, j);
            if (i < j) H[a * n + a] += (J[i][j] * mi * mj) / 4;
            if (mi === dobros[i] || mj === -dobros[j]) continue;
            // i sobe e j desce. O par (j, i) preenche o outro lado da diagonal.
            const b = posicao[estado + pesos[i] - pesos[j]];
            H[b * n + a] += (J[i][j] / 2) * subir(i, mi) * subir(j, mj - 2);
          }
        }
      });
      return { estados, n, ...diagonalizar(H, n) };
    });

    for (let nivel = 1; nivel < niveis.length; nivel++) {
      const [baixo, alto] = [niveis[nivel - 1], niveis[nivel]];
      // Momento de transição de cada spin entre os autoestados dos dois blocos.
      const momentos = freq.map((_, i) => {
        const meio = new Float64Array(alto.n * baixo.n);
        alto.estados.forEach((estado, a) => {
          const m = m2(estado, i);
          if (m === -dobros[i]) return;
          const b = posicao[estado - pesos[i]];
          const peso = subir(i, m - 2);
          for (let p = 0; p < alto.n; p++) meio[p * baixo.n + b] += alto.vetores[p * alto.n + a] * peso;
        });
        return meio;
      });
      const soma = new Float64Array(alto.n * baixo.n);
      for (const momento of momentos) for (let k = 0; k < soma.length; k++) soma[k] += momento[k];
      for (let p = 0; p < alto.n; p++) {
        for (let q = 0; q < baixo.n; q++) {
          const projetar = (momento) => {
            let x = 0;
            for (let k = 0; k < baixo.n; k++) x += momento[p * baixo.n + k] * baixo.vetores[q * baixo.n + k];
            return x;
          };
          const tudo = projetar(soma);
          if (Math.abs(tudo) < 1e-9) continue;
          const hz = alto.valores[p] - baixo.valores[q];
          for (const i of observados) receber(hz, tudo * projetar(momentos[i]), i);
        }
      }
    }
  }

  // Resolve os grupos `membros` juntos e devolve as linhas dos `observados` (posições em `membros`).
  function resolverGrupos(membros, observados, grupos, J, campo) {
    const linhas = [];
    const freq = membros.map((g) => grupos[g].delta * campo);
    // Só as diferenças de frequência importam. Tirar a média mantém as contas precisas.
    const centro = freq.reduce((a, b) => a + b, 0) / freq.length;
    const relativas = freq.map((f) => f - centro);
    const Js = membros.map((a) => membros.map((b) => (a === b ? 0 : J[a][b])));
    const nucleos = membros.reduce((soma, g) => soma + grupos[g].n, 0);
    const opcoes = membros.map((g) => compostos(grupos[g].n));
    const combinar = (dobros, vezes) => {
      const i = dobros.length;
      if (i < membros.length) {
        for (const { dobro, vezes: v } of opcoes[i]) combinar([...dobros, dobro], vezes * v);
        return;
      }
      const escala = (vezes * 2) / 2 ** nucleos;
      resolver(relativas, dobros, Js, observados, (hz, area, o) => {
        if (Math.abs(area * escala) > AREA_MINIMA) linhas.push({ hz: hz + centro, area: area * escala, grupo: membros[o] });
      });
    };
    combinar([], 1);
    return linhas;
  }

  const estados = (membros, grupos) => membros.reduce((produto, g) => produto * (grupos[g].n + 1), 1);

  // Os grupos ligados por J, direta ou indiretamente.
  function componentes(grupos, J) {
    const vistos = new Set();
    return grupos.flatMap((_, inicio) => {
      if (vistos.has(inicio)) return [];
      vistos.add(inicio);
      const membros = [inicio];
      for (const a of membros) {
        grupos.forEach((_, b) => {
          if (a === b || !J[a][b] || vistos.has(b)) return;
          vistos.add(b);
          membros.push(b);
        });
      }
      return [membros];
    });
  }

  // Os grupos que mais afetam `alvo`: primeiro os de J direto, depois os vizinhos deles, que
  // pesam mais quanto mais forte é a mistura do intermediário com o alvo.
  function pedacoDe(alvo, componente, grupos, J, campo) {
    const mistura = (k) =>
      Math.min(1, (3 * Math.abs(J[alvo][k])) / Math.abs((grupos[alvo].delta - grupos[k].delta) * campo || 1e-9));
    const membros = [alvo];
    for (;;) {
      let melhor = null;
      let maior = 0;
      for (const g of componente) {
        if (membros.includes(g) || estados([...membros, g], grupos) > PEDACO_ATE) continue;
        const peso = Math.max(...membros.map((k) => Math.abs(J[k][g]) * (k === alvo ? 10 : mistura(k) + 0.1)));
        if (peso > maior) [melhor, maior] = [g, peso];
      }
      if (melhor === null) return membros;
      membros.push(melhor);
    }
  }

  // Divide cada linha como a regra n + 1 faz com um vizinho de n H.
  const dividir = (linhas, n, j) =>
    linhas.flatMap((linha) =>
      Array.from({ length: n + 1 }, (_, k) => ({
        ...linha,
        hz: linha.hz + (k - n / 2) * j,
        area: (linha.area * binomial(n, k)) / 2 ** n,
      }))
    );

  // `grupos`: [{ delta, n }], em que os n H são magneticamente equivalentes. `J`: matriz simétrica,
  // em Hz. `campo` em MHz. As áreas de um grupo somam n; uma linha de sistema forte pode ter
  // área negativa em um grupo e positiva em outro, e só a soma delas aparece no espectro.
  function linhas(grupos, J, campo, { completoAte = COMPLETO_ATE } = {}) {
    conferir(grupos, J, campo);
    let aproximado = false;
    const todas = componentes(grupos, J).flatMap((componente) => {
      if (estados(componente, grupos) <= completoAte) {
        return resolverGrupos(componente, componente.map((_, i) => i), grupos, J, campo);
      }
      aproximado = true;
      return componente.flatMap((alvo) => {
        const pedaco = pedacoDe(alvo, componente, grupos, J, campo);
        const deFora = componente.filter((g) => !pedaco.includes(g) && J[alvo][g]);
        return deFora.reduce(
          (achadas, g) => dividir(achadas, grupos[g].n, J[alvo][g]),
          resolverGrupos(pedaco, [0], grupos, J, campo)
        );
      });
    });
    return { linhas: todas, aproximado };
  }

  // Soma das linhas com forma lorentziana. `largura` em Hz, à meia altura; `de` e `ate` em ppm.
  function curva(linhas, { campo, largura, de, ate, pontos }) {
    // Junta as linhas em casas bem menores que a largura, repartindo cada uma entre as duas vizinhas.
    const casa = largura / 50;
    const casas = new Map();
    const somar = (k, area) => casas.set(k, (casas.get(k) ?? 0) + area);
    for (const { hz, area } of linhas) {
      const k = Math.floor(hz / casa);
      const parte = hz / casa - k;
      somar(k, area * (1 - parte));
      somar(k + 1, area * parte);
    }
    const y = new Float64Array(pontos);
    const inicio = de * campo;
    const passo = ((ate - de) * campo) / (pontos - 1);
    // Com pontos afastados, o meio da linha pode cair entre dois deles, e a altura e a integral sairiam erradas.
    // Aí cada ponto recebe a média da linha no seu intervalo, que conserva a área.
    const media = Math.abs(passo) > largura / 8;
    for (const [k, area] of casas) {
      const altura = (2 * area) / (Math.PI * largura);
      if (Math.abs(altura) < 1e-12) continue;
      if (media) {
        const angulo = (p) => Math.atan((2 * (inicio + (p - 0.5) * passo - k * casa)) / largura);
        const fator = area / (Math.PI * passo);
        let antes = angulo(0);
        for (let p = 0; p < pontos; p++) {
          const depois = angulo(p + 1);
          y[p] += fator * (depois - antes);
          antes = depois;
        }
        continue;
      }
      for (let p = 0; p < pontos; p++) {
        const x = (2 * (inicio + p * passo - k * casa)) / largura;
        y[p] += altura / (1 + x * x);
      }
    }
    return y;
  }

  return { linhas, curva, ErroDeSistema };
})();

// Cargas pontuais: campo, potencial, força, energia, linhas e curvas. Tudo no SI; y cresce para cima. Não toca na página.
const Calculo = (() => {
  const EPS0 = 8.8541878188e-12;
  const K = 8.9875517862e9;
  const CARGA_E = 1.602176634e-19;
  const MASSA_U = 1.66053906892e-27;
  const AVOGADRO = 6.02214076e23;
  const { hypot, atan2, PI } = Math;

  function campo(cargas, x, y) {
    let ex = 0;
    let ey = 0;
    for (const carga of cargas) {
      const dx = x - carga.x;
      const dy = y - carga.y;
      const r = hypot(dx, dy);
      const parte = K * carga.q / (r * r * r);
      ex += parte * dx;
      ey += parte * dy;
    }
    return [ex, ey];
  }

  function potencial(cargas, x, y) {
    let soma = 0;
    for (const carga of cargas) soma += K * carga.q / hypot(x - carga.x, y - carga.y);
    return soma;
  }

  // A força de cada outra carga sobre a carga j.
  function forcasNaCarga(cargas, j) {
    const alvo = cargas[j];
    return cargas.flatMap((outra, i) => {
      if (i === j) return [];
      const dx = alvo.x - outra.x;
      const dy = alvo.y - outra.y;
      const r = hypot(dx, dy);
      const comSinal = K * alvo.q * outra.q / (r * r);
      return [{ i, r, modulo: Math.abs(comSinal), repele: comSinal > 0, fx: comSinal * dx / r, fy: comSinal * dy / r }];
    });
  }

  function forca(cargas, j) {
    const partes = forcasNaCarga(cargas, j);
    const fx = partes.reduce((soma, parte) => soma + parte.fx, 0);
    const fy = partes.reduce((soma, parte) => soma + parte.fy, 0);
    const maior = partes.reduce((soma, parte) => soma + parte.modulo, 0);
    const modulo = hypot(fx, fy);
    // Restos de arredondamento não podem virar uma força com direção.
    const nula = modulo <= 1e-9 * maior;
    return { fx: nula ? 0 : fx, fy: nula ? 0 : fy, modulo: nula ? 0 : modulo, angulo: nula ? 0 : atan2(fy, fx) * 180 / PI, nula, partes };
  }

  function energia(cargas) {
    const pares = [];
    for (let j = 1; j < cargas.length; j++) {
      for (let i = 0; i < j; i++) {
        const r = hypot(cargas[i].x - cargas[j].x, cargas[i].y - cargas[j].y);
        pares.push({ i, j, r, u: K * cargas[i].q * cargas[j].q / r });
      }
    }
    return { pares, total: pares.reduce((soma, par) => soma + par.u, 0) };
  }

  const maisPerto = (cargas, x, y) => {
    let melhor = null;
    let distancia = Infinity;
    for (const carga of cargas) {
      const r = hypot(x - carga.x, y - carga.y);
      if (r < distancia) {
        distancia = r;
        melhor = carga;
      }
    }
    return { carga: melhor, distancia };
  };

  // Uma linha de campo a partir de (x, y), por Runge-Kutta de ordem 4 no comprimento. sentido: 1 segue E; -1 volta.
  function seguirLinha(cargas, x, y, sentido, opcoes) {
    const { passo, raio, limites, minimo } = opcoes;
    const largura = limites.x1 - limites.x0;
    const altura = limites.y1 - limites.y0;
    const pontos = [[x, y]];
    const direcao = (px, py) => {
      const [ex, ey] = campo(cargas, px, py);
      const modulo = hypot(ex, ey);
      if (!(modulo > minimo)) return null;
      return [sentido * ex / modulo, sentido * ey / modulo];
    };
    for (let n = 0; n < 6000; n++) {
      const { distancia } = maisPerto(cargas, x, y);
      const h = Math.min(passo, 0.2 * distancia);
      const a = direcao(x, y);
      const b = a && direcao(x + a[0] * h / 2, y + a[1] * h / 2);
      const c = b && direcao(x + b[0] * h / 2, y + b[1] * h / 2);
      const d = c && direcao(x + c[0] * h, y + c[1] * h);
      if (!d) return { pontos, chegou: null };
      x += h * (a[0] + 2 * b[0] + 2 * c[0] + d[0]) / 6;
      y += h * (a[1] + 2 * b[1] + 2 * c[1] + d[1]) / 6;
      pontos.push([x, y]);
      const vizinha = maisPerto(cargas, x, y);
      if (vizinha.distancia < raio(vizinha.carga) && vizinha.carga.q * sentido < 0) return { pontos, chegou: vizinha.carga };
      const longe = x < limites.x0 - largura * 3 || x > limites.x1 + largura * 3 || y < limites.y0 - altura * 3 || y > limites.y1 + altura * 3;
      if (longe) return { pontos, chegou: null };
    }
    return { pontos, chegou: null };
  }

  // Quantas linhas cabem a cada carga: proporcionais ao módulo, no mínimo 4.
  function quantasLinhas(cargas, porCarga = 24) {
    const maior = Math.max(...cargas.map(carga => Math.abs(carga.q)));
    return cargas.map(carga => Math.max(4, Math.round(porCarga * Math.abs(carga.q) / maior)));
  }

  // opcoes: passo máximo, raio(carga), limites { x0, x1, y0, y1 }, porCarga.
  function linhasDeCampo(cargas, opcoes) {
    if (!cargas.length) return [];
    const lado = opcoes.limites.x1 - opcoes.limites.x0;
    const total = cargas.reduce((soma, carga) => soma + Math.abs(carga.q), 0);
    const tudo = { ...opcoes, minimo: 1e-7 * K * total / (lado * lado) };
    const quantas = quantasLinhas(cargas, opcoes.porCarga);
    const chegadas = new Map(cargas.map(carga => [carga, []]));
    const linhas = [];
    const sair = (carga, angulo, sentido) => {
      const r = opcoes.raio(carga);
      const linha = seguirLinha(cargas, carga.x + r * Math.cos(angulo), carga.y + r * Math.sin(angulo), sentido, tudo);
      if (linha.pontos.length < 3) return;
      if (linha.chegou) {
        const [x, y] = linha.pontos[linha.pontos.length - 1];
        chegadas.get(linha.chegou).push(atan2(y - linha.chegou.y, x - linha.chegou.x));
      }
      if (sentido < 0) linha.pontos.reverse();
      linhas.push(linha.pontos);
    };
    cargas.forEach((carga, i) => {
      if (carga.q <= 0) return;
      for (let n = 0; n < quantas[i]; n++) sair(carga, 2 * PI * (n + 0.5) / quantas[i], 1);
    });
    cargas.forEach((carga, i) => {
      if (carga.q >= 0) return;
      // As vagas em ângulos iguais que nenhuma linha ocupou.
      const vagas = Array.from({ length: quantas[i] }, (_, n) => 2 * PI * (n + 0.5) / quantas[i]);
      for (const angulo of chegadas.get(carga)) {
        if (!vagas.length) break;
        const afastado = vaga => Math.abs(atan2(Math.sin(vaga - angulo), Math.cos(vaga - angulo)));
        const melhor = vagas.reduce((m, vaga, n) => (afastado(vaga) < afastado(vagas[m]) ? n : m), 0);
        vagas.splice(melhor, 1);
      }
      for (const vaga of vagas) sair(carga, vaga, -1);
    });
    return linhas;
  }

  // Potencial em uma grade de pontos, para a mancha de cor, as equipotenciais e o relevo.
  function grade(cargas, limites, passo) {
    const colunas = Math.ceil((limites.x1 - limites.x0) / passo) + 1;
    const linhas = Math.ceil((limites.y1 - limites.y0) / passo) + 1;
    const valores = new Float64Array(colunas * linhas);
    const perto = passo * 0.05;
    for (let j = 0; j < linhas; j++) {
      const y = limites.y0 + j * passo;
      for (let i = 0; i < colunas; i++) {
        const x = limites.x0 + i * passo;
        let soma = 0;
        for (const carga of cargas) soma += K * carga.q / Math.max(perto, hypot(x - carga.x, y - carga.y));
        valores[j * colunas + i] = soma;
      }
    }
    return { x0: limites.x0, y0: limites.y0, passo, colunas, linhas, valores };
  }

  // Quadrados marchantes, com interpolação linear. Devolve curvas, cada uma uma lista de pontos.
  function curvasDeNivel(malha, nivel) {
    const { x0, y0, passo, colunas, linhas, valores } = malha;
    const vizinhos = new Map();
    const pontos = new Map();
    const acima = n => valores[n] > nivel;
    // Cada lado da grade tem um número: par para os deitados, ímpar para os de pé.
    const cruza = (n, dePe) => {
      const chave = 2 * n + (dePe ? 1 : 0);
      if (!pontos.has(chave)) {
        const m = dePe ? n + colunas : n + 1;
        const parte = (nivel - valores[n]) / (valores[m] - valores[n]);
        const x = x0 + (n % colunas) * passo;
        const y = y0 + Math.floor(n / colunas) * passo;
        pontos.set(chave, dePe ? [x, y + parte * passo] : [x + parte * passo, y]);
      }
      return chave;
    };
    const liga = (a, b) => {
      if (!vizinhos.has(a)) vizinhos.set(a, []);
      if (!vizinhos.has(b)) vizinhos.set(b, []);
      vizinhos.get(a).push(b);
      vizinhos.get(b).push(a);
    };
    for (let j = 0; j < linhas - 1; j++) {
      for (let i = 0; i < colunas - 1; i++) {
        const n = j * colunas + i;
        const [a, b, c, d] = [acima(n), acima(n + 1), acima(n + colunas + 1), acima(n + colunas)];
        if (a === b && b === c && c === d) continue;
        const lados = [];
        if (a !== b) lados.push(cruza(n, false));
        if (b !== c) lados.push(cruza(n + 1, true));
        if (c !== d) lados.push(cruza(n + colunas, false));
        if (d !== a) lados.push(cruza(n, true));
        if (lados.length === 2) {
          liga(lados[0], lados[1]);
          continue;
        }
        // Sela: o valor do meio diz quais cantos se juntam.
        const meio = (valores[n] + valores[n + 1] + valores[n + colunas] + valores[n + colunas + 1]) / 4 > nivel;
        if (meio === a) {
          liga(lados[0], lados[1]);
          liga(lados[2], lados[3]);
        } else {
          liga(lados[3], lados[0]);
          liga(lados[1], lados[2]);
        }
      }
    }
    // Costura os pedaços. Primeiro as curvas abertas, a partir das pontas; depois as fechadas.
    const curvas = [];
    const usados = new Set();
    const andar = inicio => {
      const curva = [pontos.get(inicio)];
      usados.add(inicio);
      let atual = inicio;
      for (;;) {
        const proximo = vizinhos.get(atual).find(chave => !usados.has(chave));
        if (proximo === undefined) break;
        usados.add(proximo);
        curva.push(pontos.get(proximo));
        atual = proximo;
      }
      if (curva.length > 2 && vizinhos.get(atual).includes(inicio)) curva.push(curva[0]);
      curvas.push(curva);
    };
    for (const [chave, lista] of vizinhos) if (lista.length === 1 && !usados.has(chave)) andar(chave);
    for (const chave of vizinhos.keys()) if (!usados.has(chave)) andar(chave);
    return curvas;
  }

  function percentil(numeros, parte) {
    const ordenados = Float64Array.from(numeros).sort();
    return ordenados.length ? ordenados[Math.min(ordenados.length - 1, Math.floor(parte * ordenados.length))] : 0;
  }

  // Níveis em razão constante, com valores redondos. O corte perto das cargas evita um borrão de linhas.
  function niveis(cargas, malha, raioDeCorte) {
    const positivos = [];
    const negativos = [];
    malha.valores.forEach((valor, n) => {
      const x = malha.x0 + (n % malha.colunas) * malha.passo;
      const y = malha.y0 + Math.floor(n / malha.colunas) * malha.passo;
      if (maisPerto(cargas, x, y).distancia < raioDeCorte) return;
      if (valor > 0) positivos.push(valor);
      else if (valor < 0) negativos.push(-valor);
    });
    if (!positivos.length && !negativos.length) return [];
    const doisSinais = positivos.length > 8 && negativos.length > 8;
    const quantos = doisSinais ? 4 : 8;
    const todos = [...positivos, ...negativos];
    const alto = Math.max(...[positivos, negativos].filter(lista => lista.length > 8).map(lista => percentil(lista, 0.995)));
    const baixo = percentil(todos, doisSinais ? 0.3 : 0.05);
    const ideal = (alto / Math.max(baixo, alto * 1e-3)) ** (1 / (quantos - 1));
    const razao = [1.25, 1.5, 2, 2.5, 3, 4, 5, 10].reduce((m, r) => (Math.abs(Math.log(r / ideal)) < Math.abs(Math.log(m / ideal)) ? r : m));
    const primeiro = Number((alto / razao ** (quantos - 1)).toPrecision(1));
    const modulos = Array.from({ length: quantos }, (_, n) => primeiro * razao ** n);
    if (!doisSinais) return modulos.map(valor => (positivos.length > negativos.length ? valor : -valor));
    // Dez curvas no máximo: o sinal que ocupa mais o palco fica com uma a mais, de menor módulo.
    const base = Number((primeiro / razao).toPrecision(1));
    const cinco = [0, 1, 2, 3, 4].map(n => base * razao ** n);
    const [mais, menos] = positivos.length > negativos.length ? [cinco, cinco.slice(1)] : [cinco.slice(1), cinco];
    return [...menos.map(valor => -valor).reverse(), 0, ...mais];
  }

  // Pontos com E = 0 nos limites: mínimos de |E|² em uma grade, refinados pelo método de Newton. Até 6.
  function nulos(cargas, limites, raio) {
    if (cargas.length < 2) return [];
    const COLUNAS = 90;
    const passo = (limites.x1 - limites.x0) / COLUNAS;
    const linhas = Math.ceil((limites.y1 - limites.y0) / passo);
    const largura = COLUNAS + 3;
    const modulos = new Float64Array(largura * (linhas + 3));
    for (let j = 0; j < linhas + 3; j++) {
      for (let i = 0; i < largura; i++) {
        const [ex, ey] = campo(cargas, limites.x0 + (i - 1) * passo, limites.y0 + (j - 1) * passo);
        const modulo = hypot(ex, ey);
        modulos[j * largura + i] = Number.isFinite(modulo) ? modulo : Infinity;
      }
    }
    const aceita = 1e-6 * percentil(modulos, 0.5);
    const achados = [];
    for (let j = 1; j < linhas + 2; j++) {
      for (let i = 1; i < largura - 1; i++) {
        const n = j * largura + i;
        const valor = modulos[n];
        const vizinhos = [n - 1, n + 1, n - largura, n + largura, n - largura - 1, n - largura + 1, n + largura - 1, n + largura + 1];
        if (vizinhos.some(m => modulos[m] < valor)) continue;
        const ponto = refinar(cargas, limites.x0 + (i - 1) * passo, limites.y0 + (j - 1) * passo, passo, aceita);
        if (!ponto) continue;
        const [x, y] = ponto;
        const dentro = x >= limites.x0 && x <= limites.x1 && y >= limites.y0 && y <= limites.y1;
        if (!dentro || maisPerto(cargas, x, y).distancia < raio) continue;
        if (achados.some(outro => hypot(outro[0] - x, outro[1] - y) < passo * 0.5)) continue;
        achados.push(ponto);
      }
    }
    return achados.slice(0, 6);
  }

  function refinar(cargas, x, y, passo, aceita) {
    const [inicioX, inicioY] = [x, y];
    for (let n = 0; n < 40; n++) {
      const [ex, ey] = campo(cargas, x, y);
      let [xx, xy, yy] = [0, 0, 0];
      for (const carga of cargas) {
        const dx = x - carga.x;
        const dy = y - carga.y;
        const r2 = dx * dx + dy * dy;
        const parte = K * carga.q / (r2 * r2 * Math.sqrt(r2));
        xx += parte * (r2 - 3 * dx * dx);
        yy += parte * (r2 - 3 * dy * dy);
        xy -= parte * 3 * dx * dy;
      }
      const determinante = xx * yy - xy * xy;
      if (!determinante || !Number.isFinite(determinante)) break;
      let sx = -(ex * yy - ey * xy) / determinante;
      let sy = -(ey * xx - ex * xy) / determinante;
      const tamanho = hypot(sx, sy);
      if (tamanho > passo) {
        sx *= passo / tamanho;
        sy *= passo / tamanho;
      }
      x += sx;
      y += sy;
      if (hypot(x - inicioX, y - inicioY) > 4 * passo) return null;
      if (tamanho < passo * 1e-10) break;
    }
    const [ex, ey] = campo(cargas, x, y);
    return hypot(ex, ey) < aceita ? [x, y] : null;
  }

  // Duas cargas de sinais opostos e módulos diferentes: V = 0 em uma circunferência em volta da menor.
  function circunferenciaZero(a, b) {
    const razao2 = (a.q / b.q) ** 2;
    const d = hypot(b.x - a.x, b.y - a.y);
    const parte = razao2 / (razao2 - 1);
    return { x: a.x + (b.x - a.x) * parte, y: a.y + (b.y - a.y) * parte, raio: d * Math.sqrt(razao2) / Math.abs(razao2 - 1) };
  }

  // O vetor p vai da negativa para a positiva.
  function momentoDipolo(a, b) {
    const [mais, menos] = a.q > 0 ? [a, b] : [b, a];
    const px = mais.q * (mais.x - menos.x);
    const py = mais.q * (mais.y - menos.y);
    return { px, py, modulo: hypot(px, py), d: hypot(mais.x - menos.x, mais.y - menos.y), q: mais.q, mais, menos };
  }

  // O que dá para reconhecer no conjunto, sem depender da tela.
  function reconhecer(cargas) {
    const nomes = [];
    if (cargas.length < 2) return nomes;
    const [a, b] = cargas;
    if (cargas.length === 2 && a.q * b.q < 0) {
      const iguais = Math.abs(a.q + b.q) <= 1e-9 * Math.abs(a.q);
      nomes.push(iguais ? "dipolo" : "circunferencia");
    }
    nomes.push("forcas", "energia");
    if (cargas.some((_, j) => forca(cargas, j).nula)) nomes.push("equilibrio");
    return nomes;
  }

  // Partícula de prova: massa 1 u e carga e, partindo do repouso. Runge-Kutta de ordem 4 com o passo conferido por duas metades.
  // Devolve o caminho inteiro, com tempos, e o maior desvio da energia.
  function trajetoria(cargas, x, y, { raio, limites, duracao }) {
    const razao = CARGA_E / MASSA_U;
    const estado = (px, py, vx, vy) => {
      const [ex, ey] = campo(cargas, px, py);
      return [vx, vy, razao * ex, razao * ey];
    };
    const passoRK = (s, h) => {
      const soma = (k, f) => s.map((valor, n) => valor + k[n] * f);
      const a = estado(...s);
      const b = estado(...soma(a, h / 2));
      const c = estado(...soma(b, h / 2));
      const d = estado(...soma(c, h));
      return s.map((valor, n) => valor + h * (a[n] + 2 * b[n] + 2 * c[n] + d[n]) / 6);
    };
    const energiaDe = s => 0.5 * MASSA_U * (s[2] ** 2 + s[3] ** 2) + CARGA_E * potencial(cargas, s[0], s[1]);
    const largura = limites.x1 - limites.x0;
    const altura = limites.y1 - limites.y0;
    let s = [x, y, 0, 0];
    const inicial = energiaDe(s);
    const referencia = Math.abs(CARGA_E * potencial(cargas, x, y)) || 1;
    const [ex, ey] = campo(cargas, x, y);
    const e0 = hypot(ex, ey);
    const pontos = [{ t: 0, x, y, v: 0 }];
    const escala = K * cargas.reduce((soma, carga) => soma + Math.abs(carga.q), 0) / (largura * largura);
    if (!(e0 > 1e-9 * escala)) return { pontos, fim: "parada", desvio: 0, ritmo: 1 };
    // Um tempo típico: o de cruzar um quarto do palco com a aceleração do ponto de partida.
    const tipico = Math.sqrt(largura / 2 / (razao * e0));
    let h = tipico / 200;
    let t = 0;
    let desvio = 0;
    let fim = "tempo";
    for (let n = 0; n < 60000 && t < duracao * tipico; n++) {
      const inteiro = passoRK(s, h);
      const metade = passoRK(passoRK(s, h / 2), h / 2);
      const erro = hypot(inteiro[0] - metade[0], inteiro[1] - metade[1]) / (1e-7 * largura) + hypot(inteiro[2] - metade[2], inteiro[3] - metade[3]) * tipico / (1e-7 * largura) / 10;
      if (erro > 1) {
        h *= Math.max(0.2, 0.9 * erro ** -0.2);
        continue;
      }
      t += h;
      s = metade;
      h = Math.min(tipico / 40, h * Math.min(2, 0.9 * Math.max(erro, 1e-6) ** -0.2));
      desvio = Math.max(desvio, Math.abs(energiaDe(s) - inicial) / Math.max(referencia, 0.5 * MASSA_U * (s[2] ** 2 + s[3] ** 2)));
      pontos.push({ t, x: s[0], y: s[1], v: hypot(s[2], s[3]) });
      const perto = maisPerto(cargas, s[0], s[1]);
      if (perto.distancia < raio(perto.carga)) {
        fim = "tocou";
        break;
      }
      if (s[0] < limites.x0 - largura * 0.1 || s[0] > limites.x1 + largura * 0.1 || s[1] < limites.y0 - altura * 0.1 || s[1] > limites.y1 + altura * 0.1) {
        fim = "saiu";
        break;
      }
    }
    return { pontos, fim, desvio, ritmo: tipico };
  }

  return {
    EPS0, K, CARGA_E, MASSA_U, AVOGADRO,
    campo, potencial, forca, energia, linhasDeCampo, quantasLinhas, seguirLinha, grade, curvasDeNivel, niveis, percentil,
    nulos, circunferenciaZero, momentoDipolo, reconhecer, trajetoria, maisPerto
  };
})();

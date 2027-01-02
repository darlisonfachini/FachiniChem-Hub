// O fluxo por ângulo sólido, exato em cada triângulo, e as quatro cascas fechadas. Tudo no SI; z aponta para cima.
const Superficie = (() => {
  const EPS0 = 8.8541878188e-12;
  const K = 1 / (4 * Math.PI * EPS0);
  const { sin, cos, PI, abs, hypot, max, min, sqrt, atan2, acos } = Math;
  const [MERIDIANOS, PARALELOS, LADOS_DO_CUBO, LADOS, ANEIS] = [80, 40, 12, 64, 12];
  const FACES = {
    esfera: ["a esfera inteira"],
    massinha: ["a casca inteira"],
    cubo: ["face +x", "face −x", "face +y", "face −y", "face +z", "face −z"],
    cilindro: ["tampa de cima", "tampa de baixo", "lateral"]
  };

  // forma: { tipo, tamanho, altura, a, b, c }. tamanho: raio, ou o lado do cubo. altura: só do cilindro.
  // Distância do centro à casca na direção unitária (x, y, z). As quatro formas têm uma só em cada direção.
  function raio(forma, x, y, z) {
    const { tipo, tamanho } = forma;
    if (tipo === "esfera") return tamanho;
    if (tipo === "cubo") return tamanho / 2 / max(abs(x), abs(y), abs(z));
    if (tipo === "cilindro") return min(tamanho / max(1e-12, hypot(x, y)), forma.altura / 2 / max(1e-12, abs(z)));
    return massinha(forma, acos(max(-1, min(1, z))), atan2(y, x));
  }
  const massinha = ({ tamanho, a, b, c }, teta, fi) => tamanho * (1 + a * sin(2 * teta) * cos(fi) + b * cos(3 * teta) + c * sin(teta) ** 2 * cos(2 * fi));
  function contem(forma, x, y, z) {
    const r = hypot(x, y, z);
    return r === 0 || r < raio(forma, x / r, y / r, z / r);
  }

  // Malha: pos (x, y, z de cada ponto), tri (três pontos por triângulo, em ordem anti-horária vista de fora),
  // face (a de cada triângulo), risco (pares de pontos das linhas visíveis).
  function malha(forma) {
    const pos = [];
    const tri = [];
    const face = [];
    const risco = [];
    // Um pedaço retangular da casca. Com u × v para fora, a ordem dos pontos já sai certa.
    // salta: de quantas em quantas linhas a malha aparece. fecha: a última coluna é a primeira.
    function remendo(numero, nu, nv, ponto, { fecha = false, saltaU = 1, saltaV = 1 } = {}) {
      const base = pos.length / 3;
      const colunas = fecha ? nv : nv + 1;
      for (let i = 0; i <= nu; i++) for (let j = 0; j < colunas; j++) pos.push(...ponto(i, j));
      const id = (i, j) => base + i * colunas + (fecha ? j % nv : j);
      const mesmo = (p, q) => [0, 1, 2].every(k => pos[3 * p + k] === pos[3 * q + k]);
      const junta = (p, q, r) => {
        // Nos polos, um dos lados tem tamanho zero.
        if (mesmo(p, q) || mesmo(q, r) || mesmo(p, r)) return;
        tri.push(p, q, r);
        face.push(numero);
      };
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          junta(id(i, j), id(i + 1, j), id(i + 1, j + 1));
          junta(id(i, j), id(i + 1, j + 1), id(i, j + 1));
        }
      }
      for (let i = 0; i <= nu; i += saltaU) for (let j = 0; j < nv; j++) if (!mesmo(id(i, j), id(i, j + 1))) risco.push(id(i, j), id(i, j + 1));
      for (let j = 0; j < colunas; j += saltaV) for (let i = 0; i < nu; i++) risco.push(id(i, j), id(i + 1, j));
    }
    const { tipo, tamanho } = forma;
    if (tipo === "cubo") {
      const lugar = n => -tamanho / 2 + tamanho * n / LADOS_DO_CUBO;
      const h = tamanho / 2;
      const lados = [(u, v) => [h, u, v], (u, v) => [-h, v, u], (u, v) => [v, h, u], (u, v) => [u, -h, v], (u, v) => [u, v, h], (u, v) => [v, u, -h]];
      lados.forEach((lado, n) => remendo(n, LADOS_DO_CUBO, LADOS_DO_CUBO, (i, j) => lado(lugar(i), lugar(j)), { saltaU: 2, saltaV: 2 }));
    } else if (tipo === "cilindro") {
      const h = forma.altura / 2;
      const volta = Array.from({ length: LADOS }, (_, j) => [cos(2 * PI * j / LADOS), sin(2 * PI * j / LADOS)]);
      const naTampa = n => tamanho * n / ANEIS;
      const op = { fecha: true, saltaU: 3, saltaV: 4 };
      remendo(0, ANEIS, LADOS, (i, j) => [naTampa(i) * volta[j][0], naTampa(i) * volta[j][1], h], op);
      remendo(1, ANEIS, LADOS, (i, j) => [naTampa(ANEIS - i) * volta[j][0], naTampa(ANEIS - i) * volta[j][1], -h], op);
      remendo(2, ANEIS, LADOS, (i, j) => [tamanho * volta[j][0], tamanho * volta[j][1], h - 2 * h * i / ANEIS], op);
    } else {
      remendo(0, PARALELOS, MERIDIANOS, (i, j) => {
        if (i === 0 || i === PARALELOS) return [0, 0, i ? -raio(forma, 0, 0, -1) : raio(forma, 0, 0, 1)];
        const [teta, fi] = [PI * i / PARALELOS, 2 * PI * j / MERIDIANOS];
        const r = tipo === "esfera" ? tamanho : massinha(forma, teta, fi);
        return [r * sin(teta) * cos(fi), r * sin(teta) * sin(fi), r * cos(teta)];
      }, { fecha: true, saltaU: 2, saltaV: 2 });
    }
    const saida = { tipo, pos: Float64Array.from(pos), tri: Uint32Array.from(tri), face: Uint8Array.from(face), risco: Uint32Array.from(risco) };
    saida.area = areas(saida);
    return saida;
  }
  function areas({ pos, tri }) {
    const saida = new Float64Array(tri.length / 3);
    for (let n = 0; n < saida.length; n++) {
      const [a, b, c] = [3 * tri[3 * n], 3 * tri[3 * n + 1], 3 * tri[3 * n + 2]];
      const [ux, uy, uz] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
      const [vx, vy, vz] = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
      saida[n] = hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    return saida;
  }

  // Ângulo sólido de cada triângulo visto do ponto (x, y, z), com sinal: positivo se a linha sai.
  function angulos({ pos, tri }, x, y, z) {
    const saida = new Float64Array(tri.length / 3);
    for (let n = 0; n < saida.length; n++) {
      const [p, q, r] = [3 * tri[3 * n], 3 * tri[3 * n + 1], 3 * tri[3 * n + 2]];
      const ax = pos[p] - x, ay = pos[p + 1] - y, az = pos[p + 2] - z;
      const bx = pos[q] - x, by = pos[q + 1] - y, bz = pos[q + 2] - z;
      const cx = pos[r] - x, cy = pos[r + 1] - y, cz = pos[r + 2] - z;
      const A = sqrt(ax * ax + ay * ay + az * az), B = sqrt(bx * bx + by * by + bz * bz), C = sqrt(cx * cx + cy * cy + cz * cz);
      const triplo = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
      const baixo = A * B * C + (ax * bx + ay * by + az * bz) * C + (ax * cx + ay * cy + az * cz) * B + (bx * cx + by * cy + bz * cz) * A;
      saida[n] = 2 * atan2(triplo, baixo);
    }
    return saida;
  }
  const somar = lista => {
    let soma = 0;
    for (const valor of lista) soma += valor;
    return soma;
  };

  // Ponto da malha mais perto de p: { d, ponto }.
  function perto({ pos, tri }, p) {
    let melhor = { d: Infinity, ponto: null };
    for (let n = 0; n < tri.length; n += 3) {
      const [a, b, c] = [0, 1, 2].map(k => pos.subarray(3 * tri[n + k], 3 * tri[n + k] + 3));
      // Descarta logo o triângulo que não pode ganhar.
      const longe = hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      const lado = max(hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
      if (longe - lado > melhor.d) continue;
      const q = noTriangulo(p, a, b, c);
      const d = hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (d < melhor.d) melhor = { d, ponto: q };
    }
    return melhor;
  }
  const menos = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const ponto = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const anda = (a, u, s, v = u, t = 0) => [a[0] + u[0] * s + v[0] * t, a[1] + u[1] * s + v[1] * t, a[2] + u[2] * s + v[2] * t];
  // O ponto do triângulo mais perto de p, pelas regiões de vértice, aresta e interior.
  function noTriangulo(p, a, b, c) {
    const [ab, ac, ap] = [menos(b, a), menos(c, a), menos(p, a)];
    const [d1, d2] = [ponto(ab, ap), ponto(ac, ap)];
    if (d1 <= 0 && d2 <= 0) return [...a];
    const bp = menos(p, b);
    const [d3, d4] = [ponto(ab, bp), ponto(ac, bp)];
    if (d3 >= 0 && d4 <= d3) return [...b];
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) return anda(a, ab, d1 / (d1 - d3));
    const cp = menos(p, c);
    const [d5, d6] = [ponto(ab, cp), ponto(ac, cp)];
    if (d6 >= 0 && d5 <= d6) return [...c];
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) return anda(a, ac, d2 / (d2 - d6));
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return anda(b, menos(c, b), (d4 - d3) / (d4 - d3 + d5 - d6));
    const soma = va + vb + vc;
    return anda(a, ab, vb / soma, ac, vc / soma);
  }

  // Carga no canto do cubo: o canto, em sinais, ou null.
  function cantoDoCubo(forma, { x, y, z }) {
    if (forma.tipo !== "cubo") return null;
    const h = forma.tamanho / 2;
    const falta = [x, y, z].map(valor => abs(abs(valor) - h));
    return hypot(...falta) < 0.005 * forma.tamanho ? [x, y, z].map(Math.sign) : null;
  }

  // O resultado inteiro. cargas: [{ id, q, x, y, z }].
  // Devolve { porPedaco, porFace, total, dentro (carga), porCarga: [{ id, dentro, partes, canto, sobre }], sobre }.
  // sobre: ids das cargas em cima da casca; aí não há total.
  function resolver(forma, rede, cargas) {
    const quantasFaces = FACES[forma.tipo].length;
    const porPedaco = new Float64Array(rede.tri.length / 3);
    const porFace = new Array(quantasFaces).fill(0);
    let total = 0;
    let dentro = 0;
    const porCarga = cargas.map(carga => {
      const { id, q, x, y, z } = carga;
      const canto = cantoDoCubo(forma, carga);
      if (canto) {
        // Oito cubos iguais dividem a carga: 1/8 para este, em três faces, 1/24 em cada.
        const partes = canto.flatMap((sinal, eixo) => (sinal > 0 ? [[2 * eixo, 0], [2 * eixo + 1, 1 / 24]] : [[2 * eixo, 1 / 24], [2 * eixo + 1, 0]])).sort((m, n) => m[0] - n[0]).map(([, parte]) => parte);
        partes.forEach((parte, face) => { porFace[face] += parte * q / EPS0; });
        for (let n = 0; n < porPedaco.length; n++) porPedaco[n] += partes[rede.face[n]] * q / EPS0 * rede.area[n] / forma.tamanho ** 2;
        total += q / (8 * EPS0);
        dentro += q / 8;
        return { id, canto, partes, parte: 1 / 8, dentro: false, sobre: false };
      }
      const { d, ponto: vizinho } = perto(rede, [x, y, z]);
      if (d < 0.005 * forma.tamanho) return { id, sobre: true, vizinho, dentro: false, partes: null, parte: null };
      const omega = angulos(rede, x, y, z);
      const partes = new Array(quantasFaces).fill(0);
      for (let n = 0; n < omega.length; n++) {
        partes[rede.face[n]] += omega[n] / (4 * PI);
        porPedaco[n] += K * q * omega[n];
      }
      const soma = somar(partes);
      partes.forEach((parte, face) => { porFace[face] += parte * q / EPS0; });
      total += soma * q / EPS0;
      const estaDentro = soma > 0.5;
      if (estaDentro) dentro += q;
      return { id, partes, parte: soma, dentro: estaDentro, sobre: false, vizinho };
    });
    const sobre = porCarga.filter(cada => cada.sobre).map(cada => cada.id);
    return { porPedaco, porFace, total: sobre.length ? null : total, dentro: sobre.length ? null : dentro, porCarga, sobre };
  }

  // O campo da soma das cargas em um ponto, em N/C.
  function campo(cargas, x, y, z) {
    const E = [0, 0, 0];
    for (const carga of cargas) {
      const [dx, dy, dz] = [x - carga.x, y - carga.y, z - carga.z];
      const r = hypot(dx, dy, dz);
      if (r === 0) return null;
      const f = K * carga.q / r ** 3;
      E[0] += f * dx;
      E[1] += f * dy;
      E[2] += f * dz;
    }
    return E;
  }

  // Direções espalhadas por igual em uma esfera (espiral de Fibonacci).
  function direcoes(quantas, giro = 0) {
    return Array.from({ length: quantas }, (_, n) => {
      const z = 1 - (2 * n + 1) / quantas;
      const s = sqrt(max(0, 1 - z * z));
      const fi = n * PI * (3 - sqrt(5)) + giro;
      return [s * cos(fi), s * sin(fi), z];
    });
  }
  // Pontos da casca para as setas do campo, espalhados pela área.
  function pontosDasSetas(forma) {
    const { tipo, tamanho: t } = forma;
    if (tipo === "cubo") {
      const saida = [];
      for (const u of [-1 / 3, 0, 1 / 3]) for (const v of [-1 / 3, 0, 1 / 3]) for (const s of [-0.5, 0.5]) saida.push([s * t, u * t, v * t], [u * t, s * t, v * t], [u * t, v * t, s * t]);
      return saida;
    }
    if (tipo === "cilindro") {
      const saida = [];
      const volta = (n, r, z, giro = 0) => { for (let k = 0; k < n; k++) saida.push([r * cos(2 * PI * (k + giro) / n), r * sin(2 * PI * (k + giro) / n), z]); };
      for (const z of [-0.5, 0.5]) {
        saida.push([0, 0, z * forma.altura]);
        volta(7, 0.62 * t, z * forma.altura);
      }
      [-0.32, 0, 0.32].forEach((z, n) => volta(12, t, z * forma.altura, n / 2));
      return saida;
    }
    return direcoes(60).map(([x, y, z]) => {
      const r = raio(forma, x, y, z);
      return [r * x, r * y, r * z];
    });
  }

  return { EPS0, K, FACES, raio, contem, malha, angulos, somar, perto, cantoDoCubo, resolver, campo, direcoes, pontosDasSetas };
})();

// A lei de Ampère em corte: fios infinitos que furam a tela e uma curva fechada. Unidades do SI.
const Ampere = (() => {
  const { MU0 } = Calculo;
  const { PI, atan2, hypot, cos, sin, sqrt, floor, log } = Math;
  const TRECHOS = 240;

  // B de um fio { x, y, I, R }, com R = 0 para o fio fino. I > 0 sai da tela: B gira no sentido anti-horário.
  function campoDoFio({ x, y, I, R }, px, py) {
    const [dx, dy] = [px - x, py - y];
    const r2 = dx * dx + dy * dy;
    if (!r2) return [0, 0];
    const k = MU0 * I / (2 * PI * (R && r2 < R * R ? R * R : r2));
    return [-k * dy, k * dx];
  }
  function campo(fios, px, py) {
    let [bx, by] = [0, 0];
    for (const fio of fios) {
      const b = campoDoFio(fio, px, py);
      bx += b[0];
      by += b[1];
    }
    return [bx, by];
  }
  // As linhas de B são as curvas em que esta função é constante.
  function potencial(fios, px, py) {
    let A = 0;
    for (const { x, y, I, R } of fios) {
      const r = hypot(px - x, py - y) || 1e-9;
      A -= MU0 * I / (2 * PI) * (R && r < R ? log(R) + (r * r / (R * R) - 1) / 2 : log(r));
    }
    return A;
  }

  // Os 8 pontos do elástico viram um polígono de 240 trechos. reta: lados retos; senão, uma curva lisa que passa por todos.
  function poligono(pontos, reta) {
    const n = pontos.length;
    const cada = TRECHOS / n;
    return Array.from({ length: TRECHOS }, (_, i) => {
      const k = floor(i / cada);
      const t = i / cada - k;
      const [a, b, c, d] = [-1, 0, 1, 2].map(salto => pontos[(k + salto + n) % n]);
      if (reta) return [b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t];
      return [0, 1].map(e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t));
    });
  }
  // O ângulo que cada trecho varre, visto do fio, em (−π, π].
  function angulo(a, b, x, y) {
    const [ax, ay, bx, by] = [a[0] - x, a[1] - y, b[0] - x, b[1] - y];
    return atan2(ax * by - ay * bx, ax * bx + ay * by);
  }
  const voltas = (curva, x, y) => Math.round(curva.reduce((total, a, n) => total + angulo(a, curva[(n + 1) % curva.length], x, y), 0) / (2 * PI));

  function distancia(curva, x, y) {
    let menor = Infinity;
    curva.forEach((a, n) => {
      const b = curva[(n + 1) % curva.length];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      menor = Math.min(menor, hypot(x - a[0] - t * dx, y - a[1] - t * dy));
    });
    return menor;
  }
  // Um fio grosso cortado pela curva vira 200 fios finos em 8 anéis. A corrente de cada anel segue a área dele.
  function filamentos({ x, y, I, R }) {
    const ANEIS = 8;
    const saida = [];
    const quantos = [3, 9, 16, 22, 28, 34, 41, 47];
    for (let n = 0; n < ANEIS; n++) {
      const r = R * sqrt(((n / ANEIS) ** 2 + ((n + 1) / ANEIS) ** 2) / 2);
      const parte = (2 * n + 1) / (ANEIS * ANEIS);
      for (let k = 0; k < quantos[n]; k++) {
        const fi = 2 * PI * (k + 0.5 * (n % 2)) / quantos[n];
        saida.push({ x: x + r * cos(fi), y: y + r * sin(fi), I: I * parte / quantos[n], R: 0 });
      }
    }
    return saida;
  }

  // Devolve { soma, dentro, porTrecho, cortados, emCima }. "emCima" é o fio que a curva toca, se houver.
  function circular(fios, curva, folga) {
    const porTrecho = new Float64Array(curva.length);
    let dentro = 0;
    let emCima = null;
    const cortados = [];
    for (const fio of fios) {
      const longe = distancia(curva, fio.x, fio.y);
      if (!fio.R && longe < folga) emCima = fio;
      const corta = fio.R > 0 && longe < fio.R;
      if (corta) cortados.push(fio);
      for (const cada of corta ? filamentos(fio) : [fio]) {
        const k = MU0 * cada.I / (2 * PI);
        curva.forEach((a, n) => { porTrecho[n] += k * angulo(a, curva[(n + 1) % curva.length], cada.x, cada.y); });
        dentro += cada.I * voltas(curva, cada.x, cada.y);
      }
    }
    return { soma: porTrecho.reduce((a, b) => a + b, 0), dentro, porTrecho, cortados, emCima };
  }

  // Curvas de nível de uma função em uma grade, para as linhas de B: [[[x, y], [x, y]], …] por nível.
  function niveis(funcao, { x0, x1, y0, y1 }, nx, ny, quantos) {
    const valores = Array.from({ length: (nx + 1) * (ny + 1) }, (_, n) => funcao(x0 + (x1 - x0) * (n % (nx + 1)) / nx, y0 + (y1 - y0) * floor(n / (nx + 1)) / ny));
    const ordem = [...valores].sort((a, b) => a - b);
    // Metade dos níveis segue os quantis; as outras, valores iguais: assim aparecem linhas perto e longe dos fios.
    const [baixo, alto] = [ordem[floor(ordem.length * 0.002)], ordem[floor(ordem.length * 0.998)]];
    const alvos = Array.from({ length: quantos }, (_, n) => {
      const parte = (n + 0.5) / quantos;
      return (ordem[floor(parte * ordem.length)] + baixo + (alto - baixo) * parte) / 2;
    });
    const X = i => x0 + (x1 - x0) * i / nx;
    const Y = j => y0 + (y1 - y0) * j / ny;
    return alvos.map(alvo => {
      const trechos = [];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const v = [valores[j * (nx + 1) + i], valores[j * (nx + 1) + i + 1], valores[(j + 1) * (nx + 1) + i + 1], valores[(j + 1) * (nx + 1) + i]];
        const cantos = [[X(i), Y(j)], [X(i + 1), Y(j)], [X(i + 1), Y(j + 1)], [X(i), Y(j + 1)]];
        const cortes = [];
        for (let k = 0; k < 4; k++) {
          const m = (k + 1) % 4;
          if ((v[k] < alvo) === (v[m] < alvo)) continue;
          const t = (alvo - v[k]) / (v[m] - v[k]);
          cortes.push([cantos[k][0] + (cantos[m][0] - cantos[k][0]) * t, cantos[k][1] + (cantos[m][1] - cantos[k][1]) * t]);
        }
        for (let k = 0; k + 1 < cortes.length; k += 2) trechos.push([cortes[k], cortes[k + 1]]);
      }
      return trechos;
    });
  }
  return { TRECHOS, campo, campoDoFio, potencial, poligono, voltas, distancia, circular, filamentos, niveis };
})();

// As linhas de B e a limalha: onde passam, para onde apontam. Nada aqui desenha.
const Linhas = (() => {
  const { soma, vezes, escalar, modulo } = Vetores;
  const { sqrt, min, max, hypot, log, floor, abs } = Math;
  const PASSOS = 6000;

  // De onde saem as linhas de cada objeto: pontos no corte, espaçados pelo fluxo.
  function sementes(o, normal) {
    const [u, v, w] = Calculo.base(o.eixo);
    // A direção do corte que é perpendicular ao eixo.
    let lado = Vetores.vetorial(normal, w);
    lado = modulo(lado) < 0.3 ? u : Vetores.unitario(lado);
    const em = (a, z = 0) => soma(o.c, vezes(lado, a), vezes(w, z));
    if (o.tipo === "fio") {
      const alto = abs(escalar(normal, w)) > 0.7 ? [0] : [-0.22 * o.L, 0.22 * o.L];
      return alto.flatMap(z => Array.from({ length: alto.length > 1 ? 6 : 8 }, (_, n) => em(0.04 * o.L * 1.42 ** n, z)));
    }
    if (o.tipo === "toroide") return [[-0.7, 0], [-0.35, 0], [0, 0], [0.35, 0], [0.7, 0], [0, 0.6], [0, -0.6], [0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]].map(([a, z]) => em(o.R + a * o.r, z * o.r));
    const raio = o.tipo === "quadrada" ? o.lado / 2 : o.R;
    // Bobinas contrárias não têm fluxo no meio: as linhas saem de cada uma.
    const alturas = o.tipo === "helmholtz" && o.contrario ? [-o.R / 2, o.R / 2] : [0];
    const n = alturas.length > 1 ? 3 : 6;
    return alturas.flatMap(z => Array.from({ length: n }, (_, k) => 0.92 * sqrt((k + 0.4) / n)).flatMap(parte => [em(parte * raio, z), em(-parte * raio, z)]));
  }

  // Segue B a partir de p, por Runge-Kutta de 4ª ordem. metal(p): distância ao fio mais próximo.
  function seguir(campo, metal, p, centro, tamanho, sentido = 1) {
    const pontos = [p];
    const lado = q => {
      const B = campo(q);
      const m = modulo(B);
      return m > 0 ? vezes(B, sentido / m) : null;
    };
    let agora = p;
    let andou = 0;
    for (let n = 0; n < PASSOS; n++) {
      const h = max(0.0015 * tamanho, min(0.02 * tamanho, 0.18 * metal(agora)));
      const a = lado(agora);
      const b = a && lado(soma(agora, vezes(a, h / 2)));
      const c = b && lado(soma(agora, vezes(b, h / 2)));
      const d = c && lado(soma(agora, vezes(c, h)));
      if (!d) return { pontos, fim: "nulo" };
      const novo = [0, 1, 2].map(k => agora[k] + h / 6 * (a[k] + 2 * b[k] + 2 * c[k] + d[k]));
      andou += h;
      pontos.push(novo);
      if (n > 5 && andou > 3 * h && hypot(novo[0] - p[0], novo[1] - p[1], novo[2] - p[2]) < max(h / 2, 0.004 * tamanho) && andou > 0.02 * tamanho) return { pontos, fim: "fechou" };
      if (hypot(novo[0] - centro[0], novo[1] - centro[1], novo[2] - centro[2]) > 4 * tamanho) return { pontos, fim: "saiu" };
      agora = novo;
    }
    return { pontos, fim: "limite" };
  }
  // Todas as linhas. Devolve [{ pontos, bicos: [{ p, u }] }], com os pontos já ralos para o desenho.
  function todas(objetos, campo, normal, centro, tamanho) {
    const metais = objetos.map(Calculo.ateOMetal);
    const metal = p => min(...metais.map(cada => cada(p)));
    const saida = [];
    for (const o of objetos) for (const p of sementes(o, normal)) {
      const ida = seguir(campo, metal, p, centro, tamanho);
      let pontos = ida.pontos;
      if (ida.fim === "saiu" || ida.fim === "nulo") pontos = [...seguir(campo, metal, p, centro, tamanho, -1).pontos.reverse(), ...pontos.slice(1)];
      if (pontos.length < 4) continue;
      saida.push({ pontos, bicos: bicos(pontos, tamanho) });
    }
    return saida;
  }
  // Setas ao longo da linha: na partida e depois a cada trecho, só dentro da cena.
  function bicos(pontos, tamanho) {
    const saida = [];
    let andou = 0.3 * tamanho;
    for (let n = 1; n < pontos.length && saida.length < 8; n++) {
      const d = [0, 1, 2].map(k => pontos[n][k] - pontos[n - 1][k]);
      const longe = hypot(...d);
      andou += longe;
      if (andou < 0.55 * tamanho || !longe) continue;
      andou = 0;
      saida.push({ p: pontos[n], u: vezes(d, 1 / longe) });
    }
    return saida;
  }

  // ---- Limalha: uma grade no corte. corte: { p, a, b, normal, A, B }, com a e b os lados e A, B os meios tamanhos.
  function grade({ p, a, b, A, B }, quantas) {
    const passo = sqrt(4 * A * B / quantas);
    const [na, nb] = [max(2, floor(2 * A / passo)), max(2, floor(2 * B / passo))];
    const lugares = [];
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) lugares.push(soma(p, vezes(a, (i - (na - 1) / 2) * passo), vezes(b, (j - (nb - 1) / 2) * passo)));
    return { lugares, passo };
  }
  // Direção e brilho (0 a 1) de cada agulha, com o brilho por log|B| entre os percentis 5 e 95.
  function orientar(lugares, campo, metal, folga) {
    const modulos = new Float64Array(lugares.length);
    const lados = lugares.map((p, n) => {
      if (metal(p) < folga) return null;
      const B = campo(p);
      const m = modulo(B);
      modulos[n] = m;
      return m > 0 ? vezes(B, 1 / m) : null;
    });
    const ordem = [...modulos].filter(m => m > 0).sort((x, y) => x - y);
    const [pouco, alto] = ordem.length ? [ordem[floor(0.05 * (ordem.length - 1))], ordem[floor(0.95 * (ordem.length - 1))]] : [0, 0];
    // Longe de um toroide, B é milhões de vezes menor: sem este piso, o quase nada tomaria a escala toda.
    const baixo = max(pouco, alto / 1000);
    const vao = log(alto / baixo) || 1;
    return { lados, baixo, alto, brilhos: Array.from(modulos, m => (m > 0 ? min(1, max(0, log(m / baixo) / vao)) : 0)) };
  }
  return { sementes, seguir, todas, grade, orientar };
})();

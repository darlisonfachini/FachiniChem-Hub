// O caminho de cada condutor no espaço, no sentido da corrente positiva: para o desenho, os pontinhos e o clique.
const Curvas = (() => {
  const { PI, cos, sin, min, max } = Math;
  const { soma, vezes } = Vetores;
  const VOLTAS = 36; // no máximo tantas voltas desenhadas

  // Devolve [{ pontos, fechado }], em metros. alcance: até onde vai um fio infinito.
  function de(o, alcance) {
    const [u, v, w] = Calculo.base(o.eixo);
    const em = (a, b, z) => soma(o.c, vezes(u, a), vezes(v, b), vezes(w, z));
    const roda = (raio, z, n = 64) => ({ pontos: Array.from({ length: n }, (_, k) => em(raio * cos(2 * PI * k / n), raio * sin(2 * PI * k / n), z)), fechado: true });
    if (o.tipo === "fio") {
      const meia = o.infinito ? alcance : o.L / 2;
      return [{ pontos: [em(0, 0, -meia), em(0, 0, meia)], fechado: false }];
    }
    if (o.tipo === "espira") return [roda(o.R, 0)];
    if (o.tipo === "helmholtz") {
      const segunda = roda(o.R, o.R / 2);
      if (o.contrario) segunda.pontos.reverse();
      return [roda(o.R, -o.R / 2), segunda];
    }
    if (o.tipo === "quadrada") return [{ pontos: Calculo.cantosDe(o), fechado: true }];
    const n = o.N <= VOLTAS ? o.N : VOLTAS;
    if (o.tipo === "solenoide") {
      if (n === 1) return [roda(o.R, 0)];
      const passos = 28;
      return [{ pontos: Array.from({ length: n * passos + 1 }, (_, k) => {
        const fi = 2 * PI * k / passos;
        return em(o.R * cos(fi), o.R * sin(fi), o.L * (k / (n * passos) - 0.5));
      }), fechado: false }];
    }
    // Toroide: o fio gira no tubo enquanto dá a volta.
    const passos = 18;
    return [{ pontos: Array.from({ length: n * passos }, (_, k) => {
      const volta = 2 * PI * k / (n * passos);
      const gira = 2 * PI * k / passos;
      const r = o.R - o.r * cos(gira);
      return em(r * cos(volta), r * sin(volta), o.r * sin(gira));
    }), fechado: true }];
  }
  const naTela = o => (["solenoide", "toroide"].includes(o.tipo) ? min(o.N, VOLTAS) : 1);
  // O raio do fio desenhado, que cresce quando há menos voltas na tela que na conta.
  function raio(o) {
    const n = naTela(o);
    const grande = Calculo.tamanhoDe(o);
    if (o.tipo === "solenoide") return min(0.011 * max(o.L, 2 * o.R), 0.09 * o.R, 0.32 * o.L / n || Infinity);
    if (o.tipo === "toroide") return min(0.011 * grande, 0.09 * o.r, 0.3 * 2 * PI * (o.R - o.r) / n);
    return 0.011 * grande;
  }
  // n pontos igualmente espaçados ao longo de uma curva, adiantados de fase (0 a 1).
  function andar({ pontos, fechado }, n, fase) {
    const todos = fechado ? [...pontos, pontos[0]] : pontos;
    const total = todos.length - 1;
    return Array.from({ length: n }, (_, k) => {
      const x = (((k + fase) / n) % 1 + 1) % 1 * total;
      const i = Math.floor(x);
      return todos[i].map((valor, e) => valor + (todos[i + 1][e] - valor) * (x - i));
    });
  }
  // Os cantos da caixa que contém o objeto, para enquadrar.
  function caixa(o) {
    const [u, v, w] = Calculo.base(o.eixo);
    const [a, z] = { fio: [0.45 * o.L, 0.5 * o.L], espira: [o.R * 1.5, o.R], quadrada: [o.lado * 0.75, o.lado * 0.5], solenoide: [max(2.6 * o.R, 0.36 * o.L), 0.62 * o.L + o.R], helmholtz: [1.5 * o.R, 1.15 * o.R], toroide: [1.25 * (o.R + o.r), 0.5 * o.R] }[o.tipo];
    return [0, 1, 2, 3, 4, 5, 6, 7].map(n => soma(o.c, vezes(u, n & 1 ? a : -a), vezes(v, n & 2 ? a : -a), vezes(w, n & 4 ? z : -z)));
  }
  return { de, raio, andar, caixa, naTela };
})();

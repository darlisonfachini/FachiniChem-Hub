// Contas com vetores de três componentes, [x, y, z].
const Vetores = (() => {
  const soma = (...vetores) => [0, 1, 2].map(k => vetores.reduce((total, v) => total + v[k], 0));
  const vezes = (v, n) => [v[0] * n, v[1] * n, v[2] * n];
  const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vetorial = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const modulo = v => Math.hypot(...v);
  const unitario = v => (modulo(v) ? vezes(v, 1 / modulo(v)) : [0, 0, 0]);
  return { soma, vezes, escalar, vetorial, modulo, unitario };
})();

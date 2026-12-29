// Cortes do veredito e desvio do ¹H. Medidos por testes/medir/ com moléculas que as previsões não conheciam.
const CORTES = {
  // Sobre a média do custo: "combina" até duvida, "duvidoso" até nao.
  c: { duvida: 1.49, nao: 2.34 },
  cTipo: { duvida: 1.54, nao: 2.41 },
  h: { duvida: 1.1, nao: 1.79 },
  hInt: { duvida: 1.19, nao: 1.95 },
  cH: { duvida: 1.22, nao: 1.87 },
  cTipoH: { duvida: 1.26, nao: 1.9 },
  fatorH: 1.77, // o ¹H fica fora da faixa além de fatorH · desvio
  // Coeficientes sobre [1, min(largura da faixa, 2), n < 4, raio 0, raio 1, raio 2].
  desvioH: [0.067, 0.142, 0.052, 0.516, 0.098, 0.05],
};

// Corpos carregados: anel, disco, fio e esfera maciça uniforme. Tudo no SI. Não toca na página.
// Em cada um: Q é a carga, tamanho é o raio (ou o comprimento do fio) e distancia vai do centro ao ponto P.
const Corpos = (() => {
  const { K } = Calculo;
  const { hypot, sqrt, asinh, abs } = Math;

  const LISTA = {
    anel: {
      nome: "Anel", medida: "Raio R", letra: "R", eixo: "z", lugar: "no eixo",
      campo: (Q, R, z) => K * Q * z / (z * z + R * R) ** 1.5,
      potencial: (Q, R, z) => K * Q / hypot(z, R)
    },
    disco: {
      nome: "Disco", medida: "Raio R", letra: "R", eixo: "z", lugar: "no eixo",
      // σ/(2ε₀) = 2kQ/R². A diferença 1 − z/√(z² + R²) é escrita sem subtração, para não perder algarismos de longe.
      campo(Q, R, z) {
        // No plano do disco (z = 0) vale o lado de cima, como na fórmula: σ/(2ε₀).
        const s = hypot(z, R);
        return (z < 0 ? -1 : 1) * 2 * K * Q / (s * (s + abs(z)));
      },
      potencial: (Q, R, z) => 2 * K * Q / (hypot(z, R) + abs(z))
    },
    fio: {
      nome: "Fio", medida: "Comprimento L", letra: "L", eixo: "d", lugar: "na mediatriz",
      campo: (Q, L, d) => K * Q / (d * sqrt(d * d + L * L / 4)),
      potencial: (Q, L, d) => 2 * K * Q / L * asinh(L / (2 * abs(d)))
    },
    esfera: {
      nome: "Esfera maciça", medida: "Raio R", letra: "R", eixo: "r", lugar: "a partir do centro",
      campo: (Q, R, r) => (r < R ? K * Q * r / R ** 3 : K * Q / (r * r)),
      potencial: (Q, R, r) => (r < R ? K * Q * (3 * R * R - r * r) / (2 * R ** 3) : K * Q / r)
    }
  };

  // Onde o campo do anel é máximo, no eixo.
  const maximoDoAnel = R => R / Math.SQRT2;

  // Quanto o corpo difere de uma carga pontual àquela distância, em fração do campo dela.
  const diferencaDaPontual = (tipo, Q, tamanho, distancia) => abs(LISTA[tipo].campo(Q, tamanho, distancia) / (K * Q / distancia ** 2) - 1);

  return { LISTA, maximoDoAnel, diferencaDaPontual };
})();

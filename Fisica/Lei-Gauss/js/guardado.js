// Confere o que veio guardado no navegador, antes de usar.
const Guardado = (() => {
  const numero = (valor, menor, maior) => typeof valor === "number" && valor >= menor && valor <= maior;
  function serve({ versao, modo, estado }) {
    if (versao !== 1 || !["superficie", "simetria"].includes(modo) || !estado) return false;
    const { superficie, simetria } = estado;
    const { forma, cargas } = superficie;
    return Object.hasOwn(Superficie.FACES, forma.tipo) && numero(forma.tamanho, 0.03, 0.3) && numero(forma.altura, 0.04, 0.34)
      && ["a", "b", "c"].every(chave => numero(forma[chave], 0, 0.25))
      && Array.isArray(cargas) && cargas.length <= 8 && cargas.every(({ id, q, x, y, z }) => /^c\d{1,6}$/.test(id) && numero(q, -5e-9, 5e-9) && [x, y, z].every(valor => numero(valor, -0.3, 0.3)))
      && serveCorpo(simetria);
  }
  function serveCorpo(corpo) {
    const { geometria, pontual, camadas, gaussiana, sigma1, sigma2, distancia } = corpo;
    return Object.hasOwn(Camadas.GEOMETRIAS, geometria) && [pontual, gaussiana, sigma1, sigma2, distancia].every(valor => numero(valor, -1, 10)) && distancia > 0
      && Array.isArray(camadas) && camadas.length <= Camadas.MAXIMO
      && camadas.every(({ tipo, r, rho = 0, n = 0, sigma = 0, carga = 0 }) => ["volume", "casca", "condutor", "vazio"].includes(tipo) && numero(r, 0, 1) && [rho, sigma, carga].every(valor => numero(valor, -1, 1)) && Number.isInteger(n) && numero(n, -1, 4))
      && !Camadas.resolver(corpo).erro;
  }
  return { serve };
})();

// A câmara: arestas finas, réguas em unidade redonda e os campos, em setas ou em ⊙ e ⊗.
const Camara = (() => {
  const L = Lorentz;
  const { max, min, abs, ceil } = Math;
  const [ARESTA, MARCA, CAMPO_B, CAMPO_E] = ["#4b4843", "#8a857e", "#77726c", "#5f86a0"];
  const NOMES = ["x", "y", "z"];
  const UNIDADES = [["m", 1], ["cm", 0.01], ["mm", 1e-3], ["µm", 1e-6], ["nm", 1e-9]];
  const unidadeDe = tamanho => UNIDADES.find(([, fator]) => tamanho >= 2 * fator) || UNIDADES.at(-1);

  // Uma caixa com folga em volta dos pontos. Nenhum lado fica fino demais.
  function caber(pontos, normal, folga = 0.12) {
    const a = [0, 1, 2].map(k => min(...pontos.map(p => p[k])));
    const b = [0, 1, 2].map(k => max(...pontos.map(p => p[k])));
    const maior = max(...b.map((valor, k) => valor - a[k])) || 1;
    for (let k = 0; k < 3; k++) {
      const falta = max(0, 0.3 * maior - (b[k] - a[k])) / 2;
      a[k] -= falta + folga * maior;
      b[k] += falta + folga * maior;
    }
    return { min: a, max: b, normal };
  }
  const juntar = caixas => ({ min: [0, 1, 2].map(k => min(...caixas.map(c => c.min[k]))), max: [0, 1, 2].map(k => max(...caixas.map(c => c.max[k]))), normal: caixas[0].normal });

  const tamanho = caixa => max(...caixa.max.map((valor, k) => valor - caixa.min[k]));

  // cima: na vista de cima, a régua do eixo que aponta para quem olha some.
  function montar(caixa, { cima, eixos = [0, 1, 2] }) {
    const { min: a, max: b, normal } = caixa;
    const cantos = Palco3D.cantosDe(caixa);
    if (!eixos.length) return { tracos: [], textos: [] };
    const tracos = [];
    for (let n = 0; n < 8; n++) for (const k of [1, 2, 4]) if (!(n & k)) tracos.push({ a: cantos[n], b: cantos[n | k], cor: ARESTA });
    const maior = max(...b.map((valor, k) => valor - a[k]));
    const [unidade, fator] = unidadeDe(maior);
    const textos = [];
    for (const k of eixos) {
      if (cima && abs(normal[k]) > 0.9) continue;
      // Em que aresta fica a régua, e para que lado saem os números.
      const outro = k === 2 ? 0 : k === 0 ? 1 : 0;
      const base = [...a];
      const fora = [0, 0, 0];
      if (k === 1 && !cima) base[0] = b[0];
      fora[outro] = k === 1 && !cima ? 1 : -1;
      const ponto = (valor, sai = 0) => {
        const p = [...base];
        p[k] = valor;
        return L.soma(p, L.vezes(fora, sai * maior / 4));
      };
      const lado = b[k] - a[k];
      const passo = Grafico.marcas(0, lado / fator, lado > 0.6 * maior ? 5 : 3)[1] * fator;
      for (let n = ceil(a[k] / passo - 1e-9); n * passo <= b[k] * (1 + 1e-9) + 1e-9 * maior; n++) {
        tracos.push({ a: ponto(n * passo), b: ponto(n * passo, 0.06), cor: MARCA });
        textos.push({ p: ponto(n * passo, 0.17), texto: Unidades.paraCampo(n * passo / fator, 4), cor: Desenho.SUAVE, tamanho: 11.5, regua: true });
      }
      const embaixo = cima && k === 0;
      textos.push({ p: ponto((a[k] + b[k]) / 2, embaixo ? 0.17 : k === 2 ? 0.44 : 0.4), dy: embaixo ? 19 : 0, texto: `${NOMES[k]} (${unidade})`, cor: Desenho.SUAVE, tamanho: 12.5, regua: true });
    }
    return { tracos, textos };
  }

  // Lugares de uma grade n por n em cada face de fora a fora, no plano da tela.
  function grade(caixa, n = 7) {
    const [e1, e2] = Palco3D.ladosDe(caixa.normal);
    const centro = caixa.max.map((valor, k) => (valor + caixa.min[k]) / 2);
    const [m1, m2] = [e1, e2].map(e => caixa.max.reduce((soma, valor, k) => soma + abs(e[k]) * (valor - caixa.min[k]), 0) / 2);
    const passo = 2 * max(m1, m2) / n;
    const lugares = [];
    const [c1, c2] = [m1, m2].map(m => Math.max(1, Math.floor(2 * m / passo)));
    for (let i = 0; i < c1; i++) for (let j = 0; j < c2; j++) lugares.push(L.soma(centro, L.vezes(e1, (i - (c1 - 1) / 2) * passo), L.vezes(e2, (j - (c2 - 1) / 2) * passo)));
    return lugares;
  }
  // Setas finas de um campo que ocupa a caixa. dir é unitário.
  function setas(caixa, dir, cor, tamanho = 0.42, n = 4) {
    const lados = caixa.max.map((valor, k) => valor - caixa.min[k]);
    const maior = max(...lados);
    const saida = [];
    const conta = lados.map(lado => max(1, Math.round(n * lado / maior)));
    for (let i = 0; i < conta[0]; i++) for (let j = 0; j < conta[1]; j++) for (let k = 0; k < conta[2]; k++) {
      const p = [i, j, k].map((indice, eixo) => caixa.min[eixo] + lados[eixo] * (indice + 0.5) / conta[eixo]);
      saida.push({ p: L.soma(p, L.vezes(dir, -tamanho / 2 * maior / 4)), u: dir, tamanho, cor, raio: 0.006 });
    }
    return saida;
  }
  // ⊙ sai da tela; ⊗ entra.
  function simbolo(g, x, y, sai, cor = CAMPO_B) {
    Desenho.anel(g, x, y, 7.5, cor, 1.3);
    if (sai) Desenho.disco(g, x, y, 1.9, cor);
    else for (const lado of [-1, 1]) Desenho.traco(g, [[x - 4.6, y - 4.6 * lado], [x + 4.6, y + 4.6 * lado]], cor, 1.3);
  }
  return { ARESTA, CAMPO_B, CAMPO_E, caber, juntar, tamanho, montar, grade, setas, simbolo, unidadeDe };
})();

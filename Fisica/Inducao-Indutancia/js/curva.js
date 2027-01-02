// O fluxo escrito ou desenhado, em um intervalo de tempo: pontos, tensão, saltos e o que não dá para confiar. Não toca na página.
const Curva = (() => {
  const { abs, max, min, floor } = Math;
  const QUANTOS = 2000;

  // fluxo(t) e varia(t), em Wb e Wb/s. Devolve { pontos: [{ t, fi, eps }], saltos: [t], quinas: [t], semValor: [t], cansa }.
  // Onde algo não existe, fi ou eps é null. cansa: oscila mais depressa do que os pontos acompanham.
  function estudar({ fluxo, varia, N, fim }) {
    const h = fim / QUANTOS;
    const pontos = [];
    const semValor = [];
    for (let n = 0; n <= QUANTOS; n++) {
      const t = n * h;
      const [fi, d] = [fluxo(t), varia(t)];
      if (!Number.isFinite(fi)) semValor.push(t);
      pontos.push({ t, fi: Number.isFinite(fi) ? fi : null, eps: Number.isFinite(d) && Number.isFinite(fi) ? limpar(-N * d) : null });
    }
    const bons = pontos.filter(({ fi }) => fi !== null).map(({ fi }) => abs(fi));
    const tamanho = tipico(bons);
    const saltos = [];
    for (let n = 1; n <= QUANTOS; n++) {
      const [a, b] = [pontos[n - 1], pontos[n]];
      if (a.fi === null) continue;
      // Um ponto isolado sem valor, bem em cima do salto: olha os vizinhos.
      const depois = b.fi === null ? pontos[n + 1] : b;
      if (!depois || depois.fi === null || abs(depois.fi - a.fi) < 0.02 * tamanho) continue;
      const lugar = b.fi === null ? isolado(fluxo, b.t, h, tamanho) : salto(fluxo, a, b);
      if (lugar !== null) saltos.push(lugar);
    }
    // Quinas do fluxo: ali a tensão é que salta, e a linha dela se parte.
    const daTensao = tipico(pontos.filter(({ eps }) => eps !== null).map(({ eps }) => abs(eps)));
    const quinas = [];
    for (let n = 1; n <= QUANTOS; n++) {
      const [a, b] = [pontos[n - 1], pontos[n]];
      if (a.eps === null || b.eps === null || abs(b.eps - a.eps) < 0.02 * daTensao) continue;
      const lugar = salto(varia, { t: a.t, fi: varia(a.t) }, { t: b.t, fi: varia(b.t) });
      if (lugar !== null) quinas.push(lugar);
    }
    return { pontos, saltos, quinas, semValor, cansa: !saltos.length && oscila(fluxo, varia, fim) };
  }
  function isolado(fluxo, t, h, tamanho) {
    const [antes, depois] = [fluxo(t - 1e-6 * h), fluxo(t + 1e-6 * h)];
    return !Number.isFinite(antes) || !Number.isFinite(depois) || abs(depois - antes) > 0.02 * tamanho ? t : null;
  }
  const limpar = valor => (valor === 0 ? 0 : valor);
  // Aperta o intervalo sempre no lado que muda mais. Se a mudança não some, ali há um salto.
  function salto(fluxo, a, b) {
    let [t0, f0, t1, f1] = [a.t, a.fi, b.t, b.fi];
    const comeco = abs(f1 - f0);
    for (let k = 0; k < 36; k++) {
      const meio = (t0 + t1) / 2;
      const f = fluxo(meio);
      if (!Number.isFinite(f)) return meio;
      if (abs(f - f0) > abs(f1 - f)) [t1, f1] = [meio, f];
      else [t0, f0] = [meio, f];
    }
    return abs(f1 - f0) > 0.4 * comeco ? (t0 + t1) / 2 : null;
  }
  // O caminho somado entre os pontos tem de ser parecido com o que a derivada anuncia.
  function oscila(fluxo, varia, fim) {
    const h = fim / QUANTOS;
    let [andou, anuncia] = [0, 0];
    for (let n = 0; n < QUANTOS; n++) {
      const passo = abs(fluxo((n + 1) * h) - fluxo(n * h));
      const pela = abs(varia((n + 0.37) * h)) * h;
      if (Number.isFinite(passo) && Number.isFinite(pela)) {
        andou += passo;
        anuncia += pela;
      }
    }
    return anuncia > 0 && andou < 0.8 * anuncia && anuncia > 40 * tipico([abs(fluxo(0.37 * fim)), abs(fluxo(0.61 * fim)), abs(fluxo(0.83 * fim))].filter(Number.isFinite));
  }
  // O valor que 95% dos pontos não passam: uma subida ao infinito não estica a escala.
  function tipico(modulos) {
    if (!modulos.length) return 0;
    const ordem = [...modulos].sort((a, b) => a - b);
    return ordem[floor(0.95 * (ordem.length - 1))];
  }
  // A faixa do gráfico, com o zero dentro.
  function faixa(valores, comSalto) {
    const bons = valores.filter(valor => valor !== null);
    let [baixo, cima] = [0, 0];
    const teto = comSalto ? 3 * tipico(bons.map(abs)) : Infinity;
    for (const valor of bons) {
      baixo = min(baixo, max(valor, -teto));
      cima = max(cima, min(valor, teto));
    }
    return [baixo, cima];
  }

  // ---- Desenhado: valores nos nós, igualmente espaçados, ligados por retas.
  function desenhado(nos, fim) {
    const cada = fim / (nos.length - 1);
    const trecho = t => min(nos.length - 2, max(0, floor(t / cada + 1e-9)));
    return {
      cada, trecho,
      fluxo: t => nos[trecho(t)] + (nos[trecho(t) + 1] - nos[trecho(t)]) * (t / cada - trecho(t)),
      varia: t => (nos[trecho(t) + 1] - nos[trecho(t)]) / cada,
      // O nó, se t está em um onde a inclinação muda; senão, null.
      quina(t) {
        const n = Math.round(t / cada);
        const muda = n > 0 && n < nos.length - 1 && abs((nos[n + 1] - nos[n]) - (nos[n] - nos[n - 1])) > 1e-12 * max(...nos.map(abs), 1e-300);
        return abs(t / cada - n) < 1e-6 && muda ? n : null;
      }
    };
  }
  return { estudar, faixa, desenhado };
})();

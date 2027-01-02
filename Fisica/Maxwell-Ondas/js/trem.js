// O caminho da luz: os trechos entre as peças, com o que a onda é em cada um. A luz anda em +x; E fica no plano y-z.
// Amplitudes complexas, [real, imaginária], em unidades de E₀. O campo é a parte real de a·e^(i(fase − ωt)).
const Trem = (() => {
  const { cos, sin, sqrt, PI, abs } = Math;
  const GRAU = PI / 180;
  const quadrado = ([a, b]) => a[0] ** 2 + a[1] ** 2 + b[0] ** 2 + b[1] ** 2;
  const vezes = (a, n) => a.map(([re, im]) => [re * n, im * n]);
  // Um polarizador deixa passar só a parte ao longo do eixo dele. angulo em graus, a partir de y, para z.
  function projeta([y, z], angulo) {
    const [c, s] = [cos(angulo * GRAU), sin(angulo * GRAU)];
    const parte = [y[0] * c + z[0] * s, y[1] * c + z[1] * s];
    return [[parte[0] * c, parte[1] * c], [parte[0] * s, parte[1] * s]];
  }
  function entrada(tipo, angulo, razao = 0.5) {
    if (tipo === "circular") return [[1, 0], [0, 1]];
    if (tipo === "eliptica") return [[1, 0], [0, razao]];
    return [[cos(angulo * GRAU), 0], [sin(angulo * GRAU), 0]];
  }
  const partes = tipo => ({ circular: 2, eliptica: 1.25 }[tipo] || 1);

  // pecas: [{ tipo: "pol", x, angulo } | { tipo: "vidro", x, largo, n } | { tipo: "espelho", x }]. k: radianos por unidade de x, no vácuo.
  function montar({ tipo, angulo, natural, pecas, k, fim }) {
    const espelho = pecas.filter(peca => peca.tipo === "espelho").sort((a, b) => a.x - b.x)[0] || null;
    const ultimo = espelho ? espelho.x : fim;
    const eventos = pecas.flatMap(peca => (peca.tipo === "pol" ? [{ x: peca.x, pol: peca.angulo }] : peca.tipo === "vidro" ? [{ x: peca.x, n: peca.n }, { x: peca.x + peca.largo, n: 1 }] : []))
      .filter(({ x }) => x < ultimo).sort((a, b) => a.x - b.x);
    const trechos = [];
    let agora = { de: 0, n: 1, ida: entrada(tipo, angulo), natural: Boolean(natural), fase: 0, pols: 0 };
    const comeco = natural ? 1 : quadrado(agora.ida);
    const fecha = ate => {
      agora.ate = ate;
      agora.I = agora.natural ? 1 : agora.n * quadrado(agora.ida) / comeco;
      if (agora.I < 1e-12) agora.I = 0;
      trechos.push(agora);
    };
    for (const evento of eventos) {
      fecha(evento.x);
      const novo = { ...agora, de: evento.x, fase: agora.fase + agora.n * k * (evento.x - agora.de) };
      if (evento.pol !== undefined) {
        // Da luz não polarizada, o primeiro disco deixa passar metade, qualquer que seja o ângulo.
        novo.ida = agora.natural ? vezes(entrada("reta", evento.pol), sqrt(0.5)) : projeta(agora.ida, evento.pol);
        novo.natural = false;
        novo.pols++;
      } else {
        // Sem reflexão, a energia que chega passa: I = ½ncε₀E², e E cai com √n.
        novo.ida = vezes(agora.ida, sqrt(agora.n / evento.n));
        novo.n = evento.n;
      }
      agora = novo;
    }
    fecha(ultimo);
    // A volta: o metal inverte E, e a onda passa pelas mesmas peças.
    if (espelho) {
      const total = agora.fase + agora.n * k * (ultimo - agora.de);
      let volta = agora.natural ? null : vezes(agora.ida, -1);
      for (let t = trechos.length - 1; t >= 0; t--) {
        const trecho = trechos[t];
        trecho.volta = volta;
        trecho.total = total;
        trecho.naturalNaVolta = trecho.natural && !volta;
        const evento = eventos[t - 1];
        if (!evento) break;
        if (evento.pol !== undefined && volta) volta = projeta(volta, evento.pol);
        else if (evento.n !== undefined && volta) volta = vezes(volta, sqrt(trecho.n / trechos[t - 1].n));
      }
    }
    return { trechos, espelho, fim: ultimo };
  }
  // Luz comum: a direção de E muda sem parar, sem regra.
  function solta(fase) {
    const giro = 2.6 * sin(0.37 * fase) + 1.9 * sin(0.83 * fase + 1);
    return [cos(fase) * cos(giro), cos(fase) * sin(giro)];
  }
  const real = ([re, im], fase) => re * cos(fase) - im * sin(fase);
  // O campo em x: { E: [y, z], B: [y, z] }, com E em E₀ e B em E₀/c. null depois do espelho.
  function campo(trem, x, wt) {
    if (x > trem.fim) return null;
    const trecho = trem.trechos.find(({ ate }) => x <= ate) || trem.trechos.at(-1);
    return doTrecho(trecho, x, wt, trem.k);
  }
  function doTrecho(trecho, x, wt, k) {
    const { n, fase, de, ida, volta } = trecho;
    const aqui = fase + n * k * (x - de);
    const vai = trecho.natural ? solta(aqui - wt) : [real(ida[0], aqui - wt), real(ida[1], aqui - wt)];
    let vem = [0, 0];
    if (trecho.total !== undefined) {
      const daVolta = 2 * trecho.total - aqui - wt;
      if (trecho.naturalNaVolta) vem = solta(daVolta).map(valor => -valor);
      else if (volta) vem = [real(volta[0], daVolta), real(volta[1], daVolta)];
    }
    // B = (n/c) x̂ × E para quem vai, e o contrário para quem volta.
    return { E: [vai[0] + vem[0], vai[1] + vem[1]], B: [-n * (vai[1] - vem[1]), n * (vai[0] - vem[0])], trecho };
  }
  const pronto = opcoes => ({ ...montar(opcoes), k: opcoes.k });
  // A fração que sobra depois de uma fila de polarizadores.
  function malus(angulos, natural = true, angulo = 0) {
    const pecas = angulos.map((valor, k) => ({ tipo: "pol", x: k + 1, angulo: valor }));
    return montar({ tipo: "reta", angulo, natural, pecas, k: 1, fim: angulos.length + 1 }).trechos.at(-1).I;
  }
  // Dois vizinhos cruzados, sem nada que deixe a luz passar: [antes, depois], ou null.
  function cruzados(pecas) {
    const pols = pecas.filter(({ tipo }) => tipo === "pol").sort((a, b) => a.x - b.x);
    for (let k = 1; k < pols.length; k++) if (abs(cos((pols[k].angulo - pols[k - 1].angulo) * GRAU)) < 1e-6) return [pols[k - 1], pols[k]];
    return null;
  }
  return { montar: pronto, campo, malus, cruzados, partes, projeta };
})();

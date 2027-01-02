// O palco dos capacitores cilíndrico e esférico, em corte. Os raios mantêm a proporção real quando dá para ver.
const PalcoRedondo = (() => {
  const D = Desenho;
  const P = Pecas;
  const { u, limita, sorteio } = Comum;
  const { PI, sin, cos, max, min, round, floor, cbrt } = Math;

  const raios = estado => (estado.forma === "cilindro" ? { a: estado.ca, b: estado.cb } : { a: estado.ea, b: estado.isolada ? null : estado.eb });

  function lugar(espaco, estreito, estado, escala) {
    const base = PalcoPlano.lugar(espaco, estreito, { ...estado, material: null, A: 1, d: 1 }, { lado: 1, d: 1 });
    const { a, b } = raios(estado);
    const maior = min(estreito ? 92 : 190, (base.fio - espaco.x) * (estreito ? 0.38 : 0.36), espaco.h * 0.36);
    const cx = base.fio - (estreito ? 34 : 96) - maior;
    const cy = base.cy + (estreito ? 10 : 6);
    const rb = b === null ? maior : maior * limita(b / escala.raio, 0.3, 1);
    // Um fio muito fino ainda aparece com 9 px.
    const ra = b === null ? maior * 0.5 * limita(a / escala.raio, 0.3, 1.4) : limita(rb * a / b, 9, rb - 9);
    return { ...base, cx, cy, ra, rb, maior, isolada: b === null, x0: cx - rb, x1: cx + rb };
  }

  function condutores(g, l, q) {
    const cilindro = q.estado.forma === "cilindro";
    const realce = nome => (q.sobre === nome ? D.LARANJA : D.SUAVE);
    if (cilindro) {
      // O resto do cabo, atrás do corte.
      const [dx, dy] = [min(46, l.maior * 0.3), -min(34, l.maior * 0.22)];
      D.anel(g, l.cx + dx, l.cy + dy, l.rb + 5, "#4c4843", 2, "#141311");
      const angulo = Math.atan2(dy, dx);
      for (const lado of [PI / 2, -PI / 2]) {
        const [px, py] = [cos(angulo + lado) * (l.rb + 5), sin(angulo + lado) * (l.rb + 5)];
        D.traco(g, [[l.cx + px, l.cy + py], [l.cx + dx + px, l.cy + dy + py]], "#4c4843", 2);
      }
    }
    if (!l.isolada) D.anel(g, l.cx, l.cy, l.rb + 5, realce("fora"), 10, D.FUNDO);
    if (!l.isolada) D.anel(g, l.cx, l.cy, l.rb + 5, "#3a3733", 7);
  }
  function deDentro(g, l, q) {
    let cor = "#3a3733";
    if (q.estado.forma === "esfera") {
      cor = g.createRadialGradient(l.cx - l.ra * 0.35, l.cy - l.ra * 0.4, l.ra * 0.1, l.cx, l.cy, l.ra);
      cor.addColorStop(0, "#77726b");
      cor.addColorStop(1, "#2a2825");
    }
    D.anel(g, l.cx, l.cy, l.ra, q.sobre === "dentro" ? D.LARANJA : D.SUAVE, 2, cor);
  }

  function desenhar(g, q) {
    const { estado, r, selo } = q;
    const { mostrar } = estado;
    const l = q.lugar;
    const ate = l.isolada ? l.maior * 1.25 : l.rb;
    condutores(g, l, q);
    if (estado.material) {
      g.fillStyle = "rgb(255 155 113 / .16)";
      g.beginPath();
      g.arc(l.cx, l.cy, ate, 0, 2 * PI);
      g.arc(l.cx, l.cy, l.ra, 0, 2 * PI, true);
      g.fill();
      if (l.isolada || selo === "kappa") D.anel(g, l.cx, l.cy, ate, D.LARANJA, 1.6, null, l.isolada ? [6, 5] : []);
    }
    // E na tela, em um raio de pixels: usa o raio de verdade que ele representa.
    const { a, b } = raios(estado);
    const campoEm = px => r.campoEm(b === null ? a * px / l.ra : a + (b - a) * (px - l.ra) / (l.rb - l.ra));
    if (estado.material && mostrar.moleculas) {
      const tamanho = q.estreito ? 15 : 21;
      for (let raio = l.ra + tamanho * 0.85, n = 0; raio < ate - tamanho * 0.5; raio += tamanho * 1.5) {
        const quantas = max(5, floor(2 * PI * raio / (tamanho * 1.9)));
        for (let k = 0; k < quantas; k++, n++) {
          const angulo = 2 * PI * (k + 0.5 * (n % 2)) / quantas;
          const desvio = P.desvio(3 * cbrt(campoEm(raio) / 3e6), (((k * 7) % quantas) + 0.5) / quantas) * (k % 2 ? 1 : -1);
          const treme = q.parado ? 0 : 0.16 * sin(q.tempo * (5 + 3 * sorteio(n, 5)) + 9 * sorteio(n, 6));
          P.molecula(g, l.cx + raio * cos(angulo), l.cy + raio * sin(angulo), angulo + desvio + treme, tamanho);
        }
      }
    }
    if (mostrar.campo && r.V > 0) {
      // Linhas que saem do condutor de dentro: elas se afastam, e o campo cai.
      const linhas = l.ra < 16 ? 10 : 16;
      for (let k = 0; k < linhas; k++) {
        const angulo = 2 * PI * (k + 0.5) / linhas;
        const em = raio => [l.cx + raio * cos(angulo), l.cy + raio * sin(angulo)];
        const fim = l.isolada ? ate : l.rb - 3;
        P.comAlfa(g, 0.55, () => D.seta(g, ...em(l.ra + 3), ...em(fim), D.BRANCO, 1.2));
        const longe = fim - l.ra - 8;
        if (!q.parado && longe > 12) D.disco(g, ...em(l.ra + 4 + (q.tempo * 40 + sorteio(k, 3) * longe) % longe), 2, D.BRANCO);
      }
    }
    deDentro(g, l, q);
    if (mostrar.cargas) {
      const n = q.sinais(r.Q);
      const raio = q.estreito ? 6 : 8;
      const quantas = min(n, max(3, floor(2 * PI * l.ra / (raio * 1.7))));
      for (let k = 0; k < quantas; k++) {
        const angulo = 2 * PI * k / quantas - PI / 2;
        P.carga(g, l.cx + max(l.ra - raio, 0) * cos(angulo), l.cy + max(l.ra - raio, 0) * sin(angulo), l.ra < 16 ? 5 : raio, true);
      }
      if (!l.isolada) for (let k = 0; k < n; k++) {
        const angulo = 2 * PI * (k + 0.5) / n - PI / 2;
        P.carga(g, l.cx + (l.rb + 5) * cos(angulo), l.cy + (l.rb + 5) * sin(angulo), raio, false);
      }
      const presas = estado.material ? min(q.sinais(r.presa), floor(2 * PI * (l.ra + raio + 2) / (raio * 2.1))) : 0;
      for (let k = 0; k < presas; k++) {
        const angulo = 2 * PI * (k + 0.5) / presas - PI / 2;
        const maior = selo === "presa" ? raio * 1.05 : raio * 0.8;
        P.carga(g, l.cx + (l.ra + raio + 2) * cos(angulo), l.cy + (l.ra + raio + 2) * sin(angulo), maior, false, true);
        P.carga(g, l.cx + (ate - raio - 2) * cos(angulo), l.cy + (ate - raio - 2) * sin(angulo), maior, true, true);
      }
    }
    circuito(g, l, q);
    const cota = { cor: D.SUAVE, tamanho: 12.5 };
    const texto = `a = ${Comum.metros(a, 3)}${b === null ? "" : `   b = ${Comum.metros(b, 3)}`}${estado.forma === "cilindro" ? `   L = ${Comum.metros(estado.L, 3)}` : ""}`;
    D.letra(g, texto, l.cx - (q.estreito ? 18 : 0), l.cy + ate + (q.estreito ? 24 : 28), cota);
    if (q.raio > 0) P.raio(g, [l.cx + l.ra * 0.7, l.cy - l.ra * 0.7], [l.cx + ate * 0.71, l.cy - ate * 0.71], floor(q.raio * 25));
    PalcoPlano.tanque(g, l, q);
  }

  function circuito(g, l, q) {
    const { estado, r } = q;
    const ligada = estado.fixo === "V";
    const alto = l.cy - l.maior - (q.estreito ? 34 : 44);
    const fundo = l.cy + l.maior * (l.isolada ? 1.25 : 1) + (q.estreito ? 40 : 46);
    const deCima = [[l.fio, l.cy - 10], [l.fio, alto], [l.cx, alto], [l.cx, l.cy - l.ra]];
    const lado = l.cx + l.rb * 0.8;
    const deBaixo = l.isolada ? [[l.fio, fundo], [l.fio, l.cy + 10]] : [[lado, l.cy + (l.rb + 8) * 0.62], [lado, fundo], [l.fio, fundo], [l.fio, l.cy + 10]];
    // O fio de dentro passa por um furo isolado no condutor de fora.
    if (!l.isolada) D.traco(g, [[l.cx, l.cy - l.rb - 12], [l.cx, l.cy - l.rb + 2]], D.FUNDO, 11);
    D.traco(g, ligada ? deCima : [[l.cx, l.cy - l.ra], [l.cx, alto], [l.fio - 30, alto]], D.SUAVE, 2.4);
    if (ligada) {
      D.traco(g, deBaixo, D.SUAVE, 2.4);
      if (q.corrente && !q.parado) P.pontosNoFio(g, deCima, q.tempo * 2.4 * Math.sign(q.corrente), D.LARANJA);
      P.bateria(g, l.fio, l.cy, q.sobre === "bateria");
      if (l.isolada) for (const [meio, dy] of [[12, 0], [8, 5], [4, 10]]) D.traco(g, [[l.fio - meio, fundo + dy], [l.fio + meio, fundo + dy]], D.SUAVE, 2.2);
    } else {
      D.disco(g, l.fio - 30, alto, 4, D.SUAVE);
      D.traco(g, [[l.fio - 30, alto], [l.fio - 6, alto - 14]], D.SUAVE, 2.4);
      P.voltimetro(g, l.fio, l.cy, r.V / (q.escala.V || 1));
    }
    const cor = q.apagado ? D.CINZA : D.BRANCO;
    const letra = { cor, tamanho: q.estreito ? 13 : 15, peso: 600 };
    const [vx, y] = q.estreito ? [l.fio, fundo + 18] : [l.fio - 25, l.cy - (ligada ? 9 : 0)];
    D.letra(g, u(r.V, "V", 3), vx, y, { ...letra, lado: "right" });
    if (ligada) {
      P.cadeado(g, vx - 34, y + 21);
      D.letra(g, "fixo", vx, y + 21, { cor: D.LARANJA, tamanho: 13, lado: "right" });
    }
    const qx = max(q.espaco.x + 4, l.cx - l.maior - (q.estreito ? 0 : 40));
    D.letra(g, `Q = ${u(r.Q, "C", 3)}`, qx, alto + 4, { ...letra, lado: "left" });
    if (!ligada) {
      P.cadeado(g, qx + 6, alto + 25);
      D.letra(g, "fixa", qx + 18, alto + 25, { cor: D.LARANJA, tamanho: 13, lado: "left" });
    }
  }

  function sob(l, estado, x, y, folga) {
    const longe = Math.hypot(x - l.cx, y - l.cy);
    if (Math.abs(x - l.fio) < 24 + folga && Math.abs(y - l.cy) < 26 + folga) return "bateria";
    if (estado.mostrar.tanque && x > l.tanqueX - 4 && x < l.tanqueX + l.tanqueW + 4 && Math.abs(y - l.cy) < 130) return "bateria";
    if (longe <= l.ra + 5 + folga / 2) return "dentro";
    if (!l.isolada && Math.abs(longe - l.rb - 4) <= 10 + folga) return "fora";
    if (longe < (l.isolada ? l.maior * 1.25 : l.rb)) return estado.material ? "material" : "capacitor";
    return null;
  }
  return { lugar, desenhar, sob, raios };
})();

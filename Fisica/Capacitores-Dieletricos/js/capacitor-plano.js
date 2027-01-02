// O palco do capacitor plano: placas em leve perspectiva, material, moléculas, campo, bateria e tanque.
// As distâncias na tela não têm a proporção real: a separação aparece aumentada, senão nem se veria.
const PalcoPlano = (() => {
  const D = Desenho;
  const P = Pecas;
  const { u, limita, sorteio } = Comum;
  const { PI, sin, cos, max, min, round, sqrt, floor, cbrt } = Math;
  const ALTO = 11; // espessura da placa na tela

  // Onde fica cada parte. Vale para desenhar e para achar o que está sob o mouse.
  function lugar(espaco, estreito, estado, escala) {
    const { x, y, w, h } = espaco;
    const comTanque = estado.mostrar.tanque;
    const tanque = comTanque ? (estreito ? 58 : min(190, w * 0.2)) : 0;
    const direita = x + w - tanque - (comTanque ? (estreito ? 16 : 44) : 0);
    const fio = direita - (estreito ? 20 : 26);
    const borda = fio - (estreito ? 38 : 104);
    const maior = min(390, (borda - x) * (estreito ? 0.8 : estado.material ? 0.74 : 0.84));
    const W = maior * limita(Math.sqrt(estado.A) / escala.lado, 0.22, 1);
    const cx = borda - maior / 2;
    const vao = min(estreito ? 170 : 300, h * 0.56) * limita(estado.d / escala.d, 0.12, 1);
    const cy = y + h * (estreito ? 0.44 : 0.47);
    return { x0: cx - W / 2, x1: cx + W / 2, W, cx, cy, vao, y0: cy - vao / 2, y1: cy + vao / 2, fio, maior, tanqueX: x + w - tanque - 4, tanqueW: tanque, inclina: min(26, W * 0.12) };
  }
  function lugarDoMaterial(l, estado) {
    const { material: m, d } = estado;
    if (!m) return null;
    const alto = l.vao * min(1, m.t / d);
    const x0 = l.x0 - (1 - m.x) * l.W;
    return { x0, x1: x0 + l.W, y0: l.cy - alto / 2, y1: l.cy + alto / 2, alto, dentro: x0 + l.W };
  }

  function placa(g, l, y, realce) {
    const { x0, x1, inclina } = l;
    g.fillStyle = "#24221f";
    g.beginPath();
    for (const [x, yy] of [[x0, y], [x0 + inclina, y - inclina * 0.75], [x1 + inclina, y - inclina * 0.75], [x1, y]]) g.lineTo(x, yy);
    g.closePath();
    g.fill();
    D.traco(g, [[x0, y], [x0 + inclina, y - inclina * 0.75], [x1 + inclina, y - inclina * 0.75], [x1, y], [x0, y]], realce ? D.LARANJA : D.SUAVE, 1.4);
    g.fillStyle = "#3a3733";
    g.fillRect(x0, y, x1 - x0, ALTO);
    g.strokeStyle = realce ? D.LARANJA : D.SUAVE;
    g.strokeRect(x0, y, x1 - x0, ALTO);
  }

  // As cargas livres se dividem entre a parte coberta e a descoberta como no capacitor de verdade.
  function lugaresDasCargas(n, x0, meio, x1, parteCoberta) {
    const saida = [];
    const cobertas = meio - x0 < 6 ? 0 : x1 - meio < 6 ? n : min(n - (n > 1 ? 1 : 0), max(1, round(n * parteCoberta)));
    const espalha = (quantas, a, b) => { for (let k = 0; k < quantas; k++) saida.push(a + (b - a) * (k + 0.5) / quantas); };
    espalha(cobertas, x0, meio);
    espalha(n - cobertas, meio, x1);
    return saida;
  }

  function campo(g, l, q, faixas) {
    for (const { x0, x1, y0, y1, E } of faixas) {
      if (!E || x1 - x0 < 8 || y1 - y0 < 9) continue;
      const passo = limita(34 * q.escala.E / E, 11, 1e6);
      const n = max(1, round((x1 - x0) / passo));
      for (let k = 0; k < n; k++) {
        const x = x0 + (x1 - x0) * (k + 0.5) / n;
        const longe = y1 - y0;
        P.comAlfa(g, 0.55, () => {
          if (longe > 24) D.seta(g, x, y0 + 3, x, y1 - 3, D.BRANCO, 1.2);
          else D.traco(g, [[x, y0 + 2], [x, y1 - 2]], D.BRANCO, 1.2);
        });
        if (!q.parado && longe > 24) D.disco(g, x, y0 + 4 + (q.tempo * 40 + sorteio(k, 3) * longe) % (longe - 8), 2, D.BRANCO);
      }
    }
  }
  function moleculas(g, m, q, E) {
    const tamanho = q.estreito ? 17 : 24;
    const linhas = max(1, min(6, floor(m.alto / (tamanho * 1.45))));
    const colunas = max(2, min(12, floor((m.x1 - m.x0) / (tamanho * 1.45))));
    if (m.alto < tamanho * 0.8) return;
    const total = linhas * colunas;
    g.save();
    g.beginPath();
    g.rect(m.x0, m.y0, m.x1 - m.x0, m.alto);
    g.clip();
    for (let n = 0; n < total; n++) {
      const x = m.x0 + (m.x1 - m.x0) * (n % colunas + 0.5) / colunas;
      const y = m.y0 + m.alto * (floor(n / colunas) + 0.5) / linhas;
      // Só a parte entre as placas sente o campo.
      const forca = x > q.lugar.x0 ? 3 * cbrt(E / 3e6) : 0;
      const parte = ((n * 37) % total + 0.5) / total; // espalhado por igual, em ordem misturada
      const alvo = P.desvio(forca, parte) * (sorteio(n, 2) < 0.5 ? -1 : 1);
      const treme = q.parado ? 0 : 0.16 * sin(q.tempo * (5 + 3 * sorteio(n, 5)) + 9 * sorteio(n, 6));
      const agora = q.s.vai(`mol${n}/${total}`, alvo, PI);
      P.molecula(g, x + (sorteio(n, 7) - 0.5) * 5, y + (sorteio(n, 8) - 0.5) * 4, PI / 2 + agora + treme, tamanho);
    }
    g.restore();
  }

  // O fio, a bateria (ou o voltímetro) e os dois valores, com o cadeado no que está fixo.
  function circuito(g, l, q) {
    const { estado, r } = q;
    const ligada = estado.fixo === "V";
    const meio = l.cx + l.inclina / 2;
    const [cima, baixo] = [l.y0 - ALTO - l.inclina * 0.75, l.y1 + ALTO];
    const [alto, fundo] = [cima - (q.estreito ? 26 : 34), baixo + (q.estreito ? 26 : 38)];
    const cor = D.SUAVE;
    const deCima = [[l.fio, l.cy - 10], [l.fio, alto], [meio, alto], [meio, cima + 6]];
    const deBaixo = [[l.cx, baixo], [l.cx, fundo], [l.fio, fundo], [l.fio, l.cy + 10]];
    if (ligada) {
      D.traco(g, deCima, cor, 2.6);
      D.traco(g, deBaixo, cor, 2.6);
      if (q.corrente && !q.parado) {
        const fase = q.tempo * 2.4 * Math.sign(q.corrente);
        P.pontosNoFio(g, deCima, fase, D.LARANJA);
        P.pontosNoFio(g, deBaixo, fase, D.LARANJA);
      }
      P.bateria(g, l.fio, l.cy, q.sobre === "bateria");
    } else {
      // O fio aberto, e o voltímetro ligado às placas por fios finos.
      D.traco(g, [[meio, cima + 6], [meio, alto], [l.fio - 30, alto]], cor, 2.6);
      D.traco(g, [[l.cx, baixo], [l.cx, fundo], [l.fio, fundo]], cor, 2.6);
      D.disco(g, l.fio - 30, alto, 4, cor);
      D.traco(g, [[l.fio - 30, alto], [l.fio - 6, alto - 14]], cor, 2.6);
      D.traco(g, [[l.x1 + l.inclina, l.y0 - l.inclina * 0.6], [l.fio, l.y0 - l.inclina * 0.6], [l.fio, l.y1 + 6], [l.x1, l.y1 + 6]], D.CINZA, 1.4, [4, 4]);
      P.voltimetro(g, l.fio, l.cy, r.V / (q.escala.V || 1));
    }
    const valores = q.apagado ? D.CINZA : D.BRANCO;
    const texto = u(r.V, "V", 3);
    if (q.estreito) {
      const y = fundo + 20;
      D.letra(g, `V = ${texto}`, l.fio, y, { cor: valores, lado: "right", tamanho: 13, peso: 600 });
      if (ligada) {
        P.cadeado(g, l.fio - 48, y + 20);
        D.letra(g, "fixo", l.fio - 8, y + 20, { cor: D.LARANJA, lado: "right", tamanho: 12 });
      }
    } else {
      D.letra(g, texto, l.fio - 30, l.cy - (ligada ? 9 : 2), { cor: valores, lado: "right", tamanho: 15, peso: 600 });
      if (ligada) {
        P.cadeado(g, l.fio - 64, l.cy + 13);
        D.letra(g, "fixo", l.fio - 30, l.cy + 13, { cor: D.LARANJA, lado: "right", tamanho: 13 });
      }
    }
    // Q junto da placa de cima.
    const [qx, qy] = [l.x0, cima - (q.estreito ? 12 : 16)];
    D.letra(g, `Q = ${u(r.Q, "C", 3)}`, qx, qy, { cor: valores, lado: "left", tamanho: q.estreito ? 13 : 15, peso: 600 });
    if (!ligada) {
      P.cadeado(g, qx + 6, qy - 20);
      D.letra(g, "fixa", qx + 18, qy - 20, { cor: D.LARANJA, lado: "left", tamanho: 13 });
    }
  }

  // O tanque equivalente, com o contorno do capacitor sem o material.
  function tanque(g, l, q) {
    const { estado, r, escala, estreito } = q;
    if (!estado.mostrar.tanque) return;
    const altura = estreito ? 130 : 230;
    const base = l.cy + altura / 2;
    const cheio = altura * 0.74;
    const nivelDe = V => min(altura, cheio * V / (escala.V || 1));
    const larguraDe = C => max(3, l.tanqueW * min(1, C / escala.C));
    const largura = q.s.vai("tanqueW", larguraDe(r.C), l.tanqueW);
    const nivel = q.s.vai("tanqueH", nivelDe(r.V), altura);
    const x = l.tanqueX;
    const semMaterial = estado.fixo === "V" ? estado.V : estado.Q / r.vazio;
    const ref = estado.material && estado.material.x > 0 ? { largura: larguraDe(r.vazio), nivel: nivelDe(semMaterial) } : null;
    P.tanque(g, { x, base, altura, largura, nivel, onda: q.parado ? 0 : q.tempo, apagado: q.apagado, ref, dentro: estreito ? "" : largura > 96 ? `Q = ${u(r.Q, "C", 3)}` : largura > 24 ? "Q" : "" });
    const letra = { tamanho: estreito ? 11 : 13, cor: D.SUAVE };
    const meio = x + l.tanqueW / 2;
    D.letra(g, estreito ? "nível: V" : `nível: V = ${u(r.V, "V", 3)}`, meio, base - altura - 14, letra);
    D.letra(g, estreito ? "largura: C" : `largura: C = ${u(r.C, "F", 3)}`, meio, base + 18, letra);
    if (ref) {
      const y = base + (estreito ? 36 : 40);
      D.traco(g, [[meio - (estreito ? 28 : 64), y], [meio - (estreito ? 16 : 42), y]], D.BRANCO, 1.3, [5, 4]);
      D.letra(g, estreito ? "vazio" : "sem o material", meio - (estreito ? 10 : 34), y, { ...letra, lado: "left" });
    }
  }

  function desenhar(g, q) {
    const { estado, r } = q;
    const l = q.lugar;
    const m = lugarDoMaterial(l, estado);
    const { selo } = q;
    const { mostrar } = estado;
    const realce = q.sobre === "capacitor" || q.sobre === "area";
    circuito(g, l, q);
    placa(g, l, l.y1, realce);
    const noMaterial = r.regioes.find(({ nome }) => nome === "material")?.E || 0;
    const noAr = r.regioes.find(({ nome }) => nome === "ar ao lado do material")?.E || 0;
    if (m) {
      g.fillStyle = "rgb(255 155 113 / .16)";
      g.fillRect(m.x0, m.y0, m.x1 - m.x0, m.alto);
      if (mostrar.moleculas) moleculas(g, m, q, noMaterial);
    }
    if (mostrar.campo) {
      const meio = m ? limita(m.dentro, l.x0, l.x1) : l.x0;
      const cima = l.y0 + ALTO;
      const faixas = [{ x0: meio, x1: l.x1, y0: cima, y1: l.y1, E: r.V / q.real.d }];
      if (m && estado.material.x > 0) {
        faixas.push({ x0: l.x0, x1: meio, y0: max(cima, m.y0), y1: m.y1, E: noMaterial });
        if (noAr) faixas.push({ x0: l.x0, x1: meio, y0: cima, y1: m.y0, E: noAr }, { x0: l.x0, x1: meio, y0: m.y1, y1: l.y1, E: noAr });
      }
      campo(g, l, q, faixas);
    }
    if (m) {
      D.traco(g, [[m.x0, m.y0], [m.x1, m.y0], [m.x1, m.y1], [m.x0, m.y1], [m.x0, m.y0]], q.sobre === "material" ? D.BRANCO : D.LARANJA, selo === "kappa" ? 2.4 : 1.6);
    }
    placa(g, l, l.y0 - ALTO, realce);
    // Alça da borda: arrastar muda a área.
    D.traco(g, [[l.x1 + 6, l.y0 - ALTO], [l.x1 + 6, l.y0]], q.sobre === "area" ? D.LARANJA : D.CINZA, 3);
    if (mostrar.cargas) {
      const raio = q.estreito ? 6.5 : min(9, l.W / 34);
      const coberta = r.C ? r.coberta / r.C : 0;
      const meio = m ? limita(m.dentro, l.x0, l.x1) : l.x0;
      // Onde elas se apertam, ficam menores: assim não se cobrem.
      const lugares = lugaresDasCargas(q.sinais(r.Q), l.x0, meio, l.x1, coberta);
      lugares.forEach((x, n) => {
        const vizinha = min(...[lugares[n - 1], lugares[n + 1]].filter(outra => outra !== undefined).map(outra => Math.abs(outra - x)), 40);
        const cabe = max(3.2, min(raio, vizinha * 0.48));
        P.carga(g, x, l.y0 - ALTO / 2, cabe, true);
        P.carga(g, x, l.y1 + ALTO / 2, cabe, false);
      });
      const presas = m && meio - l.x0 > 8 ? q.sinais(r.presa) : 0;
      const acesa = max(3.2, min(selo === "presa" ? raio * 1.12 : raio * 0.86, (meio - l.x0) / presas * 0.46));
      for (let k = 0; k < presas; k++) {
        const x = l.x0 + (meio - l.x0) * (k + 0.5) / presas;
        P.carga(g, x, m.y0 + raio + 2, acesa, false, true);
        P.carga(g, x, m.y1 - raio - 2, acesa, true, true);
      }
      if (!q.estreito && l.fio - l.x1 > 60) {
        D.letra(g, "livre", l.x1 + l.inclina + 10, l.y0 - 6, { cor: D.LARANJA, tamanho: 13, lado: "left" });
        if (presas && meio > l.x1 - 40) D.letra(g, "presa", l.x1 + 12, m.y0 + 16, { cor: D.SUAVE, tamanho: 13, lado: "left" });
      }
    }
    if (m && selo === "forca" && r.forca > 0) {
      const y = l.cy;
      const x = limita(m.x0 + 30, q.espaco.x + 12, l.x1);
      const ida = q.parado ? 0 : 5 * sin(q.tempo * 3);
      g.fillStyle = "rgb(10 10 9 / .86)";
      g.fillRect(x - 10, y - 34, 102, 48);
      D.seta(g, x + ida, y, x + 74 + ida, y, D.LARANJA, 5);
      D.letra(g, `F = ${u(r.forca, "N", 3)}`, x + 38, y - 20, { cor: D.LARANJA, tamanho: 14, peso: 600 });
    }
    if (q.raio > 0) {
      const passa = r.faisca?.nome === "ar na parte descoberta" ? l.x1 - 24 : r.faisca?.nome === "material" && m ? (max(l.x0, m.x0) + m.dentro) / 2 : l.cx;
      P.raio(g, [passa, l.y0], [passa + 14, l.y1], floor(q.raio * 25));
    }
    tanque(g, l, q);
    // As medidas, discretas.
    const cota = { cor: D.CINZA, tamanho: 12 };
    if (!q.estreito) {
      D.letra(g, `d = ${Comum.metros(q.real.d, 3)}`, l.x0 - 12, m ? l.y1 + 30 : l.cy, { ...cota, lado: "right" });
    }
  }

  // O que está sob o ponteiro: "area", "capacitor", "material", "bateria" ou null.
  function sob(l, estado, x, y, folga) {
    const m = lugarDoMaterial(l, estado);
    const perto = (a, b, r) => Math.abs(a - b) <= r + folga;
    if ((perto(y, l.y0 - 6, 14) || perto(y, l.y1 + 6, 14)) && perto(x, l.x1 + 5, 11)) return "area";
    if (x > l.x0 - 4 && x < l.x1 + 8 && (perto(y, l.y0 - 9, 13) || perto(y, l.y1 + 6, 12))) return "capacitor";
    if (m && x > m.x0 - folga && x < m.x1 + folga && y > m.y0 - 4 - folga && y < m.y1 + 4 + folga) return "material";
    if (perto(x, l.fio, 24) && perto(y, l.cy, 26)) return "bateria";
    if (estado.mostrar.tanque && x > l.tanqueX - 4 && x < l.tanqueX + l.tanqueW + 4 && perto(y, l.cy, 120)) return "bateria";
    if (x > l.x0 && x < l.x1 && y > l.y0 && y < l.y1) return "capacitor";
    return null;
  }
  return { lugar, lugarDoMaterial, desenhar, sob, tanque, ALTO };
})();

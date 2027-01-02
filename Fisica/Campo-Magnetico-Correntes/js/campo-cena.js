// O palco do modo Campo em 3D: condutores, limalha, linhas, sonda e pedacinhos. O estado vem pronto de modo-campo.js.
const CampoCena = (() => {
  const D = Desenho;
  const { u: com, limita, sorteio } = Comum;
  const { soma, vezes, escalar, vetorial, modulo, unitario } = Vetores;
  const { PI, cos, sin, exp, min, max, abs, hypot, floor } = Math;
  const AGULHAS = 620;
  const [FRACA, FORTE] = [[0.27, 0.25, 0.235], [1, 0.608, 0.443]];

  // O corte da limalha: passa pelo eixo do objeto, ou é perpendicular a ele. giro: 0, 1 ou 2.
  function corteDe(objetos, foco, { giro, d }) {
    const [u, v, w] = Calculo.base(foco.eixo);
    // Primeiro o plano que a câmera vê de frente.
    const [n1, n2] = abs(u[1]) >= abs(v[1]) ? [u, v] : [v, u];
    const normal = [n1, n2, w][giro];
    const p = soma(foco.c, vezes(normal, d));
    const b = giro === 2 ? (abs(v[2]) > 0.5 ? v : unitario(vetorial(normal, u))) : abs(w[2]) > 0.7 ? w : unitario(vetorial(normal, w));
    const a = giro === 2 ? unitario(vetorial(b, normal)) : abs(w[2]) > 0.7 ? unitario(vetorial(w, normal)) : w;
    let [A, B] = [0, 0];
    for (const o of objetos) for (const canto of Curvas.caixa(o)) {
      const f = soma(canto, vezes(p, -1));
      A = max(A, abs(escalar(f, a)));
      B = max(B, abs(escalar(f, b)));
    }
    return { p, a, b, normal, A: max(A, B * 0.5), B: max(B, A * 0.5) };
  }
  // O giro com que cada objeto fica bonito: o fio e o toroide mostram os círculos.
  const giroInicial = tipo => (["fio", "toroide"].includes(tipo) ? 2 : 0);

  // A parte de cada pedaço do condutor no campo da sonda: [{ meio, lado, trecho, B }].
  function pedacos(o, p, alcance) {
    const reto = (a, b) => ({ meio: vezes(soma(a, b), 0.5), lado: unitario(soma(b, vezes(a, -1))), trecho: [a, b], B: Calculo.segmento(o.I, a, b, p) });
    const [u, v, w] = Calculo.base(o.eixo);
    if (o.tipo === "fio") {
      const n = 24;
      const z = escalar(soma(p, vezes(o.c, -1)), w);
      if (!o.infinito) return Array.from({ length: n }, (_, k) => reto(soma(o.c, vezes(w, o.L * (k / n - 0.5))), soma(o.c, vezes(w, o.L * ((k + 1) / n - 0.5)))));
      // No infinito, os pedaços varrem ângulos iguais; os das pontas vão até longe.
      const d = modulo(soma(p, vezes(o.c, -1), vezes(w, -z))) || 1e-3;
      const em = k => soma(o.c, vezes(w, z + d * (k === 0 ? -1e6 : k === n ? 1e6 : Math.tan(PI * (k / n - 0.5)))));
      return Array.from({ length: n }, (_, k) => {
        const parte = reto(em(k), em(k + 1));
        if (k === 0 || k === n - 1) Object.assign(parte, { meio: soma(o.c, vezes(w, limita(k ? z + 9 * d : z - 9 * d, -alcance, alcance))), trecho: [] });
        return parte;
      });
    }
    if (o.tipo === "quadrada") {
      const cantos = Calculo.cantosDe(o);
      return cantos.flatMap((a, n) => {
        const b = cantos[(n + 1) % 4];
        const em = t => soma(vezes(a, 1 - t), vezes(b, t));
        return [0, 1, 2, 3, 4, 5].map(k => reto(em(k / 6), em((k + 1) / 6)));
      });
    }
    const arco = (centro, e1, e2, raio, I, n) => Array.from({ length: n }, (_, k) => {
      const em = t => soma(centro, vezes(e1, raio * cos(2 * PI * t)), vezes(e2, raio * sin(2 * PI * t)));
      const trecho = [0, 1, 2, 3, 4].map(j => em((k + j / 4) / n));
      return { meio: em((k + 0.5) / n), lado: vezes(unitario(soma(trecho[4], vezes(trecho[0], -1))), Math.sign(I) || 1), trecho, B: soma(...[0, 1, 2, 3].map(j => Calculo.segmento(I, trecho[j], trecho[j + 1], p))) };
    });
    if (o.tipo === "espira") return arco(o.c, u, v, o.R, o.I, 24);
    if (o.tipo === "helmholtz") return Calculo.espirasDe(o).flatMap(({ z, I }) => arco(soma(o.c, vezes(w, z)), u, v, o.R, I, 12));
    // Solenoide e toroide: cada pedaço é um grupo de voltas.
    const n = min(o.N, 30);
    return Array.from({ length: n }, (_, k) => {
      const [de, ate] = [floor(k * o.N / n), floor((k + 1) * o.N / n)];
      const partes = [];
      let desenho = null;
      for (let i = de; i < ate; i++) {
        const uma = { tipo: "espira", I: o.I, c: null, eixo: w, R: o.R };
        if (o.tipo === "solenoide") uma.c = soma(o.c, vezes(w, -o.L / 2 + (i + 0.5) * o.L / o.N));
        else {
          const fi = 2 * PI * i / o.N;
          const fora = soma(vezes(u, cos(fi)), vezes(v, sin(fi)));
          Object.assign(uma, { c: soma(o.c, vezes(fora, o.R)), eixo: vetorial(w, fora), R: o.r });
        }
        partes.push(Calculo.campoDe(uma)(p));
        if (i === floor((de + ate) / 2)) desenho = uma;
      }
      const roda = Curvas.de(desenho, 1)[0].pontos;
      return { meio: roda[8], lado: unitario(soma(roda[9], vezes(roda[8], -1))), trecho: [...roda, roda[0]], B: soma(...partes) };
    });
  }

  function criar(app) {
    const palco = Palco3D.montar(app);
    const { camera } = palco;
    let limalha = null; // { lugares, passo, de, para, agora, brilhos, tempo }
    let malha = null;
    let fase = 0;

    function condutores(objetos, alcance, foco) {
      const lista = objetos.flatMap(o => Curvas.de(o, alcance).map(curva => ({ ...curva, raio: Curvas.raio(o), cor: o === foco ? "#bcb8b1" : "#8f8a83" })));
      palco.tubos("fios", lista);
      return lista;
    }
    const aoAcaso = (n, corte) => {
      const fi = 2 * PI * sorteio(n, 4);
      return soma(vezes(corte.a, cos(fi)), vezes(corte.b, sin(fi)));
    };
    // campo null: corrente desligada. animado: as agulhas giram até o lugar.
    function porLimalha(corte, campo, metal, folga, animado) {
      if (!corte) {
        limalha = null;
        palco.agulhas({ quantas: 0, longo: 1, grosso: 1 }).pronto();
        return null;
      }
      const { lugares, passo } = Linhas.grade(corte, AGULHAS);
      const mesma = limalha && limalha.lugares.length === lugares.length;
      const o = campo ? Linhas.orientar(lugares, campo, metal, folga) : { lados: lugares.map(() => null), brilhos: lugares.map(() => 0), alto: 0, baixo: 0 };
      const para = o.lados.map((lado, n) => (campo ? lado : metal(lugares[n]) < folga ? null : aoAcaso(n, corte)));
      const de = para.map((lado, n) => (mesma && limalha.agora[n]) || aoAcaso(n, corte));
      limalha = { lugares, passo, para, de, agora: animado ? [...de] : para, brilhos: o.brilhos, alto: o.alto, baixo: o.baixo, tempo: animado && !Ciclo.parado() ? 0 : 9, pintada: false, luzDe: mesma ? limalha.brilhos : lugares.map(() => 0) };
      if (limalha.tempo) limalha.agora = para;
      malha = palco.agulhas({ quantas: lugares.length, longo: passo * 0.74, grosso: passo * 0.055 });
      return limalha;
    }
    // Um balanço que assenta em meio segundo; as agulhas mais fracas demoram mais.
    function moverLimalha(dt) {
      if (!limalha || limalha.pintada) return false;
      limalha.tempo += dt;
      const { tempo, lugares, de, para, brilhos, luzDe } = limalha;
      const cor = [0, 0, 0];
      lugares.forEach((p, n) => {
        const alvo = para[n];
        if (!alvo) {
          malha.por(n, [1e6, 0, 0], [0, 0, 1], cor);
          return;
        }
        const demora = 0.24 - 0.12 * brilhos[n];
        const parte = tempo > 2 ? 1 : 1 - exp(-tempo / demora) * cos(9 * tempo);
        let lado = alvo;
        if (parte !== 1) {
          // Uma agulha não tem ponta: gira pelo lado mais curto.
          const sinal = escalar(de[n], alvo) < 0 ? -1 : 1;
          lado = unitario(soma(vezes(de[n], sinal * (1 - parte)), vezes(alvo, parte)));
          if (!modulo(lado)) lado = alvo;
        }
        limalha.agora[n] = lado;
        const luz = luzDe[n] + (brilhos[n] - luzDe[n]) * min(1, tempo / 0.5);
        for (let k = 0; k < 3; k++) cor[k] = FRACA[k] + (FORTE[k] - FRACA[k]) * luz;
        malha.por(n, p, lado, cor);
      });
      malha.pronto();
      if (tempo > 2) limalha.pintada = true;
      return !limalha.pintada;
    }
    function porLinhas(lista, tamanho) {
      palco.linhas("campo", lista.map(({ pontos }) => ({ pontos, cor: "#f1f0ee", opacidade: 0.62 })));
      palco.bicos("campo", lista.flatMap(({ bicos }) => bicos.map(({ p, u }) => ({ p, u, raio: 0.011 * tamanho, longo: 0.036 * tamanho, cor: "#f1f0ee" }))));
    }
    // Os pontinhos da corrente, que correm no sentido dela.
    function corrente(objetos, curvas, dt, ligada) {
      fase += dt * 0.22;
      const lista = [];
      let n = 0;
      for (const o of objetos) for (const _ of Curvas.de(o, 1)) {
        const curva = curvas[n++];
        if (!ligada || !o.I || !curva) continue;
        const quantos = { fio: 12, solenoide: min(60, 4 + 2 * Curvas.naTela(o)), toroide: 40 }[o.tipo] || 14;
        for (const p of Curvas.andar(curva, quantos, fase * Math.sign(o.I))) lista.push({ p, raio: curva.raio * 1.75, cor: D.LARANJA });
      }
      palco.bolas("corrente", lista);
    }

    // ---- Por cima, no canvas comum
    const naTela = p => camera.paraTela(p);
    // Uma seta de "longo" pixels a partir de p, no sentido u.
    function seta(g, p, u, longo, cor, largura) {
      const a = naTela(p);
      const b = naTela(soma(p, vezes(u, longo / camera.porMetro(p))));
      D.seta(g, a[0], a[1], b[0], b[1], D.FUNDO, largura + 4);
      D.seta(g, a[0], a[1], b[0], b[1], cor, largura);
      return b;
    }
    function sonda(g, { p, B, forca, dentro, sobre }) {
      const [x, y] = naTela(p);
      const m = modulo(B);
      if (m > 0 && !dentro) {
        const [bx, by] = seta(g, p, vezes(B, 1 / m), 46 + 84 * forca, D.LARANJA, 4.5);
        const longe = hypot(bx - x, by - y) || 1;
        D.letra(g, "B", bx + 14 * (bx - x) / longe, by + 14 * (by - y) / longe, { cor: D.LARANJA, tamanho: 17, peso: 600 });
      }
      D.anel(g, x, y, 10, sobre ? D.BRANCO : D.LARANJA, 3, D.FUNDO);
      D.letra(g, "sonda", x, y + 24, { tamanho: 13 });
    }
    // A mão direita: o polegar na corrente, os dedos em volta do fio.
    function mao(g, o, curva) {
      const { pontos } = curva;
      // O trecho mais perto da câmera.
      let melhor = 0;
      for (let k = 0; k < pontos.length - 1; k += 1) if (naTela(pontos[k])[2] < naTela(pontos[melhor])[2]) melhor = k;
      const [a, b] = [pontos[melhor], pontos[melhor + 1] || pontos[0]];
      const fio = o.tipo === "fio" || o.tipo === "quadrada";
      const p = fio ? (o.tipo === "fio" ? soma(o.c, vezes(unitario(o.eixo), 0.22 * o.L)) : vezes(soma(a, b), 0.5)) : a;
      const t = vezes(unitario(soma(b, vezes(a, -1))), Math.sign(o.I) || 1);
      const [e1, e2] = Calculo.base(t);
      const raio = 26 / camera.porMetro(p);
      const volta = Array.from({ length: 34 }, (_, k) => naTela(soma(p, vezes(e1, raio * cos(k * 0.16)), vezes(e2, raio * sin(k * 0.16)))));
      D.traco(g, volta, D.FUNDO, 6);
      D.traco(g, volta, D.BRANCO, 2.2);
      const [c, d] = [volta.at(-3), volta.at(-1)];
      D.seta(g, c[0], c[1], d[0] + (d[0] - c[0]), d[1] + (d[1] - c[1]), D.BRANCO, 2.4);
      const ponta = seta(g, p, t, 58, D.LARANJA, 3);
      D.letra(g, "I", ponta[0], ponta[1] - 13, { cor: D.LARANJA, tamanho: 15, peso: 600 });
    }
    // Um pedaço, a sua parte dB e a pilha das partes até ele.
    function pilha(g, { partes, k, p, total, forca, estreito }) {
      const parte = partes[k];
      const m = modulo(total);
      if (!parte || !(m > 0)) return;
      if (parte.trecho.length) D.traco(g, parte.trecho.map(naTela), D.LARANJA, 7);
      const [a, b] = [naTela(parte.meio), naTela(p)];
      D.traco(g, [a, b], D.SUAVE, 1.4, [5, 4]);
      const longe = hypot(b[0] - a[0], b[1] - a[1]);
      if (longe > 60) D.seta(g, a[0], a[1], a[0] + 38 * (b[0] - a[0]) / longe, a[1] + 38 * (b[1] - a[1]) / longe, D.SUAVE, 2.4);
      D.letra(g, "r", (a[0] + b[0]) / 2 + 8, (a[1] + b[1]) / 2 - 8, { cor: D.SUAVE, tamanho: 14 });
      const dl = seta(g, parte.meio, parte.lado, 40, D.BRANCO, 3);
      D.letra(g, "I dl", dl[0], dl[1] - 13, { tamanho: 14 });
      const escala = (46 + 84 * forca) / m;
      // Um pouco ao lado da seta de B, para as duas se verem.
      const lado = 11 / camera.porMetro(p);
      const { direita, cima } = camera.eixos();
      const Btela = [escalar(total, direita), escalar(total, cima)];
      const alem = hypot(...Btela) || 1;
      let agora = soma(p, vezes(direita, lado * Btela[1] / alem), vezes(cima, -lado * Btela[0] / alem));
      for (let n = 0; n <= k; n++) {
        const longo = modulo(partes[n].B) * escala;
        const novo = soma(agora, vezes(unitario(partes[n].B), longo / camera.porMetro(p)));
        const [q, r] = [naTela(agora), naTela(novo)];
        D.traco(g, [q, r], n === k ? D.BRANCO : n % 2 ? "#ffd2bc" : "#d9835d", n === k ? 6 : 5);
        agora = novo;
        if (n === k) D.letra(g, "dB", r[0] + 16, r[1] + 4, { tamanho: 14, lado: "left" });
      }
      const somado = soma(...partes.slice(0, k + 1).map(({ B }) => B));
      const linhas = [`Pedaço ${k + 1} de ${partes.length}: dB = ${com(modulo(parte.B), "T", 3)}`, `Somados até aqui: ${com(modulo(somado), "T", 3)} de ${com(m, "T", 3)}`];
      const x = app.espaco().x + 4;
      linhas.forEach((texto, n) => D.letra(g, texto, x, 24 + 20 * n, { lado: "left", tamanho: estreito ? 12 : 14, peso: n ? 600 : 500 }));
    }
    function legenda(g, B, dentro) {
      const x = app.largura - 14;
      const letra = { lado: "right", tamanho: 12, cor: D.SUAVE };
      if (!dentro) D.letra(g, `sonda: Bx = ${com(B[0], "T", 3)}, By = ${com(B[1], "T", 3)}, Bz = ${com(B[2], "T", 3)}`, x, app.altura - (app.estreito() ? 62 : 40), letra);
      if (limalha?.alto > 0) D.letra(g, `limalha: de ${com(limalha.baixo, "T", 2)} (cinza) a ${com(limalha.alto, "T", 2)} (laranja)`, x, app.altura - (app.estreito() ? 46 : 22), letra);
    }
    return { palco, camera, condutores, porLimalha, moverLimalha, porLinhas, corrente, sonda, mao, pilha, legenda, seta, naTela, limalha: () => limalha };
  }
  return { criar, corteDe, giroInicial, pedacos };
})();

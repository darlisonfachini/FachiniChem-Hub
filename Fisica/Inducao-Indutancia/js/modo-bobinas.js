// Experimento 5: duas bobinas no mesmo eixo, deitado. O lado positivo é o da direita. Com ferro no meio, um transformador ideal.
const ModoBobinas = (() => {
  const D = Desenho;
  const { u, metros, campo, escolha, limita, entre, limpo, fracao, linha, raiz, tabela, emPassos } = Comum;
  const { PI, abs, sign, max, min, sin, cos, sqrt, hypot } = Math;
  const RX = 0.26; // quanto a roda aparece de lado
  // Raios quase iguais: os fios se encostariam, e a conta das espiras não vale. A distância mínima separa as duas.
  const dMinima = ({ R1, R2, l1, l2 }) => (abs(R1 - R2) < 0.25 * max(l1, l2) ? (l1 + l2) / 2 : 0);
  const inicial = () => ({ N1: 100, R1: 0.05, l1: 0.02, N2: 200, R2: 0.03, l2: 0.02, d: 0.04, fonte: "seno", I0: 1, f: 50, tempo: 0.02, ferro: false, V1: 220, mostrar: { linhas: true, lenz: true } });
  const serve = e => ["N1", "N2"].every(k => Number.isInteger(e[k]) && entre(e[k], 1, 1e5)) && ["R1", "R2", "l1", "l2"].every(k => entre(e[k], 0.999e-3, 10.01)) && entre(e.d, dMinima(e) * (1 - 1e-9), 100)
    && ["seno", "degrau", "rampa"].includes(e.fonte) && entre(e.I0, -1e4, 1e4) && entre(e.f, 0.0099, 1e7) && entre(e.tempo, 1e-7, 1000) && typeof e.ferro === "boolean" && entre(e.V1, 0, 1e6) && Boolean(e.mostrar);

  function montar(app, ler) {
    let selo = null;
    let marca = "";
    let contas = {};
    let filme = null; // { de, ate, passou }: a segunda bobina se afasta sozinha
    const ideal = () => ler().ferro;
    const omega = () => 2 * PI * ler().f;

    function retrato(t) {
      const { N1, N2, V1 } = ler();
      if (ideal()) {
        const v1 = sqrt(2) * V1 * sin(omega() * t);
        // O fluxo por volta é o mesmo nas duas: ε = −N dΦ/dt.
        return { i: 0, v1, eps: v1 * N2 / N1, fi: sqrt(2) * V1 / (N1 * omega()) * cos(omega() * t), varia: -v1 / N1 };
      }
      const { i, varia } = Calculo.fonte(ler(), t);
      return { i, di: varia, fi: contas.M * i / N2, varia: contas.M * varia / N2, eps: -contas.M * varia || 0 };
    }
    const seno = () => ideal() || ler().fonte === "seno";
    const corrida = Corrida.criar({
      app, andar: (_dt, t) => retrato(t),
      fim: () => (seno() ? Infinity : 1.5 * ler().tempo),
      janela: () => (seno() ? 3 / ler().f : 1.6 * ler().tempo),
      razao: () => (seno() ? min(1, 0.6 / ler().f) : ler().tempo > 1 && ler().tempo < 10 ? 1 : 1.5 * ler().tempo / 4),
      linhas: () => (ideal()
        ? [{ nome: "V₁", unidade: "V", cor: D.BRANCO, valor: ({ v1 }) => v1 }, { nome: "V₂", unidade: "V", cor: D.LARANJA, valor: ({ eps }) => eps }]
        : [{ nome: "I₁", unidade: "A", cor: "#a3a09b", valor: ({ i }) => i }, { nome: "Φ₂", unidade: "Wb", cor: D.BRANCO, valor: ({ fi }) => fi }, { nome: "ε₂", unidade: "V", cor: D.LARANJA, valor: ({ eps }) => eps }]),
      descricao: "Osciloscópio: a corrente da primeira bobina, o fluxo por volta na segunda e a tensão nela. As setas movem o cursor."
    });
    function mudou() {
      const { N1, N2, R1, R2, l1, l2, d, fonte, f, tempo, ferro } = ler();
      const nova = JSON.stringify([fonte, fonte === "seno" || ferro ? f : 0, tempo, ferro]);
      const M = N1 * N2 * Calculo.mutua(R1, R2, d);
      const [L1, L2] = [Calculo.propria(N1, R1, l1), Calculo.propria(N2, R2, l2)];
      contas = { M, L1, L2, ideal1: Calculo.propriaIdeal(N1, R1, l1), ideal2: Calculo.propriaIdeal(N2, R2, l2), media: N1 * N2 * Calculo.mutuaMedia(R1, l1, R2, l2, d) };
      if (nova !== marca) {
        marca = nova;
        corrida.comecar();
      } else corrida.refazer(ponto => retrato(ponto.t));
      if (selo && !quais().includes(selo)) selo = null;
    }
    // Raio ou comprimento novos podem juntar demais as bobinas: a distância acompanha.
    function trocar(extra, opcoes) {
      const novo = { ...ler(), ...extra };
      const menor = dMinima(novo);
      const empurra = novo.d < menor;
      app.trocar(empurra ? { ...extra, d: menor } : extra, opcoes);
      if (empurra && extra.d === undefined) app.avisar("As bobinas se afastaram para não se encostarem.");
    }

    // ---- Onde fica cada coisa, em pixels
    function lugares() {
      const { x, w } = app.espaco();
      const { R1, R2, l1, l2, d } = ler();
      const estreito = app.estreito();
      const maior = max(R1, R2);
      const alto = min(app.altura * (estreito ? 0.2 : 0.23), w * 0.17);
      const util = w - 2 * RX * alto - (estreito ? 24 : 90);
      const escala = min(alto / maior, util / (d + (l1 + l2) / 2 + 1e-12), util / (6.2 * maior));
      const x1 = x + (estreito ? 12 : 45) + RX * alto + l1 * escala / 2;
      return { escala, x1, y: app.altura * (estreito ? 0.5 : 0.52), x2: x1 + d * escala, longe: (util - (l1 + l2) / 2 * escala) / escala };
    }
    const quantas = (N, comprida) => min(N, limita(Math.round(comprida / 9) + 1, 2, 7)); // voltas desenhadas

    // ---- Desenho
    function roda(g, x, y, r, frente, cor, largura) {
      g.beginPath();
      g.ellipse(x, y, RX * r, r, 0, frente ? PI / 2 : -PI / 2, frente ? 1.5 * PI : PI / 2);
      g.strokeStyle = cor;
      g.lineWidth = largura;
      g.stroke();
    }
    function bobina(g, x, y, r, comprida, N, frente, acesa) {
      const n = quantas(N, comprida);
      for (let k = 0; k < n; k++) roda(g, x + (n > 1 ? comprida * (k / (n - 1) - 0.5) : 0), y, r, frente, frente ? (acesa ? D.BRANCO : "#c9c5c0") : "#7d7974", frente ? 3.4 : 2.6);
    }
    function bolinhas(g, x, y, r, comprida, N, corrente, passo) {
      if (!corrente) return;
      const n = quantas(N, comprida);
      const meia = Math.ceil(n / 2);
      for (let k = 0; k < n; k += n > 4 ? 2 : 1) for (let b = 0; b < 10; b++) {
        const teta = 2 * PI * (b + passo + 0.37 * k * meia) / 10;
        const deFrente = cos(teta) < 0;
        D.disco(g, x + (n > 1 ? comprida * (k / (n - 1) - 0.5) : 0) + RX * r * cos(teta), y - r * sin(teta), deFrente ? 3.6 : 2.4, deFrente ? D.LARANJA : "#a5694f");
      }
    }
    function desenhar(g, w, _h, dt) {
      if (filme) andarFilme(dt);
      const anda = corrida.quadro(dt);
      const agora = corrida.agora();
      if (ideal()) transformador(g, agora, anda ? dt : 0);
      else soltas(g, w, agora, anda ? dt : 0);
      return anda || Boolean(filme);
    }
    function soltas(g, w, agora, dt) {
      const { R1, R2, l1, l2, N1, N2, d, I0, mostrar } = ler();
      const { escala, x1, x2, y } = lugares();
      const [r1, r2] = [R1 * escala, R2 * escala];
      const parte = I0 ? agora.i / I0 : 0;
      if (mostrar.linhas) linhasDeCampo(g, x1, y, r1, parte * sign(I0));
      D.traco(g, [[x1 - r1 - 20, y], [x2 + r2 + 30, y]], "rgb(241 240 238 / .22)", 1.2, [6, 6]);
      bobina(g, x1, y, r1, l1 * escala, N1, false);
      brilho(g, x1, y, r1, l1 * escala, parte * parte);
      bobina(g, x2, y, r2, l2 * escala, N2, false);
      bobina(g, x1, y, r1, l1 * escala, N1, true, app.sobre === "primeira" || app.escolhida === "primeira");
      bobina(g, x2, y, r2, l2 * escala, N2, true, app.sobre === "segunda" || app.escolhida === "segunda");
      const picoDe = max(1e-30, ...corrida.pontos().slice(-600).map(({ eps }) => abs(eps)));
      const vaiVem = agora.di === undefined ? 0 : agora.i;
      bolinhas(g, x1, y, r1, l1 * escala, N1, vaiVem, andadas(0, parte * sign(I0) * dt * 5));
      bolinhas(g, x2, y, r2, l2 * escala, N2, agora.eps, andadas(1, agora.eps / picoDe * dt * 5));
      const estreito = app.estreito();
      const chao = y + max(r1, r2);
      fonteEMedidor(g, x1, x2, y, r1, r2, chao, agora);
      // A distância, entre os centros.
      if (d) {
        const cota = y - max(r1, r2) - 16;
        D.traco(g, [[x1, cota], [x2, cota]], D.CINZA, 1.2);
        for (const x of [x1, x2]) D.traco(g, [[x, cota - 5], [x, cota + 5]], D.CINZA, 1.2);
        D.letra(g, metros(d, 3), (x1 + x2) / 2, cota - 11, { tamanho: 13, cor: D.SUAVE });
      }
      if (selo === "longe") graficoDaDistancia(g, w);
      if (mostrar.lenz && !(selo === "longe" && estreito)) setas(g, agora);
    }
    const passos = [0, 0];
    const andadas = (qual, quanto) => (passos[qual] = (passos[qual] + quanto) % 10);
    // Três setas deitadas, com os nomes: o B que atravessa a segunda, para onde muda, e o B que a corrente dela cria.
    function setas(g, agora) {
      const { x } = app.espaco();
      const meio = x + 40;
      const maior = max(1e-30, ...corrida.pontos().slice(-600).map(({ fi }) => abs(fi)));
      const uma = (n, sinal, longo, cor, nome) => {
        const yy = 24 + 24 * n;
        if (!sinal) D.disco(g, meio, yy, 3, cor);
        else D.seta(g, meio - sinal * longo / 2, yy, meio + sinal * longo / 2, yy, cor, 3.6);
        D.letra(g, nome, x + 88, yy, { lado: "left", cor, tamanho: 13, peso: 600 });
      };
      uma(0, sign(agora.fi), 24 + 44 * abs(agora.fi) / maior, D.BRANCO, "B da primeira, na segunda");
      const muda = abs(agora.varia) > pouco();
      uma(1, muda ? sign(agora.varia) : 0, 44, "#a3a09b", !muda ? "não muda" : agora.fi * agora.varia >= 0 ? "cresce" : "diminui");
      uma(2, muda ? -sign(agora.varia) : 0, 56, D.LARANJA, muda ? "B da corrente induzida" : "sem corrente induzida");
    }
    const pouco = () => 1e-3 * max(1e-30, ...corrida.pontos().slice(-600).map(({ varia }) => abs(varia)));
    function brilho(g, x, y, r, comprida, forte) {
      if (forte < 0.004) return;
      const luz = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      luz.addColorStop(0, `rgb(255 170 125 / ${0.5 * forte})`);
      luz.addColorStop(1, "rgb(255 155 113 / 0)");
      g.save();
      g.translate(x, y);
      g.scale(RX * r + comprida / 2 + 6, r);
      g.fillStyle = luz;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    function fonteEMedidor(g, x1, x2, y, r1, r2, chao, agora) {
      const { fonte, l1, l2 } = ler();
      const { escala } = lugares();
      const yy = min(chao + 40, app.altura - (app.estreito() ? 92 : 78));
      const junto = max(0, 76 - (x2 - x1)); // perto demais: a fonte vai para a esquerda e o medidor, para a direita
      const [xf, xm] = [x1 - junto * 0.6, x2 + junto * 0.6];
      for (const [x, r, l, para] of [[x1, r1, l1, xf], [x2, r2, l2, xm]]) for (const lado of [-1, 1]) D.traco(g, [[x + lado * max(3, l * escala / 2), y + r], [para + lado * 12, yy - 8]], D.SUAVE, 1.8);
      D.anel(g, xf, yy, 16, app.sobre === "fonte" || app.escolhida === "fonte" ? D.BRANCO : D.SUAVE, 2, D.FUNDO);
      const onda = Array.from({ length: 21 }, (_, k) => {
        const p = k / 20;
        const alto = fonte === "seno" ? sin(2 * PI * p) * 5 : fonte === "rampa" ? 10 * min(1, p * 1.5) - 5 : 10 * (1 - cos(PI * min(1, p * 1.4))) / 2 - 5;
        return [xf - 9 + 18 * p, yy - alto];
      });
      D.traco(g, onda, D.SUAVE, 1.8);
      D.anel(g, xm, yy, 16, D.LARANJA, 2, D.FUNDO);
      D.letra(g, "V", xm, yy + 1, { cor: D.LARANJA, tamanho: 14, peso: 700, contorno: false });
      D.letra(g, `I₁ = ${u(agora.i, "A", 3)}`, xf - (app.estreito() ? 14 : 24), yy + 28, { lado: app.estreito() ? "left" : "center", tamanho: 13, cor: D.SUAVE });
      if (x2 - x1 + 1.2 * junto > 130 || !app.estreito()) D.letra(g, `ε₂ = ${u(agora.eps, "V", 3)}`, xm + (xm - xf < 130 ? 60 : 0), yy + 28, { tamanho: 13, cor: D.LARANJA });
    }
    // As linhas de B da primeira, em unidades do raio dela. São as curvas de fluxo constante: valem para qualquer raio.
    let curvas = null;
    function linhasDeCampo(g, x, y, r, parte) {
      curvas ||= [0.25, 0.45, 0.62, 0.76, 0.87].map(tracar);
      const alfa = 0.12 + 0.4 * abs(parte);
      for (const curva of curvas) for (const lado of [1, -1]) {
        D.traco(g, curva.map(([a, b]) => [x + a * r, y + lado * b * r]), `rgb(241 240 238 / ${alfa})`, 1.2);
        if (!parte) continue;
        // A ponta mostra o sentido, no trecho de dentro.
        const n = 6 * sign(parte);
        const [p, q] = [curva.at(0), curva.at(n > 0 ? n : n - 1)];
        const px = x + p[0] * r;
        const vai = sign(q[0] - p[0]) * 7;
        D.traco(g, [[px - vai * 0.6, y + lado * p[1] * r - 4], [px + vai * 0.6, y + lado * p[1] * r], [px - vai * 0.6, y + lado * p[1] * r + 4]], `rgb(241 240 238 / ${alfa + 0.25})`, 1.5);
      }
    }
    function tracar(comeco) {
      const fluxo = (z, r) => Calculo.mutua(1, r, z);
      const lado = (z, r) => {
        const h = 1e-4;
        const [bz, br] = [(fluxo(z, r + h) - fluxo(z, r - h)) / r, -(fluxo(z + h, r) - fluxo(z - h, r)) / r];
        const tamanho = hypot(bz, br);
        return [bz / tamanho, br / tamanho];
      };
      const pontos = [[0, comeco]];
      const passo = 0.03;
      for (let k = 0; k < 900; k++) {
        const [z, r] = pontos.at(-1);
        const [a, b] = lado(z, r);
        const [c, d] = lado(z + a * passo / 2, max(2e-3, r + b * passo / 2));
        const novo = [z + c * passo, max(2e-3, r + d * passo)];
        pontos.push(novo);
        if (hypot(...novo) > 7 || (k > 10 && hypot(novo[0], novo[1] - comeco) < passo * 0.8)) break;
      }
      if (hypot(pontos.at(-1)[0], pontos.at(-1)[1] - comeco) < 0.05) return [...pontos, pontos[0]];
      // Não fechou dentro do quadro: a outra metade é o espelho.
      return [...pontos.slice(1).reverse().map(([z, r]) => [-z, r]), ...pontos];
    }
    function graficoDaDistancia(g, w) {
      const { N1, N2, R1, R2, d } = ler();
      const estreito = app.estreito();
      const [largo, alto] = estreito ? [w - 20, 150] : [330, 190];
      const [x, y] = [w - largo - 10, 10];
      g.fillStyle = "rgb(20 19 17)";
      g.fillRect(x, y, largo, alto);
      const menor = dMinima(ler());
      const ate = max(4 * max(R1, R2), 1.15 * d);
      const em = distancia => N1 * N2 * Calculo.mutua(R1, R2, distancia);
      const area = { x: x + 54, y: y + 30, w: largo - 72, h: alto - 68 };
      const { X, Y } = Grafico.eixos(g, area, { de: 0, ate, nome: "distância", unidade: "m" }, { de: 0, ate: 1.08 * em(max(menor, 1e-6 * ate)), nome: "M", unidade: "H" });
      Grafico.curva(g, area, Array.from({ length: 121 }, (_, k) => max(1e-6 * ate, menor) + (ate - menor) * k / 120).map(cada => [X(cada), Y(em(cada))]), { cor: D.LARANJA, traco: [] });
      D.disco(g, X(d), Y(em(d)), 5, D.BRANCO);
    }
    // ---- Com ferro no meio
    function lugaresDoFerro() {
      const { x, w } = app.espaco();
      const estreito = app.estreito();
      const [largo, alto] = [min(w * 0.6, 420), estreito ? 170 : 250];
      return { x: x + (w - largo) / 2, y: app.altura * (estreito ? 0.44 : 0.46) - alto / 2, largo, alto, grosso: estreito ? 26 : 40 };
    }
    function transformador(g, agora, dt) {
      const { N1, N2, V1, mostrar } = ler();
      const { x, y, largo, alto, grosso } = lugaresDoFerro();
      const estreito = app.estreito();
      g.fillStyle = app.sobre === "nucleo" || app.escolhida === "nucleo" ? "#4a4640" : "#3b3833";
      g.beginPath();
      g.rect(x, y, largo, alto);
      g.rect(x + grosso, y + grosso, largo - 2 * grosso, alto - 2 * grosso);
      g.fill("evenodd");
      const pico = sqrt(2) * V1 / (N1 * omega()) || 1;
      if (mostrar.linhas) {
        // O fluxo dá a volta no ferro, para um lado e para o outro.
        const passo = andadas(0, agora.fi / pico * dt * 2.4);
        const m = grosso / 2;
        const cantos = [[x + m, y + alto - m], [x + m, y + m], [x + largo - m, y + m], [x + largo - m, y + alto - m]];
        D.traco(g, [...cantos, cantos[0]], `rgb(241 240 238 / ${0.15 + 0.4 * abs(agora.fi) / pico})`, 1.4);
        const curva = { pontos: Array.from({ length: 120 }, (_, k) => {
          const p = k / 120 * 4;
          const n = Math.floor(p);
          const [a, b] = [cantos[n], cantos[(n + 1) % 4]];
          return a.map((valor, e) => valor + (b[e] - valor) * (p - n));
        }), fechado: true };
        for (const [px, py] of Experimentos.andar(curva, 16, passo)) D.disco(g, px, py, 3, D.BRANCO);
      }
      const enrola = (lado, N, cor, qual) => {
        // As voltas desenhadas seguem a razão entre as duas.
        const n = limita(Math.round(16 * N / max(N1, N2)), 2, 16);
        const xc = lado < 0 ? x + grosso / 2 : x + largo - grosso / 2;
        const altura = alto - 2 * grosso - 24;
        for (let k = 0; k < n; k++) {
          const yy = y + alto / 2 + altura * (n > 1 ? (k / (n - 1) - 0.5) * min(1, n / 9) : 0);
          D.traco(g, [[xc - grosso / 2 - 6, yy + 3], [xc + grosso / 2 + 6, yy - 3]], D.FUNDO, 7);
          D.traco(g, [[xc - grosso / 2 - 6, yy + 3], [xc + grosso / 2 + 6, yy - 3]], app.sobre === qual || app.escolhida === qual ? D.BRANCO : cor, 4);
        }
      };
      enrola(-1, N1, "#c9c5c0", "primeira");
      enrola(1, N2, D.LARANJA, "segunda");
      const baixo = y + alto + 22;
      const letra = (texto, px, py, cor, tamanho = 14) => D.letra(g, texto, px, py, { cor, tamanho, peso: 600 });
      letra(`${Unidades.paraCampo(N1)} ${N1 === 1 ? "volta" : "voltas"}`, x + grosso / 2, baixo, D.SUAVE);
      letra(`${Unidades.paraCampo(N2)} ${N2 === 1 ? "volta" : "voltas"}`, x + largo - grosso / 2, baixo, D.SUAVE);
      letra(u(V1, "V", 3), x + grosso / 2, y - 18, D.BRANCO, estreito ? 15 : 18);
      letra(u(V1 * N2 / N1, "V", 3), x + largo - grosso / 2, y - 18, D.LARANJA, estreito ? 15 : 18);
      letra("ferro", x + largo / 2, y + alto - grosso / 2, "#a3a09b", 13);
      letra("ideal", x + largo / 2, y + alto / 2, "#7d7974", 13);
    }

    // ---- O passeio da segunda bobina
    const porDistancia = (d, guardar = false) => trocar({ d: limita(emPassos(d, max(ler().R1, ler().R2)), dMinima(ler()), 10) }, { guardar });
    function andarFilme(dt) {
      if (Ciclo.parado()) filme.passou = 1;
      filme.passou = min(1, filme.passou + dt / 7);
      const { de, ate, passou } = filme;
      porDistancia(de + (ate - de) * Ciclo.suave(passou));
      if (passou >= 1) {
        filme = null;
        setTimeout(app.mostrar);
      }
    }

    // ---- Mouse e teclado
    const dentro = (x, y, xc, yc, rx, ry) => ((x - xc) / rx) ** 2 + ((y - yc) / ry) ** 2 < 1;
    function sob(x, y, folga) {
      const { R1, R2, l1, l2 } = ler();
      if (ideal()) {
        const { x: x0, y: y0, largo, alto, grosso } = lugaresDoFerro();
        if (y < y0 - 30 || y > y0 + alto + 34 || x < x0 - 30 || x > x0 + largo + 30) return null;
        if (x < x0 + grosso + 14 && y > y0 + grosso) return { id: "primeira" };
        if (x > x0 + largo - grosso - 14 && y > y0 + grosso) return { id: "segunda" };
        return y < y0 + grosso || y > y0 + alto - grosso ? { id: "nucleo" } : null;
      }
      const { escala, x1, x2, y: meio } = lugares();
      const de = (xc, R, l) => dentro(x, y, xc, meio, RX * R * escala + l * escala / 2 + 10 + folga, R * escala + 8 + folga);
      if (de(x2, R2, l2)) {
        const antes = ler().d;
        return { id: "segunda", cursor: "ew-resize", mover(_x, _y, dx) {
          filme = null;
          porDistancia(min(antes + dx / escala, max(antes, lugares().longe)));
        } };
      }
      const [xf, , yf] = daFonte();
      if (hypot(x - xf, y - yf) < 20 + folga) return { id: "fonte" };
      return de(x1, R1, l1) ? { id: "primeira" } : null;
    }
    function daFonte() {
      const { R1, R2 } = ler();
      const { escala, x1, x2, y } = lugares();
      const junto = max(0, 76 - (x2 - x1));
      return [x1 - junto * 0.6, x2 + junto * 0.6, min(y + max(R1, R2) * escala + 40, app.altura - (app.estreito() ? 92 : 78))];
    }
    function alvos() {
      const { N1, N2, d } = ler();
      const nomes = { primeira: `Primeira bobina, de ${Unidades.paraCampo(N1)} voltas`, segunda: `Segunda bobina, de ${Unidades.paraCampo(N2)} voltas` };
      if (ideal()) {
        const { x, y, largo, alto, grosso } = lugaresDoFerro();
        return [{ id: "primeira", x: x + grosso / 2, y: y + alto / 2, rotulo: nomes.primeira }, { id: "segunda", x: x + largo - grosso / 2, y: y + alto / 2, rotulo: nomes.segunda }, { id: "nucleo", x: x + largo / 2, y: y + grosso / 2, rotulo: "Ferro e tensão da rede" }];
      }
      const { x1, x2, y, escala } = lugares();
      const [xf, , yf] = daFonte();
      return [
        { id: "primeira", x: x1 - RX * ler().R1 * escala, y, rotulo: nomes.primeira },
        { id: "segunda", x: x2 + RX * ler().R2 * escala, y, rotulo: `${nomes.segunda}, a ${metros(d, 3)}. As setas para os lados a movem.`, setas: dx => dx && porDistancia(ler().d + dx * 0.1 * max(ler().R1, ler().R2), true) },
        { id: "fonte", x: xf, y: yf, rotulo: "Fonte de corrente" }
      ];
    }
    const MM = [["mm", 1e-3], ["cm", 0.01], ["m", 1]];
    function ficha(id, quadro) {
      const um = (rotulo, nome, unidade, faixa, texto) => [campo(rotulo, unidade, faixa, texto, ler()[nome], valor => trocar({ [nome]: nome[0] === "N" ? Math.round(valor) : valor })), () => ler()[nome]];
      const HZ = um("Frequência", "f", "Hz", [0.01, 1e7], "de 0,01 Hz a 10 MHz");
      if (id === "nucleo") return Comum.ficha(quadro, "Rede e ferro", [um("Tensão eficaz na primeira", "V1", "V", [0, 1e6], "de 0 a 1 MV"), HZ, [Ficha.criar("p", "", "Ideal: todo o fluxo passa pelas duas bobinas, e nada se perde."), null]]);
      if (id === "fonte") {
        const { fonte } = ler();
        return Comum.ficha(quadro, "Fonte", [
          [escolha("Corrente", [["seno", "Alternada (seno)"], ["degrau", "Sobe com calma e fica"], ["rampa", "Rampa"]], fonte, valor => trocar({ fonte: valor })), () => ler().fonte],
          um(fonte === "seno" ? "Corrente de pico" : "Corrente final", "I0", "A", [-1e4, 1e4], "de −10 a 10 kA"), fonte === "seno" ? HZ : um("Tempo de subida", "tempo", "s", [1e-7, 1000], "de 0,1 µs a 1000 s")
        ]);
      }
      const k = id === "primeira" ? 1 : 2;
      const voltas = um("Voltas", `N${k}`, [["", 1]], [1, 1e5], "inteiro de 1 a 100 000");
      if (ideal()) return Comum.ficha(quadro, k === 1 ? "Primeira bobina" : "Segunda bobina", [voltas]);
      const lista = [voltas, um("Raio", `R${k}`, MM, [1e-3, 10], "de 1 mm a 10 m"), um("Comprimento", `l${k}`, MM, [1e-3, 10], "de 1 mm a 10 m")];
      if (k === 2) lista.push([campo("Distância entre os centros", MM, [0, 10], "de 0 a 10 m", ler().d, valor => {
        const menor = dMinima(ler());
        trocar({ d: max(valor, menor) });
        if (valor < menor) app.avisar(`Com raios quase iguais, a menor distância é ${metros(menor, 3)}.`);
      }), () => ler().d]);
      return Comum.ficha(quadro, k === 1 ? "Primeira bobina" : "Segunda bobina", lista);
    }

    // ---- O que a página diz
    const erroIdeal = k => 100 * (contas[`ideal${k}`] / contas[`L${k}`] - 1);
    const porCento = valor => `${Unidades.simples(valor, 2)}%`;
    const quais = () => (ideal() ? ["razao", "alternada", "potencia"] : ["mutua", "varia", "longe", "energia", "propria"]);
    const NOMES = {
      mutua: () => `M = ${u(contas.M, "H", 3)}`, varia: () => "A tensão segue a mudança da corrente", longe: () => "Longe, M cai depressa", energia: () => "Energia na bobina: ½LI²",
      propria: () => `A conta ideal erra ${porCento(erroIdeal(1))}`, razao: () => "V₂/V₁ = N₂/N₁", alternada: () => "Só com corrente alternada", potencia: () => "Menos tensão, mais corrente"
    };
    const vezesDe = () => ler().N2 / ler().N1;
    const frases = {
      mutua: () => `Se I₁ muda 1 A em 1 s, aparecem ${u(contas.M, "V", 3)} na segunda. A conta vale nos dois sentidos.`,
      varia: () => (ler().fonte === "seno" ? "A tensão é maior quando a corrente passa pelo zero, onde ela muda mais depressa." : "Quando a corrente para de mudar, a tensão some, por maior que seja a corrente."),
      longe: () => "Bem longe, dobrar a distância divide M por 8.",
      energia: () => `Agora, ${u(Calculo.energia(contas.L1, corrida.agora().i), "J", 3)} estão no campo da primeira bobina. É o brilho dentro dela.`,
      propria: () => `L₁ = ${u(contas.L1, "H", 3)}. A fórmula do solenoide sem fim daria ${u(contas.ideal1, "H", 3)}, porque esquece as pontas.`,
      razao: () => `O mesmo fluxo atravessa cada volta das duas. Aqui, ${Unidades.paraCampo(ler().N2)}/${Unidades.paraCampo(ler().N1)} = ${Unidades.paraCampo(vezesDe(), 4)}.`,
      alternada: () => "Com corrente contínua, o fluxo não mudaria, e a tensão na segunda seria zero.",
      potencia: () => (abs(vezesDe() - 1) < 1e-9 ? "Com o mesmo número de voltas, tensão e corrente ficam iguais nas duas." : `Sem perdas, V₁I₁ = V₂I₂. A corrente na segunda é ${Unidades.paraCampo(1 / vezesDe(), 3)} vezes a da primeira.`)
    };
    const compridas = () => abs(contas.media / contas.M - 1);
    const deLenz = () => Lenz.frase(corrida.agora().fi, corrida.agora().varia, pouco(), Lenz.DEITADO);
    function cartoes() {
      const { N1, N2, R1, R2, l1, l2, d, V1, f } = ler();
      const agora = corrida.agora();
      const { M, L1, L2, ideal1, ideal2, media } = contas;
      if (ideal()) {
        const V2 = V1 * N2 / N1;
        return [
          ["O fluxo", `<p>O ferro guia o fluxo: no caso ideal, cada volta das duas bobinas é atravessada pelo mesmo Φ. O pico dele é:</p>${linha(`Φ<sub>pico</sub> = ${fracao(`${raiz("2")} <i>V</i><sub>1</sub>`, "2π<i>f N</i><sub>1</sub>")} = <b>${u(sqrt(2) * V1 / (N1 * 2 * PI * f), "Wb")}</b>`)}`, true],
          ["A lei de Faraday, nas duas", linha(`${fracao("<i>V</i><sub>2</sub>", "<i>V</i><sub>1</sub>")} = ${fracao("<i>N</i><sub>2</sub>", "<i>N</i><sub>1</sub>")}, então <i>V</i><sub>2</sub> = ${u(V1, "V")} · ${fracao(Unidades.paraCampo(N2), Unidades.paraCampo(N1))} = <b>${u(V2, "V")}</b>`), true],
          ["O que o ideal esquece", "<p>Um transformador de verdade esquenta: no fio, e no ferro que se magnetiza e desmagnetiza. Parte do fluxo também escapa. A tensão na segunda sai um pouco menor.</p>"]
        ];
      }
      return [
        ["O fluxo na segunda", `<p>A primeira cria o campo, e a mútua diz quanto dele atravessa a segunda. Com <i>k</i>² = 4<i>R</i><sub>1</sub><i>R</i><sub>2</sub>/[(<i>R</i><sub>1</sub> + <i>R</i><sub>2</sub>)² + <i>d</i>²], raios de ${metros(R1, 3)} e ${metros(R2, 3)} e distância de ${metros(d, 3)}:</p>${linha(`<i>M</i> = μ<sub>0</sub><i>N</i><sub>1</sub><i>N</i><sub>2</sub>${raiz("<i>R</i><sub>1</sub><i>R</i><sub>2</sub>")} [(2/<i>k</i> − <i>k</i>)<i>K</i> − (2/<i>k</i>)<i>E</i>] = <b>${u(M, "H")}</b>`)}<p><i>K</i> e <i>E</i> são integrais elípticas. Agora, <i>N</i><sub>2</sub>Φ<sub>2</sub> = <i>MI</i><sub>1</sub> = ${u(M * agora.i, "Wb")}.</p>${compridas() > 0.01 ? `<p>A conta trata cada bobina como se todas as voltas estivessem no meio dela. Contando o comprimento, <i>M</i> seria ${u(media, "H", 3)}.</p>` : ""}`, true],
        ["A variação", linha(`${fracao("d<i>I</i><sub>1</sub>", "d<i>t</i>")} = <b>${u(agora.di, "A/s")}</b>`), true],
        ["A lei de Faraday", linha(`ε<sub>2</sub> = −<i>M</i> ${fracao("d<i>I</i><sub>1</sub>", "d<i>t</i>")} = −${u(M, "H")} · (${u(agora.di, "A/s")}) = <b>${u(agora.eps, "V")}</b>`), true],
        ["O sentido, pela lei de Lenz", Lenz.cartao(agora.fi, agora.varia, pouco(), Lenz.DEITADO)],
        ["Indutância própria e energia", `${tabela(["", "L", "Solenoide ideal", "O ideal erra"], [["Primeira", `<b>${u(L1, "H")}</b>`, u(ideal1, "H"), porCento(erroIdeal(1))], ["Segunda", `<b>${u(L2, "H")}</b>`, u(ideal2, "H"), porCento(erroIdeal(2))]])}<p>A ideal é μ<sub>0</sub><i>N</i>²π<i>R</i>²/ℓ. Ela serve para bobinas compridas; estas têm ${metros(l1, 3)} e ${metros(l2, 3)}.</p>${linha(`<i>U</i> = ½ <i>L</i><sub>1</sub><i>I</i><sub>1</sub>² = <b>${u(Calculo.energia(L1, agora.i), "J")}</b>`)}`]
      ];
    }
    return {
      mudou, desenhar, sob, alvos, ficha,
      abrir() { corrida.comecar(); },
      fechar() { filme = null; },
      voltou() { filme = null; },
      barra: corrida.barra,
      tira: () => corrida.tira,
      caixas: () => Experimentos.caixas(app, ideal() ? { linhas: ler().mostrar.linhas } : ler().mostrar, mostrar => app.trocar({ mostrar: { ...ler().mostrar, ...mostrar } }), null,
        [{ id: "ferro", nome: "Ferro no meio: transformador", tecla: "F", figura: '<path d="M7 4h20v18H7zM12 9h10v8H12z"/>', ligada: ideal(), clicar() {
          filme = null;
          app.trocar({ ferro: !ideal() });
        } }]),
      existe: id => ["primeira", "segunda", ideal() ? "nucleo" : "fonte"].includes(id),
      chaveDaFicha: id => `${ideal()}${id === "fonte" ? ler().fonte : ""}`,
      espacoTecla() {
        if (corrida.tocando()) corrida.parar();
        else corrida.continuar();
        app.mostrar();
      },
      selos: () => quais().map(id => ({ id, texto: NOMES[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => (ideal() ? `V₂ = ${u(ler().V1 * ler().N2 / ler().N1, "V", 3)}` : `ε₂ = ${u(corrida.agora().eps, "V", 3)}`),
      frase: () => (selo ? frases[selo]() : ""),
      dica: () => (ideal() ? "Transformador ideal. Os valores são eficazes; o osciloscópio mostra o pico." : compridas() > 0.05 ? "Bobinas compridas para esta distância: M é uma aproximação. A conta mostra quanto." : deLenz()),
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => (ideal() ? "Um transformador: duas bobinas no mesmo anel de ferro." : "Duas bobinas no mesmo eixo. A segunda se arrasta para perto e para longe."),
      lista: () => (ideal() ? [`Primeira: ${u(ler().V1, "V", 3)}, ${Unidades.paraCampo(ler().N1)} voltas`, `Segunda: ${u(ler().V1 * vezesDe(), "V", 3)}, ${Unidades.paraCampo(ler().N2)} voltas`]
        : [`Distância: ${metros(ler().d, 3)}`, `Indutância mútua: ${u(contas.M, "H", 3)}`, `Corrente na primeira: ${u(corrida.agora().i, "A", 3)}`, `Tensão na segunda: ${u(corrida.agora().eps, "V", 3)}`]),
      planilha: () => (ideal() ? ["transformador.csv", [["t (s)", "V1 (V)", "V2 (V)"], ...corrida.pontos().map(p => [limpo(p.t), p.v1, p.eps])]]
        : ["duas-bobinas.csv", [["t (s)", "corrente na primeira (A)", "fluxo por volta na segunda (Wb)", "tensão na segunda (V)"], ...corrida.pontos().map(p => [limpo(p.t), p.i, p.fi, p.eps])]]),
      exemplo(caso) {
        selo = caso.selo ?? null;
        corrida.noRitmo(caso.ritmo ?? 1);
        corrida.comecar();
        filme = caso.afasta ? { de: ler().d, ate: caso.afasta, passou: 0 } : null;
      }
    };
  }
  return { inicial, serve, montar, dMinima };
})();

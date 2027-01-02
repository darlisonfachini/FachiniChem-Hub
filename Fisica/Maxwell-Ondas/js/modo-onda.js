// Modo 3: a onda, em 3D. Ela anda em +x; com ângulo zero, E está em y e B em z. Na tela, uma onda mede sempre 3 unidades.
const ModoOnda = (() => {
  const D = Desenho;
  const P = PecasDeLuz;
  const { u, n4, campo, entre, limpo, limita, metros } = Comum;
  const { C, HP, CARGA, intensidade, campoDe, areaDe, fotonEmEv } = Calculo;
  const { PI, max, min, hypot, atan2, abs, sqrt } = Math;
  const { FIM, no } = P;
  const ONDA = 3;
  const K = 2 * PI / ONDA;
  const RITMO = 2.2; // radianos por segundo, na tela
  const [E_MENOR, E_MAIOR] = [1e-9, 1e13];
  const inicial = () => ({ tipo: "reta", angulo: 0, natural: false, E0: campoDe(1000), f: C / 550e-9, D: "", pecas: [], plano: 6, mostrar: { E: true, B: true, S: true, plano: true } });
  const serve = e => ["reta", "circular", "eliptica"].includes(e.tipo) && entre(e.angulo, 0, 180) && typeof e.natural === "boolean" && entre(e.E0, E_MENOR * 0.99, E_MAIOR * 1.01) && entre(e.f, 0.99e5, 1.01e21) &&
    (e.D === "" || entre(e.D, 1e-6, 1e4)) && P.serve(e.pecas) && entre(e.plano, 0, FIM) && Boolean(e.mostrar);

  function montar(app, ler) {
    const palco = Palco3D.montar(app);
    const { camera } = palco;
    let trem = null;
    let fase = 0;
    let falta = true;
    let selo = null;
    let filme = null; // { passo, t }: a derivação da luz, passo a passo
    let marca = "";
    let tamanhoAntes = "";
    const graus = angulo => Unidades.paraCampo(angulo, 4);
    const partes = () => (ler().natural ? 1 : Trem.partes(ler().tipo));
    const I = () => intensidade(ler().E0, partes());
    const reflete = () => ler().pecas.some(({ tipo }) => tipo === "espelho");
    const dados = () => ({ e: ler(), I: I(), chega: I() * trem.trechos.at(-1).I, lambda: C / ler().f, trem, cruzados: trem && ler().pecas.length < 6 && vaoCruzado(), reflete: reflete(), passo: filme?.passo ?? null });
    const simples = Trem.montar({ tipo: "reta", angulo: 0, natural: false, pecas: [], k: K, fim: FIM });

    function mudou() {
      const { tipo, angulo, natural, pecas } = ler();
      trem = Trem.montar({ tipo, angulo, natural, pecas, k: K, fim: FIM });
      if (selo && selo !== "meio" && !DitoOnda.selos(dados()).some(([id]) => id === selo)) selo = null;
    }
    // Dois cruzados e lugar para mais um entre eles.
    function vaoCruzado() {
      const { pecas } = ler();
      const par = Trem.cruzados(pecas);
      return par && pecas.filter(({ tipo }) => tipo === "pol").length < 4 ? par : null;
    }

    // ---- Desenho
    function vistaInicial() {
      // Um pouco de lado e de cima: E e B aparecem os dois, em ângulo reto.
      Object.assign(camera, app.estreito() ? { giro: -PI / 2 - 0.92, subida: 0.5 } : { giro: -PI / 2 - 0.42, subida: 0.36 });
      falta = true;
      app.pedir();
    }
    const amplitude = () => (filme ? 1 : reflete() ? 0.62 : 1);
    function porFixos() {
      const { pecas, plano, mostrar } = ler();
      const nova = JSON.stringify([filme ? [] : pecas, !filme && mostrar.plano ? plano : null, app.escolhida]);
      if (nova === marca) return;
      marca = nova;
      P.por(palco, filme ? [] : pecas, app.escolhida, !filme && mostrar.plano ? min(plano, trem.fim) : null);
    }
    // Setas e contorno de um dos campos, ao longo do eixo.
    function setas(lista, qual, cor, ate) {
      const escala = amplitude();
      const fonte = filme ? simples : trem;
      const vetor = x => Trem.campo(fonte, x, fase)[qual].map(valor => valor * escala);
      const fim = min(ate, fonte.fim);
      const seta = (x, [y, z], dy = 0, dz = 0, raio = 0.02) => {
        const longo = hypot(y, z);
        if (longo < 0.03) return;
        const ponta = min(0.2, longo * 0.45);
        const dir = [0, y / longo, z / longo];
        lista.varas.push({ a: no(x, dy, dz), b: no(x, dy + y - dir[1] * ponta, dz + z - dir[2] * ponta), raio, cor });
        lista.bicos.push({ p: no(x, dy + y, dz + z), u: dir, raio: raio * 3.4, longo: ponta, cor });
      };
      for (let k = 0; k * 0.25 <= fim + 1e-9; k++) seta(k * 0.25, vetor(k * 0.25));
      let antes = null;
      const passo = 0.075;
      for (let x = 0; x <= fim + 1e-9; x += passo) {
        // Os saltos nas peças não são ligados por um traço.
        const trecho = Trem.campo(fonte, x, fase).trecho;
        const p = no(x, ...vetor(x));
        if (antes && antes.trecho === trecho) lista.varas.push({ a: antes.p, b: p, raio: 0.014, cor });
        antes = { p, trecho };
      }
      // No plano, o mesmo campo em todos os pontos.
      const { mostrar, plano } = ler();
      if (filme || !mostrar.plano) return;
      const x = min(plano, trem.fim);
      for (const dy of [-0.9, 0, 0.9]) for (const dz of [-0.9, 0, 0.9]) if (dy || dz) seta(x, vetor(x).map(valor => valor * 0.42 / escala), dy, dz, 0.013);
    }
    const frente = () => (!filme ? FIM : filme.passo < 3 ? FIM : filme.passo === 3 ? min(FIM, filme.t * 3.5) : FIM);
    function desenhar(g, w, h, dt) {
      const parado = Ciclo.parado();
      if (!parado) fase += dt * RITMO;
      if (filme && !parado) {
        filme.t += dt;
        if (filme.t > 7 && filme.passo < Derivacao.passos.length - 1) passoDoFilme(filme.passo + 1);
      }
      // O palco pode mudar de altura depois de abrir o modo: a cena se ajusta outra vez.
      const medida = `${w}|${h}|${app.comFicha()}`;
      if (medida !== tamanhoAntes) falta = true;
      tamanhoAntes = medida;
      porFixos();
      palco.acertar(app.estreito() ? 30 : 44);
      if (falta) {
        falta = false;
        const pontos = [0, FIM].flatMap(x => [-1.4, 1.4].flatMap(y => [-1.4, 1.4].map(z => no(x, y, z))));
        camera.enquadrar([...pontos, no(FIM + 1.3, 0, 0)], [w - (app.comFicha() ? 268 : 0) - 24, h - 150]);
        app.mostrarAlvos();
      }
      const { mostrar } = ler();
      const [verE, verB] = filme ? [![0, 2].includes(filme.passo), ![0, 1].includes(filme.passo)] : [mostrar.E, mostrar.B];
      const lista = { varas: [{ a: no(-0.4, 0, 0), b: no(min(FIM, trem.fim) + 0.4, 0, 0), raio: 0.012, cor: "#a3a09b" }], bicos: [] };
      if (verE) setas(lista, "E", D.LARANJA, frente());
      if (verB) setas(lista, "B", D.AZUL, frente());
      if (filme && (filme.passo === 1 || filme.passo === 2)) retangulo(lista, filme.passo === 1);
      else if (!filme && mostrar.S) {
        const { fim, espelho } = trem;
        const seta = (de, ate, z = 0) => {
          const lado = ate > de ? 1 : -1;
          lista.varas.push({ a: no(de, 0, z), b: no(ate - lado * 0.3, 0, z), raio: 0.045, cor: "#f1f0ee" });
          lista.bicos.push({ p: no(ate, 0, z), u: [lado, 0, 0], raio: 0.14, longo: 0.32, cor: "#f1f0ee" });
        };
        if (!espelho && trem.trechos.at(-1).I) seta(fim + 0.05, fim + 1.25);
        if (espelho) {
          seta(0.2, 1.3, 1.45);
          if (trem.trechos[0].volta || trem.trechos[0].naturalNaVolta) seta(2.7, 1.6, 1.45);
        }
      }
      palco.varas("setas", lista.varas);
      palco.bicos("pontas", lista.bicos);
      palco.pintar();
      porCima(g, w, h, verE, verB);
      return !parado;
    }
    // O retângulo fino da derivação, com o outro campo que o fura.
    function retangulo(lista, deE) {
      const [a, b] = [ONDA * 2 + 0.45, ONDA * 2 + 0.95];
      const canto = (x, s) => (deE ? no(x, s, 0) : no(x, 0, s));
      const volta = [canto(a, 0), canto(b, 0), canto(b, 1.25), canto(a, 1.25)];
      volta.forEach((p, k) => lista.varas.push({ a: p, b: volta[(k + 1) % 4], raio: 0.035, cor: "#f1f0ee" }));
      const cor = deE ? D.AZUL : D.LARANJA;
      const forte = Trem.campo(simples, (a + b) / 2, fase)[deE ? "B" : "E"][deE ? 1 : 0];
      for (const s of [0.35, 0.8]) {
        if (abs(forte) < 0.05) continue;
        const [x, y, z] = canto((a + b) / 2, s);
        const fim = deE ? [x, y, z + 0.6 * forte] : [x, y + 0.6 * forte, z];
        lista.varas.push({ a: [x, y, z], b: fim, raio: 0.03, cor });
        lista.bicos.push({ p: fim, u: deE ? [0, 0, Math.sign(forte)] : [0, Math.sign(forte), 0], raio: 0.09, longo: 0.16, cor });
      }
    }
    function porCima(g, w, h, verE, verB) {
      const { f, mostrar } = ler();
      const estreito = app.estreito();
      const t = estreito ? 12.5 : 14;
      const tela = (x, y, z) => camera.paraTela(no(x, y, z));
      if (filme) {
        D.letra(g, `De onde vem a luz, ${filme.passo + 1} de ${Derivacao.passos.length}`, w - 14, 22, { lado: "right", tamanho: t, cor: D.SUAVE });
      }
      const escala = amplitude();
      // As letras ficam na crista mais perto do começo.
      const letra = (qual, cor) => {
        let melhor = null;
        for (let x = 0.2; x < min(ONDA, frente()); x += 0.1) {
          const v = Trem.campo(filme ? simples : trem, min(x, trem.fim), fase)[qual];
          if (!melhor || hypot(...v) > hypot(...melhor.v)) melhor = { x, v };
        }
        if (!melhor || hypot(...melhor.v) < 0.1) return;
        const maior = hypot(...melhor.v);
        const p = tela(melhor.x, ...melhor.v.map(valor => valor * (escala + 0.22 / maior)));
        D.letra(g, qual, p[0], p[1], { cor, tamanho: 18, peso: 700 });
      };
      if (verE) letra("E", D.LARANJA);
      if (verB) letra("B", D.AZUL);
      if (!filme && mostrar.S) {
        if (trem.espelho) D.letra(g, "a energia vai e volta", ...tela(1.45, 0, estreito ? 2.3 : 1.8).slice(0, 2), { tamanho: t, cor: D.SUAVE });
        else if (trem.trechos.at(-1).I) D.letra(g, "S", ...tela(FIM + 0.9, 0, 0.38).slice(0, 2), { tamanho: 18, peso: 700 });
        else D.letra(g, "escuro", ...tela(FIM + 0.4, 0, 0.3).slice(0, 2), { tamanho: t, cor: D.SUAVE });
      }
      if (filme && filme.passo < 5) return;
      // A seta de um comprimento de onda, no primeiro trecho onde ela cabe.
      const cota = (x, n) => {
        const fim = x + ONDA / n;
        const [a, b, m] = [tela(x, 0, -1.55), tela(fim, 0, -1.55), tela((x + fim) / 2, 0, -1.55)];
        D.seta(g, m[0], m[1], a[0], a[1], D.BRANCO, 1.8);
        D.seta(g, m[0], m[1], b[0], b[1], D.BRANCO, 1.8);
        D.letra(g, `λ${n > 1 ? "/n" : ""} = ${metros(C / f / n, 3)}`, m[0] + (estreito ? 12 : 8), m[1] + (estreito ? 18 : 24), { tamanho: t, lado: estreito ? "left" : "center" });
      };
      const usado = filme ? simples : trem;
      const lugar = usado.trechos.find(({ de, ate, n }) => n === 1 && ate - de >= ONDA - 1e-9);
      if (lugar) cota(lugar.de, 1);
      const vidro = usado.trechos.find(({ de, ate, n }) => n > 1 && (ate - de) * n >= ONDA - 1e-9);
      if (vidro) cota(vidro.de, vidro.n);
      if (filme) return;
      for (const peca of ler().pecas) {
        if (peca.tipo === "pol") {
          const p = tela(peca.x, 0, P.RAIO + 0.2);
          D.letra(g, `${graus(peca.angulo)}°`, p[0], p[1] - 4, { tamanho: t, peso: 600, cor: app.sobre === peca.id || app.sobre === `gira-${peca.id}` ? D.LARANJA : D.BRANCO });
        } else {
          const p = tela(peca.x + (peca.largo || 0) / 2, 0, P.LADO + 0.2);
          D.letra(g, peca.tipo === "vidro" ? `n = ${n4(peca.n, 3)}` : "espelho", p[0], p[1] - 4, { tamanho: t, peso: 600 });
        }
      }
      if (trem.trechos.length > 1) barras(g, w, h);
    }
    // Uma coluna por trecho, com a parte da luz que passa.
    function barras(g, w, h) {
      const { x, w: largo } = app.espaco();
      const vao = min(app.estreito() ? 92 : 118, largo / trem.trechos.length);
      const x0 = x + (largo - vao * trem.trechos.length) / 2;
      const pe = h - (app.estreito() ? 104 : 72);
      trem.trechos.forEach(({ I: parte, n }, k) => {
        const meio = x0 + vao * (k + 0.5);
        const lado = min(56, vao - 8);
        g.fillStyle = "#23211f";
        g.fillRect(meio - lado / 2, pe - 40, lado, 40);
        g.fillStyle = D.LARANJA;
        g.fillRect(meio - lado / 2, pe - 40 * parte, lado, max(parte ? 1.5 : 0, 40 * parte));
        D.letra(g, `${n4(parte * 100, 3)} %`, meio, pe - 52, { tamanho: vao < 60 ? 11.5 : 13.5, peso: 600 });
        if (vao >= 62) D.letra(g, n > 1 ? "dentro" : k ? "" : "entra", meio, pe + 12, { tamanho: 12, cor: D.SUAVE });
      });
    }

    // ---- Mouse e teclado
    const trocarPeca = (id, extra, opcoes) => app.trocar({ pecas: P.emOrdem(ler().pecas.map(peca => (peca.id === id ? { ...peca, ...extra } : peca))) }, opcoes);
    function levar(id, x, opcoes) {
      const peca = ler().pecas.find(cada => cada.id === id);
      const novo = Number(x.toFixed(2));
      if (peca && P.cabe(ler().pecas, peca, novo)) trocarPeca(id, { x: novo }, opcoes);
    }
    // Quanto o mouse andou ao longo do eixo da onda.
    function noEixo(x, dx, dy) {
      const [a, b] = [camera.paraTela(no(x, 0, 0)), camera.paraTela(no(x + 0.5, 0, 0))];
      const [vx, vy] = [(b[0] - a[0]) * 2, (b[1] - a[1]) * 2];
      return (dx * vx + dy * vy) / max(100, vx * vx + vy * vy);
    }
    const pontaDe = ({ x, angulo }, lado) => camera.paraTela(no(x, lado * P.RAIO * P.eixo(angulo)[0], lado * P.RAIO * P.eixo(angulo)[1]));
    function sob(x, y, folga) {
      if (filme) return null;
      const { pecas, plano, mostrar } = ler();
      const solto = { guardar: false };
      for (const peca of pecas) if (peca.tipo === "pol") for (const lado of [1, -1]) {
        const [px, py] = pontaDe(peca, lado);
        if (hypot(x - px, y - py) < 13 + folga) return { id: `gira-${peca.id}`, ficha: peca.id, cursor: "grab", mover(a, b) {
          const p = camera.noPlano(a, b, no(peca.x, 0, 0), [1, 0, 0]);
          if (p) trocarPeca(peca.id, { angulo: P.arruma(atan2(p[2] * lado, p[1] * lado) * 180 / PI) }, solto);
        } };
      }
      const achados = pecas.flatMap(peca => {
        const meio = peca.x + (peca.largo || 0) / 2;
        const p = camera.noPlano(x, y, no(meio, 0, 0), [1, 0, 0]);
        if (!p || (peca.tipo === "pol" ? hypot(p[1], p[2]) > P.RAIO + 0.05 : max(abs(p[1]), abs(p[2])) > P.LADO)) return [];
        return [{ peca, longe: camera.paraTela(p)[2] }];
      }).sort((a, b) => a.longe - b.longe);
      if (achados.length) {
        const { id, x: antes } = achados[0].peca;
        return { id, cursor: "grab", mover: (_x, _y, dx, dy) => levar(id, antes + noEixo(antes, dx, dy), solto) };
      }
      if (mostrar.plano) {
        const onde = min(plano, trem.fim);
        const p = camera.noPlano(x, y, no(onde, 0, 0), [1, 0, 0]);
        const borda = p && max(abs(p[1]), abs(p[2]));
        if (borda && borda < P.LADO + 0.12) return { id: "plano", cursor: "grab", clicar() { selo = selo === "espaco" ? null : "espaco"; app.mostrar(); }, mover: (_x, _y, dx, dy) => app.trocar({ plano: Number(limita(onde + noEixo(onde, dx, dy), 0, trem.fim).toFixed(2)) }, solto) };
      }
      // Em cima das setas: a ficha da onda.
      const [a, b] = [camera.paraTela(no(0, 0, 0)), camera.paraTela(no(trem.fim, 0, 0))];
      const parte = limita(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1), 0, 1);
      return hypot(x - a[0] - parte * (b[0] - a[0]), y - a[1] - parte * (b[1] - a[1])) < 16 + folga ? { id: "onda" } : null;
    }
    function alvos() {
      if (filme) return [];
      const { pecas, plano, mostrar } = ler();
      const [x0, y0] = camera.paraTela(no(0, 0, 0));
      return [
        { id: "onda", x: x0, y: y0, rotulo: `Onda ${{ reta: "reta", circular: "circular", eliptica: "elíptica" }[ler().tipo]}, de ${u(ler().E0, "V/m", 3)}` },
        ...pecas.map(peca => {
          const [x, y] = camera.paraTela(no(peca.x + (peca.largo || 0) / 2, 0, peca.tipo === "pol" ? P.RAIO : P.LADO));
          return { id: peca.id, x, y, rotulo: `${P.NOMES[peca.tipo]}${peca.tipo === "pol" ? ` a ${graus(peca.angulo)}°. As setas para cima e para baixo giram` : ""}. As setas para os lados movem.`, setas(dx, dy) {
            if (dy && peca.tipo === "pol") return trocarPeca(peca.id, { angulo: ((peca.angulo - 5 * dy) % 180 + 180) % 180 });
            return levar(peca.id, peca.x + 0.25 * (dx || -dy));
          } };
        }),
        ...(mostrar.plano ? [{ id: "plano", x: camera.paraTela(no(min(plano, trem.fim), 0, P.LADO))[0], y: camera.paraTela(no(min(plano, trem.fim), 0, P.LADO))[1], rotulo: "Plano transparente. As setas o movem.", abrir() { selo = "espaco"; app.mostrar(); }, setas: (dx, dy) => app.trocar({ plano: Number(limita(min(plano, trem.fim) + 0.25 * (dx - dy), 0, trem.fim).toFixed(2)) }) }] : [])
      ];
    }

    // ---- Pôr e tirar peças
    function colocar(tipo) {
      const { pecas } = ler();
      const nova = { id: `${tipo}${1 + max(0, ...pecas.map(({ id }) => Number(id.replace(/\D/g, "")) || 0))}`, tipo, x: 0, ...(tipo === "pol" && { angulo: 0 }), ...(tipo === "vidro" && { n: 1.5, largo: 4 }) };
      const pedido = { pol: 3 + 3 * pecas.filter(peca => peca.tipo === "pol").length, vidro: 4, espelho: 11 }[tipo];
      let x = P.livre(pecas, nova, pedido);
      while (x === null && tipo === "vidro" && nova.largo > 1) {
        nova.largo -= 0.5;
        x = P.livre(pecas, nova, pedido);
      }
      if (x === null) return app.avisar("Não há lugar livre para esta peça. Afaste ou apague outra.");
      return app.trocar({ pecas: P.emOrdem([...pecas, { ...nova, x }]) });
    }
    function apagar(id) {
      if (!ler().pecas.some(peca => peca.id === id)) return;
      app.fecharFicha();
      app.trocar({ pecas: ler().pecas.filter(peca => peca.id !== id) });
    }
    function porNoMeio() {
      const par = vaoCruzado();
      if (!par) return;
      const [a, b] = par;
      const meio = { id: `pol${1 + max(0, ...ler().pecas.map(({ id }) => Number(id.replace(/\D/g, "")) || 0))}`, tipo: "pol", angulo: (a.angulo + 45) % 180 };
      let pecas = ler().pecas;
      let x = P.livre(pecas.filter(peca => peca.tipo !== "pol" || true), meio, (a.x + b.x) / 2);
      if (x === null || x <= a.x || x >= b.x) {
        // Juntos demais: refaz a fila, com lugar para mais um.
        const afastados = pecas.filter(({ tipo }) => tipo !== "pol").length ? null : P.emOrdem(pecas).map((peca, k, todas) => ({ ...peca, x: 2 + 8 * k / (todas.length - 1) }));
        if (!afastados) return app.avisar("Afaste os dois polarizadores para caber mais um entre eles.");
        pecas = afastados;
        const [c, d] = Trem.cruzados(pecas);
        x = Number(((c.x + d.x) / 2).toFixed(2));
      }
      selo = "meio";
      app.trocar({ pecas: P.emOrdem([...pecas, { ...meio, x }]) });
    }

    const fichas = FichasOnda.montar({ app, ler, I, partes, trocarPeca, apagar, E_MENOR, E_MAIOR });
    const { ficha, tira } = fichas;

    // ---- O filme da derivação
    function passoDoFilme(passo) {
      filme = { passo, t: 0 };
      setTimeout(app.mostrar);
      // O cartão do passo abre junto, depois que a conta é refeita.
      setTimeout(() => {
        if (filme?.passo !== passo) return;
        for (const cartao of document.querySelectorAll("#conta details")) {
          const [, n] = cartao.querySelector("summary span").textContent.match(/^De onde vem a luz, (\d)/) || [];
          if (n) cartao.open = Number(n) === passo + 1;
        }
      }, 150);
    }
    function pararFilme() {
      filme = null;
      marca = "";
    }
    // O selo do modo 1 também o toca.
    app.tocarDerivacao = () => {
      selo = null;
      app.ficha = false;
      app.escolhida = null;
      falta = true;
      passoDoFilme(0);
    };
    function selos() {
      if (filme) return [
        { id: "filme", texto: "De onde vem a luz", ligado: true, clicar: pararFilme },
        { id: "proximo", texto: filme.passo < Derivacao.passos.length - 1 ? "Próximo passo" : "Ver do começo", ligado: false, clicar: () => passoDoFilme((filme.passo + 1) % Derivacao.passos.length) },
        { id: "sair", texto: "Voltar à minha onda", ligado: false, clicar: pararFilme }
      ];
      return [
        ...DitoOnda.selos(dados()).map(([id, texto]) => ({ id, texto, ligado: id !== "meio" && selo === id, clicar() {
          if (id === "meio") return porNoMeio();
          selo = selo === id ? null : id;
          return null;
        } })),
        { id: "filme", texto: "De onde vem a luz", ligado: false, clicar: app.tocarDerivacao }
      ];
    }
    const saida = () => trem.trechos.at(-1).I;
    const mudarTipo = (tipo, natural = false) => () => app.trocar({ tipo, natural });
    const alterna = nome => () => app.trocar({ mostrar: { ...ler().mostrar, [nome]: !ler().mostrar[nome] } });
    const temPeca = tipo => ler().pecas.find(peca => peca.tipo === tipo);
    const texto = (letra, tamanho = 15) => `<text x="17" y="18.5" style="font-size:${tamanho}px">${letra}</text>`;
    function caixas() {
      const { tipo, natural, pecas, mostrar } = ler();
      const pols = pecas.filter(peca => peca.tipo === "pol").length;
      const tira1 = qual => { const ha = temPeca(qual); return ha ? () => apagar(ha.id) : () => colocar(qual); };
      return [
        ["Onda", [
          { id: "reta", nome: "Reta: E em uma direção só", tecla: "1", figura: '<path d="M4 13c4-13 8-13 13 0s9 13 13 0"/>', ligada: tipo === "reta" && !natural, clicar: mudarTipo("reta") },
          { id: "circular", nome: "Circular: E gira", tecla: "2", figura: '<circle cx="17" cy="13" r="9"/><path d="M22 2l3 4-5 1"/>', ligada: tipo === "circular", clicar: mudarTipo("circular") },
          { id: "eliptica", nome: "Elíptica: E gira e muda de tamanho", tecla: "3", figura: '<ellipse cx="17" cy="13" rx="12" ry="6"/><path d="M22 4l4 3-5 2"/>', ligada: tipo === "eliptica", clicar: mudarTipo("eliptica") },
          { id: "natural", nome: "Luz comum, não polarizada", tecla: "4", figura: '<path d="M17 2v22M6 13h22M9 5l16 16M25 5L9 21"/>', ligada: natural, clicar: mudarTipo("reta", true) }
        ]],
        ["Colocar", [
          { id: "pol", nome: pols < 4 ? "Polarizador" : "Polarizador: já há quatro", tecla: "P", figura: '<circle cx="17" cy="13" r="10"/><path d="M12 5v16M17 3v20M22 5v16"/>', presa: pols >= 4, clicar: () => colocar("pol") },
          { id: "vidro", nome: "Vidro ou água", tecla: "V", figura: '<path d="M10 7h11v15H10zM10 7l4-4h11l-4 4M25 3v15l-4 4"/>', ligada: Boolean(temPeca("vidro")), clicar: tira1("vidro") },
          { id: "espelho", nome: "Espelho de metal", tecla: "M", figura: '<path d="M20 3v20M20 7l5-4M20 13l5-4M20 19l5-4M5 9h11M9 5L5 9l4 4"/>', ligada: Boolean(temPeca("espelho")), clicar: tira1("espelho") }
        ]],
        ["Mostrar", [
          { id: "E", nome: "Campo elétrico, E", tecla: "E", figura: texto("E"), ligada: mostrar.E, clicar: alterna("E") },
          { id: "B", nome: "Campo magnético, B", tecla: "B", figura: texto("B"), ligada: mostrar.B, clicar: alterna("B") },
          { id: "S", nome: "Para onde vai a energia, S", tecla: "S", figura: texto("S"), ligada: mostrar.S, clicar: alterna("S") },
          { id: "plano", nome: "Plano onde E e B são iguais", tecla: "L", figura: '<path d="M9 7l14-4v16L9 23z"/>', ligada: mostrar.plano, clicar: alterna("plano") },
          { id: "vista", nome: "Vista inicial", tecla: "0", figura: '<path d="M5 13L17 4l12 9M9 11v11h16V11"/>', clicar: vistaInicial }
        ]]
      ];
    }
    const barra = Ficha.criar("div", "interruptor");
    barra.append(Ficha.botao("Ficha da onda", () => {
      if (filme) pararFilme();
      if (app.ficha && app.escolhida === "onda") app.fecharFicha();
      else app.abrirFicha("onda");
    }));
    return {
      camera: { girar: camera.girar, aproximar: camera.aproximar },
      mudou, desenhar, sob, alvos, ficha, caixas, selos, apagar, tira: () => tira, barra: () => barra,
      abrir() {
        palco.limpar();
        palco.mostrar(true);
        marca = "";
        vistaInicial();
      },
      fechar() {
        filme = null;
        palco.mostrar(false);
      },
      voltou() { pararFilme(); },
      escapar() {
        if (!filme) return;
        pararFilme();
        app.mostrar();
      },
      imagem3d: (g, w, h) => palco.copiar(g, w, h),
      editar: () => [{ id: "apagar", nome: "Apagar a peça escolhida", tecla: "", figura: '<path d="M9 7h16M14 7V4h6v3M11 7l1 16h10l1-16"/>', presa: !ler().pecas.some(({ id }) => id === app.escolhida), clicar: () => apagar(app.escolhida) }],
      existe: id => id === "onda" || ler().pecas.some(peca => peca.id === id),
      chaveDaFicha: id => (id === "onda" ? `${ler().tipo}${ler().natural}` : ""),
      numero: () => (filme ? "<i>c</i> = 299 792 458 m/s" : `<i>I</i> = ${u(I(), "W/m²", 3)}${ler().pecas.some(({ tipo }) => tipo === "pol") ? ` → ${saida() ? u(I() * saida(), "W/m²", 3) : "0"}` : ""}`),
      frase() {
        if (filme) return Derivacao.passos[filme.passo].frase;
        if (selo === "meio") return ler().pecas.filter(({ tipo }) => tipo === "pol").length < 3 || !saida() ? "" : `A luz voltou: ${n4(saida() * 100, 3)} %. O do meio não só barra: ele gira a direção de E, e o último deixa passar uma parte.`;
        return selo ? DitoOnda.frases[selo](dados()) : "";
      },
      dica: () => (app.estreito() ? "" : ler().pecas.some(({ tipo }) => tipo === "pol") ? "Arraste um disco pelo eixo. Pela bolinha laranja da borda, ele gira." : "Arraste o vazio para girar a vista. A roda aproxima."),
      conta: () => Comum.cartoes(DitoOnda.cartoes(dados())),
      descricao: () => "Uma onda eletromagnética em 3D: E e B em ângulo reto, andando juntos. As setas giram a vista.",
      lista: () => [`E₀ = ${u(ler().E0, "V/m", 3)}, B₀ = ${u(ler().E0 / C, "T", 3)}, I = ${u(I(), "W/m²", 3)}`, `f = ${u(ler().f, "Hz", 3)}, λ = ${metros(C / ler().f, 3)}`, ...ler().pecas.map(peca => `${P.NOMES[peca.tipo]}${peca.tipo === "pol" ? ` a ${graus(peca.angulo)}°` : ""}`), ...(ler().pecas.length ? [`Passa ${n4(saida() * 100, 3)} % da luz`] : [])],
      planilha() {
        const escala = ler().E0;
        const metro = C / ler().f / ONDA;
        return ["onda.csv", [["x (m)", "Ey (V/m)", "Ez (V/m)", "By (T)", "Bz (T)", "parte da intensidade"], ...Array.from({ length: 241 }, (_, k) => k * FIM / 240).filter(x => x <= trem.fim).map(x => {
          const { E, B, trecho } = Trem.campo(trem, x, fase);
          return [x * metro, ...E.map(valor => valor * escala), ...B.map(valor => valor * escala / C), trecho.I];
        })]];
      },
      exemplo(caso) {
        selo = caso.selo ?? null;
        filme = null;
      }
    };
  }
  return { inicial, serve, montar };
})();

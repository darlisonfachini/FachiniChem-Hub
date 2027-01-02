// O modo Campo em 3D: até quatro condutores, a limalha, as linhas e a sonda.
const ModoCampo = (() => {
  const { u, n4, metros, limita, entre } = Comum;
  const { soma, vezes, escalar, modulo } = Vetores;
  const { nomeDe } = CampoConta;
  const { max, abs, hypot, min } = Math;
  const LIMITE = 4;
  const PADRAO = {
    fio: { I: 10, L: 0.4, infinito: true, eixo: [0, 0, 1] }, espira: { I: 5, R: 0.1, eixo: [0, 0, 1] }, quadrada: { I: 5, lado: 0.2, eixo: [0, 0, 1] },
    solenoide: { I: 2, N: 200, L: 0.4, R: 0.02, eixo: [1, 0, 0] }, toroide: { I: 2, N: 60, R: 0.1, r: 0.03, eixo: [0, 0, 1] }, helmholtz: { I: 1, N: 100, R: 0.1, contrario: false, eixo: [1, 0, 0] }
  };
  const novo = (tipo, id, extra = {}) => ({ id, tipo, c: [0, 0, 0], ...PADRAO[tipo], ...extra });
  const vazio = () => ({ objetos: [], proximo: 1, ligada: true, sonda: [0, 0, 0], corte: { giro: 0, d: 0 }, mostrar: { limalha: true, linhas: false, pedacos: false, sonda: true } });
  const inicial = () => ({ ...vazio(), objetos: [novo("solenoide", "o1")], proximo: 2 });
  const vetor = (v, limite) => Array.isArray(v) && v.length === 3 && v.every(valor => entre(valor, -limite, limite));
  function serveObjeto(o) {
    const medida = valor => entre(valor, 0.999e-3, 100.1);
    if (!PADRAO[o?.tipo] || typeof o.id !== "string" || !vetor(o.c, 2000) || !vetor(o.eixo, 1000) || !modulo(o.eixo) || !entre(o.I, -1e4, 1e4)) return false;
    return ["L", "R", "r", "lado"].every(nome => PADRAO[o.tipo][nome] === undefined || medida(o[nome]))
      && (PADRAO[o.tipo].N === undefined || (Number.isInteger(o.N) && o.N >= (o.tipo === "toroide" ? 3 : 1) && o.N <= 400)) && (o.tipo !== "toroide" || o.r < o.R);
  }
  const serve = e => Array.isArray(e.objetos) && e.objetos.length <= LIMITE && e.objetos.every(serveObjeto) && Number.isInteger(e.proximo) && typeof e.ligada === "boolean" && vetor(e.sonda, 4000)
    && [0, 1, 2].includes(e.corte?.giro) && entre(e.corte.d, -2000, 2000) && Boolean(e.mostrar);

  function montar(app, ler) {
    const cena = CampoCena.criar(app);
    const { palco, camera } = cena;
    let foco = null; // o objeto do corte e do gráfico
    let conta = null; // campos, partes, sonda…
    let curvas = [];
    let selo = "uniforme";
    let marca = "";
    let marcaLinhas = "";
    let arrastando = false;
    let filme = null;
    let enquadrado = 0;
    let faltaEnquadrar = true;
    let pedaco = 0;
    let pausado = false;
    const objetos = () => ler().objetos;
    const objeto = id => objetos().find(o => o.id === id) || null;
    const focado = () => objeto(foco) || objetos()[0] || null;
    // No filme, o solenoide cresce de uma volta até o tamanho dele.
    const naTela = () => (!filme ? objetos() : objetos().map(o => {
      if (o.id !== filme.id) return o;
      const parte = Ciclo.suave(filme.parte);
      return { ...o, N: max(1, Math.round(1 + (o.N - 1) * parte)), L: max(o.L * parte, o.L / o.N) };
    }));
    const tamanho = () => max(0.001, ...objetos().map(Calculo.tamanhoDe));
    const limite = () => 10 * tamanho();
    const zero = () => [0, 0, 0];

    function mudou() {
      const lista = naTela();
      const f = lista.find(({ id }) => id === focado()?.id) || null;
      const { ligada, sonda, corte, mostrar } = ler();
      const nova = JSON.stringify([lista, ligada, corte, mostrar.limalha, f?.id]);
      if (nova !== marca) {
        const eraLigada = conta?.ligada;
        marca = nova;
        const exatos = lista.map(Calculo.campoDe);
        const metais = lista.map(Calculo.ateOMetal);
        const folgas = lista.map(o => max(Curvas.raio(o), Calculo.raioDoFio(o)));
        conta = {
          lista, f, ligada, exatos,
          campo: Calculo.somaDeCampos(exatos),
          metal: p => (lista.length ? min(...metais.map(cada => cada(p))) : Infinity),
          noMetal: p => metais.some((cada, n) => cada(p) < Calculo.raioDoFio(lista[n])),
          folga: lista.length ? min(...folgas) : 0
        };
        curvas = cena.condutores(lista, alcance(), f);
        const plano = f && mostrar.limalha ? CampoCena.corteDe(lista, f, corte) : null;
        conta.corte = f ? plano || CampoCena.corteDe(lista, f, corte) : null;
        cena.porLimalha(plano, ligada ? conta.campo : null, conta.metal, conta.folga * 1.3, eraLigada !== ligada && !filme);
        if (f) grafico.calcular(f, ligada ? conta.campo : zero);
        conta.trecho = f && ligada && (f.tipo === "solenoide" || (f.tipo === "helmholtz" && !f.contrario)) && !filme && !arrastando ? Calculo.trechoUniforme(f) : 0;
      }
      lerSonda(sonda);
      if (!arrastando && !filme) {
        linhasDeCampo();
        const agora = tamanho();
        if (enquadrado && (agora > enquadrado * 1.6 || agora < enquadrado * 0.55)) faltaEnquadrar = true;
      }
      if (selo && !filme && !arrastando && !quais().includes(selo)) selo = null;
      pedaco = min(pedaco, max(0, conta.pedacos.length - 1));
    }
    const alcance = () => 1.6 * tamanho();
    // Uma componente milhões de vezes menor que as outras é só arredondamento.
    const semPoeira = B => B.map(valor => (abs(valor) < 1e-9 * modulo(B) ? 0 : valor));
    function lerSonda(p) {
      const { lista, exatos, ligada, f } = conta;
      const partes = exatos.map((campo, n) => ({ nome: nomeDe(lista[n]), B: campo(p) }));
      conta.partes = partes;
      conta.B = ligada && partes.length ? semPoeira(soma(...partes.map(({ B }) => B))) : zero();
      conta.dentro = conta.noMetal(p);
      // B = 0: a soma é muito menor que as partes. Nas bobinas, as partes são as duas.
      const inteiro = lista.reduce((total, o, n) => total + (o.tipo === "helmholtz" ? Calculo.MU0 * abs(o.I) * o.N / o.R * 0.3 : modulo(partes[n].B)), 0);
      conta.nulo = ligada && inteiro > 0 && modulo(conta.B) < 1e-6 * inteiro;
      conta.pedacos = f && ler().mostrar.pedacos && ligada && !conta.dentro ? CampoCena.pedacos(f, p, alcance()) : [];
    }
    function linhasDeCampo() {
      const { mostrar, ligada } = ler();
      const f = conta.f;
      const nova = JSON.stringify([mostrar.linhas && ligada && f && conta.lista, f?.id, ler().corte.giro]);
      if (nova === marcaLinhas) return;
      marcaLinhas = nova;
      const ha = mostrar.linhas && ligada && f && conta.lista.some(({ I }) => I);
      const centro = f ? f.c : [0, 0, 0];
      cena.porLinhas(ha ? Linhas.todas(conta.lista.filter(({ I }) => I), Calculo.somaDeCampos(conta.lista.map(Calculo.campoRapido)), conta.corte.normal, centro, tamanho()) : [], tamanho());
    }
    function enquadrar() {
      faltaEnquadrar = false;
      enquadrado = objetos().length ? tamanho() : 0;
      palco.acertar();
      if (!objetos().length) return;
      // Cabem o corte da limalha e os condutores; de um fio infinito, só a parte do meio.
      const { p, a, b, A, B } = conta.corte;
      const pontos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => soma(p, vezes(a, x * A), vezes(b, y * B)));
      for (const o of objetos()) pontos.push(...(o.tipo === "fio" ? [-0.32, 0.32].map(z => soma(o.c, vezes(Vetores.unitario(o.eixo), z * o.L))) : Curvas.de(o, 1).flatMap(({ pontos: todos }) => todos.filter((_, k) => k % 7 === 0 || todos.length < 9))));
      camera.enquadrar(pontos, [app.largura - (app.comFicha() ? 268 : 0) - 44, app.altura - 96]);
    }
    function vistaInicial() {
      const f = focado();
      // O fio e o toroide se veem de cima; os outros, quase de frente para o corte.
      const deCima = f && ler().corte.giro === 2 && abs(Vetores.unitario(f.eixo)[2]) > 0.7;
      Object.assign(camera, { giro: -Math.PI / 2 + 0.16, subida: deCima ? 0.72 : f && abs(Vetores.unitario(f.eixo)[2]) > 0.7 ? 0.3 : 0.12 });
      faltaEnquadrar = true;
      app.pedir();
    }

    // ---- Desenho
    function desenhar(g, w, h, dt) {
      const parado = Ciclo.parado();
      if (filme) {
        filme.parte = parado ? 1 : filme.parte + dt / 3;
        if (filme.parte >= 1) {
          filme = null;
          mudou();
          app.mostrar();
        } else mudou();
        grafico.pintar(ler().sonda, 0);
        app.mostrarNumero();
      }
      if (faltaEnquadrar) {
        enquadrar();
        app.mostrarAlvos();
      } else palco.acertar();
      const { mostrar, ligada, sonda } = ler();
      const gira = cena.moverLimalha(dt);
      cena.corrente(conta.lista, curvas, parado ? 0 : dt, ligada);
      palco.pintar();
      if (!conta.f) return false;
      const estreito = app.estreito();
      const brilho = forcaDe(modulo(conta.B));
      const aberto = conta.lista.find(({ id }) => id === app.escolhida || id === app.sobre);
      if (aberto && ligada && aberto.I && !conta.pedacos.length) {
        let n = 0;
        for (const o of conta.lista) {
          if (o === aberto) break;
          n += Curvas.de(o, 1).length;
        }
        cena.mao(g, aberto, curvas[n]);
      }
      if (mostrar.sonda) cena.sonda(g, { p: sonda, B: conta.B, forca: brilho, dentro: conta.dentro || conta.nulo, sobre: app.sobre === "sonda" || app.escolhida === "sonda" });
      if (conta.pedacos.length) {
        if (!parado && !pausado && dt) pedaco = (pedaco + dt * 5) % (conta.pedacos.length + 6);
        if (parado) pedaco = conta.pedacos.length - 1;
        cena.pilha(g, { partes: conta.pedacos, k: min(conta.pedacos.length - 1, Math.floor(pedaco)), p: sonda, total: conta.B, forca: brilho, estreito });
      }
      if (mostrar.limalha && !conta.pedacos.length) alcaDoCorte(g);
      if (mostrar.sonda && !(selo && quais().includes(selo)) && !(estreito && app.ficha)) cena.legenda(g, conta.B, conta.dentro);
      return Boolean(filme) || gira || (!parado && ligada);
    }
    // De 0 a 1, na mesma régua da limalha.
    function forcaDe(m) {
      const l = cena.limalha();
      return l?.alto > l?.baixo && m > 0 ? limita(Math.log(m / l.baixo) / Math.log(l.alto / l.baixo), 0, 1) : 0.6;
    }
    const cantoDoCorte = () => {
      const { p, a, b, A, B } = conta.corte;
      return soma(p, vezes(a, A), vezes(b, -B));
    };
    function alcaDoCorte(g) {
      const { p, a, b, A, B } = conta.corte;
      const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => camera.paraTela(soma(p, vezes(a, x * A), vezes(b, y * B))));
      const aceso = app.sobre === "corte" || app.escolhida === "corte";
      Pecas.comAlfa(g, aceso ? 0.8 : 0.25, () => Desenho.traco(g, cantos, Desenho.SUAVE, 1.2, [4, 5]));
      const [x, y] = camera.paraTela(cantoDoCorte());
      g.fillStyle = aceso ? Desenho.LARANJA : Desenho.SUAVE;
      g.fillRect(x - 6, y - 6, 12, 12);
    }

    // ---- Mouse e teclado
    const mudarObjeto = (id, extra, opcoes) => {
      app.trocar({ objetos: objetos().map(o => (o.id === id ? { ...o, ...extra } : o)) }, opcoes);
    };
    const prender = p => p.map(valor => Comum.emPassos(limita(valor, -limite(), limite()), tamanho()));
    const soltou = () => {
      arrastando = false;
      marca = "";
      mudou();
    };
    function sob(x, y, folga) {
      if (!conta.f || filme) return null;
      const { mostrar, sonda } = ler();
      const perto = (p, r) => {
        const [a, b] = camera.paraTela(p);
        return hypot(a - x, b - y) < r + folga;
      };
      if (mostrar.sonda && perto(sonda, 14)) return { id: "sonda", cursor: "move", mover(px, py) {
        const p = camera.noPlano(px, py, sonda, mostrar.limalha ? conta.corte.normal : null) || camera.noPlano(px, py, sonda, null);
        if (p) app.trocar({ sonda: prender(p) }, { guardar: false });
      } };
      if (conta.pedacos.length) {
        const k = min(conta.pedacos.length - 1, Math.floor(pedaco));
        if (perto(conta.pedacos[k].meio, 18)) return { id: "pedaco", cursor: "grab", clicar() { pausado = !pausado; app.pedir(); }, mover(px, py) {
          pausado = true;
          const longe = conta.pedacos.map(({ meio }) => hypot(camera.paraTela(meio)[0] - px, camera.paraTela(meio)[1] - py));
          pedaco = longe.indexOf(min(...longe));
          app.pedir();
        } };
      }
      if (mostrar.limalha && !conta.pedacos.length && perto(cantoDoCorte(), 11)) return pegaCorte(x, y);
      let melhor = null;
      let n = 0;
      for (const o of conta.lista) for (const _ of Curvas.de(o, 1)) {
        const { pontos, fechado, raio } = curvas[n++];
        const passo = max(1, Math.floor(pontos.length / 400));
        const lista = pontos.filter((_ponto, k) => k % passo === 0);
        if (fechado) lista.push(pontos[0]);
        for (let k = 0; k + 1 < lista.length; k++) {
          const [a, b] = [camera.paraTela(lista[k]), camera.paraTela(lista[k + 1])];
          const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
          const t = limita(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
          const longe = hypot(x - a[0] - t * dx, y - a[1] - t * dy) - raio * camera.porMetro(lista[k]);
          if (longe < 7 + folga && (!melhor || longe < melhor.longe)) melhor = { longe, id: o.id };
        }
      }
      if (!melhor) return null;
      const { id } = melhor;
      const c0 = objeto(id).c;
      const pego = camera.noPlano(x, y, c0, null);
      return { id, cursor: "move", soltar: soltou, mover(px, py) {
        const p = camera.noPlano(px, py, c0, null);
        if (!p) return;
        arrastando = true;
        foco = id;
        mudarObjeto(id, { c: prender(c0.map((valor, k) => valor + p[k] - pego[k])) }, { guardar: false });
      } };
    }
    function pegaCorte(x, y) {
      const { normal, p } = conta.corte;
      const d0 = ler().corte.d;
      const [a, b] = [camera.paraTela(p), camera.paraTela(soma(p, vezes(normal, 0.1 * tamanho())))];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const longe = hypot(dx, dy) || 1;
      return { id: "corte", cursor: "move", clicar: girarCorte, soltar: soltou, mover(px, py) {
        arrastando = true;
        // Visto quase de frente, o plano anda com a altura do mouse.
        const anda = longe > 6 ? ((px - x) * dx + (py - y) * dy) / (longe * longe) : (y - py) / 60;
        app.trocar({ corte: { ...ler().corte, d: Comum.limpo(limita(d0 + anda * 0.1 * tamanho(), -2 * tamanho(), 2 * tamanho())) } }, { guardar: false });
      } };
    }
    function girarCorte() {
      app.trocar({ corte: { giro: (ler().corte.giro + 1) % 3, d: 0 } });
    }
    function alvos() {
      if (!conta.f || filme) return [];
      const passo = 0.05 * tamanho();
      const { mostrar, sonda, corte } = ler();
      const { a, b } = conta.corte;
      const lista = objetos().map(o => {
        const [x, y] = camera.paraTela(o.c);
        return { id: o.id, x, y, rotulo: `${nomeDe(o)}, ${u(o.I, "A", 3)}. As setas movem.`, setas: (dx, dy) => mudarObjeto(o.id, { c: prender(soma(o.c, vezes(a, dx * passo), vezes(b, -dy * passo))) }) };
      });
      if (mostrar.sonda) {
        const [x, y] = camera.paraTela(sonda);
        lista.push({ id: "sonda", x, y, rotulo: `Sonda: ${conta.dentro ? "dentro do fio" : u(modulo(conta.B), "T", 3)}. As setas movem no corte.`, setas: (dx, dy) => app.trocar({ sonda: prender(soma(ler().sonda, vezes(a, dx * passo / 2), vezes(b, -dy * passo / 2))) }) });
      }
      if (mostrar.limalha && !conta.pedacos.length) {
        const [x, y] = camera.paraTela(cantoDoCorte());
        lista.push({ id: "corte", x, y, rotulo: "Corte da limalha. As setas movem, e Enter gira.", abrir: girarCorte, setas: (dx, dy) => app.trocar({ corte: { ...corte, d: Comum.limpo(limita(corte.d + (dx - dy) * passo, -2 * tamanho(), 2 * tamanho())) } }) });
      }
      return lista;
    }
    const grafico = GraficoEixo.montar({
      aoArrastar: p => app.trocar({ sonda: prender(p) }, { guardar: false }),
      aoSoltar: () => app.guardar()
    });
    const tira = { caixa: grafico.caixa, atualizar: () => grafico.pintar(ler().sonda, selo === "uniforme" ? conta.trecho : 0) };

    function colocar(tipo) {
      const e = ler();
      if (e.objetos.length >= LIMITE) return;
      const grande = e.objetos.length ? tamanho() : 0;
      const o = novo(tipo, `o${e.proximo}`);
      // Do tamanho dos que já estão, e ao lado do último.
      if (grande) {
        const vezesMaior = grande / Calculo.tamanhoDe(o);
        for (const nome of ["L", "R", "r", "lado"]) if (o[nome]) o[nome] = Number(limita(o[nome] * vezesMaior, 1e-3, 100).toPrecision(2));
        const ultimo = e.objetos.at(-1);
        o.c = prender([ultimo.c[0] + 1.1 * grande, ultimo.c[1], ultimo.c[2]]);
      }
      foco = o.id;
      const sonda = e.objetos.length ? e.sonda : tipo === "fio" ? [0.05, 0, 0] : tipo === "toroide" ? [o.R, 0, 0] : o.c;
      faltaEnquadrar = true;
      app.trocar({ objetos: [...e.objetos, o], proximo: e.proximo + 1, sonda, corte: { giro: e.objetos.length ? e.corte.giro : CampoCena.giroInicial(tipo), d: 0 } });
      if (!e.objetos.length) vistaInicial();
      app.abrirFicha(o.id);
    }
    function tirar(id) {
      if (!objeto(id)) return;
      app.ficha = false;
      app.escolhida = null;
      app.trocar({ objetos: objetos().filter(o => o.id !== id) });
    }
    function esticar() {
      const f = objeto(app.escolhida);
      if (!f || Ciclo.parado()) {
        if (f) app.avisar("Com as animações desligadas, o filme não passa. Mude o número de voltas para comparar.");
        return;
      }
      foco = f.id;
      app.ficha = false;
      app.escolhida = null;
      filme = { id: f.id, parte: 0 };
      if (!ler().ligada) app.trocar({ ligada: true });
      app.mostrar();
    }
    const alternar = nome => {
      pedaco = 0;
      pausado = false;
      app.trocar({ mostrar: { ...ler().mostrar, [nome]: !ler().mostrar[nome] } });
    };

    // ---- O que a página diz
    function quais() {
      const f = conta?.f;
      if (!f || !ler().ligada || filme) return [];
      return [f.tipo !== "fio" && f.tipo !== "toroide" && "centro", conta.trecho > 0 && "uniforme", (f.tipo === "solenoide" || f.tipo === "toroide" || (f.tipo === "fio" && !f.infinito)) && "infinito", conta.nulo && "nulo", f.tipo === "solenoide" && "rmn"].filter(Boolean);
    }
    // O que o caso ideal daria: no centro do solenoide, ou na sonda para o fio e o toroide.
    function ideal() {
      const f = conta.f;
      if (f.tipo === "solenoide") return [abs(Calculo.solenoideIdeal(f)), modulo(Calculo.campoDe(f)(f.c))];
      const n = conta.lista.indexOf(f);
      const [a, b] = Calculo.base(f.eixo);
      const d = soma(ler().sonda, vezes(f.c, -1));
      const ro = hypot(escalar(d, a), escalar(d, b)) || 1e-9;
      if (f.tipo === "toroide") return [abs(Calculo.toroideIdeal(f, f.R)), modulo(Calculo.campoDe(f)(soma(f.c, vezes(GraficoEixo.entreVoltas(f)[0], f.R))))];
      return [Calculo.MU0 * abs(f.I) / (2 * Math.PI * ro), modulo(conta.partes[n].B)];
    }
    const nome = {
      centro: () => `No centro: ${u(modulo(conta.campo(conta.f.c)), "T", 3)}`,
      uniforme: () => `Uniforme até 1% em ${metros(conta.trecho, 2)}`,
      infinito: () => `${conta.f.tipo === "toroide" ? "Ideal:" : "Infinito daria"} ${u(ideal()[0], "T", 3)}`,
      nulo: () => "B = 0 aqui",
      rmn: () => "Que RMN seria este?"
    };
    const frases = {
      centro: () => `No centro ${conta.f.tipo === "helmholtz" ? "das bobinas" : "dele"}, com todos os condutores somados.${conta.lista.length > 1 ? " Escolha outro condutor para ver o centro dele." : ""}`,
      uniforme: () => `Neste trecho do eixo, B muda menos de 1%. ${conta.f.tipo === "solenoide" ? "É o que um ímã de RMN procura, com muito mais cuidado." : "A distância igual ao raio é a que mais alisa o meio."}`,
      infinito() {
        const [certo, aqui] = ideal();
        const parte = 100 * abs(aqui / certo - 1);
        const falta = parte < 0.01 ? "menos de 0,01" : n4(parte, 2);
        if (conta.f.tipo === "solenoide") return `No centro, este dá ${u(aqui, "T", 3)}: diferença de ${falta}%. As pontas fazem falta.`;
        if (conta.f.tipo === "toroide") return `A fórmula ideal supõe voltas bem juntas. Entre duas voltas daqui, a diferença é de ${falta}%.`;
        return `Na sonda, este fio dá ${u(aqui, "T", 3)}: diferença de ${falta}%.`;
      },
      nulo: () => "Aqui os campos se cancelam: a soma dos vetores dá zero.",
      rmn() {
        const f = modulo(Calculo.campoDe(conta.f)(conta.f.c)) * Calculo.GAMA;
        return `O ¹H responderia em ${u(f, "Hz", 3)}. Para 500 MHz, faltam ${n4(500e6 / f, 3)} vezes: 11,74 T, ou 9,35 milhões de A por metro. Só um ímã supercondutor chega lá.`;
      }
    };
    const TIPOS = [
      ["fio", "Fio reto", "1", '<path d="M17 3v20M12.500 9l4.500-6 4.500 6"/>'], ["espira", "Espira", "2", '<ellipse cx="17" cy="13" rx="11" ry="5"/>'],
      ["quadrada", "Espira quadrada", "3", '<path d="M10 7h18l-5 12H5z"/>'], ["solenoide", "Solenoide", "4", '<path d="M5 20C5 4 10 4 10 13s4 9 4 0-0-9 4-9 0 18 4 9-0-9 4-9 3 6 3 16"/>'],
      ["toroide", "Toroide", "5", '<circle cx="17" cy="13" r="10"/><circle cx="17" cy="13" r="4.500"/>'], ["helmholtz", "Par de Helmholtz", "6", '<ellipse cx="11" cy="13" rx="4" ry="10"/><ellipse cx="23" cy="13" rx="4" ry="10"/>']
    ];
    const chave = Ficha.botao("", () => app.trocar({ ligada: !ler().ligada }));

    return {
      camera: { girar: camera.girar, aproximar: camera.aproximar },
      mudou, desenhar, sob, alvos, vazio,
      abrir() { palco.mostrar(true); },
      fechar() {
        palco.mostrar(false);
        filme = null;
        arrastando = false;
      },
      imagem3d: (g, w, h) => palco.copiar(g, w, h),
      barra() {
        chave.textContent = ler().ligada ? "Corrente ligada" : "Ligar a corrente";
        chave.setAttribute("aria-pressed", String(ler().ligada));
        return chave;
      },
      tira: () => (conta?.f ? tira : null),
      caixas() {
        const e = ler();
        const cheio = e.objetos.length >= LIMITE;
        const ver = (id, titulo, tecla, figura) => ({ id, nome: titulo, tecla, figura, ligada: e.mostrar[id], clicar: () => alternar(id) });
        return [
          ["Colocar", TIPOS.map(([tipo, titulo, tecla, figura]) => ({ id: tipo, nome: cheio ? `${titulo} (cabem ${LIMITE})` : titulo, tecla, figura, presa: cheio, clicar: () => colocar(tipo) }))],
          ["Mostrar", [
            ver("limalha", "Limalha", "M", '<path d="M4 7l5-2M13 5h8M25 5l5 2M4 13h6M14 13h6M24 13h6M4 19l5 2M13 21h8M25 21l5-2"/>'),
            ver("linhas", "Linhas de B", "B", '<ellipse cx="17" cy="14" rx="12" ry="7"/><path d="M14 3.500l5 3.500-5 3"/>'),
            ver("pedacos", "Pedacinhos (Biot-Savart)", "P", '<path d="M5 21L13 9M8 9h5v5M20 20h8" /><path d="M17 20h1"/>'),
            ver("sonda", "Sonda", "S", '<circle cx="17" cy="13" r="4"/><path d="M17 3v4M17 19v4M7 13h4M23 13h4"/>'),
            { id: "vista", nome: "Vista inicial", tecla: "V", figura: '<path d="M5 10V5h6M23 5h6v5M29 16v5h-6M11 21H5v-5"/>', clicar: vistaInicial }
          ]]
        ];
      },
      editar() {
        const f = focado();
        return [{ id: "inverter", nome: "Inverter a corrente", tecla: "I", figura: '<path d="M6 9h20M21 4l5 5-5 5M28 19H8M13 14l-5 5 5 5"/>', presa: !f, clicar: () => mudarObjeto(f.id, { I: -f.I }) }];
      },
      existe: id => (id === "sonda" ? ler().mostrar.sonda && objetos().length > 0 : Boolean(objeto(id))),
      chaveDaFicha: id => `${objeto(id)?.infinito}`,
      ficha(id, quadro) {
        if (id === "sonda") return CampoFichas.sonda(quadro, () => ler().sonda, p => app.trocar({ sonda: p }), limite(), () => (conta.dentro ? "Dentro do fio, este modelo não vale." : `|B| = ${u(modulo(conta.B), "T")}`));
        if (foco !== id) {
          foco = id;
          mudou();
          setTimeout(app.mostrar);
        }
        return CampoFichas.condutor(quadro, () => objeto(id), extra => mudarObjeto(id, extra), { limite: max(1, limite()), esticar, tirar: () => tirar(id), avisar: app.avisar });
      },
      apagar: tirar,
      espacoTecla: () => app.trocar({ ligada: !ler().ligada }),
      selos: () => quais().map(id => ({ id, texto: nome[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => (!conta.f ? "" : conta.dentro ? "<small>Sonda dentro do fio</small>" : `<i>B</i> = ${u(modulo(conta.B), "T", 3)}`),
      frase() {
        if (conta.dentro && ler().mostrar.sonda) return "A sonda está dentro do fio: ali este modelo não vale.";
        return selo && quais().includes(selo) ? frases[selo]() : "";
      },
      dica() {
        if (!conta.f) return "Escolha um condutor à esquerda.";
        if (filme) return "De uma espira ao solenoide: repare no gráfico.";
        if (!ler().ligada) return "Ligue a corrente: a limalha mostra o campo.";
        if (ler().mostrar.pedacos) return "Arraste o pedaço aceso, ou a sonda.";
        return ler().mostrar.limalha && !app.estreito() ? "Limalha: cada agulha aponta para o campo. Laranja é forte." : "Arraste o fundo para girar, e a sonda para medir.";
      },
      conta: () => (conta.f ? Comum.cartoes(CampoConta.cartoes({ objetos: conta.lista, foco: conta.f, sonda: ler().sonda, B: ler().ligada ? conta.B : soma(...conta.partes.map(({ B }) => B)), partes: conta.partes, dentro: conta.dentro, trecho: conta.trecho, ligada: ler().ligada })) : [Ficha.criar("p", "dica", "Ponha um condutor para ver a conta.")]),
      descricao: () => (conta.f ? `Palco em 3D com ${objetos().map(nomeDe).join(", ")}. As setas giram a vista.` : "Palco em 3D, vazio."),
      lista: () => (conta.f ? [...objetos().map(o => `${nomeDe(o)}: ${u(o.I, "A")}, centro em ${o.c.map(valor => metros(valor, 3)).join("; ")}`), `Sonda em ${ler().sonda.map(valor => metros(valor, 3)).join("; ")}: ${conta.dentro ? "dentro do fio" : `${u(modulo(conta.B), "T")}, com componentes ${conta.B.map(valor => u(valor, "T", 3)).join("; ")}`}`] : ["Nenhum condutor"]),
      planilha: () => ["campo-no-eixo.csv", [["posição (m)", "B (T)"], ...grafico.pontos()]],
      exemplo(caso) {
        foco = objetos()[0]?.id ?? null;
        selo = caso.selo ?? null;
        filme = null;
        pedaco = 0;
        pausado = false;
        marca = "";
        mudou();
        vistaInicial();
      },
      voltou() { faltaEnquadrar ||= Boolean(objetos().length) !== Boolean(enquadrado); }
    };
  }
  return { inicial, vazio, serve, montar, novo };
})();

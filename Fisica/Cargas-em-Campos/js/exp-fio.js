// Experimento 6: a força em um fio e a espira que gira. O giro é ilustrativo; força, torque e energia são exatos.
const ExpFio = (() => {
  const L = Lorentz;
  const D = Desenho;
  const C = Comum;
  const { formatar } = Unidades;
  const { sin, cos, PI } = Math;
  const TOTAL = 24;
  const RAD = PI / 180;

  function montar(app, estado) {
    let [giro, selo] = [null, null];
    const fio = () => estado().tipo === "fio";
    const dados = () => ({ ...estado(), angulo: estado().giro * RAD });
    function mudou() {
      giro = fio() ? null : Aparelhos.giro(dados(), { comutador: estado().comutador, segundos: TOTAL });
      if (selo && !selos().some(({ id }) => id === selo)) selo = null;
    }
    const caixa = () => ({ min: [-1.2, -1.2, -1.15], max: [1.2, 1.2, 1.15], normal: [0, 0, 1], respiro: 60, lados: 40 });
    function fixos(limites) {
      const deCima = app.cima || !app.palco.tem3d;
      const setas = deCima ? [] : Camara.setas(limites, [0, 0, 1], Camara.CAMPO_B, 0.5, 4);
      const textos = deCima ? [] : [{ p: [-0.9, -0.9, 1.2], texto: "B", cor: D.SUAVE }];
      const canos = fio() ? [] : [{ a: [0, -1.4, 0], b: [0, 1.4, 0], raio: 0.012, cor: D.CINZA }];
      return { cena: { setas, canos }, textos, campo: deCima ? { lugares: Camara.grade(limites, 7), sai: true } : null };
    }
    const direcaoDoFio = () => [sin(estado().angulo * RAD), 0, cos(estado().angulo * RAD)];
    function quadroDoFio(t) {
      const d = direcaoDoFio();
      const u = L.vetorial(d, [0, 0, 1]); // para onde a força aponta, com tamanho sen θ
      const [canos, bolas, setas, textos] = [[{ a: L.vezes(d, -1.3), b: L.vezes(d, 1.3), raio: 0.035, cor: D.SUAVE }], [], [], []];
      for (let n = 0; n < 9; n++) bolas.push({ p: L.vezes(d, -1.3 + 2.6 * ((n / 9 + t * 0.12) % 1)), raio: 0.055, cor: D.LARANJA });
      const forte = L.modulo(u);
      if (forte > 0.01) {
        for (const parte of [-0.8, 0, 0.8]) setas.push({ p: L.vezes(d, parte), u: L.unitario(u), tamanho: 1.15 * forte, cor: D.LARANJA, raio: parte ? 0.016 : 0.026 });
        textos.push({ p: L.vezes(L.unitario(u), 1.15 * forte + 0.14), texto: "F", cor: D.LARANJA, tamanho: 17 });
      }
      textos.push({ p: L.vezes(d, 1.48), texto: "I", cor: D.BRANCO, tamanho: 16 });
      return { cena: { canos, bolas, setas, tracos: arco([0, 0, 1], d, 0.55) }, textos: [...textos, { p: L.vezes(L.unitario(L.soma([0, 0, 1], L.vezes(d, 0.98))), 0.72), texto: "θ", cor: D.SUAVE, cede: true }], foco: [0, 0, 0] };
    }
    function arco(a, b, raio) {
      const pontos = Array.from({ length: 17 }, (_, n) => L.vezes(L.unitario(L.soma(L.vezes(a, 16.001 - n), L.vezes(b, n))), raio));
      return pontos.slice(1).map((p, n) => ({ a: pontos[n], b: p, cor: D.SUAVE }));
    }
    // Com o comutador, a corrente inverte quando sen θ troca de sinal.
    const corrente = angulo => (estado().comutador && sin(angulo) < 0 ? -1 : 1);
    function quadroDaEspira(t) {
      const angulo = giro.em(t);
      const { a, b } = estado();
      const escala = 1.9 / Math.max(a, b);
      const [ma, mb] = [a * escala / 2, b * escala / 2];
      const s = corrente(angulo);
      const n = [sin(angulo), 0, cos(angulo)];
      const u = [cos(angulo), 0, -sin(angulo)];
      const canto = (i, j) => L.soma(L.vezes(u, i * ma), [0, j * mb, 0]);
      const cantos = [canto(1, -1), canto(1, 1), canto(-1, 1), canto(-1, -1)];
      const [canos, setas, bolas, textos] = [[], [], [], []];
      cantos.forEach((p, k) => {
        const q = cantos[(k + 1) % 4];
        canos.push({ a: p, b: q, raio: 0.035, cor: D.SUAVE });
        const lado = L.soma(q, L.vezes(p, -1));
        const forca = L.vezes(L.vetorial(lado, [0, 0, 1]), s);
        const tamanho = L.modulo(forca) / 1.9 * 0.75;
        if (tamanho > 0.03) {
          const meio = L.vezes(L.soma(p, q), 0.5);
          // Os dois lados ao longo do eixo não giram a espira: ficam em cinza.
          const ativo = k % 2 === 0;
          setas.push({ p: meio, u: L.unitario(forca), tamanho, cor: ativo ? D.LARANJA : D.CINZA, raio: ativo ? 0.022 : 0.013 });
          if (ativo) textos.push({ p: L.soma(meio, L.vezes(L.unitario(forca), tamanho + 0.13)), texto: "F", cor: D.LARANJA, tamanho: 15 });
        }
        for (let i = 0; i < 3; i++) {
          const parte = ((i / 3 + (s > 0 ? 1 : -1) * t * 0.25) % 1 + 1) % 1;
          bolas.push({ p: L.soma(p, L.vezes(lado, parte)), raio: 0.05, cor: D.LARANJA });
        }
      });
      setas.push({ p: [0, 0, 0], u: L.vezes(n, s), tamanho: 1.05, cor: D.BRANCO, raio: 0.022 });
      textos.push({ p: L.vezes(n, s * 1.2), texto: "μ", cor: D.BRANCO, tamanho: 17 });
      return { cena: { canos, setas, bolas }, textos, foco: [0, 0, 0] };
    }
    const normal = angulo => ((angulo % 360) + 360) % 360;
    const grausEm = t => normal(giro.em(t) / RAD);
    const torqueEm = angulo => {
      const valor = Aparelhos.torque(dados(), angulo);
      return estado().comutador ? Math.abs(valor) : valor;
    };
    const energiaEm = angulo => Aparelhos.energia(dados(), angulo) * corrente(angulo);
    const semSobra = (valor, maior) => (Math.abs(valor) < 1e-9 * maior ? 0 : valor);
    const maximo = () => Aparelhos.momento(estado()) * estado().B;

    // ---- Força, ou torque e energia, contra o ângulo
    const grafico = Grafico.criar(190, "Gráficos contra o ângulo.");
    let areas = [];
    const pintarGrafico = t => {
      const estreito = grafico.canvas.clientWidth < 620;
      const alto = estreito && !fio() ? 340 : 190;
      if (parseInt(grafico.canvas.style.height, 10) !== alto) grafico.canvas.style.height = `${alto}px`;
      grafico.pintar((g, w, h) => {
        const curvas = fio() ? [["F", "N", angulo => Aparelhos.fio({ ...estado(), angulo }), 180]] : [["torque", "N·m", torqueEm, 360], ["energia", "J", energiaEm, 360]];
        const agora = fio() ? estado().angulo : grausEm(t);
        areas = curvas.map(([nome, unidade, f, ate], n) => {
          const lado = estreito || fio() ? w : w / 2;
          const area = { x: (estreito ? 0 : n * lado) + 62, y: 28 + (estreito ? n * 170 : 0), w: lado - 84, h: (estreito ? 170 : h) - 72 };
          const pontos = Array.from({ length: 361 }, (_, k) => [ate * k / 360, f(ate * k / 360 * RAD)]);
          const [menor, maior] = Grafico.faixa(pontos.map(([, y]) => y), 0.12);
          const { X, Y, Xinverso } = Grafico.eixos(g, area, { de: 0, ate, nome: "θ", unidade: "graus", inteiro: true, marcas: ate === 180 ? [0, 30, 60, 90, 120, 150, 180] : [0, 90, 180, 270, 360] }, { de: menor, ate: maior, nome, unidade });
          // A energia com comutador dá um salto em 180°: a linha se parte ali.
          const partes = [[]];
          pontos.forEach(([x, y], k) => {
            if (k && Math.abs(y - pontos[k - 1][1]) > 0.3 * (maior - menor)) partes.push([]);
            partes.at(-1).push([X(x), Y(y)]);
          });
          for (const parte of partes) Grafico.curva(g, area, parte, { cor: D.LARANJA, traco: [] }, 2.4);
          D.traco(g, [[X(agora), area.y], [X(agora), area.y + area.h]], "rgb(255 155 113 / .6)", 1.4, [5, 5]);
          D.disco(g, X(agora), Y(f(agora * RAD)), 6, D.BRANCO);
          return { area, Xinverso };
        });
      });
    };
    let arrastando = null;
    const levar = evento => {
      const x = evento.clientX - grafico.canvas.getBoundingClientRect().left;
      const angulo = Math.round(arrastando.Xinverso(x));
      app.tocando = false;
      app.tempo = 0;
      app.trocar(fio() ? { angulo } : { giro: angulo }, { guardar: false });
    };
    grafico.canvas.style.touchAction = "pan-y";
    grafico.canvas.style.cursor = "ew-resize";
    grafico.canvas.addEventListener("pointerdown", evento => {
      const quadroDoGrafico = grafico.canvas.getBoundingClientRect();
      const [x, y] = [evento.clientX - quadroDoGrafico.left, evento.clientY - quadroDoGrafico.top];
      arrastando = areas.find(({ area }) => x > area.x - 30 && x < area.x + area.w + 24 && y > area.y - 28 && y < area.y + area.h + 44) || null;
      if (!arrastando) return;
      grafico.canvas.setPointerCapture(evento.pointerId);
      levar(evento);
    });
    grafico.canvas.addEventListener("pointermove", evento => { if (arrastando) levar(evento); });
    for (const nome of ["pointerup", "pointercancel"]) grafico.canvas.addEventListener(nome, () => {
      if (arrastando) app.trocar({});
      arrastando = null;
    });

    function selos() {
      const lista = fio() ? [["forca", "F = I · L · B · sen θ"], ["maxima", `Máxima, a 90°: ${formatar(estado().I * estado().comprimento * estado().B, "N", 4)}`]]
        : [["comutador", estado().comutador ? "Com comutador: motor" : "Sem comutador: a espira para"], ["momento", `μ = ${formatar(Aparelhos.momento(estado()), "A·m²", 4)}`], ["lados", "Dois lados fazem girar"]];
      return lista.map(([id, texto]) => ({ id, texto, ligado: selo === id }));
    }
    const FRASES = {
      forca: () => "Cada portador do fio sente a força magnética, e a soma empurra o fio. Só conta a parte do fio perpendicular a B: em θ = 0, a força é zero.",
      maxima: () => "O sen θ vale 1 quando o fio é perpendicular a B.",
      comutador: () => (estado().comutador ? "O comutador inverte a corrente a cada meia volta, quando a espira se alinha. O torque empurra sempre para o mesmo lado: é um motor." : "O torque leva μ a se alinhar com B. A espira passa do ponto, volta e para em θ = 0, o ponto de menor energia."),
      momento: () => "O momento magnético é μ = N · I · A, perpendicular à espira, no sentido dado pela mão direita.",
      lados: () => "Nos dois lados paralelos ao eixo, as forças são opostas e fazem girar (em laranja). Nos outros dois, elas só esticam a espira (em cinza)."
    };

    // ---- Barra e fichas
    const barra = Ficha.criar("div", "do-exp");
    const tipos = [["fio", "Fio"], ["espira", "Espira"]].map(([tipo, nome]) => [tipo, Ficha.botao(nome, () => {
      app.trocar({ tipo });
      app.lancar();
    })]);
    const comutador = Ficha.botao("Comutador", () => {
      app.trocar({ comutador: !estado().comutador });
      app.lancar();
    });
    barra.append(...tipos.map(([, b]) => b), comutador);
    function ficha(id, quadroDaFicha) {
      const e = estado();
      const tipo = e.tipo;
      const por = [
        [C.campo("Corrente, I", "A", C.UN.A, [1e-6, 1000], "de 1 µA a 1000 A", e.I, I => app.trocar({ I })), () => estado().I],
        [C.campoB(e.B, B => app.trocar({ B })), () => estado().B]
      ];
      if (tipo === "fio") por.push(
        [C.campo("Comprimento, L", "m", C.UN.m, [1e-3, 1000], "de 1 mm a 1000 m", e.comprimento, comprimento => app.trocar({ comprimento })), () => estado().comprimento],
        [C.campo("Ângulo entre o fio e B, θ", "°", [["°", 1]], [0, 180], "de 0 a 180°", e.angulo, angulo => app.trocar({ angulo })), () => estado().angulo]);
      else por.push(
        [C.campo("Número de voltas, N", "", [["", 1]], [1, 10000], "inteiro, de 1 a 10 000", e.voltas, voltas => app.trocar({ voltas: Math.round(voltas) })), () => estado().voltas],
        [C.campo("Lado perpendicular ao eixo", "m", C.UN.m, [1e-3, 10], "de 1 mm a 10 m", e.a, a => app.trocar({ a })), () => estado().a],
        [C.campo("Lado paralelo ao eixo", "m", C.UN.m, [1e-3, 10], "de 1 mm a 10 m", e.b, b => app.trocar({ b })), () => estado().b],
        [C.campo("Ângulo entre μ e B, θ", "°", [["°", 1]], [0, 360], "de 0 a 360°", e.giro, angulo => app.trocar({ giro: angulo })), () => estado().giro]);
      quadroDaFicha.append(...por.map(([campo]) => campo.caixa));
      return { titulo: () => (tipo === "fio" ? "Fio" : "Espira"), serve: () => estado().tipo === tipo, atualizar() { for (const [campo, ler] of por) campo.atualizar(ler()); } };
    }
    const instante = t => {
      const angulo = giro.em(t);
      return `θ = ${Math.round(grausEm(t)) % 360}° · torque ${formatar(semSobra(torqueEm(angulo), maximo()), "N·m")} · energia ${formatar(semSobra(energiaEm(angulo), maximo()), "J")}`;
    };
    const forcaDoFio = () => semSobra(Aparelhos.fio({ ...estado(), angulo: estado().angulo * RAD }), estado().I * estado().comprimento * estado().B);
    return {
      comecaDeCima: false, guardaRastros: false, separar: false, mao: false, segue: false, fichaPrincipal: "aparelho", aceita: [], eixos: [], nomeLancar: "Ligar a corrente",
      mudou, caixa, fixos, selos, ficha, grafico: grafico.canvas, pintarGrafico,
      quadro: t => (fio() ? quadroDoFio(t) : quadroDaEspira(t)),
      erro: () => "", percursos: () => [], total: () => TOTAL, ritmo: () => 1, lento: "movimento ilustrativo",
      relogio: t => (fio() ? `F = ${formatar(forcaDoFio(), "N", 4)}` : instante(t)),
      ligarSelo: id => { selo = selo === id ? null : id; },
      frase: () => (selo ? FRASES[selo]() : ""),
      barra() {
        for (const [tipo, b] of tipos) b.setAttribute("aria-pressed", String(estado().tipo === tipo));
        comutador.hidden = fio();
        comutador.setAttribute("aria-pressed", String(estado().comutador));
        return barra;
      },
      numero: () => (fio() ? `<i>F</i> = ${formatar(forcaDoFio(), "N", 4)}` : `<small>em ${C.graus(estado().giro)}, torque:</small> ${formatar(semSobra(torqueEm(estado().giro * RAD), maximo()), "N·m", 4)}`),
      dica: () => (fio() ? "Arraste a ponta do fio, ou o ponto no gráfico, para mudar o ângulo." : "Arraste a borda da espira, ou o ponto nos gráficos, para mudar o ângulo."),
      particula: () => "", escolherParticula() {},
      existe: id => id === "aparelho",
      alvos: () => [{ id: "aparelho", p: [0, 0, 0], rotulo: fio() ? "Fio: ficha" : "Espira: ficha" }],
      alcas() {
        if (fio()) return [{ p: L.vezes(direcaoDoFio(), 1.3), mover: ([x, , z]) => app.trocar({ angulo: Math.round(Math.abs(Math.atan2(x, z)) / RAD) }, { guardar: false }) }];
        const angulo = giro.em(app.tempo);
        const meia = estado().a / Math.max(estado().a, estado().b) * 0.95;
        return [{ p: [cos(angulo) * meia, 0, -sin(angulo) * meia], mover([x, , z]) {
          app.tocando = false;
          app.tempo = 0;
          app.trocar({ giro: Math.round(normal(Math.atan2(-z, x) / RAD)) }, { guardar: false });
        } }];
      },
      descricao: () => (fio() ? "Fio com corrente em um campo magnético. Enter abre a ficha." : "Espira com corrente em um campo magnético. Enter abre a ficha."),
      lista: () => (fio() ? [`Força: ${formatar(forcaDoFio(), "N", 4)}`] : [`Momento magnético: ${formatar(Aparelhos.momento(estado()), "A·m²", 4)}`, instante(0)]),
      planilha: () => (fio() ? ["fio.csv", [["ângulo (graus)", "força (N)"], ...Array.from({ length: 37 }, (_, n) => [5 * n, Aparelhos.fio({ ...estado(), angulo: 5 * n * RAD })])]]
        : ["espira.csv", [["ângulo (graus)", "torque (N·m)", "energia (J)"], ...Array.from({ length: 73 }, (_, n) => [5 * n, torqueEm(5 * n * RAD), energiaEm(5 * n * RAD)])]]),
      conta: () => ContaFio.montar({ ...estado(), forca: forcaDoFio(), momento: Aparelhos.momento(estado()), torque: semSobra(torqueEm(estado().giro * RAD), maximo()), energia: semSobra(energiaEm(estado().giro * RAD), maximo()) })
    };
  }
  return { montar };
})();

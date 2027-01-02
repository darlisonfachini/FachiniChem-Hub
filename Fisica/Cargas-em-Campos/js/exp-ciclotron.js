// Experimento 4: o cíclotron. A partícula ganha q·V a cada passagem pelo vão, e o tempo da volta não muda.
const ExpCiclotron = (() => {
  const L = Lorentz;
  const D = Desenho;
  const C = Comum;
  const { formatar } = Unidades;
  const VOLTAS = 2900;

  function montar(app, estado) {
    let [c, meus, erro, selo] = [null, [], "", null];
    const quem = () => Particulas.de(estado().particula);
    function mudou() {
      const { q, m } = quem();
      const { B, R, tensao, desvio } = estado();
      const maxima = (q * B * R) ** 2 / (2 * m);
      const rapido = L.relatividade(Math.sqrt(2 * maxima / m));
      const voltas = maxima / (2 * Math.abs(q) * tensao);
      erro = rapido.recusa ? `${C.RECUSA(rapido.parte)} Diminua B ou o raio dos dês.` : voltas > VOLTAS ? `Com esta tensão seriam ${Numeros.formatar(voltas)} voltas. Use uma tensão maior no vão.` : "";
      if (erro) return;
      c = Aparelhos.ciclotron({ q, m, B, R, tensao, desvio });
      meus = [{ ...(c.feitas <= 14 ? Bolhas.de(c, Math.min(600, 42 * c.feitas)) : Bolhas.linha(c, c.feitas > 600 ? 16 : 30)), cor: c.feitas <= 14 ? D.LARANJA : "#a8664c" }];
      if (selo && !selos().some(({ id }) => id === selo)) selo = null;
    }
    const caixa = () => {
      const { R } = estado();
      return { ...Camara.caber([[-R, -R, 0], [R, R, 0]], [0, 0, 1], 0.07), respiro: app.estreito() ? 230 : 215 };
    };
    const vao = () => app.palco.metros(0.035);
    const des = (cor1, cor2) => {
      const { R } = estado();
      const canos = [];
      for (const [lado, cor] of [[-1, cor1], [1, cor2]]) {
        const borda = Array.from({ length: 41 }, (_, n) => {
          const fi = Math.PI * (n / 40 - 0.5);
          return [lado * (vao() + R * Math.cos(fi)), R * Math.sin(fi), 0];
        });
        [...borda, borda[0]].forEach((p, n, todos) => { if (n) canos.push({ a: todos[n - 1], b: p, raio: 0.014, cor }); });
      }
      return canos;
    };
    function fixos(limites) {
      const { R } = estado();
      const deCima = app.cima || !app.palco.tem3d;
      const lugares = Camara.grade(limites, 9).filter(p => Math.hypot(p[0], p[1]) < R * 0.96 && Math.abs(p[0]) > 2 * vao());
      const setas = deCima ? [] : lugares.map(p => ({ p: L.soma(p, [0, 0, -app.palco.metros(0.22)]), u: [0, 0, 1], tamanho: 0.44, cor: Camara.CAMPO_B, raio: 0.006 }));
      return { cena: { setas }, campo: deCima ? { lugares, sai: true } : null };
    }
    const passagem = t => c.em(t).trecho;
    function quadro(t) {
      const { R } = estado();
      const agora = c.em(t);
      const v = Math.cos(2 * Math.PI * c.f * t);
      const forte = 0.35 + 0.65 * Math.abs(v);
      const tinta = positiva => (positiva ? `rgb(${[255, 155, 113].map(n => Math.round(n * forte)).join()})` : `rgb(${[134, 182, 214].map(n => Math.round(n * forte)).join()})`);
      const canos = des(tinta(v >= 0), tinta(v < 0));
      const textos = [[-1, v >= 0], [1, v < 0]].map(([lado, positivo]) => ({ p: [lado * R * 0.72, R * 0.84, 0], texto: positivo ? "+" : "−", cor: positivo ? D.LARANJA : D.AZUL, tamanho: 24 }));
      const grandes = { v: c.vMaxima, f: Math.abs(agora.mov.q) * c.vMaxima * estado().B, parte: Math.abs(agora.mov.q) * c.vMaxima * estado().B };
      const seta = C.setasDa(agora, grandes, app, { tamanho: 0.6 });
      // Uma cauda de bolhas, a intervalos iguais, mostra o fim do caminho.
      const bolas = [{ p: agora.r, raio: 0.065, cor: D.LARANJA }];
      if (c.feitas > 14) for (let n = 1; n <= 22; n++) {
        const antes = t - n * c.periodo / 26;
        if (antes >= 0) bolas.push({ p: c.em(antes).r, raio: 0.036 * (1 - n / 34), cor: D.LARANJA });
      }
      return { cena: { canos, bolas, setas: seta.setas }, textos: [...textos, ...seta.textos], foco: agora.r };
    }

    // ---- Energia em cada passagem
    const grafico = Grafico.criar(170, "Energia da partícula a cada volta.");
    const pintarGrafico = t => grafico.pintar((g, w, h) => {
      if (erro) return;
      const area = { x: 62, y: 28, w: w - 84, h: h - 68 };
      const emEV = energia => energia / L.CARGA;
      const teto = emEV(Math.max(c.maior, c.fim === "saiu" ? c.maxima : c.maior));
      const { X, Y } = Grafico.eixos(g, area, { de: 0, ate: Math.max(1, c.feitas), nome: "voltas", inteiro: true }, { de: 0, ate: teto * 1.15, nome: "energia", unidade: "eV" });
      const salto = Math.max(1, Math.floor(c.energias.length / 700));
      const pontos = [[X(0), Y(0)]];
      c.energias.forEach((energia, n) => { if (n % salto === 0 || n === c.energias.length - 1) pontos.push([X((n + 1) / 2), Y(emEV(energia))]); });
      Grafico.curva(g, area, pontos, { cor: D.LARANJA, traco: [] }, 2.4);
      if (c.fim === "saiu") {
        D.traco(g, [[area.x, Y(emEV(c.maxima))], [area.x + area.w, Y(emEV(c.maxima))]], D.SUAVE, 1, [5, 5]);
        D.letra(g, "energia máxima", area.x + 8, Y(emEV(c.maxima)) - 10, { cor: D.SUAVE, tamanho: 12, lado: "left" });
      }
      const n = passagem(t);
      D.disco(g, X((n + 1) / 2), Y(emEV(c.energias[n])), 5.5, D.BRANCO);
    });

    // A rapidez que a partícula chega a ter, mesmo quando perde o passo.
    const alcancada = () => Math.min(c.vMaxima, Math.sqrt(2 * c.maior / quem().m));
    const foraDoPasso = () => estado().desvio !== 0;
    function selos() {
      const lista = [
        { id: "ritmo", texto: foraDoPasso() ? (c.fim === "saiu" ? "Um pouco fora do passo" : "Perdeu o passo") : "No passo", ligado: selo === "ritmo" },
        { id: "maxima", texto: `Energia máxima: ${C.eV(c.maxima)}`, ligado: selo === "maxima" },
        { id: "voltas", texto: `${Unidades.paraCampo(c.fim === "saiu" && !foraDoPasso() ? c.voltas : c.feitas, 4)} voltas`, ligado: selo === "voltas" }
      ];
      if (L.relatividade(alcancada()).avisa) lista.push({ id: "rapido", texto: "Mais de 0,1 da luz", ligado: selo === "rapido" });
      return lista;
    }
    function frase() {
      if (selo === "ritmo") {
        if (!foraDoPasso()) return `O círculo cresce, mas cada volta leva o mesmo tempo, ${formatar(c.periodo, "s", 4)}. Por isso uma frequência só, ${formatar(c.certa, "Hz", 4)}, serve do começo ao fim.`;
        return c.fim === "parou" ? `Com a frequência ${Unidades.paraCampo(Math.abs(estado().desvio) * 100, 3)}% ${estado().desvio > 0 ? "acima" : "abaixo"} da certa, a partícula se ${estado().desvio > 0 ? "atrasa" : "adianta"} em relação à tensão, passa pelo vão na hora errada, freia e para. Chegou a ${C.eV(c.maior)}.` : "A frequência está errada, mas a partícula sai antes de perder o passo por completo. Ela ganha menos em cada passagem.";
      }
      if (selo === "maxima") return "A energia máxima só depende de B e do raio dos dês, não da tensão. Uma tensão maior só diminui o número de voltas.";
      if (selo === "voltas") return `São duas passagens pelo vão por volta, e cada uma dá no máximo ${C.eV(Math.abs(quem().q) * estado().tensao)}.`;
      return selo === "rapido" ? `${C.AVISO_RAPIDO(L.relatividade(alcancada()))} Em um cíclotron de verdade, isso tira a partícula do passo.` : "";
    }

    const barra = Ficha.criar("div", "do-exp");
    const rotulo = Ficha.criar("label", "", "");
    const escrito = Ficha.criar("span");
    const regula = Ficha.criar("input", "regua curta");
    Object.assign(regula, { type: "range", min: -3, max: 3, step: 0.05 });
    regula.addEventListener("input", () => app.trocar({ desvio: C.limpo(regula.value / 100) }, { guardar: false }));
    regula.addEventListener("change", () => { app.trocar({}); app.lancar(); });
    rotulo.append(escrito, regula);
    barra.append(rotulo);

    function ficha(id, quadroDaFicha) {
      if (id === "particula") {
        const partes = FichaParticula.montar(quadroDaFicha, () => estado().particula, particula => app.trocar({ particula }));
        return { titulo: () => `Partícula: ${quem().nome}`, serve: partes.serve, atualizar: partes.atualizar };
      }
      const e = estado();
      const por = [
        [C.campoB(e.B, B => app.trocar({ B })), () => estado().B],
        [C.campo("Raio dos dês, R", "m", C.UN.m, [1e-3, 100], "de 1 mm a 100 m", e.R, R => app.trocar({ R })), () => estado().R],
        [C.campo("Tensão no vão, V", "V", C.UN.V, [0.001, 1e7], "de 1 mV a 10 MV", e.tensao, tensao => app.trocar({ tensao })), () => estado().tensao],
        [C.campo("Desvio da frequência", "%", [["%", 0.01]], [-0.5, 0.5], "de −50 a 50%", e.desvio, desvio => app.trocar({ desvio })), () => estado().desvio]
      ];
      quadroDaFicha.append(...por.map(([campo]) => campo.caixa));
      return { titulo: () => "Cíclotron", atualizar() { for (const [campo, ler] of por) campo.atualizar(ler()); } };
    }
    return {
      comecaDeCima: true, guardaRastros: false, separar: false, mao: true, segue: true, fichaPrincipal: "aparelho", fichaDaParticula: "particula", aceita: ["eletron", "proton", "alfa", "ion"], eixos: [0, 1],
      mudou, caixa, fixos, quadro, selos, frase, ficha, grafico: grafico.canvas, pintarGrafico,
      erro: () => erro, percursos: () => (erro ? [] : meus), total: () => c?.total || 1,
      ritmo: () => (c ? c.total / Math.min(14, Math.max(4, 0.7 * c.feitas)) : 1),
      relogio: t => (erro ? " " : `volta ${Math.floor(passagem(t) / 2) + 1} · ${C.eV(c.energias[passagem(t)])} · t = ${formatar(t, "s")}`),
      ligarSelo: id => { selo = selo === id ? null : id; },
      barra() {
        escrito.textContent = `Frequência: ${estado().desvio > 0 ? "+" : ""}${Unidades.paraCampo(estado().desvio * 100, 3)}% `;
        if (document.activeElement !== regula) regula.value = estado().desvio * 100;
        regula.setAttribute("aria-valuetext", `${Unidades.paraCampo(estado().desvio * 100, 3)}% de desvio`);
        return barra;
      },
      numero: () => `<small>${c.fim === "saiu" ? "sai com" : "chegou a"}</small> ${C.eV(c.fim === "saiu" ? Math.min(c.maxima, c.energias.at(-1)) : c.maior)}`,
      dica: () => "O sinal dos dês inverte a cada meia volta. O vão é fino: o tempo dentro dele conta como zero.",
      particula: () => estado().particula.tipo,
      escolherParticula(tipo) {
        const antes = estado().particula.tipo === "eletron";
        app.trocar({ particula: FichaParticula.padrao(tipo), ...(tipo === "eletron" ? { B: 2e-3, R: 0.1, tensao: 100 } : antes ? { B: 1.5, R: 0.5, tensao: 50000 } : {}) });
      },
      existe: id => id === "aparelho" || id === "particula",
      alvos: () => [{ id: "particula", p: [0, 0, 0], rotulo: `${quem().nome}: ficha` }, { id: "aparelho", p: [0, estado().R, 0], rotulo: "Dês, ímã e tensão: ficha" }],
      descricao: () => `Cíclotron de ${quem().nome}. Enter abre a ficha.`,
      lista: () => (erro ? [erro] : [`Frequência certa: ${formatar(c.certa, "Hz", 4)}`, `Energia máxima: ${C.eV(c.maxima)}`, `Voltas: ${Unidades.paraCampo(c.feitas, 4)}`]),
      planilha: () => ["ciclotron.csv", [["passagem", "energia (eV)", "raio (m)"], ...c.energias.map((energia, n) => [n + 1, energia / L.CARGA, L.raio(quem().m, Math.sqrt(2 * energia / quem().m), quem().q, estado().B)])]],
      conta() {
        const { B, R, tensao, desvio } = estado();
        const { q, m } = quem();
        const { linha, fracao, tabela, raiz } = C;
        const n4 = valor => Numeros.formatar(valor, 4);
        const raioEm = energia => C.metros(L.raio(m, Math.sqrt(2 * energia / m), q, B));
        const quais = [...new Set([1, 2, 4, 9, 16, 25, 100, c.energias.length])].filter(n => n <= c.energias.length);
        return C.cartoes([
          ["A frequência não muda com o raio", `${linha(`<i>T</i> = ${fracao("2π<i>r</i>", "<i>v</i>")} = ${fracao("2π<i>m</i>", "|<i>q</i>| <i>B</i>")} = ${fracao(`2π · ${n4(m)}`, `${n4(Math.abs(q))} · ${n4(B)}`)} = <b>${formatar(c.periodo, "s", 4)}</b>`)}${linha(`<i>f</i> = 1/<i>T</i> = <b>${formatar(c.certa, "Hz", 4)}</b>`)}<p>O raio cresce junto com a velocidade, e o tempo da volta fica igual.</p>${desvio ? linha(`frequência da tensão = <b>${formatar(c.f, "Hz", 4)}</b>`) : ""}`, true],
          ["O ganho em cada passagem", `${linha(`|<i>q</i>| <i>V</i> = <b>${C.eV(Math.abs(q) * tensao)}</b>`)}${tabela(["Passagem", "Energia", "Raio"], quais.map(n => [n, C.eV(c.energias[n - 1]), raioEm(c.energias[n - 1])]))}${desvio ? "<p>Fora do passo, o ganho diminui a cada volta e depois vira perda.</p>" : `${linha(`<i>r</i><sub><i>n</i></sub> = ${fracao(raiz("2<i>m n</i> |<i>q</i>| <i>V</i>"), "|<i>q</i>| <i>B</i>")}`)}<p>O raio cresce com √<i>n</i>: as voltas de fora ficam cada vez mais juntas.</p>`}`, true],
          ["A energia máxima", `<p>É a que tem o círculo do tamanho dos dês, <i>r</i> = <i>R</i>.</p>${linha(`<i>K</i> = ${fracao("<i>q</i>² <i>B</i>² <i>R</i>²", "2<i>m</i>")} = ${fracao(`(${n4(Math.abs(q))} · ${n4(B)} · ${n4(R)})²`, `2 · ${n4(m)}`)} = ${n4(c.maxima)} J = <b>${C.eV(c.maxima)}</b>`)}`, true],
          ["O número de voltas", `${linha(`<i>N</i> = ${fracao("<i>K</i>", "2 |<i>q</i>| <i>V</i>")} = <b>${Unidades.paraCampo(c.voltas, 4)}</b>`)}${desvio ? `<p>Isto vale no passo certo. Com o desvio de agora, foram ${Unidades.paraCampo(c.feitas, 4)} voltas.</p>` : ""}`],
          ...C.cartaoRapido(L.relatividade(alcancada()))
        ]);
      }
    };
  }
  return { montar };
})();

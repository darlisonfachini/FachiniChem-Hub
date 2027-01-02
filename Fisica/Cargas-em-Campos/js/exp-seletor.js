// Experimento 2: placas com E, ímã com B e uma fenda. Só passa quem tem v = E/B.
const ExpSeletor = (() => {
  const L = Lorentz;
  const D = Desenho;
  const C = Comum;
  const { formatar } = Unidades;
  const PARTES = [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1];

  function montar(app, estado) {
    let [saidas, meus, erro, selo, total] = [[], [], "", null, 1];
    const quem = () => Particulas.de(estado().particula);
    const passaV = () => estado().E / estado().B;
    const meioPasso = (e = estado()) => {
      const { q, m } = Particulas.de(e.particula);
      return e.E / e.B * L.periodo(m, q, e.B) / 2;
    };

    function mudou() {
      const { E, B, v, leque, comprimento, vao, fenda } = estado();
      const { q, m } = quem();
      const velocidades = PARTES.map(parte => v * (1 + parte * leque));
      const rapido = L.relatividade(Math.max(velocidades.at(-1), passaV()));
      erro = rapido.recusa ? `${C.RECUSA(rapido.parte)} Diminua E ou aumente B.` : fenda >= vao ? "A fenda tem de ser menor que a distância entre as placas." : "";
      if (erro) return;
      saidas = Aparelhos.seletor({ q, m, E, B, velocidades, comprimento, vao, fenda });
      total = Math.max(...saidas.map(saida => saida.total));
      meus = saidas.map(saida => ({ ...Bolhas.de(saida, 44 * saida.total / total), cor: saida.fim === "passou" ? D.LARANJA : D.CINZA }));
      if (selo && !selos().some(({ id }) => id === selo)) selo = null;
    }
    const caixa = () => {
      const { comprimento, vao } = estado();
      return Camara.caber([[-0.22 * comprimento, -0.75 * vao, 0], [1.45 * comprimento, 0.75 * vao, 0]], [0, 0, 1], 0.04);
    };
    function fixos(limites) {
      const { comprimento, vao, fenda } = estado();
      const funda = Math.min(vao, limites.max[2] - limites.min[2]) * 0.35;
      const faixa = (a, b) => [[...a, -funda], [...b, -funda], [...b, funda], [...a, funda]];
      const [canos, folhas, textos] = [[], [], []];
      const barra = (a, b, cor) => {
        folhas.push({ cantos: faixa(a, b), cor, opacidade: 0.22 });
        canos.push({ a: [...a, 0], b: [...b, 0], raio: 0.022, cor });
      };
      barra([0, -vao / 2], [comprimento, -vao / 2], D.LARANJA);
      barra([0, vao / 2], [comprimento, vao / 2], D.AZUL);
      for (const lado of [-1, 1]) barra([comprimento, lado * fenda / 2], [comprimento, lado * 0.72 * vao], D.SUAVE);
      const longe = app.palco.metros(0.16);
      for (let n = 0; n < 7; n++) {
        textos.push({ p: [comprimento * (n + 0.5) / 7, -vao / 2 - longe, 0], texto: "+", cor: D.LARANJA, tamanho: 15 });
        textos.push({ p: [comprimento * (n + 0.5) / 7, vao / 2 + longe, 0], texto: "−", cor: D.AZUL, tamanho: 15 });
      }
      textos.push({ p: [comprimento + longe * 0.6, 0.62 * vao, 0], texto: "fenda", cor: D.SUAVE, tamanho: 12.5, lado: "left" });
      const [colunas, filas] = [Math.max(3, Math.min(9, Math.round(4 * comprimento / vao))), 4];
      const lugares = [];
      for (let i = 0; i < colunas; i++) for (let j = 0; j < filas; j++) lugares.push([comprimento * (i + 0.5) / colunas, vao * ((j + 0.5) / filas - 0.5), 0]);
      const setas = lugares.filter((_, n) => n % 2).map(p => ({ p: L.soma(p, [0, -app.palco.metros(0.15), 0]), u: [0, 1, 0], tamanho: 0.3, cor: Camara.CAMPO_E, raio: 0.006 }));
      const deCima = app.cima || !app.palco.tem3d;
      if (!deCima) setas.push(...lugares.map(p => ({ p: L.soma(p, [0, 0, -app.palco.metros(0.22)]), u: [0, 0, 1], tamanho: 0.44, cor: Camara.CAMPO_B, raio: 0.006 })));
      textos.push({ p: [comprimento * 0.04, vao * 0.4, 0], texto: "E", cor: D.AZUL, tamanho: 14 });
      return { cena: { canos, folhas, setas }, textos, campo: deCima ? { lugares: lugares.filter((_, n) => n % 2 === 0), sai: true } : null };
    }
    function quadro(t) {
      const [setas, bolas, textos] = [[], [], []];
      const { comprimento } = estado();
      saidas.forEach((saida, n) => {
        const agora = saida.em(t);
        const passou = saida.fim === "passou";
        const cor = passou ? D.LARANJA : D.BRANCO;
        const acabou = t >= saida.total;
        bolas.push({ p: agora.r, raio: acabou && !passou ? 0.04 : 0.05, cor });
        if (acabou || !L.modulo(agora.mov.B) || agora.r[0] > comprimento) return;
        const { eletrica, magnetica } = L.forcas(agora.mov, agora.v);
        const maior = Math.max(L.modulo(eletrica), ...saidas.map(({ v }) => Math.abs(agora.mov.q) * v * estado().B));
        for (const [forca, tinta, nome] of [[eletrica, D.AZUL, "qE"], [magnetica, D.LARANJA, "qvB"]]) {
          const u = L.unitario(forca);
          const tamanho = 0.42 * L.modulo(forca) / maior;
          setas.push({ p: agora.r, u, tamanho, cor: tinta, raio: 0.012 });
          if (n === 3) textos.push({ p: L.soma(agora.r, L.vezes(u, app.palco.metros(tamanho + 0.11))), texto: nome, cor: tinta, tamanho: 13 });
        }
      });
      return { cena: { setas, bolas }, textos, foco: saidas[3].em(t).r };
    }
    const quantas = () => saidas.filter(({ fim }) => fim === "passou").length;
    function selos() {
      const lista = [
        { id: "passa", texto: `Passa v = ${C.vel(passaV())}`, ligado: selo === "passa" },
        { id: "quantas", texto: `${quantas() === 1 ? "Passou 1" : `Passaram ${quantas()}`} de 7`, ligado: selo === "quantas" }
      ];
      if (L.relatividade(saidas.at(-1).v).avisa) lista.push({ id: "rapido", texto: "Mais de 0,1 da luz", ligado: selo === "rapido" });
      return lista;
    }
    function frase() {
      if (selo === "passa") return "Em v = E/B, a força elétrica e a magnética se anulam, e a partícula segue reto. As lentas vão para o lado da força elétrica; as rápidas, para o da magnética.";
      if (selo === "rapido") return C.AVISO_RAPIDO(L.relatividade(saidas.at(-1).v));
      if (selo !== "quantas") return "";
      if (!quantas()) return `Nenhuma das sete velocidades chega perto de E/B = ${C.vel(passaV())}. Mude a velocidade do meio na ficha.`;
      if (quantas() === 1) return "Só uma velocidade do leque atravessa a fenda. As outras deixam um ponto onde batem.";
      return `Passaram também velocidades vizinhas: elas voltam para perto do eixo antes da fenda. O aparelho separa melhor com ${C.metros(meioPasso())} de comprimento, meio passo da cicloide, e uma fenda estreita.`;
    }
    function ficha(id, quadroDaFicha) {
      if (id === "particula") {
        const partes = FichaParticula.montar(quadroDaFicha, () => estado().particula, particula => app.trocar({ particula }));
        return { titulo: () => `Partícula: ${quem().nome}`, serve: partes.serve, atualizar: partes.atualizar };
      }
      const e = estado();
      const por = [
        [C.campo("Campo elétrico, E", "V/m", C.UN.E, [1, 1e7], "de 1 V/m a 10 MV/m", e.E, E => app.trocar({ E })), () => estado().E],
        [C.campoB(e.B, B => app.trocar({ B })), () => estado().B],
        [C.campo("Velocidade do meio do leque", "m/s", C.UN.v, [1, 9e7], "de 1 m/s a 90 000 km/s", e.v, v => app.trocar({ v })), () => estado().v],
        [C.campo("Leque, para cada lado", "%", [["%", 0.01]], [0, 0.9], "de 0 a 90%", e.leque, leque => app.trocar({ leque })), () => estado().leque],
        [C.campo("Comprimento das placas", "m", C.UN.m, [1e-6, 10], "de 1 µm a 10 m", e.comprimento, comprimento => app.trocar({ comprimento })), () => estado().comprimento],
        [C.campo("Distância entre as placas", "m", C.UN.m, [1e-6, 10], "de 1 µm a 10 m", e.vao, vao => app.trocar({ vao })), () => estado().vao],
        [C.campo("Largura da fenda", "m", C.UN.m, [1e-8, 1], "de 0,01 µm a 1 m", e.fenda, fenda => app.trocar({ fenda })), () => estado().fenda]
      ];
      const linha = Ficha.criar("div", "linha");
      linha.append(Ficha.botao("Ajustar o tamanho", () => app.trocar(ajustado())), Ficha.botao("Leque em E/B", () => app.trocar({ v: C.limpo(passaV()) })));
      quadroDaFicha.append(...por.map(([campo]) => campo.caixa), linha);
      return { titulo: () => "Seletor", atualizar() { for (const [campo, ler] of por) campo.atualizar(ler()); } };
    }
    // Meio passo da cicloide de comprimento: é onde as outras velocidades estão mais longe do eixo.
    function ajustado(e = estado()) {
      const meio = Number(Math.max(2e-6, Math.min(10, meioPasso(e))).toPrecision(2));
      return { comprimento: meio, vao: Number((0.3 * meio).toPrecision(2)), fenda: Number((0.03 * meio).toPrecision(2)) };
    }
    return {
      comecaDeCima: true, guardaRastros: false, separar: false, mao: false, segue: true, fichaPrincipal: "aparelho", fichaDaParticula: "particula", aceita: ["eletron", "proton", "alfa", "ion"], eixos: [0, 1],
      mudou, caixa, fixos, quadro, selos, frase, ficha,
      erro: () => erro, percursos: () => (erro ? [] : meus), total: () => total, ritmo: () => total / 4,
      ligarSelo: id => { selo = selo === id ? null : id; },
      numero: () => `<i>v</i> = <i>E</i>/<i>B</i> = ${C.vel(passaV())}`,
      dica: () => "Sete partículas saem juntas, com velocidades diferentes. Azul: força elétrica. Laranja: força magnética.",
      particula: () => estado().particula.tipo,
      escolherParticula(tipo) {
        const particula = FichaParticula.padrao(tipo);
        const novo = { ...estado(), particula, ...(tipo === "eletron" ? { E: 1000, B: 5e-4 } : { E: 1e5, B: 0.5 }) };
        app.trocar({ ...novo, v: novo.E / novo.B, ...ajustado(novo) });
      },
      existe: id => id === "aparelho" || id === "particula",
      alvos: () => [{ id: "particula", p: [-0.22 * estado().comprimento, 0, 0], rotulo: `${quem().nome}: ficha` }, { id: "aparelho", p: [estado().comprimento * 0.5, estado().vao / 2, 0], rotulo: "Placas e ímã: ficha" }],
      descricao: () => "Seletor de velocidades, com placas, ímã e fenda. Enter abre a ficha.",
      lista: () => (erro ? [erro] : [`Passa v = ${C.vel(passaV())}`, ...saidas.map(({ v, fim }) => `${C.vel(v)}: ${{ passou: "passou pela fenda", placa: "bateu na placa", parede: "bateu ao lado da fenda", voltou: "voltou" }[fim]}`)]),
      planilha: () => ["seletor.csv", [["v (m/s)", "resultado", "y no fim (m)"], ...saidas.map(saida => [saida.v, saida.fim, saida.em(saida.total).r[1]])]],
      conta() {
        const { E, B, comprimento } = estado();
        const { q } = quem();
        const { linha, fracao, tabela } = C;
        const n4 = valor => Numeros.formatar(valor, 4);
        return C.cartoes([
          ["As duas forças", `<p>As placas empurram para um lado; o ímã, para o outro.</p>${linha(`<i>F</i><sub>E</sub> = |<i>q</i>| <i>E</i> = ${n4(Math.abs(q))} · ${n4(E)} = <b>${formatar(Math.abs(q) * E, "N", 4)}</b>`)}${linha("<i>F</i><sub>B</sub> = |<i>q</i>| <i>v B</i>, que cresce com a velocidade")}`, true],
          ["Quando elas se anulam", `${linha("|<i>q</i>| <i>E</i> = |<i>q</i>| <i>v B</i>")}${linha(`<i>v</i> = ${fracao("<i>E</i>", "<i>B</i>")} = ${fracao(n4(E), n4(B))} = <b>${C.vel(E / B)}</b>`)}<p>A carga e a massa não aparecem: o seletor escolhe só a velocidade.</p>`, true],
          ["Cada velocidade do leque", `${tabela(["<i>v</i>", "<i>F</i><sub>E</sub>", "<i>F</i><sub>B</sub>", "Resultado"], saidas.map(({ v, fim }) => [C.vel(v), formatar(Math.abs(q) * E, "N", 4), formatar(Math.abs(q) * v * B, "N", 4), { passou: "<b>passou</b>", placa: "bateu na placa", parede: "bateu ao lado da fenda", voltou: "voltou" }[fim]]))}`, true],
          ["Por que o comprimento importa", `<p>Quem não tem a velocidade certa faz uma cicloide em torno da reta. Depois de um passo inteiro, volta ao eixo. No meio do passo está o mais longe que chega:</p>${linha(`meio passo = ${fracao("<i>E</i>", "<i>B</i>")} · ${fracao("<i>T</i>", "2")} = <b>${C.metros(meioPasso())}</b>`)}<p>As placas daqui têm ${C.metros(comprimento)}.</p>`],
          ...C.cartaoRapido(L.relatividade(saidas.at(-1).v))
        ]);
      }
    };
  }
  return { montar };
})();

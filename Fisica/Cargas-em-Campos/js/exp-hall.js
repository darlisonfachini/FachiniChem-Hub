// Experimento 5: o efeito Hall. O desenho está fora de escala, e o tempo é ilustrativo; os números são exatos.
const ExpHall = (() => {
  const L = Lorentz;
  const D = Desenho;
  const C = Comum;
  const { formatar } = Unidades;
  const [MEIO, LADO, GROSSO] = [1.5, 0.65, 0.17]; // meia medida da fita, em unidades do desenho
  const [TOTAL, DEMORA, RAPIDEZ, DESVIO] = [20, 1.7, 0.55, 0.75];
  // Números espalhados, sempre os mesmos.
  const sorteio = (n, k) => Math.abs(Math.sin(12.9898 * (n + 1) + 78.233 * k) * 43758.5453) % 1;
  const PORTADORES = Array.from({ length: 46 }, (_, n) => ({ x: sorteio(n, 1), y: (sorteio(n, 2) - 0.5) * 1.1, z: (sorteio(n, 3) - 0.5) * 0.24 }));

  function montar(app, estado) {
    let [h, selo] = [null, null];
    const mudou = () => { h = Aparelhos.hall(estado()); };
    const acumulo = t => 1 - Math.exp(-t / DEMORA);
    const cor = sinal => (sinal > 0 ? D.LARANJA : D.AZUL);
    const letra = sinal => (sinal > 0 ? "+" : "−");
    const caixa = () => ({ min: [-2.1, -1.15, -0.3], max: [2.5, 1.15, 0.5], normal: [0, 0, 1], respiro: 130, lados: 24 });

    // Entra por uma ponta, desce enquanto a força elétrica não equilibra a magnética, e fica na borda se chega a ela.
    function lugar({ x, y, z }, t) {
      const longe = 2 * MEIO;
      const andou = x * longe + RAPIDEZ * t;
      const nesta = andou % longe;
      const entrou = Math.max(0, t - nesta / RAPIDEZ);
      const desce = DESVIO * (Math.exp(-entrou / DEMORA) - Math.exp(-t / DEMORA));
      return [estado().sinal * (nesta - MEIO), Math.max(-LADO + 0.05, y - desce), z];
    }
    function fixos() {
      const canos = [];
      const [a, b] = [[-MEIO, -LADO, -GROSSO], [MEIO, LADO, GROSSO]];
      const cantos = Palco3D.cantosDe({ min: a, max: b });
      for (let n = 0; n < 8; n++) for (const k of [1, 2, 4]) if (!(n & k)) canos.push({ a: cantos[n], b: cantos[n | k], raio: 0.01, cor: D.SUAVE });
      const face = z => [[-MEIO, -LADO, z], [MEIO, -LADO, z], [MEIO, LADO, z], [-MEIO, LADO, z]];
      const folhas = [{ cantos: face(-GROSSO), cor: "#c9a58f", opacidade: 0.16 }, { cantos: face(GROSSO), cor: "#c9a58f", opacidade: 0.08 }];
      // O voltímetro liga as duas bordas.
      for (const lado of [-1, 1]) [[1, lado * LADO, 0], [1, lado * 1.05, 0], [2.2, lado * 1.05, 0], [2.2, lado * 0.27, 0]].forEach((p, n, todos) => { if (n) canos.push({ a: todos[n - 1], b: p, raio: 0.012, cor: D.SUAVE }); });
      const volta = Array.from({ length: 33 }, (_, n) => [2.2 + 0.27 * Math.cos(2 * Math.PI * n / 32), 0.27 * Math.sin(2 * Math.PI * n / 32), 0]);
      volta.forEach((p, n) => { if (n) canos.push({ a: volta[n - 1], b: p, raio: 0.014, cor: D.BRANCO }); });
      const setas = [{ p: [-2.1, 0, 0], u: [1, 0, 0], tamanho: 0.5, cor: D.BRANCO, raio: 0.016 }, { p: [MEIO + 0.06, 0, 0], u: [1, 0, 0], tamanho: 0.3, cor: D.BRANCO, raio: 0.016 }];
      const deCima = app.cima || !app.palco.tem3d;
      const lugares = [];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) lugares.push([-1.25 + 0.5 * i, -0.42 + 0.42 * j, 0]);
      if (!deCima) setas.push(...lugares.filter((_, n) => n % 2 === 0).map(p => ({ p: L.soma(p, [0, 0, 0.25]), u: [0, 0, 1], tamanho: 0.42, cor: Camara.CAMPO_B, raio: 0.007 })));
      const textos = [{ p: [-1.85, 0.2, 0], texto: "I", cor: D.BRANCO }, { p: [2.2, 0, 0], texto: "V", cor: D.BRANCO, tamanho: 17 }];
      if (!deCima) textos.push({ p: [-1.25, 0.42, 0.82], texto: "B", cor: D.SUAVE });
      return { cena: { canos, folhas, setas }, textos, campo: deCima ? { lugares, sai: true } : null };
    }
    function quadro(t) {
      const { sinal } = estado();
      const parte = acumulo(t);
      const bolas = PORTADORES.map(cada => ({ p: lugar(cada, t), raio: 0.045, cor: cor(sinal) }));
      const p = lugar(PORTADORES[0], t);
      const setas = [{ p, u: [0, -1, 0], tamanho: 0.5, cor: D.LARANJA, raio: 0.02 }, { p, u: [0, 1, 0], tamanho: 0.5 * parte, cor: "#e8f1f7", raio: 0.02 }, { p, u: [sinal, 0, 0], tamanho: 0.42, cor: D.BRANCO, raio: 0.014 }];
      const textos = [{ p: L.soma(p, [0, -0.63, 0]), texto: app.estreito() ? "qvB" : "F magnética", cor: D.LARANJA, tamanho: 13 }, { p: L.soma(p, [sinal * 0.52, 0, 0]), texto: "v", cor: D.BRANCO, tamanho: 13 }];
      if (parte > 0.15) textos.push({ p: L.soma(p, [0, 0.5 * parte + 0.12, 0]), texto: app.estreito() ? "qE" : "F elétrica", cor: "#e8f1f7", tamanho: 13 });
      const quantos = Math.round(12 * parte);
      for (let n = 0; n < quantos; n++) {
        const x = -1.35 + 2.7 * ((n * 5) % 12) / 11;
        textos.push({ p: [x, -LADO - 0.1, 0], texto: letra(sinal), cor: cor(sinal), tamanho: 16 }, { p: [x, LADO + 0.1, 0], texto: letra(-sinal), cor: cor(-sinal), tamanho: 16 });
      }
      textos.push({ p: [1.85, -0.85, 0], texto: formatar(h.lida * parte, "V"), cor: D.LARANJA, tamanho: 15 });
      return { cena: { bolas, setas }, textos, foco: p };
    }
    const nomeDoSinal = () => (estado().sinal > 0 ? "positivos" : "negativos");
    function selos() {
      return [
        { id: "sinal", texto: `Portadores ${nomeDoSinal()}`, ligado: selo === "sinal" },
        { id: "equilibrio", texto: "No equilíbrio, as forças se anulam", ligado: selo === "equilibrio" },
        { id: "deriva", texto: `Deriva: ${velocidade()}`, ligado: selo === "deriva" }
      ];
    }
    const velocidade = () => (h.v < 1 ? `${formatar(h.v, "m", 4)}/s` : C.vel(h.v));
    function frase() {
      if (selo === "sinal") return `A corrente vai para a direita. Os portadores ${nomeDoSinal()} andam para a ${estado().sinal > 0 ? "direita" : "esquerda"}, e B empurra os dois tipos para a mesma borda. Por isso o sinal da tensão diz quem carrega a corrente.`;
      if (selo === "equilibrio") return "As cargas da borda criam um campo elétrico. Ele cresce até a força elétrica igualar a magnética: a partir daí, os portadores passam reto.";
      return selo === "deriva" ? "É a velocidade média dos portadores ao longo da fita. No metal, há tantos elétrons que ela é muito pequena." : "";
    }
    const barra = Ficha.criar("div", "do-exp");
    barra.append(Ficha.botao("Trocar o sinal dos portadores", () => { app.trocar({ sinal: -estado().sinal }); app.lancar(); }));

    function ficha(id, quadroDaFicha) {
      const e = estado();
      const sinal = C.escolha("Portadores", [[-1, "negativos (elétrons)"], [1, "positivos (lacunas)"]], valor => app.trocar({ sinal: Number(valor) }));
      const densidade = [["m⁻³", 1]];
      const por = [
        [sinal, () => estado().sinal],
        [C.campo("Corrente, I", "A", C.UN.A, [1e-9, 1000], "de 1 nA a 1000 A", e.I, I => app.trocar({ I })), () => estado().I],
        [C.campoB(e.B, B => app.trocar({ B })), () => estado().B],
        [C.campo("Portadores por volume, n", "m⁻³", densidade, [1e15, 1e30], "de 10¹⁵ a 10³⁰ m⁻³", e.n, n => app.trocar({ n })), () => estado().n],
        [C.campo("Espessura, t", "m", C.UN.m, [1e-9, 0.1], "de 1 nm a 10 cm", e.espessura, espessura => app.trocar({ espessura })), () => estado().espessura],
        [C.campo("Largura, w", "m", C.UN.m, [1e-6, 1], "de 1 µm a 1 m", e.largura, largura => app.trocar({ largura })), () => estado().largura]
      ];
      quadroDaFicha.append(...por.map(([campo]) => campo.caixa));
      return { titulo: () => "Fita condutora", atualizar() { for (const [campo, ler] of por) campo.atualizar(ler()); } };
    }
    const volts = valor => formatar(valor, "V", 4);
    return {
      comecaDeCima: false, guardaRastros: false, separar: false, mao: false, segue: false, fichaPrincipal: "aparelho", aceita: ["eletron"], eixos: [], nomeLancar: "Ligar a corrente",
      mudou, caixa, fixos, quadro, selos, frase, ficha,
      erro: () => "", percursos: () => [], total: () => TOTAL, ritmo: () => 1, lento: "desenho e movimento fora de escala",
      relogio: t => `V = ${formatar(h.lida * acumulo(t), "V")}`,
      ligarSelo: id => { selo = selo === id ? null : id; },
      barra: () => barra,
      numero: () => `<small>voltímetro:</small> ${volts(h.lida)}`,
      dica: () => "O voltímetro mostra a tensão da borda da frente menos a da borda de trás.",
      particula: () => (estado().sinal < 0 ? "eletron" : ""),
      escolherParticula: () => app.trocar({ sinal: -1 }),
      existe: id => id === "aparelho",
      alvos: () => [{ id: "aparelho", p: [0, LADO, GROSSO], rotulo: "Fita condutora: ficha" }],
      descricao: () => `Fita com corrente em um campo magnético, com portadores ${nomeDoSinal()}. Enter abre a ficha.`,
      lista: () => [`Portadores ${nomeDoSinal()}`, `Tensão de Hall: ${volts(h.lida)}`, `Velocidade de deriva: ${velocidade()}`],
      planilha: () => ["hall.csv", [["B (T)", "V_H (V)"], ...Array.from({ length: 21 }, (_, n) => { const B = estado().B * n / 10; return [B, estado().sinal * Aparelhos.hall({ ...estado(), B }).V]; })]],
      conta() {
        const { I, B, n, espessura, largura } = estado();
        const { linha, fracao } = C;
        const n4 = valor => Numeros.formatar(valor, 4);
        return C.cartoes([
          ["A corrente e a deriva", `${linha("<i>I</i> = <i>n q v</i> · (<i>w t</i>)")}${linha(`<i>v</i> = ${fracao("<i>I</i>", "<i>n q w t</i>")} = ${fracao(n4(I), `${n4(n)} · ${n4(L.CARGA)} · ${n4(largura)} · ${n4(espessura)}`)} = <b>${velocidade()}</b>`)}`, true],
          ["As duas forças se igualam", `<p>A força magnética junta portadores em uma borda, até o campo elétrico deles segurar os próximos:</p>${linha("<i>qE</i> = <i>qvB</i>")}${linha(`<i>E</i> = <i>vB</i> = <b>${formatar(h.campo, "V/m", 4)}</b>`)}${linha("<i>V</i><sub>H</sub> = <i>E w</i>")}`, true],
          ["A tensão de Hall", `${linha(`<i>V</i><sub>H</sub> = ${fracao("<i>I B</i>", "<i>n q t</i>")} = ${fracao(`${n4(I)} · ${n4(B)}`, `${n4(n)} · ${n4(L.CARGA)} · ${n4(espessura)}`)} = <b>${volts(h.V)}</b>`)}<p>A largura some da conta: uma fita mais larga tem deriva menor, e as duas coisas se compensam.</p>`, true],
          ["O sinal", `<p>Os portadores ${nomeDoSinal()} se juntam na borda da frente, que fica ${estado().sinal > 0 ? "positiva" : "negativa"}. O voltímetro mostra <b>${volts(h.lida)}</b>. Com a mesma corrente e o outro sinal, mostraria ${volts(-h.lida)}.</p>`, true]
        ]);
      }
    };
  }
  return { montar };
})();

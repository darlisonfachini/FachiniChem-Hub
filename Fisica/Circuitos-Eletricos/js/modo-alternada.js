// A corrente alternada: corrente que vai e volta no palco, fasores, varredura e ressonância.
const ModoAlternada = (() => {
  const D = Desenho;
  const { criar, botao } = Ficha;
  const { modulo, vezes, polar, escala } = Complexo;
  const POR_VOLTA = 4; // segundos na tela para uma oscilação

  function montar(app) {
    const mostrar = Mostrar.criar(app);
    const fluxo = Correntes.criar();
    let pronto = null;
    let r = null;
    let fios = { x: [], y: [] };
    let varredura = null; // { chave, centro, curva, ressonancias, corte }
    let rlc = null;
    let angulo = 40;
    let maiorI = 0;
    let maiorV = 1;
    let caminhos = [];
    let escolhido = 0;
    let aba = "fasores";
    let eixo = "z";

    function ler() {
      const { letras } = app.desenho;
      pronto = Alternada.preparar(app.desenho, letras);
      r = pronto.erro ? pronto : Alternada.resolver(pronto);
      if (r.erro) return;
      const entre = id => r.porId.get(id)?.i || [0, 0];
      // A corrente nos fios também é um fasor: parte real e parte imaginária, cada uma com a sua conta.
      const parte = k => Eletrica.nosFios(app.desenho, pronto.lida, new Map(pronto.elementos.map(e => [e.id, entre(e.id)[k]])));
      fios = { x: parte(0), y: parte(1) };
      maiorI = Math.max(...[...r.porId.values()].map(m => modulo(m.i)));
      maiorV = Math.max(1e-30, ...r.v.map(modulo));
      caminhos = acharCaminhos();
      if (escolhido >= caminhos.length) escolhido = 0;
      rlc = Alternada.rlcSerie(pronto.elementos);
    }
    // A varredura não depende da frequência do desenho: só é refeita quando o resto muda.
    function varrer() {
      const chave = JSON.stringify([app.desenho.pecas.map(({ frequencia, s, ...peca }) => peca), app.desenho.letras]);
      const f = pronto.frequencia;
      const longe = varredura && (f < varredura.centro / 100 * 0.999 || f > varredura.centro * 100 * 1.001);
      if (varredura?.chave === chave && !longe) return;
      const curva = Alternada.varrer(pronto, f);
      varredura = { chave, centro: f, curva, ressonancias: pronto.infinito ? [] : Alternada.ressonancias(pronto, curva), corte: corteDaEscada() };
    }
    function reconhecer() {
      if (!r.erro) varrer();
    }
    // Só para a escada simples de L em série e C em paralelo.
    function corteDaEscada() {
      if (!pronto.infinito) return null;
      const { rede, achado } = pronto.infinito;
      const celula = rede.elementos.filter(e => achado.celulas[0].includes(e.id));
      const [L, C] = ["L", "C"].map(tipo => celula.find(e => e.tipo === tipo));
      if (celula.length !== 2 || !L || !C || achado.razao.numero !== 1) return null;
      const [p, q] = achado.portas[0];
      const emParalelo = (C.a === p && C.b === q) || (C.a === q && C.b === p);
      return emParalelo ? 1 / (Math.PI * Math.sqrt(L.valor.numero * C.valor.numero)) : null;
    }
    // Caminhos simples do polo + ao polo − da primeira fonte, dos mais curtos para os mais longos.
    function acharCaminhos() {
      const [fonte] = pronto.fontes;
      const usam = pronto.elementos.filter(e => e !== fonte && !["voltimetro", "chave", "amperimetro"].includes(e.tipo) && e.a !== e.b);
      const juntos = Eletrica.conjuntos(pronto.lida.nos);
      for (const e of pronto.elementos) if (e.tipo === "amperimetro") juntos.ligar(e.a, e.b);
      const no = n => juntos.raiz(n);
      const saida = [];
      const seguir = (onde, fila, visitados) => {
        if (saida.length >= 40) return;
        if (onde === no(fonte.b)) {
          saida.push(fila);
          return;
        }
        for (const e of usam) {
          const outro = no(e.a) === onde ? no(e.b) : no(e.b) === onde ? no(e.a) : null;
          if (outro === null || visitados.has(outro)) continue;
          seguir(outro, [...fila, { e, sinal: no(e.a) === onde ? 1 : -1 }], new Set([...visitados, outro]));
        }
      };
      seguir(no(fonte.a), [], new Set([no(fonte.a)]));
      return saida.sort((x, y) => x.length - y.length).slice(0, 12);
    }
    function mudarFrequencia(f, guardar) {
      const texto = String(Number(f.toPrecision(5)));
      app.trocar({ ...app.desenho, pecas: app.desenho.pecas.map(peca => (peca.tipo === "CA" ? { ...peca, frequencia: texto } : peca)) }, { guardar });
    }

    // ---- Gráficos
    const tira = (() => {
      const caixa = criar("div", "tira-filme");
      const linha = criar("div", "controles");
      const abas = { fasores: botao("Fasores", () => trocarAba("fasores")), varredura: botao("Varredura", () => trocarAba("varredura")) };
      const rotulo = criar("label", "", "Caminho:");
      const lista = criar("select");
      lista.addEventListener("change", () => { escolhido = Number(lista.value); atualizar(); });
      rotulo.append(lista);
      const rotuloEixo = criar("label", "", "Mostrar:");
      const qual = criar("select");
      for (const [valor, texto] of [["z", "|Z|, a impedância"], ["i", "|I|, a corrente"]]) qual.add(new Option(texto, valor));
      qual.addEventListener("change", () => { eixo = qual.value; atualizar(); });
      rotuloEixo.append(qual);
      const csv = botao("Baixar CSV", () => Grafico.planilha("varredura.csv", [["f (Hz)", "|Z| (Ω)", "parte resistiva (Ω)", "parte reativa (Ω)", "|I| (A, amplitude)"], ...varredura.curva.map(p => [p.f, p.z, p.re, p.im, p.i])]));
      linha.append(abas.fasores, abas.varredura, rotulo, rotuloEixo, csv);
      const tela = Grafico.criar(330, "");
      tela.canvas.style.marginTop = "10px";
      const nota = criar("p", "frase-tira");
      nota.style.margin = "8px 0 0";
      caixa.append(linha, tela.canvas, nota);
      const trocarAba = qualAba => {
        aba = qualAba;
        app.mostrar();
      };
      let X = null;
      const arrastar = (evento, guardar) => {
        if (aba !== "varredura" || !X || !varredura) return;
        let f = X.Xinverso(evento.clientX - tela.canvas.getBoundingClientRect().left);
        // Perto da ressonância, encaixa nela.
        const alvo = pontosNotaveis().find(ponto => Math.abs(X.X(ponto) - X.X(f)) < 7);
        if (alvo) f = alvo;
        mudarFrequencia(f, guardar);
      };
      tela.canvas.addEventListener("pointerdown", evento => { tela.canvas.setPointerCapture(evento.pointerId); arrastar(evento, false); });
      tela.canvas.addEventListener("pointermove", evento => { if (evento.buttons) arrastar(evento, false); });
      tela.canvas.addEventListener("pointerup", evento => arrastar(evento, true));
      tela.canvas.addEventListener("keydown", evento => {
        const passo = { ArrowLeft: 1 / 1.02, ArrowDown: 1 / 1.02, ArrowRight: 1.02, ArrowUp: 1.02 }[evento.key];
        if (!passo || aba !== "varredura" || !varredura) return;
        evento.preventDefault();
        mudarFrequencia(Math.min(varredura.centro * 100, Math.max(varredura.centro / 100, pronto.frequencia * passo)), true);
      });
      function atualizar() {
        if (!r || r.erro) return;
        const varre = aba === "varredura";
        abas.fasores.setAttribute("aria-pressed", String(!varre));
        abas.varredura.setAttribute("aria-pressed", String(varre));
        rotulo.hidden = varre || caminhos.length < 2;
        rotuloEixo.hidden = !varre || pronto.fontes.length > 1;
        csv.hidden = !varre || !varredura?.curva.length;
        const nomes = caminhos.map(caminho => caminho.map(({ e }) => Pecas.nomeDe(e.peca)).join(" → "));
        if ([...lista.options].map(opcao => opcao.text).join() !== nomes.join()) lista.replaceChildren(...nomes.map((nome, n) => new Option(nome, n)));
        lista.value = escolhido;
        tela.canvas.tabIndex = varre ? 0 : -1;
        tela.canvas.style.cursor = varre ? "ew-resize" : "default";
        tela.canvas.style.touchAction = varre ? "pan-y" : "auto";
        tela.canvas.setAttribute("role", varre ? "slider" : "img");
        if (varre) {
          tela.canvas.setAttribute("aria-valuenow", pronto.frequencia);
          tela.canvas.setAttribute("aria-valuetext", Unidades.formatar(pronto.frequencia, "Hz", 4));
          tela.canvas.setAttribute("aria-label", "Frequência da fonte. As setas mudam.");
          nota.textContent = pronto.fontes.length > 1 ? "Com mais de uma fonte, não há uma impedância só para varrer." : "Arraste no gráfico para mudar a frequência da fonte.";
        } else {
          tela.canvas.removeAttribute("aria-valuenow");
          tela.canvas.removeAttribute("aria-valuetext");
          tela.canvas.setAttribute("aria-label", "Fasores de tensão do caminho escolhido e as ondas que eles desenham");
          const periodo = Unidades.formatar(1 / pronto.frequencia, "s");
          nota.textContent = `${Ciclo.parado() ? `Um instante. Cada volta leva ${periodo}.` : `Câmera lenta: cada volta leva ${POR_VOLTA} s aqui e ${periodo} no circuito.`} As setas claras, uma depois da outra, somam a tensão da fonte (laranja). A corrente I, tracejada, está fora de escala.`;
        }
        pintar();
      }
      const pintar = () => tela.pintar((g, largura, altura) => (aba === "varredura" ? pintarVarredura(g, largura, altura) : pintarFasores(g, largura, altura)));
      function pintarFasores(g, largura, altura) {
        const caminho = caminhos[escolhido];
        if (!caminho) return D.letra(g, "Nenhum caminho fecha a volta com a fonte.", largura / 2, altura / 2);
        const estilos = [{ cor: D.BRANCO, traco: [] }, { cor: "#ffd2bc", traco: [] }, { cor: "#a3a09b", traco: [] }];
        const setas = caminho.map(({ e, sinal }, n) => ({ nome: `V(${Pecas.nomeDe(e.peca)})`, v: escala(r.porId.get(e.id).v, sinal), ...estilos[n % 3] }));
        const [primeiro] = caminho;
        const corrente = escala(r.porId.get(primeiro.e.id).i, primeiro.sinal);
        return Fasores.desenhar(g, largura, altura, { setas, fonte: { nome: `V(${Pecas.nomeDe(pronto.fontes[0].peca)})`, v: r.tensao }, corrente: { v: corrente } }, angulo);
      }
      function pintarVarredura(g, largura, altura) {
        if (!varredura?.curva.length) return D.letra(g, pronto.fontes.length > 1 ? "Sem varredura com mais de uma fonte." : "Calculando…", largura / 2, altura / 2);
        const { curva, centro } = varredura;
        const area = { x: 62, y: 34, w: largura - 84, h: altura - 78 };
        // Um pico sem resistência não tem altura: o eixo para em 6 vezes o valor do meio da lista.
        const lista = curva.map(p => p[eixo]);
        const ordem = [...lista].sort((x, y) => x - y);
        const teto = Math.min(ordem.at(-1), 6 * ordem[Math.floor(ordem.length * 0.6)] || ordem.at(-1));
        const infinita = pronto.infinito && eixo === "z";
        const e = Grafico.eixos(g, area, { de: centro / 100, ate: centro * 100, log: true, nome: "frequência", unidade: "Hz" }, { de: 0, ate: teto * 1.12, nome: eixo === "z" ? "|Z|" : "|I|, amplitude", unidade: eixo === "z" ? "Ω" : "A" });
        X = e;
        const tracar = (valor, estilo, grossa) => Grafico.curva(g, area, curva.map(p => [e.X(p.f), Math.max(area.y - 20, e.Y(valor(p)))]), estilo, grossa);
        if (infinita) tracar(p => Math.max(0, p.re), { cor: D.BRANCO, traco: [6, 5] }, 2);
        tracar(p => p[eixo], { cor: D.LARANJA, traco: [] }, 2.6);
        if (infinita) {
          D.letra(g, "tracejada: parte resistiva", area.x + 10, area.y + 12, { lado: "left", tamanho: 12.5 });
          D.letra(g, "cheia: |Z|", area.x + 10, area.y + 30, { lado: "left", tamanho: 12.5, cor: D.LARANJA });
        }
        for (const f of pontosNotaveis()) {
          if (f < centro / 100 || f > centro * 100) continue;
          D.traco(g, [[e.X(f), area.y - 6], [e.X(f), area.y + area.h]], D.SUAVE, 1.4, [3, 4]);
          const perto = e.X(f) > area.x + area.w - 150;
          D.letra(g, `${varredura.corte ? "corte" : "ressonância"}: ${Unidades.formatar(f, "Hz", 4)}`, e.X(f) + (perto ? -6 : 6), area.y - 14, { lado: perto ? "right" : "left", tamanho: 12.5, cor: D.SUAVE });
        }
        const valor = eixo === "z" ? (r.Z ? modulo(r.Z) : 0) : modulo(r.corrente);
        const [x, y] = [e.X(pronto.frequencia), Math.max(area.y - 4, e.Y(valor))];
        D.traco(g, [[x, area.y], [x, area.y + area.h]], "rgb(255 155 113 / .7)", 1.6);
        D.disco(g, x, y, 6.5, D.LARANJA);
        const lado = x > area.x + area.w * 0.7 ? "right" : "left";
        D.letra(g, `${Unidades.formatar(pronto.frequencia, "Hz", 4)}: ${Unidades.formatar(valor, eixo === "z" ? "Ω" : "A", 4)}`, x + (lado === "left" ? 12 : -12), Math.max(area.y + 14, y - 20), { lado, peso: 600, cor: D.LARANJA });
        return undefined;
      }
      return { caixa, atualizar, pintar };
    })();
    const pontosNotaveis = () => (rlc ? [rlc.f0] : varredura?.corte ? [varredura.corte] : varredura?.ressonancias || []);

    // ---- Palco
    function desenhar(g, dt) {
      if (r.erro) {
        const marcados = new Set(r.ids || []);
        Circuito.desenhar(g, app, peca => (marcados.has(peca.id) ? { cor: D.ERRO, linhas: Mostrar.rotulo(peca, app.desenho.letras) } : { linhas: Mostrar.rotulo(peca, app.desenho.letras) }));
        return false;
      }
      const parado = Ciclo.parado();
      if (!parado) angulo = (angulo + 360 * dt / POR_VOLTA) % 360;
      const giro = polar(1, angulo);
      const valor = fasor => vezes(fasor, giro)[1];
      const cor = no => D.mistura("#77736e", D.LARANJA, (1 + valor(r.v[no]) / maiorV) / 2);
      const { lida } = pronto;
      Circuito.desenhar(g, app, peca => {
        const [a, b] = [cor(lida.noDe(peca.x1, peca.y1)), cor(lida.noDe(peca.x2, peca.y2))];
        if (peca.tipo === "fio") return { cor: a, linhas: [] };
        const m = r.porId.get(peca.id);
        const amplitudes = m ? { v: modulo(m.v), i: modulo(m.i), p: potencia(m) } : null;
        return {
          cor: a, corFim: b, corMeio: peca.id === app.escolhida ? D.LARANJA : D.mistura(a, b, 0.5), linhas: Mostrar.rotulo(peca, app.desenho.letras),
          medida: amplitudes ? mostrar.linhas(peca, amplitudes) : [],
          brilho: peca.tipo === "lampada" ? Correntes.brilho(amplitudes.p) : 0,
          carga: peca.tipo === "C" && modulo(m.v) > 0 ? valor(m.v) / modulo(m.v) : 0
        };
      }, { corDoPonto: (x, y) => cor(lida.noDe(x, y)) });
      const nosFios = fios.x.map((fio, n) => ({ ...fio, i: valor([fio.i, fios.y[n].i]) }));
      fluxo.desenhar(g, app, lida, nosFios, id => valor(r.porId.get(id)?.i || [0, 0]), maiorI, dt);
      if (aba === "fasores" && !parado) tira.pintar();
      return !parado;
    }
    // Potência média, positiva quando a peça gasta.
    const potencia = ({ v, i }) => 0.5 * (v[0] * i[0] + v[1] * i[1]);

    function selos() {
      if (!r || r.erro) return [];
      const alvo = pontosNotaveis().find(f => !varredura?.corte && Math.abs(pronto.frequencia / f - 1) < 0.01);
      return alvo ? [{ id: "ressonancia", texto: "Ressonância", ligado: aba === "varredura", clicar() { aba = aba === "varredura" ? "fasores" : "varredura"; app.mostrar(); } }] : [];
    }
    function numero() {
      if (!r || r.erro) return "";
      if (r.Z) return `Z = ${ContaAlternada.escreverZ(r.Z)}`;
      if (pronto.fontes.length === 1) return "Não passa corrente";
      return `<small>${Pecas.nomeDe(pronto.fontes[0].peca)}, amplitude:</small> ${Unidades.formatar(modulo(r.corrente), "A", 4)}`;
    }
    function leituras(peca) {
      const m = r && !r.erro && r.porId.get(peca.id);
      if (!m) return [];
      const u = (valor, unidade) => `<b>${Unidades.formatar(valor, unidade, 4)}</b>`;
      const v = `Tensão: ${u(modulo(m.v), "V")} de amplitude, ${u(modulo(m.v) / Math.SQRT2, "V")} eficaz`;
      const i = `Corrente: ${u(modulo(m.i), "A")} de amplitude, ${u(modulo(m.i) / Math.SQRT2, "A")} eficaz`;
      if (peca.tipo === "voltimetro" || peca.tipo === "chave") return [v];
      if (peca.tipo === "amperimetro") return [i];
      const p = potencia(m);
      const texto = Math.abs(p) < 1e-9 * modulo(m.v) * modulo(m.i) ? `Potência média: ${u(0, "W")}` : `Potência média${peca.tipo === "CA" ? (p <= 0 ? " que entrega" : " que recebe") : ""}: ${u(Math.abs(p), "W")}`;
      return [v, i, texto];
    }

    return {
      ler, reconhecer, desenhar, selos, numero, leituras,
      erro: () => r?.erro || "",
      dica: () => `Ao lado de cada peça, a amplitude. ${Ciclo.parado() ? "As setas mostram a corrente em um instante." : "Os pontinhos vão e voltam, em câmera lenta."}`,
      barra: () => mostrar.caixa,
      tira: () => (r && !r.erro ? tira : null),
      conta(caixa) {
        if (r.erro) return caixa.append(criar("p", "", r.erro));
        return ContaAlternada.montar(caixa, pronto, r, { rlc, ressonancias: varredura?.ressonancias || [], corte: varredura?.corte });
      },
      preparar({ desenho }) {
        varredura = null;
        escolhido = 0;
        aba = desenho.pecas.some(peca => peca.tipo === "semFim") ? "varredura" : "fasores";
      }
    };
  }
  return { montar };
})();

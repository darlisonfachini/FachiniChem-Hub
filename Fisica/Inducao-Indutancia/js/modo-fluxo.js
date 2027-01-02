// Experimento 4: a pessoa escreve Φ(t), ou o desenha em papel quadriculado, e a página mostra a tensão.
const ModoFluxo = (() => {
  const D = Desenho;
  const { u, campo, interruptor, limita, entre, limpo, fracao, linha } = Comum;
  const { criar } = Ficha;
  const { abs, max, min, round, sign } = Math;
  const inicial = () => ({ jeito: "escrever", texto: "0,02 sen(100 t) e^(-10 t)", N: 50, fim: 0.2, t: 0.01, teto: 0.02, nos: [0, 0.4, 0.8, 0.8, 0.8, 0.3, -0.2, -0.6, -0.6, 0, 0] });
  const serve = e => ["escrever", "desenhar"].includes(e.jeito) && typeof e.texto === "string" && e.texto.length <= 300 && Number.isInteger(e.N) && entre(e.N, 1, 1e5) && entre(e.fim, 1e-9, 1e4)
    && entre(e.t, 0, e.fim) && entre(e.teto, 1e-9, 1e3) && Array.isArray(e.nos) && e.nos.length === 11 && e.nos.every(valor => entre(valor, -1, 1));

  function montar(app, ler) {
    let selo = null;
    let marca = "";
    let feito = { erro: "" }; // { erro, no, dele, confere, fluxo, varia, pontos, ... }
    let areas = null;
    const escrevendo = () => ler().jeito === "escrever";

    function mudou() {
      const { jeito, texto, N, fim, teto, nos } = ler();
      const nova = JSON.stringify([jeito, texto, N, fim, teto, nos]);
      if (nova !== marca) {
        marca = nova;
        feito = estudo();
      }
      if (selo && !quais().includes(selo)) selo = null;
    }
    function estudo() {
      const { texto, N, fim, teto, nos } = ler();
      if (!escrevendo()) {
        const papel = Curva.desenhado(nos.map(valor => valor * teto), fim);
        return { erro: "", papel, ...papel, ...Curva.estudar({ ...papel, N, fim }), saltos: [], cansa: false };
      }
      let no;
      try {
        no = Expressao.ler(texto);
      } catch (erro) {
        return { erro: erro.message };
      }
      const dele = Expressao.derivada(no);
      const confere = Expressao.confere(no, dele, 0, fim);
      const fluxo = t => Expressao.valor(no, t);
      // Se a derivada escrita não passar na conferência, vale a diferença central, e só o gráfico aparece.
      const h = fim * 1e-6;
      const varia = confere ? t => Expressao.valor(dele, t) : t => (fluxo(t + h) - fluxo(t - h)) / (2 * h);
      const tudo = Curva.estudar({ fluxo, varia, N, fim });
      if (tudo.semValor.length > 0.98 * tudo.pontos.length) return { erro: "Esta expressão não tem valor em nenhum instante deste intervalo." };
      if (tudo.pontos.some(({ fi, eps }) => abs(fi) > 1e30 || abs(eps) > 1e30)) return { erro: "O fluxo fica grande demais neste intervalo. Diminua o tempo final." };
      if (tudo.cansa) return { erro: "Este fluxo oscila depressa demais para este intervalo. Diminua o tempo final." };
      return { erro: "", no, dele, confere, fluxo, varia, ...tudo };
    }
    // O fluxo e a tensão no instante escolhido. eps null: não existe ali.
    function agora() {
      const { t, N } = ler();
      const fi = feito.fluxo(t);
      const d = feito.varia(t);
      const noSalto = feito.saltos.some(lugar => abs(lugar - t) < 1e-6 * ler().fim) || (feito.papel && feito.papel.quina(t) !== null);
      const existe = Number.isFinite(fi) && Number.isFinite(d) && !noSalto;
      return { t, fi: Number.isFinite(fi) ? fi : null, varia: existe ? d : null, eps: existe ? (d ? -N * d : 0) : null };
    }

    // ---- Desenho
    function desenhar(g, w, h) {
      const estreito = app.estreito();
      const { fim, t, teto } = ler();
      const alto = estreito ? 74 : 92;
      cabecalho(g, w);
      const [x, larg] = [estreito ? 54 : 74, w - (estreito ? 70 : 104)];
      const pe = estreito ? 98 : 82; // lugar dos números do eixo e da frase
      const cada = (h - alto - pe - 34) / 2;
      const deCima = { x, y: alto + 12, w: larg, h: cada };
      const deBaixo = { x, y: alto + 46 + cada, w: larg, h: cada - 16 };
      const comSalto = feito.saltos.length > 0 || feito.semValor.length > 0;
      const folga = ([a, b]) => (a === b ? [-1, 1] : [a - 0.06 * (b - a), b + 0.06 * (b - a)]);
      const [f0, f1] = escrevendo() ? folga(Curva.faixa(feito.pontos.map(({ fi }) => fi), comSalto)) : [-teto, teto];
      const [e0, e1] = folga(Curva.faixa(feito.pontos.map(({ eps }) => eps), comSalto || feito.pontos.some(({ eps }) => eps === null)));
      const eixoX = { de: 0, ate: fim, nome: "t", unidade: "s" };
      const cima = Grafico.eixos(g, deCima, eixoX, { de: f0, ate: f1, nome: "Φ por volta", unidade: "Wb" }, { semNumerosX: true });
      const baixo = Grafico.eixos(g, deBaixo, eixoX, { de: e0, ate: e1, nome: "ε", unidade: "V" });
      const lugar = JSON.stringify([w, h, estreito, fim, f0, f1, ler().jeito]);
      if (areas?.lugar !== lugar) setTimeout(app.mostrarAlvos);
      areas = { cima, baixo, deCima, deBaixo, lugar };
      const { fi, eps, varia } = agora();
      if (!escrevendo()) papelQuadriculado(g, cima, deCima);
      if (selo === "area") pintarArea(g, baixo, deBaixo);
      partes("fi").forEach(pedaco => Grafico.curva(g, deCima, pedaco.map(p => [cima.X(p.t), limita(cima.Y(p.fi), -1e4, 1e4)]), { cor: D.BRANCO, traco: [] }));
      degraus().forEach(pedaco => Grafico.curva(g, deBaixo, pedaco.map(p => [baixo.X(p.t), limita(baixo.Y(p.eps), -1e4, 1e4)]), { cor: D.LARANJA, traco: [] }, 2.4));
      // O cursor: o mesmo instante nos dois, com a reta que toca a curva.
      const X = cima.X(t);
      D.traco(g, [[X, deCima.y], [X, deBaixo.y + deBaixo.h]], D.BRANCO, 1.3, [5, 4]);
      D.letra(g, `t = ${u(t, "s", 3)}`, limita(X, x + 34, x + larg - 34), deCima.y + cada + 13, { tamanho: 13, cor: D.SUAVE });
      if (fi !== null && varia !== null) {
        const meia = 0.09 * fim;
        Grafico.curva(g, deCima, [-meia, meia].map(dt => [cima.X(t + dt), cima.Y(fi + varia * dt)]), { cor: "#ffd2bc", traco: [] }, 1.6);
      }
      if (fi !== null) D.disco(g, X, limita(cima.Y(fi), deCima.y, deCima.y + deCima.h), 5, D.BRANCO);
      if (eps !== null) D.disco(g, X, limita(baixo.Y(eps), deBaixo.y, deBaixo.y + deBaixo.h), 5, D.LARANJA);
      for (const lugar of feito.saltos.slice(0, 40)) D.traco(g, [[cima.X(lugar), deBaixo.y], [cima.X(lugar), deBaixo.y + deBaixo.h]], D.ERRO, 1.2, [3, 4]);
      return false;
    }
    // A fórmula e a derivada, ou o que é o papel.
    function cabecalho(g, w) {
      const estreito = app.estreito();
      const cabe = (texto, x, y, cor, tamanho) => {
        g.font = `500 ${tamanho}px "IBM Plex Sans", sans-serif`;
        const largura = g.measureText(texto).width;
        const menor = max(11, min(tamanho, tamanho * (w - x - 14) / largura));
        g.font = `500 ${menor}px "IBM Plex Sans", sans-serif`;
        let dito = texto;
        while (dito.length > 8 && g.measureText(dito).width > w - x - 12) dito = `${dito.slice(0, -4).trimEnd()}…`;
        D.letra(g, dito, x, y, { cor, tamanho: menor, lado: "left" });
      };
      const [t1, t2] = estreito ? [14, 13] : [18, 15.5];
      if (!escrevendo()) {
        cabe("Arraste os pontos e desenhe o fluxo", 16, 24, D.BRANCO, t1);
        cabe("Trecho reto no fluxo, degrau na tensão", 16, estreito ? 48 : 54, D.SUAVE, t2);
        return;
      }
      cabe(`Φ = ${Expressao.escrever(feito.no)}`, 16, 24, D.BRANCO, t1);
      cabe(feito.confere ? `dΦ/dt = ${Expressao.escrever(feito.dele)}` : "A derivada escrita não passou na conferência: fica só o gráfico.", 16, estreito ? 48 : 54, D.SUAVE, t2);
    }
    // As curvas se partem onde não há valor e nos saltos.
    function partes(qual) {
      const saida = [[]];
      const cortes = [...feito.saltos, ...(qual === "eps" ? feito.quinas : [])].sort((a, b) => a - b);
      let proximo = 0;
      for (const ponto of feito.pontos) {
        while (cortes[proximo] < ponto.t) {
          proximo++;
          saida.push([]);
        }
        if (ponto[qual] === null) saida.push([]);
        else saida.at(-1).push(ponto);
      }
      return saida.filter(pedaco => pedaco.length > 1);
    }
    // No papel, cada trecho reto dá uma tensão constante.
    function degraus() {
      if (escrevendo()) return partes("eps");
      const { nos, fim, N } = ler();
      const { cada, varia } = feito.papel;
      return nos.slice(1).map((_, n) => {
        const eps = -N * varia((n + 0.5) * cada) || 0;
        return [{ t: n * cada, eps }, { t: min(fim, (n + 1) * cada), eps }];
      });
    }
    function papelQuadriculado(g, { X, Y }, area) {
      const { nos, fim, teto } = ler();
      for (let n = 0; n <= 10; n++) D.traco(g, [[X(n * fim / 10), area.y], [X(n * fim / 10), area.y + area.h]], "rgb(241 240 238 / .16)", 1);
      for (let n = -5; n <= 5; n++) D.traco(g, [[area.x, Y(n * teto / 5)], [area.x + area.w, Y(n * teto / 5)]], "rgb(241 240 238 / .16)", 1);
      nos.forEach((valor, n) => D.anel(g, X(n * fim / 10), Y(valor * teto), app.sobre === `no${n}` ? 9 : 7, D.LARANJA, 2.4, D.FUNDO));
    }
    function pintarArea(g, { X, Y }, area) {
      const { t } = ler();
      g.save();
      g.beginPath();
      g.rect(area.x, area.y, area.w, area.h);
      g.clip();
      g.fillStyle = "rgb(255 155 113 / .3)";
      for (const pedaco of degraus()) {
        const dentro = pedaco.filter(p => p.t <= t);
        if (!dentro.length) continue;
        if (!escrevendo() && pedaco[1].t > t) dentro.push({ t, eps: pedaco[0].eps });
        g.beginPath();
        g.moveTo(X(dentro[0].t), Y(0));
        for (const p of dentro) g.lineTo(X(p.t), limita(Y(p.eps), -1e4, 1e4));
        g.lineTo(X(dentro.at(-1).t), Y(0));
        g.fill();
      }
      g.restore();
    }

    // ---- Mouse e teclado
    const porTempo = (t, guardar = false) => app.trocar({ t: limita(Comum.emPassos(t, ler().fim), 0, ler().fim) }, { guardar });
    function porNo(n, valor, guardar = false) {
      const nos = [...ler().nos];
      nos[n] = limpo(limita(round(valor * 20) / 20, -1, 1)) || 0;
      app.trocar({ nos }, { guardar });
    }
    function sob(x, y, folga) {
      if (!areas || feito.erro) return null;
      const { cima, deCima, deBaixo } = areas;
      const { nos, teto, fim } = ler();
      if (!escrevendo()) {
        const n = nos.findIndex((valor, k) => Math.hypot(x - cima.X(k * fim / 10), y - cima.Y(valor * teto)) < 13 + folga);
        if (n >= 0) return { id: `no${n}`, cursor: "ns-resize", clicar() {}, mover: (_x, py) => porNo(n, 1 - 2 * (py - deCima.y) / deCima.h), soltar() {} };
      }
      const dentro = x > deCima.x - 12 && x < deCima.x + deCima.w + 12 && y > deCima.y && y < deBaixo.y + deBaixo.h;
      return dentro ? { id: "cursor", cursor: "ew-resize", clicar: () => porTempo(cima.Xinverso(x), true), mover: px => porTempo(cima.Xinverso(px)), soltar() {} } : null;
    }
    function alvos() {
      if (!areas || feito.erro) return [];
      const { cima, deCima, deBaixo } = areas;
      const { nos, teto, fim, t } = ler();
      const lista = [{ id: "cursor", x: cima.X(t), y: (deCima.y + deCima.h + deBaixo.y) / 2, rotulo: `Instante ${u(t, "s", 3)}. As setas para os lados o movem.`, abrir() {}, setas: dx => dx && porTempo(ler().t + dx * ler().fim / 100, true) }];
      if (!escrevendo()) nos.forEach((valor, n) => lista.push({ id: `no${n}`, x: cima.X(n * fim / 10), y: cima.Y(valor * teto), rotulo: `Fluxo de ${u(valor * teto, "Wb", 3)} em ${u(n * fim / 10, "s", 3)}. As setas para cima e para baixo mudam.`, abrir() {}, setas: (_dx, dy) => dy && porNo(n, ler().nos[n] - dy * 0.05, true) }));
      return lista;
    }

    // ---- Os campos, embaixo do palco
    const tira = criar("div", "campos-fluxo");
    const troca = interruptor([["escrever", "Escrever"], ["desenhar", "Desenhar"]], jeito => app.trocar({ jeito }), "Como dar o fluxo");
    const caixaTexto = criar("div", "formula-digitada");
    const rotulo = criar("label", "", "Φ(t), em webers");
    const entrada = criar("input");
    Object.assign(entrada, { id: "fluxo-escrito", autocomplete: "off", spellcheck: false, maxLength: 300 });
    rotulo.htmlFor = entrada.id;
    const aviso = criar("p", "aviso");
    aviso.id = "aviso-do-fluxo";
    aviso.setAttribute("role", "status");
    entrada.setAttribute("aria-describedby", aviso.id);
    caixaTexto.append(rotulo, entrada, aviso);
    entrada.addEventListener("input", () => {
      app.trocar({ texto: entrada.value }, { guardar: false });
      if (!feito.erro) app.guardar();
    });
    const TEMPO = [["µs", 1e-6], ["ms", 1e-3], ["s", 1]];
    const cN = campo("Voltas", [["", 1]], [1, 1e5], "inteiro de 1 a 100 000", inicial().N, N => app.trocar({ N: round(N) }));
    const cFim = campo("Até o tempo", TEMPO, [1e-9, 1e4], "de 0,001 µs a 10 000 s", inicial().fim, fim => app.trocar({ fim, t: min(ler().t, fim) }));
    const cT = campo("Instante", TEMPO, [0, 1e4], "de 0 ao tempo final", inicial().t, t => app.trocar({ t: min(t, ler().fim) }));
    const cTeto = campo("Altura do papel", [["µWb", 1e-6], ["mWb", 1e-3], ["Wb", 1]], [1e-9, 1e3], "de 0,001 µWb a 1000 Wb", inicial().teto, teto => app.trocar({ teto }));
    tira.append(caixaTexto, cTeto.caixa, cN.caixa, cFim.caixa, cT.caixa);
    function atualizar() {
      const { texto, N, fim, t, teto } = ler();
      caixaTexto.hidden = !escrevendo();
      cTeto.caixa.hidden = escrevendo();
      if (entrada.value !== texto && document.activeElement !== entrada) entrada.value = texto;
      const ruim = escrevendo() && Boolean(feito.erro);
      entrada.setAttribute("aria-invalid", String(ruim));
      aviso.classList.toggle("ruim", ruim);
      aviso.textContent = ruim ? feito.erro : "Use t, π, e, sen, cos, tan, exp, ln, raiz e abs.";
      for (const [cada, valor] of [[cN, N], [cFim, fim], [cT, t], [cTeto, teto]]) cada.atualizar(valor);
    }

    // ---- O que a página diz
    const quais = () => (feito.erro ? [] : [feito.saltos.length && "salto", "inclina", !feito.semValor.length && "pico", "area", !escrevendo() && "degrau"].filter(Boolean));
    const maior = () => feito.pontos.reduce((melhor, p) => (p.eps !== null && abs(p.eps) > abs(melhor.eps) ? p : melhor), { t: 0, eps: 0 });
    const NOMES = {
      salto: () => "Salto: a tensão não é definida", inclina: () => "A tensão é a inclinação do fluxo", pico: () => (feito.saltos.length ? "Onde a tensão é maior" : `Maior tensão: ${u(abs(maior().eps), "V", 3)}`),
      area: () => "Área de ε = variação do fluxo", degrau: () => "Trecho reto, degrau na tensão"
    };
    const frases = {
      salto: () => `Em t = ${u(feito.saltos[0], "s", 3)}, o fluxo salta. Um salto pediria tensão infinita: na natureza, não acontece.`,
      inclina: () => app.estreito() ? "Quanto mais inclinada a reta clara, maior a tensão." : "A reta clara toca a curva no instante escolhido. Quanto mais inclinada, maior a tensão. No alto da curva, a tensão é zero.",
      pico: () => (feito.saltos.length ? "Perto do salto, a tensão cresce sem limite." : `Está em t = ${u(maior().t, "s", 3)}, onde o fluxo muda mais depressa.`),
      area() {
        if (feito.saltos.length || feito.semValor.length) return "Com um salto no caminho, a área não diz a variação do fluxo.";
        return `Do começo ao instante, a área é ${u(-ler().N * (feito.fluxo(ler().t) - feito.fluxo(0)) || 0, "V·s", 3)}: menos N vezes a variação do fluxo.`;
      },
      degrau: () => "Em cada trecho reto, a tensão fica constante. Na quina, ela troca de valor."
    };
    function semTensao() {
      const { nos, N } = ler();
      const n = feito.papel?.quina(ler().t) ?? null;
      if (n === null) return "Neste instante, a tensão não é definida.";
      const lado = k => u(-N * (nos[k + 1] - nos[k]) * ler().teto / feito.papel.cada || 0, "V", 3);
      return `Na quina, a tensão passa de ${lado(n - 1)} para ${lado(n)}.`;
    }
    function cartoes() {
      const { N } = ler();
      const { t, fi, varia, eps } = agora();
      const escrita = Ficha.criar("i");
      const seguro = no => {
        escrita.textContent = Expressao.escrever(no);
        return escrita.innerHTML;
      };
      if (eps === null) return [["No instante escolhido", `<p>${fi === null ? "O fluxo não tem valor neste instante." : `Φ = ${u(fi, "Wb")}.`} ${semTensao()}</p>`, true]];
      const { nos, teto } = ler();
      const k = feito.papel?.trecho(t);
      return [
        ["O fluxo", `${escrevendo() ? linha(`Φ(<i>t</i>) = ${seguro(feito.no)}`) : "<p>O fluxo vem do papel, por trechos retos.</p>"}<p>Em <i>t</i> = ${u(t, "s")}: Φ = <b>${u(fi, "Wb")}</b> por volta.</p>`, true],
        ["A variação", escrevendo()
          ? `${feito.confere ? `<p>Derivando termo a termo:</p>${linha(`${fracao("dΦ", "d<i>t</i>")} = ${seguro(feito.dele)}`)}` : "<p>A derivada escrita não passou na conferência. O valor abaixo vem da diferença entre dois instantes vizinhos.</p>"}<p>No instante escolhido: <b>${u(varia, "Wb/s")}</b>.</p>`
          : linha(`${fracao("ΔΦ", "Δ<i>t</i>")} = ${fracao(`${u(nos[k + 1] * teto, "Wb")} − (${u(nos[k] * teto, "Wb")})`, u(feito.papel.cada, "s"))} = <b>${u(varia, "Wb/s")}</b>`), true],
        ["A lei de Faraday", linha(`ε = −<i>N</i> ${fracao("dΦ", "d<i>t</i>")} = −${Unidades.paraCampo(N)} · (${u(varia, "Wb/s")}) = <b>${u(eps, "V")}</b>`), true],
        ["O sentido, pela lei de Lenz", Lenz.cartao(fi, varia, 1e-9 * abs(maior().eps) / N)]
      ];
    }
    return {
      mudou, desenhar, sob, alvos, semDesenhoNoErro: true,
      erro: () => feito.erro,
      barra() {
        troca.atualizar(ler().jeito);
        return troca.caixa;
      },
      tira: () => ({ caixa: tira, atualizar }),
      caixas: () => Experimentos.caixas(app, {}, () => {}),
      existe: () => false,
      ficha: () => ({ titulo: () => "", atualizar() {} }),
      selos: () => quais().map(id => ({ id, texto: NOMES[id](), ligado: selo === id, clicar() { selo = selo === id ? null : id; } })),
      numero: () => (agora().eps === null ? "ε não é definida aqui" : `ε = ${u(agora().eps, "V", 3)}`),
      frase: () => (selo ? frases[selo]() : ""),
      dica() {
        const { fi, varia, eps } = agora();
        if (eps === null) return semTensao();
        if (feito.semValor.length) return `Sem valor em parte do intervalo, a partir de t = ${u(feito.semValor[0], "s", 3)}.`;
        return abs(varia) * ler().fim <= 1e-9 * (abs(fi) || 1) ? Lenz.frase(fi, 0) : `O fluxo ${sign(varia) > 0 ? "sobe" : "desce"}: a tensão é ${varia > 0 ? "negativa" : "positiva"}.`;
      },
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => "Dois gráficos no mesmo tempo: o fluxo por volta em cima e a tensão embaixo.",
      lista: () => (feito.erro ? [feito.erro] : [`Instante: ${u(ler().t, "s", 3)}`, `Fluxo: ${agora().fi === null ? "sem valor" : u(agora().fi, "Wb", 3)}`, `Tensão: ${agora().eps === null ? "não definida" : u(agora().eps, "V", 3)}`]),
      planilha: () => ["fluxo-escrito.csv", [["t (s)", "fluxo por volta (Wb)", "tensão (V)"], ...feito.pontos.map(({ t, fi, eps }) => [limpo(t), fi ?? "", eps ?? ""])]],
      exemplo(caso) { selo = caso.selo ?? null; }
    };
  }
  return { inicial, serve, montar };
})();

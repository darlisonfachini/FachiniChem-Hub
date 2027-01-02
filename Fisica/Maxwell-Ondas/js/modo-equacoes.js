// Modo 1: as quatro equações. Quatro janelas em um canvas só; por cima, em HTML, os símbolos que se tocam.
const ModoEquacoes = (() => {
  const { u, n4, campo, limita, entre, limpo, fracao, linha } = Comum;
  const { criar, botao } = Ficha;
  const { EPS0, MU0 } = Calculo;
  const { hypot, abs, sign, PI } = Math;
  const QUAIS = ["gauss", "ima", "faraday", "ampere"];
  const inicial = () => ({
    forma: "integral", voz: false, setas: true, aberta: "", Q: 1e-9, carga: [0, 0], rho: 1e-6, partes: 2, casca: [0.42, 0.1],
    R: 0.1, dBdt: 2, r: 0.05, I: 2, placa: 0.05, rB: 0.025, onde: "placas", pontos: { gauss: [0.45, 0.35], ima: [1.3, 0], faraday: [0.5, 0.3], ampere: [0.5, 0.3] }
  });
  const par = (p, ate) => Array.isArray(p) && p.length === 2 && p.every(valor => entre(valor, -ate, ate));
  const serve = e => ["integral", "diferencial"].includes(e.forma) && typeof e.voz === "boolean" && typeof e.setas === "boolean" && ["", ...QUAIS].includes(e.aberta) && entre(e.Q, -1e-6, 1e-6) && par(e.carga, 3) && entre(e.rho, -1, 1) &&
    [1, 2, 4, 8].includes(e.partes) && par(e.casca, 1.2) && entre(e.R, 1e-3, 10) && entre(e.dBdt, -1e4, 1e4) && entre(e.r, 0, 25) && entre(e.I, -1e4, 1e4) && entre(e.placa, 1e-3, 10) && entre(e.rB, 0, 25) && ["fio", "placas"].includes(e.onde) && QUAIS.every(id => par(e.pontos?.[id], 3));

  function montar(app, ler) {
    let selo = null;
    let fixo = { janela: "gauss", id: "dA" }; // o símbolo que fica aceso
    let passa = null; // o que está sob o mouse ou no foco, no HTML
    let daCena = null; // o que está sob o mouse, no canvas
    let lugares = {};
    let marca = "";
    let sobJanela = "";
    const acumulado = Object.fromEntries(QUAIS.map(id => [id, 1]));
    let tempo = 0;
    let fase = 0;
    let angulos = { faraday: 0.4, ampere: 0.4 };
    let aberto = 1; // os pedaços do ímã que se afastam
    const porCima = [];
    const caixas = {}; // o HTML de cada janela
    const folha = criar("div", "janelas");
    folha.hidden = true;
    app.palco.append(folha);
    app.palco.addEventListener("pointermove", evento => {
      const { left, top } = app.palco.getBoundingClientRect();
      sobJanela = QUAIS.find(id => dentroDe(retangulo(id), evento.clientX - left, evento.clientY - top)) || "";
    });
    const agoraAceso = () => passa || daCena || fixo;
    const acesoEm = janela => id => {
      const qual = agoraAceso();
      return qual?.janela === janela && qual.id === id;
    };

    // ---- O lugar de cada janela
    function retangulo(id) {
      const [w, h] = [app.largura, app.altura];
      if (ler().aberta) return ler().aberta === id ? { x: 0, y: 0, w, h } : null;
      const n = QUAIS.indexOf(id);
      return app.estreito() ? { x: 0, y: n * h / 4, w, h: h / 4 } : { x: (n % 2) * w / 2, y: Math.floor(n / 2) * h / 2, w: w / 2, h: h / 2 };
    }
    const dentroDe = (r, x, y) => r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    function caixaDaCena(id) {
      const { x, y, w, h } = retangulo(id);
      if (ler().aberta) return app.estreito() ? { x: x + 6, y: y + 170, w: w - 12, h: h - 230 } : { x: x + 30, y: y + 96, w: w - 60, h: h - (ler().forma === "integral" ? 140 : 180) };
      if (app.estreito()) return { x: x + 6, y: y + 92, w: w - 12, h: h - 134 };
      if (ler().forma === "diferencial") return { x: x + 16, y: y + 100, w: w - 32, h: h - 142 };
      return { gauss: { x: x + w * 0.36, y: y + 24, w: w * 0.62, h: h - 48 }, ima: { x: x + w * 0.24, y: y + 64, w: w * 0.75, h: h - 100 }, faraday: { x: x + w * 0.06, y: y + 66, w: w * 0.88, h: h - 88 }, ampere: { x: x + w * 0.04, y: y + 92, w: w * 0.92, h: h - 126 } }[id];
    }

    // ---- O HTML: nome, equação, frase e medida
    function simbolo(janela, id, html) {
      const b = criar("button", "simbolo");
      b.type = "button";
      b.innerHTML = html;
      b.dataset.simbolo = id;
      b.setAttribute("aria-label", EQUACOES[janela].frases[ler().forma][id].replace("Φ_B", "fi de B").replace("Φ_E", "fi de E"));
      const este = { janela, id };
      b.addEventListener("pointerenter", evento => { if (evento.pointerType !== "touch") acender(este); });
      b.addEventListener("pointerleave", () => acender(null));
      b.addEventListener("focus", () => { if (b.matches(":focus-visible")) acender(este); });
      b.addEventListener("blur", () => acender(null));
      b.addEventListener("click", () => {
        fixo = fixo?.janela === janela && fixo.id === id ? null : este;
        if (!fixo) passa = null;
        selo = null;
        app.mostrar();
      });
      return b;
    }
    function acender(qual) {
      passa = qual;
      mostrarHtml();
      for (const id of QUAIS) acumulado[id] = 1;
      app.pedir();
    }
    function equacao(janela) {
      const { forma, voz } = ler();
      const { [forma]: pedacos, leitura, voz: vozes } = EQUACOES[janela];
      if (voz) return criar("p", "em-voz", vozes[forma]);
      const caixa = criar("div", "equacao");
      caixa.setAttribute("role", "group");
      caixa.setAttribute("aria-label", leitura[forma]);
      const fazer = pedaco => {
        if (typeof pedaco === "string") return criar("span", "sinal", pedaco);
        if (Array.isArray(pedaco)) return simbolo(janela, pedaco[1], pedaco[0]);
        const conta = criar("span", "fracao");
        for (const parte of [pedaco.cima, pedaco.baixo]) {
          const andar = criar("span");
          andar.append(...parte.map(fazer));
          conta.append(andar);
        }
        return conta;
      };
      caixa.append(...pedacos.map(fazer));
      return caixa;
    }
    function construir() {
      folha.replaceChildren();
      for (const id of QUAIS) {
        const { aberta } = ler();
        if (aberta && aberta !== id) continue;
        const janela = criar("section", `janela j-${id}`);
        janela.setAttribute("aria-label", EQUACOES[id].nome);
        const nome = botao(EQUACOES[id].nome, () => abrirJanela(aberta ? "" : id), "nome-janela");
        nome.title = aberta ? "Voltar às quatro" : "Abrir esta janela";
        const dito = criar("p", "dito");
        dito.setAttribute("aria-live", "polite");
        const medida = criar("p", "medida");
        janela.append(nome, equacao(id), dito, medida);
        folha.append(janela);
        caixas[id] = { janela, dito, medida };
      }
    }
    function mostrarHtml() {
      const { aberta, forma, voz } = ler();
      const nova = `${aberta}|${forma}|${voz}`;
      if (nova !== marca) {
        marca = nova;
        passa = null;
        construir();
      }
      folha.classList.toggle("uma-coluna", app.estreito());
      folha.classList.toggle("so-uma", Boolean(aberta));
      folha.classList.toggle("diferencial", forma === "diferencial");
      const qual = agoraAceso();
      for (const id of QUAIS) {
        if (aberta && aberta !== id) continue;
        const { janela, dito, medida } = caixas[id];
        for (const b of janela.querySelectorAll(".simbolo")) b.classList.toggle("aceso", qual?.janela === id && qual.id === b.dataset.simbolo);
        const frase = qual?.janela === id ? EQUACOES[id].frases[forma][qual.id] : selo && SELOS[selo]?.janela === id ? SELOS[selo].frase : "";
        if (dito.textContent !== frase) dito.innerHTML = escrita(frase);
        janela.classList.toggle("com-dito", Boolean(frase));
        const texto = medidas(id);
        if (medida.textContent !== texto) medida.textContent = texto;
      }
    }
    // Só recebe as frases deste programa.
    const escrita = texto => (texto || "").replace("Φ_B", "Φ<sub>B</sub>").replace("Φ_E", "Φ<sub>E</sub>");
    function abrirJanela(id) {
      app.trocar({ aberta: id });
      if (!id) fixo = null;
      else if (fixo?.janela !== id) fixo = null;
      app.mostrar();
    }

    // ---- As contas de cada janela
    // B sobe e desce em rampas: a taxa é sempre a mesma, só troca de sinal.
    const cresce = () => (tempo % 8 < 4 ? 1 : -1);
    const nivel = () => { const t = tempo % 8 / 4; return ler().dBdt ? (t < 1 ? t : 2 - t) : 0.6; };
    const taxa = () => cresce() * ler().dBdt;
    const naCasca = () => hypot(...ler().carga) < 1;
    function linhasNaCasca() {
      let [sai, entra] = [0, 0];
      for (const linhaDeB of Ima.linhas(ler().partes)) {
        const conta = Calculo.travessias(linhaDeB, ler().casca, 0.3);
        sai += conta.sai;
        entra += conta.entra;
      }
      return { sai, entra };
    }
    const noPonto = id => hypot(...ler().pontos[id]) < 1;
    const lado = valor => (valor > 0 ? "anti-horário" : "horário");
    function medidas(id) {
      const e = ler();
      if (e.forma === "diferencial") return {
        gauss: () => (noPonto("gauss") ? `aqui há carga: ∇·E = ${u(e.rho / EPS0, "V/m²", 3)}` : "aqui não há carga: ∇·E = 0"), ima: () => "∇·B = 0, dentro e fora do ímã",
        faraday: () => (noPonto("faraday") ? `B muda aqui: ∇×E = ${u(-taxa(), "V/m²", 3)}` : "B não muda aqui: ∇×E = 0, e a rodinha para"),
        ampere: () => (noPonto("ampere") ? `${e.onde === "fio" ? "há corrente aqui" : "E muda aqui"}: ∇×B = ${u(MU0 * densidade(), "T/m", 3)}` : `${e.onde === "fio" ? "sem corrente aqui" : "E não muda aqui"}: ∇×B = 0`)
      }[id]();
      return {
        gauss: () => (naCasca() ? `${u(e.Q, "C", 3)} dentro: fluxo de ${u(Calculo.fluxoE(e.Q), "N·m²/C", 3)}` : "carga fora: o que entra sai, e o fluxo é 0"),
        ima() {
          if (!e.aberta) return e.partes === 1 ? "corte o ímã com a tesoura" : e.partes === 2 ? "cada metade ganha os dois polos" : `${e.partes} pedaços, e cada um com os dois polos`;
          const { sai, entra } = linhasNaCasca();
          return `da casca saem ${sai} linhas e entram ${entra}: fluxo 0`;
        },
        faraday: () => { const E = Calculo.faraday(e.r, e.R, taxa()); return `a ${Comum.metros(e.r, 3)} do meio: E = ${u(abs(E), "V/m", 3)}${E ? `, no ${lado(E)}` : ""}`; },
        ampere: () => `a ${Comum.metros(e.rB, 3)} do eixo: B = ${u(abs(Calculo.campoB(e.I, e.rB, e.placa)), "T", 3)} entre as placas`
      }[id]();
    }
    const densidade = () => ler().I / (PI * ler().placa ** 2);

    function mudou() {
      for (const id of QUAIS) acumulado[id] = 1;
      if (app.modo !== "equacoes") return;
      app.palco.dataset.vista = ler().aberta ? "uma" : "quatro";
    }
    const extrasDe = id => {
      const e = ler();
      const giro = id === "faraday" ? -sign(taxa()) : sign(e.I);
      return {
        aberta: e.aberta === id, sobre: app.sobre?.split("/")[1], porCima, aberto, cresce: cresce(), nivel: nivel(), cheio: tempo * 0.22 % 1, giro, fase: fase * 0.4, angulo: angulos[id] ?? 0, onde: e.onde,
        sonda: limita(id === "faraday" ? e.r / e.R : e.rB / e.placa, 0.06, id === "faraday" ? 2.1 : 1.9),
        rotulo: id === "faraday" ? (e.dBdt ? (cresce() > 0 ? "B cresce, para fora da tela" : "B diminui, para fora da tela") : "B não muda") : e.onde === "fio" ? "a corrente sai da tela" : "E cresce, para fora da tela"
      };
    };
    function desenhar(g, W, H, dt) {
      const parado = Ciclo.parado();
      const { aberta, forma } = ler();
      // O canvas avisa qual peça está sob o mouse: o símbolo dela acende também.
      const [janela, , id] = (app.sobre || "").split("/");
      const novo = id && janela !== "abrir" ? { janela, id } : null;
      if (JSON.stringify(novo) !== JSON.stringify(daCena)) {
        daCena = novo;
        for (const cada of QUAIS) acumulado[cada] = 1;
        mostrarHtml();
      }
      const antes = cresce();
      if (!parado) {
        tempo += dt;
        fase += dt * 2;
        if (noPonto("faraday")) angulos.faraday -= dt * 1.8 * sign(taxa());
        if (noPonto("ampere")) angulos.ampere += dt * 1.8 * sign(ler().I);
        aberto = Math.min(1, aberto + dt / 0.5);
      } else {
        tempo = 2.6;
        aberto = 1;
      }
      if (antes !== cresce()) mostrarHtml();
      if (!dt) g.clearRect(0, 0, W, H);
      for (const qual of QUAIS) {
        const r = retangulo(qual);
        if (!r) continue;
        acumulado[qual] += dt;
        // A janela sob o mouse corre inteira; as outras, a 20 quadros por segundo.
        if (dt && !aberta && qual !== sobJanela && acumulado[qual] < 0.05) continue;
        acumulado[qual] = 0;
        g.save();
        g.beginPath();
        g.rect(r.x, r.y, r.w, r.h);
        g.clip();
        g.clearRect(r.x, r.y, r.w, r.h);
        const caixa = caixaDaCena(qual);
        lugares[qual] = forma === "integral" ? Janelas[qual](g, caixa, ler(), acesoEm(qual), qual === "faraday" ? fase * sign(ler().dBdt ? 1 : 0) : tempo, extrasDe(qual)) : Janelas.diferencial(qual, g, caixa, ler(), acesoEm(qual), extrasDe(qual));
        g.restore();
      }
      return !parado;
    }

    // ---- Mouse e teclado
    const mover = {
      carga(l, x, y) {
        const p = [(x - l.centro[0]) / l.escala, -(y - l.centro[1]) / l.escala];
        const longe = hypot(...p);
        // Em cima da casca não há resposta: a carga fica de um lado ou do outro.
        const certo = longe > 0.9 && longe < 1.1 ? (longe < 1 ? 0.9 : 1.1) / longe : Math.min(1, 1.9 / longe);
        return { carga: p.map(valor => limpo(Number((valor * certo).toFixed(3)))) };
      },
      casca: (l, x, y) => ({ casca: [limita((x - l.centro[0]) / l.escala, -1.1, 1.1), limita(-(y - l.centro[1]) / l.escala, -0.55, 0.55)].map(valor => Number(valor.toFixed(3))) }),
      ponto: (l, x, y, id) => ({ pontos: { ...ler().pontos, [id]: [limita((x - l.centro[0]) / l.escala, -1.9, 1.9), limita(-(y - l.centro[1]) / l.escala, -1.6, 1.6)].map(valor => Number(valor.toFixed(3))) } }),
      sonda: (l, x, y, id) => (id === "faraday" ? { r: limpo(Number((limita((x - l.centro[0]) / l.escala, 0, 2.1) * ler().R).toPrecision(3))) } : { rB: limpo(Number((limita((l.centro[1] - y) / l.escala, 0, 1.9) * ler().placa).toPrecision(3))) })
    };
    function cortar() {
      aberto = 0;
      app.trocar({ partes: { 1: 2, 2: 4, 4: 8, 8: 1 }[ler().partes] });
    }
    function sob(x, y, folga) {
      const id = QUAIS.find(cada => dentroDe(retangulo(cada), x, y));
      const l = lugares[id];
      if (!l) return null;
      const pega = l.pegar.find(p => hypot(x - p.x, y - p.y) < p.raio + folga);
      if (pega?.id === "tesoura") return { id: `${id}/tesoura`, clicar: cortar };
      if (pega) return {
        id: `${id}/${pega.id}/${pega.simbolo || ""}`, cursor: "grab",
        clicar() { if (pega.simbolo) { fixo = { janela: id, id: pega.simbolo }; app.mostrar(); } },
        mover(_x, _y, dx, dy) { app.trocar(mover[pega.id](l, pega.x + dx, pega.y + dy, id), { guardar: false }); }
      };
      const s = l.simbolos.find(p => (p.anel ? abs(hypot(x - p.x, y - p.y) - p.anel) < p.raio : p.raio ? hypot(x - p.x, y - p.y) < p.raio : abs(x - p.x) < p.w && abs(y - p.y) < p.h));
      const fecha = { cursor: "pointer", clicar() {
        if (ler().aberta) {
          fixo = s ? { janela: id, id: s.id } : null;
          app.mostrar();
        } else abrirJanela(id);
      } };
      if (s) return { ...fecha, id: `${id}/s/${s.id}` };
      return ler().aberta ? null : { ...fecha, id: `abrir/${id}` };
    }
    function alvos() {
      const nomes = { carga: "Carga", casca: "Casca", ponto: "Ponto da lupa", sonda: "Lugar da medida", tesoura: ler().partes >= 8 ? "Juntar o ímã" : "Cortar o ímã ao meio" };
      return QUAIS.filter(id => retangulo(id) && lugares[id]).flatMap(id => lugares[id].pegar.map(p => ({
        id: `${id}-${p.id}`, x: p.x, y: p.y, rotulo: `${EQUACOES[id].nome}: ${nomes[p.id]}. ${p.id === "tesoura" ? "" : "As setas movem."} ${medidas(id)}`,
        abrir: () => (p.id === "tesoura" ? cortar() : (ler().aberta ? document.querySelector(".tira input, .tira button")?.focus() : abrirJanela(id))),
        setas: p.id === "tesoura" ? null : (dx, dy) => {
          const l = lugares[id];
          const agora = l.pegar.find(cada => cada.id === p.id);
          const passo = l.escala * 0.1;
          let extra = mover[p.id](l, agora.x + dx * passo, agora.y + dy * passo, id);
          // Perto da casca, a tecla faz a carga atravessar de uma vez.
          if (p.id === "carga" && JSON.stringify(extra.carga) === JSON.stringify(ler().carga)) extra = mover.carga(l, agora.x + dx * passo * 2.4, agora.y + dy * passo * 2.4);
          app.trocar(extra);
        }
      })));
    }

    // ---- Barra e controles
    const formas = Comum.interruptor([["integral", "Integral"], ["diferencial", "Diferencial"]], forma => {
      fixo = null;
      selo = null;
      app.trocar({ forma });
    }, "Forma das equações");
    const voltar = botao("‹ As quatro", () => abrirJanela(""));
    formas.caixa.append(voltar);
    const tiras = {};
    function tira() {
      const { aberta: id, forma } = ler();
      if (!id || (id === "ima" && forma === "diferencial")) return null;
      const chave = `${id}|${forma}`;
      tiras[chave] ||= TiraEquacoes.fazer(id, forma, { app, ler, cortar, porCasca, juntar() { aberto = 1; app.trocar({ partes: 1 }); } });
      return tiras[chave];
    }
    function porCasca(qual) {
      const { x, meio } = Ima.pedacos(ler().partes).at(-1);
      app.trocar({ casca: [Number(limita(x + qual * meio, -1.1, 1.1).toFixed(3)), 0] });
    }

    // ---- O que a página diz
    const SELOS = {
      cargas: { texto: "Só cargas criam E que sai", janela: "gauss", frase: "Leve a carga para fora da casca: o que entra de um lado sai do outro, e o fluxo cai a zero." },
      polo: { texto: "Não há ímã de um polo só", janela: "ima", frase: "Corte quantas vezes quiser: cada pedaço nasce com norte e sul." }
    };
    function cartoes() {
      const e = ler();
      const { gauss: aGauss, ima: aIma, faraday: aFaraday, ampere: aAmpere } = EQUACOES;
      const dE = Calculo.faraday(e.r, e.R, taxa());
      const { sai, entra } = linhasNaCasca();
      const dentro = naCasca();
      const [perto, pertoB] = [e.r <= e.R, e.rB <= e.placa];
      const veja = ({ detalhe }) => `<p class="dica">Em detalhe: ${detalhe}.</p>`;
      const so = e.aberta;
      return [
        (!so || so === "gauss") && ["Gauss: a carga que está dentro", `<p>${aGauss.voz.integral}</p>${linha(`∮ <i>E</i>·d<i>A</i> = ${fracao("<i>Q</i>", "ε<sub>0</sub>")} = ${fracao(dentro ? u(e.Q, "C") : "0", "8,854 × 10⁻¹² F/m")} = <b>${dentro ? u(Calculo.fluxoE(e.Q), "N·m²/C", 6) : "0"}</b>`)}<p>${dentro ? "Vale para qualquer lugar da carga dentro da casca, e para qualquer forma de casca." : "A carga está fora: ela faz campo na casca, mas o que entra sai."}</p>${veja(aGauss)}`, true],
        (!so || so === "ima") && ["Gauss do magnetismo: nenhum polo sozinho", `<p>${aIma.voz.integral}</p>${linha("∮ <i>B</i>·d<i>A</i> = <b>0</b>")}<p>Na cena, o ímã está em ${e.partes} ${e.partes === 1 ? "pedaço" : "pedaços"}. Da casca tracejada saem ${sai} linhas e entram ${entra}.</p>${veja(aIma)}`, true],
        (!so || so === "faraday") && ["Faraday: B que muda faz E girar", `<p>${aFaraday.voz.integral}</p>${linha(`<i>E</i> · 2π<i>r</i> = −${fracao("dΦ<sub>B</sub>", "d<i>t</i>")}, <i>E</i> = ${perto ? fracao("<i>r</i>", "2") : fracao("<i>R</i>²", "2<i>r</i>")} · ${fracao("d<i>B</i>", "d<i>t</i>")} = <b>${u(abs(dE), "V/m", 6)}</b>`)}<p>É a ${Comum.metros(e.r)} do meio, ${perto ? "dentro" : "fora"} do disco de ${Comum.metros(e.R)}, com B mudando ${u(abs(e.dBdt), "T/s")}. ${dE ? `Agora B ${taxa() > 0 ? "cresce" : "diminui"} para cima, e E gira no ${lado(dE)}, visto de cima.` : ""}</p>${veja(aFaraday)}`, true],
        (!so || so === "ampere") && ["Ampère-Maxwell: corrente, ou E que muda, faz B girar", `<p>${aAmpere.voz.integral}</p>${linha(`<i>B</i> = ${pertoB ? fracao("μ<sub>0</sub><i>Ir</i>", "2π<i>R</i>²") : fracao("μ<sub>0</sub><i>I</i>", "2π<i>r</i>")} = <b>${u(abs(Calculo.campoB(e.I, e.rB, e.placa)), "T", 6)}</b>`)}<p>É entre as placas, a ${Comum.metros(e.rB)} do eixo, com ${u(e.I, "A")} no fio. ${pertoB ? "Dentro das placas, só conta a parte de E que está mais perto do eixo." : "Fora das placas, é o mesmo B do fio."}</p><p>E cresce ${u(abs(Calculo.subidaDeE(e.I, e.placa)), "V/(m·s)")}.</p>${veja(aAmpere)}`, true],
        ...(so ? [] : Derivacao.cartoes())
      ];
    }
    const NUMEROS = {
      gauss: () => (ler().forma === "integral" ? `Fluxo: ${naCasca() ? u(Calculo.fluxoE(ler().Q), "N·m²/C", 3) : "0"}` : `∇·<i>E</i> = ${noPonto("gauss") ? u(ler().rho / EPS0, "V/m²", 3) : "0"}`),
      ima: () => (ler().forma === "integral" ? "Fluxo: 0" : "∇·<i>B</i> = 0"),
      faraday: () => (ler().forma === "integral" ? `<i>E</i> = ${u(abs(Calculo.faraday(ler().r, ler().R, ler().dBdt)), "V/m", 3)}` : `∇×<i>E</i> = ${noPonto("faraday") ? u(-taxa(), "V/m²", 3) : "0"}`),
      ampere: () => (ler().forma === "integral" ? `<i>B</i> = ${u(abs(Calculo.campoB(ler().I, ler().rB, ler().placa)), "T", 3)}` : `∇×<i>B</i> = ${noPonto("ampere") ? u(MU0 * densidade(), "T/m", 3) : "0"}`)
    };
    const letras = texto => `<text x="17" y="17.5" style="font-size:12.5px">${texto}</text>`;
    return {
      semLimpar: true, mudou, desenhar, sob, alvos, tira,
      abrir() {
        folha.hidden = false;
        mudou();
      },
      fechar() {
        folha.hidden = true;
        delete app.palco.dataset.vista;
        passa = null;
        daCena = null;
      },
      barra() {
        formas.atualizar(ler().forma);
        voltar.hidden = !ler().aberta;
        return formas.caixa;
      },
      caixas: () => [
        ["Janela", QUAIS.map((id, n) => ({ id, nome: EQUACOES[id].nome, tecla: String(n + 1), figura: letras(EQUACOES[id].sigla), ligada: ler().aberta === id, clicar: () => abrirJanela(ler().aberta === id ? "" : id) }))],
        ["Mostrar", [
          { id: "voz", nome: "Leia em voz alta: a equação vira frase", tecla: "F", figura: '<path d="M6 10h5l6-5v16l-6-5H6zM22 9c2 2 2 6 0 8M26 6c4 4 4 10 0 14"/>', ligada: ler().voz, clicar: () => app.trocar({ voz: !ler().voz }) },
          { id: "setas", nome: "Linhas e setas dos campos", tecla: "S", figura: '<path d="M4 13h25M23 7l6 6-6 6"/>', ligada: ler().setas, clicar: () => app.trocar({ setas: !ler().setas }) }
        ]]
      ],
      existe: () => false,
      escapar() { if (ler().aberta) abrirJanela(""); },
      selos: () => [
        ...Object.entries(SELOS).filter(([, { janela }]) => !ler().aberta || ler().aberta === janela).map(([id, { texto, janela }]) => ({ id, texto, ligado: selo === id, clicar() {
          selo = selo === id ? null : id;
          fixo = null;
          if (selo && janela === "gauss" && ler().forma === "diferencial") selo = id;
        } })),
        { id: "termo", texto: "Faltava este termo", ligado: false, clicar: () => app.irPara("deslocamento") },
        { id: "luz", texto: "Juntando as duas últimas: luz", ligado: false, clicar() {
          app.irPara("onda");
          app.tocarDerivacao?.();
        } }
      ],
      numero: () => (ler().aberta ? NUMEROS[ler().aberta]() : "<i>c</i> = 1/√(μ<sub>0</sub>ε<sub>0</sub>)"),
      frase: () => "",
      dica() {
        mostrarHtml();
        return ler().aberta && !app.estreito() ? { gauss: ler().forma === "integral" ? "Arraste a carga para dentro e para fora da casca." : "Arraste o ponto para dentro e para fora da barra carregada.", ima: ler().forma === "integral" ? "Corte o ímã com a tesoura e arraste a casca tracejada." : "Arraste o ponto para qualquer lugar, até dentro do ímã.", faraday: "Arraste o ponto da medida. B sobe e desce devagar na tela.", ampere: "Arraste o ponto da medida." }[ler().aberta].replace("da medida", ler().forma === "integral" ? "da medida" : "da lupa") : "";
      },
      conta: () => Comum.cartoes(cartoes()),
      descricao: () => (ler().aberta ? `A janela de ${EQUACOES[ler().aberta].nome}.` : "Quatro janelas, uma para cada equação de Maxwell."),
      lista: () => QUAIS.filter(id => !ler().aberta || ler().aberta === id).map(id => `${EQUACOES[id].nome}: ${EQUACOES[id].voz[ler().forma]} ${medidas(id)}.`),
      // Na imagem, a equação vai escrita no canvas.
      naImagem(tela) {
        for (const id of QUAIS) {
          const r = retangulo(id);
          if (!r) continue;
          Desenho.letra(tela, EQUACOES[id].nome, r.x + 18, r.y + 24, { lado: "left", tamanho: 14, cor: Desenho.SUAVE });
          Desenho.letra(tela, ler().voz ? "" : EQUACOES[id].texto[ler().forma], r.x + 18, r.y + 54, { lado: "left", tamanho: 21 });
          Desenho.letra(tela, medidas(id), r.x + 18, r.y + r.h - 18, { lado: "left", tamanho: 13, cor: Desenho.SUAVE });
          if (!ler().aberta) Desenho.traco(tela, [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h], [r.x, r.y]], "#3a3733", 1.5);
        }
      },
      planilha() {
        const e = ler();
        const passo = Array.from({ length: 41 }, (_, k) => k / 20);
        return ["equacoes.csv", [["r/R", "E em volta do disco (V/m), anti-horário positivo, com B crescendo", "B entre as placas (T)"], ...passo.map(p => [p, Calculo.faraday(p * e.R, e.R, e.dBdt), Calculo.campoB(e.I, p * e.placa, e.placa)])]];
      },
      exemplo(caso) {
        selo = caso.selo ?? null;
        fixo = caso.simbolo ? { janela: caso.simbolo[0], id: caso.simbolo[1] } : null;
        aberto = 1;
      }
    };
  }
  return { inicial, serve, montar };
})();

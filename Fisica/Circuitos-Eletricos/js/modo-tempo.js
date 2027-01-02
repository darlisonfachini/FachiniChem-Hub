// O circuito no tempo: a chave muda em t = 0, e as curvas, os pontinhos e as placas acompanham o instante.
const ModoTempo = (() => {
  const D = Desenho;
  const { criar, botao } = Ficha;
  const GRANDEZAS = { v: ["tensão", "V", "v"], i: ["corrente", "A", "i"], e: ["energia", "J", "E"] };
  const SEGUNDOS = 9; // quanto a linha do tempo leva para ir do começo ao fim
  const MAXIMO = 4;

  function montar(app) {
    const mostrar = Mostrar.criar(app);
    const fluxo = Correntes.criar();
    let r = null;
    let t = 0;
    let tocando = false;
    let duracao = null; // a que a pessoa escolheu
    let curvas = []; // [{ id, chave }]
    let preferida = null; // peça que o exemplo quer mostrar
    let maior = 0;
    let faixaV = [0, 1];
    let placas = new Map();
    let energias = new Map();
    let ordem = {}; // { um, dois }
    let guias = true;

    // ---- Duração
    const campoDuracao = Ficha.deNumero({
      rotulo: "Duração:", base: "s", unidades: [["ns", 1e-9], ["µs", 1e-6], ["ms", 1e-3], ["s", 1]], menor: 1e-12, maior: 1e6, faixa: "de 1 ps a 1 000 000 s", valor: 1,
      aoMudar: valor => {
        duracao = valor;
        app.reler();
      }
    });
    const caixaDuracao = criar("div", "campo-barra");
    const sugerida = botao("Usar a sugerida", () => { duracao = null; app.reler(); }, "pequeno");
    caixaDuracao.append(campoDuracao.caixa, sugerida);

    function ler() {
      // A conta passo a passo pode levar um instante: fica para depois da última mudança.
      r = null;
      tocando = false;
      energias = new Map();
    }
    function reconhecer() {
      r = Tempo.resolver(app.desenho, app.desenho.letras, duracao);
      ordem = {};
      if (r.erro) return;
      ordem = { um: Tempo.primeiraOrdem(r), dois: Tempo.segundaOrdem(r) };
      campoDuracao.atualizar(r.duracao);
      maior = 0;
      placas = new Map();
      for (const e of r.elementos) {
        const curva = r.curvas.get(e.id);
        const topo = lista => lista.reduce((acumula, valor) => Math.max(acumula, Math.abs(valor)), 0);
        maior = Math.max(maior, topo(curva.i));
        if (e.tipo === "C") placas.set(e.id, topo(curva.v) || 1);
      }
      faixaV = potenciaisExtremos();
      curvas = curvas.filter(({ id }) => r.curvas.has(id));
      if (!curvas.length) {
        const alvo = r.elementos.find(e => e.id === preferida) || r.elementos.find(e => e.tipo === "C") || r.elementos.find(e => e.tipo === "L") || r.elementos.find(e => e.tipo === "R" || e.tipo === "lampada") || r.elementos[0];
        curvas = [{ id: alvo.id, chave: "v" }, { id: alvo.id, chave: "i" }];
      }
      preferida = null;
      t = Ciclo.parado() ? r.duracao : 0;
      tocando = !Ciclo.parado();
    }
    // Potencial de cada nó no instante, com 0 V no polo negativo da primeira fonte.
    function potenciais(instante) {
      const v = Array(r.lida.nos).fill(null);
      const fonte = r.elementos.find(e => ["V", "CA", "I"].includes(e.tipo));
      const valores = new Map(r.elementos.map(e => [e.id, Tempo.em(r, e.id, "v", instante)]));
      const partidas = [fonte?.b, ...v.keys()].filter(no => no !== undefined);
      for (const partida of partidas) {
        if (v[partida] !== null) continue;
        v[partida] = 0;
        const fila = [partida];
        while (fila.length) {
          const no = fila.shift();
          for (const e of r.elementos) {
            const outro = e.a === no ? e.b : e.b === no ? e.a : null;
            if (outro === null || v[outro] !== null) continue;
            v[outro] = v[no] + (e.a === no ? -1 : 1) * valores.get(e.id);
            fila.push(outro);
          }
        }
      }
      return v;
    }
    function potenciaisExtremos() {
      let [a, b] = [Infinity, -Infinity];
      for (let n = 0; n <= 40; n++) for (const valor of potenciais(n / 40 * r.duracao)) [a, b] = [Math.min(a, valor), Math.max(b, valor)];
      return b > a ? [a, b] : [0, 1];
    }

    // ---- Curvas
    // Energia guardada em C e L; nas outras peças, a que já passou por ela.
    function curvaDe({ id, chave }) {
      if (chave !== "e") return r.curvas.get(id)[chave];
      if (!energias.has(id)) {
        const e = r.elementos.find(cada => cada.id === id);
        const { v, i } = r.curvas.get(id);
        const passo = r.duracao / r.tempos;
        const saida = new Float64Array(v.length);
        if (e.tipo === "C") v.forEach((valor, n) => { saida[n] = 0.5 * e.valor * valor * valor; });
        else if (e.tipo === "L") i.forEach((valor, n) => { saida[n] = 0.5 * e.valor * valor * valor; });
        else {
          const sinal = ["V", "CA", "I"].includes(e.tipo) ? -1 : 1;
          for (let n = 1; n < v.length; n++) saida[n] = saida[n - 1] + sinal * passo * (v[n] * i[n] + v[n - 1] * i[n - 1]) / 2;
        }
        energias.set(id, saida);
      }
      return energias.get(id);
    }
    function valorEm(curva, instante) {
      if (curva.chave !== "e") return Tempo.em(r, curva.id, curva.chave, instante);
      const lista = curvaDe(curva);
      const lugar = Math.min(r.tempos, instante / r.duracao * r.tempos);
      const n = Math.min(r.tempos - 1, Math.floor(lugar));
      return lista[n] + (lista[n + 1] - lista[n]) * (lugar - n);
    }
    const nomeDaCurva = ({ id, chave }) => `${GRANDEZAS[chave][0]} em ${Pecas.nomeDe(app.daId(id))}`;
    const nomeCurto = ({ id, chave }) => `${GRANDEZAS[chave][2]}(${Pecas.nomeDe(app.daId(id))})`;

    const tira = (() => {
      const caixa = criar("div", "tira-filme");
      const tela = Grafico.criar(300, "Curvas no tempo. A linha vertical marca o instante mostrado no palco.");
      const linha = criar("div", "controles");
      const tocar = botao("Tocar", () => {
        tocando = !tocando;
        if (tocando && t >= r.duracao) t = 0;
        atualizar();
        app.pedir();
      });
      const regua = criar("input", "regua");
      regua.type = "range";
      regua.min = 0;
      regua.max = 1000;
      regua.setAttribute("aria-label", "Instante");
      regua.addEventListener("input", () => irPara(Number(regua.value) / 1000 * r.duracao));
      const lido = criar("span", "de-quantos");
      linha.append(tocar, regua, lido, caixaDuracao);
      const legenda = criar("div", "controles legenda");
      const quem = criar("select");
      quem.setAttribute("aria-label", "Peça da curva nova");
      const qual = criar("select");
      qual.setAttribute("aria-label", "Grandeza da curva nova");
      for (const [chave, [nome]] of Object.entries(GRANDEZAS)) qual.add(new Option(nome, chave));
      const por = botao("Pôr no gráfico", () => acrescentar({ id: quem.value, chave: qual.value }));
      const csv = botao("Baixar CSV", () => {
        const listas = curvas.map(curvaDe);
        Grafico.planilha("curvas.csv", [["t (s)", ...curvas.map(curva => `${nomeDaCurva(curva)} (${GRANDEZAS[curva.chave][1]})`)], ...Array.from(listas[0], (_, n) => [n / r.tempos * r.duracao, ...listas.map(lista => lista[n])])]);
      });
      caixa.append(tela.canvas, linha, legenda);
      let X = null;
      const arrastar = evento => {
        if (!X || !r || r.erro) return;
        irPara(X.Xinverso(evento.clientX - tela.canvas.getBoundingClientRect().left));
      };
      tela.canvas.style.touchAction = "pan-y";
      tela.canvas.style.cursor = "ew-resize";
      tela.canvas.addEventListener("pointerdown", evento => { tela.canvas.setPointerCapture(evento.pointerId); arrastar(evento); });
      tela.canvas.addEventListener("pointermove", evento => { if (evento.buttons) arrastar(evento); });

      let chaveLegenda = "";
      function montarLegenda() {
        const chave = JSON.stringify([curvas, app.desenho.pecas.map(peca => [peca.id, peca.numero])]);
        if (chave === chaveLegenda) return;
        chaveLegenda = chave;
        const chips = curvas.map((curva, n) => {
          const chip = criar("span", "chip");
          const { cor, traco } = Grafico.CURVAS[n];
          chip.innerHTML = `<svg viewBox="0 0 26 8" aria-hidden="true"><path d="M1 4H25" stroke="${cor}" stroke-width="3" stroke-dasharray="${traco.join(" ")}"/></svg>`;
          const tirar = botao("×", () => {
            curvas = curvas.filter(outra => outra !== curva);
            app.mostrar();
          });
          tirar.setAttribute("aria-label", `Tirar do gráfico: ${nomeDaCurva(curva)}`);
          tirar.disabled = curvas.length === 1;
          chip.append(criar("span", "", nomeDaCurva(curva)), tirar);
          return chip;
        });
        const antes = quem.value;
        quem.replaceChildren(...r.elementos.map(e => new Option(Pecas.nomeDe(e.peca), e.id)));
        if (r.elementos.some(e => e.id === antes)) quem.value = antes;
        legenda.replaceChildren(...chips, quem, qual, por, csv);
      }
      function atualizar() {
        if (!r || r.erro) return;
        montarLegenda();
        sugerida.hidden = duracao === null;
        tocar.textContent = tocando ? "Pausar" : t >= r.duracao ? "Tocar de novo" : "Tocar";
        regua.value = t / r.duracao * 1000;
        lido.textContent = `t = ${Unidades.formatar(t, "s")}`;
        regua.setAttribute("aria-valuetext", `${lido.textContent}. ${curvas.map(curva => `${nomeDaCurva(curva)}: ${Unidades.formatar(valorEm(curva, t), GRANDEZAS[curva.chave][1])}`).join(". ")}`);
        tela.pintar(pintar);
      }
      // Um quadro por grandeza, com o mesmo eixo do tempo.
      function pintar(g, largura, altura) {
        const chaves = [...new Set(curvas.map(({ chave }) => chave))];
        const alto = (altura - 44) / chaves.length;
        chaves.forEach((chave, k) => {
          const area = { x: 60, y: 26 + k * alto, w: largura - 78, h: alto - 34 };
          const minhas = curvas.map((curva, n) => ({ curva, n, lista: curvaDe(curva) })).filter(({ curva }) => curva.chave === chave);
          const [, unidade, letra] = GRANDEZAS[chave];
          const cerca = chave === "v" && guias && ordem.dois?.envoltoria && minhas.some(({ curva }) => curva.id === ordem.dois.capacitor.id) ? ordem.dois : null;
          const valores = minhas.flatMap(({ lista }) => [Math.min(...lista), Math.max(...lista)]);
          if (cerca) valores.push(cerca.final + cerca.envoltoria, cerca.final - cerca.envoltoria);
          const [de, ate] = Grafico.faixa(valores);
          const ultimo = k === chaves.length - 1;
          const eixo = Grafico.eixos(g, area, { de: 0, ate: r.duracao, nome: "t", unidade: "s" }, { de, ate, nome: letra, unidade }, { semNumerosX: !ultimo });
          const { X: x, Y } = eixo;
          X = eixo;
          if (guias && ordem.um && ordem.um.tau < r.duracao) {
            D.traco(g, [[x(ordem.um.tau), area.y], [x(ordem.um.tau), area.y + area.h]], D.SUAVE, 1.4, [3, 4]);
            if (!k) D.letra(g, "τ", x(ordem.um.tau), area.y - 10, { tamanho: 14, cor: D.SUAVE });
          }
          if (cerca) {
            for (const lado of [1, -1]) Grafico.curva(g, area, Array.from({ length: 121 }, (_, n) => [x(n / 120 * r.duracao), Y(cerca.final + lado * cerca.envoltoria * Math.exp(-cerca.alfa * n / 120 * r.duracao))]), { cor: D.SUAVE, traco: [5, 5] }, 1.4);
          }
          const pulo = Math.max(1, Math.floor(r.tempos / 1000));
          for (const { n, lista } of minhas) {
            const pontos = [];
            for (let m = 0; m <= r.tempos; m += pulo) pontos.push([x(m / r.tempos * r.duracao), Y(lista[m])]);
            Grafico.curva(g, area, pontos, Grafico.CURVAS[n]);
          }
          D.traco(g, [[x(t), area.y - 4], [x(t), area.y + area.h]], "rgb(241 240 238 / .7)", 1.4);
          for (const { curva, n } of minhas) D.disco(g, x(t), Y(valorEm(curva, t)), 5, Grafico.CURVAS[n].cor);
          const texto = minhas.map(({ curva }) => `${nomeCurto(curva)} = ${Unidades.formatar(valorEm(curva, t), unidade)}`).join("   ");
          D.letra(g, texto, area.x + area.w, area.y - 12, { lado: "right", tamanho: 12.5, peso: 600 });
        });
      }
      return { caixa, atualizar };
    })();
    function irPara(instante) {
      tocando = false;
      t = Math.min(r.duracao, Math.max(0, instante));
      app.mostrarNumero();
      tira.atualizar();
      app.pedir();
    }
    function acrescentar(curva) {
      if (curvas.some(outra => outra.id === curva.id && outra.chave === curva.chave)) return app.avisar("Essa curva já está no gráfico.");
      if (curvas.length >= MAXIMO) return app.avisar(`O gráfico aceita até ${MAXIMO} curvas. Tire uma para pôr outra.`);
      curvas = [...curvas, curva];
      return app.mostrar();
    }

    // ---- Palco
    const medidaEm = id => {
      const [v, i] = [Tempo.em(r, id, "v", t), Tempo.em(r, id, "i", t)];
      return { v, i, p: v * i };
    };
    function desenhar(g, dt) {
      if (!r || r.erro) {
        const marcados = new Set(r?.ids || []);
        Circuito.desenhar(g, app, peca => (marcados.has(peca.id) ? { cor: D.ERRO, linhas: Mostrar.rotulo(peca, app.desenho.letras) } : { linhas: Mostrar.rotulo(peca, app.desenho.letras) }));
        return false;
      }
      if (tocando) {
        t = Math.min(r.duracao, t + dt * r.duracao / SEGUNDOS);
        if (t >= r.duracao) tocando = false;
        tira.atualizar();
        app.mostrarNumero();
      }
      const v = potenciais(t);
      const cor = no => D.mistura("#77736e", D.LARANJA, Math.min(1, Math.max(0, (v[no] - faixaV[0]) / (faixaV[1] - faixaV[0]))));
      const { lida } = r;
      const correntes = new Map(r.elementos.map(e => [e.id, Tempo.em(r, e.id, "i", t)]));
      Circuito.desenhar(g, app, peca => {
        const [a, b] = [cor(lida.noDe(peca.x1, peca.y1)), cor(lida.noDe(peca.x2, peca.y2))];
        if (peca.tipo === "fio") return { cor: a, linhas: [] };
        const virada = peca.tipo === "chave" ? { fechada: !peca.fechada, medida: [peca.fechada ? "abre em t = 0" : "fecha em t = 0"] } : {};
        const medida = r.curvas.has(peca.id) ? medidaEm(peca.id) : null;
        return {
          cor: a, corFim: b, corMeio: peca.id === app.escolhida ? D.LARANJA : D.mistura(a, b, 0.5), linhas: Mostrar.rotulo(peca, app.desenho.letras),
          medida: medida ? mostrar.linhas(peca, medida) : [], brilho: peca.tipo === "lampada" ? Correntes.brilho(medida.p) : 0,
          carga: peca.tipo === "C" ? medida.v / placas.get(peca.id) : 0, ...virada
        };
      }, { corDoPonto: (x, y) => cor(lida.noDe(x, y)) });
      const andando = tocando || !Ciclo.parado();
      const mexe = fluxo.desenhar(g, app, lida, Eletrica.nosFios(app.desenho, lida, correntes), id => correntes.get(id) || 0, maior, dt);
      return tocando || (andando && mexe);
    }

    function selos() {
      if (!r || r.erro) return [];
      const alternar = () => { guias = !guias; app.mostrar(); };
      if (ordem.um) return [{ id: "tau", texto: `τ = ${Unidades.formatar(ordem.um.tau, "s")}`, ligado: guias, clicar: alternar }];
      if (ordem.dois) {
        const { tipo } = ordem.dois;
        return [{ id: "tipo", texto: `${tipo[0].toUpperCase()}${tipo.slice(1)}${tipo === "subamortecido" ? ": ver a envoltória" : ""}`, ligado: guias && tipo === "subamortecido", clicar: alternar }];
      }
      return [];
    }
    function numero() {
      if (!r || r.erro || !curvas.length) return "";
      const [curva] = curvas;
      return `<small>${nomeCurto(curva)}, em ${Unidades.formatar(t, "s")}:</small> ${Unidades.formatar(valorEm(curva, t), GRANDEZAS[curva.chave][1], 4)}`;
    }
    function leituras(peca) {
      if (!r || r.erro || !r.curvas.has(peca.id)) return peca.tipo === "chave" ? ["O desenho mostra a chave antes de t = 0. No instante zero ela muda de posição."] : [];
      const m = medidaEm(peca.id);
      const energia = peca.tipo === "C" || peca.tipo === "L" ? [`Energia guardada: <b>${Unidades.formatar(valorEm({ id: peca.id, chave: "e" }, t), "J", 4)}</b>`] : [];
      return [`Em t = ${Unidades.formatar(t, "s")}:`, `Tensão: <b>${Unidades.formatar(m.v, "V", 4)}</b>`, `Corrente: <b>${Unidades.formatar(m.i, "A", 4)}</b>`, ...energia];
    }

    return {
      ler, reconhecer, desenhar, selos, numero, leituras,
      erro: () => r?.erro || "",
      dica: () => (r ? r.caso : "Calculando…"),
      frase: () => null,
      barra: () => mostrar.caixa,
      tira: () => (r && !r.erro ? tira : null),
      botoes(peca) {
        if (r ? r.erro || !r.curvas.has(peca.id) : peca.tipo === "fio" || peca.tipo === "chave") return [];
        return [["v", "Tensão"], ["i", "Corrente"], ["e", "Energia"]].map(([chave, nome]) => {
          const b = botao(nome, () => acrescentar({ id: peca.id, chave }));
          b.title = `Pôr a ${nome.toLowerCase()} no gráfico`;
          b.setAttribute("aria-label", b.title);
          return b;
        });
      },
      conta(caixa) {
        if (!r) return undefined;
        if (r.erro) return caixa.append(criar("p", "", r.erro));
        return ContaTempo.montar(caixa, r);
      },
      preparar({ desenho, ver }) {
        duracao = null;
        curvas = [];
        preferida = ver === undefined ? null : `p${ver + 1}`;
        guias = Boolean(desenho);
      },
      fecharTudo() { tocando = false; }
    };
  }
  return { montar };
})();

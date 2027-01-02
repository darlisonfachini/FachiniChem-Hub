// O modo Associação: uma árvore de série e paralelo, com até 8 capacitores.
const ModoAssociacao = (() => {
  const { u, entre, fracao, linha } = Comum;
  const { criar, botao } = Ficha;
  const Palco = PalcoAssociacao;
  const { nome } = Palco;
  const LIMITE = 8;
  const MENOR = 1e-15;
  const MAIOR = 1e4;
  const vazio = () => ({ arvore: null, V: 12, proximo: 1 });
  const c = (n, C) => ({ tipo: "C", id: `c${n}`, C: C * 1e-6 });
  const grupo = (tipo, n, ...filhos) => ({ tipo, id: `g${n}`, filhos });
  const TRES = [c(1, 2), c(2, 3), c(3, 6)];
  const inicial = () => ({ arvore: grupo("serie", 5, grupo("paralelo", 4, c(1, 2), c(2, 4)), c(3, 3)), V: 12, proximo: 6 });

  function serve(e) {
    const ids = new Set();
    const certo = (no, fundo = 0) => {
      if (!no || fundo > 8 || typeof no.id !== "string" || !/^[cg]\d{1,6}$/.test(no.id) || ids.has(no.id)) return false;
      ids.add(no.id);
      if (no.tipo === "C") return entre(no.C, MENOR * 0.999, MAIOR * 1.001);
      return ["serie", "paralelo"].includes(no.tipo) && Array.isArray(no.filhos) && no.filhos.length > 1 && no.filhos.every(filho => certo(filho, fundo + 1));
    };
    return entre(e.V, 0, 1e9) && Number.isInteger(e.proximo) && (e.arvore === null || (certo(e.arvore) && Calculo.folhas(e.arvore).length <= LIMITE && [...ids].every(id => Number(id.slice(1)) < e.proximo)));
  }

  function montar(app, ler) {
    let mapa = new Map();
    let passos = [];
    let passo = 0;
    let fusao = null; // { de, para, regra, partes, novo, parte, sentido }
    let selo = null;
    let montada = "";
    const s = Comum.suaves(0.12);
    const arvore = () => ler().arvore;
    const daVez = () => (passo ? passos[passo - 1].arvore : arvore());

    function mudou() {
      const agora = JSON.stringify([arvore(), ler().V]);
      if (agora !== montada) {
        montada = agora;
        passo = 0;
        fusao = null;
      }
      mapa = arvore() ? Calculo.distribuir(arvore(), ler().V) : new Map();
      passos = arvore() ? Calculo.reducao(arvore()) : [];
      if (selo && !quais().includes(selo)) selo = null;
    }
    const nos = (no = arvore()) => (!no ? [] : no.tipo === "C" ? [no] : [no, ...no.filhos.flatMap(nos)]);
    const achar = id => nos().find(no => no.id === id) || null;
    const paiDe = id => nos().find(no => no.filhos?.some(filho => filho.id === id)) || null;
    const quantos = () => (arvore() ? Calculo.folhas(arvore()).length : 0);
    const escolhido = () => (app.escolhida && achar(app.escolhida)) || null;
    const desiguais = no => no.tipo === "serie" && no.filhos.some(filho => Math.abs(Calculo.equivalente(filho) / Calculo.equivalente(no.filhos[0]) - 1) > 1e-9);
    function quais() {
      const todos = nos();
      return [todos.some(({ tipo }) => tipo === "serie") && "carga", todos.some(({ tipo }) => tipo === "paralelo") && "tensao", todos.some(desiguais) && "menor"].filter(Boolean);
    }
    function por(tipo) {
      const e = ler();
      if (quantos() >= LIMITE) return;
      // O menor número livre: C₁, C₂, C₃…, sem saltos.
      const usados = new Set(nos().map(no => no.id));
      let numero = 1;
      while (usados.has(`c${numero}`)) numero++;
      const id = `c${numero}`;
      if (!e.arvore) {
        app.trocar({ arvore: { tipo: "C", id, C: 2e-6 }, proximo: Math.max(2, e.proximo) });
        return;
      }
      const alvo = escolhido() || e.arvore;
      const livre = Math.max(e.proximo, numero + 1);
      const novo = { tipo: "C", id, C: Calculo.folhas(alvo).at(-1).C };
      app.trocar({ arvore: Calculo.por(e.arvore, alvo.id, tipo, novo, `g${livre}`), proximo: livre + 1 });
    }
    function soltar(id) {
      if (!achar(id)) return;
      app.ficha = false;
      app.escolhida = null;
      app.trocar({ arvore: Calculo.tirar(arvore(), id) });
    }
    function andar(sentido) {
      const novo = passo + sentido;
      if (novo < 0 || novo > passos.length) return;
      const de = daVez();
      const qual = passos[Math.max(passo, novo) - 1];
      passo = novo;
      app.ficha = false;
      app.escolhida = null;
      fusao = Ciclo.parado() ? null : { ...qual, de, para: daVez(), sentido, parte: 0 };
      app.mostrar();
    }

    // ---- Desenho
    const lugares = no => {
      const espaco = app.espaco();
      const circuito = Palco.circuito(espaco, no, app.estreito());
      return { circuito, ...Palco.tanques(espaco, no, Math.max(circuito.fundo + 10, espaco.y + espaco.h * 0.5)) };
    };
    function acesos() {
      const quaisGrupos = { carga: no => no.tipo === "serie", tensao: no => no.tipo === "paralelo", menor: desiguais }[selo];
      const saida = new Set();
      if (!quaisGrupos || passo || fusao) return saida;
      for (const no of nos().filter(quaisGrupos)) {
        if (selo !== "menor") {
          saida.add(no.id);
          continue;
        }
        const menor = no.filhos.reduce((a, b) => (Calculo.equivalente(b) < Calculo.equivalente(a) ? b : a));
        for (const { id } of nos(menor)) saida.add(id);
      }
      return saida;
    }
    function desenhar(g, w, h, dt) {
      if (!arvore()) return false;
      const parado = Ciclo.parado();
      s.comecar(dt);
      const q = { V: ler().V, estreito: app.estreito(), escolhida: app.escolhida, sobre: app.sobre, acesos: acesos(), selo };
      if (parado) fusao = null;
      if (fusao) {
        fusao.parte += dt / 0.6;
        if (fusao.parte >= 1) {
          fusao = null;
          s.esquecer();
          app.mostrarAlvos(); // durante o filme, as peças não recebem foco
        }
      }
      if (fusao) {
        misturar(g, q);
        return true;
      }
      const no = daVez();
      const l = lugares(no);
      const valores = passo ? Calculo.distribuir(no, ler().V) : mapa;
      Palco.desenharCircuito(g, l.circuito, q);
      for (const folha of Calculo.folhas(no)) {
        const alvo = l.tanques.get(folha.id);
        const agora = Object.fromEntries(["x", "y", "w", "h"].map(eixo => [eixo, s.vai(`${folha.id}${eixo}`, alvo[eixo], 300)]));
        const peca = l.circuito.pecas.find(({ id }) => id === folha.id);
        const forte = folha.id === app.sobre || folha.id === app.escolhida;
        Pecas.comAlfa(g, forte ? 0.9 : 0.28, () => D.traco(g, [[peca.x, peca.y + 18], [agora.x + agora.w / 2, agora.y]], forte ? D.LARANJA : D.SUAVE, 1, [3, 5]));
        Palco.desenharTanque(g, agora, folha, valores.get(folha.id), q);
      }
      Palco.regua(g, l, q);
      return s.mexendo;
    }
    const D = Desenho;
    // Dois tanques viram um: em paralelo as larguras se juntam; em série, as alturas, e a largura encolhe.
    function misturar(g, q) {
      const { de, para, sentido, regra, partes, novo } = fusao;
      const [longe, perto] = sentido > 0 ? [de, para] : [para, de]; // longe: ainda com os dois
      const p = Ciclo.suave(sentido > 0 ? fusao.parte : 1 - fusao.parte);
      const [antes, depois] = [lugares(longe), lugares(perto)];
      Palco.desenharCircuito(g, antes.circuito, q, 1 - 2 * p);
      Palco.desenharCircuito(g, depois.circuito, q, 2 * p - 1);
      const fim = depois.tanques.get(novo.id);
      let [dx, dy] = [0, 0];
      for (const folha of Calculo.folhas(longe)) {
        const a = antes.tanques.get(folha.id);
        let b = depois.tanques.get(folha.id);
        if (!b) {
          const parte = regra === "paralelo" ? a.w / partes.reduce((soma, { id }) => soma + antes.tanques.get(id).w, 0) : a.h / partes.reduce((soma, { id }) => soma + antes.tanques.get(id).h, 0);
          if (regra === "paralelo") {
            b = { x: fim.x + dx, y: fim.y, w: fim.w * parte, h: fim.h };
            dx += b.w;
          } else {
            dy += fim.h * parte;
            b = { x: fim.x, y: fim.y + fim.h - dy, w: fim.w, h: fim.h * parte };
          }
        }
        const agora = Object.fromEntries(["x", "y", "w", "h"].map(eixo => [eixo, a[eixo] + (b[eixo] - a[eixo]) * p]));
        Palco.desenharTanque(g, agora, folha, null, q);
      }
      Palco.regua(g, depois, q);
    }

    function sob(x, y, folga) {
      if (!arvore() || fusao || passo) return null;
      const l = lugares(arvore());
      const perto = (a, b, r) => Math.abs(a - b) < r + folga;
      const peca = l.circuito.pecas.find(cada => perto(x, cada.x, 20) && perto(y, cada.y, Math.min(24, l.circuito.uy / 2 - folga)));
      if (peca) return { id: peca.id };
      if (perto(x, l.circuito.bateria[0], 24) && perto(y, l.circuito.bateria[1], 20)) return { id: "bateria" };
      for (const t of l.tanques.values()) if (x > t.x - 2 && x < t.x + t.w + 2 && y > t.y && y < t.y + t.h) return { id: t.id };
      // Dentro de um grupo, fora das peças: o menor grupo que contém o ponto.
      const dentro = l.circuito.grupos.filter(cada => x > cada.x0 && x < cada.x1 && y > cada.y0 && y < cada.y1).at(-1);
      return dentro ? { id: dentro.id } : null;
    }
    const doGrupo = tipo => (tipo === "serie" ? "Grupo em série" : "Grupo em paralelo");
    function alvos() {
      if (!arvore() || passo || fusao) return [];
      const { circuito } = lugares(arvore());
      return [
        { id: "bateria", x: circuito.bateria[0], y: circuito.bateria[1], rotulo: `Bateria de ${u(ler().V, "V", 3)}` },
        ...circuito.pecas.map(({ id, C, x, y }) => ({ id, x, y, rotulo: `${nome(id)}, ${u(C, "F", 3)}, com ${u(mapa.get(id).Q, "C", 3)} e ${u(mapa.get(id).V, "V", 3)}` })),
        ...circuito.grupos.map(({ id, tipo, x0, y0 }) => ({ id, x: x0 + 14, y: y0 + 10, rotulo: `${doGrupo(tipo)}: ${u(mapa.get(id).C, "F", 3)}` }))
      ];
    }

    // ---- Ficha
    function fazerFicha(id, quadro) {
      if (id === "bateria") return Comum.ficha(quadro, "Bateria", [[Comum.campo("Tensão", "V", [0, 1e9], "de 0 V a 1 000 MV", ler().V, V => app.trocar({ V })), () => ler().V]]);
      const lista = [];
      const no = achar(id);
      if (no.tipo === "C") lista.push([Comum.campo("Capacitância", "F", [MENOR, MAIOR], "de 1 fF a 10 000 F", no.C, C => app.trocar({ arvore: Calculo.trocarNo(arvore(), id, { ...achar(id), C }) })), () => achar(id).C]);
      const dito = criar("p");
      dito.atualizar = ([C, Q, V, U]) => { dito.innerHTML = `${no.tipo === "C" ? "" : `<i>C</i> = <b>${C}</b><br>`}<i>Q</i> = <b>${Q}</b><br><i>V</i> = <b>${V}</b><br><i>U</i> = <b>${U}</b>`; };
      lista.push([dito, () => {
        const v = mapa.get(id);
        return [u(v.C, "F"), u(v.Q, "C"), u(v.V, "V"), u(v.U, "J")];
      }]);
      const acoes = criar("div", "linha");
      acoes.append(botao("Pôr em série", () => por("serie")), botao("Pôr em paralelo", () => por("paralelo")));
      const outras = criar("div", "linha");
      const pai = paiDe(id);
      if (pai) outras.append(botao(pai.tipo === "serie" ? "Escolher a série" : "Escolher o paralelo", () => app.abrirFicha(pai.id)));
      outras.append(botao("Soltar", () => soltar(id)));
      lista.push([acoes, null], [outras, null]);
      return Comum.ficha(quadro, no.tipo === "C" ? `Capacitor ${nome(id)}` : doGrupo(no.tipo), lista);
    }

    // ---- Barra do filme
    const filme = criar("div", "do-exp");
    const anterior = botao("Anterior", () => andar(-1));
    const proximo = botao("Próximo", () => andar(1));
    const conta = criar("span");
    filme.append(criar("span", "", "Reduzir:"), anterior, proximo, conta);

    const frases = {
      carga: "Em série, a carga que sai de um só pode ir para o vizinho: todos guardam a mesma, e as tensões somam.",
      tensao: "Em paralelo, todos estão ligados aos mesmos dois fios: a tensão é uma só, e as cargas somam.",
      menor: "A água é a mesma em cada tanque da série. No mais estreito, ela sobe mais: o menor C fica com a maior tensão."
    };
    const nomes = { carga: "Mesma carga", tensao: "Mesma tensão", menor: "O menor fica com a maior tensão" };
    const texto = no => (no.junto ? u(no.C, "F") : `${nome(no.id)} = ${u(no.C, "F")}`);

    function cartoes() {
      const V = ler().V;
      const total = mapa.get(arvore().id);
      const lista = passos.map(({ regra, partes, novo }, n) => {
        const [a, b] = partes.map(({ C }) => u(C, "F"));
        const formula = regra === "paralelo"
          ? linha(`<i>C</i> = ${a} + ${b} = <b>${u(novo.C, "F")}</b>`)
          : linha(`<i>C</i> = ${fracao(`${a} · ${b}`, `${a} + ${b}`)} = <b>${u(novo.C, "F")}</b>`);
        return [`${partes.map(texto).join(" e ")}, em ${regra === "serie" ? "série" : "paralelo"}`, `<p>${regra === "paralelo" ? "Mesma tensão: as larguras somam." : "Mesma carga: as alturas somam, e 1/<i>C</i> = 1/<i>C</i><sub>a</sub> + 1/<i>C</i><sub>b</sub>."}</p>${formula}`, n === passos.length - 1];
      });
      const linhas = Calculo.folhas(arvore()).map(({ id, C }) => {
        const v = mapa.get(id);
        return [nome(id), u(C, "F"), u(v.Q, "C"), u(v.V, "V"), u(v.U, "J")];
      });
      lista.push(["A carga e a tensão de cada um", `<p>De trás para a frente: em série, a carga passa igual; em paralelo, a tensão passa igual.</p>${linha(`<i>Q</i> = <i>C</i><sub>eq</sub><i>V</i> = ${u(total.C, "F")} · ${u(V, "V")} = <b>${u(total.Q, "C")}</b>`)}${Comum.tabela(["", "<i>C</i>", "<i>Q</i>", "<i>V</i>", "<i>U</i>"], linhas)}`, true]);
      lista.push(["A energia", `${linha(`<i>U</i> = ½<i>QV</i> = <b>${u(total.U, "J")}</b>`)}<p>É a soma da última coluna da tabela.</p>`]);
      return Comum.cartoes(lista);
    }
    const cheio = () => quantos() >= LIMITE;
    return {
      mudou, desenhar, sob, alvos, vazio,
      barra() {
        if (!arvore() || !passos.length) return null;
        anterior.disabled = passo === 0;
        proximo.disabled = passo === passos.length;
        conta.textContent = `${passo} de ${passos.length}`;
        return filme;
      },
      caixas() {
        const aviso = cheio() ? ` (o limite é ${LIMITE})` : "";
        return [["Montar", [
          { id: "novo", nome: `Capacitor novo${aviso}`, tecla: "N", figura: '<path d="M4 13h8M12 5v16M18 5v16M18 13h5M28 9v8M24 13h8"/>', presa: cheio(), clicar: () => { if (arvore()) app.escolhida = null; por("paralelo"); } },
          { id: "serie", nome: `Pôr em série${aviso}`, tecla: "S", figura: '<path d="M2 13h6M8 6v14M12 6v14M12 13h8M20 6v14M24 6v14M24 13h7"/>', presa: !arvore() || cheio(), clicar: () => por("serie") },
          { id: "paralelo", nome: `Pôr em paralelo${aviso}`, tecla: "P", figura: '<path d="M6 7h9M19 7h9M15 3v8M19 3v8M6 19h9M19 19h9M15 15v8M19 15v8M6 7v12M28 7v12"/>', presa: !arvore() || cheio(), clicar: () => por("paralelo") },
          { id: "soltar", nome: "Soltar", tecla: "", figura: '<path d="M3 13h6M9 6v14M13 6v14M18 9l9 8M27 9l-9 8"/>', presa: !escolhido(), clicar: () => soltar(app.escolhida) }
        ]]];
      },
      existe: id => id === "bateria" ? Boolean(arvore()) : Boolean(achar(id)),
      chaveDaFicha: id => `${paiDe(id)?.id}${paiDe(id)?.tipo}`,
      ficha: fazerFicha,
      apagar: id => id !== "bateria" && soltar(id),
      selos: () => quais().map(id => ({ id, texto: nomes[id], ligado: id === selo, clicar() { selo = selo === id ? null : id; } })),
      numero: () => (arvore() ? `<i>C</i><sub>eq</sub> = ${u(mapa.get(arvore().id).C, "F", 3)}` : ""),
      frase() {
        if (passo && passos[passo - 1]) {
          const { regra, partes, novo } = passos[passo - 1];
          return `${partes.map(texto).join(" e ")} em ${regra === "serie" ? "série" : "paralelo"} valem ${u(novo.C, "F")}.${passo === passos.length ? " Sobrou um só: é o equivalente." : ""}`;
        }
        return selo ? frases[selo] : "";
      },
      dica: () => (!arvore() ? "Clique em “Capacitor novo”, à esquerda, para começar." : app.escolhida ? "" : "Clique em um capacitor, ou no fio de um grupo, para mudar ou acrescentar."),
      conta: () => (arvore() ? cartoes() : [criar("p", "dica", "Ponha um capacitor para ver a conta.")]),
      descricao: () => (arvore() ? `Associação de ${quantos()} capacitores e os tanques de cada um.` : "Bancada vazia."),
      lista: () => (arvore() ? [`Bateria: ${u(ler().V, "V")}`, `Equivalente: ${u(mapa.get(arvore().id).C, "F")}`, ...Calculo.folhas(arvore()).map(({ id, C }) => `${nome(id)}: ${u(C, "F")}, ${u(mapa.get(id).Q, "C")}, ${u(mapa.get(id).V, "V")}`)] : ["Nenhum capacitor"]),
      planilha: () => ["associacao.csv", [["Capacitor", "C (F)", "Q (C)", "V (V)", "U (J)"], ...(arvore() ? [...Calculo.folhas(arvore()).map(({ id, C }) => [nome(id), C, mapa.get(id).Q, mapa.get(id).V, mapa.get(id).U]), ["Equivalente", mapa.get(arvore().id).C, mapa.get(arvore().id).Q, ler().V, mapa.get(arvore().id).U]] : [])]],
      exemplo(caso) {
        selo = caso.selo ?? null;
        passo = 0;
        fusao = null;
        s.esquecer();
      },
      fechar() {
        passo = 0;
        fusao = null;
      }
    };
  }
  return { inicial, vazio, serve, montar, c, grupo, TRES };
})();

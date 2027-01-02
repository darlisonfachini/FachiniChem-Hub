// Corrente contínua no palco: cores do potencial, corrente que anda, leituras, ramos e voltas.
const ModoKirchhoff = (() => {
  const D = Desenho;
  const { criar } = Ficha;

  function montar(app) {
    const fluxo = Correntes.criar();
    let r = null;
    let fios = [];
    let maior = 0;
    let corDoNo = () => D.BRANCO;
    const mostrar = Mostrar.criar(app);
    let selo = null;
    let grupos = [];
    let volta = null;

    function ler() {
      r = Kirchhoff.resolver(app.desenho, app.desenho.letras);
      volta = null;
      grupos = [];
      fios = [];
      if (r.erro) return;
      fios = Eletrica.nosFios(app.desenho, r.lida, new Map([...r.porId].map(([id, medida]) => [id, medida.i])));
      maior = Math.max(0, ...[...r.porId.values()].map(medida => Math.abs(medida.i)));
      corDoNo = Correntes.cores(r.v);
    }
    // Simetria com as próprias fontes: vale para as correntes.
    function reconhecer() {
      const { lida } = app;
      const simples = lida.elementos.filter(e => e.tipo !== "voltimetro" && e.tipo !== "chave" && e.a !== e.b);
      if (!r.erro && simples.every(e => ["R", "lampada", "V", "I"].includes(e.tipo) && !Number(e.peca.interna || 0))) {
        const rede = { nos: lida.nos, elementos: simples.map(e => ({ id: e.id, tipo: e.tipo === "lampada" ? "R" : e.tipo, a: e.a, b: e.b, valor: Alternada.exato(e, app.desenho.letras) })) };
        const comCorrente = simples.filter(e => Math.abs(r.porId.get(e.id)?.i || 0) > 1e-9 * maior);
        const usados = new Set(comCorrente.flatMap(e => [e.a, e.b]));
        grupos = Nucleo.simetrias(rede).grupos.filter(grupo => grupo.every(no => usados.has(no)));
      }
      if (selo === "grupos" && !grupos.length) selo = null;
    }
    const alternar = id => { selo = selo === id ? null : id; app.mostrar(); };
    function selos() {
      const saida = [];
      if (!r) return saida;
      if (r.erro && r.ids?.length) return [{ id: "erro", texto: "Mostrar onde", ligado: selo === "erro", clicar: () => alternar("erro") }];
      if (r.erro) return saida;
      if (r.equacoes) saida.push({ id: "ramos", texto: `${r.equacoes.ramos.length} ${r.equacoes.ramos.length === 1 ? "ramo" : "ramos"}: ver os sentidos escolhidos`, ligado: selo === "ramos", clicar: () => alternar("ramos") });
      if (grupos.length) saida.push({ id: "grupos", texto: `Simétrico: ${grupos.length} ${grupos.length === 1 ? "grupo" : "grupos"} de nós iguais`, ligado: selo === "grupos", clicar: () => alternar("grupos") });
      return saida;
    }

    function medidaDe(peca) {
      const m = r.porId.get(peca.id);
      return m && selo !== "ramos" ? mostrar.linhas(peca, m) : [];
    }

    function desenhar(g, dt) {
      if (r.erro) {
        const marcados = new Set(selo === "erro" ? r.ids : []);
        Circuito.desenhar(g, app, peca => (marcados.has(peca.id) ? { cor: D.ERRO } : { apagada: marcados.size ? 0.45 : 1 }));
        return false;
      }
      const { lida } = r;
      const halos = selo === "grupos" ? Halos.desenhar(g, app, grupos, new Set(), Halos.lugares(app.lida)) : null;
      if (volta) acender(g);
      Circuito.desenhar(g, app, peca => {
        if (peca.tipo === "fio") {
          const cor = corDoNo(lida.noDe(peca.x1, peca.y1));
          return { cor, linhas: [] };
        }
        const [a, b] = [corDoNo(lida.noDe(peca.x1, peca.y1)), corDoNo(lida.noDe(peca.x2, peca.y2))];
        return {
          cor: a, corFim: b, corMeio: peca.id === app.escolhida ? D.LARANJA : D.mistura(a, b, 0.5), linhas: Mostrar.rotulo(peca, app.desenho.letras), medida: medidaDe(peca),
          brilho: peca.tipo === "lampada" ? Correntes.brilho(r.porId.get(peca.id).p) : 0
        };
      }, { corDoPonto: (x, y) => corDoNo(lida.noDe(x, y)) });
      const mexe = fluxo.desenhar(g, app, lida, fios, id => r.porId.get(id)?.i || 0, maior, dt);
      halos?.();
      if (selo === "ramos" && r.equacoes) desenharRamos(g);
      return mexe;
    }

    // Uma seta com o nome da corrente ao lado de uma peça de cada ramo, e a letra de cada nó.
    function desenharRamos(g) {
      const { vista } = app;
      const { ramos, nos } = r.equacoes;
      for (const ramo of ramos) {
        const passivo = ramo.pecas.find(({ e }) => e.tipo === "R" || e.tipo === "lampada") || ramo.pecas[0];
        const m = Circuito.centro(app, passivo.e.peca);
        const lado = 26 * Math.max(0.8, vista.escala);
        const [nx, ny] = Math.abs(m.n[1]) > 0.35 ? [m.n[0] * Math.sign(m.n[1]), Math.abs(m.n[1])] : [Math.abs(m.n[0]), m.n[1] * Math.sign(m.n[0])];
        const s = passivo.sinal * 22;
        const [x, y] = [m.c[0] + nx * lado, m.c[1] + ny * lado];
        D.seta(g, x - m.dir[0] * s, y - m.dir[1] * s, x + m.dir[0] * s, y + m.dir[1] * s, D.LARANJA, 3);
        D.letra(g, `I${Pecas.indice(ramo.nome)}`, x + nx * 16, y + ny * 16, { cor: D.LARANJA, tamanho: 16, peso: 600 });
      }
      const lugar = Halos.lugares(r.lida);
      if (nos.length > 1) nos.forEach((no, n) => {
        const [x, y] = vista.paraTela(...lugar.get(no));
        D.anel(g, x, y, 11, D.BRANCO, 1.8, D.FUNDO);
        D.letra(g, ContaKirchhoff.nomeNo(n), x, y, { tamanho: 14, peso: 600, contorno: false });
      });
    }

    // A volta de uma malha: as peças dos ramos e, entre elas, o caminho mais curto pelos fios.
    function acender(g) {
      const { vista } = app;
      const pontos = [];
      for (const [ramo, sentido] of volta.volta) {
        const pecas = sentido > 0 ? ramo.pecas : [...ramo.pecas].reverse();
        for (const { e, sinal } of pecas) {
          const direto = sinal * sentido > 0;
          const [de, ate] = direto ? [[e.peca.x1, e.peca.y1], [e.peca.x2, e.peca.y2]] : [[e.peca.x2, e.peca.y2], [e.peca.x1, e.peca.y1]];
          if (pontos.length) pontos.push(...pelosFios(pontos.at(-1), de));
          pontos.push(de, ate);
        }
      }
      pontos.push(...pelosFios(pontos.at(-1), pontos[0]), pontos[0]);
      const tela = pontos.map(ponto => vista.paraTela(...ponto));
      D.traco(g, tela, "rgb(255 155 113 / .28)", 16);
      // Setas no meio dos trechos compridos dizem para que lado a volta anda.
      for (let n = 1; n < tela.length; n++) {
        const [p, q] = [tela[n - 1], tela[n]];
        const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (d < 90) continue;
        const [ux, uy] = [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
        const meio = d * 0.86;
        D.seta(g, p[0] + ux * (meio - 16) - uy * 15, p[1] + uy * (meio - 16) + ux * 15, p[0] + ux * (meio + 10) - uy * 15, p[1] + uy * (meio + 10) + ux * 15, D.LARANJA, 3);
      }
    }
    function pelosFios(de, ate) {
      const chave = ponto => ponto.join(",");
      const veio = new Map([[chave(de), null]]);
      const fila = [de];
      while (fila.length && !veio.has(chave(ate))) {
        const ponto = fila.shift();
        for (const fio of fios) {
          const outro = chave(fio.de) === chave(ponto) ? fio.ate : chave(fio.ate) === chave(ponto) ? fio.de : null;
          if (!outro || veio.has(chave(outro))) continue;
          veio.set(chave(outro), ponto);
          fila.push(outro);
        }
      }
      const caminho = [];
      for (let ponto = veio.get(chave(ate)); ponto; ponto = veio.get(chave(ponto))) caminho.unshift(ponto);
      return caminho.slice(1);
    }

    function numero() {
      if (!r || r.erro) return "";
      const escolhida = app.daId(app.escolhida);
      const e = (escolhida && r.elementos.find(cada => cada.id === escolhida.id)) || r.elementos.find(cada => cada.tipo === "V") || r.elementos.find(cada => cada.tipo === "I");
      return `<small>${Pecas.nomeDe(e.peca)}:</small> ${Unidades.formatar(Math.abs(r.porId.get(e.id).i), "A", 4)}`;
    }
    function leituras(peca) {
      if (!r || r.erro) return [];
      const m = r.porId.get(peca.id);
      if (!m) return [];
      const v = `Tensão: <b>${Unidades.formatar(Math.abs(m.v), "V", 4)}</b>`;
      const i = `Corrente: <b>${Unidades.formatar(Math.abs(m.i), "A", 4)}</b>${m.i ? `, ${Correntes.sentido(peca, m.i)}` : ""}`;
      if (peca.tipo === "chave" || peca.tipo === "voltimetro") return [v];
      if (peca.tipo === "amperimetro") return [i];
      const verbo = !Kirchhoff.FONTES.has(peca.tipo) ? "Potência" : m.p <= 0 ? "Potência que entrega" : "Potência que recebe";
      const extra = peca.tipo === "C" ? ["Em corrente contínua, o capacitor carregado é um circuito aberto."] : peca.tipo === "L" ? ["Em corrente contínua, o indutor é um fio."] : [];
      return [v, i, `${verbo}: <b>${Unidades.formatar(Math.abs(m.p), "W", 4)}</b>`, ...extra];
    }
    function frase() {
      if (r?.erro) return null;
      if (selo === "grupos") return { texto: `${Halos.frase(grupos)} As correntes nos ramos iguais também são iguais.` };
      return null;
    }

    return {
      ler, reconhecer, selos, desenhar, numero, leituras, frase,
      erro: () => r?.erro || "",
      dica: () => "Laranja: potencial maior. Cinza: menor. Os pontinhos seguem a corrente convencional.",
      temVolta: () => Boolean(volta),
      barra: () => mostrar.caixa,
      conta(caixa) {
        if (r.erro) return caixa.append(criar("p", "", r.erro));
        return ContaKirchhoff.montar(caixa, r, {
          acenderVolta(malha) { volta = malha; app.pedir(); },
          verRamos() {
            app.largarPalco();
            selo = "ramos";
            app.mostrar();
            app.verPalco();
          }
        });
      },
      fecharTudo() { selo = null; volta = null; }
    };
  }
  return { montar };
})();

// O equivalente entre A e B: selos, nós iguais acesos, filme da redução, dobra e a rede sem fim.
const ModoEquivalente = (() => {
  const D = Desenho;
  const { criar, botao } = Ficha;
  const NOME = { R: ["resistores", "A resistência"], C: ["capacitores", "A capacitância"], L: ["indutores", "A indutância"] };
  function montar(app) {
    let leitura = null;
    let achado = {};
    let info = null; // { tipo, letra, a, b } para o filme e a conta
    let filme = null;
    let selo = null; // o que está ligado no palco
    let espera = null; // o selo de antes da mudança: volta se ainda for verdade depois de reconhecer
    let desde = 0;
    let cena = { n: 0, parte: 1, tocando: false, espera: 0 };
    let geo = null;
    let afasta = null;
    let quantas = 5;

    // ---- Ler
    function ler() {
      leitura = Leitura.rapida(app.desenho);
      achado = {};
      filme = null;
      geo = null;
      afasta = null;
      info = leitura.rede ? { tipo: leitura.tipo, letra: leitura.letra, a: leitura.a, b: leitura.b } : null;
      if (selo && selo !== "filme") espera = selo;
      selo = null;
    }
    function reconhecer() {
      achado = Leitura.reconhecer(leitura);
      if (achado.simetria && leitura.valor && achado.limpa.elementos.length > 1) {
        filme = Filme.montar({ rede: leitura.rede, a: leitura.a, b: leitura.b, lugares: lugares(), simetria: achado.simetria, nome: NOME[leitura.tipo][0] });
      }
      if (achado.infinito) {
        const { achado: celulas } = achado.infinito;
        const dentro = new Set(celulas.celulas.flat());
        achado.infinito.semEntrada = leitura.rede.elementos.every(e => dentro.has(e.id));
        geo = InfinitoTela.geometria(app.desenho, celulas, leitura.blocos[0].peca);
      }
      selo = selo || espera;
      espera = null;
      if (selo && !selosAgora().some(({ id }) => id === selo)) selo = null;
    }
    function lugares() {
      const { lida, a, b } = leitura;
      const { A, B } = app.desenho;
      const mapa = Halos.lugares(lida);
      if (A && B) {
        mapa.set(a, [A.x, A.y]);
        mapa.set(b, [B.x, B.y]);
      }
      return mapa;
    }

    // ---- Selos
    const grupos = () => achado.simetria?.grupos || [];
    const infinitoVale = () => achado.infinito && !achado.infinito.diverge && !achado.infinito.isolada && !achado.infinito.nula;
    function selosAgora() {
      const lista = [];
      const por = (id, texto, aoClicar = () => alternar(id), ligado = selo === id) => lista.push({ id, texto, ligado, clicar: aoClicar });
      if (!leitura) return lista;
      if (leitura.curto) por("curto", "Curto-circuito");
      if (leitura.aberto) por("aberto", "Aberto");
      if (achado.sobra?.length) por("sobra", "Sobra");
      if (filme && achado.serieParalelo) por("filme", "Série e paralelo", () => abrirFilme());
      const { simetria } = achado;
      if (simetria && (grupos().length || simetria.meio.length)) {
        const n = grupos().length;
        por("grupos", n ? `Simétrico: ${n} ${n === 1 ? "grupo" : "grupos"} de nós iguais` : "Simétrico: nós no meio");
      }
      if (filme && dobra() > 0) {
        const dobrado = selo === "filme" && cena.n >= dobra();
        por("dobrar", dobrado ? "Desdobrar" : "Dobrar o circuito", () => (dobrado ? fecharFilme() : abrirFilme(dobra())), dobrado);
      }
      if (achado.equilibrios?.length) por("ponte", "Ponte equilibrada");
      if (filme && !achado.serieParalelo) por("filme", "Filme da redução", () => abrirFilme());
      if (achado.infinito) {
        por("infinito", "Infinito: célula repetida");
        if (infinitoVale()) {
          if (Infinito.ehPhi(achado.infinito.valor)) por("phi", "Por que dá φ?", () => app.mostrarCartao("cartao-phi"), false);
          por("celulas", "Quantas células bastam?");
        }
      }
      if (achado.sugestao) por("continuar", "Isto se repete. Continuar até o infinito?", continuar, false);
      return lista;
    }
    const dobra = () => (filme ? filme.quadros.findIndex(quadro => quadro.regra === "simetria") : -1);
    function alternar(id) {
      selo = selo === id ? null : id;
      desde = performance.now();
      if (selo === "infinito" && geo) app.enquadrarCaixa(InfinitoTela.limites(geo, app.desenho));
      app.mostrar();
    }
    function abrirFilme(n = 0) {
      if (selo === "filme" && n === 0) return fecharFilme();
      selo = "filme";
      cena = { ...cena, n }; // fechar a ficha já mostra a tira: sem isto, ela pediria o quadro do filme anterior
      app.fecharFicha();
      irPara(n, n > 0);
      return undefined;
    }
    function fecharFilme() {
      selo = null;
      cena.tocando = false;
      app.mostrar();
    }

    // ---- Filme
    function irPara(n, comMovimento) {
      cena = { ...cena, n, parte: comMovimento && !Ciclo.parado() ? 0 : 1, espera: 0 };
      app.mostrar();
    }
    const DURACAO = { simetria: 0.9, equilibrio: 0.9 };
    function andar(dt) {
      if (cena.parte < 1) {
        cena.parte = Math.min(1, cena.parte + dt / (DURACAO[filme.quadros[cena.n].regra] || 0.75));
        return true;
      }
      if (!cena.tocando) return false;
      cena.espera += dt;
      if (cena.espera < (Ciclo.parado() ? 2.2 : 1.3)) return true;
      if (cena.n < filme.quadros.length - 1) irPara(cena.n + 1, true);
      if (cena.n === filme.quadros.length - 1 && cena.tocando) {
        cena.tocando = false;
        app.mostrar();
      }
      return true;
    }
    const tiraFilme = (() => {
      const caixa = criar("div", "tira-filme");
      const linha = criar("div", "controles");
      const voltar = botao("Voltar", () => { cena.tocando = false; irPara(Math.max(0, cena.n - 1), false); });
      const tocar = botao("Tocar", () => {
        cena.tocando = !cena.tocando;
        if (cena.tocando) irPara(cena.n >= filme.quadros.length - 1 ? 0 : cena.n + 1, true);
        else app.mostrar();
      });
      const avancar = botao("Avançar", () => { cena.tocando = false; irPara(Math.min(filme.quadros.length - 1, cena.n + 1), true); });
      const regua = criar("input", "regua");
      regua.type = "range";
      regua.min = 0;
      regua.setAttribute("aria-label", "Quadro do filme");
      regua.addEventListener("input", () => { cena.tocando = false; irPara(Number(regua.value), false); });
      const conta = criar("span", "de-quantos");
      const fechar = botao("Fechar o filme", fecharFilme);
      const frase = criar("p", "frase-tira");
      frase.setAttribute("aria-live", "polite");
      linha.append(voltar, tocar, avancar, regua, conta, fechar);
      caixa.append(frase, linha);
      return {
        caixa,
        atualizar() {
          const total = filme.quadros.length;
          regua.max = total - 1;
          regua.value = cena.n;
          conta.textContent = `${cena.n + 1} de ${total}`;
          frase.textContent = filme.quadros[cena.n].frase + (cena.n === total - 1 && total > 1 ? ` Sobrou um: ${FilmeTela.exato(filme.final, info)}${info.tipo === "C" ? " em 1/C" : ""}.` : "");
          if (info.tipo === "C" && cena.n === total - 1) frase.textContent = `${filme.quadros[cena.n].frase} Sobrou um: ${ContaEquivalente.escrever(leitura.valor, info)}.`;
          voltar.disabled = cena.n === 0;
          avancar.disabled = cena.n === total - 1;
          tocar.textContent = cena.tocando ? "Parar" : cena.n === total - 1 ? "Tocar de novo" : "Tocar";
        }
      };
    })();

    // ---- Quantas células bastam?
    const tiraCelulas = (() => {
      const caixa = criar("div", "tira-filme");
      const tela = Grafico.criar(220, "Valor entre A e B conforme o número de células, com a linha do valor infinito");
      const linha = criar("div", "controles");
      const rotulo = criar("label", "", "Células:");
      const regua = criar("input", "regua");
      regua.type = "range";
      regua.id = "regua-celulas";
      rotulo.htmlFor = regua.id;
      regua.min = 1;
      regua.max = 20;
      regua.addEventListener("input", () => { quantas = Number(regua.value); atualizar(); });
      const frase = criar("p", "frase-tira");
      frase.setAttribute("aria-live", "polite");
      const csv = botao("Baixar CSV", () => {
        const unidade = info.letra || Valores.UNIDADE[info.tipo];
        Grafico.planilha("celulas.csv", [["células", `valor (${unidade})`, "diferença para o infinito (%)"], ...valores().map((valor, n) => [n + 1, valor, 100 * Math.abs(valor / infinito() - 1)])]);
      });
      linha.append(rotulo, regua, csv);
      caixa.append(tela.canvas, linha, frase);
      const infinito = () => Nucleo.numero(achado.infinito.valor);
      const valores = () => Infinito.finitos(leitura.rede, leitura.a, leitura.b, achado.infinito, 20);
      const escreve = valor => (info.letra ? `${Numeros.formatar(valor, 5)} ${info.letra}` : Unidades.formatar(valor, Valores.UNIDADE[info.tipo], 5));
      function atualizar() {
        regua.value = quantas;
        const lista = valores();
        const alvo = infinito();
        const diferenca = 100 * Math.abs(lista[quantas - 1] / alvo - 1);
        const porcento = diferenca < 1e-10 ? "menos de 0,0000000001" : diferenca < 0.001 ? Numeros.formatar(diferenca, 2) : Unidades.simples(diferenca, 2);
        frase.textContent = `Com ${quantas} ${quantas === 1 ? "célula" : "células"}: ${escreve(lista[quantas - 1])}. A diferença para o infinito (${escreve(alvo)}) ${diferenca < 0.1 ? "já é" : "é"} de ${porcento}%.`;
        tela.pintar((g, largura, altura) => {
          const area = { x: 62, y: 26, w: largura - 90, h: altura - 66 };
          const [menor, maior] = [Math.min(...lista, alvo), Math.max(...lista, alvo)];
          const folga = (maior - menor) * 0.18 || maior * 0.1;
          const { X, Y } = Grafico.eixos(g, area, { de: 0.5, ate: 20.5, nome: "número de células", inteiro: true, marcas: [1, 5, 10, 15, 20] }, { de: menor - folga, ate: maior + folga, nome: `${info.tipo} entre A e B`, unidade: info.letra ? undefined : Valores.UNIDADE[info.tipo] });
          D.traco(g, [[area.x, Y(alvo)], [area.x + area.w, Y(alvo)]], D.LARANJA, 2, [7, 5]);
          D.letra(g, "infinitas", area.x + area.w - 4, Y(alvo) + (lista[0] > alvo ? 14 : -12), { cor: D.LARANJA, lado: "right" });
          D.traco(g, lista.map((valor, n) => [X(n + 1), Y(valor)]), "rgb(241 240 238 / .35)", 1.4);
          lista.forEach((valor, n) => D.disco(g, X(n + 1), Y(valor), n + 1 === quantas ? 6 : 3.2, n + 1 === quantas ? D.LARANJA : D.BRANCO));
        });
      }
      return { caixa, atualizar };
    })();
    function tira() {
      if (selo === "filme" && filme) return tiraFilme;
      if (selo === "celulas") return tiraCelulas;
      return null;
    }

    // Põe o bloco ∞ no fim da rede que se repete, com dois fios.
    function continuar() {
      const { portas, celulas } = achado.sugestao;
      const { lida } = leitura;
      const daUltima = app.desenho.pecas.filter(peca => celulas[0].includes(peca.id)).flatMap(Pecas.pontas);
      const daPenultima = app.desenho.pecas.filter(peca => celulas[1].includes(peca.id)).flatMap(Pecas.pontas);
      const media = lista => [0, 1].map(k => lista.reduce((soma, ponto) => soma + ponto[k], 0) / lista.length);
      const [m0, m1] = [media(daUltima), media(daPenultima)];
      const d = [m0[0] - m1[0], m0[1] - m1[1]];
      const frente = Math.abs(d[0]) >= Math.abs(d[1]) ? [Math.sign(d[0]), 0] : [0, Math.sign(d[1])];
      const longe = ponto => ponto[0] * frente[0] + ponto[1] * frente[1];
      const [p, q] = portas[0].map(no => [...lida.pontosDoNo[no]].sort((x, y) => longe(y) - longe(x))[0]);
      const alvo = Math.max(longe(p), longe(q)) + 2;
      const [p2, q2] = [p, q].map(ponto => ponto.map((valor, k) => valor + frente[k] * (alvo - longe(ponto))));
      let novo = app.desenho;
      for (const [tipo, de, ate] of [["fio", p, p2], ["fio", q, q2], ["semFim", p2, q2]]) novo = { ...novo, pecas: [...novo.pecas, Pecas.nova(novo, tipo, ...de, ...ate)] };
      const certo = Ligacoes.ler(novo);
      if (certo.erros.length || Math.hypot(p2[0] - q2[0], p2[1] - q2[1]) < 2) return app.avisar("Não há espaço livre no fim para o bloco ∞. Ponha-o com a caixinha.");
      selo = "infinito";
      desde = performance.now();
      app.trocar(novo);
      return undefined;
    }

    // ---- Palco
    function desenhar(g, dt, agora) {
      const { vista } = app;
      if (selo === "filme" && filme) {
        const mexe = andar(dt);
        FilmeTela.quadro(g, vista, filme.quadros[cena.n], cena.parte, info);
        return mexe;
      }
      const animado = !Ciclo.parado();
      const passado = animado ? (agora - desde) / 1000 : Infinity;
      let mexe = false;
      const estilo = estiloAgora(passado);
      if (selo === "infinito" && geo) {
        mexe = desenharInfinito(g, agora, passado, estilo);
      } else {
        const halos = selo === "grupos" ? desenharHalos(g) : null;
        Circuito.desenhar(g, app, estilo);
        halos?.();
        if (selo === "curto") mexe = animado && passado < 2.4;
        if (selo === "aberto") marcarAberto(g);
      }
      return mexe;
    }
    function estiloAgora(passado) {
      if (selo === "sobra") return peca => ({ apagada: achado.sobra.includes(peca.id) ? 0.22 : 1 });
      if (selo === "ponte") return peca => ({ apagada: achado.equilibrios.some(e => e.id === peca.id) ? 0.25 : 1 });
      if (selo === "curto") {
        const { lida, a } = leitura;
        const pisca = passado < 2.4 ? 0.35 + 0.65 * Math.abs(Math.cos(passado * Math.PI / 0.8)) : 1;
        const soltos = new Set(lida.elementos.map(e => e.id));
        return peca => (!soltos.has(peca.id) && lida.noDe(peca.x1, peca.y1) === a ? { cor: D.LARANJA, apagada: pisca } : { apagada: 0.5 });
      }
      if (selo === "infinito" && !geo) {
        const primeira = new Set(achado.infinito.achado.celulas.at(-1));
        return peca => (primeira.has(peca.id) ? { cor: D.LARANJA } : {});
      }
      return () => ({});
    }
    const desenharHalos = g => Halos.desenhar(g, app, grupos(), new Set(achado.simetria.meio.filter(no => no !== leitura.a && no !== leitura.b)), lugares());
    function marcarAberto(g) {
      const { lida } = leitura;
      const { vista, desenho } = app;
      const pontas = [...lida.pontas].filter(([ponto, n]) => n === 1 && ![desenho.A, desenho.B].some(t => t && Ligacoes.chave(t.x, t.y) === ponto)).map(([ponto]) => ponto.split(",").map(Number));
      const marcas = pontas.length ? pontas : [desenho.A, desenho.B].filter(Boolean).map(({ x, y }) => [x, y]);
      for (const [x, y] of marcas) {
        const [px, py] = vista.paraTela(x, y);
        D.anel(g, px, py, 20, D.LARANJA, 2.2, null, [5, 4]);
        D.letra(g, "falta ligação", px, py - 32, { cor: D.LARANJA });
      }
    }
    function desenharInfinito(g, agora, passado, estilo) {
      const { infinito } = achado;
      const k = infinito.achado.razao;
      const vale = k.igual(Nucleo.Fracao.de(1)) ? "X" : `${k.baixo === 1n ? k : `(${k})·`}X`;
      let alvo = app;
      if (afasta !== null) {
        const parte = (agora - afasta) / 1800;
        if (parte >= 1 || Ciclo.parado()) afasta = null;
        else {
          const sai = 1.5 * Math.sin(Math.PI * parte) ** 2;
          const [dx, dy] = geo.dir.map(valor => -valor * sai);
          const vai = terminal => (terminal && geo.paraUV([terminal.x, terminal.y])[0] < geo.primeira + geo.w - 0.1 ? { x: terminal.x + dx, y: terminal.y + dy } : terminal);
          const desenho = { ...app.desenho, A: vai(app.desenho.A), B: vai(app.desenho.B), pecas: app.desenho.pecas.map(peca => (geo.daPrimeira.has(peca.id) ? Pecas.mover(peca, dx, dy) : peca)) };
          alvo = { ...app, desenho, saltos: app.saltos, escolhida: null, sobre: null, lida: Ligacoes.ler(desenho), vista: app.vista };
          alvo.lida.erros = [];
        }
      }
      Circuito.desenhar(g, alvo, peca => (geo.escondidas.has(peca.id) ? { esconde: true } : estilo(peca)));
      const serve = infinitoVale();
      InfinitoTela.desenhar(g, app.vista, geo, passado, { k: infinito.achado.razao.numero, vale, explicar: serve, rotulo: (peca, vezes) => rotuloVezes(peca, vezes) });
      return afasta !== null || (passado < 2 && !Ciclo.parado());
    }
    // O valor da peça na célula seguinte. No capacitor, o inverso é que cresce.
    function rotuloVezes(peca, vezes) {
      const tipo = Pecas.TIPOS[peca.tipo].valor;
      if (!tipo) return "";
      const fator = Nucleo.Fracao.de(String(Number(vezes.toPrecision(12))));
      const valor = Valores.fracao(peca.valor);
      return Valores.rotulo(tipo === "C" ? valor.sobre(fator) : valor.vezes(fator), tipo, peca.valor.letra);
    }

    // ---- Texto
    const nomeAB = () => `${leitura.tipo || "R"}<sub>${leitura.daBateria ? "eq" : "AB"}</sub>`;
    function numero() {
      if (!leitura || leitura.erro) return "";
      if (leitura.curto) return "Curto-circuito";
      if (leitura.aberto) return "Sem caminho entre A e B";
      if (leitura.blocos.length) {
        const { infinito } = achado;
        if (!infinito) return "";
        if (infinito.diverge) return leitura.tipo === "C" ? `${nomeAB()} = 0` : `${nomeAB()} infinita`;
        if (infinito.isolada) return "Sem caminho entre A e B";
        if (infinito.nula) return leitura.tipo === "C" ? `${nomeAB()} infinita` : `${nomeAB()} = 0`;
        return escrito(Valores.comRaiz(infinito.valor, leitura.tipo, leitura.letra));
      }
      return escrito(Valores.mostrar(leitura.valor, leitura.tipo, leitura.letra));
    }
    const escrito = ({ exato, perto }) => (exato ? `${nomeAB()} = ${exato}${perto ? ` <small>≈ ${perto}</small>` : ""}` : `${nomeAB()} ≈ ${perto}`);

    // { texto, destaque } para o canto do palco; erro: em vermelho, na dica.
    function erro() {
      if (!leitura) return "";
      if (leitura.erro) return leitura.erro;
      return achado.semCelula ? Mensagens.semCelula : "";
    }
    function frase() {
      if (selo === "grupos") return fraseDosGrupos();
      if (selo === "ponte") return fraseDaPonte();
      if (selo === "curto") return { texto: "Um caminho sem resistência liga A a B. Toda a corrente passa por ele, e o resto do circuito não importa." };
      if (selo === "sobra") return { texto: "As partes apagadas não estão em nenhum caminho de A até B: não passa corrente nelas." };
      if (selo === "aberto") return { texto: "Nenhum caminho leva de A até B. Ligue as pontas marcadas." };
      if (selo === "infinito") {
        if (!geo) return { texto: "A célula em laranja se repete. As células não estão em fila igual, por isso o desenho não continua sozinho; a conta vale do mesmo jeito." };
        const { infinito } = achado;
        if (infinito.diverge) return { texto: "A soma cresce sem parar: resistência infinita." };
        if (infinito.isolada) return { texto: "O que vem depois não chega à entrada." };
        if (infinito.nula) return { texto: "Com infinitos caminhos em paralelo, a resistência vai a zero." };
      }
      return null;
    }
    function fraseDosGrupos() {
      const lista = grupos();
      const soma = filme && FilmeTela.somaEmFila(filme, info);
      const { meio } = achado.simetria;
      const doMeio = meio.filter(no => no !== leitura.a && no !== leitura.b).length;
      const noMeio = doMeio ? ` ½: o potencial ${doMeio === 1 ? "deste nó" : "destes nós"} é a média de A e B.` : "";
      if (!lista.length) return { texto: noMeio.trim(), destaque: soma };
      return { texto: Halos.frase(lista) + noMeio, destaque: soma };
    }
    function fraseDaPonte() {
      const [meio] = achado.equilibrios;
      const quatro = Reconhecer.proporcao(achado.limpa, leitura.a, leitura.b, meio);
      if (!quatro) return { texto: "As duas pontas do componente apagado têm o mesmo potencial: não passa corrente nele. Não é simetria, é equilíbrio." };
      const [r1, r2, r3, r4] = quatro.map(e => Valores.rotulo(e.valor, e.tipo, leitura.letra));
      return { texto: "Os dois nós do meio têm o mesmo potencial por causa da proporção, e não por simetria. No componente apagado não passa corrente.", destaque: leitura.tipo === "C" ? `${r2} / ${r1} = ${r4} / ${r3}` : `${r1} / ${r2} = ${r3} / ${r4}` };
    }

    // ---- Conta
    function conta(caixa) {
      const diz = texto => caixa.append(criar("p", "", texto));
      if (!leitura || leitura.erro) return diz(leitura?.erro || "");
      if (leitura.curto) return diz("A e B estão no mesmo nó: um caminho sem resistência liga os dois.");
      if (leitura.aberto) return diz("Não há caminho de componentes entre A e B, e por isso não há equivalente para calcular.");
      if (achado.semCelula) return diz(Mensagens.semCelula);
      if (achado.infinito) return ContaInfinito.montar(caixa, achado.infinito, info, { afastarCelula });
      if (filme && leitura.daBateria) diz("Aqui, A é o polo positivo da fonte, e B é o negativo.");
      if (filme) return ContaEquivalente.montar(caixa, filme, info, n => {
        abrirFilme(n);
        app.verPalco();
      });
      if (leitura.valor) return diz(`Só há um componente entre A e B: o equivalente é ele mesmo, ${ContaEquivalente.escrever(leitura.valor, info)}.`);
      return undefined;
    }
    function afastarCelula() {
      if (selo !== "infinito") {
        alternar("infinito");
        desde = -1e9;
      }
      afasta = performance.now();
      app.verPalco();
      app.pedir();
    }
    // Com 1 V entre A e B não há fonte: a ficha só diz se passa corrente.
    function leituras(peca) {
      if (achado.sobra?.includes(peca.id)) return [`Não passa corrente: esta peça não está em nenhum caminho entre ${leitura.daBateria ? "os polos da fonte" : "A e B"}.`];
      if (achado.equilibrios?.some(e => e.id === peca.id)) return ["Não passa corrente: as duas pontas têm o mesmo potencial."];
      return [];
    }

    return {
      ler, reconhecer, selos: selosAgora, tira, desenhar, numero, erro, frase, conta, leituras,
      ligado: () => selo !== null,
      // Há um equivalente que diz algo além da própria peça?
      vale: () => Boolean(leitura && !leitura.erro && !leitura.curto && !leitura.aberto && leitura.rede?.elementos.length > 1),
      titulo: () => (leitura?.daBateria ? "Equivalente visto pela fonte" : "Equivalente entre A e B"),
      dica: () => (selo === "filme" ? "O desenho original volta quando o filme fecha." : ""),
      soOlhar: () => selo === "filme",
      fecharTudo() { selo = espera = null; cena.tocando = false; },
      ligar(id) {
        if (id === "simetrico" && (grupos().length || achado.simetria?.meio.length)) alternar("grupos");
        else if (id === "infinito" && achado.infinito) alternar("infinito");
        else if (id === "ponte" && achado.equilibrios?.length) alternar("ponte");
      },
      limites: () => (selo === "infinito" && geo ? InfinitoTela.limites(geo, app.desenho) : null)
    };
  }
  return { montar };
})();

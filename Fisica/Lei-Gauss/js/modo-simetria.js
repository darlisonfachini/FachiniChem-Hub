// Modo 2: corpos em camadas, a gaussiana que se arrasta e os gráficos de E e de V.
const ModoSimetria = (() => {
  const Cm = Camadas;
  const D = Desenho;
  const { criar, botao } = Ficha;
  const { max, min, abs, floor, log10, round } = Math;
  const TIPOS = {
    volume: { nome: "Carga no volume", nova: () => ({ rho: 1e-6, n: 0 }) },
    casca: { nome: "Casca com carga", nova: () => ({ sigma: 1e-7 }) },
    condutor: { nome: "Condutor", nova: () => ({ carga: 0 }) },
    vazio: { nome: "Vazio", nova: () => ({}) }
  };
  const FIGURAS = {
    esfera: '<circle cx="17" cy="13" r="9.5"/><circle cx="17" cy="13" r="3.5"/>',
    cilindro: '<path d="M10 4v18M24 4v18"/><ellipse cx="17" cy="4.5" rx="7" ry="2.3"/><path d="M10 22c0 3 14 3 14 0" />',
    plano: '<path d="M13 3v20M21 3v20M17 6v3M17 12v3M17 18v3"/>',
    volume: '<circle cx="17" cy="13" r="10"/><path d="M13 10h4M15 8v4M18 15h4M20 13v4"/>',
    casca: '<circle cx="17" cy="13" r="8.5" stroke-width="4.5"/>',
    condutor: '<circle cx="17" cy="13" r="7.5" stroke-width="7" stroke="#8a8681"/><circle cx="17" cy="13" r="11"/><circle cx="17" cy="13" r="4"/>',
    vazio: '<circle cx="17" cy="13" r="9.5" stroke-dasharray="3 4.5"/>',
    pontual: '<circle cx="17" cy="13" r="10" stroke-dasharray="2 4"/><circle cx="17" cy="13" r="3" fill="currentColor"/>'
  };
  const RAIO = [1e-4, 1];

  function montar(app) {
    const camada = criar("div", "camada-simetria");
    const canvas = criar("canvas");
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "img");
    camada.append(canvas);
    const g = canvas.getContext("2d");
    let [largura, altura] = [900, 600];
    let resposta = null;
    let selo = null;
    let medidas = null;
    let areas = null; // { E, V }, com X de cada gráfico
    const corpo = () => app.estado.simetria;
    const placas = () => corpo().geometria === "placas";
    const redondo = () => ["esfera", "cilindro"].includes(corpo().geometria);
    const letra = () => (redondo() ? "r" : "x");
    const unidade = () => Cm.GEOMETRIAS[corpo().geometria].unidade;
    const carga = valor => Unidades.formatar(abs(valor) < 1e-24 ? 0 : valor, unidade(), 4);
    const metros = valor => Unidades.comprimento(valor, 3);
    const alcance = () => Cm.alcance(corpo());
    const passo = () => 10 ** floor(log10(alcance() / 60));
    // A gaussiana anda em números redondos e não sai do desenho.
    const encaixa = r => {
      const p = passo();
      const [menor, maior] = [placas() ? -alcance() : p, alcance()];
      return Number((round(max(menor, min(maior, r)) / p) * p).toPrecision(6));
    };
    const trocar = (extra, op) => app.trocar("simetria", { ...corpo(), ...extra }, op);

    function mudou() {
      resposta = Cm.resolver(corpo());
      if (selo && !selosAgora().some(({ id }) => id === selo)) selo = null;
      app.pedir();
    }

    // ---- Desenho
    function repartir() {
      if (app.estreito()) {
        return { corte: { x: 0, y: 0, w: largura, h: 276 }, E: { x: 58, y: 306, w: largura - 74, h: 160 }, V: { x: 58, y: 508, w: largura - 74, h: 150 } };
      }
      const corte = { x: 0, y: 0, w: round(largura * 0.46), h: altura - 120 };
      const [x, w] = [corte.w + 72, largura - corte.w - 96];
      const h = (altura - 126) / 2;
      return { corte, E: { x, y: 36, w, h }, V: { x, y: 36 + h + 42, w, h } };
    }
    function desenhar() {
      const d = min(devicePixelRatio || 1, 2);
      g.setTransform(d, 0, 0, d, 0, 0);
      pintar(g);
      return false;
    }
    function pintar(tela) {
      tela.fillStyle = D.FUNDO;
      tela.fillRect(0, 0, largura, altura);
      const partes = repartir();
      medidas = Corte.medidas(partes.corte, corpo(), alcance());
      if (resposta.erro) return;
      const r = corpo().gaussiana;
      Corte.desenhar(tela, medidas, corpo(), resposta, { r, escolhida: app.escolhida, selo });
      areas = { E: grafico(tela, partes.E, "E", "N/C", Cm.E, partes.V.y), V: grafico(tela, partes.V, "V", "V", (resp, onde) => Cm.V(resp, onde)) };
    }
    // Amostras por trecho, para os degraus não ganharem risco vertical.
    function curvas(de, ate, quantos = 90) {
      return resposta.trechos.filter(t => t.ate > de && t.de < ate).map(t => {
        const [a, b] = [max(de, t.de), min(ate, t.ate)];
        return { t, a, b, xs: Array.from({ length: quantos + 1 }, (_, k) => a + (b - a) * k / quantos) };
      });
    }
    // Perto de uma carga no centro, E e V crescem sem limite: a escala ignora essa ponta.
    const cortaEm = () => (corpo().geometria === "esfera" && corpo().pontual ? 0.3 * min(corpo().camadas[0]?.r || Infinity, 0.6 * alcance()) : 0);
    function grafico(tela, area, nome, unidadeY, valorEm) {
      const ate = alcance();
      const de = placas() ? -ate : 0;
      const emMm = ate < 0.03;
      const fator = emMm ? 1e3 : 100;
      const partes = curvas(de, ate);
      const inicio = cortaEm();
      const comeca = corpo().geometria === "esfera" && corpo().pontual ? 1e-3 * ate : de;
      const valor = (t, x) => (nome === "E" ? t.E(x) : t.V(x));
      const amostras = partes.flatMap(({ t, xs }) => xs.filter(x => x >= inicio || placas()).map(x => valor(t, x)));
      const [menor, maior] = Grafico.faixa(amostras, 0.14);
      const e = Grafico.eixos(tela, area, { de: de * fator, ate: ate * fator, nome: letra(), unidade: emMm ? "mm" : "cm", inteiro: true }, { de: menor, ate: maior, nome, unidade: unidadeY }, { semNumerosX: nome === "E" });
      const X = x => e.X(x * fator);
      for (const r of resposta.raios) if (r > de) D.traco(tela, [[X(r), area.y], [X(r), area.y + area.h]], "rgb(241 240 238 / .28)", 1, [3, 4]);
      if (nome === "V") D.letra(tela, resposta.referencia === Infinity ? "V = 0 no infinito" : `V = 0 em ${letra()} = ${metros(resposta.referencia)}`, area.x + area.w, area.y - 13, { cor: D.SUAVE, tamanho: 12.5, lado: "right" });
      for (const { t, xs } of partes) Grafico.curva(tela, area, xs.filter(x => x >= comeca).map(x => [X(x), max(area.y - 30, min(area.y + area.h + 30, e.Y(valor(t, x))))]), { cor: D.LARANJA, traco: [] }, 2.6);
      if (nome === "E") {
        // Degrau: a ponta de dentro aberta, a de fora cheia.
        for (const r of resposta.raios) {
          const [antes, depois] = [Cm.E(resposta, r, -1), Cm.E(resposta, r, 1)];
          if (abs(antes - depois) < 1e-6 * (maior - menor)) continue;
          D.anel(tela, X(r), e.Y(antes), 4.2, D.LARANJA, 2, D.FUNDO);
          D.disco(tela, X(r), e.Y(depois), 4.8, D.LARANJA);
        }
      }
      const x = corpo().gaussiana;
      D.traco(tela, [[X(x), area.y - 4], [X(x), area.y + area.h]], "rgb(255 155 113 / .75)", 1.8, [6, 5]);
      const y = max(area.y, min(area.y + area.h, e.Y(valorEm(resposta, x))));
      D.disco(tela, X(x), y, 7, D.FUNDO);
      D.disco(tela, X(x), y, 5.5, D.BRANCO);
      return { area, Xinverso: pixel => e.Xinverso(pixel) / fator };
    }

    // ---- Gestos
    let gesto = null;
    const lugar = evento => {
      const quadro = canvas.getBoundingClientRect();
      return [evento.clientX - quadro.left, evento.clientY - quadro.top];
    };
    const noGrafico = (x, y) => [areas?.E, areas?.V].find(cada => cada && x > cada.area.x - 12 && x < cada.area.x + cada.area.w + 12 && y > cada.area.y - 10 && y < cada.area.y + cada.area.h + 22);
    function alvoEm(x, y, dedo) {
      if (noGrafico(x, y)) return { tipo: "grafico", onde: noGrafico(x, y) };
      const folga = dedo ? 26 : 14;
      const { px, cy, meia, area } = medidas;
      const r = corpo().gaussiana;
      const [ax, ay] = medidas.alca(r);
      if (Math.hypot(ax - x, ay - y) < folga + 8) return { tipo: "gaussiana" };
      if (x > area.x + area.w || y > area.y + area.h) return null;
      const longe = medidas.raioEm(x, y);
      if (corpo().geometria === "esfera" && corpo().pontual && longe * px < 16) return { tipo: "peca", id: "pontual" };
      if (abs(longe - r) * px < folga && (redondo() || abs(y - cy) < meia * 0.4)) return { tipo: "gaussiana" };
      if (placas()) return abs(y - cy) < meia && abs(abs(longe) - corpo().distancia / 2) * px < 20 ? { tipo: "peca", id: "placas" } : null;
      if (!redondo() && abs(y - cy) > meia) return null;
      // Uma casca é fina: vale clicar perto dela.
      const casca = corpo().camadas.findIndex(cada => cada.tipo === "casca" && abs(cada.r - longe) * px < 10);
      const n = casca >= 0 ? casca : corpo().camadas.findIndex(cada => longe <= cada.r);
      return n >= 0 ? { tipo: "peca", id: `k${n}` } : null;
    }
    canvas.addEventListener("pointerdown", evento => {
      if (evento.button) return;
      const [x, y] = lugar(evento);
      const alvo = alvoEm(x, y, evento.pointerType === "touch");
      gesto = { x, y, alvo, moveu: false };
      canvas.setPointerCapture(evento.pointerId);
      if (alvo?.tipo === "grafico") levar(x, y);
    });
    function levar(x, y) {
      const r = gesto.alvo.tipo === "grafico" ? gesto.alvo.onde.Xinverso(x) : medidas.raioEm(x, y);
      trocar({ gaussiana: encaixa(r) }, { guardar: false });
    }
    canvas.addEventListener("pointermove", evento => {
      const [x, y] = lugar(evento);
      if (!gesto) {
        const alvo = alvoEm(x, y, false);
        canvas.style.cursor = !alvo ? "default" : alvo.tipo === "peca" ? "pointer" : alvo.tipo === "grafico" ? "ew-resize" : "move";
        return;
      }
      if (!gesto.moveu && Math.hypot(x - gesto.x, y - gesto.y) < 4) return;
      gesto.moveu = true;
      if (gesto.alvo && gesto.alvo.tipo !== "peca") levar(x, y);
    });
    canvas.addEventListener("pointerup", () => {
      const feito = gesto;
      gesto = null;
      if (!feito) return;
      if (feito.alvo && feito.alvo.tipo !== "peca" && (feito.moveu || feito.alvo.tipo === "grafico")) app.trocar("simetria", corpo());
      else if (!feito.moveu) {
        if (!feito.alvo) app.soltarEscolha();
        else app.abrirFicha(feito.alvo.tipo === "gaussiana" ? "g" : feito.alvo.id);
      }
    });
    canvas.addEventListener("pointercancel", () => { gesto = null; });
    canvas.addEventListener("touchend", evento => evento.cancelable && evento.preventDefault());
    canvas.addEventListener("keydown", evento => {
      if (evento.key === "Enter") {
        evento.preventDefault();
        app.abrirFicha("g", true);
      } else tecla(evento, "g");
    });
    // As setas mudam o raio da gaussiana ou da camada. Shift anda mais.
    function tecla(evento, id) {
      const lado = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[evento.key];
      if (!lado) return;
      evento.preventDefault();
      const anda = lado * passo() * (evento.shiftKey ? 5 : 1);
      if (id === "g") trocar({ gaussiana: encaixa(corpo().gaussiana + anda) });
      else if (/^k\d$/.test(id)) {
        const n = Number(id[1]);
        const [menor, maior] = limitesDe(n);
        const r = Number((corpo().camadas[n].r + anda).toPrecision(6));
        if (r >= menor && r <= maior) mudarCamada(n, { r });
      }
    }

    // ---- Montar o corpo
    function mudarCamada(n, extra) {
      trocar({ camadas: corpo().camadas.map((cada, k) => (k === n ? { ...cada, ...extra } : cada)) });
    }
    // Entre a camada de antes e a de depois.
    function limitesDe(n) {
      const { camadas, geometria } = corpo();
      const antes = camadas[n - 1]?.r || 0;
      const menor = n === 0 && geometria === "plano" && camadas[0].tipo === "casca" ? 0 : Number((antes + RAIO[0]).toPrecision(8));
      return [menor, camadas[n + 1] ? Number((camadas[n + 1].r - RAIO[0]).toPrecision(8)) : RAIO[1]];
    }
    function porCamada(tipo) {
      if (placas()) return app.avisar("As duas placas são um exemplo pronto. Escolha Esfera, Cilindro ou Plano para montar em camadas.");
      const { camadas, geometria, pontual } = corpo();
      if (camadas.length >= Cm.MAXIMO) return app.avisar(`São até ${Cm.MAXIMO} camadas. Apague uma para pôr outra.`);
      if (tipo === "condutor" && geometria === "esfera" && pontual && !camadas.length) return app.avisar("A carga do centro precisa de um espaço: ponha um Vazio antes do condutor.");
      const ultimo = camadas.at(-1)?.r || 0;
      const grossura = ultimo - (camadas.at(-2)?.r || 0) || 0.02;
      const naOrigem = geometria === "plano" && tipo === "casca" && !camadas.length;
      const r = naOrigem ? 0 : Number(min(RAIO[1], ultimo + max(0.002, min(0.05, grossura))).toPrecision(4));
      if (!naOrigem && r <= ultimo) return app.avisar("Não há mais espaço: o corpo já chega a 1 m.");
      trocar({ camadas: [...camadas, { tipo, r, ...TIPOS[tipo].nova() }] });
      return app.abrirFicha(`k${camadas.length}`);
    }
    function mudarGeometria(geometria) {
      if (geometria === corpo().geometria) return;
      let { camadas, gaussiana } = corpo();
      if (placas()) camadas = [{ tipo: "casca", r: 0, sigma: corpo().sigma1 || 1e-6 }];
      // Uma placa em x = 0 não existe na esfera nem no cilindro: vira uma casca pequena.
      if (geometria !== "plano" && camadas[0]?.r === 0) camadas = [{ ...camadas[0], r: camadas[1] ? camadas[1].r / 2 : 0.05, sigma: camadas[0].sigma }, ...camadas.slice(1)];
      gaussiana = max(0.001, abs(gaussiana));
      trocar({ geometria, camadas, gaussiana, referencia: null });
    }
    function porPontual() {
      if (corpo().geometria !== "esfera") return app.avisar("A carga no centro só vale na esfera.");
      if (!corpo().pontual) {
        if (corpo().camadas[0]?.tipo === "condutor") return app.avisar("A carga do centro precisa de um espaço: ponha um Vazio antes do condutor.");
        trocar({ pontual: 1e-9 });
      }
      return app.abrirFicha("pontual");
    }
    function apagar(id) {
      if (id === "pontual") trocar({ pontual: 0 });
      else if (/^k\d$/.test(id)) {
        const n = Number(id[1]);
        const camadas = corpo().camadas.filter((_, k) => k !== n);
        if (Cm.conferir({ ...corpo(), camadas })) return app.avisar("Sem esta camada, a carga do centro ficaria dentro do metal. Apague antes a carga ou o condutor.");
        app.escolhida = null;
        app.ficha = false;
        trocar({ camadas });
      }
      return undefined;
    }

    const ficha = FichasSimetria.criar({
      TIPOS, corpo, redondo, placas, trocar, mudarCamada, limitesDe, apagar, carga, metros,
      resposta: () => resposta, dentro: r => dentro(r), campoEscrito: r => campoEscrito(r), potencial: r => potencial(r)
    });

    // ---- Leituras
    const limpo = (valor, maior) => (abs(valor) < 1e-13 * maior ? 0 : valor);
    const maiorCarga = () => max(1e-30, ...resposta.faces.map(face => abs(face.carga)), ...resposta.trechos.filter(t => t.carga).flatMap(t => [abs(t.fixa), t.ate < Infinity ? abs(t.carga(t.ate)) : 0]));
    function dentro(r) {
      if (!placas()) return limpo(Cm.dentro(resposta, r), maiorCarga());
      return resposta.faces.reduce((soma, face) => soma + (face.r <= r ? face.carga : 0), 0);
    }
    function maiorE() {
      let maior = 1e-30;
      for (const x of resposta.raios) maior = max(maior, abs(Cm.E(resposta, x, -1)), abs(Cm.E(resposta, x, 1)));
      return maior;
    }
    // Em cima de uma superfície com carga, E tem dois valores.
    function campoEscrito(r) {
      const [a, b] = [-1, 1].map(lado => limpo(Cm.E(resposta, r, lado), maiorE()));
      return abs(a - b) > 1e-6 * maiorE() ? `de ${Unidades.formatar(a, "N/C", 4)} a ${Unidades.formatar(b, "N/C", 4)}` : Unidades.formatar(b, "N/C", 4);
    }
    const potencial = r => {
      const V = Cm.V(resposta, r);
      return Number.isFinite(V) ? Unidades.formatar(abs(V) < 1e-9 ? 0 : V, "V", 4) : "sem limite";
    };

    // ---- Selos
    const alternar = id => { selo = selo === id ? null : id; app.mostrar(); };
    function selosAgora() {
      if (resposta.erro) return [];
      const lista = [];
      const por = (id, texto, dito) => lista.push({ id, texto, dito, ligado: selo === id, clicar: () => alternar(id) });
      const total = limpo(resposta.total, maiorCarga());
      const temCarga = placas() ? corpo().sigma1 || corpo().sigma2 : maiorCarga() > 1e-29;
      if (!temCarga) return [];
      por("total", `Carga total${unidade() === "C" ? "" : unidade() === "C/m" ? " por metro" : " por área"}: ${carga(total)}`, total && corpo().geometria === "esfera" ? "Fora do corpo, o campo é igual ao de uma carga pontual com esta carga, no centro." : total && corpo().geometria === "cilindro" ? "Fora do corpo, o campo é igual ao de um fio fino com esta carga por metro." : total ? "Fora do corpo, o campo não muda com a distância: as linhas não se abrem." : "A carga total é zero.");
      if (!total) por("fora", "Fora, E = 0", "A gaussiana que envolve tudo tem carga total zero. Com esta simetria, isso obriga E = 0 em cada ponto dela.");
      const metais = corpo().camadas.flatMap(({ tipo }, n) => (tipo === "condutor" ? [n] : []));
      if (metais.length) {
        const ditos = metais.map(n => {
          const faces = resposta.faces.filter(face => face.camada === n);
          const interna = faces.find(face => face.qual === "interna");
          const externa = faces.find(face => face.qual === "externa");
          const V = potencial((resposta.trechos.find(t => t.camada === n).de + corpo().camadas[n].r) / 2);
          const qual = metais.length > 1 ? `Até ${metros(corpo().camadas[n].r)}: ` : "";
          return `${qual}${interna ? `na face interna ficam ${carga(interna.carga)}, que cancelam a carga de dentro; na externa, ${carga(externa.carga)}` : `toda a carga fica na face de fora, ${carga(externa.carga)}`}. No metal, V é constante: ${V}.`;
        });
        por("condutor", "Condutor: E = 0 no metal", ditos.map(dito => dito[0].toUpperCase() + dito.slice(1)).join(" "));
      }
      if (resposta.faces.some(face => abs(face.carga) > 1e-12 * maiorCarga())) por("degrau", "Degrau em E", "Ao atravessar uma superfície com carga, E salta σ/ε₀. No gráfico, a ponta aberta é o valor de dentro, e a cheia, o de fora. V não salta.");
      if (resposta.referencia !== Infinity) por("zero", "V = 0 é uma escolha", corpo().geometria === "cilindro" ? "Um cilindro sem fim tem carga sem fim: V cresce sem parar com a distância, e o zero não pode ficar no infinito. Escolha onde ele fica, no alto." : "Com um plano sem fim, V muda sem parar com a distância, e o zero não pode ficar no infinito. Escolha onde ele fica, no alto.");
      return lista;
    }

    // ---- Barra: onde V = 0, e a planilha
    const barra = criar("div", "do-modo");
    const rotuloZero = criar("label", "", "V = 0 em:");
    const zeros = criar("select");
    zeros.addEventListener("change", () => trocar({ referencia: Number(zeros.value) }));
    rotuloZero.append(zeros);
    barra.append(rotuloZero, botao("Baixar CSV", baixar));
    function mostrarBarra() {
      const mostra = resposta.referencia !== Infinity && resposta.raios?.length > 1;
      rotuloZero.hidden = !mostra;
      if (!mostra) return barra;
      const nomes = resposta.raios.map(r => `${letra()} = ${metros(r)}`);
      if ([...zeros.options].map(opcao => opcao.text).join() !== nomes.join()) zeros.replaceChildren(...resposta.raios.map((r, n) => new Option(nomes[n], r)));
      zeros.value = resposta.referencia;
      return barra;
    }
    function baixar() {
      const comeco = corpo().pontual && corpo().geometria === "esfera" ? 0.01 * alcance() : placas() ? -alcance() : 0;
      const linhas = curvas(comeco, alcance(), 80).flatMap(({ t, xs }) => xs.map(x => [x * 100, t.E(x), t.V(x)]));
      Grafico.planilha("campo-e-potencial.csv", [[`${letra()} (cm)`, "E (N/C)", "V (V)"], ...linhas]);
    }

    const CAIXAS = () => [
      ["Corpo", [["esfera", "Esfera", "E"], ["cilindro", "Cilindro infinito", "L"], ["plano", "Plano", "P"]].map(([id, nome, tecla]) => ({ id, nome, tecla, figura: FIGURAS[id], ligada: corpo().geometria === id, clicar: () => mudarGeometria(id) }))],
      ["Camadas", [["volume", "Q"], ["casca", "C"], ["condutor", "M"], ["vazio", "Z"]].map(([id, tecla]) => ({ id, nome: TIPOS[id].nome, tecla, figura: FIGURAS[id], clicar: () => porCamada(id) }))],
      ["Centro", [{ id: "pontual", nome: "Carga no centro", tecla: "+", figura: FIGURAS.pontual, ligada: corpo().geometria === "esfera" && Boolean(corpo().pontual), clicar: porPontual }]]
    ];
    const vazio = () => !placas() && !corpo().camadas.length && !(corpo().geometria === "esfera" && corpo().pontual);
    function descreverCamada(cada, n) {
      return `Camada ${n + 1}: ${TIPOS[cada.tipo].nome}, até ${metros(cada.r)}`;
    }
    const centroDaCamada = n => {
      const { camadas } = corpo();
      const meio = camadas[n].tipo === "casca" ? camadas[n].r : ((camadas[n - 1]?.r || 0) + camadas[n].r) / 2;
      return redondo() ? [medidas.cx - meio * medidas.px * 0.8, medidas.cy + meio * medidas.px * 0.6] : [medidas.cx - meio * medidas.px, medidas.cy + medidas.meia * 0.7];
    };

    return {
      camada, mudou, desenhar, ficha, apagar, tecla, caixas: CAIXAS,
      selos: selosAgora,
      frase: () => selosAgora().find(({ id }) => id === selo)?.dito || "",
      numero: () => (resposta.erro || vazio() ? "" : `<small>em ${letra()} = ${metros(corpo().gaussiana)}, E:</small> ${campoEscrito(corpo().gaussiana)}`),
      erro: () => resposta.erro || "",
      dica: () => (vazio() ? "O corpo está vazio. Ponha uma camada com as caixinhas." : `Arraste o tracejado, no corte ou nos gráficos. Carga de dentro: ${carga(dentro(corpo().gaussiana))}`),
      barra: mostrarBarra,
      medir(w, h) {
        [largura, altura] = [w, h];
        const d = min(devicePixelRatio || 1, 2);
        canvas.width = round(w * d);
        canvas.height = round(h * d);
        medidas = Corte.medidas(repartir().corte, corpo(), alcance());
      },
      mostrar() {
        medidas = Corte.medidas(repartir().corte, corpo(), alcance());
        canvas.setAttribute("aria-label", `${Cm.GEOMETRIAS[corpo().geometria].nome} em corte, com os gráficos de E e de V. As setas movem a superfície gaussiana; Enter abre a ficha dela.`);
      },
      alvos: () => [
        ...(corpo().geometria === "esfera" && corpo().pontual ? [{ id: "pontual", lugar: [medidas.cx, medidas.cy], rotulo: `Carga no centro: ${Unidades.formatar(corpo().pontual, "C", 4)}` }] : []),
        ...(placas() ? [{ id: "placas", lugar: [medidas.cx - corpo().distancia / 2 * medidas.px, medidas.cy], rotulo: "Duas placas" }] : corpo().camadas.map((cada, n) => ({ id: `k${n}`, lugar: centroDaCamada(n), rotulo: descreverCamada(cada, n) }))),
        { id: "g", lugar: medidas.alca(corpo().gaussiana), rotulo: `Superfície gaussiana em ${metros(corpo().gaussiana)}` }
      ],
      lista: () => (resposta.erro ? [resposta.erro] : [Cm.GEOMETRIAS[corpo().geometria].nome, ...corpo().camadas.map(descreverCamada), `Gaussiana em ${letra()} = ${metros(corpo().gaussiana)}: carga de dentro ${carga(dentro(corpo().gaussiana))}, E ${campoEscrito(corpo().gaussiana)}, V ${potencial(corpo().gaussiana)}`]),
      centroDe: id => (id === "g" ? medidas.alca(corpo().gaussiana) : id === "pontual" ? [medidas.cx, medidas.cy] : id === "placas" ? [medidas.cx, medidas.cy] : corpo().camadas[id[1]] ? centroDaCamada(Number(id[1])) : null),
      existe: id => id === "g" || (id === "pontual" ? Boolean(corpo().pontual) && corpo().geometria === "esfera" : id === "placas" ? placas() : Boolean(corpo().camadas[id.slice(1)])),
      fecharTudo() { selo = null; },
      preparar() {},
      conta: caixa => ContaSimetria.montar(caixa, corpo(), resposta, { r: corpo().gaussiana, dentro, carga, metros, letra: letra(), campo: campoEscrito, potencial, vazio: vazio() }),
      imagem: tela => pintar(tela)
    };
  }
  return { montar };
})();

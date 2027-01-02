// Modo 1: a casca em 3D, as cargas, o medidor e as linhas de campo.
const ModoSuperficie = (() => {
  const S = Superficie;
  const { criar } = Ficha;
  const { suave, parado } = Ciclo;
  const { LARANJA, AZUL } = Desenho;
  const CARGAS = 8;
  const LIMITE = 0.3; // m, para cada coordenada
  const [ONDA, FORMA] = [600, 500]; // ms
  const FORMAS = [["esfera", "Esfera", "E", '<circle cx="17" cy="13" r="9"/><path d="M8 13c2 4 16 4 18 0"/>'], ["cubo", "Cubo", "C", '<path d="M9 9h12v12H9zM9 9l4-4h12v12l-4 4M21 9l4-4"/>'], ["cilindro", "Cilindro", "L", '<ellipse cx="17" cy="6.5" rx="8" ry="2.8"/><path d="M9 6.5v13c0 4 16 4 16 0v-13"/>'], ["massinha", "Massinha", "M", '<path d="M10 7c4-5 9 0 13 1s5 7 0 11-9 1-12 1-6-3-5-6 2-4 4-7z"/>']];
  const PADRAO = { esfera: 0.1, massinha: 0.1, cilindro: 0.09, cubo: 0.18 };
  const nC = valor => `${valor > 0 ? "+" : ""}${Unidades.paraCampo(valor * 1e9, 4)} nC`;
  const cm = valor => `${Unidades.paraCampo(valor * 100, 4)} cm`;
  const fluxoEscrito = valor => (Math.abs(valor) < 1e-8 ? "0" : Numeros.formatar(valor, 4));

  function montar(app) {
    const camada = criar("div", "camada-3d");
    const canvas = criar("canvas");
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "img");
    camada.append(canvas);
    const palco3d = Palco3D.criar(canvas);
    const medidor = montarMedidor();
    camada.append(medidor.caixa);
    if (!palco3d) camada.append(criar("p", "sem-3d", "Este navegador não desenhou em 3D. Os números, a ficha e a conta continuam valendo."));

    const ver = { setas: true, pedacos: true, linhas: false };
    let selo = null; // o que está explicado: dentro, fora, linhas, zero ou canto
    let rede = null;
    let daForma = ""; // a forma da rede atual
    let r = null;
    let tracadas = null; // { linhas, saem, entram }, ou null enquanto conta
    let contando = 0;
    let gastou = 0; // ms do último traçado
    let faceEscolhida = null;
    let dentroAntes = new Map();
    let onda = null; // { p, desde, sinal }
    let passagem = null; // de uma forma para outra: { de, para, desde }
    let cores = null;
    let sobra = 0; // para refazer o tamanho das cargas quando a câmera anda

    const estado = () => app.estado.superficie;
    const daId = id => estado().cargas.find(carga => carga.id === id);
    const alcance = () => 1.05 * Math.max(...S.direcoes(200).map(u => S.raio(estado().forma, ...u))) * Palco3D.ESCALA;

    // ---- Refazer
    function mudou() {
      const { forma, cargas } = estado();
      const chave = JSON.stringify(forma);
      if (chave !== daForma) {
        rede = S.malha(forma);
        daForma = chave;
        if (faceEscolhida !== null && faceEscolhida >= S.FACES[forma.tipo].length) faceEscolhida = null;
        if (!passagem) palco3d?.casca(rede);
      }
      r = S.resolver(forma, rede, cargas);
      verTravessia(cargas);
      pintar();
      contarLinhas();
    }
    // Uma carga que passou de um lado para o outro acende a onda. Em cima da casca, espera decidir.
    function verTravessia(cargas) {
      const agora = new Map();
      for (const cada of r.porCarga) {
        const antes = dentroAntes.get(cada.id);
        if (cada.sobre || cada.canto) {
          if (antes !== undefined) agora.set(cada.id, antes);
          continue;
        }
        agora.set(cada.id, cada.dentro);
        const { q } = cargas.find(carga => carga.id === cada.id);
        if (antes !== undefined && antes !== cada.dentro && !parado() && !passagem && q) onda = { p: cada.vizinho, desde: performance.now(), q };
      }
      dentroAntes = agora;
    }
    function contarLinhas() {
      const { forma, cargas } = estado();
      clearTimeout(contando);
      const conta = () => {
        const inicio = performance.now();
        const linhas = Linhas.tracar(cargas, forma.tamanho);
        tracadas = { linhas, ...Linhas.travessias(linhas, forma) };
        gastou = performance.now() - inicio;
        mostrarLinhas();
      };
      if (gastou < 14) return conta();
      // Muitas linhas: conta quando a mão para.
      tracadas = null;
      mostrarLinhas();
      contando = setTimeout(() => { conta(); app.mostrar(); }, 140);
      return undefined;
    }
    function mostrarLinhas() {
      if (ver.linhas && tracadas) palco3d?.linhas(tracadas.linhas, tracadas.saem, tracadas.entram);
      else palco3d?.linhas([]);
      app.pedir();
    }

    // ---- Cores e setas
    const LUZ = [0.36, -0.62, 0.7];
    function pintar() {
      const { forma, cargas } = estado();
      const { tri, pos, face, area } = rede;
      const quantos = tri.length / 3;
      cores = new Float32Array(4 * quantos);
      const vale = ver.pedacos && r.total !== null && cargas.length;
      const densidade = r.porPedaco.map((valor, n) => (area[n] > 0 ? valor / area[n] : 0));
      const ordem = densidade.map(Math.abs).sort();
      const alto = ordem[Math.floor(ordem.length * 0.96)] || 1;
      const { laranja, azul } = Palco3D.CORES;
      for (let n = 0; n < quantos; n++) {
        const forca = vale ? Math.min(1, Math.sqrt(Math.abs(densidade[n]) / alto)) : 0;
        const alvo = densidade[n] >= 0 ? laranja : azul;
        const [a, b, c] = [3 * tri[3 * n], 3 * tri[3 * n + 1], 3 * tri[3 * n + 2]];
        const u = [0, 1, 2].map(k => pos[b + k] - pos[a + k]);
        const v = [0, 1, 2].map(k => pos[c + k] - pos[a + k]);
        const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const tamanho = Math.hypot(...normal) || 1;
        const luz = 0.84 + 0.16 * (normal[0] * LUZ[0] + normal[1] * LUZ[1] + normal[2] * LUZ[2]) / tamanho;
        const apagada = faceEscolhida !== null && face[n] !== faceEscolhida ? 0.4 : 1;
        for (let k = 0; k < 3; k++) cores[4 * n + k] = luz * (vale ? 0.27 * (1 - forca) + alvo[k] * (0.32 + 0.68 * forca) * (0.35 + 0.65 * forca) + 0.08 : 0.5);
        cores[4 * n + 3] = (vale ? 0.25 + 0.35 * forca : 0.22) * apagada;
      }
      if (!passagem) palco3d?.pintarCasca(cores);
      setasDoCampo();
      mostrarCargas();
      mostrarVizinhos();
      app.pedir();
    }
    function setasDoCampo() {
      const { forma, cargas } = estado();
      if (!ver.setas || !cargas.length || passagem) return palco3d?.setas([]);
      const lista = S.pontosDasSetas(forma).map(p => ({ p, E: S.campo(cargas, ...p) })).filter(({ E }) => E && Math.hypot(...E) > 0);
      const modulos = lista.map(({ E }) => Math.hypot(...E));
      const maior = Math.max(...modulos);
      return palco3d?.setas(lista.map(({ p, E }, n) => {
        // Escala logarítmica: três décadas entre a menor e a maior seta.
        const parte = Math.max(0, 1 + Math.log10(modulos[n] / maior) / 3);
        const fora = foraDaCasca(forma, p);
        const sai = E[0] * fora[0] + E[1] * fora[1] + E[2] * fora[2] >= 0;
        return { p, u: E.map(valor => valor / modulos[n]), tamanho: 0.1 + 0.42 * parte ** 2, cor: sai ? "laranja" : "azul" };
      }));
    }
    // Direção para fora em um ponto da casca, pela variação da distância ao centro.
    function foraDaCasca(forma, p) {
      const passo = 1e-4 * forma.tamanho;
      const falta = q => {
        const d = Math.hypot(...q);
        return d - S.raio(forma, q[0] / d, q[1] / d, q[2] / d);
      };
      const n = [0, 1, 2].map(k => {
        const [mais, menos] = [[...p], [...p]];
        mais[k] += passo;
        menos[k] -= passo;
        return falta(mais) - falta(menos);
      });
      const tamanho = Math.hypot(...n) || 1;
      return n.map(valor => valor / tamanho);
    }
    function mostrarCargas() {
      const deDentro = new Map(r.porCarga.map(cada => [cada.id, cada.dentro || Boolean(cada.canto)]));
      palco3d?.cargas(estado().cargas.map(carga => ({ ...carga, acesa: carga.id === app.escolhida || (selo === "dentro" && deDentro.get(carga.id)) || (selo === "fora" && !deDentro.get(carga.id)) || selo === "canto" })));
    }
    function mostrarVizinhos() {
      const canto = r.porCarga.find(cada => cada.canto)?.canto;
      const { tamanho } = estado().forma;
      const centros = [];
      if (canto) for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) if (i + j + k) centros.push([i, j, k].map((vale, eixo) => vale * canto[eixo] * tamanho));
      palco3d?.vizinhos(centros, tamanho);
    }

    // ---- Um quadro
    function desenhar(dt, agora) {
      if (!palco3d) return false;
      let mexe = false;
      if (passagem) {
        const parte = Math.min(1, (agora - passagem.desde) / FORMA);
        if (parte >= 1) {
          passagem = null;
          palco3d.casca(rede);
          palco3d.pintarCasca(cores);
          setasDoCampo();
        } else {
          palco3d.casca(entre(passagem, suave(parte)));
          palco3d.pintarCasca(passagem.cores);
          mexe = true;
        }
      } else if (onda) {
        const passou = agora - onda.desde;
        if (passou >= ONDA) {
          onda = null;
          palco3d.pintarCasca(cores);
        } else {
          palco3d.pintarCasca(comOnda(passou / ONDA));
          mexe = true;
        }
      }
      const longe = palco3d.paraTela([0, 0, 0.01])[1];
      if (Math.abs(longe - sobra) > 0.01) {
        sobra = longe;
        mostrarCargas();
      }
      palco3d.pintar();
      return mexe;
    }
    function comOnda(parte) {
      const novas = Float32Array.from(cores);
      const { tri, pos } = rede;
      const { tamanho } = estado().forma;
      const [frente, largo] = [suave(parte) * 3 * tamanho, 0.28 * tamanho];
      const cor = Palco3D.CORES[onda.q > 0 ? "laranja" : "azul"];
      for (let n = 0; n < tri.length / 3; n++) {
        const a = 3 * tri[3 * n];
        const d = Math.hypot(pos[a] - onda.p[0], pos[a + 1] - onda.p[1], pos[a + 2] - onda.p[2]);
        const brilho = Math.exp(-(((d - frente) / largo) ** 2)) * (1 - parte * parte);
        for (let k = 0; k < 3; k++) novas[4 * n + k] += (0.35 + 0.65 * cor[k] - novas[4 * n + k]) * brilho;
        novas[4 * n + 3] += (0.95 - novas[4 * n + 3]) * brilho;
      }
      return novas;
    }
    // A passagem usa a malha da esfera, com o raio entre o de uma forma e o da outra em cada direção.
    let bolinha = null;
    function entre({ de, para }, t) {
      bolinha ||= S.malha({ tipo: "esfera", tamanho: 1 });
      const pos = new Float64Array(bolinha.pos.length);
      for (let n = 0; n < pos.length; n += 3) {
        const u = bolinha.pos.subarray(n, n + 3);
        const d = Math.hypot(...u);
        const raio = (1 - t) * S.raio(de, u[0] / d, u[1] / d, u[2] / d) + t * S.raio(para, u[0] / d, u[1] / d, u[2] / d);
        for (let k = 0; k < 3; k++) pos[n + k] = u[k] / d * raio;
      }
      return { ...bolinha, pos };
    }
    function trocarForma(tipo) {
      const antes = estado().forma;
      if (antes.tipo !== tipo) {
        const forma = { ...antes, tipo, tamanho: PADRAO[tipo] };
        faceEscolhida = null;
        if (!parado() && palco3d) {
          const cor = [0.5, 0.34, 0.27, 0.4];
          passagem = { de: antes, para: forma, desde: performance.now(), cores: Float32Array.from({ length: 4 * 6240 }, (_, n) => cor[n % 4]) };
        }
        dentroAntes = new Map();
        app.trocar("superficie", { ...estado(), forma });
        palco3d?.chao(alcance());
      }
      if (tipo === "massinha") app.abrirFicha("casca");
      else if (app.escolhida === "casca") app.fecharFicha();
    }

    // ---- Medidor
    function montarMedidor() {
      const caixa = criar("div", "medidor");
      const titulo = criar("p", "titulo-medidor", "Φ = q dentro / ε₀");
      const linhas = ["soma dos pedacinhos", "carga de dentro ÷ ε₀"].map(nome => {
        const texto = criar("p");
        const trilho = criar("div", "trilho");
        const barra = criar("i");
        trilho.append(barra);
        return { nome, texto, trilho, barra };
      });
      caixa.append(titulo, ...linhas.flatMap(({ texto, trilho }) => [texto, trilho]));
      return {
        caixa,
        atualizar() {
          const { cargas } = estado();
          const cheio = Math.max(1e-12, cargas.reduce((soma, { q }) => soma + Math.abs(q), 0)) / S.EPS0;
          const valores = r.total === null ? [null, null] : [r.total, r.dentro / S.EPS0];
          linhas.forEach(({ nome, texto, trilho, barra }, n) => {
            const valor = valores[n];
            texto.textContent = `${nome}: ${valor === null ? "não definida" : fluxoEscrito(valor)}`;
            const parte = valor === null || Math.abs(valor) < 1e-8 ? 0 : valor / cheio * 50;
            barra.style.left = `${50 + Math.min(0, parte)}%`;
            barra.style.width = `${Math.abs(parte)}%`;
            barra.style.background = parte < 0 ? AZUL : LARANJA;
            trilho.classList.toggle("sem-valor", valor === null);
          });
        }
      };
    }

    // ---- Gestos. Este ouvinte vem antes do giro da câmera, para uma carga não girar a cena.
    let gesto = null;
    const lugar = evento => {
      const quadro = canvas.getBoundingClientRect();
      return [evento.clientX - quadro.left, evento.clientY - quadro.top];
    };
    const naTela = carga => palco3d.paraTela([carga.x, carga.y, carga.z]);
    function cargaSob(x, y, alcanceDaMao = 24) {
      let melhor = null;
      for (const carga of estado().cargas) {
        const [a, b] = naTela(carga);
        const d = Math.hypot(a - x, b - y);
        if (d < alcanceDaMao && (!melhor || d < melhor.d)) melhor = { d, carga };
      }
      return melhor?.carga || null;
    }
    // Primeira face que a reta do olho encontra.
    function faceSob(x, y) {
      const { de, u } = palco3d.raioEm(x, y);
      const { pos, tri, face } = rede;
      let melhor = null;
      for (let n = 0; n < tri.length; n += 3) {
        const [a, b, c] = [0, 1, 2].map(k => pos.subarray(3 * tri[n + k], 3 * tri[n + k] + 3));
        const [e1, e2, s] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]], [de[0] - a[0], de[1] - a[1], de[2] - a[2]]];
        const p = [u[1] * e2[2] - u[2] * e2[1], u[2] * e2[0] - u[0] * e2[2], u[0] * e2[1] - u[1] * e2[0]];
        const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
        if (Math.abs(det) < 1e-18) continue;
        const f = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det;
        const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
        const h = (u[0] * q[0] + u[1] * q[1] + u[2] * q[2]) / det;
        const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
        if (f >= -1e-9 && h >= -1e-9 && f + h <= 1 + 1e-9 && t > 0 && (!melhor || t < melhor.t)) melhor = { t, face: face[n / 3] };
      }
      return melhor?.face ?? null;
    }
    const encaixa = valor => Number((Math.round(Math.max(-LIMITE, Math.min(LIMITE, valor)) * 1000) / 1000).toFixed(3));
    const comLugar = (carga, p) => ({ ...carga, x: encaixa(p[0]), y: encaixa(p[1]), z: encaixa(p[2]) });
    const trocarCarga = (nova, op) => app.trocar("superficie", { ...estado(), cargas: estado().cargas.map(carga => (carga.id === nova.id ? nova : carga)) }, op);

    let controles = null;
    if (palco3d) {
      canvas.addEventListener("pointerdown", evento => {
        const [x, y] = lugar(evento);
        if (gesto) {
          // Segundo dedo: a câmera assume.
          gesto = null;
          controles.enabled = true;
          return;
        }
        const carga = evento.button === 0 ? cargaSob(x, y, evento.pointerType === "touch" ? 32 : 24) : null;
        gesto = { x, y, carga, moveu: false, dedo: evento.pointerType === "touch" };
        controles.enabled = !carga;
        if (carga) canvas.setPointerCapture(evento.pointerId);
      });
      canvas.addEventListener("pointermove", evento => {
        const [x, y] = lugar(evento);
        if (!gesto) {
          canvas.style.cursor = app.caixa ? "crosshair" : cargaSob(x, y) ? "move" : "grab";
          return;
        }
        if (!gesto.moveu && Math.hypot(x - gesto.x, y - gesto.y) < (gesto.dedo ? 9 : 4)) return;
        gesto.moveu = true;
        if (!gesto.carga) return;
        const carga = daId(gesto.carga.id);
        const { x: a, y: b, z: c } = gesto.carga;
        const [antes, agora] = [palco3d.noPlano(gesto.x, gesto.y, [a, b, c]), palco3d.noPlano(x, y, [a, b, c])];
        trocarCarga(comLugar(carga, [a + agora[0] - antes[0], b + agora[1] - antes[1], c + agora[2] - antes[2]]), { guardar: false });
      });
      const soltar = evento => {
        controles.enabled = true;
        const feito = gesto;
        gesto = null;
        if (!feito || evento.type === "pointercancel") return;
        const [x, y] = lugar(evento);
        if (feito.moveu) {
          if (feito.carga) app.trocar("superficie", estado());
        } else if (feito.carga) app.abrirFicha(feito.carga.id);
        else if (evento.button === 0) clicar(x, y);
      };
      canvas.addEventListener("pointerup", soltar);
      canvas.addEventListener("pointercancel", soltar);
      canvas.addEventListener("touchend", evento => evento.cancelable && evento.preventDefault());
      canvas.addEventListener("contextmenu", evento => evento.cancelable && evento.preventDefault());
      controles = palco3d.ligarControles(() => { app.andouVista(); app.pedir(); });
    }
    function clicar(x, y) {
      if (app.caixa) return colocar(palco3d.noPlano(x, y, [0, 0, 0]));
      const face = faceSob(x, y);
      if (face === null) return app.soltarEscolha();
      return escolherFace(estado().forma.tipo === "cubo" || estado().forma.tipo === "cilindro" ? face : null);
    }
    function escolherFace(face) {
      faceEscolhida = face;
      app.abrirFicha("casca");
      pintar();
    }
    function colocar(p) {
      const { cargas } = estado();
      if (cargas.length >= CARGAS) return app.avisar(`São até ${CARGAS} cargas. Apague uma para colocar outra.`);
      const id = `c${1 + Math.max(0, ...cargas.map(carga => Number(carga.id.slice(1))))}`;
      const nova = comLugar({ id, q: app.caixa === "mais" ? 1e-9 : -1e-9 }, p);
      if (cargas.some(carga => Math.hypot(carga.x - nova.x, carga.y - nova.y, carga.z - nova.z) < 0.004)) return app.avisar("Já há uma carga nesse ponto.");
      return app.trocar("superficie", { ...estado(), cargas: [...cargas, nova] });
    }

    // ---- Teclado
    const EIXOS = { ArrowLeft: ["x", -1], ArrowRight: ["x", 1], ArrowUp: ["z", 1], ArrowDown: ["z", -1], PageUp: ["y", 1], PageDown: ["y", -1] };
    function tecla(evento, id) {
      const carga = daId(id);
      const passo = EIXOS[evento.key];
      if (!passo || !carga) return;
      evento.preventDefault();
      const [eixo, sentido] = passo;
      app.escolhida = id;
      trocarCarga({ ...carga, [eixo]: encaixa(carga[eixo] + sentido * (evento.shiftKey ? 0.02 : 0.005)) });
    }
    canvas.addEventListener("keydown", evento => {
      const giro = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[evento.key];
      if (giro && palco3d) {
        evento.preventDefault();
        palco3d.girar(...giro);
        app.andouVista();
        app.pedir();
      } else if (evento.key === "Enter" && app.caixa) {
        evento.preventDefault();
        colocar([0, 0, 0]);
      } else if (evento.key === "Enter") {
        evento.preventDefault();
        app.abrirFicha("casca", true);
      }
    });

    const ficha = FichasSuperficie.criar({
      app, estado, daId, trocarCarga, LIMITE, nomes: Object.fromEntries(FORMAS),
      resposta: () => r, apagar: id => apagar(id), mudouForma: () => palco3d?.chao(alcance()), face: () => faceEscolhida,
      escolherFace(n) {
        faceEscolhida = n;
        pintar();
        app.mostrar();
      }
    });
    function apagar(id) {
      if (id === "casca") return;
      app.trocar("superficie", { ...estado(), cargas: estado().cargas.filter(carga => carga.id !== id) });
    }

    // ---- Selos, frases e número
    const deDentro = () => r.porCarga.filter(cada => cada.dentro).map(cada => daId(cada.id));
    const deFora = () => r.porCarga.filter(cada => !cada.dentro && !cada.sobre && !cada.canto).map(cada => daId(cada.id));
    const soma = lista => Number(lista.reduce((total, { q }) => total + q, 0).toPrecision(10));
    const zero = () => r.total !== null && estado().cargas.some(({ q }) => q) && Math.abs(r.dentro) < 1e-16;
    const alternar = id => {
      selo = selo === id ? null : id;
      if (id === "linhas") ver.linhas = selo === "linhas";
      mostrarLinhas();
      mostrarCargas();
      app.mostrar();
    };
    function selos() {
      if (r.sobre.length) return [];
      const saida = [];
      const por = (id, texto) => saida.push({ id, texto, ligado: selo === id, clicar: () => alternar(id) });
      const canto = r.porCarga.find(cada => cada.canto);
      if (canto) por("canto", "Carga no canto: 1/8 para este cubo");
      if (deDentro().length) por("dentro", `Carga dentro: ${nC(soma(deDentro()))}`);
      if (deFora().length) por("fora", `Carga fora: ${nC(soma(deFora()))}`);
      if (estado().cargas.some(({ q }) => q) && !canto) por("linhas", tracadas ? `Saem ${tracadas.saem.length} linhas, entram ${tracadas.entram.length}` : "Contando as linhas…");
      if (zero()) por("zero", "Fluxo zero, campo não");
      return saida;
    }
    function frase() {
      if (r.sobre.length || !selo) return "";
      if (selo === "canto" && r.porCarga.some(cada => cada.canto)) return "Oito cubos iguais cercam a carga, e cada um recebe 1/8 do fluxo: q/(8ε₀). As três faces que tocam a carga não recebem nada; cada uma das outras três, 1/24.";
      if (selo === "dentro" && deDentro().length) return "Só a carga de dentro conta. Leve-a para outro ponto de dentro, ou amasse a casca: o fluxo não muda.";
      if (selo === "fora" && deFora().length) return "O campo de uma carga de fora entra por um lado da casca e sai pelo outro. A soma dá zero.";
      if (selo === "linhas" && tracadas) return `Ponto cheio: a linha sai. Anel vazado: a linha entra. São ${Linhas.POR_NC} linhas por nC: ${tracadas.saem.length} − ${tracadas.entram.length} = ${tracadas.saem.length - tracadas.entram.length}, a carga de dentro.`;
      if (selo === "zero" && zero()) {
        const maior = Math.max(...S.pontosDasSetas(estado().forma).map(p => Math.hypot(...(S.campo(estado().cargas, ...p) || [0]))));
        return `Φ = 0 diz só que entra tanto quanto sai. O campo continua lá: na casca, chega a ${Unidades.formatar(maior, "N/C")}.`;
      }
      return "";
    }

    const CAIXAS = () => [
      ["Superfície", FORMAS.map(([tipo, nome, atalho, figura]) => ({ id: tipo, nome, tecla: atalho, figura, ligada: estado().forma.tipo === tipo, clicar: () => trocarForma(tipo) }))],
      ["Cargas", [["mais", "Carga +", "+", '<circle cx="17" cy="13" r="8.5"/><path d="M17 9v8M13 13h8"/>'], ["menos", "Carga −", "-", '<circle cx="17" cy="13" r="8.5"/><path d="M13 13h8"/>']].map(([id, nome, atalho, figura]) => ({ id, nome, tecla: atalho, figura, ligada: app.caixa === id, clicar: () => app.usarCaixa(id) }))],
      ["Mostrar", [
        { id: "setas", nome: "Setas do campo", tecla: "S", figura: '<path d="M6 13h21M21 8l6 5-6 5"/>', ligada: ver.setas, clicar() { ver.setas = !ver.setas; setasDoCampo(); app.mostrar(); } },
        { id: "pedacos", nome: "Pedacinhos", tecla: "P", figura: '<path d="M9 5h7v7H9zM18 5h7v7h-7zM9 14h7v7H9zM18 14h7v7h-7z"/>', ligada: ver.pedacos, clicar() { ver.pedacos = !ver.pedacos; pintar(); app.mostrar(); } },
        { id: "linhas", nome: "Contar linhas", tecla: "N", figura: '<path d="M7 21C9 9 18 7 27 7M7 21c5-6 12-7 20-6"/><circle cx="7" cy="21" r="2.4" fill="currentColor"/>', ligada: ver.linhas, clicar() { ver.linhas = !ver.linhas; if (ver.linhas) selo = "linhas"; else if (selo === "linhas") selo = null; mostrarLinhas(); mostrarCargas(); app.mostrar(); } },
        { id: "vista", nome: "Vista inicial", tecla: "V", figura: '<path d="M6 11V6h6M22 6h6v5M28 15v5h-6M12 20H6v-5"/><circle cx="17" cy="13" r="2.5"/>', ligada: false, clicar: voltarVista }
      ]]
    ];
    function voltarVista() {
      palco3d?.vistaInicial(Math.max(alcance() * 1.12, ...estado().cargas.map(({ x, y, z }) => 0.82 * Math.hypot(x, y, z) * Palco3D.ESCALA)));
      app.andouVista();
      app.pedir();
    }

    return {
      camada, mudou, desenhar, selos, frase, ficha, apagar, caixas: CAIXAS, tecla, voltarVista,
      medir(w, h) { palco3d?.medir(w, h); },
      numero: () => (r.total === null ? "" : `Φ = ${fluxoEscrito(r.total)} N·m²/C`),
      erro: () => (r.sobre.length ? "Sobre a superfície, o fluxo não é definido. Afaste a carga da casca." : ""),
      dica: () => (app.caixa ? "Clique no palco para colocar a carga. Ela fica no plano que passa pelo centro." : estado().cargas.length ? "Arraste a carga até a casca: o fluxo só muda quando ela atravessa." : "Escolha Carga + ou Carga − e clique no palco."),
      mostrar() { medidor.atualizar(); mostrarCargas(); canvas.setAttribute("aria-label", `Casca em 3D: ${FORMAS.find(([tipo]) => tipo === estado().forma.tipo)[1]}. As setas giram a vista; Enter abre a ficha da casca.`); },
      alvos: () => (palco3d ? estado().cargas.map(carga => ({ id: carga.id, lugar: naTela(carga), rotulo: descrever(carga) })) : estado().cargas.map((carga, n) => ({ id: carga.id, lugar: [60 + 60 * n, 60], rotulo: descrever(carga) }))),
      lista: () => [`Superfície: ${FORMAS.find(([tipo]) => tipo === estado().forma.tipo)[1]}, ${cm(estado().forma.tamanho)}`, ...estado().cargas.map(descrever)],
      centroDe: id => (daId(id) && palco3d ? naTela(daId(id)) : null),
      existe: id => id === "casca" || Boolean(daId(id)),
      fecharTudo() { selo = null; ver.linhas = false; faceEscolhida = null; onda = null; passagem = null; dentroAntes = new Map(); },
      fechouFicha() { if (faceEscolhida !== null) { faceEscolhida = null; pintar(); } },
      // Depois de abrir um exemplo.
      preparar({ selo: qual, face }) {
        palco3d?.chao(alcance());
        voltarVista();
        if (qual) {
          selo = qual;
          ver.linhas = qual === "linhas";
        }
        if (face !== undefined) faceEscolhida = face;
        pintar();
        mostrarLinhas();
        if (face !== undefined) app.abrirFicha("casca");
      },
      conta: caixa => ContaSuperficie.montar(caixa, { ...estado(), r, tracadas }),
      imagem(g, largura, altura) {
        if (!palco3d) return;
        palco3d.pintar();
        g.drawImage(canvas, 0, 0, largura, altura);
      }
    };
    function descrever(carga) {
      const cada = r.porCarga.find(outra => outra.id === carga.id);
      return `Carga ${1 + estado().cargas.indexOf(carga)}: ${nC(carga.q)}, em (${["x", "y", "z"].map(eixo => Unidades.paraCampo(carga[eixo] * 100, 4)).join("; ")}) cm, ${cada?.sobre ? "sobre a superfície" : cada?.canto ? "no canto" : cada?.dentro ? "dentro" : "fora"}`;
    }
  }
  return { montar, nC, fluxoEscrito };
})();

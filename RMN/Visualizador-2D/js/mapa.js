// O mapa: contornos, eixos, traços, marcas e zoom. F2 na horizontal e F1 na vertical, com ppm
// decrescente para a direita e para cima.
const Mapa = (() => {
  const ARRASTO_MINIMO = 5; // px; menos que isso é um clique
  const ALCANCE = 9; // px em volta do clique
  const TEMAS = {
    escuro: { fundo: "#141312", grade: "#2b2928", borda: "#76716b", rotulo: "#c9c5c0", traco: "#f1f0ee", diagonal: "#76716b", escolhida: "#ff9b71" },
    claro: { fundo: "#ffffff", grade: "#e8e6e3", borda: "#5c5751", rotulo: "#2b2928", traco: "#1d1c1b", diagonal: "#a3a09b", escolhida: "#c2410c" },
  };

  // Um passo de escala redondo: 1, 2 ou 5 vezes uma potência de 10.
  function passoDaEscala(faixa, quantos) {
    const bruto = faixa / Math.max(quantos, 1);
    const base = 10 ** Math.floor(Math.log10(bruto));
    return [1, 2, 5, 10].map((k) => k * base).find((p) => p >= bruto);
  }

  // Desenha tudo em ctx, no tamanho dado. Serve para a tela e para a imagem baixada.
  function desenhar(ctx, largura, altura, dados, vista, tema, claro) {
    const { espectros, cima, lado } = dados;
    const estreito = largura < 560;
    const q = {
      x: lado ? (estreito ? 44 : 96) : 14, y: cima ? (estreito ? 56 : 84) : 14,
      d: largura - (estreito ? 44 : 56), b: altura - 42,
    };
    const X = (ppm) => q.x + (vista.x0 - ppm) / (vista.x0 - vista.x1) * (q.d - q.x);
    const Y = (ppm) => q.y + (ppm - vista.y0) / (vista.y1 - vista.y0) * (q.b - q.y);
    ctx.fillStyle = tema.fundo;
    ctx.fillRect(0, 0, largura, altura);
    ctx.font = `${estreito ? 12 : 13}px "Geist Variable", "Segoe UI", system-ui, sans-serif`;
    ctx.lineWidth = 1;
    ctx.strokeStyle = tema.grade;
    ctx.fillStyle = tema.rotulo;
    const escala = (a, b, px, espaco) => {
      const p = passoDaEscala(b - a, px / espaco);
      const casas = Math.max(0, -Math.floor(Math.log10(p) + 1e-9));
      const valores = [];
      for (let k = Math.ceil(a / p - 1e-9); k * p <= b + 1e-9 * p; k++) valores.push([k * p, Numero.texto(k * p, casas)]);
      return valores;
    };
    ctx.beginPath();
    ctx.textAlign = "center";
    for (const [v, texto] of escala(vista.x1, vista.x0, q.d - q.x, estreito ? 48 : 74)) {
      ctx.moveTo(X(v), q.y);
      ctx.lineTo(X(v), q.b);
      ctx.fillText(texto, X(v), q.b + 17);
    }
    ctx.textAlign = "left";
    for (const [v, texto] of escala(vista.y0, vista.y1, q.b - q.y, 44)) {
      ctx.moveTo(q.x, Y(v));
      ctx.lineTo(q.d, Y(v));
      ctx.fillText(texto, q.d + 7, Y(v) + 4);
    }
    ctx.stroke();
    const { f2, f1 } = espectros[0].e;
    ctx.textAlign = "center";
    ctx.fillText(`${Nucleo.mostrar(f2.nuc)} (ppm)`, (q.x + q.d) / 2, q.b + 35);
    ctx.textAlign = "right";
    ctx.fillText(f1.unidade === "Hz" ? "J (Hz)" : `${Nucleo.mostrar(f1.nuc)} (ppm)`, largura - 4, q.y - 8 > 12 ? q.y - 8 : q.b + 35);

    ctx.save();
    ctx.beginPath();
    ctx.rect(q.x, q.y, q.d - q.x, q.b - q.y);
    ctx.clip();
    if (Experimento.homonuclear(espectros[0].e)) {
      ctx.strokeStyle = tema.diagonal;
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      const [de, ate] = [Math.max(vista.x1, vista.y0), Math.min(vista.x0, vista.y1)];
      ctx.moveTo(X(de), Y(de));
      ctx.lineTo(X(ate), Y(ate));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const { e, curvas, cor } of espectros) {
      for (const [lista, tom] of [[curvas.mais, claro ? cor.claro[0] : cor.escuro[0]], [curvas.menos, claro ? cor.claro[1] : cor.escuro[1]]]) {
        ctx.strokeStyle = tom;
        // Reta entre índice e pixel, para não refazer a conta em cada ponto.
        const [ax, bx] = [X(e.f2.ini), (X(e.f2.ini + e.f2.passo) - X(e.f2.ini))];
        const [ay, by] = [Y(e.f1.ini), (Y(e.f1.ini + e.f1.passo) - Y(e.f1.ini))];
        for (const s of lista) {
          ctx.beginPath();
          for (let k = 0; k < s.length; k += 4) {
            const x0 = ax + bx * s[k];
            const y0 = ay + by * s[k + 1];
            if (x0 < q.x - 20 || x0 > q.d + 20 || y0 < q.y - 20 || y0 > q.b + 20) continue;
            ctx.moveTo(x0, y0);
            ctx.lineTo(ax + bx * s[k + 2], ay + by * s[k + 3]);
          }
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    ctx.strokeStyle = tema.borda;
    ctx.strokeRect(q.x + 0.5, q.y + 0.5, q.d - q.x, q.b - q.y);
    if (cima) traco(ctx, cima, vista.x0, vista.x1, q.x, q.d, tema, (pos, h) => [pos, q.y - 6 - h * (q.y - 20)]);
    if (lado) traco(ctx, lado, vista.y0, vista.y1, q.y, q.b, tema, (pos, h) => [q.x - 6 - h * (q.x - 14), pos]);
    return { ...q, X, Y };
  }

  // As cruzes e os números das correlações. Números que não cabem voltam com o zoom.
  function marcar(ctx, q, marcas, tema) {
    ctx.font = '600 12px "Geist Variable", "Segoe UI", sans-serif';
    ctx.textAlign = "left";
    const caixas = []; // números já escritos
    for (const m of marcas) {
      const [x, y] = [q.X(m.d2), q.Y(m.d1)];
      if (x < q.x || x > q.d || y < q.y || y > q.b) continue;
      ctx.strokeStyle = ctx.fillStyle = m.escolhida ? tema.escolhida : tema.traco;
      ctx.lineWidth = m.escolhida ? 2.5 : 1.3;
      ctx.beginPath();
      if (m.escolhida) ctx.arc(x, y, 9, 0, 2 * Math.PI);
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + 4, y);
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x, y + 4);
      ctx.stroke();
      const larg = ctx.measureText(m.numero).width;
      const lugar = [[7, -6], [7, 15], [-7 - larg, -6], [-7 - larg, 15]]
        .map(([dx, dy]) => [x + dx, y + dy])
        .find(([a, b]) => a + larg < q.d && b - 10 > q.y && !caixas.some((c) => a < c[0] + c[2] + 2 && a + larg + 2 > c[0] && Math.abs(b - c[1]) < 12));
      if (!lugar && !m.escolhida) continue;
      const [a, b] = lugar ?? [x + 7, y - 6];
      caixas.push([a, b, larg]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = tema.fundo;
      ctx.strokeText(m.numero, a, b);
      ctx.fillText(m.numero, a, b);
    }
  }

  // Um traço 1D ao longo do eixo; em cada pixel, o menor e o maior valor. h vai de 0 a 1.
  function traco(ctx, { eixo, y }, inicio, fim, p0, p1, tema, ponto) {
    const n = Math.max(1, Math.round(p1 - p0));
    const faixas = [];
    let maior = 0;
    for (let k = 0; k < n; k++) {
      const [a, b] = [k, k + 1].map((t) => Eixo.indice(eixo, inicio + (fim - inicio) * t / n));
      const [de, ate] = [Math.round(Math.min(a, b)), Math.round(Math.max(a, b))];
      if (ate < 0 || de >= eixo.n) {
        faixas.push(null);
        continue;
      }
      let [min, max] = [Infinity, -Infinity];
      for (let i = Math.max(0, de); i <= Math.min(eixo.n - 1, ate); i++) {
        min = Math.min(min, y[i]);
        max = Math.max(max, y[i]);
      }
      faixas.push([min, max]);
      maior = Math.max(maior, max);
    }
    if (!(maior > 0)) return;
    ctx.strokeStyle = tema.traco;
    ctx.beginPath();
    let aberto = false;
    faixas.forEach((f, k) => {
      if (!f) {
        aberto = false;
        return;
      }
      for (const v of f) {
        const p = ponto(p0 + k, Math.max(-0.05, v / maior));
        if (aberto) ctx.lineTo(...p);
        else ctx.moveTo(...p);
        aberto = true;
      }
    });
    ctx.stroke();
  }

  // acoes: aoClicar(d2, d1, r2, r1) no modo marcar; aoEscolher(id) ao clicar numa marca; aoLer(texto).
  function criar(elemento, acoes) {
    const [fundo, frente] = ["fundo", "frente"].map((nome) => {
      const c = document.createElement("canvas");
      c.className = nome;
      elemento.append(c);
      return c;
    });
    let dados = null;
    let vista = null;
    let q = null; // o quadro e as funções X e Y do último desenho
    let arrasto = null;
    let cursor = null;
    let modo = "zoom";
    let pedido = 0;

    const inteira = () => {
      const eixos = (nome) => dados.espectros.map(({ e }) => e[nome]);
      const [x, y] = [eixos("f2"), eixos("f1")];
      return {
        x0: Math.max(...x.map((e) => e.ini)), x1: Math.min(...x.map(Eixo.fim)),
        y0: Math.min(...y.map(Eixo.fim)), y1: Math.max(...y.map((e) => e.ini)),
      };
    };

    const ajustar = (canvas) => {
      const escala = window.devicePixelRatio || 1;
      const [w, h] = [elemento.clientWidth, elemento.clientHeight];
      if (canvas.width !== Math.round(w * escala) || canvas.height !== Math.round(h * escala)) {
        canvas.width = Math.round(w * escala);
        canvas.height = Math.round(h * escala);
      }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(escala, 0, 0, escala, 0, 0);
      ctx.clearRect(0, 0, w, h);
      return [ctx, w, h];
    };

    function redesenhar() {
      if (pedido) return;
      pedido = requestAnimationFrame(() => {
        pedido = 0;
        if (!elemento.clientWidth) return;
        if (!dados) {
          ajustar(fundo);
          ajustar(frente);
          return;
        }
        const [ctx, w, h] = ajustar(fundo);
        q = desenhar(ctx, w, h, dados, vista, TEMAS.escuro, false);
        porCima();
      });
    }

    // Marcas, cursor e retângulo do zoom: mexer neles não redesenha os contornos.
    function porCima() {
      const [ctx, w] = ajustar(frente);
      if (!dados || !q) return;
      marcar(ctx, q, dados.marcas, TEMAS.escuro);
      ctx.lineWidth = 1;
      if (arrasto?.x !== undefined) {
        const [a, b] = [arrasto.inicio, [arrasto.x, arrasto.y]];
        ctx.fillStyle = "rgb(255 155 113 / .18)";
        ctx.strokeStyle = "#ff9b71";
        const r = retangulo(a, b);
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      } else if (cursor && w) {
        ctx.strokeStyle = "rgb(255 155 113 / .6)";
        ctx.beginPath();
        ctx.moveTo(cursor[0], q.y);
        ctx.lineTo(cursor[0], q.b);
        ctx.moveTo(q.x, cursor[1]);
        ctx.lineTo(q.d, cursor[1]);
        ctx.stroke();
      }
    }

    // Arrasto quase reto amplia só uma direção.
    function retangulo([ax, ay], [bx, by]) {
      const r = { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(ax - bx), h: Math.abs(ay - by) };
      if (r.w < 12 && r.h >= 12) Object.assign(r, { x: q.x, w: q.d - q.x });
      else if (r.h < 12 && r.w >= 12) Object.assign(r, { y: q.y, h: q.b - q.y });
      return r;
    }

    const ppmEm = (x, y) => [
      vista.x0 - (x - q.x) / (q.d - q.x) * (vista.x0 - vista.x1),
      vista.y0 + (y - q.y) / (q.b - q.y) * (vista.y1 - vista.y0),
    ];
    const posicao = (evento) => {
      const r = frente.getBoundingClientRect();
      return [evento.clientX - r.left, evento.clientY - r.top];
    };
    const dentro = ([x, y]) => q && x >= q.x && x <= q.d && y >= q.y && y <= q.b;
    const prender = ([x, y]) => [Math.min(Math.max(x, q.x), q.d), Math.min(Math.max(y, q.y), q.b)];

    function ver(nova) {
      const t = inteira();
      const min = (a, b) => (a - b) / 4000; // zoom máximo
      const faixa = (de, ate, lim0, lim1) => { // de < ate
        const largura = Math.min(Math.max(ate - de, min(lim1, lim0)), lim1 - lim0);
        const inicio = Math.min(Math.max((de + ate - largura) / 2, lim0), lim1 - largura);
        return [inicio, inicio + largura];
      };
      const [x1, x0] = faixa(nova.x1, nova.x0, t.x1, t.x0);
      const [y0, y1] = faixa(nova.y0, nova.y1, t.y0, t.y1);
      vista = { x0, x1, y0, y1 };
      redesenhar();
    }

    // fator < 1 aproxima; (cx, cy) em ppm fica parado; dx e dy andam uma fração da tela.
    function mover(fator, dx = 0, dy = 0, [cx, cy] = [(vista.x0 + vista.x1) / 2, (vista.y0 + vista.y1) / 2]) {
      const [lx, ly] = [vista.x0 - vista.x1, vista.y1 - vista.y0];
      ver({
        x0: cx + (vista.x0 - cx) * fator + dx * lx, x1: cx + (vista.x1 - cx) * fator + dx * lx,
        y0: cy + (vista.y0 - cy) * fator + dy * ly, y1: cy + (vista.y1 - cy) * fator + dy * ly,
      });
    }

    frente.addEventListener("pointerdown", (evento) => {
      if (!dados || !evento.isPrimary || evento.button !== 0 || !dentro(posicao(evento))) return;
      elemento.focus({ preventScroll: true });
      arrasto = { inicio: posicao(evento) };
      frente.setPointerCapture(evento.pointerId);
    });
    frente.addEventListener("pointermove", (evento) => {
      if (!dados || !q) return;
      const p = posicao(evento);
      if (arrasto) {
        const [x, y] = prender(p);
        const longe = Math.hypot(x - arrasto.inicio[0], y - arrasto.inicio[1]) >= ARRASTO_MINIMO;
        if (longe || arrasto.x !== undefined) Object.assign(arrasto, { x, y });
      }
      cursor = dentro(p) ? p : null;
      acoes.aoLer(cursor ? ppmEm(...cursor) : null);
      porCima();
    });
    frente.addEventListener("pointerleave", () => {
      cursor = null;
      acoes.aoLer(null);
      if (dados) porCima();
    });
    frente.addEventListener("pointercancel", () => {
      arrasto = null;
      if (dados) porCima();
    });
    frente.addEventListener("pointerup", (evento) => {
      if (!arrasto) return;
      const { inicio, x, y } = arrasto;
      arrasto = null;
      if (x !== undefined) {
        const r = retangulo(inicio, [x, y]);
        const [a, b] = [ppmEm(r.x, r.y), ppmEm(r.x + r.w, r.y + r.h)];
        ver({ x0: a[0], x1: b[0], y0: a[1], y1: b[1] });
        return;
      }
      const p = posicao(evento);
      const perto = dados.marcas.map((m) => [Math.hypot(q.X(m.d2) - p[0], q.Y(m.d1) - p[1]), m.id])
        .filter(([d]) => d <= ALCANCE).sort((m, n) => m[0] - n[0])[0];
      if (perto) acoes.aoEscolher(perto[1]);
      else if (modo === "marcar") {
        const [a, b] = [ppmEm(...p), ppmEm(p[0] + ALCANCE, p[1] + ALCANCE)];
        acoes.aoClicar(a[0], a[1], Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
      }
      porCima();
    });
    frente.addEventListener("dblclick", () => dados && modo === "zoom" && ver(inteira()));
    // Só com Ctrl: a roda sozinha continua rolando a página.
    frente.addEventListener("wheel", (evento) => {
      if (!dados || !evento.ctrlKey || !dentro(posicao(evento))) return;
      evento.preventDefault();
      mover(evento.deltaY > 0 ? 1.25 : 0.8, 0, 0, ppmEm(...posicao(evento)));
    }, { passive: false });
    const teclas = {
      "+": () => mover(0.6), "=": () => mover(0.6), "-": () => mover(1 / 0.6),
      ArrowLeft: () => mover(1, 0.2), ArrowRight: () => mover(1, -0.2),
      ArrowUp: () => mover(1, 0, -0.2), ArrowDown: () => mover(1, 0, 0.2),
      0: () => ver(inteira()), Home: () => ver(inteira()),
    };
    elemento.addEventListener("keydown", (evento) => {
      if (!dados || !teclas[evento.key] || evento.ctrlKey || evento.metaKey || evento.altKey) return;
      evento.preventDefault();
      teclas[evento.key]();
    });
    new ResizeObserver(redesenhar).observe(elemento);
    document.fonts?.ready.then(redesenhar);

    return {
      // manter: continua no zoom atual (o que mudou não foi o conjunto de eixos).
      mostrar(novos, manter) {
        dados = novos;
        q = null;
        if (dados && (!manter || !vista)) vista = inteira();
        if (dados && manter) ver(vista);
        redesenhar();
      },
      marcas(lista) {
        if (!dados) return;
        dados.marcas = lista;
        porCima();
      },
      modo(novo) {
        modo = novo;
        elemento.dataset.modo = novo;
      },
      verTudo: () => dados && ver(inteira()),
      aproximar: (fator) => dados && mover(fator),
      // Leva a vista até um ponto que ficou fora do zoom.
      mostrarPonto(d2, d1) {
        if (d2 <= vista.x0 && d2 >= vista.x1 && d1 >= vista.y0 && d1 <= vista.y1) return;
        const [mx, my] = [(vista.x0 - vista.x1) / 2, (vista.y1 - vista.y0) / 2];
        ver({ x0: d2 + mx, x1: d2 - mx, y0: d1 - my, y1: d1 + my });
      },
      // PNG do que está na tela, com a legenda embaixo e, se pedido, os números das correlações.
      imagem(claro, numeros) {
        const [w, h, escala, legenda] = [Math.max(elemento.clientWidth, 900), 680, 3, 34];
        const c = document.createElement("canvas");
        c.width = w * escala;
        c.height = (h + legenda) * escala;
        const ctx = c.getContext("2d");
        ctx.scale(escala, escala);
        const tema = claro ? TEMAS.claro : TEMAS.escuro;
        ctx.fillStyle = tema.fundo;
        ctx.fillRect(0, 0, w, h + legenda);
        const r = desenhar(ctx, w, h, dados, vista, tema, claro);
        ctx.textAlign = "left";
        let x = r.x;
        for (const { e, cor, curvas } of dados.espectros) {
          const tons = claro ? cor.claro : cor.escuro;
          const partes = [[e.nome, tons[0], curvas.mais], [`${e.nome} (negativo)`, tons[1], curvas.menos]].filter(([, , s]) => s.some((n) => n.length));
          for (const [nome, tom] of partes) {
            ctx.fillStyle = tom;
            ctx.fillRect(x, h + 8, 12, 12);
            ctx.fillStyle = tema.rotulo;
            ctx.fillText(nome, x + 18, h + 19);
            x += 18 + ctx.measureText(nome).width + 22;
          }
        }
        if (numeros) marcar(ctx, r, dados.marcas.map((m) => ({ ...m, escolhida: false })), tema);
        return new Promise((ok) => c.toBlob(ok, "image/png"));
      },
      vista: () => vista && { ...vista },
      // Para os testes da página: o pixel de um ponto.
      pixel: (d2, d1) => q && [q.X(d2), q.Y(d1)],
    };
  }

  return { criar, passoDaEscala };
})();

// O palco em 3D, com Three.js, adaptado para esta ferramenta. Só desenha: recebe lugares em metros. A câmera vem de camera.js.
// As mesmas funções existem em palco2d.js, para navegadores sem WebGL:
//   tubos(nome, [{ pontos, fechado, raio, cor, opacidade }])   condutores
//   linhas(nome, [{ pontos, cor, opacidade }])                  linhas finas
//   bolas(nome, [{ p, raio, cor }]), bicos(nome, [{ p, u, raio, longo, cor }])
//   varas(nome, [{ a, b, raio, cor }])                          traços que mudam a cada quadro
//   folhas(nome, [{ cantos, cor, opacidade }])
//   blocos(nome, [{ c, eixos: [a, b, c], cor, opacidade }])     caixas; os eixos são meios lados
//   mover(nome, p)      desloca um grupo sem refazê-lo
//   limpar()            tira tudo: um palco só serve a todos os experimentos
const Palco3D = (() => {
  const { max, min } = Math;

  function criar(canvas, camera) {
    if (!document.createElement("canvas").getContext("webgl2")) return null;
    T.ColorManagement.enabled = false;
    let desenhista = null;
    try {
      desenhista = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    } catch {
      return null;
    }
    desenhista.outputColorSpace = T.LinearSRGBColorSpace;
    const cena = new T.Scene();
    cena.background = new T.Color(0x0a0a09);
    const luz = new T.DirectionalLight(0xffffff, 2.2);
    cena.add(new T.AmbientLight(0xffffff, 1.7), luz, luz.target);
    // Tudo fica em metros dentro do mundo; ele é que cresce ou encolhe.
    const mundo = new T.Group();
    cena.add(mundo);
    const olho = new T.PerspectiveCamera(Camera.ABERTURA, 1, 0.05, 300);
    olho.up.set(0, 0, 1);
    let [largura, altura] = [0, 0];

    const FORMAS = { bola: new T.SphereGeometry(1, 14, 10), bico: new T.ConeGeometry(1, 1, 12).translate(0, -0.5, 0), bloco: new T.BoxGeometry(2, 2, 2), vara: new T.CylinderGeometry(1, 1, 1, 6) };
    const [CIMA, gira, matriz, cor, lugar, lado, tamanho] = [new T.Vector3(0, 1, 0), new T.Quaternion(), new T.Matrix4(), new T.Color(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
    const grupos = new Map();
    function limpar(objeto) {
      for (const filho of [...objeto.children]) limpar(filho);
      objeto.removeFromParent();
      if (objeto.geometry && !Object.values(FORMAS).includes(objeto.geometry)) objeto.geometry.dispose();
      objeto.material?.dispose();
      if (objeto.isInstancedMesh) objeto.dispose();
    }
    // Cada nome guarda um grupo; pôr de novo troca o que havia.
    function grupo(nome) {
      if (grupos.has(nome)) limpar(grupos.get(nome));
      const novo = new T.Group();
      grupos.set(nome, novo);
      mundo.add(novo);
      return novo;
    }
    const v3 = p => new T.Vector3(p[0], p[1], p[2]);

    // Uma linha quebrada vira um tubo sem alisar os cantos.
    class Quebrada extends T.Curve {
      constructor(pontos, fechado) {
        super();
        this.pontos = fechado ? [...pontos, pontos[0]] : pontos;
      }
      getPoint(t, alvo = new T.Vector3()) {
        const x = min(0.999999, max(0, t)) * (this.pontos.length - 1);
        const n = Math.floor(x);
        const [a, b] = [this.pontos[n], this.pontos[n + 1]];
        return alvo.set(a[0] + (b[0] - a[0]) * (x - n), a[1] + (b[1] - a[1]) * (x - n), a[2] + (b[2] - a[2]) * (x - n));
      }
      getPointAt(t, alvo) { return this.getPoint(t, alvo); }
      getTangentAt(t, alvo) { return this.getTangent(t, alvo); }
    }
    function tubos(nome, lista) {
      const g = grupo(nome);
      for (const { pontos, fechado = false, raio, cor: tinta, opacidade = 1 } of lista) {
        if (pontos.length < 2) continue;
        const forma = new T.TubeGeometry(new Quebrada(pontos, fechado), pontos.length - (fechado ? 0 : 1), raio, 7, false);
        g.add(new T.Mesh(forma, new T.MeshLambertMaterial({ color: tinta, transparent: opacidade < 1, opacity: opacidade })));
      }
    }
    function linhas(nome, lista) {
      const g = grupo(nome);
      for (const { pontos, cor: tinta, opacidade = 1 } of lista) g.add(new T.Line(new T.BufferGeometry().setFromPoints(pontos.map(v3)), new T.LineBasicMaterial({ color: tinta, transparent: opacidade < 1, opacity: opacidade })));
    }
    function folhas(nome, lista) {
      const g = grupo(nome);
      for (const { cantos, cor: tinta, opacidade } of lista) {
        const forma = new T.BufferGeometry().setFromPoints(cantos.map(v3));
        forma.setIndex(cantos.slice(2).flatMap((_, n) => [0, n + 1, n + 2]));
        g.add(new T.Mesh(forma, new T.MeshBasicMaterial({ color: tinta, transparent: true, opacity: opacidade, side: T.DoubleSide, depthWrite: false })));
      }
    }
    // Peças iguais em uma malha só, refeita apenas quando não cabe.
    const malhas = new Map();
    function malha(nome, forma, quantas) {
      let achada = malhas.get(nome);
      if (!achada || achada.capacidade < quantas) {
        if (achada) limpar(achada.objeto);
        const capacidade = max(16, Math.ceil(quantas * 1.5));
        const objeto = new T.InstancedMesh(FORMAS[forma], new T.MeshLambertMaterial(), capacidade);
        objeto.frustumCulled = false;
        objeto.setColorAt(0, cor.set("#fff"));
        mundo.add(objeto);
        achada = { objeto, capacidade };
        malhas.set(nome, achada);
      }
      achada.objeto.count = quantas;
      return achada.objeto;
    }
    const pronto = objeto => {
      objeto.instanceMatrix.needsUpdate = true;
      objeto.instanceColor.needsUpdate = true;
    };
    function bolas(nome, lista) {
      const objeto = malha(nome, "bola", lista.length);
      gira.identity();
      lista.forEach(({ p, raio, cor: tinta }, n) => {
        objeto.setMatrixAt(n, matriz.compose(lugar.set(...p), gira, tamanho.set(raio, raio, raio)));
        objeto.setColorAt(n, cor.set(tinta));
      });
      pronto(objeto);
    }
    function bicos(nome, lista) {
      const objeto = malha(nome, "bico", lista.length);
      lista.forEach(({ p, u, raio, longo, cor: tinta }, n) => {
        gira.setFromUnitVectors(CIMA, lado.set(...u));
        objeto.setMatrixAt(n, matriz.compose(lugar.set(...p), gira, tamanho.set(raio, longo, raio)));
        objeto.setColorAt(n, cor.set(tinta));
      });
      pronto(objeto);
    }
    // Traços retos e grossos, que podem mudar a cada quadro sem criar nada novo.
    function varas(nome, lista) {
      const objeto = malha(nome, "vara", lista.length);
      lista.forEach(({ a, b, raio, cor: tinta }, n) => {
        lado.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const longo = lado.length();
        if (longo > 1e-9) gira.setFromUnitVectors(CIMA, lado.divideScalar(longo));
        else gira.identity();
        objeto.setMatrixAt(n, matriz.compose(lugar.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), gira, tamanho.set(raio, longo, raio)));
        objeto.setColorAt(n, cor.set(tinta));
      });
      pronto(objeto);
    }
    function blocos(nome, lista) {
      const g = grupo(nome);
      for (const { c, eixos, cor: tinta, opacidade = 1 } of lista) {
        const peca = new T.Mesh(FORMAS.bloco, new T.MeshLambertMaterial({ color: tinta, transparent: opacidade < 1, opacity: opacidade }));
        peca.matrixAutoUpdate = false;
        peca.matrix.makeBasis(...eixos.map(v3)).setPosition(...c);
        g.add(peca);
      }
    }
    const mover = (nome, p) => { grupos.get(nome)?.position.set(...p); };
    function limpar3d() {
      for (const [nome, g] of grupos) {
        limpar(g);
        grupos.delete(nome);
      }
      for (const { objeto } of malhas.values()) objeto.count = 0;
    }
    function medir(w, h) {
      if (w === largura && h === altura) return;
      [largura, altura] = [w, h];
      desenhista.setPixelRatio(min(devicePixelRatio || 1, 2));
      desenhista.setSize(w, h, false);
    }
    function pintar() {
      const { tras } = camera.eixos();
      mundo.scale.setScalar(camera.escala);
      mundo.position.set(...camera.centro.map(valor => -valor * camera.escala));
      olho.position.set(...camera.alvo.map((valor, k) => valor + camera.dist * tras[k]));
      // Olhando bem de cima, a direção "para cima" deixa de ser z.
      olho.up.set(...camera.eixos().cima);
      olho.lookAt(...camera.alvo);
      olho.aspect = largura / altura;
      olho.setViewOffset(largura, altura, largura / 2 - camera.meio[0], altura / 2 - camera.meio[1], largura, altura);
      olho.updateProjectionMatrix();
      luz.position.copy(olho.position);
      luz.target.position.set(...camera.alvo);
      desenhista.render(cena, olho);
    }
    // Para "Baixar imagem": o mesmo quadro, com o dobro dos pontos.
    function copiar(g, w, h) {
      desenhista.setPixelRatio(2);
      desenhista.setSize(w, h, false);
      pintar();
      g.drawImage(canvas, 0, 0, w, h);
      desenhista.setPixelRatio(min(devicePixelRatio || 1, 2));
      desenhista.setSize(w, h, false);
      pintar();
    }
    return { tem3d: true, tubos, linhas, folhas, bolas, bicos, varas, blocos, mover, limpar: limpar3d, medir, pintar, copiar, memoria: () => ({ ...desenhista.info.memory }) };
  }

  // Um canvas no fundo do palco, em 3D quando dá. app.fundo é o lugar dele. Os experimentos dividem o mesmo.
  let feito = null;
  function montar(app) {
    feito ||= fazer(app);
    return feito;
  }
  function fazer(app) {
    const camera = Camera.criar();
    let canvas = document.createElement("canvas");
    let palco = criar(canvas, camera);
    let aviso = null;
    if (!palco) {
      canvas = document.createElement("canvas");
      palco = Palco2D.criar(canvas, camera);
      aviso = document.createElement("p");
      aviso.className = "sem-3d";
      aviso.textContent = "Este navegador está sem WebGL: o desenho fica mais simples, com os mesmos números.";
      aviso.hidden = true;
      app.palco.append(aviso);
    }
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    canvas.hidden = true;
    app.fundo.append(canvas);
    // Acompanha o tamanho do palco e a ficha aberta.
    function acertar(subir = 26) {
      const margem = app.comFicha() ? 268 : 0;
      camera.medir(app.largura, app.altura, [(app.largura + margem) / 2, app.altura / 2 - subir]);
      palco.medir(app.largura, app.altura);
    }
    return { ...palco, camera, acertar, mostrar(sim) {
      canvas.hidden = !sim;
      if (aviso) aviso.hidden = !sim;
    } };
  }
  return { criar, montar };
})();

// O palco em 3D, com Three.js. Só desenha: recebe lugares em metros e ajusta a escala para a câmara caber na tela.
// Uma cena é { setas: [{ p, u, tamanho, cor, raio? }], canos: [{ a, b, raio, cor }], bolas: [{ p, raio, cor }], tracos: [{ a, b, cor }], folhas: [{ cantos, cor, opacidade }] }.
// Tamanhos e raios em unidades do palco: o lado maior da câmara mede 4. z aponta para cima. palco2d.js tem as mesmas funções.
const Palco3D = (() => {
  const ABERTURA = 32;
  const LADO = 4;
  const { PI, tan, min, max, sin, cos, hypot } = Math;

  // Os dois lados da tela quando se olha contra a direção b.
  function ladosDe(b) {
    const cima = Math.abs(b[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
    const e2 = Lorentz.unitario(Lorentz.soma(cima, Lorentz.vezes(b, -Lorentz.escalar(cima, b))));
    return [Lorentz.vetorial(e2, b), e2];
  }
  const cantosDe = ({ min: a, max: b }) => [0, 1, 2, 3, 4, 5, 6, 7].map(n => [n & 1 ? b[0] : a[0], n & 2 ? b[1] : a[1], n & 4 ? b[2] : a[2]]);
  // Quantas bolhas já nasceram até t.
  function quantas(tempos, t) {
    let [a, b] = [0, tempos.length];
    while (a < b) {
      const meio = (a + b) >> 1;
      if (tempos[meio] <= t) a = meio + 1;
      else b = meio;
    }
    return a;
  }
  const nascer = (idade, ritmo) => min(1, max(0.15, idade / ritmo / 0.2)); // 200 ms na tela
  // Os rastros de lançamentos antigos se distinguem também pelo desenho das bolhas.
  const PADROES = [() => 1, n => (n % 2 ? 0.55 : 1), n => (n % 4 === 0 ? 1.25 : 0.55), n => (n % 3 ? 0.9 : 0.4), () => 0.55];

  function criar(canvas) {
    const prova = document.createElement("canvas");
    if (!prova.getContext("webgl2")) return null;
    T.ColorManagement.enabled = false;
    let desenhista = null;
    try {
      desenhista = new T.WebGLRenderer({ canvas, antialias: true });
    } catch {
      return null;
    }
    desenhista.outputColorSpace = T.LinearSRGBColorSpace;
    const mundo = new T.Scene();
    mundo.background = new T.Color(0x0a0a09);
    const luz = new T.DirectionalLight(0xffffff, 2.2);
    mundo.add(new T.AmbientLight(0xffffff, 1.7), luz, luz.target);
    const perto = new T.PerspectiveCamera(ABERTURA, 1, 0.05, 200);
    const reta = new T.OrthographicCamera(-3, 3, 3, -3, 0.05, 200);
    perto.up.set(0, 0, 1);
    let camera = perto;
    let controles = null;
    let [largura, altura, margem] = [1, 1, 0];
    let [escala, centro, caixa, normal] = [1, [0, 0, 0], { min: [-1, -1, -1], max: [1, 1, 1] }, [0, 0, 1]];
    let seguindo = null;

    const v3 = p => new T.Vector3((p[0] - centro[0]) * escala, (p[1] - centro[1]) * escala, (p[2] - centro[2]) * escala);

    // ---- Peças repetidas: canos, bicos e bolas, cada uma em uma malha só.
    const FORMAS = {
      cano: new T.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0),
      bico: new T.ConeGeometry(1, 1, 14).translate(0, -0.5, 0),
      bola: new T.SphereGeometry(1, 16, 12)
    };
    const [CIMA, gira, matriz, cor] = [new T.Vector3(0, 1, 0), new T.Quaternion(), new T.Matrix4(), new T.Color()];
    function lote(capacidade) {
      const malhas = {};
      for (const [nome, forma] of Object.entries(FORMAS)) {
        const malha = new T.InstancedMesh(forma, new T.MeshLambertMaterial(), capacidade);
        malha.frustumCulled = false;
        malha.setColorAt(0, cor.set("#fff"));
        malha.count = 0;
        malhas[nome] = malha;
        mundo.add(malha);
      }
      const riscos = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ vertexColors: true }));
      riscos.frustumCulled = false;
      mundo.add(riscos);
      const folhas = new T.Group();
      mundo.add(folhas);
      const por = (nome, lugar, tamanho, tinta) => {
        const malha = malhas[nome];
        if (malha.count >= capacidade) return;
        malha.setMatrixAt(malha.count, matriz.compose(lugar, gira, tamanho));
        malha.setColorAt(malha.count++, cor.set(tinta));
      };
      return ({ setas = [], canos = [], bolas = [], tracos = [], folhas: planos = [] }) => {
        for (const malha of Object.values(malhas)) malha.count = 0;
        for (const { a, b, raio, cor: tinta } of canos) {
          const inicio = v3(a);
          const vai = v3(b).sub(inicio);
          const longe = vai.length();
          if (!longe) continue;
          gira.setFromUnitVectors(CIMA, vai.multiplyScalar(1 / longe));
          por("cano", inicio, new T.Vector3(raio, longe, raio), tinta);
        }
        for (const { p, u, tamanho, cor: tinta, raio = 0.018 } of setas) {
          if (!(tamanho > 0.01)) continue;
          const lado = new T.Vector3(...u);
          const bico = min(raio * 8, tamanho * 0.6);
          gira.setFromUnitVectors(CIMA, lado);
          const inicio = v3(p);
          por("cano", inicio, new T.Vector3(raio, max(0.001, tamanho - bico * 0.9), raio), tinta);
          por("bico", inicio.clone().addScaledVector(lado, tamanho), new T.Vector3(bico * 0.38, bico, bico * 0.38), tinta);
        }
        gira.identity();
        for (const { p, raio, cor: tinta } of bolas) por("bola", v3(p), new T.Vector3(raio, raio, raio), tinta);
        for (const malha of Object.values(malhas)) {
          malha.instanceMatrix.needsUpdate = true;
          malha.instanceColor.needsUpdate = true;
        }
        riscos.geometry.dispose();
        riscos.geometry = new T.BufferGeometry();
        const [pontos, cores] = [[], []];
        for (const { a, b, cor: tinta } of tracos) {
          cor.set(tinta);
          pontos.push(v3(a), v3(b));
          cores.push(cor.r, cor.g, cor.b, cor.r, cor.g, cor.b);
        }
        riscos.geometry.setFromPoints(pontos.length ? pontos : [new T.Vector3(), new T.Vector3()]);
        riscos.geometry.setAttribute("color", new T.Float32BufferAttribute(cores.length ? cores : [0, 0, 0, 0, 0, 0], 3));
        riscos.visible = pontos.length > 0;
        for (const velha of [...folhas.children]) {
          velha.geometry.dispose();
          velha.material.dispose();
          folhas.remove(velha);
        }
        for (const { cantos, cor: tinta, opacidade } of planos) {
          const forma = new T.BufferGeometry().setFromPoints(cantos.map(v3));
          forma.setIndex([0, 1, 2, 0, 2, 3]);
          folhas.add(new T.Mesh(forma, new T.MeshBasicMaterial({ color: tinta, transparent: true, opacity: opacidade, side: T.DoubleSide, depthWrite: false })));
        }
      };
    }
    const [fixos, moveis] = [lote(900), lote(400)];

    // ---- Rastros de bolhas, ou de linha quando são voltas demais
    const gRastros = new T.Group();
    mundo.add(gRastros);
    let trilhas = [];
    const TAMANHO = 0.036;
    function rastros(lista) {
      for (const { objeto } of trilhas) {
        gRastros.remove(objeto);
        if (objeto.isInstancedMesh) objeto.dispose();
        else objeto.geometry.dispose();
        objeto.material.dispose();
      }
      trilhas = lista.map(({ pontos, tempos, cor: tinta, padrao = 0, linha = false }) => {
        const lugares = pontos.map(v3);
        let objeto = null;
        if (linha) objeto = new T.Line(new T.BufferGeometry().setFromPoints(lugares), new T.LineBasicMaterial({ color: tinta, transparent: true, opacity: 0.4 }));
        else {
          objeto = new T.InstancedMesh(FORMAS.bola, new T.MeshLambertMaterial({ color: tinta }), max(1, lugares.length));
          objeto.count = 0;
        }
        objeto.frustumCulled = false;
        gRastros.add(objeto);
        return { objeto, lugares, tempos, linha, forma: PADROES[padrao % PADROES.length] };
      });
    }
    function crescer(t, ritmo) {
      gira.identity();
      for (const { objeto, lugares, tempos, linha, forma } of trilhas) {
        const agora = quantas(tempos, t);
        if (linha) {
          objeto.geometry.setDrawRange(0, agora);
          continue;
        }
        for (let n = max(0, min(objeto.count, agora) - 40); n < agora; n++) {
          const raio = TAMANHO * forma(n) * nascer(t - tempos[n], ritmo);
          objeto.setMatrixAt(n, matriz.compose(lugares[n], gira, new T.Vector3(raio, raio, raio)));
        }
        objeto.count = agora;
        objeto.instanceMatrix.needsUpdate = true;
      }
    }

    // ---- Câmera
    function arrumar(nova) {
      caixa = { min: nova.min, max: nova.max, respiro: nova.respiro, lados: nova.lados };
      normal = nova.normal;
      escala = LADO / max(...nova.max.map((valor, k) => valor - nova.min[k]));
      centro = nova.max.map((valor, k) => (valor + nova.min[k]) / 2);
    }
    function vistaInicial() {
      const cantos = cantosDe(caixa).map(v3);
      const util = [max(120, largura - margem - (caixa.lados || 90)), max(120, altura - (caixa.respiro || 215))];
      if (camera === reta) {
        const [e1, e2] = ladosDe(normal);
        const alcance = [e1, e2].map(lado => 2 * max(...cantos.map(p => Math.abs(p.dot(new T.Vector3(...lado))))));
        reta.zoom = 1;
        reta.userData.porPixel = max(alcance[0] / util[0], alcance[1] / util[1], 1e-6);
        reta.up.set(...e2);
        reta.position.set(...normal).multiplyScalar(20);
      } else {
        // Afasta até todos os cantos caberem.
        const lado = new T.Vector3(0.62, -1, 0.62).normalize();
        perto.position.copy(lado);
        perto.lookAt(0, 0, 0);
        perto.updateMatrixWorld();
        const [direita, cima] = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0)].map(eixo => eixo.applyQuaternion(perto.quaternion));
        const meia = tan(ABERTURA / 2 * PI / 180);
        const longe = max(1.5, ...cantos.map(p => p.dot(lado) + max(Math.abs(p.dot(direita)) / (meia * util[0] / altura), Math.abs(p.dot(cima)) / (meia * util[1] / altura))));
        perto.position.copy(lado.multiplyScalar(longe));
      }
      controles?.target.set(0, 0, 0);
      seguindo = null;
      projetar();
      camera.lookAt(0, 0, 0);
      controles?.update();
    }
    function projetar() {
      const x = [-margem / 2, altura > 340 ? (largura < 620 ? 46 : 36) : 0];
      perto.aspect = largura / altura;
      const u = (reta.userData.porPixel || 0.01) / 2;
      [reta.left, reta.right, reta.top, reta.bottom] = [-largura * u, largura * u, altura * u, -altura * u];
      for (const cada of [perto, reta]) {
        cada.setViewOffset(largura, altura, ...x, largura, altura);
        cada.updateProjectionMatrix();
      }
    }
    function vistaDeCima(sim) {
      camera = sim ? reta : perto;
      if (controles) {
        controles.object = camera;
        controles.enableRotate = !sim;
      }
      vistaInicial();
    }
    function ligarControles(aoMudar) {
      controles = new T.OrbitControls(camera, canvas);
      controles.enablePan = false;
      controles.minDistance = 1.2;
      controles.maxDistance = 60;
      controles.minZoom = 0.4;
      controles.maxZoom = 30;
      controles.addEventListener("change", () => {
        camera.updateMatrixWorld(); // os alvos usam a câmera de agora, não a do último quadro
        aoMudar();
      });
      return controles;
    }
    // A câmera anda junto com o ponto p, ou volta a ficar parada com null.
    function seguir(p) {
      if (!p) {
        if (seguindo) vistaInicial();
        return;
      }
      const lugar = v3(p);
      camera.position.add(lugar.clone().sub(controles.target));
      controles.target.copy(lugar);
      seguindo = lugar;
      controles.update();
    }
    function girar(lado, cima) {
      if (camera === reta) return;
      const alvo = controles.target;
      const d = camera.position.clone().sub(alvo);
      const [r, plano] = [d.length(), hypot(d.x, d.y)];
      const fi = Math.atan2(d.y, d.x) + lado;
      const teta = max(-1.5, min(1.5, Math.atan2(d.z, plano) + cima));
      camera.position.set(alvo.x + r * cos(teta) * cos(fi), alvo.y + r * cos(teta) * sin(fi), alvo.z + r * sin(teta));
      controles.update();
    }
    function medir(w, h, m = 0) {
      const mudou = w !== largura || h !== altura || m !== margem;
      if (!mudou) return;
      if (w !== largura || h !== altura) {
        desenhista.setPixelRatio(min(devicePixelRatio || 1, 2));
        desenhista.setSize(w, h, false);
      }
      [largura, altura, margem] = [w, h, m];
      projetar();
    }
    function paraTela(p) {
      const q = v3(p).project(camera);
      return [(q.x + 1) / 2 * largura, (1 - q.y) / 2 * altura];
    }
    // Onde o pixel cai no plano paralelo à tela que passa por p, em metros.
    function noPlano(x, y, p) {
      const fundo = v3(p).project(camera).z;
      const q = new T.Vector3(x / largura * 2 - 1, 1 - y / altura * 2, fundo).unproject(camera);
      return [q.x, q.y, q.z].map((valor, k) => valor / escala + centro[k]);
    }
    function pintar() {
      luz.position.copy(camera.position);
      luz.target.position.copy(controles ? controles.target : new T.Vector3());
      desenhista.render(mundo, camera);
    }
    return { tem3d: true, arrumar, fixos, moveis, rastros, crescer, vistaInicial, vistaDeCima, ligarControles, seguir, girar, medir, paraTela, noPlano, pintar, metros: unidades => unidades / escala };
  }
  return { criar, ladosDe, cantosDe, quantas, nascer, PADROES };
})();

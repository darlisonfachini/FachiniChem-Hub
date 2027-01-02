// O palco em 3D, com Three.js: a casca, as setas, as cargas, as linhas e o chão. Só desenha; quem decide é modo-superficie.js.
// Recebe metros e desenha em décimos de metro. z aponta para cima.
const Palco3D = (() => {
  const ESCALA = 10;
  const CORES = { laranja: [1, 0.608, 0.443], azul: [0.525, 0.714, 0.839], claro: [0.945, 0.941, 0.933] };
  const ABERTURA = 35;
  const { PI, tan, min, max, hypot } = Math;
  const v3 = ([x, y, z]) => new T.Vector3(x * ESCALA, y * ESCALA, z * ESCALA);

  // Devolve null se o navegador não desenha em 3D.
  function criar(canvas) {
    T.ColorManagement.enabled = false;
    // Pergunta antes em outra tela: a biblioteca escreveria um erro no console.
    const prova = document.createElement("canvas");
    if (!prova.getContext("webgl2")) return null;
    let desenhista = null;
    try {
      desenhista = new T.WebGLRenderer({ canvas, antialias: true });
    } catch {
      return null;
    }
    desenhista.outputColorSpace = T.LinearSRGBColorSpace;
    const mundo = new T.Scene();
    mundo.background = new T.Color(0x0a0a09);
    const camera = new T.PerspectiveCamera(ABERTURA, 1, 0.1, 200);
    camera.up.set(0, 0, 1);
    let controles = null;
    let [largura, altura] = [1, 1];

    // Troca o conteúdo de um grupo, soltando a memória do que sai.
    const grupo = ordem => {
      const g = new T.Group();
      g.renderOrder = ordem;
      mundo.add(g);
      return g;
    };
    function trocar(g, ...novos) {
      for (const velho of [...g.children]) {
        velho.geometry?.dispose();
        if (velho.isInstancedMesh) velho.dispose();
        if (!velho.material?.guardado) velho.material?.dispose();
        g.remove(velho);
      }
      if (novos.length) g.add(...novos);
    }
    const material = (Tipo, opcoes) => new Tipo({ transparent: true, depthWrite: false, ...opcoes });
    const comOrdem = (objeto, ordem) => {
      objeto.renderOrder = ordem;
      return objeto;
    };

    // ---- Casca
    const [gCasca, gVizinhos, gSetas, gCargas, gLinhas, gMarcas, gChao] = [2, 1, 4, 8, 5, 9, 0].map(grupo);
    const geoCasca = new T.BufferGeometry();
    const geoRisco = new T.BufferGeometry();
    // Primeiro as faces de trás, depois as da frente, para a transparência somar certo.
    gCasca.add(
      comOrdem(new T.Mesh(geoCasca, material(T.MeshBasicMaterial, { vertexColors: true, side: T.BackSide })), 1),
      comOrdem(new T.LineSegments(geoRisco, material(T.LineBasicMaterial, { vertexColors: true })), 2),
      comOrdem(new T.Mesh(geoCasca, material(T.MeshBasicMaterial, { vertexColors: true, side: T.FrontSide })), 3)
    );
    let redeAtual = null;
    function casca({ pos, tri, risco }) {
      redeAtual = { tri, risco, pontos: pos.length / 3 };
      // Libera a malha anterior na placa de vídeo.
      geoCasca.dispose();
      geoRisco.dispose();
      const pontos = new Float32Array(3 * tri.length);
      for (let n = 0; n < tri.length; n++) for (let k = 0; k < 3; k++) pontos[3 * n + k] = pos[3 * tri[n] + k] * ESCALA;
      geoCasca.setAttribute("position", new T.BufferAttribute(pontos, 3));
      geoCasca.setAttribute("color", new T.BufferAttribute(new Float32Array(4 * tri.length), 4));
      const linhas = new Float32Array(3 * risco.length);
      for (let n = 0; n < risco.length; n++) for (let k = 0; k < 3; k++) linhas[3 * n + k] = pos[3 * risco[n] + k] * ESCALA;
      geoRisco.setAttribute("position", new T.BufferAttribute(linhas, 3));
      geoRisco.setAttribute("color", new T.BufferAttribute(new Float32Array(4 * risco.length), 4));
      geoCasca.computeBoundingSphere();
      geoRisco.computeBoundingSphere();
    }
    // cores: Float32Array com r, g, b, opacidade de cada triângulo.
    function pintarCasca(cores) {
      const { tri, risco, pontos } = redeAtual;
      const nosTri = geoCasca.attributes.color;
      const soma = new Float32Array(4 * pontos);
      for (let n = 0; n < tri.length; n++) {
        const t = Math.floor(n / 3) * 4;
        for (let k = 0; k < 4; k++) nosTri.array[4 * n + k] = cores[t + k];
        for (let k = 0; k < 3; k++) soma[4 * tri[n] + k] += cores[t + k];
        soma[4 * tri[n] + 3]++;
      }
      nosTri.needsUpdate = true;
      const nosRiscos = geoRisco.attributes.color;
      risco.forEach((ponto, n) => {
        const quantos = soma[4 * ponto + 3] || 1;
        for (let k = 0; k < 3; k++) nosRiscos.array[4 * n + k] = min(1, soma[4 * ponto + k] / quantos * 1.12 + 0.03);
        nosRiscos.array[4 * n + 3] = 0.42;
      });
      nosRiscos.needsUpdate = true;
    }

    // ---- Setas: { p, u (direção), tamanho, cor: "laranja" | "azul" }, tamanho em unidades do palco.
    const haste = new T.CylinderGeometry(0.011, 0.011, 1, 6).translate(0, 0.5, 0);
    const bico = new T.ConeGeometry(0.036, 0.1, 10).translate(0, -0.05, 0);
    function setas(lista) {
      trocar(gSetas);
      if (!lista.length) return;
      const corpo = new T.InstancedMesh(haste.clone(), new T.MeshBasicMaterial(), lista.length);
      const ponta = new T.InstancedMesh(bico.clone(), new T.MeshBasicMaterial(), lista.length);
      const [gira, cima, cor] = [new T.Quaternion(), new T.Vector3(0, 1, 0), new T.Color()];
      const matriz = new T.Matrix4();
      lista.forEach(({ p, u, tamanho, cor: nome }, n) => {
        const inicio = v3(p);
        const lado = new T.Vector3(...u);
        gira.setFromUnitVectors(cima, lado);
        corpo.setMatrixAt(n, matriz.compose(inicio, gira, new T.Vector3(1, max(0.01, tamanho - 0.08), 1)));
        ponta.setMatrixAt(n, matriz.compose(inicio.addScaledVector(lado, tamanho), gira, new T.Vector3(1, 1, 1)));
        cor.setRGB(...CORES[nome]);
        corpo.setColorAt(n, cor);
        ponta.setColorAt(n, cor);
      });
      gSetas.add(corpo, ponta);
    }

    // ---- Cargas
    function figura(pinta, lado = 128) {
      const tela = document.createElement("canvas");
      tela.width = tela.height = lado;
      const g = tela.getContext("2d");
      g.scale(lado / 128, lado / 128);
      g.translate(64, 64);
      pinta(g);
      const textura = new T.CanvasTexture(tela);
      textura.anisotropy = 4;
      return textura;
    }
    const circulo = (g, r, cor, vazado = 0) => {
      g.beginPath();
      g.arc(0, 0, r, 0, 2 * PI);
      if (vazado) {
        g.lineWidth = vazado;
        g.strokeStyle = cor;
        g.stroke();
      } else {
        g.fillStyle = cor;
        g.fill();
      }
    };
    const sinal = (g, texto, cor) => {
      g.fillStyle = cor;
      if (texto !== "0") g.fillRect(-15, -4, 30, 8);
      if (texto === "+") g.fillRect(-4, -15, 8, 30);
    };
    const texturas = {};
    function texturaDaCarga(q, acesa) {
      const tipo = q > 0 ? "+" : q < 0 ? "−" : "0";
      const chave = tipo + acesa;
      texturas[chave] ||= figura(g => {
        if (acesa) circulo(g, 57, "rgb(241 240 238 / .95)", 4);
        circulo(g, 46, "#0a0a09");
        if (tipo === "+") circulo(g, 40, Desenho.LARANJA);
        else circulo(g, 37, tipo === "0" ? Desenho.CINZA : Desenho.AZUL, 8);
        sinal(g, tipo, tipo === "+" ? "#2a1108" : Desenho.AZUL);
      });
      return texturas[chave];
    }
    const adesivo = (textura, p, tamanho) => {
      const objeto = new T.Sprite(new T.SpriteMaterial({ map: textura, transparent: true, depthTest: false, depthWrite: false }));
      objeto.position.copy(p);
      objeto.scale.setScalar(tamanho);
      return objeto;
    };
    // lista: [{ q, x, y, z, acesa }]. Uma linha tracejada liga cada carga ao chão.
    let fundoZ = -1.8;
    function cargas(lista) {
      trocar(gCargas, ...lista.flatMap(({ q, x, y, z, acesa }) => {
        const p = v3([x, y, z]);
        const pe = new T.Vector3(p.x, p.y, fundoZ);
        const cor = q < 0 ? 0x86b6d6 : 0xff9b71;
        const fio = new T.Line(new T.BufferGeometry().setFromPoints([p, pe]), new T.LineDashedMaterial({ color: cor, transparent: true, opacity: 0.55, dashSize: 0.07, gapSize: 0.07, depthWrite: false }));
        fio.computeLineDistances();
        const volta = Array.from({ length: 25 }, (_, n) => new T.Vector3(pe.x + 0.07 * Math.cos(2 * PI * n / 24), pe.y + 0.07 * Math.sin(2 * PI * n / 24), fundoZ));
        return [fio, new T.Line(new T.BufferGeometry().setFromPoints(volta), material(T.LineBasicMaterial, { color: cor, opacity: 0.7 })), comOrdem(adesivo(texturaDaCarga(q, Boolean(acesa)), p, 0.33 * camera.position.length() / 6.2), 20)];
      }));
    }

    // ---- Linhas de campo e travessias
    const cheio = figura(g => { circulo(g, 58, "#0a0a09"); circulo(g, 44, Desenho.LARANJA); }, 64);
    const vazado = figura(g => { circulo(g, 58, "#0a0a09"); circulo(g, 42, Desenho.AZUL, 16); }, 64);
    function linhas(lista, saem = [], entram = []) {
      trocar(gLinhas);
      trocar(gMarcas);
      if (!lista.length) return;
      const pontos = [];
      for (const linha of lista) for (let n = 1; n < linha.length; n++) pontos.push(v3(linha[n - 1]), v3(linha[n]));
      gLinhas.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pontos), material(T.LineBasicMaterial, { color: 0xf1f0ee, opacity: 0.5 })));
      for (const [quais, mapa] of [[saem, cheio], [entram, vazado]]) {
        if (quais.length) gMarcas.add(comOrdem(new T.Points(new T.BufferGeometry().setFromPoints(quais.map(v3)), material(T.PointsMaterial, { map: mapa, size: 13 * desenhista.getPixelRatio(), sizeAttenuation: false, depthTest: false })), 15));
      }
    }

    // ---- Os outros sete cubos em volta de uma carga no canto. centros em metros.
    function vizinhos(centros, lado) {
      trocar(gVizinhos, ...centros.map(centro => {
        const caixa = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(lado * ESCALA, lado * ESCALA, lado * ESCALA)), material(T.LineBasicMaterial, { color: 0xf1f0ee, opacity: 0.34 }));
        caixa.position.copy(v3(centro));
        return caixa;
      }));
    }

    // ---- Chão: grade fina que some longe, e os nomes dos eixos.
    const nomesDosEixos = ["x", "y"].map(nome => figura(g => {
      g.font = '500 84px "IBM Plex Sans", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = Desenho.SUAVE;
      g.fillText(nome, 0, 0);
    }));
    function chao(alcance) {
      fundoZ = -(alcance + 0.45);
      const [lado, passo] = [4, 0.5];
      const [pontos, cores] = [[], []];
      const forte = (x, y, eixo) => max(0, 1 - hypot(x, y) / lado) * (eixo ? 0.34 : 0.15);
      for (let a = -lado; a <= lado; a += passo) {
        for (let b = -lado; b < lado; b += passo) {
          for (const [[x0, y0], [x1, y1]] of [[[a, b], [a, b + passo]], [[b, a], [b + passo, a]]]) {
            pontos.push(x0, y0, fundoZ, x1, y1, fundoZ);
            cores.push(...CORES.claro, forte(x0, y0, a === 0), ...CORES.claro, forte(x1, y1, a === 0));
          }
        }
      }
      const geometria = new T.BufferGeometry();
      geometria.setAttribute("position", new T.Float32BufferAttribute(pontos, 3));
      geometria.setAttribute("color", new T.Float32BufferAttribute(cores, 4));
      trocar(gChao, new T.LineSegments(geometria, material(T.LineBasicMaterial, { vertexColors: true })),
        adesivo(nomesDosEixos[0], new T.Vector3(2.1, 0, fundoZ), 0.24), adesivo(nomesDosEixos[1], new T.Vector3(0, 2.1, fundoZ), 0.24));
    }

    // ---- Câmera
    // alcance: até onde vai o que interessa, em unidades do palco.
    function vistaInicial(alcance) {
      const aperto = min(1, largura / altura / 1.02);
      const longe = 1.62 * alcance / tan(ABERTURA / 2 * PI / 180) / aperto;
      camera.position.set(0.42, -1, 0.3).normalize().multiplyScalar(max(3, longe));
      controles?.target.set(0, 0, 0);
      camera.lookAt(0, 0, 0);
      controles?.update();
    }
    function ligarControles(aoMudar) {
      controles = new T.OrbitControls(camera, canvas);
      controles.enablePan = false;
      controles.minDistance = 2;
      controles.maxDistance = 30;
      controles.addEventListener("change", () => {
        camera.updateMatrixWorld(); // os alvos usam a câmera de agora, não a do último quadro
        aoMudar();
      });
      return controles;
    }
    // Pelo teclado: gira em volta do centro, em radianos.
    function girar(lado, cima) {
      const e = new T.Spherical().setFromVector3(new T.Vector3(camera.position.x, camera.position.z, -camera.position.y));
      e.theta += lado;
      e.phi = max(0.1, min(PI - 0.1, e.phi + cima));
      const p = new T.Vector3().setFromSpherical(e);
      camera.position.set(p.x, -p.z, p.y);
      camera.lookAt(0, 0, 0);
      controles?.update();
    }
    function medir(w, h) {
      [largura, altura] = [w, h];
      desenhista.setPixelRatio(min(devicePixelRatio || 1, 2));
      desenhista.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    function paraTela(p) {
      const q = v3(p).project(camera);
      return [(q.x + 1) / 2 * largura, (1 - q.y) / 2 * altura];
    }
    // Reta do olho pelo pixel: { de, u }, em metros.
    function raioEm(x, y) {
      const q = new T.Vector3(x / largura * 2 - 1, 1 - y / altura * 2, 0.5).unproject(camera).sub(camera.position).normalize();
      return { de: camera.position.toArray().map(valor => valor / ESCALA), u: q.toArray() };
    }
    // Onde o pixel cai no plano paralelo à tela que passa por p.
    function noPlano(x, y, p) {
      const { de, u } = raioEm(x, y);
      const frente = camera.getWorldDirection(new T.Vector3()).toArray();
      const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const t = escalar(p.map((valor, k) => valor - de[k]), frente) / escalar(u, frente);
      return de.map((valor, k) => valor + u[k] * t);
    }
    const pintar = () => desenhista.render(mundo, camera);
    return { ESCALA, casca, pintarCasca, setas, cargas, linhas, vizinhos, chao, vistaInicial, ligarControles, girar, medir, paraTela, raioEm, noPlano, pintar };
  }
  return { criar, ESCALA, CORES };
})();

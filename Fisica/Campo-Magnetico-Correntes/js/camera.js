// A câmera do palco em 3D: onde ela está, e a passagem de metros para pixels. Serve aos dois palcos, com e sem WebGL.
const Camera = (() => {
  const ABERTURA = 32; // graus
  const { PI, tan, sin, cos, max, min } = Math;

  function criar() {
    const eles = { giro: -PI / 2 + 0.3, subida: 0.35, dist: 10, alvo: [0, 0, 0], escala: 1, centro: [0, 0, 0], largura: 800, altura: 560, meio: [400, 280], foco: 1 };
    // Metros viram unidades do palco: a cena inteira mede umas 4.
    const un = p => [0, 1, 2].map(k => (p[k] - eles.centro[k]) * eles.escala - eles.alvo[k]);
    function eixos() {
      const { giro, subida } = eles;
      const tras = [cos(subida) * cos(giro), cos(subida) * sin(giro), sin(subida)]; // da cena para a câmera
      return { tras, direita: [-sin(giro), cos(giro), 0], cima: [-sin(subida) * cos(giro), -sin(subida) * sin(giro), cos(subida)] };
    }
    const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    let guardados = eixos();
    const atualizar = () => { guardados = eixos(); };
    // [x, y, profundidade], em pixels e unidades.
    function paraTela(p) {
      const q = un(p);
      const fundo = max(0.05, eles.dist - ponto(q, guardados.tras));
      return [eles.meio[0] + eles.foco * ponto(q, guardados.direita) / fundo, eles.meio[1] - eles.foco * ponto(q, guardados.cima) / fundo, fundo];
    }
    // Pixels de um metro, na profundidade do ponto p.
    const porMetro = p => eles.foco / paraTela(p)[2] * eles.escala;
    // Para onde aponta o pixel, em metros: { origem, lado }.
    function raio(x, y) {
      const { tras, direita, cima } = guardados;
      const [a, b] = [(x - eles.meio[0]) / eles.foco, -(y - eles.meio[1]) / eles.foco];
      const lado = Vetores.unitario([0, 1, 2].map(k => a * direita[k] + b * cima[k] - tras[k]));
      return { lado, origem: [0, 1, 2].map(k => (eles.alvo[k] + eles.dist * tras[k]) / eles.escala + eles.centro[k]) };
    }
    // Onde o pixel cai no plano que passa por p e tem a normal dada. null se o plano está quase de perfil.
    function noPlano(x, y, p, normal) {
      const { origem, lado } = raio(x, y);
      const n = normal || guardados.tras;
      const corte = ponto(lado, n);
      if (Math.abs(corte) < 0.12) return null;
      const t = ponto([0, 1, 2].map(k => p[k] - origem[k]), n) / corte;
      return t > 0 ? [0, 1, 2].map(k => origem[k] + t * lado[k]) : null;
    }
    function medir(largura, altura, meio) {
      Object.assign(eles, { largura, altura, meio, foco: altura / 2 / tan(ABERTURA / 2 * PI / 180) });
    }
    // Escolhe a escala para a cena e afasta até todos os pontos caberem em util = [largura, altura], em pixels.
    function enquadrar(pontos, util) {
      const [baixo, alto] = [min, max].map(qual => [0, 1, 2].map(k => qual(...pontos.map(p => p[k]))));
      eles.centro = baixo.map((valor, k) => (valor + alto[k]) / 2);
      eles.escala = 4 / (max(...alto.map((valor, k) => valor - baixo[k])) || 1);
      eles.alvo = [0, 0, 0];
      atualizar();
      const { tras, direita, cima } = guardados;
      eles.dist = max(1, ...pontos.map(p => {
        const q = un(p);
        return ponto(q, tras) + eles.foco * max(Math.abs(ponto(q, direita)) / (util[0] / 2), Math.abs(ponto(q, cima)) / (util[1] / 2));
      }));
    }
    function girar(dx, dy) {
      eles.giro -= dx * 0.008;
      eles.subida = max(-1.5, min(1.5, eles.subida + dy * 0.008));
      atualizar();
    }
    function aproximar(vezes) {
      eles.dist = max(1.2, min(60, eles.dist / vezes));
    }
    return Object.assign(eles, { ABERTURA, paraTela, porMetro, raio, noPlano, medir, enquadrar, girar, aproximar, atualizar, eixos: () => guardados });
  }
  return { criar, ABERTURA };
})();

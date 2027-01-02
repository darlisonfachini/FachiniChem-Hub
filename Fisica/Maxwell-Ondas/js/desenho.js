// Traços do palco: letras, setas, discos e anéis. Trabalha em pixels.
const Desenho = (() => {
  const LARANJA = "#ff9b71";
  const AZUL = "#86b6d6";
  const BRANCO = "#f1f0ee";
  const SUAVE = "#c9c5c0";
  const CINZA = "#7d7974";
  const FUNDO = "#0a0a09";
  const ERRO = "#ff6b5e";
  const { hypot, atan2, cos, sin, PI, min } = Math;

  const letra = (g, texto, x, y, { cor = BRANCO, tamanho = 13, lado = "center", peso = 500, contorno = true } = {}) => {
    g.font = `${peso} ${tamanho}px "IBM Plex Sans", sans-serif`;
    g.textAlign = lado;
    g.textBaseline = "middle";
    if (contorno) {
      g.strokeStyle = FUNDO;
      g.lineWidth = 4;
      g.lineJoin = "round";
      g.setLineDash([]);
      g.strokeText(texto, x, y);
    }
    g.fillStyle = cor;
    g.fillText(texto, x, y);
  };
  function traco(g, pontos, cor, largura = 1.5, tracejado = []) {
    g.strokeStyle = cor;
    g.lineWidth = largura;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.setLineDash(tracejado);
    g.beginPath();
    for (const [x, y] of pontos) g.lineTo(x, y);
    g.stroke();
    g.setLineDash([]);
  }
  function seta(g, x0, y0, x1, y1, cor, largura = 3, tracejado = []) {
    const tamanho = hypot(x1 - x0, y1 - y0);
    if (tamanho < 1) return;
    const angulo = atan2(y1 - y0, x1 - x0);
    const ponta = min(12, tamanho * 0.45);
    traco(g, [[x0, y0], [x1 - cos(angulo) * ponta * 0.7, y1 - sin(angulo) * ponta * 0.7]], cor, largura, tracejado);
    g.fillStyle = cor;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 - ponta * cos(angulo - 0.42), y1 - ponta * sin(angulo - 0.42));
    g.lineTo(x1 - ponta * cos(angulo + 0.42), y1 - ponta * sin(angulo + 0.42));
    g.fill();
  }
  function disco(g, x, y, raio, cor) {
    g.fillStyle = cor;
    g.beginPath();
    g.arc(x, y, raio, 0, 2 * PI);
    g.fill();
  }
  function anel(g, x, y, raio, cor, largura = 2, dentro = null, tracejado = []) {
    g.beginPath();
    g.arc(x, y, raio, 0, 2 * PI);
    if (dentro) {
      g.fillStyle = dentro;
      g.fill();
    }
    g.strokeStyle = cor;
    g.lineWidth = largura;
    g.setLineDash(tracejado);
    g.stroke();
    g.setLineDash([]);
  }

  return { LARANJA, AZUL, BRANCO, SUAVE, CINZA, FUNDO, ERRO, letra, traco, seta, disco, anel };
})();

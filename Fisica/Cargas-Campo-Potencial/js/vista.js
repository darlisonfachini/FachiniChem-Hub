// Da mesa para a tela e de volta, no mapa (visto de cima) e no relevo (inclinado). Centro da vista no meio do palco.
const Vista = (() => {
  const INCLINACAO = 55 * Math.PI / 180;
  const LONGE = 1700; // distância do olho, em px: pouca perspectiva
  const { cos, sin } = Math;

  // largura e altura em px; px: pixels por metro; cx, cy: o ponto da mesa no centro; desce: desvio do centro, em px.
  // t: 0 no mapa, 1 no relevo; giro e tomba vêm do arraste do fundo.
  function criar() {
    const v = { largura: 0, altura: 0, px: 1, cx: 0, cy: 0, desce: 0, t: 0, giro: 0, tomba: INCLINACAO, relevo: 130 };

    v.paraTela = (x, y, h = 0) => {
      const a = (x - v.cx) * v.px;
      const b = (y - v.cy) * v.px;
      if (v.t === 0) return [v.largura / 2 + a, v.altura / 2 + v.desce - b, 0];
      const giro = v.giro * v.t;
      const tomba = v.tomba * v.t;
      const xr = a * cos(giro) - b * sin(giro);
      const yr = a * sin(giro) + b * cos(giro);
      const alto = h * v.t;
      const fundo = yr * sin(tomba) - alto * cos(tomba);
      const escala = LONGE / (LONGE + fundo);
      return [v.largura / 2 + xr * escala, v.altura / 2 + v.desce + 14 * v.t - (yr * cos(tomba) + alto * sin(tomba)) * escala, fundo];
    };

    // No relevo, o que passa perto do olho iria parar a bilhões de px. Esses pontos já estão fora do palco e não são desenhados.
    v.naFrente = ponto => ponto[2] > -0.6 * LONGE;
    v.trechos = pontos => {
      const partes = [[]];
      for (const ponto of pontos) {
        if (v.naFrente(ponto)) partes[partes.length - 1].push(ponto);
        else if (partes[partes.length - 1].length) partes.push([]);
      }
      return partes.filter(parte => parte.length > 1);
    };

    // O ponto da mesa que aparece em (sx, sy), se ele estiver na altura h.
    v.paraMesa = (sx, sy, h = 0) => {
      const u = sx - v.largura / 2;
      const w = v.altura / 2 + v.desce + 14 * v.t - sy;
      if (v.t === 0) return [v.cx + u / v.px, v.cy + w / v.px];
      const giro = v.giro * v.t;
      const tomba = v.tomba * v.t;
      const alto = h * v.t;
      const yr = (w * (LONGE - alto * cos(tomba)) - LONGE * alto * sin(tomba)) / (LONGE * cos(tomba) - w * sin(tomba));
      const escala = LONGE / (LONGE + yr * sin(tomba) - alto * cos(tomba));
      const xr = u / escala;
      const a = xr * cos(giro) + yr * sin(giro);
      const b = -xr * sin(giro) + yr * cos(giro);
      return [v.cx + a / v.px, v.cy + b / v.px];
    };

    v.limites = () => ({
      x0: v.cx - v.largura / 2 / v.px,
      x1: v.cx + v.largura / 2 / v.px,
      y0: v.cy - (v.altura / 2 - v.desce) / v.px,
      y1: v.cy + (v.altura / 2 + v.desce) / v.px
    });

    // Põe todos os pontos no palco, com cada quadrado da grade de no máximo 45 px.
    v.enquadrar = (pontos, quadrado) => {
      const xs = pontos.map(ponto => ponto[0]);
      const ys = pontos.map(ponto => ponto[1]);
      const [x0, x1, y0, y1] = pontos.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : [0, 0, 0, 0];
      const folga = Math.min(60, v.largura * 0.08);
      const cabe = Math.min((v.largura - 2 * folga) / Math.max(x1 - x0, quadrado), (v.altura - 2 * folga) / Math.max(y1 - y0, quadrado));
      v.px = Math.min(45 / quadrado, cabe);
      v.cx = (x0 + x1) / 2;
      v.cy = (y0 + y1) / 2;
    };
    return v;
  }
  return { criar, INCLINACAO };
})();

// O termômetro que se arrasta, de 1 a 600 K, em escala de logaritmo.
const Termometro = (() => {
  const D = Desenho;
  const { u, n4, limita, limpo } = Comum;
  const { log, exp, abs } = Math;
  const [FRIO, QUENTE] = [1, 600];
  const parte = T => log(T / FRIO) / log(QUENTE / FRIO);
  const daParte = p => FRIO * exp(limita(p, 0, 1) * log(QUENTE / FRIO));
  // Três algarismos bastam para quem arrasta.
  const certo = T => limpo(Number(limita(T, FRIO, QUENTE).toPrecision(3)));

  function pintar(g, app, { x, y, h, T }) {
    const aceso = app.sobre === "termometro";
    D.anel(g, x, y + h, 10, aceso ? D.LARANJA : D.SUAVE, 2, D.LARANJA);
    g.fillStyle = "#161412";
    g.strokeStyle = aceso ? D.LARANJA : D.SUAVE;
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(x - 6, y - 8, 12, h + 2, 6);
    g.fill();
    g.stroke();
    const nivel = y + (h - 12) * (1 - parte(T));
    D.traco(g, [[x, y + h - 4], [x, nivel]], D.LARANJA, 5);
    D.disco(g, x, nivel, aceso ? 9 : 7.5, D.BRANCO);
    D.letra(g, app.estreito() ? `${n4(T, 3)} K` : u(T, "K", 3), x, y - 22, { tamanho: 13, peso: 600 });
    return { x, y, h: h - 12, nivel };
  }
  // porT(T, soltou): muda a temperatura.
  function sob(lugar, x, y, folga, porT) {
    if (abs(x - lugar.x) > 16 + folga / 2 || y < lugar.y - 34 || y > lugar.y + lugar.h + 26) return null;
    const quando = nivel => certo(daParte(1 - (nivel - lugar.y) / lugar.h));
    return { id: "termometro", cursor: "ns-resize", clicar: () => porT(quando(y), true), mover: (_x, _y, _dx, dy) => porT(quando(lugar.nivel + dy), false) };
  }
  const alvo = (lugar, T, porT, abrir) => ({
    id: "termometro", x: lugar.x, y: lugar.nivel, rotulo: `Termômetro: ${u(T, "K", 3)}. As setas para cima e para baixo mudam a temperatura.`,
    setas(_dx, dy) { if (dy) porT(certo(T * 1.1 ** -dy), true); }, abrir
  });
  return { FRIO, QUENTE, parte, daParte, certo, pintar, sob, alvo };
})();
